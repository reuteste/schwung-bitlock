package bitlock;

import com.bitwig.extension.callback.ShortMidiDataReceivedCallback;
import com.bitwig.extension.controller.api.*;
import java.util.*;

/**
 * What the pads play through: Trigger mode, or in the other modes the arpeggiator and latch of our note input.
 *
 * Trigger mode: a rhythm that is in no clip plays the notes held on Move's pads, and nothing while none is held.
 * While the transport runs, the timing is Bitwig's: the arpeggiator of our note input repeats held notes exactly on the grid, and it gets them only
 * around the steps that are set. While the transport stands there is no grid, so the rhythm starts with the first pad and is played from here.
 *
 * There is only one arpeggiator, so Trigger mode has it to itself. An arpeggio is recorded by Bitwig's own overdub, exactly as it plays. The notes that
 * Bitwig reports as sounding are no use for that: they come every 50 ms, and shorter ones are left out.
 */
final class Triggers {
    static final int MODE = 4;

    record Rhythm(int length, long steps) {
        static final Rhythm NONE = new Rhythm(16, 0);
        boolean on(long step) { return (steps >> Math.floorMod(step, (long) length) & 1) == 1; }
        Rhythm with(int step, boolean on) { return new Rhythm(length, on ? steps | 1L << step : steps & ~(1L << step)); }
    }

    /** null instead of one: off. gate: a share of the rate, which is in beats. */
    record Arp(String pattern, double rate, int octaves, double gate, double human, boolean press) {
        static final Arp REPEAT = new Arp("all", Sequencer.STEP, 0, 1, 0, false);
        double steps() { return rate / Sequencer.STEP; }
    }

    /** So long before a trigger, in ms, its notes must be on their way at the latest. Measured in Bitwig 6.2 Beta 3: at 110 and 174 BPM all is right up to about 45 ms before. */
    private static final double SAFE = 52;
    /** Played from here, a note is this long, in steps. */
    private static final double GATE = .8;

    private final Sequencer seq;
    private final NoteInput pads;
    private final Arpeggiator arp;
    private final NoteLatch latch;
    private final SettableBeatTimeValue position;
    /** Note to velocity: what is held on Move, and what the note input has now. */
    private Map<Integer, Integer> hand = Map.of();
    private final Map<Integer, Integer> given = new TreeMap<>();
    /** What the last steps got, for recording, and up to which one it is written. */
    private static final int KEPT = 8;
    private final TreeMap<Long, Map<Integer, Integer>> fired = new TreeMap<>();
    private long written;
    /** Where the clip is: its first step was at transport step "phase", counted in its length. Bitwig tells its playhead late now and then, or skips a step, so several have to agree. */
    private int phase, agree, clipLength;
    private Rhythm shown;
    private boolean shuffles, set;
    /** What the arpeggiator does, and the values it has, which it keeps while it is off. */
    private Arp now, values;
    private int latched;
    /** The pads that are down, and the notes that sound because of them, which with latch goes on after. */
    private final Set<Integer> down = new TreeSet<>(), sounds = new TreeSet<>();
    private final SettableBooleanValue overdub;
    private boolean overdubs;
    private double at, told = Double.NaN;
    private int samples;
    private long atTime, since;

    Triggers(Sequencer seq, ControllerHost host, Transport transport) {
        this.seq = seq;
        pads = host.getMidiInPort(0).createNoteInput("Pads", "90????", "80????", "a0????");
        pads.setShouldConsumeEvents(false);
        host.getMidiInPort(0).setMidiCallback((ShortMidiDataReceivedCallback) this::pad);
        arp = pads.arpeggiator(); latch = pads.noteLatch();
        position = transport.getPosition();
        position.markInterested();
        overdub = transport.isClipLauncherOverdubEnabled();
        overdub.markInterested();
    }

    boolean on() { return seq.setup().mode(seq.track()) == MODE; }
    private Rhythm rhythm() { return seq.setup().rhythm(seq.track()); }

    void command(int type, int[] d) {
        if (type == Link.HAND) {
            Map<Integer, Integer> now = new TreeMap<>();
            for (int i = 1; i + 1 < d.length && now.size() < d[0]; i += 2) now.put(d[i], Math.max(1, d[i + 1]));
            if (hand.isEmpty()) since = seq.now();
            hand = now;
            tick(seq.now());
        } else if (Sequencer.need(d, 2)) {
            Rhythm r = rhythm();
            if (d[0] == 0 && Sequencer.need(d, 3) && d[1] < Sequencer.STEPS) r = r.with(d[1], d[2] == 1);
            else if (d[0] == 1) r = new Rhythm(Math.max(1, Math.min(Sequencer.STEPS, d[1])), r.steps());
            else if (d[0] == 2) { long s = 0; for (int i = 1; i < d.length && i <= 10; i++) s |= (long) d[i] << (i - 1) * 7; r = new Rhythm(r.length(), s); }
            seq.setup().rhythm(seq.track(), r);
        }
    }

    private void release() { hand = Map.of(); give(hand); }
    /** Another track, or Move is gone, or asked for: no note may hang. */
    void letGo() {
        release();
        if (latched > 0) latch.releaseNotes();
        if (arpeggiates()) arp.releaseNotes();
        down.clear(); sounds.clear(); seq.performance().padsUp();
    }

    /** Stop on Move: what sounds only because of latch ends too. */
    void halt() { if (latched > 0) { seq.performance().endAll(); letGo(); } }

    /* ---------- arpeggiator and latch */

    boolean arpeggiates() { return now != null && now != Arp.REPEAT; }
    boolean holds(int note) { return sounds.contains(note); }

    /** What the pads send, as the arpeggiator gets it too. */
    private void pad(int status, int note, int value) {
        int kind = status & 0xf0;
        if (kind == 0x90 && value > 0) {
            if (latched == 1 && down.isEmpty()) sounds.clear();
            down.add(note);
            if (latched != 2 || !sounds.remove(note)) sounds.add(note);
            if (arpeggiates()) seq.performance().arpeggio(note);
        } else if (kind == 0x90 || kind == 0x80) { down.remove(note); if (latched == 0) sounds.remove(note); }
        else if (kind == 0xa0) seq.performance().pressed(note, value);
    }

    /** Only while an arpeggio is recorded, and only if the clip in front is the one that plays, or while all goes to the arranger. Left alone if it is on already. */
    void overdub(boolean want) {
        if (want == overdubs || want && overdub.get()) return;
        overdub.set(overdubs = want);
    }

    private void latch(int want) {
        if (want == latched) return;
        if (want > 0) latch.mode().set(want == 1 ? "chord" : "toggle");
        latch.isEnabled().set(want > 0);
        latched = want;
        sounds.retainAll(down);
    }

    void tick(long now) {
        Rhythm r = rhythm();
        if (r != shown) { shown = r; byte[] b = new byte[11]; b[0] = (byte) r.length(); for (int i = 0; i < 10; i++) b[1 + i] = (byte) (r.steps() >>> i * 7 & 127); seq.link().set(Link.TRIGGERS, 0, b); }
        if (!seq.playing()) told = Double.NaN;
        latch(on() ? 0 : seq.setup().latch());
        if (!on() || r.steps() == 0) {
            release(); arrange(on() ? null : seq.setup().arp()); head(-1);
            overdub(seq.arranger().writes() || arpeggiates() && seq.playing() && seq.runs() && seq.performance().recording() && seq.link().isUp());
            return;
        }
        overdub(seq.arranger().writes());
        if (seq.playing()) {
            double p = steps(now);
            long step = (long) Math.floor(p), next = p - step < turn(step) ? step : step + 1;
            arrange(Arp.REPEAT);
            give(r.on(next) ? hand : Map.of());
            if (p < next) { fired.put(next, r.on(next) ? hand : Map.of()); if (fired.size() > KEPT) fired.pollFirstEntry(); }
            record(p);
            head((int) Math.floorMod(step, (long) r.length()));
        } else {
            arrange(null);
            double p = (now - since) / seq.stepMs();
            long step = (long) Math.floor(p);
            give(r.on(step) && p - step < GATE ? hand : Map.of());
            head(hand.isEmpty() ? -1 : (int) (step % r.length()));
        }
    }

    /** The playhead of the clip has come to a step. */
    void moved(int x) {
        if (!on() || !seq.playing() || Double.isNaN(told) || x < seq.from()) { agree = 0; return; }
        int length = Math.max(1, seq.to() - seq.from()), is = (int) Math.floorMod(Math.round(steps(seq.now())) - (x - seq.from()), (long) length);
        if (length != clipLength) agree = 0;
        clipLength = length;
        if (agree == 0) { phase = is; agree = 1; } else agree = is == phase ? Math.min(6, agree + 1) : agree - 1;
    }

    /** Writes what has sounded, a little after the step began: a note written before that would sound a second time. */
    private void record(double p) {
        long to = (long) Math.floor(p - 30 / seq.stepMs());
        if (to < written || to - written > KEPT) written = to;
        if (seq.head() < 0) { written = to; agree = 0; }
        if (agree < 2) return;   /* catches up later */
        while (written < to) {
            Map<Integer, Integer> notes = fired.getOrDefault(++written, Map.of());
            int x = seq.from() + (int) Math.floorMod(written - phase, (long) clipLength);
            if (x < Sequencer.LONG) notes.forEach((n, v) -> seq.performance().played(x, n, v));
        }
    }

    /** Where the transport is, in steps. Bitwig tells it in uneven jumps, so they are averaged, unless it went somewhere else. */
    private double steps(long now) {
        double is = position.get() / Sequencer.STEP, p = at + (now - atTime) / seq.stepMs();
        if (is != told) {
            if (Double.isNaN(told) || Math.abs(is - p) > 1) { p = is; samples = 0; agree = 0; fired.clear(); } else p += (is - p) / Math.min(12, ++samples + 1);
            told = is;
        }
        at = p; atTime = now;
        return p;
    }

    /** How much of a step has passed when the notes for the next one are given: in the middle between the trigger before and the last safe moment. Swing moves both triggers. */
    private double turn(long step) {
        double ms = seq.stepMs();
        return Math.max(0, ms - SAFE) / 2 / ms + (seq.setup().swing(step) + seq.setup().swing(step + 1)) / 2;
    }

    private void give(Map<Integer, Integer> want) {
        if (want.equals(given)) return;
        for (int n : new ArrayList<>(given.keySet())) if (!want.containsKey(n)) { given.remove(n); pads.sendRawMidiEvent(0x80, n, 0); }
        want.forEach((n, v) -> { if (given.put(n, v) == null) pads.sendRawMidiEvent(0x90, n, v); });
    }

    private void arrange(Arp want) {
        if (want != null && shuffles != seq.setup().shuffles()) arp.shuffle().set(shuffles = !shuffles);
        if (set && Objects.equals(want, now) && (want == Arp.REPEAT) == (now == Arp.REPEAT)) return;
        give(Map.of());
        if (want != null || !set) {
            Arp w = want == null ? Arp.REPEAT : want, v = values;
            if (v == null) { arp.isFreeRunning().set(false); arp.terminateNotesImmediately().set(false); }
            if (v == null || !v.pattern.equals(w.pattern)) arp.mode().set(w.pattern);
            if (v == null || v.octaves != w.octaves) arp.octaves().set(w.octaves);
            if (v == null || v.rate != w.rate) arp.rate().set(w.rate);
            if (v == null || v.gate != w.gate) arp.gateLength().set(w.gate);
            if (v == null || v.human != w.human) arp.humanize().set(w.human);
            if (v == null || v.press != w.press) arp.usePressureToVelocity().set(w.press);
            values = w;
        }
        if (!set || (want == null) != (now == null)) arp.isEnabled().set(want != null);
        set = true; now = want;
    }

    private void head(int step) { seq.link().set(Link.TRIGGERS, 1, new byte[] { (byte) (step < 0 ? Sequencer.NONE : step) }); }
}
