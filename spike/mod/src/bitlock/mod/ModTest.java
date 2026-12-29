package bitlock.mod;

import com.bitwig.extension.callback.*;
import com.bitwig.extension.controller.*;
import com.bitwig.extension.controller.api.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.util.*;

/**
 * Throwaway test of Bitwig's modulators through the controller API. Reads commands (one per line) from run/cmd.txt and
 * appends answers to run/out.log. Edits only the project "LOCKTEST scratch", and there only its own track, LOCKTEST MOD.
 */
public class ModTest extends ControllerExtension {
    static final int DEVICES = 3, KNOBS = 8, PAGES = 3, SOURCES = 8, TRACKS = 12;
    private final Path dir = Paths.get(BuildInfo.RUN_DIR);
    private final Map<String, Parameter> targets = new LinkedHashMap<>();
    private final Device[] devices = new Device[DEVICES], controls = new Device[2];
    private final CursorRemoteControlsPage[][] pages = new CursorRemoteControlsPage[DEVICES][PAGES];
    private final Map<Device, ModulationSourceBank> banks = new LinkedHashMap<>();
    private String[] directIds = {};
    private final Map<String, String> directNames = new TreeMap<>();
    private final Map<String, Double> directValues = new TreeMap<>();
    private ControllerHost host;
    private Application app;
    private Transport transport;
    private CursorTrack track, chosen;
    private TrackBank tracks;
    private PinnableCursorClip clip;
    private PopupBrowser browser;
    private boolean alive = true;

    ModTest(ControllerExtensionDefinition d, ControllerHost h) { super(d, h); }

    @Override public void init() {
        host = (ControllerHost) getHost();
        app = host.createApplication();
        app.projectName().markInterested(); app.hasActiveEngine().markInterested(); app.canUndo().markInterested();
        transport = host.createTransport(); transport.isPlaying().markInterested();
        tracks = host.createMainTrackBank(TRACKS, 0, 2); tracks.itemCount().markInterested();
        for (int i = 0; i < TRACKS; i++) { ((Track) tracks.getItemAt(i)).name().markInterested(); ((Track) tracks.getItemAt(i)).exists().markInterested(); }
        /* someone may be playing in the project: this one stays where it is put, the other only looks at what is chosen */
        track = host.createCursorTrack("MT", "Modulation Test", 0, 2, false);
        chosen = host.createCursorTrack("MTU", "Modulation Test looks", 0, 0, true); chosen.position().markInterested(); chosen.name().markInterested();
        track.name().markInterested(); track.exists().markInterested(); track.position().markInterested();

        DeviceBank bank = track.createDeviceBank(DEVICES);
        for (int i = 0; i < DEVICES; i++) {
            Device dev = devices[i] = (Device) bank.getItemAt(i);
            device(dev);
            for (int p = 0; p < PAGES; p++) {
                CursorRemoteControlsPage rc = pages[i][p] = dev.createCursorRemoteControlsPage("mt" + i + "_" + p, KNOBS, "");
                rc.pageNames().markInterested(); rc.selectedPageIndex().markInterested();
                for (int k = 0; k < KNOBS; k++) add("d" + i + "p" + p + "k" + k, rc.getParameter(k));
            }
        }
        devices[0].addDirectParameterIdObserver(x -> directIds = (String[]) x);
        devices[0].addDirectParameterNameObserver(40, (id, name) -> directNames.put(id, name));
        devices[0].addDirectParameterNormalizedValueObserver((id, v) -> directValues.put(id, v));

        DeviceBank with = track.createDeviceBank(2);
        with.setShouldIncludeTrackControlsDevices(true);
        for (int i = 0; i < 2; i++) device(controls[i] = (Device) with.getItemAt(i));

        clip = track.createLauncherCursorClip("MTC", "Modulation Test Clip", 16, 128);
        clip.exists().markInterested(); clip.playingStep().markInterested(); clip.setStepSize(.25);
        clip.addNoteStepObserver(s -> { });
        browser = host.createPopupBrowser();
        browser.exists().markInterested(); browser.title().markInterested(); browser.contentTypeNames().markInterested(); browser.resultsColumn().entryCount().markInterested();
        BrowserItem at = (BrowserItem) browser.resultsColumn().createCursorItem(); at.name().markInterested(); at.exists().markInterested();
        result = at;
        /* two knobs as a real controller has them: CC 20 turns endlessly, CC 21 has a position */
        HardwareSurface surface = host.createHardwareSurface(); surface.setPhysicalSize(100, 50);
        RelativeHardwareKnob turn = surface.createRelativeHardwareKnob("TURN"); turn.setBounds(10, 10, 20, 20);
        turn.setAdjustValueMatcher(host.getMidiInPort(0).createRelative2sComplementCCValueMatcher(0, 20, 128));
        turn.addBinding(pages[0][0].getParameter(0));
        AbsoluteHardwareKnob pos = surface.createAbsoluteHardwareKnob("POS"); pos.setBounds(50, 10, 20, 20);
        pos.setAdjustValueMatcher(host.getMidiInPort(0).createAbsoluteCCValueMatcher(0, 21)); pos.disableTakeOver();
        pos.addBinding(pages[0][0].getParameter(1));
        log("READY api=" + host.getHostApiVersion() + " version=" + host.getHostVersion());
        poll();
    }
    private BrowserItem result;
    private int shown = -1;

    /** Puts each modulator into device d1 and writes down how many outputs and which pages came with it. */
    private void table(List<Path> files, int at, int outputs, List<String> before, Runnable then) {
        if (at == files.size()) { then.run(); return; }
        devices[1].modulatorInsertionPoint().insertFile(files.get(at).toString());
        host.scheduleTask(() -> {
            List<String> now = new ArrayList<>(Arrays.asList(pages[1][0].pageNames().get())); int n = banks.get(devices[1]).itemCount().get();
            List<String> added = new ArrayList<>(now); for (String x : before) added.remove(x);
            log("  " + files.get(at).getFileName().toString().replace(".bwmodulator", "") + " | " + (n - outputs) + " | " + String.join(", ", added));
            table(files, at + 1, n, now, then);
        }, 420);
    }

    private void device(Device dev) {
        dev.exists().markInterested(); dev.name().markInterested();
        ModulationSourceBank b = dev.createModulationSourceBank(SOURCES);
        b.itemCount().markInterested();
        for (int s = 0; s < SOURCES; s++) {
            ModulationSource m = (ModulationSource) b.getItemAt(s);
            m.exists().markInterested(); m.name().markInterested(); m.isMapped().markInterested(); m.isMapping().markInterested(); m.outputValue().markInterested();
        }
        banks.put(dev, b);
    }

    private void add(String key, Parameter p) {
        p.exists().markInterested(); p.name().markInterested(); p.value().markInterested(); p.value().displayedValue().markInterested();
        p.modulatedValue().markInterested();
        if (p instanceof RemoteControl r) r.isBeingMapped().markInterested();
        targets.put(key, p);
    }

    private void poll() {
        if (!alive) return;
        Path cmd = dir.resolve("cmd.txt");
        try {
            if (Files.exists(cmd)) { List<String> lines = Files.readAllLines(cmd); Files.delete(cmd); runLines(new ArrayDeque<>(lines)); }
        } catch (IOException e) { log("ERROR " + e); }
        host.scheduleTask(this::poll, 30);
    }

    /** Runs lines in order; "wait ms" lets Bitwig apply what came before. */
    private void runLines(Deque<String> q) {
        while (!q.isEmpty()) {
            String line = q.poll().trim();
            if (line.isEmpty() || line.startsWith("#")) continue;
            String[] a = line.split("\\s+");
            if (a[0].equals("wait")) { host.scheduleTask(() -> runLines(q), Long.parseLong(a[1])); return; }
            log("> " + line);
            if (a[0].equals("follow")) { follow(targets.get(a[1]), source(a[2]), i(a[3]), new StringBuilder(), () -> runLines(q)); return; }
            if (a[0].equals("table")) {
                try { guard(); List<Path> f = new ArrayList<>(); try (DirectoryStream<Path> x = Files.newDirectoryStream(Paths.get(line.substring(6).trim()), "*.bwmodulator")) { x.forEach(f::add); } Collections.sort(f);
                    table(f, 0, banks.get(devices[1]).itemCount().get(), Arrays.asList(pages[1][0].pageNames().get()), () -> runLines(q)); return; } catch (Exception e) { log("ERROR " + e); }
            }
            try { run(a, line); } catch (Throwable t) { log("ERROR " + t); }
        }
        log("DONE");
    }

    private void guard() {
        if (!app.projectName().get().equals("LOCKTEST scratch") || !track.name().get().equals("LOCKTEST MOD"))
            throw new IllegalStateException("project '" + app.projectName().get() + "', track '" + track.name().get() + "': nothing changed");
    }

    private void run(String[] a, String line) {
        String rest = line.length() > a[0].length() ? line.substring(a[0].length()).trim() : "";
        switch (a[0]) {
            case "state": state(); return;
            case "sources": sources(); return;
            case "knobs": targets.forEach((k, p) -> { if (p.exists().get() && (a.length < 2 || k.startsWith(a[1]))) log("  " + k + " " + show(p)); }); return;
            case "direct": direct(a.length > 1 ? a[1] : ""); return;
            case "browser": log("  open=" + browser.exists().get() + " '" + browser.title().get() + "' " + Arrays.toString(browser.contentTypeNames().get()) + " results=" + browser.resultsColumn().entryCount().get() + " at '" + result.name().get() + "'"); return;
            case "actions": for (Action x : app.getActions()) if ((x.getId() + " " + x.getName()).toLowerCase().contains(a[1])) log("  " + x.getId() + " | " + x.getName()); return;
            case "select": for (int i = 0; i < TRACKS; i++) if (((Track) tracks.getItemAt(i)).name().get().equals(rest)) { track.selectChannel((Track) tracks.getItemAt(i)); return; } throw new IllegalArgumentException("no track " + rest);
            case "choose": for (int i = 0; i < TRACKS; i++) if (((Track) tracks.getItemAt(i)).name().get().equals(rest)) { ((Track) tracks.getItemAt(i)).selectInEditor(); return; } throw new IllegalArgumentException("no track " + rest);
            case "back": if (shown >= 0 && shown < TRACKS) ((Track) tracks.getItemAt(shown)).selectInEditor(); shown = -1; return;
            default:
        }
        if (a[0].equals("newtrack")) {
            if (!app.projectName().get().equals("LOCKTEST scratch") || !rest.equals("LOCKTEST MOD")) throw new IllegalStateException("not in the scratch project");
            int before = tracks.itemCount().get(), was = chosen.position().get(); String wasName = chosen.name().get();
            if (before >= TRACKS) throw new IllegalStateException("too many tracks");
            app.createInstrumentTrack(-1);
            host.scheduleTask(() -> {
                Track made = (Track) tracks.getItemAt(before);
                if (tracks.itemCount().get() != before + 1 || made.name().get().startsWith("LOCKTEST")) { log("ERROR cannot tell which track is new"); return; }
                made.name().set(rest); track.selectChannel(made);
                for (int i = 0; i < before; i++) if (i == was && ((Track) tracks.getItemAt(i)).name().get().equals(wasName)) ((Track) tracks.getItemAt(i)).selectInEditor();
                log("  made " + rest + ", back to " + wasName);
            }, 400);
            return;
        }
        guard();
        switch (a[0]) {
            case "add" -> track.endOfDeviceChainInsertionPoint().insertFile(rest);
            case "deldevice" -> devices[i(a[1])].deleteObject();
            case "mod" -> dev(a[1]).modulatorInsertionPoint().insertFile(line.substring(line.indexOf(a[1]) + a[1].length()).trim());
            case "browse" -> dev(a[1]).modulatorInsertionPoint().browse();
            case "next" -> browser.selectNextFile();
            case "commit" -> browser.commit();
            case "cancel" -> browser.cancel();
            case "map" -> source(a[1]).toggleIsMapping();
            case "page" -> pages[i(a[1])][i(a[2])].selectedPageIndex().set(i(a[3]));
            case "set" -> target(a[1]).value().set(d(a[2]));
            case "now" -> target(a[1]).value().setImmediately(d(a[2]));
            case "inc" -> target(a[1]).value().inc(d(a[2]));
            case "touch" -> target(a[1]).touch(a[2].equals("on"));
            case "learn" -> ((RemoteControl) target(a[1])).isBeingMapped().set(a[2].equals("on"));
            case "dset" -> devices[0].setDirectParameterValueNormalized(a[1], d(a[2]), 1);
            case "clip" -> { track.clipLauncherSlotBank().createEmptyClip(0, 4); }
            case "show" -> { shown = chosen.position().get(); track.selectInEditor(); devices[0].selectInEditor(); }
            case "note" -> clip.setStep(0, i(a[1]), i(a[2]), 100, d(a[3]));
            case "lock" -> clip.getStep(0, i(a[1]), i(a[2])).setModulation(target(a[3]), d(a[4]));
            case "locked" -> log("  " + clip.getStep(0, i(a[1]), i(a[2])).modulation(target(a[3])));
            case "deltrack" -> track.deleteObject();
            case "setn" -> target(a[1]).value().set(i(a[2]), 128);
            case "incn" -> target(a[1]).value().inc(i(a[2]), 128);
            case "setraw" -> target(a[1]).value().setRaw(d(a[2]));
            case "incraw" -> target(a[1]).value().incRaw(d(a[2]));
            case "dinc" -> devices[0].incDirectParameterValueNormalized(a[1], d(a[2]), 1);
            case "action" -> app.getAction(rest).invoke();
            default -> throw new IllegalArgumentException("unknown command");
        }
    }

    private void state() {
        log("  project='" + app.projectName().get() + "' engine=" + app.hasActiveEngine().get() + " playing=" + transport.isPlaying().get() + " tracks=" + tracks.itemCount().get()
            + " chosen='" + chosen.name().get() + "' track='" + track.name().get() + "' clip=" + clip.exists().get());
        for (int i = 0; i < DEVICES; i++) if (devices[i].exists().get()) log("  device " + i + " '" + devices[i].name().get() + "' pages " + Arrays.toString(pages[i][0].pageNames().get()));
        for (int i = 0; i < 2; i++) if (controls[i].exists().get()) log("  control device t" + i + " '" + controls[i].name().get() + "'");
    }

    private void sources() {
        for (int d = 0; d < DEVICES; d++) sources("d" + d, devices[d]);
        for (int d = 0; d < 2; d++) sources("t" + d, controls[d]);
    }
    private void sources(String key, Device dev) {
        if (!dev.exists().get()) return;
        ModulationSourceBank b = banks.get(dev);
        StringBuilder s = new StringBuilder("  " + key + " '" + dev.name().get() + "' count=" + b.itemCount().get());
        for (int j = 0; j < SOURCES; j++) {
            ModulationSource m = (ModulationSource) b.getItemAt(j);
            if (m.exists().get()) s.append("\n    ").append(key).append("s").append(j).append(" '").append(m.name().get()).append("' mapped=").append(m.isMapped().get()).append(" mapping=").append(m.isMapping().get())
                .append(String.format(Locale.ROOT, " out=%.3f", m.outputValue().get()));
        }
        log(s.toString());
    }

    private void direct(String like) {
        StringBuilder s = new StringBuilder("  " + directIds.length + " direct parameters");
        for (String id : directIds) if (like.isEmpty() || (id + " " + directNames.get(id)).toLowerCase().contains(like.toLowerCase())) s.append("\n    ").append(id).append(" '").append(directNames.get(id)).append("' ").append(directValues.get(id));
        log(s.toString());
    }

    /** Base, played value and source output side by side, every 25 ms. */
    private void follow(Parameter p, ModulationSource m, int ms, StringBuilder b, Runnable then) {
        b.append(String.format(Locale.ROOT, " %.3f/%.3f/%.2f", p.value().get(), p.modulatedValue().get(), m.outputValue().get()));
        if (ms <= 0) { log("  base/played/source" + b); then.run(); return; }
        host.scheduleTask(() -> follow(p, m, ms - 25, b, then), 25);
    }

    private Device dev(String k) { return k.charAt(0) == 't' ? controls[i(k.substring(1))] : devices[i(k.substring(1))]; }
    private ModulationSource source(String k) { int s = k.indexOf('s'); return (ModulationSource) banks.get(dev(k.substring(0, s))).getItemAt(i(k.substring(s + 1))); }
    private Parameter target(String k) { Parameter p = targets.get(k); if (p == null) throw new IllegalArgumentException("no knob " + k); return p; }
    private static int i(String s) { return Integer.parseInt(s); }
    private static double d(String s) { return Double.parseDouble(s); }
    private static String show(Parameter p) {
        return String.format(Locale.ROOT, "'%s' base=%.4f (%s) played=%.4f%s", p.name().get(), p.value().get(), p.value().displayedValue().get(), p.modulatedValue().get(),
            p instanceof RemoteControl r && r.isBeingMapped().get() ? " LEARNING" : "");
    }
    private void log(String s) {
        try { Files.write(dir.resolve("out.log"), (s + "\n").getBytes(StandardCharsets.UTF_8), StandardOpenOption.CREATE, StandardOpenOption.APPEND); }
        catch (IOException e) { host.errorln("cannot write log: " + e); }
    }
    @Override public void exit() { alive = false; log("EXIT"); }
    @Override public void flush() { }
}
