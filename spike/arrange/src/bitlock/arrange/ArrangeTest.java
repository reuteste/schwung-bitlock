package bitlock.arrange;

import com.bitwig.extension.callback.*;
import com.bitwig.extension.controller.*;
import com.bitwig.extension.controller.api.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.util.*;

/**
 * Throwaway test: groups and track numbers, group slots, clip grid and scrolling, recording into the arranger. Reads commands (one per line) from
 * run/cmd.txt and appends answers to run/out.log. Changes only the project it was given with "adopt", which has to be a new, empty one.
 */
public class ArrangeTest extends ControllerExtension {
    static final int TRACKS = 16, SCENES = 8, STEPS = 64, KNOBS = 8;
    private final Path dir = Paths.get(BuildInfo.RUN_DIR);
    private final Map<String, TrackBank> banks = new LinkedHashMap<>();
    private final Track[] parents = new Track[TRACKS];
    private final boolean[][] content = new boolean[TRACKS][SCENES];
    private final String[][] plays = new String[TRACKS][SCENES];
    private final Map<Integer, String> steps = new TreeMap<>(), arrSteps = new TreeMap<>();
    private final RemoteControl[] knobs = new RemoteControl[KNOBS];
    private int events, arrEvents;
    private ControllerHost host;
    private Application app;
    private Project project;
    private Transport transport;
    private CursorTrack track, chosen;
    private PinnableCursorClip clip;
    private Clip arr;
    private MasterTrack master;
    private Device device;
    private CursorRemoteControlsPage page;
    private String mine = "";
    private boolean alive = true, watch;

    ArrangeTest(ControllerExtensionDefinition d, ControllerHost h) { super(d, h); }

    @Override public void init() {
        host = (ControllerHost) getHost();
        app = host.createApplication(); project = host.getProject();
        app.projectName().markInterested(); app.hasActiveEngine().markInterested(); app.panelLayout().markInterested();
        transport = host.createTransport(); master = host.createMasterTrack(0); master.volume().value().markInterested();
        for (Value v : new Value[] { transport.isPlaying(), transport.isArrangerRecordEnabled(), transport.isArrangerOverdubEnabled(), transport.isArrangerAutomationWriteEnabled(),
            transport.isLauncherActive(), transport.playPosition(), transport.playStartPosition(), transport.isClipLauncherOverdubEnabled(), transport.automationWriteMode(), transport.defaultLaunchQuantization() }) v.markInterested();
        banks.put("plain", host.createMainTrackBank(TRACKS, 0, SCENES));   /* as Bitlock makes it */
        for (TrackBankContentFilter f : TrackBankContentFilter.values()) { TrackBank b = host.createMainTrackBank(TRACKS, 0, SCENES); b.setContentFilter(f); banks.put(Map.of("TOP_LEVEL_CHANNELS", "top", "ALL_VISIBLE_CHANNELS", "visible", "ALL_CHANNELS", "all").get(f.name()), b); }
        for (TrackBank b : banks.values()) {
            b.itemCount().markInterested();
            for (int i = 0; i < TRACKS; i++) {
                Track t = (Track) b.getItemAt(i);
                for (Value v : new Value[] { t.exists(), t.name(), t.position(), t.channelIndex(), t.channelId(), t.isGroup(), t.isGroupExpanded(), t.isGroupExpandedInArranger(), t.isGroupExpandedInMixer(), t.trackType(), t.isLauncherActive(), t.arm(), t.isActivated(), t.mute(), t.canHoldNoteData() }) v.markInterested();
            }
        }
        for (int i = 0; i < TRACKS; i++) {
            int n = i; Track t = all(i);
            parents[i] = t.createParentTrack(0, 0); parents[i].exists().markInterested(); parents[i].name().markInterested(); parents[i].channelId().markInterested();
            ClipLauncherSlotBank s = t.clipLauncherSlotBank();
            Arrays.fill(plays[i], ".");
            s.addHasContentObserver((IndexedBooleanValueChangedCallback) (x, v) -> content[n][x] = v);
            s.addPlaybackStateObserver((ClipLauncherSlotBankPlaybackStateChangedCallback) (x, state, queued) -> { plays[n][x] = queued ? "sPR".substring(state, state + 1).toLowerCase() + "?" : ".PR".substring(state, state + 1); if (watch) log("  slot " + all(n).name().get() + "/" + (x + 1) + " " + plays[n][x] + at()); });
        }
        track = host.createCursorTrack("AT", "Arrange Test", 0, SCENES, false);
        chosen = host.createCursorTrack("ATU", "Arrange Test looks", 0, 0, true);
        for (CursorTrack t : new CursorTrack[] { track, chosen }) for (Value v : new Value[] { t.exists(), t.name(), t.position(), t.channelIndex(), t.channelId(), t.isPinned() }) v.markInterested();
        device = (Device) track.createDeviceBank(1).getItemAt(0); device.exists().markInterested(); device.name().markInterested(); device.isEnabled().markInterested();
        page = device.createCursorRemoteControlsPage("at", KNOBS, ""); page.pageNames().markInterested(); page.selectedPageIndex().markInterested();
        for (int k = 0; k < KNOBS; k++) { RemoteControl q = knobs[k] = page.getParameter(k); for (Value v : new Value[] { q.exists(), q.name(), q.value(), q.modulatedValue(), q.value().displayedValue(), q.hasAutomation() }) v.markInterested(); }

        clip = track.createLauncherCursorClip("ATC", "Arrange Test Clip", STEPS, 128);
        clip.setStepSize(.25);
        clip.addNoteStepObserver((NoteStepChangedCallback) s -> { events++; seen(steps, s); });
        clip(clip); clip.clipLauncherSlot().sceneIndex().markInterested(); clip.isPinned().markInterested();
        arr = host.createArrangerCursorClip(STEPS, 128);
        arr.setStepSize(.25);
        arr.addNoteStepObserver((NoteStepChangedCallback) s -> { arrEvents++; seen(arrSteps, s); });
        clip(arr); arr.getTrack().name().markInterested();

        NoteInput in = host.getMidiInPort(0).createNoteInput("Arrange Test", "80????", "90????", "a0????"); in.includeInAllInputs().markInterested(); in.setShouldConsumeEvents(false);
        host.getMidiInPort(0).setMidiCallback((com.bitwig.extension.callback.ShortMidiDataReceivedCallback) (a, b, c) -> { if (watch) log("  midi " + Integer.toHexString(a) + " " + b + " " + c + at()); });
        try { mine = Files.readString(dir.resolve("project.txt")).trim(); } catch (IOException e) { mine = ""; }
        log("READY api=" + host.getHostApiVersion() + " version=" + host.getHostVersion());
        poll();
    }

    private static void clip(Clip c) { for (Value v : new Value[] { c.exists(), c.playingStep(), c.getLoopStart(), c.getLoopLength(), c.isLoopEnabled(), c.getPlayStart(), c.getPlayStop() }) v.markInterested(); }
    private static void seen(Map<Integer, String> m, NoteStep s) {
        int k = s.x() * 1000 + s.y(); String t = String.valueOf((Object) s.state());
        if (t.equals("Empty")) m.remove(k); else m.put(k, t);
    }
    private Track all(int i) { return (Track) banks.get("all").getItemAt(i); }

    private void poll() {
        if (!alive) return;
        Path cmd = dir.resolve("cmd.txt");
        try { if (Files.exists(cmd)) { List<String> l = Files.readAllLines(cmd); Files.delete(cmd); lines(new ArrayDeque<>(l)); } } catch (IOException e) { log("ERROR " + e); }
        host.scheduleTask(this::poll, 30);
    }

    private void lines(Deque<String> q) {
        while (!q.isEmpty()) {
            String line = q.poll().trim();
            if (line.isEmpty() || line.startsWith("#")) continue;
            String[] a = line.split("\\s+");
            if (a[0].equals("wait")) { host.scheduleTask(() -> lines(q), Long.parseLong(a[1])); return; }
            log("> " + line);
            if (a[0].equals("follow")) { follow(i(a[1]), a.length > 2 ? i(a[2]) : 0, new StringBuilder(), () -> lines(q)); return; }
            try { run(a, line.length() > a[0].length() ? line.substring(a[0].length()).trim() : ""); } catch (Throwable t) { log("ERROR " + t); }
        }
        log("DONE");
    }

    private void guard() { if (mine.isEmpty() || !app.projectName().get().equals(mine)) throw new IllegalStateException("project '" + app.projectName().get() + "' is not mine ('" + mine + "'): nothing changed"); }

    private void run(String[] a, String rest) throws IOException {
        switch (a[0]) {
            case "state" -> { state(); return; }
            case "tracks" -> { tracks(); return; }
            case "slots" -> { slots(); return; }
            case "clip" -> { show("clip", clip, steps, events); return; }
            case "arr" -> { show("arranger clip on '" + arr.getTrack().name().get() + "'", arr, arrSteps, arrEvents); return; }
            case "knobs" -> { log("  device '" + device.name().get() + "' on=" + device.isEnabled().get() + " pages " + Arrays.toString(page.pageNames().get())); for (int k = 0; k < KNOBS; k++) if (knobs[k].exists().get()) log(String.format(Locale.ROOT, "  %d '%s' base=%.4f played=%.4f automated=%s", k, knobs[k].name().get(), knobs[k].value().get(), knobs[k].modulatedValue().get(), knobs[k].hasAutomation().get())); return; }
            case "actions" -> { for (Action x : app.getActions()) if ((x.getId() + " " + x.getName()).toLowerCase().contains(rest.toLowerCase())) log("  " + x.getId() + " | " + x.getName()); return; }
            case "adopt" -> {
                boolean any = false; for (boolean[] t : content) for (boolean c : t) any |= c;
                if (any || banks.get("all").itemCount().get() > 3 || Files.exists(Paths.get(System.getProperty("user.home"), "Documents/Bitwig Studio/Projects", app.projectName().get()))) throw new IllegalStateException("'" + app.projectName().get() + "' is not a new, empty project");
                mine = app.projectName().get(); Files.writeString(dir.resolve("project.txt"), mine); log("  adopted '" + mine + "'"); return;
            }
            case "newproject" -> { app.getAction("New").invoke(); return; }   /* a new tab: the others stay as they are */
            case "nexttab" -> { app.nextProject(); return; }
            case "prevtab" -> { app.previousProject(); return; }
            case "watch" -> { watch = a[1].equals("on"); return; }
            default -> { }
        }
        guard();
        switch (a[0]) {
            case "engine" -> app.activateEngine();
            case "into" -> find(a[2]).endOfDeviceChainInsertionPoint().moveTracks(find(a[1]));
            case "newtrack" -> app.createInstrumentTrack(-1);
            case "name" -> all(i(a[1])).name().set(rest.substring(a[1].length()).trim());
            case "select" -> track.selectChannel(find(rest));
            case "choose" -> { find(rest).selectInEditor(); find(rest).selectInMixer(); }
            case "action" -> app.getAction(rest).invoke();
            case "after" -> find(a[2]).afterTrackInsertionPoint().moveTracks(find(a[1]));   /* after WHAT PLACE */
            case "before" -> find(a[2]).beforeTrackInsertionPoint().moveTracks(find(a[1]));
            case "fold" -> { SettableBooleanValue v = a[2].equals("shown") ? find(a[1]).isGroupExpanded() : a[2].equals("mixer") ? find(a[1]).isGroupExpandedInMixer() : find(a[1]).isGroupExpandedInArranger(); v.set(a[3].equals("open")); }
            case "layout" -> app.setPanelLayout(a[1]);
            case "deltrack" -> find(rest).deleteObject();
            case "device" -> track.endOfDeviceChainInsertionPoint().insertFile(rest);
            case "enable" -> device.isEnabled().set(a[1].equals("on"));
            case "knob" -> knobs[i(a[1])].value().setImmediately(d(a[2]));
            case "arm" -> find(a[1]).arm().set(a[2].equals("on"));
            case "volume" -> master.volume().value().setImmediately(d(a[1]));
            case "empty" -> find(a[1]).clipLauncherSlotBank().createEmptyClip(i(a[2]) - 1, i(a[3]));
            case "slot" -> track.clipLauncherSlotBank().select(i(a[1]) - 1);
            case "launch" -> ((ClipLauncherSlot) find(a[1]).clipLauncherSlotBank().getItemAt(i(a[2]) - 1)).launch();
            case "stoptrack" -> find(a[1]).stop();
            case "stopall" -> { for (int i = 0; i < TRACKS; i++) if (all(i).exists().get()) all(i).stop(); }
            case "copyslot" -> ((ClipLauncherSlot) find(a[3]).clipLauncherSlotBank().getItemAt(i(a[4]) - 1)).replaceInsertionPoint().copySlotsOrScenes((ClipLauncherSlot) find(a[1]).clipLauncherSlotBank().getItemAt(i(a[2]) - 1));
            case "note" -> clip.setStep(0, i(a[1]), i(a[2]), 100, d(a[3]));   /* step, key, beats */
            case "unnote" -> clip.clearStep(0, i(a[1]), i(a[2]));
            case "lock" -> clip.getStep(0, i(a[1]), i(a[2])).setModulation(knobs[i(a[3])], d(a[4]));
            case "locks" -> locks(clip, steps, i(a[1]));
            case "arrlocks" -> locks(arr, arrSteps, i(a[1]));
            case "grid" -> clip.setStepSize(d(a[1]));
            case "scroll" -> clip.scrollToStep(i(a[1]));
            case "arrgrid" -> arr.setStepSize(d(a[1]));
            case "arrnote" -> arr.setStep(0, i(a[1]), i(a[2]), 100, d(a[3]));
            case "arrlock" -> arr.getStep(0, i(a[1]), i(a[2])).setModulation(knobs[i(a[3])], d(a[4]));
            case "forget" -> { steps.clear(); events = 0; }
            case "loop" -> { clip.getLoopStart().set(d(a[1])); clip.getLoopLength().set(d(a[2])); }
            case "loops" -> clip.isLoopEnabled().set(a[1].equals("on"));
            case "playstart" -> clip.getPlayStart().set(d(a[1]));
            case "transpose" -> clip.transpose(i(a[1]));
            case "play" -> transport.play();
            case "stop" -> transport.stop();
            case "from" -> transport.playStartPosition().set(d(a[1]));
            case "arrrec" -> transport.isArrangerRecordEnabled().set(a[1].equals("on"));
            case "arrdub" -> transport.isArrangerOverdubEnabled().set(a[1].equals("on"));
            case "autowrite" -> transport.isArrangerAutomationWriteEnabled().set(a[1].equals("on"));
            case "toarranger" -> transport.returnToArrangement();
            case "tracktoarranger" -> find(a[1]).returnToArrangement();
            case "tempo" -> transport.tempo().value().setRaw(d(a[1]));
            case "dub" -> transport.isClipLauncherOverdubEnabled().set(a[1].equals("on"));
            case "undo" -> app.undo();
            case "scrollall" -> banks.get("all").scrollPosition().set(i(a[1]));
            case "filter" -> banks.get("all").setContentFilter(TrackBankContentFilter.valueOf(a[1]));
            case "adjust" -> banks.get("all").setSizeOfBank(i(a[1]));
            default -> throw new IllegalArgumentException("unknown command");
        }
    }

    private Track find(String name) { for (int i = 0; i < TRACKS; i++) if (all(i).exists().get() && all(i).name().get().equals(name)) return all(i); throw new IllegalArgumentException("no track " + name); }

    private String at() { return String.format(Locale.ROOT, " @%.2f", transport.playPosition().get()); }

    private void state() {
        log("  project='" + app.projectName().get() + "' mine='" + mine + "' engine=" + app.hasActiveEngine().get() + " layout=" + app.panelLayout().get());
        log("  playing=" + transport.isPlaying().get() + at() + " start=" + transport.playStartPosition().get() + " arrRec=" + transport.isArrangerRecordEnabled().get() + " arrDub=" + transport.isArrangerOverdubEnabled().get()
            + " autoWrite=" + transport.isArrangerAutomationWriteEnabled().get() + "(" + transport.automationWriteMode().get() + ") launcherActive=" + transport.isLauncherActive().get() + " launchQ=" + transport.defaultLaunchQuantization().get());
        for (CursorTrack t : new CursorTrack[] { track, chosen }) log("  " + (t == track ? "own cursor" : "selected in Bitwig") + " '" + t.name().get() + "' position=" + t.position().get() + " channelIndex=" + t.channelIndex().get() + " id=" + id(t));
        log("  device '" + device.name().get() + "' exists=" + device.exists().get());
    }

    private static String id(Track t) { String s = t.channelId().get(); return s == null || s.length() < 8 ? "-" : s.substring(0, 8); }

    private void tracks() {
        banks.forEach((n, b) -> {
            log("  bank " + n + ", " + b.itemCount().get() + " items");
            for (int i = 0; i < TRACKS; i++) {
                Track t = (Track) b.getItemAt(i); if (!t.exists().get()) continue;
                log(String.format("    %2d %-8s position=%d channelIndex=%d id=%s %s%s%s", i, t.name().get(), t.position().get(), t.channelIndex().get(), id(t), t.trackType().get(),
                    t.isGroup().get() ? " GROUP open: shown=" + t.isGroupExpanded().get() + " arranger=" + t.isGroupExpandedInArranger().get() + " mixer=" + t.isGroupExpandedInMixer().get() : "",
                    n.equals("all") ? " parent=" + (parents[i].exists().get() ? "'" + parents[i].name().get() + "' " + id(parents[i]) : "none") : ""));
            }
        });
    }

    private void slots() {
        for (int i = 0; i < TRACKS; i++) {
            if (!all(i).exists().get()) continue;
            StringBuilder s = new StringBuilder(String.format("    %-8s launcher=%-5s ", all(i).name().get(), all(i).isLauncherActive().get()));
            for (int x = 0; x < SCENES; x++) s.append(String.format(" %s%-2s", content[i][x] ? "#" : "-", plays[i][x]));
            log(s.toString());
        }
    }

    private void show(String name, Clip c, Map<Integer, String> m, int events) {
        log(String.format(Locale.ROOT, "  %s exists=%s loop=%s start=%.2f length=%.2f playStart=%.2f playStop=%.2f playing=%d events=%d", name, c.exists().get(), c.isLoopEnabled().get(), c.getLoopStart().get(), c.getLoopLength().get(), c.getPlayStart().get(), c.getPlayStop().get(), c.playingStep().get(), events));
        StringBuilder s = new StringBuilder("  notes (step/key, ~ held on):"); m.forEach((k, v) -> s.append(' ').append(k / 1000).append('/').append(k % 1000).append(v.equals("NoteOn") ? "" : "~")); log(s.toString());
    }

    private void locks(Clip c, Map<Integer, String> m, int k) {
        StringBuilder s = new StringBuilder("  locks of '" + knobs[k].name().get() + "':");
        m.forEach((n, v) -> { if (v.equals("NoteOn")) { NoteStep x = c.getStep(0, n / 1000, n % 1000); s.append(String.format(Locale.ROOT, " %d/%d=%.3f(len %.3f, off %.3f)", n / 1000, n % 1000, x.modulation(knobs[k]), x.duration(), x.offset())); } });
        log(s.toString());
    }

    /** Song position, base and played value of a knob, every 40 ms. */
    private void follow(int ms, int k, StringBuilder b, Runnable then) {
        b.append(String.format(Locale.ROOT, " %.2f:%.3f/%.3f", transport.playPosition().get(), knobs[k].value().get(), knobs[k].modulatedValue().get()));
        if (ms <= 0) { log("  position:base/played" + b); then.run(); return; }
        host.scheduleTask(() -> follow(ms - 40, k, b, then), 40);
    }

    private static int i(String s) { return Integer.parseInt(s); }
    private static double d(String s) { return Double.parseDouble(s); }
    private void log(String s) {
        try { Files.write(dir.resolve("out.log"), (s + "\n").getBytes(StandardCharsets.UTF_8), StandardOpenOption.CREATE, StandardOpenOption.APPEND); } catch (IOException e) { host.errorln("cannot write log: " + e); }
    }
    @Override public void exit() { alive = false; log("EXIT"); }
    @Override public void flush() { }
}
