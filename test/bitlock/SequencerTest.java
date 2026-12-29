package bitlock;
import java.util.*;
import java.util.function.*;

/** Drives the real Sequencer and Link with Move's commands against FakeApi. */
public class SequencerTest {
    static long now = 1000;
    public interface Api { Object host(); Object track(); void settle(); }
    static Link link; static Sequencer seq; static Runnable settle;
    public static boolean playing;
    /** What the extension does when Move is gone, and the sequencer on another track. */
    public static void gone() { seq.triggers().letGo(); }
    /** Stop on Move. */
    public static void halt() { seq.triggers().halt(); }
    /** What Move is told about the arranger: recording and clips as flags, then the beats of the count-in that are left. */
    public static int[] arranger() { return new int[] { seq.arranger().flags(), seq.arranger().left() }; }
    public static boolean launch() { return seq.launch(); }
    public static void chosen(int i) { seq.chosen(i); }
    public static java.util.List<String> parts(String... pages) { return Modules.chosen(pages); }
    static final Map<Integer, int[]> state = new HashMap<>();
    public static void boot(Object host, Object track, Object bank, Runnable settle) {
        SequencerTest.settle = settle;
        link = new Link(b -> { if ((b[4] & 255) >= 0x50) { int[] d = new int[b.length - 8]; for (int i = 0; i < d.length; i++) d[i] = b[7 + i]; state.put(b[4] << 7 | b[6], d); } }, new Link.Commands() {
            public void command(int t, int[] d) { seq.command(t, d); } public void connected(boolean on) { } });
        seq = new Sequencer((com.bitwig.extension.controller.api.ControllerHost) host, (com.bitwig.extension.controller.api.CursorTrack) track, (com.bitwig.extension.controller.api.TrackBank) bank, ((com.bitwig.extension.controller.api.ControllerHost) host).createTransport(), link, () -> now, () -> playing, () -> 125, () -> { });
        send(Link.HELLO, Link.VERSION, 1, 1); run(500);
    }
    public static void send(int type, int... d) { byte[] b = new byte[d.length + 6]; b[0] = (byte) 0xf0; b[1] = 0x7d; b[2] = 0x42; b[3] = 0x4c; b[4] = (byte) type; for (int i = 0; i < d.length; i++) b[5 + i] = (byte) d[i]; b[b.length - 1] = (byte) 0xf7; link.receive(b, now); }
    public static void run(int ms) { run(ms, 10); }
    /** With a longer time from tick to tick, as real Bitwig has: 24 ms. */
    public static void run(int ms, int tick) { for (int i = 0; i < ms; i += tick) { now += tick; settle.run(); seq.tick(); if (now % 1000 == 0) send(Link.PING); link.tick(now); } }
    public static String place() { return seq.place(seq.page()); }
    public static int slice(double v, int count) { return Slices.at(v, count); }
    public static double lock(int slice, int count, double base) { return Slices.lock(slice, count, base); }
    public static int[] state(int type, int i) { return state.get(type << 7 | i); }
}
