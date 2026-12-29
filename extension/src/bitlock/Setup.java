package bitlock;

import com.bitwig.extension.callback.*;
import com.bitwig.extension.controller.api.*;
import java.util.*;

/** The numbered settings of the Shift + step pages: Bitwig's own ones, and Bitlock's, which are kept in the project. */
final class Setup {
    static final int REPLACE = 2, TAKES = 3, SWING = 4, SWING_AMOUNT = 5, SWING_RATE = 6, ACCENT = 7, ACCENT_RATE = 8, FIXED = 9, TEMPO = 10,
        CLICK = 11, CLICK_VOLUME = 12, ROOT = 13, SCALE = 14, IN_KEY = 15, LAUNCH = 16, MODE = 17, STILL = 18, NO_LEVELS = 19, SWITCHES = 20, SETS = 21, SCALE_NOTES = 25, SCALE_COUNT = 26, PLAY_FROM = 27, LAUNCH_ALL = 28,
        ARP = 29, LATCH = 33, NO_PRESSURE = 36, LOOP_LENGTH = 37, LOOP_AFTER = 38, COUNT_IN = 39, FADER = 40,
        CLIP_START = 41, CLIP_LENGTH = 42, CLIP_PLAY = 43, CLIP_LOOP = 44, CLIP_GRID = 45, COUNT = 46;
    /** Kept by Bitlock itself for the whole project; MODE and SWITCHES are kept per track. */
    private static final int[] OWN = { REPLACE, TAKES, FIXED, IN_KEY, STILL, NO_LEVELS, SETS, SETS + 1, SETS + 2, SETS + 3, NO_PRESSURE };
    private static final List<String> LAUNCHES = List.of("default", "none", "8", "4", "2", "1", "1/2", "1/4", "1/8", "1/16"),
        FROM = List.of("default", "from_start", "continue_or_from_start", "continue_or_synced", "synced"),
        ROLLS = List.of("none", "one_bar", "two_bars", "four_bars"),
        AFTER = List.of("play_recorded", "record_next_free_slot", "stop", "return_to_previous_clip", "play_random", "return_to_arrangement"),
        PATTERNS = List.of("all", "up", "up-down", "up-then-down", "down", "down-up", "down-then-up", "flow", "random", "converge-up", "converge-down", "diverge-up", "diverge-down", "thumb-up", "thumb-down", "pinky-up", "pinky-down");
    private static final double[] RATES = { 1, 2 / 3.0, .5, 1 / 3.0, .25, 1 / 6.0, .125, 1 / 12.0 };
    /** Bars after which a loop is full; 0: when it is ended by hand. */
    private static final int[] BARS = { 0, 1, 2, 4, 8, 16 };
    /** From ARP on: pattern (0 off), rate, octaves, gate in %, latch (1 chord, 2 toggle), humanize in %, and whether pressure is the velocity. */
    private static final int[] PLAIN = { 0, 4, 0, 50, 0, 0, 0 };

    private final Sequencer seq;
    private final Clip clip;
    private final Transport transport;
    private final Groove groove;
    /** The project's own ones. Raw, the key is 0 for C, and the scale has bit n set for the note n half steps above the key. */
    private final SettableRangedValue key, scale;
    private final SettableRangedValue[] knobs = new SettableRangedValue[COUNT];
    private final int[] own = new int[COUNT];
    private final Map<Integer, Integer> modes = new TreeMap<>();
    /** How long a step is, per track: its place in Sequencer.GRIDS. */
    private static final int SIXTEENTH = 2;
    private final Map<Integer, Integer> grids = new TreeMap<>();
    /** What the pads put into a chord in the mode BUILD, as Move sends it, per track. */
    private final Map<Integer, Integer> switches = new TreeMap<>();
    /** How many slices a Sampler has, by its place: Bitwig does not tell. */
    private final Map<String, Integer> slices = new TreeMap<>();
    /** The arpeggiator and latch of the pads, per track, as in PLAIN. */
    private final Map<Integer, int[]> arps = new TreeMap<>();
    /** What Bitwig does after a loop, while it is not used because a loop is ended by hand. */
    private int after;
    /** Of Trigger mode, per track. */
    private final Map<Integer, Triggers.Rhythm> rhythms = new TreeMap<>();
    final Chords chords;
    private final SettableStringValue stored;
    private final BitSet dirty = new BitSet();
    private String written = "";
    private long storeAt = Long.MAX_VALUE;

    Setup(Sequencer seq, ControllerHost host, Transport transport, Clip clip) {
        this.seq = seq; this.clip = clip; this.transport = transport; chords = new Chords(seq, host);
        groove = host.createGroove();
        knobs[SWING_AMOUNT] = groove.getShuffleAmount().value(); knobs[SWING_RATE] = groove.getShuffleRate().value();
        knobs[ACCENT] = groove.getAccentAmount().value(); knobs[ACCENT_RATE] = groove.getAccentRate().value(); knobs[CLICK_VOLUME] = transport.metronomeVolume(); knobs[FADER] = transport.crossfade().value();
        for (int i = 0; i < COUNT; i++) if (knobs[i] != null) {
            int n = i;
            knobs[i].addValueObserver((DoubleValueChangedCallback) v -> dirty.set(n));
            knobs[i].displayedValue().addValueObserver((StringValueChangedCallback) v -> dirty.set(n));
        }
        groove.getEnabled().value().addValueObserver((DoubleValueChangedCallback) v -> dirty.set(SWING));
        clip.getShuffle().addValueObserver((BooleanValueChangedCallback) v -> dirty.set(SWING));
        clip.launchQuantization().addValueObserver((EnumValueChangedCallback) v -> dirty.set(LAUNCH));
        transport.tempo().value().addRawValueObserver((DoubleValueChangedCallback) v -> dirty.set(TEMPO));
        transport.isMetronomeEnabled().addValueObserver((BooleanValueChangedCallback) v -> dirty.set(CLICK));
        clip.launchMode().addValueObserver((EnumValueChangedCallback) v -> dirty.set(PLAY_FROM));
        transport.defaultLaunchQuantization().addValueObserver((EnumValueChangedCallback) v -> dirty.set(LAUNCH_ALL));
        transport.preRoll().addValueObserver((EnumValueChangedCallback) v -> dirty.set(COUNT_IN));
        transport.clipLauncherPostRecordingAction().addValueObserver((EnumValueChangedCallback) v -> { int i = AFTER.indexOf(String.valueOf(v)); if (i >= 0) after = i; dirty.set(LOOP_LENGTH); dirty.set(LOOP_AFTER); });
        transport.getClipLauncherPostRecordingTimeOffset().addValueObserver((DoubleValueChangedCallback) v -> dirty.set(LOOP_LENGTH));
        key = transport.rootKey().value(); scale = transport.scale().value();
        key.addRawValueObserver((DoubleValueChangedCallback) v -> dirty.set(ROOT));
        scale.addRawValueObserver((DoubleValueChangedCallback) v -> dirty.set(SCALE_NOTES));
        scale.addValueObserver((DoubleValueChangedCallback) v -> dirty.set(SCALE));
        scale.displayedValue().addValueObserver((StringValueChangedCallback) v -> dirty.set(SCALE));
        scale.discreteValueCount().addValueObserver((IntegerValueChangedCallback) v -> { dirty.set(SCALE); dirty.set(SCALE_COUNT); });
        scale.discreteValueNames().addValueObserver((ObjectValueChangedCallback) v -> dirty.set(SCALE));
        stored = host.getDocumentState().getStringSetting("Settings", "Bitlock", 4000, "");
        if (stored instanceof Setting s) s.hide();
        stored.addValueObserver((StringValueChangedCallback) v -> { if (!written.equals(v)) load((String) v); });
        dirty.set(0, COUNT);
    }

    boolean on(int id) { return own[id] == 1; }
    boolean shuffles() { return clip.getShuffle().get(); }
    /** How far swing moves a step, in steps: at 100 % the off-beat comes on the triplet. */
    double swing(long step) {
        if (!clip.getShuffle().get() || groove.getEnabled().value().get() < .5) return 0;
        int half = knobs[SWING_RATE].get() < .5 ? 2 : 1, x = (int) Math.floorMod(step, 2L * half);
        return (x <= half ? x : 2 * half - x) * knobs[SWING_AMOUNT].get() / 3;
    }
    Triggers.Rhythm rhythm(int track) { return rhythms.getOrDefault(track, Triggers.Rhythm.NONE); }
    void rhythm(int track, Triggers.Rhythm r) { if (r.equals(Triggers.Rhythm.NONE)) rhythms.remove(track); else rhythms.put(track, r); storeAt = seq.now() + 500; }
    /** The key, and the notes of the scale as bits above it; C major before Bitwig has told them. */
    int root() { return Math.floorMod((int) Math.round(key.getRaw()), 12); }
    int scale() { int bits = (int) Math.round(scale.getRaw()) & 4095; return bits == 0 ? 0b101010110101 : bits; }
    int grid(int track) { return grids.getOrDefault(track, SIXTEENTH); }
    void clipChanged() { dirty.set(CLIP_START, CLIP_GRID); }
    int mode(int track) { return modes.getOrDefault(track, 0); }
    private int arp(int i) { return arps.getOrDefault(seq.track(), PLAIN)[i]; }
    int latch() { return arp(LATCH - ARP); }
    /** What the pads of this track play through. */
    Triggers.Arp arp() { int[] a = arps.getOrDefault(seq.track(), PLAIN); return a[0] == 0 ? null : new Triggers.Arp(PATTERNS.get(a[0] - 1), RATES[a[1]], a[2], a[3] / 100.0, a[5] / 100.0, a[6] == 1); }
    private static int most(int i) { return new int[] { PATTERNS.size(), RATES.length - 1, 4, 100, 2, 100, 1 }[i]; }
    boolean keeps(int track) { return modes.containsKey(track) || grids.containsKey(track) || switches.containsKey(track) || arps.containsKey(track) || rhythms.containsKey(track) || chords.keeps(track) || slices.keySet().stream().anyMatch(k -> k.startsWith(track + "/")); }
    void copy(int from, int to) {
        for (Map<Integer, Integer> all : List.of(modes, switches, grids)) if (all.containsKey(from)) all.put(to, all.get(from));
        if (arps.containsKey(from)) arps.put(to, arps.get(from).clone());
        if (rhythms.containsKey(from)) rhythms.put(to, rhythms.get(from));
        chords.copy(from, to); Sequencer.copied(slices, from, to, n -> n);
    }
    void trackChanged() { dirty.set(ARP, ARP + PLAIN.length); dirty.set(MODE); dirty.set(SWITCHES); dirty.set(CLIP_GRID); chords.trackChanged(); }
    int slices(String place) { return slices.getOrDefault(place, 0); }
    /** Devices have moved: from the old place to the new one. */
    void moved(Map<String, String> to) { if (Sequencer.renamed(slices, to)) storeAt = seq.now() + 500; }
    void slices(String place, int n) { if (n < 2) slices.remove(place); else slices.put(place, Math.min(Slices.MOST, n)); storeAt = seq.now() + 500; }

    void set(int id, int v) {
        if (id >= COUNT) return;
        if (knobs[id] != null) { knobs[id].setImmediately(Sequencer.share(v)); return; }
        if (id >= ARP && id < ARP + PLAIN.length) {
            int[] a = arps.getOrDefault(seq.track(), PLAIN).clone(); a[id - ARP] = Math.min(most(id - ARP), v);
            if (Arrays.equals(a, PLAIN)) arps.remove(seq.track()); else arps.put(seq.track(), a);
            dirty.set(id); storeAt = seq.now() + 500; return;
        }
        switch (id) {
            case COUNT_IN -> { if (v < ROLLS.size()) transport.preRoll().set(ROLLS.get(v)); }
            case LOOP_LENGTH -> { if (v < BARS.length) { if (v > 0) transport.getClipLauncherPostRecordingTimeOffset().set(BARS[v] * 4.0); transport.clipLauncherPostRecordingAction().set(v > 0 ? AFTER.get(after) : "off"); } }
            case LOOP_AFTER -> { if (v < AFTER.size()) { after = v; dirty.set(id); if (loopLength() > 0) transport.clipLauncherPostRecordingAction().set(AFTER.get(v)); } }
            /* a clip's swing does nothing while the project's groove is off */
            case SWING -> { clip.getShuffle().set(v == 1); if (v == 1 && groove.getEnabled().value().get() < .5) groove.getEnabled().value().setImmediately(1); }
            case TEMPO -> transport.tempo().value().setRaw(Math.max(20, Math.min(666, v / 10.0)));
            case CLICK -> transport.isMetronomeEnabled().set(v == 1);
            case LAUNCH -> { if (v < LAUNCHES.size()) clip.launchQuantization().set(LAUNCHES.get(v)); }
            case LAUNCH_ALL -> { if (v < LAUNCHES.size() - 1) transport.defaultLaunchQuantization().set(LAUNCHES.get(v + 1)); }
            case PLAY_FROM -> { if (v < FROM.size()) clip.launchMode().set(FROM.get(v)); }
            case ROOT -> { if (v < 12) key.setImmediately(v / 11.0); }
            case SCALE -> { if (v < scales()) scale.setImmediately(v / (scales() - 1.0)); }
            case MODE -> { if (v == 0) modes.remove(seq.track()); else modes.put(seq.track(), v); dirty.set(MODE); seq.modeChanged(); store(); }
            case CLIP_START, CLIP_LENGTH, CLIP_PLAY, CLIP_LOOP -> seq.clipSet(id, v);
            case CLIP_GRID -> { if (v >= Sequencer.GRIDS.length) return; if (v == SIXTEENTH) grids.remove(seq.track()); else grids.put(seq.track(), v); dirty.set(id); storeAt = seq.now() + 500; seq.regrid(); }
            case SWITCHES -> { switches.put(seq.track(), v); dirty.set(id); storeAt = seq.now() + 500; }
            default -> { for (int i : OWN) if (i == id) { own[id] = v; dirty.set(id); store(); } }
        }
    }

    /** As in BARS; a length set in Bitwig that is none of them counts as the nearest. */
    private int loopLength() {
        if (!AFTER.contains(String.valueOf(transport.clipLauncherPostRecordingAction().get()))) return 0;
        double bars = transport.getClipLauncherPostRecordingTimeOffset().get() / 4; int near = 1;
        for (int i = 2; i < BARS.length; i++) if (Math.abs(BARS[i] - bars) < Math.abs(BARS[near] - bars)) near = i;
        return near;
    }

    /** Bitwig works out the tempo from the time between the calls. */
    void tap() { transport.tapTempo(); }

    private int scales() { return Math.max(2, scale.discreteValueCount().get()); }
    private int scaleAt() { return (int) Math.round(scale.get() * (scales() - 1)); }
    /** Bitwig may have fewer names than scales. */
    private String scaleName() {
        String[] names = (String[]) scale.discreteValueNames().get(); int i = scaleAt();
        return names != null && i < names.length && names[i] != null && !names[i].isEmpty() ? names[i] : (String) scale.displayedValue().get();
    }

    void tick() {
        chords.tick();
        if (seq.now() >= storeAt) store();   /* a knob being turned */
        for (int id; (id = dirty.nextSetBit(0)) >= 0; ) { dirty.clear(id); if (id >= REPLACE) send(id); }
    }

    private void send(int id) {
        int v = switch (id) {
            case SWING -> clip.getShuffle().get() && groove.getEnabled().value().get() >= .5 ? 1 : 0;
            case TEMPO -> (int) Math.round(transport.tempo().value().getRaw() * 10);
            case CLICK -> transport.isMetronomeEnabled().get() ? 1 : 0;
            case LAUNCH -> Math.max(0, LAUNCHES.indexOf(String.valueOf(clip.launchQuantization().get())));
            case LAUNCH_ALL -> Math.max(0, LAUNCHES.indexOf(String.valueOf(transport.defaultLaunchQuantization().get())) - 1);
            case PLAY_FROM -> Math.max(0, FROM.indexOf(String.valueOf(clip.launchMode().get())));
            case ROOT -> Math.floorMod((int) Math.round(key.getRaw()), 12);
            case SCALE -> scaleAt();
            case SCALE_NOTES -> (int) Math.round(scale.getRaw()) & 4095;
            case SCALE_COUNT -> scales();
            case MODE -> mode(seq.track());
            case CLIP_START, CLIP_LENGTH, CLIP_PLAY, CLIP_LOOP -> seq.clipValue(id);
            case CLIP_GRID -> grid(seq.track());
            case SWITCHES -> switches.getOrDefault(seq.track(), 0);
            case COUNT_IN -> Math.max(0, ROLLS.indexOf(String.valueOf(transport.preRoll().get())));
            case LOOP_LENGTH -> loopLength();
            case LOOP_AFTER -> after;
            default -> knobs[id] != null ? (int) Math.round(knobs[id].get() * 16383) : id >= ARP && id < ARP + PLAIN.length ? arp(id - ARP) : own[id];
        };
        byte[] text = id == SCALE ? BitlockExtension.ascii(scaleName(), 24) : knobs[id] == null ? new byte[0] : BitlockExtension.ascii((String) knobs[id].displayedValue().get(), 12), b = new byte[2 + text.length];
        b[0] = (byte) (v >> 7); b[1] = (byte) (v & 127);
        System.arraycopy(text, 0, b, 2, text.length);
        seq.link().set(Link.VALUE, id, b);
    }

    /* "2=1;9=100;t3=2;n3/-1/0=16;r3=16/1111;c3=8199": setting 2 and 9, the mode of track 3, 16 slices in its first device, its rhythm: length and steps, in hex from the last, and its chord switches; "a3=2/4/0/50/1/0/0": its arpeggiator and latch, as in PLAIN */
    private void store() {
        storeAt = Long.MAX_VALUE;
        StringJoiner j = new StringJoiner(";");
        for (int i : OWN) if (own[i] != 0) j.add(i + "=" + own[i]);
        modes.forEach((t, m) -> j.add("t" + t + "=" + m));
        switches.forEach((t, n) -> j.add("c" + t + "=" + n));
        grids.forEach((t, g) -> j.add("g" + t + "=" + g));
        slices.forEach((at, n) -> j.add("n" + at + "=" + n));
        arps.forEach((t, a) -> { StringJoiner all = new StringJoiner("/"); for (int x : a) all.add("" + x); j.add("a" + t + "=" + all); });
        rhythms.forEach((t, r) -> j.add("r" + t + "=" + r.length() + "/" + Long.toHexString(r.steps())));
        written = j.toString();
        stored.set(written);
        seq.stored();
    }

    private void load(String s) {
        written = s; Arrays.fill(own, 0); modes.clear(); grids.clear(); switches.clear(); slices.clear(); rhythms.clear(); arps.clear(); storeAt = Long.MAX_VALUE;
        for (String part : s.split(";")) try {
            String[] kv = part.split("=");
            if (kv.length != 2) continue;
            if (kv[0].startsWith("t")) modes.put(Integer.parseInt(kv[0].substring(1)), Integer.parseInt(kv[1]));
            else if (kv[0].startsWith("g")) grids.put(Integer.parseInt(kv[0].substring(1)), Math.max(0, Math.min(Sequencer.GRIDS.length - 1, Integer.parseInt(kv[1]))));
            else if (kv[0].startsWith("c")) switches.put(Integer.parseInt(kv[0].substring(1)), Integer.parseInt(kv[1]) & 16383);
            else if (kv[0].startsWith("n")) slices.put(kv[0].substring(1), Integer.parseInt(kv[1]));
            else if (kv[0].startsWith("a")) { String[] v = kv[1].split("/"); int[] a = PLAIN.clone(); for (int i = 0; i < a.length && i < v.length; i++) a[i] = Math.max(0, Math.min(most(i), Integer.parseInt(v[i]))); arps.put(Integer.parseInt(kv[0].substring(1)), a); }
            else if (kv[0].startsWith("r")) { String[] r = kv[1].split("/"); rhythms.put(Integer.parseInt(kv[0].substring(1)), new Triggers.Rhythm(Math.max(1, Math.min(Sequencer.STEPS, Integer.parseInt(r[0]))), Long.parseUnsignedLong(r[1], 16))); }
            else for (int i : OWN) if (i == Integer.parseInt(kv[0])) own[i] = Integer.parseInt(kv[1]);
        } catch (NumberFormatException | ArrayIndexOutOfBoundsException e) { /* a part this version does not know */ }
        dirty.set(0, COUNT);
        seq.modeChanged();
    }
}
