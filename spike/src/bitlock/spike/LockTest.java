package bitlock.spike;

import com.bitwig.extension.controller.*;
import com.bitwig.extension.controller.api.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.util.*;

/**
 * Throwaway test of NoteStep.setModulation. Reads commands (one per line) from run/cmd.txt and
 * appends answers to run/out.log. Edits only a track whose name starts with LOCKTEST.
 */
public class LockTest extends ControllerExtension {
    static final int DEVICES = 4, REMOTES = 8, PADS = 2;
    static final String DIVA = "D39D5B69D6AF42FA1234567844695661";
    static final UUID POLYSYNTH = UUID.fromString("a9ffacb5-33e9-4fc7-8621-b1af31e410ef");

    private final Path dir = Paths.get(BuildInfo.RUN_DIR);
    private final Map<String, Parameter> targets = new LinkedHashMap<>();
    private final Device[] devices = new Device[DEVICES];
    private final CursorRemoteControlsPage[] pages = new CursorRemoteControlsPage[DEVICES];
    private ControllerHost host;
    private Application app;
    private Transport transport;
    private CursorTrack track;
    private TrackBank tracks;
    private PinnableCursorClip clip;
    private String[] directIds = {};
    private boolean watch = true;
    private boolean alive = true;

    LockTest(ControllerExtensionDefinition d, ControllerHost h) { super(d, h); }

    @Override public void init() {
        host = (ControllerHost) getHost();
        app = host.createApplication();
        app.projectName().markInterested();
        app.canUndo().markInterested();
        app.hasActiveEngine().markInterested();
        transport = host.createTransport();
        transport.isPlaying().markInterested();

        tracks = host.createMainTrackBank(8, 0, 4);
        tracks.itemCount().markInterested();
        for (int i = 0; i < 8; i++) ((Track) tracks.getItemAt(i)).name().markInterested();
        add("other", ((Track) tracks.getItemAt(0)).volume());

        track = host.createCursorTrack("LT", "Lock Test", 0, 4, true);
        track.name().markInterested();
        track.position().markInterested();
        track.exists().markInterested();
        for (int i = 0; i < 4; i++) {
            ((ClipLauncherSlot) track.clipLauncherSlotBank().getItemAt(i)).hasContent().markInterested();
            ((ClipLauncherSlot) track.clipLauncherSlotBank().getItemAt(i)).isSelected().markInterested();
        }
        add("vol", track.volume());
        add("pan", track.pan());

        DeviceBank bank = track.createDeviceBank(DEVICES);
        for (int i = 0; i < DEVICES; i++) {
            Device dev = devices[i] = (Device) bank.getItemAt(i);
            dev.exists().markInterested();
            dev.name().markInterested();
            pages[i] = remotes(dev, "d" + i);
        }
        DrumPadBank pads = devices[0].createDrumPadBank(PADS);
        for (int i = 0; i < PADS; i++) {
            ((DrumPad) pads.getItemAt(i)).exists().markInterested();
            remotes((Device) ((DrumPad) pads.getItemAt(i)).createDeviceBank(1).getItemAt(0), "p" + i);
        }
        this.pads = pads;
        layers = devices[0].createLayerBank(1);
        remotes((Device) ((DeviceLayer) layers.getItemAt(0)).createDeviceBank(1).getItemAt(0), "l0");

        SpecificBitwigDevice poly = devices[0].createSpecificBitwigDevice(POLYSYNTH);
        for (String id : BuildInfo.POLY_PARAMS) add("poly:" + id, poly.createParameter(id));
        SpecificPluginDevice diva = devices[0].createSpecificVst3Device(DIVA);
        for (int j = 0; j < 200; j += 20) add("diva" + j, diva.createParameter(j));
        devices[0].addDirectParameterIdObserver(ids -> directIds = (String[]) ids);

        clip = track.createLauncherCursorClip("LTC", "Lock Test Clip", 16, 128);
        clip.exists().markInterested();
        clip.playingStep().markInterested();
        clip.getLoopLength().markInterested();
        clip.setStepSize(0.25);
        clip.addNoteStepObserver(s -> { if (watch) log("  [note-step] " + describe(s)); });

        containers();
        log("READY api=" + host.getHostApiVersion() + " version=" + host.getHostVersion());
        poll();
    }

    /* ---------- containers, browser, new tracks */
    private PinnableCursorDevice focus;
    private DeviceBank siblings, slotDevices;
    private DeviceLayerBank inLayers;
    private DeviceSlot slot;
    private PopupBrowser browser;
    private BrowserItem cursorResult;
    private BrowserResultsItemBank results;
    private final Map<String, BrowserFilterColumn> columns = new LinkedHashMap<>();
    private final Map<String, BrowserFilterItemBank> filters = new LinkedHashMap<>();

    private void containers() {
        focus = track.createCursorDevice("LTF", "Lock Test Focus", 0, CursorDeviceFollowMode.FIRST_DEVICE);
        for (BooleanValue b : new BooleanValue[] { focus.exists(), focus.isNested(), focus.hasLayers(), focus.hasDrumPads(), focus.hasSlots(), focus.isPinned() }) b.markInterested();
        focus.name().markInterested(); focus.slotNames().markInterested(); focus.position().markInterested();
        siblings = focus.createSiblingsDeviceBank(4);
        siblings.itemCount().markInterested();
        for (int i = 0; i < 4; i++) remotes((Device) siblings.getItemAt(i), "s" + i);
        inLayers = focus.createLayerBank(4);
        inLayers.itemCount().markInterested();
        for (int i = 0; i < 4; i++) { ((DeviceLayer) inLayers.getItemAt(i)).exists().markInterested(); ((DeviceLayer) inLayers.getItemAt(i)).name().markInterested(); }
        slot = focus.getCursorSlot();
        slot.exists().markInterested(); slot.name().markInterested();
        slotDevices = slot.createDeviceBank(2);
        for (int i = 0; i < 2; i++) { ((Device) slotDevices.getItemAt(i)).exists().markInterested(); ((Device) slotDevices.getItemAt(i)).name().markInterested(); }
        browser = host.createPopupBrowser();
        browser.exists().markInterested(); browser.title().markInterested(); browser.contentTypeNames().markInterested(); browser.selectedContentTypeIndex().markInterested();
        results = (BrowserResultsItemBank) browser.resultsColumn().createItemBank(6);
        browser.resultsColumn().entryCount().markInterested(); results.scrollPosition().markInterested();
        cursorResult = (BrowserItem) browser.resultsColumn().createCursorItem(); cursorResult.exists().markInterested(); cursorResult.name().markInterested();
        for (int i = 0; i < 6; i++) { BrowserItem x = (BrowserItem) results.getItemAt(i); x.exists().markInterested(); x.name().markInterested(); x.isSelected().markInterested(); }
        columns.put("smart", browser.smartCollectionColumn()); columns.put("location", browser.locationColumn()); columns.put("device", browser.deviceColumn());
        columns.put("category", browser.categoryColumn()); columns.put("tag", browser.tagColumn()); columns.put("type", browser.deviceTypeColumn());
        columns.put("file", browser.fileTypeColumn()); columns.put("creator", browser.creatorColumn());
        columns.forEach((k, c) -> {
            c.exists().markInterested(); c.entryCount().markInterested();
            BrowserFilterItemBank b = (BrowserFilterItemBank) c.createItemBank(5);
            for (int i = 0; i < 5; i++) { BrowserFilterItem x = (BrowserFilterItem) b.getItemAt(i); x.exists().markInterested(); x.name().markInterested(); x.isSelected().markInterested(); x.hitCount().markInterested(); }
            filters.put(k, b);
        });
        browser.exists().addValueObserver((com.bitwig.extension.callback.BooleanValueChangedCallback) v -> log("  [browser] open=" + v));
    }

    private void where() {
        StringBuilder b = new StringBuilder("  at '" + focus.name().get() + "' exists=" + focus.exists().get() + " pos=" + focus.position().get() + " nested=" + focus.isNested().get()
            + " layers=" + focus.hasLayers().get() + " pads=" + focus.hasDrumPads().get() + " slots=" + focus.hasSlots().get() + Arrays.toString(focus.slotNames().get()) + " pinned=" + focus.isPinned().get());
        b.append("\n  beside:"); for (int i = 0; i < 4; i++) { Device x = (Device) siblings.getItemAt(i); if (x.exists().get()) b.append(" [").append(x.name().get()).append(']'); }
        b.append("\n  layers(").append(inLayers.itemCount().get()).append("):"); for (int i = 0; i < 4; i++) { DeviceLayer x = (DeviceLayer) inLayers.getItemAt(i); if (x.exists().get()) b.append(" [").append(x.name().get()).append(']'); }
        b.append("\n  cursor slot: ").append(slot.exists().get()).append(" '").append(slot.name().get()).append("'"); for (int i = 0; i < 2; i++) { Device x = (Device) slotDevices.getItemAt(i); if (x.exists().get()) b.append(" [").append(x.name().get()).append(']'); }
        log(b.toString());
    }

    private void browserState() {
        StringBuilder b = new StringBuilder("  open=" + browser.exists().get() + " '" + browser.title().get() + "' types=" + Arrays.toString(browser.contentTypeNames().get()) + " at " + browser.selectedContentTypeIndex().get()
            + " scroll=" + results.scrollPosition().get() + " cursor=" + cursorResult.exists().get() + cursorResult.name().get() + " results=" + browser.resultsColumn().entryCount().get());
        for (int i = 0; i < 6; i++) { BrowserItem x = (BrowserItem) results.getItemAt(i); if (x.exists().get()) b.append(x.isSelected().get() ? " *" : " ").append('[').append(x.name().get()).append(']'); }
        columns.forEach((k, c) -> { b.append("\n  ").append(k).append(" exists=").append(c.exists().get()).append(" n=").append(c.entryCount().get());
            for (int i = 0; i < 5; i++) { BrowserFilterItem x = (BrowserFilterItem) filters.get(k).getItemAt(i); if (x.exists().get()) b.append(x.isSelected().get() ? " *" : " ").append('[').append(x.name().get()).append(' ').append(x.hitCount().get()).append(']'); } });
        log(b.toString());
    }

    private boolean container(String[] a, String line) {
        String rest = a.length > 1 ? line.substring(line.indexOf(a[1])) : "", file = a.length > 2 ? line.substring(line.indexOf(a[1]) + a[1].length()).trim() : "";
        switch (a[0]) {
            case "where": where(); return true;
            case "pin": focus.isPinned().set(a[1].equals("on")); return true;
            case "first": focus.selectFirstInChannel(track); return true;
            case "at": focus.selectDevice((Device) siblings.getItemAt(i(a[1]))); return true;
            case "inlayer": focus.selectFirstInLayer(i(a[1])); return true;
            case "inslot": focus.selectFirstInSlot(rest); return true;
            case "inpad": focus.selectFirstInKeyPad(i(a[1])); return true;
            case "out": focus.selectParent(); return true;
            case "b": browserState(); return true;
            case "btype": browser.selectedContentTypeIndex().set(i(a[1])); return true;
            case "bnext": for (int n = a.length > 1 ? i(a[1]) : 1; n > 0; n--) browser.selectNextFile(); return true;
            case "bscroll": results.scrollPosition().set(i(a[1])); return true;
            case "bsel": ((BrowserItem) results.getItemAt(i(a[1]))).isSelected().set(true); return true;
            case "bcancel": browser.cancel(); return true;
            case "bfilter": ((BrowserItem) filters.get(a[1]).getItemAt(i(a[2]))).isSelected().set(true); return true;
            case "bany": columns.get(a[1]).getWildcardItem().isSelected().set(true); return true;
            default:
        }
        guard();
        switch (a[0]) {
            case "layerfile": ((DeviceLayer) inLayers.getItemAt(i(a[1]))).endOfDeviceChainInsertionPoint().insertFile(file); return true;
            case "slotfile": slot.endOfDeviceChainInsertionPoint().insertFile(rest); return true;
            case "afterfile": focus.afterDeviceInsertionPoint().insertFile(rest); return true;
            case "browse": track.endOfDeviceChainInsertionPoint().browse(); return true;
            case "browselayer": ((DeviceLayer) inLayers.getItemAt(i(a[1]))).endOfDeviceChainInsertionPoint().browse(); return true;
            case "browseslot": slot.endOfDeviceChainInsertionPoint().browse(); return true;
            case "browseafter": focus.afterDeviceInsertionPoint().browse(); return true;
            case "browsereplace": focus.replaceDeviceInsertionPoint().browse(); return true;
            case "bcommit": browser.commit(); return true;
            case "enable": focus.isEnabled().set(a[1].equals("on")); return true;
            case "delfocus": focus.deleteObject(); return true;
            default: return false;
        }
    }

    private final Map<String, Device[]> nested = new LinkedHashMap<>();
    private final Map<String, CursorRemoteControlsPage> pageOf = new HashMap<>();
    private DrumPadBank pads;
    private DeviceLayerBank layers;

    private CursorRemoteControlsPage remotes(Device dev, String prefix) {
        dev.exists().markInterested();
        dev.name().markInterested();
        CursorRemoteControlsPage page = dev.createCursorRemoteControlsPage(prefix, REMOTES, "");
        nested.put(prefix, new Device[] { dev });
        pageOf.put(prefix, page);
        page.pageNames().markInterested();
        page.selectedPageIndex().markInterested();
        for (int j = 0; j < REMOTES; j++) add(prefix + "r" + j, page.getParameter(j));
        return page;
    }

    private void add(String key, Parameter p) {
        p.exists().markInterested();
        p.name().markInterested();
        p.value().markInterested();
        p.value().displayedValue().markInterested();
        p.modulatedValue().markInterested();
        p.modulatedValue().displayedValue().markInterested();
        p.discreteValueCount().markInterested();
        targets.put(key, p);
    }

    private void poll() {
        if (!alive) return;
        Path cmd = dir.resolve("cmd.txt");
        long delay = 30;
        try {
            if (Files.exists(cmd)) {
                List<String> lines = Files.readAllLines(cmd);
                Files.delete(cmd);
                runLines(new ArrayDeque<>(lines));
            }
        } catch (IOException e) { log("ERROR " + e); }
        host.scheduleTask(this::poll, delay);
    }

    /** Runs lines in order; "wait ms" lets Bitwig apply what came before. */
    private void runLines(Deque<String> q) {
        while (!q.isEmpty()) {
            String line = q.poll().trim();
            if (line.isEmpty() || line.startsWith("#")) continue;
            log("> " + line);
            String[] a = line.split("\\s+");
            if (a[0].equals("wait")) {
                host.scheduleTask(() -> runLines(q), Long.parseLong(a[1]));
                return;
            }
            try { run(a, line); }
            catch (Throwable t) { log("ERROR " + t); }
        }
        log("DONE");
    }

    private void guard() {
        if (!track.name().get().startsWith("LOCKTEST"))
            throw new IllegalStateException("selected track is '" + track.name().get() + "', not LOCKTEST; nothing changed");
    }

    private static final Set<String> CONTAINER = Set.of("where", "pin", "first", "at", "inlayer", "inslot", "inpad", "out", "b", "btype", "bnext", "bscroll", "bsel", "bcancel", "bfilter", "bany",
        "layerfile", "slotfile", "afterfile", "browse", "browselayer", "browseslot", "browseafter", "browsereplace", "bcommit", "enable", "delfocus");

    private void run(String[] a, String line) {
        if (CONTAINER.contains(a[0])) { container(a, line); return; }
        switch (a[0]) {
            case "state": state(); return;
            case "targets":
                targets.forEach((k, p) -> { if (p.exists().get()) log("  " + k + " " + param(p)); });
                return;
            case "ids": log("  " + directIds.length + " " + String.join(" ", directIds)); return;
            case "play": transport.play(); return;
            case "stop": transport.stop(); return;
            case "actions":
                for (Action x : app.getActions()) if (x.getId().toLowerCase().contains(a[1])) log("  " + x.getId() + " | " + x.getName());
                return;
            case "action": app.getAction(line.substring(7).trim()).invoke(); return;
            case "engine": app.activateEngine(); return;
            case "watch": watch = a[1].equals("on"); return;
            case "newtrack": newTrack(line.substring(8).trim()); return;
            case "select": selectTrack(line.substring(7).trim()); return;
            case "nested": nested.forEach((k, v) -> log("  " + k + " device=" + v[0].exists().get() + " '" + v[0].name().get() + "' page="
                + pageOf.get(k).selectedPageIndex().get() + " of " + pageOf.get(k).pageNames().get().length)); return;
            case "npage": pageOf.get(a[1]).selectedPageIndex().set(i(a[2])); return;
            default:
        }
        guard();
        ClipLauncherSlotBank slots = track.clipLauncherSlotBank();
        switch (a[0]) {
            case "file": track.endOfDeviceChainInsertionPoint().insertFile(line.substring(5).trim()); break;
            case "bitwig": track.endOfDeviceChainInsertionPoint().insertBitwigDevice(UUID.fromString(a[1])); break;
            case "vst3": track.endOfDeviceChainInsertionPoint().insertVST3Device(a[1]); break;
            case "clap": track.endOfDeviceChainInsertionPoint().insertCLAPDevice(a[1]); break;
            case "pad": ((DrumPad) pads.getItemAt(i(a[1]))).insertionPoint().insertBitwigDevice(UUID.fromString(a[2])); break;
            case "padscroll": pads.scrollPosition().set(i(a[1])); break;
            case "layer": ((DeviceLayer) layers.getItemAt(0)).endOfDeviceChainInsertionPoint().insertBitwigDevice(UUID.fromString(a[1])); break;
            case "deldevice": devices[i(a[1])].deleteObject(); break;
            case "page": pages[i(a[1])].selectedPageIndex().set(i(a[2])); break;
            case "newclip": slots.createEmptyClip(i(a[1]), 4); slots.select(i(a[1])); break;
            case "selclip": slots.select(i(a[1])); break;
            case "launch": slots.launch(i(a[1])); break;
            case "dupclip": slots.duplicateClip(i(a[1])); break;
            case "double": clip.duplicateContent(); break;
            case "scroll": clip.scrollToStep(i(a[1])); break;
            case "set": clip.setStep(0, i(a[1]), i(a[2]), 100, 0.25); break;
            case "clear": clip.clearStep(0, i(a[1]), i(a[2])); break;
            case "mute": step(a).setIsMuted(a[3].equals("on")); break;
            case "dur": step(a).setDuration(d(a[3])); break;
            case "ramp": ramp(a, 1); break;
            case "vel": step(a).setVelocity(d(a[3])); break;
            case "mod": step(a).setModulation(target(a[3]), d(a[4])); break;
            case "read": log("  " + step(a).modulation(target(a[3]))); break;
            case "locks": locks(step(a)); break;
            case "value": target(a[1]).value().setImmediately(d(a[2])); break;
            case "undo": app.undo(); break;
            case "redo": app.redo(); break;
            case "sample": sample(target(a[1]), i(a[2]), new StringBuilder(), ""); break;
            case "bench": bench(i(a[1])); break;
            default: throw new IllegalArgumentException("unknown command");
        }
    }

    private void newTrack(String name) {
        if (!name.startsWith("LOCKTEST")) throw new IllegalArgumentException("name must start with LOCKTEST");
        int before = tracks.itemCount().get();
        app.createInstrumentTrack(-1);
        host.scheduleTask(() -> {
            // Rename only a track that is certainly the new, empty one.
            if (tracks.itemCount().get() != before + 1 || devices[0].exists().get()) {
                log("ERROR new track not selected; count " + before + " -> " + tracks.itemCount().get()
                    + ", selected '" + track.name().get() + "'");
                return;
            }
            track.name().set(name);
            log("  created " + name + " at " + track.position().get());
        }, 700);
    }

    private void selectTrack(String name) {
        for (int i = 0; i < 8; i++) if (((Track) tracks.getItemAt(i)).name().get().equals(name)) {
            ((Track) tracks.getItemAt(i)).selectInEditor();
            return;
        }
        throw new IllegalArgumentException("no track " + name);
    }

    private void state() {
        log("  project='" + app.projectName().get() + "' engine=" + app.hasActiveEngine().get()
            + " tracks=" + tracks.itemCount().get() + " track='" + track.name().get() + "' clip=" + clip.exists().get()
            + " loop=" + clip.getLoopLength().get() + " playing=" + transport.isPlaying().get());
        for (int i = 0; i < DEVICES; i++) if (devices[i].exists().get())
            log("  device " + i + " '" + devices[i].name().get() + "' page " + pages[i].selectedPageIndex().get()
                + " of " + Arrays.toString(pages[i].pageNames().get()));
    }

    private void locks(NoteStep s) {
        StringBuilder b = new StringBuilder("  " + describe(s) + " locks:");
        targets.forEach((k, p) -> {
            if (!p.exists().get()) return;
            double m = s.modulation(p);
            if (m != 0) b.append(' ').append(k).append('=').append(m);
        });
        log(b.toString());
    }

    /** Follows a parameter while playing; logs one entry per change of step or value. */
    private void sample(Parameter p, int ms, StringBuilder b, String last) {
        String now = clip.playingStep().get() + ":" + String.format(Locale.ROOT, "%.3f/%.3f(%s)",
            p.value().get(), p.modulatedValue().get(), p.modulatedValue().displayedValue().get());
        if (!now.equals(last)) b.append(' ').append(now);
        if (ms <= 0) { log("  SAMPLE step:base/modulated" + b); return; }
        host.scheduleTask(() -> sample(p, ms - 10, b, now), 10);
    }

    /** Like turning a knob: 20 changes of one lock, 15 ms apart. */
    private void ramp(String[] a, int n) {
        step(a).setModulation(target(a[3]), n * 0.02);
        if (n < 20) host.scheduleTask(() -> ramp(a, n + 1), 15);
    }

    private void bench(int key) {
        List<Parameter> ps = new ArrayList<>();
        for (int j = 0; j < REMOTES; j++) ps.add(targets.get("d0r" + j));
        long t0 = System.nanoTime();
        for (int x = 0; x < 16; x++) for (int j = 0; j < 8; j++)
            clip.getStep(0, x, key).setModulation(ps.get(j), (x + j + 1) / 32.0);
        long t1 = System.nanoTime();
        log(String.format(Locale.ROOT, "  wrote 128 locks in %.2f ms", (t1 - t0) / 1e6));
        benchWait(key, ps, t0, 0);
    }

    /** Waits until all 128 read back, and reports how long that took. */
    private void benchWait(int key, List<Parameter> ps, long t0, int tries) {
        long r0 = System.nanoTime();
        int ok = 0;
        for (int x = 0; x < 16; x++) for (int j = 0; j < 8; j++)
            if (Math.abs(clip.getStep(0, x, key).modulation(ps.get(j)) - (x + j + 1) / 32.0) < 0.001) ok++;
        double read = (System.nanoTime() - r0) / 1e6;
        if (ok == 128 || tries > 100) {
            log(String.format(Locale.ROOT, "  %d/128 read back after %.1f ms; one full read takes %.2f ms",
                ok, (r0 - t0) / 1e6, read));
            return;
        }
        host.scheduleTask(() -> benchWait(key, ps, t0, tries + 1), 5);
    }

    private NoteStep step(String[] a) { return clip.getStep(0, i(a[1]), i(a[2])); }
    private Parameter target(String k) {
        Parameter p = targets.get(k);
        if (p == null) throw new IllegalArgumentException("no target " + k);
        return p;
    }
    private static int i(String s) { return Integer.parseInt(s); }
    private static double d(String s) { return Double.parseDouble(s); }
    private static String describe(NoteStep s) {
        return "x=" + s.x() + " y=" + s.y() + " " + s.state() + " vel=" + String.format(Locale.ROOT, "%.2f", s.velocity());
    }
    private static String param(Parameter p) {
        return "'" + p.name().get() + "' value=" + String.format(Locale.ROOT, "%.4f", p.value().get()) + " ("
            + p.value().displayedValue().get() + ") steps=" + p.discreteValueCount().get();
    }

    private void log(String s) {
        try {
            Files.write(dir.resolve("out.log"), (s + "\n").getBytes(StandardCharsets.UTF_8),
                StandardOpenOption.CREATE, StandardOpenOption.APPEND);
        } catch (IOException e) { host.errorln("cannot write log: " + e); }
    }

    @Override public void exit() { alive = false; log("EXIT"); }
    @Override public void flush() { }
}
