package bitlock;

import com.bitwig.extension.callback.*;
import com.bitwig.extension.controller.api.*;
import java.util.*;

/**
 * One kind of fader (volume, pan or a send) of the eight tracks Move shows. After the main tracks come seven effect tracks and the master. Nothing is sent while the mixer is closed.
 * Two kinds are different: SIDES is the side of the crossfader a track is on, and with STEMS the eight are not tracks but the stems of the project.
 */
final class Mixer {
    private static final int KINDS = 2 + Sequencer.SENDS, SIDES = 8, STEMS = 9, NONE = 127, TITLE = 127;
    private static final List<String> SIDE = List.of("A", "AB", "B");
    static final int SHOWN = 8, EFFECTS = 7, MASTER = Sequencer.TRACKS + EFFECTS, STRIPS = MASTER + 1;
    private final Link link;
    private final Track[] track = new Track[STRIPS];
    private final Parameter[][] fader = new Parameter[STRIPS][KINDS];   /* null: the master has no sends */
    private final Stem[] stem = new Stem[SHOWN];
    private final BitSet dirty = new BitSet();
    private int kind = NONE, bank;
    /** The tracks Move shows: eight in a row, or, beside folded groups, those it has named. */
    private int[] shown = row(0);

    /** All that has a fader on Move, in its order there. */
    static Track[] strips(ControllerHost host, TrackBank main) {
        Track[] all = new Track[STRIPS];
        TrackBank effects = host.createEffectTrackBank(EFFECTS, Sequencer.SENDS, 0);
        for (int i = 0; i < MASTER; i++) all[i] = (Track) (i < Sequencer.TRACKS ? main.getItemAt(i) : effects.getItemAt(i - Sequencer.TRACKS));
        all[MASTER] = host.createMasterTrack(0);
        return all;
    }

    Mixer(Track[] strips, Link link, ControllerHost host) {
        this.link = link;
        StemBank stems = host.createStemBank(SHOWN);
        for (int i = 0; i < SHOWN; i++) {
            int n = i;
            Stem s = stem[i] = (Stem) stems.getItemAt(i);
            Runnable change = () -> { if (kind == STEMS) dirty.set(bank * SHOWN + n); };
            for (BooleanValue v : new BooleanValue[] { s.exists(), s.mute(), s.solo() }) v.addValueObserver((BooleanValueChangedCallback) v1 -> change.run());
            s.name().addValueObserver((StringValueChangedCallback) v -> change.run());
            s.volume().value().addValueObserver((DoubleValueChangedCallback) v -> change.run());
            s.volume().value().displayedValue().addValueObserver((StringValueChangedCallback) v -> change.run());
        }
        for (int t = 0; t < STRIPS; t++) {
            int i = t;
            Track tr = track[t] = strips[t];
            tr.exists().addValueObserver((BooleanValueChangedCallback) v -> all());
            tr.solo().addValueObserver((BooleanValueChangedCallback) v -> dirty.set(i));
            tr.arm().addValueObserver((BooleanValueChangedCallback) v -> dirty.set(i));
            if (t != MASTER) tr.crossFadeMode().addValueObserver((EnumValueChangedCallback) v -> { if (kind == SIDES) dirty.set(i); });
            for (int k = 0; k < (t == MASTER ? 2 : KINDS); k++) {
                int n = k;
                Parameter q = fader[t][k] = k == 0 ? tr.volume() : k == 1 ? tr.pan() : (Parameter) tr.sendBank().getItemAt(k - 2);
                q.exists().addValueObserver((BooleanValueChangedCallback) v -> all());
                q.name().addValueObserver((StringValueChangedCallback) v -> { if (n == kind) dirty.set(TITLE); });
                q.value().addValueObserver((DoubleValueChangedCallback) v -> { if (n == kind) dirty.set(i); });
                q.value().displayedValue().addValueObserver((StringValueChangedCallback) v -> { if (n == kind) dirty.set(i); });
            }
        }
    }

    boolean open() { return kind != NONE; }
    int[] shown() { return shown; }
    static int[] row(int bank) { int[] t = new int[SHOWN]; for (int i = 0; i < SHOWN; i++) t[i] = bank * SHOWN + i; return t; }
    private void all() { dirty.set(0, STRIPS); dirty.set(TITLE); }
    private boolean has(int t, int k) { return fader[t][k] != null && fader[t][k].exists().get(); }
    private int sends() { int n = 0; for (int k = 2; k < KINDS; k++) for (int t = 0; t < STRIPS; t++) if (has(t, k)) n = k - 1; return n; }

    void command(int type, int[] d) {
        if (type == Link.MIX_SHOW) { kind = d[0] <= STEMS ? d[0] : NONE; bank = d.length > 1 ? Math.min(d[1], STRIPS / SHOWN - 1) : 0; shown = d.length > 2 && kind != STEMS ? Arrays.stream(d, 2, Math.min(d.length, 2 + SHOWN)).filter(t -> t < STRIPS).toArray() : row(bank); all(); return; }
        if (!Sequencer.need(d, 2) || d[type == Link.MIX_SET ? 0 : 1] >= STRIPS) return;
        if (type == Link.MIX_SET) {
            if (!Sequencer.need(d, 4)) return;
            double v = Sequencer.share(d[2] << 7 | d[3]);
            if (d[1] == SIDES) { if (d[0] != MASTER && track[d[0]].exists().get()) track[d[0]].crossFadeMode().set(SIDE.get((int) Math.round(v * 2))); return; }
            if (d[1] == STEMS) { if (d[0] < SHOWN && stem[d[0]].exists().get()) stem[d[0]].volume().value().setImmediately(v); return; }
            if (d[1] >= KINDS) return;
            Parameter q = fader[d[0]][d[1]];
            if (has(d[0], d[1])) q.value().setImmediately(v);
        } else if (d[0] > 1) {
            if (d[1] >= SHOWN || !stem[d[1]].exists().get()) return;
            SettableBooleanValue v = d[0] == 2 ? stem[d[1]].solo() : stem[d[1]].mute();
            v.set(!v.get());
        } else {
            Track t = track[d[1]];
            if (!t.exists().get()) return;
            /* not toggle(): solo and arm would switch the other tracks off, depending on Bitwig's settings */
            SettableBooleanValue v = d[0] == 0 ? t.solo() : t.arm();
            v.set(!v.get());
        }
    }

    void tick() {
        if (kind == NONE || dirty.isEmpty()) return;
        for (int t : shown) if (dirty.get(t)) {
            if (kind == SIDES) {
                boolean on = track[t].exists().get();
                int at = Math.max(0, t == MASTER ? 0 : SIDE.indexOf(String.valueOf(track[t].crossFadeMode().get())));
                strip(t, on, track[t].solo().get(), track[t].arm().get(), on && t != MASTER, at / 2.0, SIDE.get(at));
                continue;
            }
            if (kind == STEMS) {
                Stem s = stem[t - bank * SHOWN];
                boolean on = s.exists().get();
                byte[] text = BitlockExtension.ascii(on ? (String) s.name().get() : "", 24), b = new byte[1 + text.length];
                b[0] = (byte) ((on ? 1 : 0) | (s.mute().get() ? 2 : 0));
                System.arraycopy(text, 0, b, 1, text.length);
                link.set(Link.STEMS, t - bank * SHOWN, b);
                strip(t, on, s.solo().get(), false, on, s.volume().value().get(), (String) s.volume().value().displayedValue().get());
                continue;
            }
            Parameter q = fader[t][kind];
            boolean on = track[t].exists().get(), has = on && has(t, kind);
            strip(t, on, track[t].solo().get(), track[t].arm().get(), has, has ? q.value().get() : 0, has ? (String) q.value().displayedValue().get() : "");
        }
        if (dirty.get(TITLE)) {   /* after the faders: with it Move knows that they are the right ones */
            String s = kind == 0 ? "Volume" : kind == 1 ? "Pan" : kind == SIDES ? "Crossfade" : kind == STEMS ? "Stems" : "";
            for (int t = 0; t < STRIPS && s.isEmpty(); t++) if (has(t, kind)) s = (String) fader[t][kind].name().get();
            byte[] text = BitlockExtension.ascii(s, 16), b = new byte[3 + text.length];
            b[0] = (byte) kind; b[1] = (byte) (2 + sends()); b[2] = (byte) bank;
            System.arraycopy(text, 0, b, 3, text.length);
            link.set(Link.MIXER, TITLE, b);
        }
        dirty.clear();
    }

    private void strip(int i, boolean on, boolean solo, boolean arm, boolean has, double value, String words) {
        byte[] text = has ? BitlockExtension.ascii(words, 12) : new byte[0], b = new byte[4 + text.length];
        int v = has ? (int) Math.round(value * 16383) : 0;
        b[0] = (byte) kind; b[1] = (byte) ((on ? 1 : 0) | (solo ? 2 : 0) | (arm ? 4 : 0) | (has ? 8 : 0)); b[2] = (byte) (v >> 7); b[3] = (byte) (v & 127);
        System.arraycopy(text, 0, b, 4, text.length);
        link.set(Link.MIXER, i, b);
    }
}
