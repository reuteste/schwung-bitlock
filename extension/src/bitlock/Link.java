package bitlock;

import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.Map;
import java.util.function.Consumer;

/** Bitwig's end of the link, free of the Bitwig API. See PROTOCOL.md. Single-threaded. */
public final class Link {
    public static final int VERSION = 12;
    public static final int HELLO = 1, PING = 2, RESYNC = 3, BYE = 4, SELECT = 0x10, PLAY = 0x11, HOLD = 0x12, TRIG = 0x13, FIELD = 0x14,
        LOCK = 0x15, KNOB = 0x16, PAGE_CMD = 0x17, LENGTH = 0x18, PITCH = 0x19, CLEAR_LOCKS = 0x1a, COPY = 0x1b, PASTE = 0x1c, UNDO = 0x1d,
        MUTE = 0x1e, FILL = 0x1f, LAUNCH = 0x20, COPY_PATTERN = 0x21, CLEAR_PATTERN = 0x22, LANE = 0x23, PAD_BASE = 0x24,
        REC = 0x25, PLAYED = 0x26, KNOB_REC = 0x27, KNOB_FREE = 0x28, MORPH = 0x29, SCENE_SET = 0x2a, SCENE_CLEAR = 0x2b, GENERATE = 0x2c, SETTING = 0x2d,
        ENTER = 0x2e, LEAVE = 0x2f, DEVICE = 0x30, BROWSE = 0x31, BROWSER_CMD = 0x32, NEW_TRACK = 0x33,
        MIX_SHOW = 0x34, MIX_SET = 0x35, MIX_SWITCH = 0x36, QUANTIZE = 0x37, DOUBLE = 0x38, TAKE = 0x39, CHORD = 0x3a, RHYTHM = 0x3b, HAND = 0x3c, OWN_CHORD = 0x3d, STEP_MUTE = 0x3e, TAP = 0x3f,
        FREE_KNOB = 0x70, SEARCH = 0x71, LOOP = 0x72, LET_GO = 0x73,
        FOLD = 0x74, CLIP_ROWS = 0x75, CLIP_CMD = 0x76, WINDOW = 0x77, TRANSPOSE = 0x78, ARRANGE = 0x79, LEARN = 0x7a, LINE = 0x7b;
    public static final int WELCOME = 0x40, PONG = 0x41, WHO = 0x42, CLOSED = 0x43;
    public static final int TRACK = 0x50, TRANSPORT = 0x51, NOTES = 0x52, CLIP = 0x53, STEPS = 0x54, HEAD = 0x55, PAGE = 0x56,
        PARAM = 0x57, OPTIONS = 0x58, LOCKED_AT = 0x59, HELD = 0x5a, HELD_LOCKS = 0x5b, LIVE = 0x5c, LOOPS = 0x5d,
        PATTERNS = 0x5e, DRUMS = 0x5f, HELD_DRUMS = 0x60, MODE = 0x61, SCENES = 0x62, RACK = 0x63, BROWSER = 0x64, MIXER = 0x65, VALUE = 0x66, INSIDE = 0x67, METER = 0x68, TUNER = 0x69, SLICES = 0x6a, TRIGGERS = 0x6b, CHORDS = 0x6c, STEMS = 0x6d, CLIPS = 0x6e, SYNCED = 0x6f;
    static final int MAX_BODY = 158 - 8;
    /** Measured safe rate is 11.7 bytes per ms in 158-byte messages; stay below it. */
    static final double BYTES_PER_MS = 10, BURST = 158;

    public interface Commands { void command(int type, int[] data); void connected(boolean on); }

    private final Consumer<byte[]> out;
    private final Commands commands;
    private final Map<Integer, byte[]> state = new LinkedHashMap<>();
    private final LinkedHashSet<Integer> dirty = new LinkedHashSet<>();
    private boolean up, syncPending;
    private int seq = 127;
    private double credit = BURST;
    private long last = -1, heard;

    public Link(Consumer<byte[]> out, Commands commands) { this.out = out; this.commands = commands; }

    public boolean isUp() { return up; }

    /** Sets a slot's newest content. Unchanged content is not sent. */
    public void set(int type, int index, byte[] body) {
        if (body.length > MAX_BODY) body = Arrays.copyOf(body, MAX_BODY);
        int key = type << 7 | index;
        byte[] was = state.put(key, body);
        if (was == null || !Arrays.equals(was, body)) dirty.add(key);
    }

    public void start() { control(WHO); }

    public void close() { if (up) control(CLOSED); up = false; }

    public void receive(byte[] m, long now) {
        if (m.length < 6 || (m[0] & 255) != 0xf0 || m[1] != 0x7d || m[2] != 0x42 || m[3] != 0x4c || (m[m.length - 1] & 255) != 0xf7) return;
        int type = m[4];
        int[] d = new int[m.length - 6];
        for (int i = 0; i < d.length; i++) d[i] = m[5 + i] & 127;
        heard = now;
        if (type == HELLO && d.length >= 3) {
            control(WELCOME, VERSION, d[1], d[2]);
            boolean ok = d[0] == VERSION;
            seq = 127;
            if (ok) all();
            if (ok != up) { up = ok; commands.connected(ok); }
        } else if (!up) {
            if (type != BYE) control(WHO);
        } else if (type == PING) control(PONG, seq);
        else if (type == RESYNC) all();
        else if (type == BYE) { up = false; commands.connected(false); }
        else commands.command(type, d);
    }

    public void tick(long now) {
        if (last >= 0) credit = Math.min(BURST, credit + (now - last) * BYTES_PER_MS);
        last = now;
        if (up && now - heard > 5000) { up = false; commands.connected(false); }
        if (!up) return;
        while (!dirty.isEmpty()) {
            int key = dirty.iterator().next();
            byte[] body = state.get(key);
            if (credit < body.length + 8) return;
            dirty.remove(key);
            state(key >> 7, key & 127, body);
        }
        if (syncPending && credit >= 8) { syncPending = false; state(SYNCED, 0, new byte[0]); }
    }

    private void all() { dirty.clear(); dirty.addAll(state.keySet()); syncPending = true; }

    private void state(int type, int index, byte[] body) {
        seq = seq + 1 & 127;
        byte[] d = new byte[body.length + 2];
        d[0] = (byte) seq; d[1] = (byte) index;
        System.arraycopy(body, 0, d, 2, body.length);
        write(type, d);
    }

    private void control(int type, int... d) {
        byte[] b = new byte[d.length];
        for (int i = 0; i < d.length; i++) b[i] = (byte) d[i];
        write(type, b);
    }

    private void write(int type, byte[] d) {
        byte[] m = new byte[d.length + 6];
        m[0] = (byte) 0xf0; m[1] = 0x7d; m[2] = 0x42; m[3] = 0x4c; m[4] = (byte) type;
        for (int i = 0; i < d.length; i++) m[5 + i] = (byte) (d[i] & 127);
        m[m.length - 1] = (byte) 0xf7;
        credit -= m.length;
        out.accept(m);
    }
}
