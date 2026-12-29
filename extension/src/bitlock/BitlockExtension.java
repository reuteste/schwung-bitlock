package bitlock;

import com.bitwig.extension.callback.*;
import com.bitwig.extension.controller.ControllerExtension;
import com.bitwig.extension.controller.ControllerExtensionDefinition;
import com.bitwig.extension.controller.api.*;
import java.text.Normalizer;
import java.util.HexFormat;
import java.util.Map;

/** Connection, tracks, transport and pads. The sequencer is in Sequencer. */
public class BitlockExtension extends ControllerExtension implements Link.Commands {
    private static final int TRACKS = Sequencer.TRACKS, STRIPS = Mixer.STRIPS;
    private final boolean[] exists = new boolean[STRIPS], mute = new boolean[STRIPS], selected = new boolean[STRIPS];
    private final int[][] color = new int[STRIPS][3];
    private final String[] name = new String[STRIPS];
    private Link link;
    private TrackBank bank;
    private Transport transport;
    private Sequencer seq;
    private boolean playing, fill, closed;
    private double bpm;

    protected BitlockExtension(ControllerExtensionDefinition d, ControllerHost host) { super(d, host); }

    @Override public void init() {
        ControllerHost host = (ControllerHost) getHost();
        MidiOut out = host.getMidiOutPort(0);
        link = new Link(out::sendSysexBytes, this);
        host.getMidiInPort(0).setSysexCallback(hex -> link.receive(HexFormat.of().parseHex(hex), now()));

        CursorTrack cursor = host.createCursorTrack("BITLOCK", "Bitlock", Sequencer.SENDS, Sequencer.SCENES, true);
        cursor.playingNotes().addValueObserver((ObjectValueChangedCallback) v -> notes((PlayingNote[]) v));
        bank = host.createMainTrackBank(TRACKS, Sequencer.SENDS, Sequencer.SCENES);
        bank.setContentFilter(TrackBankContentFilter.ALL_CHANNELS);   /* also those in folded groups, so that no place shifts when one is folded */
        transport = host.createTransport();
        seq = new Sequencer(host, cursor, bank, transport, link, BitlockExtension::now, () -> playing, () -> bpm, this::transport);
        for (int n = 0; n < STRIPS; n++) {
            int i = n;
            Track t = item(i);
            name[i] = "";
            t.exists().addValueObserver((BooleanValueChangedCallback) v -> { exists[i] = v; track(i); });
            t.mute().addValueObserver((BooleanValueChangedCallback) v -> { mute[i] = v; track(i); });
            t.name().addValueObserver((StringValueChangedCallback) v -> { name[i] = (String) v; track(i); });
            t.color().addValueObserver((ColorValueChangedCallback) (r, g, b) -> { color[i] = new int[] { b7(r), b7(g), b7(b) }; track(i); });
            if (i < TRACKS) t.createEqualsValue(cursor).addValueObserver((BooleanValueChangedCallback) v -> { selected[i] = v; if (v) seq.chosen(i); track(i); });
        }
        transport.isPlaying().addValueObserver((BooleanValueChangedCallback) v -> { playing = v; transport(); });
        transport.isFillModeActive().addValueObserver((BooleanValueChangedCallback) v -> { fill = v; transport(); });
        transport.tempo().value().addRawValueObserver((DoubleValueChangedCallback) v -> { bpm = v; transport(); });

        link.start();
        host.scheduleTask(this::tick, 10);
        host.println("Bitlock " + getExtensionDefinition().getVersion() + " started");
    }

    private void tick() {
        if (closed) return;
        try { seq.tick(); } catch (RuntimeException e) { error(e); }
        link.tick(now());
        ((ControllerHost) getHost()).scheduleTask(this::tick, 10);
    }

    private void error(RuntimeException e) {
        ControllerHost host = (ControllerHost) getHost();
        host.showPopupNotification("Bitlock error: " + e);
        host.errorln("Bitlock: " + e + " at " + (e.getStackTrace().length > 0 ? e.getStackTrace()[0] : "?"));
    }

    @Override public void exit() { closed = true; seq.triggers().overdub(false); seq.loops().restore(); link.close(); }
    @Override public void flush() { }

    @Override public void connected(boolean on) { if (!on) seq.triggers().letGo(); ((ControllerHost) getHost()).showPopupNotification(on ? "Move connected" : "Move disconnected"); }

    @Override public void command(int type, int[] d) {
        if (d.length < 1) return;
        try { if (type == Link.MUTE) { if (d[0] < STRIPS && exists[d[0]]) item(d[0]).mute().set(!mute[d[0]]); return; }
            if (type == Link.FILL) { transport.isFillModeActive().set(d[0] == 1); return; }
            if (type > Link.PLAY) { seq.command(type, d); return; } } catch (RuntimeException e) { error(e); return; }
        if (type == Link.SELECT && d[0] < TRACKS && exists[d[0]]) {
            seq.leaving();
            Sequencer.select(item(d[0]));
        } else if (type == Link.PLAY) { if (d[0] == 1) { if (!seq.launch()) transport.play(); } else { transport.stop(); seq.triggers().halt(); } }
    }

    private Track item(int i) { return seq.strip(i); }

    private void track(int i) {
        byte[] text = exists[i] ? ascii(name[i], 24) : new byte[0], b = new byte[4 + text.length];
        b[0] = (byte) ((exists[i] ? 1 : 0) | (mute[i] ? 2 : 0) | (exists[i] && selected[i] ? 4 : 0));
        for (int c = 0; c < 3; c++) b[1 + c] = (byte) color[i][c];
        System.arraycopy(text, 0, b, 4, text.length);
        link.set(Link.TRACK, i, b);
    }

    private void notes(PlayingNote[] n) {
        byte[] b = new byte[Math.min(16, n.length)];
        for (int i = 0; i < b.length; i++) b[i] = (byte) n[i].pitch();
        link.set(Link.NOTES, 0, b);
    }

    private void transport() {
        int t = (int) Math.round(bpm * 10);
        link.set(Link.TRANSPORT, 0, new byte[] { (byte) (playing ? 1 : 0), (byte) (t >> 7 & 127), (byte) (t & 127), (byte) (fill ? 1 : 0), (byte) seq.arranger().flags(), (byte) seq.arranger().left() });
    }

    private static long now() { return System.nanoTime() / 1_000_000; }
    private static int b7(float v) { return Math.round(Math.max(0, Math.min(1, v)) * 127); }

    /** The vowels of the filter "Vowels" in phonetic letters, and how they are written on Move: e- is an e with a stroke. */
    private static final Map<String, String> VOWELS = Map.ofEntries(Map.entry("ɪ", "I"), Map.entry("ʏ", "Y"), Map.entry("ɨ", "i-"), Map.entry("ʉ", "u-"), Map.entry("ɯ", "uu"), Map.entry("ø", "oe"), Map.entry("ɘ", "e-"), Map.entry("ɵ", "o-"), Map.entry("ɣ", "ov"), Map.entry("ɤ", "ov"), Map.entry("ə", "uh"), Map.entry("ɛ", "eh"),
        Map.entry("œ", "oeh"), Map.entry("ɜ", "er"), Map.entry("ɞ", "or"), Map.entry("ʌ", "ah"), Map.entry("ɔ", "aw"), Map.entry("æ", "ae"), Map.entry("ɐ", "ar"), Map.entry("Œ", "OE"), Map.entry("ɶ", "OE"), Map.entry("ɑ", "aa"), Map.entry("ɒ", "ao"));

    /** Move's font is ASCII: "Bässe" becomes "Basse", anything else unknown "?". */
    static byte[] ascii(String s, int max) {
        s = VOWELS.getOrDefault(s, s);
        String t = Normalizer.normalize(s.replace("ß", "ss"), Normalizer.Form.NFD).replaceAll("\\p{M}", "");
        byte[] b = new byte[Math.min(max, t.length())];
        for (int i = 0; i < b.length; i++) { char c = t.charAt(i); b[i] = (byte) (c >= 32 && c < 127 ? c : '?'); }
        return b;
    }
}
