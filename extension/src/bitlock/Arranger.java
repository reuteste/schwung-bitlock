package bitlock;

import com.bitwig.extension.callback.BooleanValueChangedCallback;
import com.bitwig.extension.controller.api.*;

/**
 * Recording into Bitwig's arranger, started from Move: the clips that play, with their locks, what is played live, and turned knobs as automation. Bitwig writes all
 * of it. Notes played over a clip only arrive if the launcher's overdub is on, which writes them into that clip too, so it is on for as long as this lasts.
 */
final class Arranger {
    /** Bitwig first tells the place where the recording will begin, then goes back for the count-in. */
    private static final long GOES_BACK = 600;
    private final Sequencer seq;
    private final Transport transport;
    private final Runnable changed;
    private final SettableBooleanValue record;
    private final BooleanValue launcher;
    private final BeatTimeValue position;
    private final SettableBeatTimeValue marker;
    private final SettableEnumValue roll;
    /** ours: started from Move. on: as Bitwig tells it, a little later. */
    private boolean ours, on, plays, counts;
    /** The clip has still to be started. */
    private boolean waits;
    private double begin;
    private long playsAt;
    private int left;

    Arranger(Sequencer seq, Transport transport, Runnable changed) {
        this.seq = seq; this.transport = transport; this.changed = changed;
        record = transport.isArrangerRecordEnabled(); launcher = transport.isLauncherActive(); position = transport.playPosition(); marker = transport.playStartPosition();
        roll = transport.preRoll(); position.markInterested(); marker.markInterested(); roll.markInterested();
        record.addValueObserver((BooleanValueChangedCallback) v -> { on = v; if (!v) ours = false; changed.run(); });
        launcher.addValueObserver((BooleanValueChangedCallback) v -> changed.run());
    }

    /** 0: start or end the recording, 1: the arranger plays again, not the clips */
    void command(int what) {
        if (what == 1) { transport.returnToArrangement(); if (!seq.playing()) transport.play(); }
        else if (ours || on) end();
        else {
            ours = true; record.set(true); changed.run();
            if (seq.playing()) return;
            /* a clip that starts the transport goes without a count-in: so with one, it waits for the end of it */
            waits = !"none".equals(roll.get());
            if (waits || !seq.launch()) transport.play();
        }
    }

    private void end() { ours = waits = false; record.set(false); changed.run(); }

    /** Bitwig records the notes from the pads, not Bitlock. */
    boolean writes() { return ours; }
    /** 1: recording, 2: clips play instead of what is in the arranger */
    int flags() { return (ours || on ? 1 : 0) | (launcher.get() ? 2 : 0); }
    /** Beats until the recording begins. */
    int left() { return left; }

    void tick(long now) {
        boolean p = seq.playing();
        if (p != plays) {
            if (p) { begin = marker.get(); playsAt = now; counts = true; }
            else if (ours) end();   /* Play would go on over what was just recorded */
            plays = p;
        }
        int n = 0;
        if (p && counts && (ours || on)) {
            double beats = begin - position.get();
            /* on the beat on which the recording begins. Bitwig keeps to it, if it is asked in time */
            boolean whole = Math.abs(begin - Math.rint(begin)) < .001;
            if (waits && beats < (whole ? 1 : .001) && (left > 0 || now - playsAt > GOES_BACK)) { waits = false; seq.launch(whole && beats > .05 ? "1/4" : "none"); }
            if (beats > .001) n = (int) Math.min(127, Math.ceil(beats - .001));
            else if (left > 0 || now - playsAt > GOES_BACK) counts = false;
        }
        if (n != left) { left = n; changed.run(); }
    }
}
