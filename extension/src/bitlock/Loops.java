package bitlock;

import com.bitwig.extension.callback.*;
import com.bitwig.extension.controller.api.*;

/** On an audio track the sixteen steps of Move are its clips: an empty one is recorded into, a recorded one is played or stopped. */
final class Loops {
    private static final int RECORDS = 32, WAITS = 64;
    private final Sequencer seq;
    private final ControllerHost host;
    private final CursorTrack track;
    private final ClipLauncherSlotBank slots;
    private final Transport transport;
    /** recording: now. asked: from the next bar on. starting: will be played. */
    private final boolean[] recording = new boolean[Sequencer.SCENES], asked = new boolean[Sequencer.SCENES], starting = new boolean[Sequencer.SCENES];
    private int refused;
    /** When recording begins on the project's launch timing, which is off while a loop is about to start together with the transport; when that was, and which step. */
    private final SettableEnumValue timing;
    private final SettableBeatTimeValue marker;
    private String kept;
    private long keptAt;
    private int first;

    Loops(Sequencer seq, ControllerHost host, CursorTrack track, ClipLauncherSlotBank slots, Transport transport) {
        this.seq = seq; this.host = host; this.track = track; this.slots = slots; this.transport = transport;
        track.arm().markInterested();
        timing = transport.defaultLaunchQuantization(); timing.markInterested();
        marker = transport.playStartPosition(); marker.markInterested();
        slots.addIsRecordingObserver((IndexedBooleanValueChangedCallback) (i, v) -> { recording[i] = v; seq.patternsChanged(); });
        slots.addIsRecordingQueuedObserver((IndexedBooleanValueChangedCallback) (i, v) -> { asked[i] = v; seq.patternsChanged(); });
        slots.addIsPlaybackQueuedObserver((IndexedBooleanValueChangedCallback) (i, v) -> { starting[i] = v; seq.patternsChanged(); });
        tell();
    }

    int flags(int s) { return (recording[s] ? RECORDS : 0) | (asked[s] || starting[s] ? WAITS : 0); }

    /** op 0: the step was pressed, 1: its clip goes */
    void command(int op, int s) {
        if (track.canHoldNoteData().get() || !track.canHoldAudioData().get()) return;
        ClipLauncherSlot slot = (ClipLauncherSlot) slots.getItemAt(s);
        if (op == 1) { if (seq.holds(s)) slot.deleteObject(); }
        else if (recording[s]) slot.launch();   /* ends it on the next bar and goes on with what was recorded */
        else if (asked[s]) track.stop();
        else if (!seq.holds(s)) seq.withScene(s, () -> record(s));
        else if (seq.sounds(s) && seq.playing()) track.stop();
        else slot.launch();
    }

    /** Bitwig arms no track without an input, and only its answer tells. */
    private void record(int s) {
        if (track.arm().get()) { start(s); return; }
        track.arm().set(true);
        host.scheduleTask(() -> { if (track.arm().get()) start(s); else { refused++; tell(); } }, 200);
    }

    /**
     * While the transport stands, Bitwig counts in when it starts, and then waits for the next bar as well: one bar too many. Without launch timing the loop begins where the
     * count ends. That is only in time if it is a bar, so with the play marker elsewhere the next bar is right. There Bitwig forgets a recording asked for before it plays.
     */
    private void start(int s) {
        ClipLauncherSlot slot = (ClipLauncherSlot) slots.getItemAt(s);
        if (seq.playing()) { slot.record(); return; }
        double in = marker.get() / 4;
        if (Math.abs(in - Math.rint(in)) > .001) { transport.play(); host.scheduleTask(slot::record, 60); return; }
        if (kept == null && !timing.get().equals("none")) { kept = timing.get(); keptAt = seq.now(); first = s; timing.set("none"); }
        slot.record();
        transport.play();
    }

    void tick(long now) { if (kept != null && (recording[first] || now - keptAt > 1500 && !seq.playing() || now - keptAt > 60000)) restore(); }
    /** Also when the extension goes. */
    void restore() { if (kept != null) { timing.set(kept); kept = null; } }

    private void tell() { seq.link().set(Link.LOOPS, 0, new byte[] { (byte) (refused & 127) }); }
}
