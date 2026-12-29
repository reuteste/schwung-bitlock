package bitlock;

import com.bitwig.extension.callback.*;
import com.bitwig.extension.controller.api.*;
import java.util.*;
import java.util.function.*;

/**
 * The selected track's clip as 64 sixteenth steps, its knob pages, and the locks between them.
 * Observers only mark things dirty; tick() turns that into messages for Move.
 */
final class Sequencer {
    static final int STEPS = 64, SENDS = 6, SCENES = 16, TRACKS = 64;
    /** Device numbers on the wire: 0-5 on the track, 6 the mix, 7 the knobs clicked in Bitwig, 8 the remotes of the track, 9 those of the project, 10 and up inside the chosen drum pad. */
    static final int MIX = 6, CLICKED = 7, REMOTES = 8, GLOBAL = 9, PAD = 10, REMOTE_PAGES = 8;
    static final int DEVICES = 6, PAD_DEVICES = 3, PAGES = 32, MOST_PAGES = 126, READY = 4, NEAR = 2, PADS = 16, KNOBS = 8, NONE = 127, STEPS_PER_TICK = 8;
    /** STEP: a sixteenth, in beats. LONG: how many steps of a clip are known; STEPS of them are on Move at a time. */
    static final double STEP = 0.25, TINY = 0.0005;
    static final int LONG = 256;
    static final double[] GRIDS = { 1, .5, .25, .125, 1 / 3.0, 1 / 6.0 };
    private static final UUID DRUM_MACHINE = UUID.fromString("8ea97e45-0255-40fd-bc7e-94419741e9d1");
    private static final int[][] CYCLES = { {1, 2}, {2, 2}, {1, 3}, {1, 4}, {2, 4}, {3, 4}, {4, 4}, {1, 8} };
    /** Any other cycle, set on the repeat page. */
    private static final int CUSTOM = 17;
    private static final NoteOccurrence[] OCCURRENCES = { NoteOccurrence.ALWAYS, NoteOccurrence.FIRST, NoteOccurrence.NOT_FIRST,
        NoteOccurrence.PREV, NoteOccurrence.NOT_PREV, NoteOccurrence.PREV_KEY, NoteOccurrence.NOT_PREV_KEY, NoteOccurrence.FILL, NoteOccurrence.NOT_FILL };

    /**
     * One knob page: a Remote Controls page of a device, of the track or of the project, one of our own with knobs that are on none of them (the slices of a Sampler, the
     * envelope of an Organ), or the track's own mix controls.
     * Pages from READY on report names, values and texts only while they are shown, near or in use: all of them always made a change of track
     * a quarter slower (74 to 97 ms). What does not report must not be read. Which knobs exist is always known, so locks on any page count.
     */
    static final class Page {
        final int device, index;
        final Device owner;
        final CursorRemoteControlsPage remote;
        final StringArrayValue titles;
        final Parameter[] knobs = new Parameter[KNOBS];
        /** Of our own pages: the title, and what the knobs are called on Move. */
        String own;
        String[] names;
        /** The device's first page, and our page that is shown in place of this one when it only repeats the first. */
        Page first, instead;
        final List<Subscribable> details = new ArrayList<>();
        boolean on = true;
        long offAt = Long.MAX_VALUE;
        Page(int device, int index, Device owner, CursorRemoteControlsPage remote, StringArrayValue titles) { this.device = device; this.index = index; this.owner = owner; this.remote = remote; this.titles = titles; }
        boolean slices() { return Slices.PAGE.equals(own); }
        boolean exists() { return (owner == null || owner.exists().get()) && (own != null ? knobs[0].exists().get() : index < all().length); }
        String[] all() { String[] s = (String[]) titles.get(); return s == null ? new String[0] : s; }
        /** Someone may have put other knobs on it, then it stays. */
        boolean repeats() {
            if (instead == null || !instead.knobs[0].exists().get() || !instead.own.equals(title())) return false;
            for (int k = 0; k < KNOBS; k++) if (!Objects.equals(knobs[k].name().get(), first.knobs[k].name().get())) return false;
            return true;
        }
        String title() { if (own != null) return own; if (titles == null) return "Mix"; String[] s = all(); return index < s.length ? s[index] : ""; }
        void report(boolean v) { on = v; offAt = Long.MAX_VALUE; for (Subscribable x : details) if (v) x.subscribe(); else x.unsubscribe(); }
    }
    /** Work that needs notes which Bitwig has not reported yet. */
    record Waiting(int step, Set<Integer> keys, long from, long until, Consumer<NoteStep> work) { }
    private record Copied(int key, double velocity, double duration, double offset, double chance, boolean chanceOn, boolean occurrenceOn,
        NoteOccurrence occurrence, boolean recurrenceOn, int cycle, int mask, boolean repeatOn, int repeats, double curve, double velocityEnd,
        double velocityCurve, double transpose, double spread, double release, double gain, double pan, double timbre, double pressure, boolean muted, Map<Parameter, Double> locks) {
        Copied as(int other) {
            return new Copied(other, velocity, duration, offset, chance, chanceOn, occurrenceOn, occurrence, recurrenceOn, cycle, mask, repeatOn, repeats, curve, velocityEnd,
                velocityCurve, transpose, spread, release, gain, pan, timbre, pressure, muted, locks);
        }
    }

    private final CursorTrack track;
    private final PinnableCursorClip clip;
    private final Application app;
    private final Link link;
    private final LongSupplier clock;
    private final ClipLauncherSlotBank slots;
    private final SceneBank scenes;
    private final Project project;
    private final ControllerHost host;
    private final BooleanSupplier playing;
    private final DoubleSupplier tempo;
    private final Performance perf;
    private Triggers triggers;
    private final Line line = new Line(this);
    private final Rack rack;
    private final Setup setup;
    private final Mixer mixer;
    private final Loops loops;
    private final Arranger arranger;
    private final Learn learn;
    private final Places places;
    private final Clips clips;
    private final Track[] strips;
    private final Meters meters;
    private final Device[] onTrack = new Device[DEVICES], onPad = new Device[PAD_DEVICES];
    private final List<Page> all = new ArrayList<>();
    private final Page mix = new Page(MIX, 0, null, null, null);
    /**
     * Knobs clicked with the mouse in Bitwig, of any device or track. Those that are not kept all follow the mouse, so only the first of them
     * counts, and not while it is on a knob that is kept already. A knob is kept once it is used on Move; Bitwig remembers it with the project.
     */
    private final Page clicked = new Page(CLICKED, 0, null, null, null);
    private final LastClickedParameter[] click = new LastClickedParameter[KNOBS];
    /** The first knob that is not kept shows what was clicked last. twin: that is one of the kept ones, so it is left out. */
    private int loose = -1;
    private String looseName = "";
    private boolean twin = true, apart;
    private long alikeAt;
    private final Device drum;
    private final DrumPadBank pads, onePad;
    private final Map<String, Integer> lanes = new HashMap<>();
    private final boolean[] content = new boolean[SCENES], sounding = new boolean[SCENES];
    /** Notes starting at each step, as channel * 128 + pitch. */
    private final List<TreeSet<Integer>> notes = new ArrayList<>();
    private final boolean[] locked = new boolean[STEPS];
    /** Steps with notes that are all muted. */
    private final boolean[] silent = new boolean[STEPS];
    private final boolean[][] lockedAt = new boolean[KNOBS][STEPS];
    /** The first knob's lock on each step, which the picture of the slices is made of. */
    private final double[] slice = new double[STEPS];
    private final BitSet dirty = new BitSet();
    private final Map<String, int[]> remembered = new HashMap<>();
    private final List<Waiting> waiting = new ArrayList<>();
    private final List<Runnable> onClip = new ArrayList<>();
    /** pages: what Move can turn to. known: also the levels not shown, so their locks count. */
    private List<Page> pages = List.of(), known = List.of();
    private int[] nestedPage = { Rack.NEST, 0 };
    private List<Copied> copied = List.of();
    /** What a chord mode puts on an empty step, from its lowest note up. */
    private int[] chord = { };
    private Page page = mix;
    private String trackIs = "";
    /** The first step Move has, and how long a step is in beats: what the notes known here were read with. */
    private int base;
    private double step = STEP;
    private long checkAt = Long.MAX_VALUE;
    /** The pattern that was chosen on another track, until Bitwig is there. */
    private int wanted = -1, wantedOn;
    private long wantedUntil;
    private int trackAt = -1, chosen, held = -1, lane = 36, padBase = 36, pattern = -1, queued = -1, selectedSlot = -1, head = -1, take = -1;
    /** drums: the steps show one drum at a time, by itself on a Drum Machine or because that mode was chosen. */
    private boolean machine, drums, armed, takeArmed, drumsDirty = true, patternsDirty = true;
    private long selectedAt, settleUntil, rereadAt, namedAt = Long.MIN_VALUE / 2, movedAt = namedAt;
    private boolean layoutDirty = true, pageDirty = true, stepsDirty = true, heldDirty = true, liveDirty;
    private long liveAt, farAt = Long.MAX_VALUE, findClipAt = Long.MAX_VALUE, findClipBy, clipUntil, clipSince;

    Sequencer(ControllerHost host, CursorTrack track, TrackBank tracks, Transport transport, Link link, LongSupplier clock, BooleanSupplier playing, DoubleSupplier tempo, Runnable transportChanged) {
        this.host = host; this.track = track; this.link = link; this.clock = clock; this.playing = playing; this.tempo = tempo;
        project = host.getProject();
        app = host.createApplication();
        app.projectName().addValueObserver((StringValueChangedCallback) v -> namedAt = clock.getAsLong());
        perf = new Performance(this, host);
        for (int x = 0; x < LONG; x++) notes.add(new TreeSet<>());

        clip = track.createLauncherCursorClip("BITLOCK_CLIP", "Bitlock", LONG + Line.SPARE, 128);
        clip.setStepSize(STEP);
        clip.addNoteStepObserver((NoteStepChangedCallback) this::note);
        clip.exists().addValueObserver((BooleanValueChangedCallback) v -> refresh());
        clip.getLoopLength().addValueObserver((DoubleValueChangedCallback) v -> clip());
        for (SettableBeatTimeValue v : new SettableBeatTimeValue[] { clip.getLoopStart(), clip.getPlayStart(), clip.getPlayStop() }) v.addValueObserver((DoubleValueChangedCallback) x -> clip());
        clip.isLoopEnabled().addValueObserver((BooleanValueChangedCallback) v -> clip());
        track.canHoldNoteData().addValueObserver((BooleanValueChangedCallback) v -> clip());
        track.canHoldAudioData().addValueObserver((BooleanValueChangedCallback) v -> clip());
        clip.playingStep().addValueObserver((IntegerValueChangedCallback) v -> { head = v; sendHead(); perf.moved(); if (triggers != null) triggers.moved(head()); });
        clip.clipLauncherSlot().sceneIndex().addValueObserver((IntegerValueChangedCallback) v -> refresh());

        slots = track.clipLauncherSlotBank();
        slots.addHasContentObserver((IndexedBooleanValueChangedCallback) (i, v) -> { content[i] = v; clipsMoved(); });
        slots.addIsPlayingObserver((IndexedBooleanValueChangedCallback) (i, v) -> { sounding[i] = v; patternsDirty = true; });
        slots.addIsSelectedObserver((IndexedBooleanValueChangedCallback) (i, v) -> { if (v) { selectedSlot = i; selectedAt = clock.getAsLong(); } else if (selectedSlot == i) selectedSlot = -1; });

        scenes = tracks.sceneBank();
        for (int s = 0; s < SCENES; s++) ((Scene) scenes.getItemAt(s)).exists().addValueObserver((BooleanValueChangedCallback) v -> clipsMoved());
        clips = new Clips(this, host, tracks);

        strips = Mixer.strips(host, tracks);
        meters = new Meters(strips, link);
        DeviceBank bank = track.createDeviceBank(DEVICES);
        DeviceBank machines = track.createDeviceBank(1);
        machines.setDeviceMatcher(host.createBitwigDeviceMatcher(DRUM_MACHINE));
        drum = (Device) machines.getItemAt(0);
        drum.exists().addValueObserver((BooleanValueChangedCallback) v -> { machine = v; modeChanged(); });
        pads = drum.createDrumPadBank(PADS);
        for (int i = 0; i < PADS; i++) ((DrumPad) pads.getItemAt(i)).exists().addValueObserver((BooleanValueChangedCallback) v -> drumsDirty = true);
        onePad = drum.createDrumPadBank(1);
        DrumPad chosen = (DrumPad) onePad.getItemAt(0);
        chosen.name().addValueObserver((StringValueChangedCallback) v -> drumsDirty = true);
        DeviceBank inside = chosen.createDeviceBank(PAD_DEVICES);
        for (int d = 0; d < PAD_DEVICES; d++) device(onPad[d] = (Device) inside.getItemAt(d), PAD + d);
        for (int d = 0; d < DEVICES; d++) device(onTrack[d] = (Device) bank.getItemAt(d), d);
        rack = new Rack(this, host, app, track, tracks);
        for (Device d : onPad) rack.own(d);
        for (Device d : onTrack) rack.own(d);
        chosen.exists().addValueObserver((BooleanValueChangedCallback) v -> rack.changed());
        chosen.mute().addValueObserver((BooleanValueChangedCallback) v -> rack.changed());
        remotes(REMOTES, track);
        remotes(GLOBAL, project.getRootTrackGroup());
        watch(mix, 0, track.volume());
        watch(mix, 1, track.pan());
        for (int s = 0; s < SENDS; s++) watch(mix, 2 + s, (Parameter) track.sendBank().getItemAt(s));
        clicked.own = "Clicked";
        for (int k = 0; k < KNOBS; k++) {
            click[k] = host.createLastClickedParameter("BITLOCK_CLICKED_" + (k + 1), "Bitlock clicked knob " + (k + 1));
            watch(clicked, k, click[k].parameter());
            click[k].isLocked().addValueObserver((BooleanValueChangedCallback) v -> { loose = -1; twin = true; clicks(); });
        }
        setup = new Setup(this, host, transport, clip);
        triggers = new Triggers(this, host, transport);
        mixer = new Mixer(strips, link, host);
        loops = new Loops(this, host, track, slots, transport);
        arranger = new Arranger(this, transport, transportChanged);
        learn = new Learn(this, link, clock);
        places = new Places(this, host, track, tracks);
    }

    /** Selecting an empty slot leaves Bitwig's cursor on the clip before, so check where it is. */
    boolean here() { return clip.exists().get() && (pattern < 0 || clip.clipLauncherSlot().sceneIndex().get() == pattern); }
    /** The step, or none when it is not among those on Move; and in which 64 it is. */
    private void sendHead() { int x = head(); link.set(Link.HEAD, 0, new byte[] { (byte) (shown(x) ? x - base : NONE), (byte) (x < 0 ? NONE : x / STEPS) }); }
    private void refresh() { clipSince = clock.getAsLong(); line.letGo(); clip(); sendHead(); reread(); heldDirty = drumsDirty = true; }
    /** All steps on Move are read again, over the next ticks. */
    private void reread() { dirty.clear(); dirty.set(base, base + STEPS); }
    private boolean shown(int x) { return x >= base && x < base + STEPS; }

    /** Other steps of the clip on Move. Their notes are known, their locks are read a little later. */
    private void window(int n) {
        int to = Math.max(0, Math.min(LONG / STEPS - 1, n)) * STEPS;
        if (to == base) return;
        base = to; held = -1; heldDirty = true;
        clip(); sendHead(); otherNotes(); reread();
    }

    /** How long a step is on this track. Trigger mode has its rhythm in sixteenths. Bitwig then sends the notes again, at their new places. */
    void regrid() {
        double want = triggers != null && triggers.on() ? STEP : GRIDS[setup.grid(trackAt)];
        if (want == step) return;
        step = want; waiting.clear(); held = -1; base = 0;
        clip.setStepSize(want);
        checkAt = clock.getAsLong() + 250;
        refresh();
    }
    /** Notes that are no longer where they were. */
    private void check() {
        for (int x = 0; x < LONG; x++) for (int key : new ArrayList<>(notes.get(x))) if (!on(at(x, key))) { notes.get(x).remove(key); touch(x); drumsDirty = true; }
    }
    private static boolean on(NoteStep s) { return "NoteOn".equals(String.valueOf((Object) s.state())); }
    double step() { return step; }

    void device(Device dev, int number) {
        dev.exists().addValueObserver((BooleanValueChangedCallback) v -> layoutDirty = true);
        dev.name().addValueObserver((StringValueChangedCallback) v -> layoutDirty = true);
        meters.device(dev);
        StringArrayValue titles = null;
        Page envelope = own(dev, number, PAGES + 1, Organ.ORGAN, Organ.PAGE, Organ.KNOBS, Organ.NAMES), first = null;
        for (int p = 0; p < PAGES; p++) {
            CursorRemoteControlsPage rc = dev.createCursorRemoteControlsPage("bitlock" + number + "_" + p, KNOBS, "");
            if (p == 0) { titles = rc.pageNames(); titles.addValueObserver((ObjectValueChangedCallback) v -> layoutDirty = true); }
            rc.selectedPageIndex().addValueObserver((IntegerValueChangedCallback) v -> layoutDirty = true);
            Page page = new Page(number, p, dev, rc, titles);
            all.add(page);
            if (p == 0) first = page; else if (p < READY) { page.first = first; page.instead = envelope; }   /* the others do not always tell their names */
            for (int k = 0; k < KNOBS; k++) watch(page, k, rc.getParameter(k));
            if (p >= READY) page.report(false);
        }
        all.add(envelope);
        all.add(own(dev, number, PAGES, Slices.SAMPLER, Slices.PAGE, Slices.KNOBS, Slices.NAMES));   /* there is no parameter for the count, so nothing can lock it */
    }

    /** A page with knobs that a device has, but on none of its own pages. It exists while its first knob does. */
    private Page own(Device dev, int number, int index, UUID kind, String title, String[] ids, String[] names) {
        Page p = new Page(number, index, dev, null, null);
        p.own = title; p.names = names;
        SpecificBitwigDevice special = dev.createSpecificBitwigDevice(kind);
        /* a place without a knob has a parameter that never exists, each its own: Bitwig throws when one is unsubscribed once too often */
        for (int k = 0; k < KNOBS; k++) watch(p, k, k < ids.length ? special.createParameter(ids[k]) : special.createParameter("BITLOCK_NONE_" + k));
        p.knobs[0].exists().addValueObserver((BooleanValueChangedCallback) v -> layoutDirty = true);
        p.report(false);
        return p;
    }

    /** Whether a page has a knob there that Move can use. */
    boolean has(Page p, int k) {
        if (!p.knobs[k].exists().get()) return false;
        if (p != clicked || click[k].isLocked().get()) return true;
        return k == loose && !twin;
    }
    /** Bitwig does not tell whether two of these are the same knob (createEqualsValue is always false), so the name and the value do. The values of one knob can differ for a moment. */
    private void twins(long now) {
        int is = 0; while (is < KNOBS && click[is].isLocked().get()) is++;
        String name = is < KNOBS ? clicked.knobs[is].name().get() : "";
        if (is != loose || !name.equals(looseName)) { loose = is; looseName = name; apart = false; alikeAt = now; }
        boolean named = false;
        for (int i = 0; i < KNOBS && is < KNOBS; i++) if (click[i].isLocked().get() && clicked.knobs[i].exists().get() && clicked.knobs[i].name().get().equals(name)) {
            named = true;
            if (Math.abs(clicked.knobs[i].value().get() - clicked.knobs[is].value().get()) < 1e-4) alikeAt = now;
        }
        if (!named || now - alikeAt > 150) apart = true;
        if (twin == apart) { twin = !apart; clicks(); }
    }
    /** It is being used, so it stays when another knob is clicked. */
    void keep(Page p, int k) { if (p == clicked && !click[k].isLocked().get()) click[k].isLocked().set(true); }
    private void clicks() { if (page == clicked) for (int k = 0; k < KNOBS; k++) knob(clicked, k); reread(); heldDirty = true; }

    private void watch(Page p, int k, Parameter q) {
        p.knobs[k] = q;
        p.details.addAll(List.of(q.name(), q.value(), q.value().displayedValue(), q.discreteValueCount(), q.discreteValueNames(), q.modulatedValue()));
        q.exists().addValueObserver((BooleanValueChangedCallback) v -> { knob(p, k); reread(); });
        q.name().addValueObserver((StringValueChangedCallback) v -> { knob(p, k); reread(); if (p.instead != null && p.instead.knobs[0].exists().get()) layoutDirty = true; });
        q.value().addValueObserver((DoubleValueChangedCallback) v -> knob(p, k));
        q.value().displayedValue().addValueObserver((StringValueChangedCallback) v -> knob(p, k));
        q.discreteValueCount().addValueObserver((IntegerValueChangedCallback) v -> knob(p, k));
        q.discreteValueNames().addValueObserver((ObjectValueChangedCallback) v -> knob(p, k));
        q.modulatedValue().addValueObserver((DoubleValueChangedCallback) v -> { if (p == page) liveDirty = true; });
    }

    /* ---------- Bitwig reports */

    private void note(NoteStep s) {
        int x = s.x();
        if (x < 0 || x >= LONG) return;
        int key = s.channel() * 128 + s.y();
        if (on(s)) notes.get(x).add(key); else notes.get(x).remove(key);
        touch(x);
        drumsDirty = true;
        if (x == held) heldDirty = true;
    }

    /** The notes the steps stand for: on a drum track only the chosen drum. */
    TreeSet<Integer> here(int x) {
        if (!here()) return new TreeSet<>();
        if (!drums) return notes.get(x);
        TreeSet<Integer> out = new TreeSet<>();
        for (int key : notes.get(x)) if ((key & 127) == lane) out.add(key);
        return out;
    }

    /** After a change of track or drum the same knobs mean something else, which Bitwig does not always report. */
    private void resettle() { rereadAt = clock.getAsLong(); settleUntil = rereadAt + 450; reread(); heldDirty = true; }

    /** Another track is selected, or the same one is counted differently now. */
    void trackMoved() {
        if (places == null) return;   /* while starting */
        movedAt = clock.getAsLong(); trackChanged(places.number(), places.mine());
    }
    /** What was kept by another number is the same for this one, so nothing changes on Move. */
    void renumbered(int at) { trackAt = at; }
    boolean keeps(int track) { return setup.keeps(track) || perf.keeps(track); }
    void copyKept(int from, int to) { setup.copy(from, to); perf.copy(from, to); }
    /** Something of a track was kept. */
    void stored() { if (places != null) places.store(); }
    /** Before something of the selected track is changed that is kept in the project. */
    private void keep() { places.fix(); }

    private void trackChanged(int at, String is) {
        if (at == trackAt && is.equals(trackIs)) return;
        perf.dropped();
        trackAt = at; trackIs = is; held = -1; base = 0; heldDirty = layoutDirty = true;
        waiting.clear(); onClip.clear(); line.letGo();
        if (triggers != null) triggers.letGo();
        rack.trackChanged();
        take = -1; takeArmed = false;
        setup.trackChanged();
        modeChanged();
        reread();
        findClipBy = clock.getAsLong() + 300;
        findClipAt = pattern < 0 && wanted < 0 ? findClipBy : findClipBy - 250;   /* what plays there is known from the list of all clips; only for a project just opened Bitwig needs longer */
        lane = lanes.getOrDefault(is, 36);
        scrollPads(36 + Math.floorDiv(lane - 36, PADS) * PADS);
        ((SettableIntegerValue) onePad.scrollPosition()).set(lane);
        resettle();
    }

    private void clip() {
        int end = to(), start = Math.min(LONG, from()), play = steps(clip.getPlayStart().get());
        link.set(Link.CLIP, 0, new byte[] { (byte) (here() ? 1 : 0), (byte) (end & 127), (byte) ((track.canHoldNoteData().get() ? 1 : 0) | (track.canHoldAudioData().get() ? 2 : 0)),
            (byte) (end >> 7), (byte) (start >> 7), (byte) (start & 127), (byte) (base / STEPS), (byte) (setup == null || triggers == null || triggers.on() ? 2 : setup.grid(trackAt)), (byte) (looped() ? 1 : 0), (byte) (play >> 7), (byte) (play & 127) });
        if (setup != null) setup.clipChanged();
        if (line.on()) stepsDirty = true;   /* no tie goes over the end of the loop */
    }

    private int steps(double beats) { return (int) Math.max(0, Math.min(LONG, Math.round(beats / step))); }
    private boolean looped() { return clip.isLoopEnabled().get(); }
    /** The clip's loop, or without one what it plays once. */
    int from() { return steps((looped() ? clip.getLoopStart() : clip.getPlayStart()).get()); }
    int to() { return Math.max(1, steps(looped() ? clip.getLoopStart().get() + clip.getLoopLength().get() : clip.getPlayStop().get())); }
    int playFrom() { return steps(clip.getPlayStart().get()); }
    /** What the clip page changes, in steps. A loop keeps its length when it is moved. */
    void clipSet(int id, int v) {
        if (!here()) return;
        double at = v * step, length = Math.max(step, clip.getLoopLength().get());
        switch (id) {
            /* Bitwig moves a play start outside the loop on by one loop. It stays where it is instead, or goes along if it was at the start of the loop */
            case Setup.CLIP_START -> { if (looped()) { double play = clip.getPlayStart().get(); if (Math.abs(play - clip.getLoopStart().get()) < .001) play = at; clip.getLoopStart().set(at); clip.getLoopLength().set(length); clip.getPlayStart().set(play); } else clip.getPlayStart().set(Math.min(at, clip.getPlayStop().get() - step)); }
            case Setup.CLIP_LENGTH -> { if (looped()) clip.getLoopLength().set(Math.max(1, v) * step); else clip.getPlayStop().set(clip.getPlayStart().get() + Math.max(1, v) * step); }
            case Setup.CLIP_PLAY -> clip.getPlayStart().set(at);
            case Setup.CLIP_LOOP -> clip.isLoopEnabled().set(v == 1);
            default -> { }
        }
    }
    int clipValue(int id) { return switch (id) { case Setup.CLIP_START -> from(); case Setup.CLIP_LENGTH -> to() - from(); case Setup.CLIP_PLAY -> playFrom(); default -> looped() ? 1 : 0; }; }

    private void knob(Page p, int k) {
        if (p != page) return;
        Parameter q = p.knobs[k];
        if (p.slices() && k == Slices.COUNT) { sendCount(); return; }
        if (!has(p, k)) { link.set(Link.PARAM, k, new byte[] { 0 }); link.set(Link.OPTIONS, k, new byte[0]); return; }
        int count = q.discreteValueCount().get(), v = wide(q.value().get());
        byte[] text = BitlockExtension.ascii((String) q.value().displayedValue().get(), 16), name = BitlockExtension.ascii(p.names != null ? p.names[k] : p == clicked && ((String) q.name().get()).isBlank() ? "Knob " + (k + 1) : (String) q.name().get(), 24);   /* a macro has none until someone gives it one */
        byte[] b = new byte[5 + text.length + name.length];
        b[0] = (byte) (p == clicked && !click[k].isLocked().get() ? 3 : 1); b[1] = (byte) (count > 1 && count < 128 ? count : 0); b[2] = (byte) (v >> 7); b[3] = (byte) (v & 127); b[4] = (byte) text.length;
        System.arraycopy(text, 0, b, 5, text.length);
        System.arraycopy(name, 0, b, 5 + text.length, name.length);
        link.set(Link.PARAM, k, b);
        String[] names = b[1] > 0 ? (String[]) q.discreteValueNames().get() : null;
        byte[] options = new byte[0];
        if (names != null && names.length == count) {
            StringJoiner j = new StringJoiner("\n");
            for (String n : names) j.add(new String(BitlockExtension.ascii(n, 12), java.nio.charset.StandardCharsets.US_ASCII));
            if (j.length() <= 140) options = j.toString().getBytes(java.nio.charset.StandardCharsets.US_ASCII);
        }
        link.set(Link.OPTIONS, k, options);
    }

    /** How many slices, as a 64th each; 0 until it is set. */
    private void sendCount() {
        int n = setup.slices(place(page)), v = wide(n / (double) Slices.MOST);
        byte[] text = BitlockExtension.ascii(n == 0 ? "OFF" : "" + n, 16), name = BitlockExtension.ascii(Slices.NAMES[Slices.COUNT], 24), b = new byte[5 + text.length + name.length];
        b[0] = 1; b[2] = (byte) (v >> 7); b[3] = (byte) (v & 127); b[4] = (byte) text.length;
        System.arraycopy(text, 0, b, 5, text.length);
        System.arraycopy(name, 0, b, 5 + text.length, name.length);
        link.set(Link.PARAM, Slices.COUNT, b);
        link.set(Link.OPTIONS, Slices.COUNT, new byte[0]);
    }

    /** Where a device stands, as "track/drum/device", with -1 for no drum. */
    String place(Page p) { return place(p.device); }
    private String place(int device) { return trackAt + "/" + (device >= PAD ? lane() : -1) + "/" + device; }
    /** Gives what is kept by place its new places. A place is the start of a key, or all of it. */
    static <V> boolean renamed(Map<String, V> of, Map<String, String> to) {
        Map<String, V> was = new HashMap<>(of);
        Set<String> both = new HashSet<>(to.keySet());
        both.addAll(to.values());   /* what a copy pushes out of reach has no place any more */
        of.keySet().removeIf(k -> both.stream().anyMatch(p -> k.equals(p) || k.startsWith(p + "/")));
        was.forEach((k, v) -> to.forEach((a, b) -> { if (k.equals(a) || k.startsWith(a + "/")) of.put(b + k.substring(a.length()), v); }));
        return !of.equals(was);
    }
    /** What is kept by place on one track, for another one too. */
    static <V> void copied(Map<String, V> of, int from, int to, UnaryOperator<V> copy) { new HashMap<>(of).forEach((k, v) -> { if (k.startsWith(from + "/")) of.put(to + k.substring(k.indexOf('/')), copy.apply(v)); }); }
    /** Devices have changed places on Move: scenes, slices and the shown page go with them. */
    void moved(Map<Integer, Integer> devices) {
        keep();
        Map<String, String> to = new HashMap<>();
        devices.forEach((a, b) -> to.put(place(a), place(b)));
        perf.moved(to); setup.moved(to);
        int[] at = devices.keySet().iterator().next() >= Rack.NEST ? nestedPage : remembered.get(trackIs);
        if (at != null && devices.containsKey(at[0])) at[0] = devices.get(at[0]);
        layoutDirty = true;
    }
    /** How many slices the shown page has, 0 when it is another page or not set. */
    int slices() { return page.slices() ? setup.slices(place(page)) : 0; }

    /* ---------- to Move */

    void tick() {
        long now = clock.getAsLong();
        if (layoutDirty) { layoutDirty = false; layout(); }
        places.tick(now);
        twins(now);
        loops.tick(now);
        arranger.tick(now);
        learn.tick(now);
        if (pageDirty) { pageDirty = false; sendPage(); }
        far(now);
        if (now - namedAt < 100 && now - movedAt < 100) opened();
        if (now >= checkAt) { checkAt = Long.MAX_VALUE; check(); }
        findClip(now);
        followPattern(now);
        runWaiting(now);
        line.tick();
        triggers.tick(now);
        perf.tick(now);
        rack.tick(now);
        setup.tick();
        mixer.tick();
        clips.tick();
        if (take >= 0 && content[take]) { int s = take; take = -1; playTake(s); }
        /* a round is read to its end before the next, as Move hears of the steps only then. With 24 ms from tick to tick, a full clip takes 190 ms. The last one begins when all has settled */
        if (rereadAt < settleUntil && now - rereadAt >= 100 && dirty.isEmpty()) { rereadAt = now; reread(); heldDirty = true; }
        for (int n = 0, x; n < STEPS_PER_TICK && (x = dirty.nextSetBit(0)) >= 0; ) { dirty.clear(x); readLocks(x); if (!here(x).isEmpty()) n++; stepsDirty = true; if (x == held) heldDirty = true; }
        if (stepsDirty && dirty.isEmpty()) { stepsDirty = false; sendSteps(); }
        if (heldDirty) { heldDirty = false; sendHeld(); }
        if (drumsDirty) { drumsDirty = false; sendDrums(); }
        if (patternsDirty) { patternsDirty = false; sendPatterns(); }
        meters.tick(now, (mixer.open() || page == mix) && !setup.on(Setup.NO_LEVELS), mixer.open() ? mixer.shown() : new int[] { chosen }, page.owner);
        if (liveDirty && now - liveAt >= 40 && !setup.on(Setup.STILL)) { liveDirty = false; liveAt = now; sendLive(); }
    }

    /** Which pages exist now, and which one Move shows. */
    private void layout() {
        List<Page> list = new ArrayList<>(), every = new ArrayList<>(), last = new ArrayList<>(List.of(mix));   /* after the devices */
        boolean nested = rack.nested();
        for (Page q : all) {
            if (Organ.PAGE.equals(q.own) || q.device >= PAD && q.device < Rack.NEST && !drums || q.device >= Rack.NEST && !nested || !q.exists()) continue;
            if (q.own == null && q.remote.selectedPageIndex().get() != q.index) q.remote.selectedPageIndex().set(q.index);
            Page p = q.repeats() ? q.instead : q;
            every.add(p);
            if (p.device == REMOTES || p.device == GLOBAL) last.add(p);
            else if (p.device >= Rack.NEST == nested && list.size() < MOST_PAGES - 2 - 2 * REMOTE_PAGES) list.add(p);   /* page numbers have 7 bits, and the last ones must fit */
        }
        last.add(clicked);
        if (!nested || list.isEmpty()) list.addAll(last);
        every.add(mix); every.add(clicked);
        pages = list; known = every;
        int[] want = nested ? nestedPage : remembered.get(trackIs);
        Page next = list.get(0);
        if (want != null) for (Page p : list) if (p.device == want[0] && p.index == want[1]) next = p;
        page = next;
        near();
        rack.changed();
        pageDirty = true;
        reread();
    }

    /** Pages beside the shown one report in full; those left behind go on for a while, longer than any work that waits for its notes. */
    private void near() {
        rack.changed();
        int at = pages.indexOf(page);
        for (Page p : all) {
            if (p.index < READY) continue;
            int i = pages.indexOf(p);
            if (i >= 0 && Math.abs(i - at) <= NEAR) { if (!p.on) p.report(true); p.offAt = Long.MAX_VALUE; }
            else if (p.on && p.offAt == Long.MAX_VALUE) farAt = Math.min(farAt, p.offAt = clock.getAsLong() + 2000);
        }
    }

    private void far(long now) {
        if (now < farAt) return;
        farAt = Long.MAX_VALUE;
        for (Page p : all) {
            if (!p.on || p.offAt == Long.MAX_VALUE) continue;
            if (p.offAt <= now && !perf.uses(p.knobs)) { p.report(false); continue; }
            farAt = Math.min(farAt, p.offAt = Math.max(p.offAt, now + 500));
        }
    }

    private void sendPage() {
        boolean isMix = page == mix;
        byte[] dev = BitlockExtension.ascii(name(page), 24);
        byte[] name = BitlockExtension.ascii(page.title(), 24);
        /* the pages of a device stand together, so one number per device is enough */
        Map<Integer, Integer> counts = new LinkedHashMap<>();
        for (Page p : pages) counts.merge(p.device, 1, Integer::sum);
        byte[] b = new byte[3 + counts.size() * 2 + dev.length + name.length];
        int n = 0;
        b[n++] = (byte) Math.max(0, pages.indexOf(page)); b[n++] = (byte) counts.size();
        for (Map.Entry<Integer, Integer> c : counts.entrySet()) { b[n++] = (byte) (int) c.getKey(); b[n++] = (byte) (int) c.getValue(); }
        b[n++] = (byte) (dev.length | (page.owner != null && !page.owner.isEnabled().get() ? 64 : 0));   /* 64: the device is off */
        System.arraycopy(dev, 0, b, n, dev.length);
        System.arraycopy(name, 0, b, n + dev.length, name.length);
        link.set(Link.PAGE, 0, b);
        for (int k = 0; k < KNOBS; k++) knob(page, k);
        perf.scenesDirty = true;
        liveDirty = true;
    }

    private static String name(Page p) { return switch (p.device) { case CLICKED -> p.own; case MIX -> "Track"; case REMOTES -> "Track remotes"; case GLOBAL -> "Project remotes"; default -> (String) p.owner.name().get(); }; }
    double lock(NoteStep s, Parameter q) { return q.exists().get() ? s.modulation(q) : 0; }
    NoteStep at(int x, int key) { return clip.getStep(key >> 7, x, key & 127); }

    private void readLocks(int x) {
        if (!shown(x)) return;
        TreeSet<Integer> keys = here(x);
        int i = x - base;
        locked[i] = false; slice[i] = 0; silent[i] = !keys.isEmpty();
        for (int k = 0; k < KNOBS; k++) lockedAt[k][i] = false;
        for (int key : keys) {
            NoteStep s = at(x, key);
            if (!s.isMuted()) silent[i] = false;
            for (Page p : known) for (int k = 0; k < KNOBS; k++) if (Math.abs(lock(s, p.knobs[k])) > TINY && has(p, k)) { locked[i] = true; if (p != page) continue; lockedAt[k][i] = true; if (k == Slices.SELECT && slice[i] == 0) slice[i] = s.modulation(p.knobs[k]); }
        }
    }

    /** Another drum: which steps have its notes is known already, and a tap needs that at once. Reading its locks and mutes takes longer. */
    private void otherNotes() {
        Arrays.fill(locked, false); Arrays.fill(silent, false); Arrays.fill(slice, 0);
        for (boolean[] at : lockedAt) Arrays.fill(at, false);
        sendSteps();
    }

    private void sendSteps() {
        byte[][] all = new byte[STEPS / 16][line.on() ? 48 : 16];
        for (int x = 0; x < STEPS; x++) all[x / 16][x % 16] = (byte) (here(base + x).isEmpty() ? 0 : 1 | (locked[x] ? 2 : 0) | (silent[x] ? 4 : 0));
        if (line.on()) line.tell(base, all);
        for (int p = 0; p < all.length; p++) link.set(Link.STEPS, p, all[p]);
        byte[] m = new byte[KNOBS * 10];
        for (int k = 0; k < KNOBS; k++) for (int x = 0; x < STEPS; x++) if (lockedAt[k][x]) m[k * 10 + x / 7] |= (byte) (1 << x % 7);
        link.set(Link.LOCKED_AT, 0, m);
        for (int p = 0; p < STEPS / 16; p++) {
            byte[] b = new byte[page.slices() ? 32 : 0];
            for (int i = 0; i < b.length; i += 2) { int w = amount(slice[p * 16 + i / 2]); b[i] = (byte) (w >> 7); b[i + 1] = (byte) (w & 127); }
            link.set(Link.SLICES, p, b);
        }
    }

    /** 0-1 with .5 = 0 dB, as setGain takes it. Bitwig reports twice that, and 0 for a note whose gain was never set (measured in 6.2 Beta 3). */
    private static double gain(NoteStep s) { double g = s.gain(); return g == 0 ? .5 : g / 2; }
    /** Never 0, which would read back as "not set"; .005 is -120 dB. */
    private static void setGain(NoteStep s, double g) { s.setGain(Math.max(.005, g)); }

    private void sendHeld() {
        byte[] b = new byte[31], l = new byte[4 + KNOBS * 2];
        b[0] = l[0] = (byte) (held < 0 ? NONE : held - base); l[1] = (byte) Math.max(0, pages.indexOf(page));
        for (int k = 0; k < KNOBS; k++) l[4 + k * 2] = 64;
        TreeSet<Integer> keys = held < 0 ? new TreeSet<>() : here(held);
        if (!keys.isEmpty()) {
            NoteStep s = at(held, keys.first());
            b[1] = (byte) Math.min(127, keys.size());
            int n = 2; for (int key : keys) if (n < 6) b[n++] = (byte) (key & 127);
            b[6] = b7(s.velocity() * 127);
            int len = (int) Math.min(16383, Math.round(s.duration() / step * 100));
            b[7] = (byte) (len >> 7); b[8] = (byte) (len & 127);
            b[9] = b7(s.isChanceEnabled() ? s.chance() * 100 : 100);
            b[10] = (byte) condition(s);
            b[11] = b7(s.offset() * 100 + 50);
            b[12] = b7(hits(s));
            int curve = (int) Math.round(s.repeatCurve() * 100) + 100;
            b[13] = (byte) (curve >> 7); b[14] = (byte) (curve & 127);
            b[15] = b7(s.transpose() + 64);
            b[16] = b7(s.velocitySpread() * 100); b[17] = b7(s.releaseVelocity() * 127); b[18] = b7(gain(s) * 100);
            both(b, 19, s.pan()); both(b, 21, s.timbre());
            b[23] = b7(s.pressure() * 100);
            boolean cycle = s.isRecurrenceEnabled();
            int mask = cycle ? s.recurrenceMask() & 255 : 1;
            b[24] = (byte) (cycle ? s.recurrenceLength() : 1); b[25] = (byte) (mask >> 7); b[26] = (byte) (mask & 127);
            both(b, 27, s.repeatVelocityEnd()); both(b, 29, s.repeatVelocityCurve());
            for (int k = 0; k < KNOBS; k++) {
                double a = lock(s, page.knobs[k]);
                if (Math.abs(a) <= TINY || !has(page, k)) continue;
                l[2 + k / 7] |= (byte) (1 << k % 7);
                int w = amount(a);
                l[4 + k * 2] = (byte) (w >> 7); l[5 + k * 2] = (byte) (w & 127);
            }
        }
        link.set(Link.HELD, 0, b);
        link.set(Link.HELD_LOCKS, 0, l);
        byte[] m = new byte[4];
        m[0] = (byte) (held < 0 ? NONE : held - base);
        if (drums && here() && held >= 0) for (int key : notes.get(held)) { int i = (key & 127) - padBase; if (i >= 0 && i < PADS) m[1 + i / 7] |= (byte) (1 << i % 7); }
        link.set(Link.HELD_DRUMS, 0, m);
    }

    private void sendDrums() {
        byte[] name = drums && machine ? BitlockExtension.ascii((String) ((DrumPad) onePad.getItemAt(0)).name().get(), 18) : new byte[0], b = new byte[3 + PADS + name.length];
        b[0] = (byte) (drums ? 1 : 0); b[1] = (byte) padBase; b[2] = (byte) lane;
        if (drums) for (int i = 0; i < PADS; i++) if (!machine || ((DrumPad) pads.getItemAt(i)).exists().get()) b[3 + i] = 1;
        if (drums && here()) for (TreeSet<Integer> n : notes) for (int key : n) { int i = (key & 127) - padBase; if (i >= 0 && i < PADS) b[3 + i] |= 2; }
        System.arraycopy(name, 0, b, 3 + PADS, name.length);
        link.set(Link.DRUMS, 0, b);
    }

    private void sendPatterns() {
        byte[] b = new byte[2 + SCENES];
        b[0] = (byte) (pattern < 0 ? NONE : pattern); b[1] = (byte) (queued < 0 ? NONE : queued);
        for (int s = 0; s < SCENES; s++) b[2 + s] = (byte) ((clips.any(s) ? 1 : 0) | (clips.anyPlays(s) ? 2 : 0) | (exists(s) ? 4 : 0) | (content[s] ? 8 : 0) | (sounding[s] ? 16 : 0) | (loops != null ? loops.flags(s) : 0));
        link.set(Link.PATTERNS, 0, b);
    }

    private boolean exists(int s) { return ((Scene) scenes.getItemAt(s)).exists().get(); }

    private void sendLive() {
        byte[] b = new byte[KNOBS * 2];
        for (int k = 0; k < KNOBS; k++) {
            int v = page.knobs[k].exists().get() ? wide(page.knobs[k].modulatedValue().get()) : 0;
            b[k * 2] = (byte) (v >> 7); b[k * 2 + 1] = (byte) (v & 127);
        }
        link.set(Link.LIVE, 0, b);
    }

    private static int condition(NoteStep s) {
        if (s.isRecurrenceEnabled()) for (int i = 0; i < CYCLES.length; i++)
            if (s.recurrenceLength() == CYCLES[i][1] && s.recurrenceMask() == 1 << CYCLES[i][0] - 1) return OCCURRENCES.length + i;
        if (s.isOccurrenceEnabled()) for (int i = 1; i < OCCURRENCES.length; i++) if (s.occurrence() == OCCURRENCES[i]) return i;
        return s.isRecurrenceEnabled() && s.recurrenceLength() > 1 ? CUSTOM : 0;
    }

    /* ---------- from Move */

    Page shown() { return page; }
    /** null: there is no such page, or it is beyond those Move can show */
    Page pageAt(int device, int index) { for (Page p : all) if (p.remote != null && p.device == device && p.index == index) return p; return null; }
    void show(Page p) {
        page = p;
        if (page.device >= Rack.NEST) nestedPage = new int[] { page.device, page.index }; else if (!rack.nested()) remembered.put(trackIs, new int[] { page.device, page.index });
        near();
        pageDirty = heldDirty = true;
        reread();
    }

    void command(int type, int[] d) {
        if (type == Link.SETTING || type == Link.RHYTHM || type == Link.OWN_CHORD || type == Link.MORPH || type == Link.SCENE_SET || type == Link.SCENE_CLEAR || type == Link.KNOB && page.slices()) keep();
        switch (type) {
            case Link.FOLD -> places.fold(d[0]);
            case Link.CLIP_ROWS, Link.CLIP_CMD -> clips.command(type, d);
            case Link.HOLD -> { held = d[0] < STEPS ? base + d[0] : -1; heldDirty = true; }
            case Link.WINDOW -> window(d[0]);
            case Link.TRANSPOSE -> { if (here() && !drums) { clip.transpose(d[0] - 64); resettle(); } }
            case Link.PAGE_CMD -> {
                if (d[0] >= pages.size()) return;
                show(pages.get(d[0]));
            }
            case Link.LEARN -> learn.command(d);
            case Link.LINE -> withClip(() -> line.command(d));
            case Link.TRIG -> { if (need(d, 4) && d[0] < STEPS) { int x = base + d[0]; withClip(() -> trig(x, d[1] == 1, d[2], d[3])); } }
            case Link.FIELD -> { if (need(d, 5)) { int[] at = on(d, 4); withClip(() -> each(at, 0, d[3], s -> field(s, d[0], d[1] << 7 | d[2]))); } }
            case Link.LOCK -> {
                if (!need(d, 6) || d[0] >= pages.size() || d[1] >= KNOBS) return;
                Parameter q = pages.get(d[0]).knobs[d[1]];
                if (has(pages.get(d[0]), d[1])) keep(pages.get(d[0]), d[1]);
                double amount = ((d[2] << 7 | d[3]) - 8192) / 8191.0;
                int[] at = on(d, 5);
                if (q.exists().get()) withClip(() -> each(at, 0, d[4], s -> s.setModulation(q, amount)));
            }
            case Link.KNOB -> {
                if (!need(d, 4) || d[0] >= pages.size() || d[1] >= KNOBS) return;
                Page p = pages.get(d[0]);
                Parameter q = p.knobs[d[1]];
                if (p.slices() && d[1] == Slices.COUNT) { setup.slices(place(p), (int) Math.round((d[2] << 7 | d[3]) / 16383.0 * Slices.MOST)); if (p == page) sendCount(); }
                /* immediately: Bitwig's takeover setting must not hold an endless knob back */
                if (has(p, d[1])) { keep(p, d[1]); perf.turning(p, d[1], q, share(d[2] << 7 | d[3])); q.value().setImmediately(share(d[2] << 7 | d[3])); }
            }
            case Link.LENGTH -> { int n = Math.max(1, Math.min(LONG, d[0] | (d.length > 1 ? d[1] << 7 : 0))); withClip(() -> length(n)); }
            case Link.PITCH -> { if (need(d, 4)) { int[] at = on(d, 3); withClip(() -> { for (int x : at) { if (d[0] == 2) toggleDrum(x, d[1], d[2]); else if (d[0] == 3) become(x, tones(d[1]), d[2]); else pitch(x, d[0] == 1, d[1], d[2]); } }); } }
            case Link.CHORD -> chord = Arrays.stream(d).limit(8).sorted().distinct().toArray();
            case Link.CLEAR_LOCKS -> {
                if (!need(d, 2) || d[0] >= pages.size() || d[1] >= KNOBS) return;
                Parameter q = pages.get(d[0]).knobs[d[1]];
                List<int[]> found = new ArrayList<>();
                for (int x = 0; x < LONG; x++) for (int key : here(x)) if (Math.abs(lock(at(x, key), q)) > TINY) found.add(new int[] { x, key });
                for (int[] f : found) { at(f[0], f[1]).setModulation(q, 0); touch(f[0]); }
            }
            /* the notes keep everything else, but Bitwig plays neither them nor their locks */
            case Link.STEP_MUTE -> {
                for (int x : on(d, 1)) { for (int key : new ArrayList<>(here(x))) at(x, key).setIsMuted(d[0] == 1); touch(x); }
            }
            case Link.TAP -> setup.tap();
            case Link.FREE_KNOB -> { if (d[0] < KNOBS) click[d[0]].isLocked().set(false); }
            case Link.ARRANGE -> arranger.command(d[0]);
            case Link.LOOP -> { if (need(d, 2) && d[1] < SCENES) loops.command(d[0], d[1]); }
            case Link.LET_GO -> { perf.endAll(); triggers.letGo(); }
            case Link.SEARCH -> rack.search(d);
            case Link.COPY -> { if (d[0] < STEPS) copied = copy(base + d[0]); }
            case Link.PASTE -> { if (d[0] < STEPS && !copied.isEmpty()) { int x = base + d[0]; withClip(() -> { clear(x); put(x, copied); }); } }
            case Link.LAUNCH -> { if (d[0] < SCENES) withScene(d[0], () -> launch(d[0])); }
            case Link.COPY_PATTERN -> {
                if (!need(d, 2) || d[0] >= SCENES || d[1] >= SCENES || d[0] == d[1] || !exists(d[0])) return;
                withScene(d[1], () -> ((Scene) scenes.getItemAt(d[1])).replaceInsertionPoint().copySlotsOrScenes((Scene) scenes.getItemAt(d[0])));
            }
            case Link.CLEAR_PATTERN -> {
                if (d[0] >= SCENES) return;
                clips.clearPattern(d[0]);
            }
            case Link.LANE -> {
                leaving();
                rack.reset();
                lane = d[0]; lanes.put(trackIs, lane);
                ((SettableIntegerValue) onePad.scrollPosition()).set(lane);
                drumsDirty = heldDirty = pageDirty = true;   /* the page: another drum's Sampler can have another count */
                resettle();
                otherNotes();
            }
            case Link.PAD_BASE -> scrollPads(d[0]);
            case Link.QUANTIZE -> { if (need(d, 2) && d[0] < GRIDS.length && here()) { clip.quantize(Math.min(100, d[1]) / 100.0, GRIDS[d[0]]); resettle(); } }
            case Link.DOUBLE -> { if (here() && to() - from() <= LONG / 2) { clip.duplicateContent(); resettle(); } }
            case Link.TAKE -> {
                if (!need(d, 2) || d[1] >= SCENES || !content[d[1]]) return;
                if (d[0] == 0) { leaving(); playTake(d[1]); } else if (d[1] != pattern) slot(d[1]).deleteObject();
            }
            case Link.MIX_SHOW, Link.MIX_SET, Link.MIX_SWITCH -> mixer.command(type, d);
            case Link.RHYTHM, Link.HAND -> triggers.command(type, d);
            case Link.OWN_CHORD -> setup.chords.set(d);
            case Link.UNDO -> { if (d[0] == 1) app.redo(); else app.undo(); }
            default -> { if (type >= Link.ENTER) rack.command(type, d); else perf.command(type, d); }
        }
    }

    /** The knobs are about to mean something else. */
    void leaving() { perf.finishAbsolute(true); perf.dropped(); }

    static boolean need(int[] d, int n) { return d.length >= n; }
    /** The steps Move names from there on, counted from the start of the clip. */
    int[] on(int[] d, int from) { return Arrays.stream(d, Math.min(from, d.length), d.length).filter(x -> x < STEPS).map(x -> base + x).toArray(); }

    private void scrollPads(int base) {
        padBase = Math.max(0, Math.min(112, base));
        ((SettableIntegerValue) pads.scrollPosition()).set(padBase);
        drumsDirty = heldDirty = true;
    }

    private void toggleDrum(int x, int note, int velocity) {
        List<Integer> there = new ArrayList<>();
        for (int key : notes.get(x)) if ((key & 127) == note) there.add(key);
        if (there.isEmpty()) clip.setStep(0, x, note, velocity, step);
        for (int key : there) clip.clearStep(key >> 7, x, note);
    }

    private void trig(int x, boolean on, int note, int velocity) {
        if (line.on()) { if (!on) line.clear(x); else if (here(x).isEmpty()) line.play(x, note, velocity, 0, 1, 0); return; }
        if (!on) clear(x);
        else if (here(x).isEmpty()) for (int n : tones(note)) clip.setStep(0, x, n, velocity, step);
    }

    /** The notes of a new trig: the chosen drum, the note Move names, or in a chord mode the chord above it. */
    private int[] tones(int note) { return drums ? new int[] { lane } : setup.mode(trackAt) > 2 && !line.on() && chord.length > 0 && chord[0] == note ? chord : new int[] { note }; }

    void clear(int x) {
        waiting.removeIf(w -> w.step == x);
        if (drums) { for (int key : here(x)) clip.clearStep(key >> 7, x, key & 127); return; }
        Set<Integer> channels = new TreeSet<>();
        for (int key : notes.get(x)) channels.add(key >> 7);
        for (int c : channels) clip.clearStepsAtX(c, x);
    }

    /** Runs work on every note of the listed steps; an empty step gets a normal trig first. */
    void each(int[] d, int from, int note, Consumer<NoteStep> work) {
        long now = clock.getAsLong();
        for (int i = from; i < d.length; i++) {
            int x = d[i];
            if (x >= LONG) continue;
            if (!here(x).isEmpty()) { for (int key : new ArrayList<>(here(x))) work.accept(at(x, key)); touch(x); continue; }
            int[] tones = tones(note);
            Set<Integer> made = null;
            if (drums || tones.length > 1) { made = new TreeSet<>(); for (int n : tones) made.add(n); }
            Set<Integer> all = made;
            if (waiting.stream().noneMatch(w -> w.step == x && Objects.equals(w.keys, all))) for (int n : tones) clip.setStep(0, x, n, 100, step);
            waiting.add(new Waiting(x, made, now, now + 1500, work));
        }
    }

    private void runWaiting(long now) {
        if (!waiting.isEmpty()) for (Waiting w : new ArrayList<>(waiting)) {
            Set<Integer> have = notes.get(w.step);
            if (now >= w.from && !have.isEmpty() && (w.keys == null || have.containsAll(w.keys))) {
                waiting.remove(w);
                for (int key : w.keys == null ? new ArrayList<>(have) : w.keys) w.work.accept(at(w.step, key));
                touch(w.step);
            } else if (now > w.until) waiting.remove(w);
        }
        if (onClip.isEmpty()) return;
        if (here() && now - clipSince > 40) { List<Runnable> run = new ArrayList<>(onClip); onClip.clear(); run.forEach(Runnable::run); }
        else if (now > clipUntil) onClip.clear();
    }

    private void field(NoteStep s, int f, int v) {
        switch (f) {
            case 0 -> s.setVelocity(v / 127.0);
            case 1 -> s.setDuration(Math.max(1, v) / 100.0 * step);
            case 2 -> { s.setChance(v / 100.0); s.setIsChanceEnabled(v < 100); }
            case 3 -> {
                boolean known = v >= OCCURRENCES.length && v < OCCURRENCES.length + CYCLES.length, cycle = known || v == CUSTOM;
                if (known) { int[] c = CYCLES[v - OCCURRENCES.length]; s.setRecurrence(c[1], 1 << c[0] - 1); }
                if (s.isRecurrenceEnabled() != cycle) s.setIsRecurrenceEnabled(cycle);
                boolean when = v > 0 && v < OCCURRENCES.length;
                if (when) s.setOccurrence(OCCURRENCES[v]);
                if (s.isOccurrenceEnabled() != when) s.setIsOccurrenceEnabled(when);
            }
            case 4 -> s.setOffset((v - 50) / 100.0);
            case 5 -> { hits(s, v); line.look(); }
            case 6 -> s.setRepeatCurve((v - 100) / 100.0);
            case 7 -> s.setTranspose(v - 64);
            case 8 -> { if (v > 1) cycle(s, Math.min(8, v), s.isRecurrenceEnabled() ? s.recurrenceMask() : 1); s.setIsRecurrenceEnabled(v > 1); }
            case 9 -> { if (s.isRecurrenceEnabled()) cycle(s, s.recurrenceLength(), v); }
            case 10 -> s.setRepeatVelocityEnd((v - 100) / 100.0);
            case 11 -> s.setRepeatVelocityCurve((v - 100) / 100.0);
            case 16 -> s.setVelocitySpread(v / 100.0);
            case 17 -> s.setReleaseVelocity(v / 127.0);
            case 18 -> setGain(s, v / 100.0);
            case 19 -> s.setPan((v - 100) / 100.0);
            case 20 -> s.setTimbre((v - 100) / 100.0);
            case 21 -> s.setPressure(v / 100.0);
            default -> { }
        }
    }

    /** How often a note is struck. Bitwig counts the cuts instead, so 2 makes three (measured in 6.2 Beta 3); below 0 it is a rate, and new notes have 0. */
    static int hits(NoteStep s) { return s.isRepeatEnabled() ? Math.max(0, s.repeatCount()) + 1 : 1; }
    static void hits(NoteStep s, int n) { if (n > 1) s.setRepeatCount(n - 1); s.setIsRepeatEnabled(n > 1); }

    /** Never a cycle in which the note is not played at all. */
    private static void cycle(NoteStep s, int length, int mask) { int m = mask & (1 << length) - 1; s.setRecurrence(length, m == 0 ? 1 : m); }

    /** The clip ends after so many steps. */
    private void length(int steps) { if (looped()) clip.getLoopLength().set(Math.max(step, steps * step - clip.getLoopStart().get())); else clip.getPlayStop().set(Math.max(clip.getPlayStart().get() + step, steps * step)); }

    private void pitch(int x, boolean chord, int note, int velocity) {
        TreeSet<Integer> keys = notes.get(x);
        if (keys.isEmpty()) { clip.setStep(0, x, note, velocity, step); return; }
        int first = keys.first(), key = first - (first & 127) + note;
        if (chord) {
            if (keys.contains(key)) { if (keys.size() > 1) clip.clearStep(key >> 7, x, note); return; }
            put(x, List.of(copy(x).get(0).as(key)));
            return;
        }
        /* moving keeps the locks and everything else, as one undo step */
        int keep = keys.contains(key) ? key : first;
        for (int k : new ArrayList<>(keys)) if (k != keep) clip.clearStep(k >> 7, x, k & 127);
        if (keep != key) clip.moveStep(first >> 7, x, first & 127, 0, note - (first & 127));
    }

    /** Exactly these notes. As many as possible are moved there, which keeps their locks and everything else; the rest are copies of the first. */
    private void become(int x, int[] tones, int velocity) {
        List<Integer> go = new ArrayList<>(notes.get(x)), come = new ArrayList<>();
        if (go.isEmpty()) { for (int n : tones) clip.setStep(0, x, n, velocity, step); return; }
        int channel = go.get(0) & ~127;
        for (int n : tones) if (!go.removeIf(k -> (k & 127) == n)) come.add(n);
        Copied like = come.size() > go.size() ? copy(x).get(0) : null;   /* reads all locks, which takes a while */
        while (!go.isEmpty() && !come.isEmpty()) { int from = go.remove(0); clip.moveStep(from >> 7, x, from & 127, 0, come.remove(0) - (from & 127)); }
        for (int k : go) clip.clearStep(k >> 7, x, k & 127);
        for (int n : come) put(x, List.of(like.as(channel + n)));
    }

    private List<Copied> copy(int x) {
        List<Copied> out = new ArrayList<>();
        for (int key : here(x)) {
            NoteStep s = at(x, key);
            Map<Parameter, Double> locks = new LinkedHashMap<>();
            for (Page p : known) for (Parameter q : p.knobs) { double a = lock(s, q); if (Math.abs(a) > TINY) locks.put(q, a); }
            out.add(new Copied(key, s.velocity(), s.duration(), s.offset(), s.chance(), s.isChanceEnabled(), s.isOccurrenceEnabled(), s.occurrence(),
                s.isRecurrenceEnabled(), s.recurrenceLength(), s.recurrenceMask(), s.isRepeatEnabled(), s.repeatCount(), s.repeatCurve(),
                s.repeatVelocityEnd(), s.repeatVelocityCurve(), s.transpose(), s.velocitySpread(), s.releaseVelocity(), gain(s), s.pan(), s.timbre(), s.pressure(), s.isMuted(), locks));
        }
        return out;
    }

    private void put(int x, List<Copied> list) {
        long now = clock.getAsLong();
        for (Copied c : drums ? list.subList(0, 1) : list) {
            int key = drums ? lane : c.key;   /* a copied trig can go to another drum */
            clip.setStep(key >> 7, x, key & 127, (int) Math.round(c.velocity * 127), c.duration);
            /* a little later, so an old note at the same place is not the one that gets the settings */
            waiting.add(new Waiting(x, Set.of(key), now + 60, now + 1500, s -> {
                if (Math.abs(c.offset) > TINY) s.setOffset(c.offset);
                if (c.chanceOn) { s.setChance(c.chance); s.setIsChanceEnabled(true); }
                if (c.occurrenceOn) { s.setOccurrence(c.occurrence); s.setIsOccurrenceEnabled(true); }
                if (c.recurrenceOn) { s.setRecurrence(c.cycle, c.mask); s.setIsRecurrenceEnabled(true); }
                if (c.repeatOn) { s.setRepeatCount(c.repeats); s.setIsRepeatEnabled(true); s.setRepeatCurve(c.curve); s.setRepeatVelocityEnd(c.velocityEnd); s.setRepeatVelocityCurve(c.velocityCurve); }
                if (Math.abs(c.transpose) > TINY) s.setTranspose(c.transpose);
                if (c.spread > TINY) s.setVelocitySpread(c.spread);
                if (Math.abs(c.release - s.releaseVelocity()) > TINY) s.setReleaseVelocity(c.release);
                if (Math.abs(c.gain - gain(s)) > TINY) setGain(s, c.gain);
                if (Math.abs(c.pan) > TINY) s.setPan(c.pan);
                if (Math.abs(c.timbre) > TINY) s.setTimbre(c.timbre);
                if (c.pressure > TINY) s.setPressure(c.pressure);
                if (c.muted) s.setIsMuted(true);
                c.locks.forEach((q, a) -> { if (q.exists().get()) s.setModulation(q, a); });
            }));
        }
    }

    /* ---------- modes and takes */

    /** The remotes a track has itself, or the whole project: Bitwig shows them beside the first device. There are none until someone makes a page. */
    private void remotes(int number, Track of) {
        StringArrayValue titles = null;
        for (int p = 0; p < REMOTE_PAGES; p++) {
            CursorRemoteControlsPage rc = of.createCursorRemoteControlsPage("bitlock" + number + "_" + p, KNOBS, "");
            if (p == 0) { titles = rc.pageNames(); titles.addValueObserver((ObjectValueChangedCallback) v -> layoutDirty = true); }
            rc.selectedPageIndex().addValueObserver((IntegerValueChangedCallback) v -> layoutDirty = true);
            Page page = new Page(number, p, null, rc, titles);
            all.add(page);
            for (int k = 0; k < KNOBS; k++) watch(page, k, rc.getParameter(k));
            if (p >= READY) page.report(false);
        }
    }

    Setup setup() { return setup; }
    Triggers triggers() { return triggers; }
    Places places() { return places; }
    Loops loops() { return loops; }
    Line line() { return line; }
    void stepsChanged() { stepsDirty = true; }
    Arranger arranger() { return arranger; }
    Performance performance() { return perf; }

    /** Mode 1 shows one drum at a time, 0 decides by the Drum Machine; every other mode works on all notes of a step. */
    void modeChanged() {
        if (setup == null) return;   /* while starting */
        int mode = setup.mode(trackAt);
        regrid();
        drums = mode == 1 || (mode == 0 || mode == Triggers.MODE) && machine;
        layoutDirty = drumsDirty = heldDirty = true;
        reread();
        resettle();
    }

    private ClipLauncherSlot slot(int s) { return (ClipLauncherSlot) slots.getItemAt(s); }

    /** Recording into a copy of the clip in the next free pattern, so that what was there stays. */
    void newTake() {
        if (!setup.on(Setup.TAKES) || !here() || pattern < 0) return;
        boolean empty = true;
        for (TreeSet<Integer> n : notes) empty &= n.isEmpty();
        if (empty) return;
        for (int i = 1; i < SCENES; i++) {
            int s = (pattern + i) % SCENES;
            if (content[s]) continue;
            int from = pattern;
            withScene(s, () -> { slot(s).replaceInsertionPoint().copySlotsOrScenes(slot(from)); take = s; });
            return;
        }
    }

    /** Only this track changes, at once and without losing its place. */
    private void playTake(int s) {
        if (playing.getAsBoolean()) slot(s).launchWithOptions("none", "continue_or_synced"); else takeArmed = true;
        armed = false; queued = -1;
        show(s);
    }

    /** lane: a drum's note, or -1 for all notes of the step. */
    void erase(int x, int lane) {
        for (int key : new ArrayList<>(notes.get(x))) if (lane < 0 || (key & 127) == lane) clip.clearStep(key >> 7, x, key & 127);
    }

    /* ---------- for Performance */

    long now() { return clock.getAsLong(); }
    boolean playing() { return playing.getAsBoolean(); }
    double stepMs() { return 60000 / Math.max(20, tempo.getAsDouble()) * step; }
    /** The clip in front is the one that plays. Its playhead does not tell: now and then it is away for a moment where the loop begins again. */
    boolean runs() { return here() && pattern >= 0 && pattern < sounding.length && sounding[pattern]; }
    int head() { return here() && head >= 0 && head < LONG ? head : -1; }
    int base() { return base; }
    int track() { return trackAt; }
    Track strip(int i) { return strips[i]; }
    /** The selected track's place among those Move shows. */
    void chosen(int i) { chosen = i; }
    int chosen() { return chosen; }
    int lane() { return drums ? lane : -1; }
    List<Page> known() { return known; }

    /* ---------- for Rack */

    /** The knobs now show another level of the device tree. */
    void levelChanged() { layoutDirty = heldDirty = true; resettle(); }
    void nestedPage(int device, int index) { nestedPage = new int[] { device, index }; layoutDirty = true; }
    void topPage(int device) { remembered.put(trackIs, new int[] { device, 0 }); layoutDirty = true; }
    boolean hasPages(int device) { for (Page p : known) if (p.device == device) return true; return false; }
    Device shownDevice() { return page.owner; }
    String[] shownTitles() { return page.titles == null ? new String[0] : page.all(); }
    void switched(Device d) { if (d == page.owner) pageDirty = true; }
    Device topDevice(int n) { return n < DEVICES ? onTrack[n] : n >= PAD && n < PAD + PAD_DEVICES && drums ? onPad[n - PAD] : null; }
    void top(BiConsumer<Integer, Device> each) { if (drums) for (int d = 0; d < PAD_DEVICES; d++) each.accept(PAD + d, onPad[d]); for (int d = 0; d < DEVICES; d++) each.accept(d, onTrack[d]); }
    DrumPad pad() { return (DrumPad) onePad.getItemAt(0); }
    Device padDevice() { return onPad[0]; }
    String padName() { String s = (String) pad().name().get(); return s == null || s.isEmpty() ? "Pad" : s; }
    Page page() { return page; }
    List<Page> pages() { return pages; }
    Link link() { return link; }
    void touch(int x) { if (shown(x)) dirty.set(x); }
    void later(int x, int key, Consumer<NoteStep> work) { waiting.add(new Waiting(x, Set.of(key), now(), now() + 1500, work)); }
    void place(int x, int note, int velocity) { place(x, note, velocity, 1); }
    /** length: in steps */
    void place(int x, int note, int velocity, double length) { clip.setStep(0, x, note, velocity, length * step); }
    void remove(int x, int key) { clip.clearStep(key >> 7, x, key & 127); }
    /** To another step or pitch, with its locks and all else. */
    void move(int x, int key, int dx, int dy) { clip.moveStep(key >> 7, x, key & 127, dx, dy); }
    boolean has(int x, int key) { return here() && notes.get(x).contains(key); }

    /* ---------- clips */

    void clipsMoved() { patternsDirty = true; movedAt = clock.getAsLong(); }

    /** Another project is in front: Bitwig reports its name and its clips at the same moment, after "Save as" only the name. What was chosen or waiting belongs to the project before. */
    private void opened() {
        namedAt = Long.MIN_VALUE / 2;
        armed = false; queued = pattern = -1; patternsDirty = true;
        places.opened();
        int at = places.number();
        trackAt = Integer.MIN_VALUE;
        trackChanged(at, places.mine());
    }

    /** On a new track: show what it is playing, else the current pattern. */
    private void findClip(long now) {
        if (now < findClipAt) return;
        boolean sure = places.is(chosen);
        if (!sure && now < findClipBy) { findClipAt = now + 20; return; }
        findClipAt = Long.MAX_VALUE;
        int want = -1;
        if (wanted >= 0 && now < wantedUntil) { if (chosen != wantedOn) { findClipAt = now + 50; return; } int s = wanted; wanted = -1; show(s); return; }
        wanted = -1;
        if (playing.getAsBoolean() || !armed) for (int i = 0; i < SCENES; i++) if (sure ? clips.plays(chosen, i) : sounding[i]) want = i;   /* while stopped: what Play would go on with */
        if (want < 0) want = pattern;
        show(want < 0 ? withClips() : want);
    }

    /** For a project just opened: the clip chosen in Bitwig, else this track's first one, else the pattern the other tracks play or their first one. */
    private int withClips() {
        if (selectedSlot >= 0 && content[selectedSlot]) return selectedSlot;
        for (int i = 0; i < SCENES; i++) if (content[i]) return i;
        for (int i = 0; i < SCENES; i++) if (clips.anyPlays(i)) return i;
        for (int i = 0; i < SCENES; i++) if (clips.any(i)) return i;
        return 0;
    }

    /** Move has tapped one clip of any track: that track, and there this pattern. Its clip starts or stops by itself, so Play has nothing left to do for a pattern that was only chosen. */
    void pick(int t, int s) {
        armed = takeArmed = false; queued = -1;
        leaving();
        if (t == chosen) { findClipAt = Long.MAX_VALUE; show(s); return; }
        wanted = s; wantedOn = t; wantedUntil = clock.getAsLong() + 1500;
        select(strips[t]);
    }
    static void select(Track t) { t.selectInMixer(); t.selectInEditor(); }

    private void show(int s) {
        if (s != pattern) base = 0;
        pattern = s;
        patternsDirty = true;
        refresh();
        if (selectedSlot != s || !here()) { selectedSlot = -1; slots.select(s); }
    }

    /** A queued pattern is shown once it plays; a clip chosen with the mouse is followed too. */
    private void followPattern(long now) {
        if (queued >= 0) {
            if (!playing.getAsBoolean() || !clips.any(queued) || clips.anyPlays(queued)) { int s = queued; queued = -1; show(s); }
        } else if (findClipAt == Long.MAX_VALUE && selectedSlot >= 0 && selectedSlot != pattern && now - selectedAt > 150) { pattern = selectedSlot; base = 0; patternsDirty = true; refresh(); }
    }

    /** While stopped a pattern is only chosen; Play then starts it. */
    private void launch(int s) {
        if (playing.getAsBoolean()) { scenes.launchScene(s); queued = s; patternsDirty = true; }
        else { armed = true; takeArmed = false; queued = -1; show(s); }
    }

    boolean holds(int s) { return content[s]; }
    boolean sounds(int s) { return sounding[s]; }
    void patternsChanged() { patternsDirty = true; }
    void withScene(int s, Runnable work) {
        if (exists(s)) { work.run(); return; }
        for (int i = 0; i <= s; i++) if (!exists(i)) project.createScene();
        host.scheduleTask(work, 150);
    }

    /** The first edit on a track without a clip in this pattern makes a one-bar clip. */
    void withClip(Runnable work) {
        if (here()) { work.run(); return; }
        if (!track.canHoldNoteData().get()) return;
        if (onClip.isEmpty()) {
            int s = Math.max(0, pattern);
            clipUntil = clock.getAsLong() + 2000;
            if (!content[s]) {
                slots.createEmptyClip(s, 4);
                if (playing.getAsBoolean()) onClip.add(clip::launch);
            }
            slots.select(s);
        }
        onClip.add(work);
    }

    /** Play: a pattern chosen while stopped, else the shown clip when nothing on this track is playing. */
    boolean launch() { return launch(null); }
    /** when: a launch quantization of Bitwig, null for what is set there */
    boolean launch(String when) {
        if (armed && pattern >= 0 && clips.any(pattern)) { armed = false; if (when == null) scenes.launchScene(pattern); else ((Scene) scenes.getItemAt(pattern)).launchWithOptions(when, "default"); return true; }
        armed = false;
        if (!here()) return false;
        if (takeArmed) { takeArmed = false; start(when); return true; }   /* Play would go on with the take before */
        for (boolean b : sounding) if (b) return false;
        start(when);
        return true;
    }
    private void start(String when) { if (when == null) clip.launch(); else clip.launchWithOptions(when, "default"); }

    private static void both(byte[] b, int i, double v) { int w = (int) Math.round(Math.max(-1, Math.min(1, v)) * 100) + 100; b[i] = (byte) (w >> 7); b[i + 1] = (byte) (w & 127); }
    private static byte b7(double v) { return (byte) Math.max(0, Math.min(127, Math.round(v))); }
    private static int amount(double a) { return 8192 + (int) Math.round(Math.max(-1, Math.min(1, a)) * 8191); }
    /** What a knob on Move stands for. The middle is exactly the middle: a pan that is turned back is off by nothing. */
    static double share(int v) { return v == 8192 ? .5 : v / 16383.0; }
    private static int wide(double v) { return (int) Math.round(Math.max(0, Math.min(1, v)) * 16383); }
}
