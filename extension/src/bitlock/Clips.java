package bitlock;

import com.bitwig.extension.callback.*;
import com.bitwig.extension.controller.api.*;
import java.util.*;

/** The clips of four tracks at a time, one by one: Move's clip screen. Patterns, one scene for all tracks, stay with Sequencer. */
final class Clips {
    static final int ROWS = 4, NONE = Sequencer.NONE;
    private static final int THERE = 1, PLAYS = 2, WILL_PLAY = 4, RECORDS = 8, WILL_RECORD = 16, WILL_STOP = 32;
    private final Sequencer seq;
    private final ControllerHost host;
    private final ClipLauncherSlotBank[] slots;
    private final int[][] state;
    private final int[] rows = { NONE, NONE, NONE, NONE };
    private boolean dirty;

    Clips(Sequencer seq, ControllerHost host, TrackBank tracks) {
        this.seq = seq; this.host = host; slots = new ClipLauncherSlotBank[Sequencer.TRACKS];
        state = new int[slots.length][Sequencer.SCENES];
        for (int n = 0; n < slots.length; n++) {
            int t = n;
            slots[t] = ((Track) tracks.getItemAt(t)).clipLauncherSlotBank();
            slots[t].addHasContentObserver((IndexedBooleanValueChangedCallback) (i, v) -> { set(t, i, THERE, v); seq.clipsMoved(); });
            slots[t].addIsPlayingObserver((IndexedBooleanValueChangedCallback) (i, v) -> { set(t, i, PLAYS, v); seq.patternsChanged(); });
            slots[t].addIsPlaybackQueuedObserver((IndexedBooleanValueChangedCallback) (i, v) -> set(t, i, WILL_PLAY, v));
            slots[t].addIsRecordingObserver((IndexedBooleanValueChangedCallback) (i, v) -> set(t, i, RECORDS, v));
            slots[t].addIsRecordingQueuedObserver((IndexedBooleanValueChangedCallback) (i, v) -> set(t, i, WILL_RECORD, v));
            slots[t].addIsStopQueuedObserver((IndexedBooleanValueChangedCallback) (i, v) -> set(t, i, WILL_STOP, v));
        }
    }

    private void set(int t, int s, int flag, boolean on) {
        if (s < 0 || s >= Sequencer.SCENES) return;
        if (on) state[t][s] |= flag; else state[t][s] &= ~flag;
        for (int r : rows) if (r == t) dirty = true;
    }

    private boolean has(int t, int s) { return (state[t][s] & THERE) != 0; }
    /** A pattern has a clip on some track, or one of them plays. */
    boolean any(int s) { return any(s, THERE); }
    boolean anyPlays(int s) { return any(s, PLAYS); }
    boolean plays(int t, int s) { return (state[t][s] & PLAYS) != 0; }
    private boolean any(int s, int flag) { for (int[] t : state) if ((t[s] & flag) != 0) return true; return false; }

    void tick() {
        if (!dirty) return;
        dirty = false;
        for (int r = 0; r < ROWS; r++) {
            if (rows[r] >= slots.length) continue;
            byte[] b = new byte[1 + Sequencer.SCENES];
            b[0] = (byte) rows[r];
            for (int s = 0; s < Sequencer.SCENES; s++) b[1 + s] = (byte) state[rows[r]][s];
            seq.link().set(Link.CLIPS, r, b);
        }
    }

    void command(int type, int[] d) {
        if (type == Link.CLIP_ROWS) { for (int r = 0; r < ROWS; r++) rows[r] = r < d.length ? d[r] : NONE; dirty = true; return; }
        if (!Sequencer.need(d, 3) || d[1] >= slots.length || d[2] >= Sequencer.SCENES) return;
        int t = d[1], s = d[2];
        switch (d[0]) {
            case 0 -> tap(t, s);
            case 1 -> clear("Delete clip", each(t), s);
            case 2 -> { if (Sequencer.need(d, 5) && d[3] < slots.length && d[4] < Sequencer.SCENES) copy(d[3], d[4], t, s); }
            default -> { }
        }
    }

    /** A clip that plays stops, another one starts; an empty place is only chosen. With all of them Move's steps go there. */
    private void tap(int t, int s) {
        int is = state[t][s];
        if (seq.playing() && (is & PLAYS) != 0 && (is & WILL_STOP) == 0) slots[t].stop();
        else if ((is & THERE) != 0) slots[t].launch(s);
        seq.pick(t, s);
    }

    /** On all tracks. What a group shows are the clips of its tracks. */
    void clearPattern(int s) { List<Integer> all = new ArrayList<>(); for (int t = 0; t < slots.length; t++) if (!seq.places().isGroup(t)) all.add(t); clear("Clear pattern", all, s); }
    private void clear(String what, List<Integer> tracks, int s) { List<DeleteableObject> l = new ArrayList<>(); for (int c : tracks) if (has(c, s)) l.add(slot(c, s)); delete(what, l); }

    /** Between two tracks, or inside one. A group has no clips of its own, so there it is all its tracks, and only in the same group. */
    private void copy(int from, int a, int to, int b) {
        if (from == to && a == b || from != to && (seq.places().isGroup(from) || seq.places().isGroup(to)) || !has(from, a)) return;
        List<DeleteableObject> old = new ArrayList<>();
        List<Integer> go = new ArrayList<>();
        for (int c : each(from)) if (has(c, a)) go.add(c); else if (has(c, b)) old.add(slot(c, b));
        seq.withScene(b, () -> {
            for (int c : go) slot(from == to ? c : to, b).replaceInsertionPoint().copySlotsOrScenes(slot(c, a));
            delete("Replace clips", old);
        });
    }

    private List<Integer> each(int t) { return seq.places().isGroup(t) ? seq.places().inside(t) : List.of(t); }
    private ClipLauncherSlot slot(int t, int s) { return (ClipLauncherSlot) slots[t].getItemAt(s); }
    private void delete(String what, List<DeleteableObject> l) { if (!l.isEmpty()) host.deleteObjects(what, l.toArray(new DeleteableObject[0])); }
}
