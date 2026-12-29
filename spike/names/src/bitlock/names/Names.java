package bitlock.names;

import com.bitwig.extension.controller.*;
import com.bitwig.extension.controller.api.*;
import java.io.*;
import java.nio.file.*;
import java.util.*;

/**
 * Throwaway: puts every Bitwig device, one at a time, on its own track of the project "LOCKTEST scratch" and writes
 * its remote pages and knobs to devices.json. Commands come from run/cmd.txt: "state", "go [name, name ...]", "stop".
 */
public class Names extends ControllerExtension {
    static final String PROJECT = "LOCKTEST scratch", TRACK = "LOCKTEST names";
    static final int TICK = 20, CALM = 8, LIMIT = 400;   // calm: 8 ticks without a change; limit: 8 s

    private final Path dir = Paths.get(BuildInfo.DIR), run = dir.resolve("run");
    private ControllerHost host;
    private Application app;
    private TrackBank tracks;
    private CursorTrack track;
    private DeviceBank bank;
    private Device device;
    private CursorRemoteControlsPage page;
    private final RemoteControl[] knobs = new RemoteControl[8];
    private final Deque<Path> todo = new ArrayDeque<>();
    private final List<String> done = new ArrayList<>(), failed = new ArrayList<>();
    private boolean alive = true, busy, keep;

    Names(ControllerExtensionDefinition d, ControllerHost h) { super(d, h); }

    @Override public void init() {
        log("INIT");
        host = (ControllerHost) getHost();
        app = host.createApplication();
        app.projectName().markInterested(); app.hasActiveEngine().markInterested();
        tracks = host.createMainTrackBank(8, 0, 0);
        tracks.itemCount().markInterested();
        track = host.createCursorTrack("DN", "Device Names", 0, 2, true);
        track.name().markInterested(); track.exists().markInterested(); track.position().markInterested();
        bank = track.createDeviceBank(2);
        bank.itemCount().markInterested();
        device = (Device) bank.getItemAt(0);
        for (Value v : new Value[] { device.exists(), device.name(), device.deviceType(), device.hasLayers(), device.hasDrumPads(), device.hasSlots(), device.slotNames() }) v.markInterested();
        page = device.createCursorRemoteControlsPage("DN", 8, "");
        page.pageNames().markInterested(); page.selectedPageIndex().markInterested(); page.pageCount().markInterested(); page.getName().markInterested();
        for (int i = 0; i < 8; i++) {
            RemoteControl k = knobs[i] = (RemoteControl) page.getParameter(i);
            SettableRangedValue v = k.value();
            for (Value x : new Value[] { k.exists(), k.isBeingMapped(), k.name(), v, v.displayedValue(), v.getOrigin(), v.discreteValueCount(), v.discreteValueNames() }) x.markInterested();
        }
        try { patch = new Patch(this, host, track, device); } catch (Throwable t) { StringWriter w = new StringWriter(); t.printStackTrace(new PrintWriter(w)); log("ERROR " + w); }
        log("READY " + host.getHostVersion() + " api=" + host.getHostApiVersion());
        poll();
    }

    @Override public void exit() { alive = false; log("EXIT"); }
    @Override public void flush() { }

    private void poll() {
        if (!alive) return;
        Path cmd = run.resolve("cmd.txt");
        try {
            if (Files.exists(cmd)) { String s = Files.readString(cmd).trim(); Files.delete(cmd); log("> " + s); command(s); }
        } catch (Throwable t) { log("ERROR " + t); }
        host.scheduleTask(this::poll, 100);
    }

    private boolean slow;
    private Patch patch;
    private void command(String s) throws IOException {
        if (s.startsWith("load ") || s.startsWith("mod ") || s.startsWith("lock ") || s.equals("patch") || s.equals("clicked") || s.equals("newpage") || s.startsWith("delpage") || s.startsWith("knobs ") || s.equals("read") || s.startsWith("res ") || s.startsWith("page ") || s.startsWith("map ") || s.startsWith("direct ") || s.startsWith("hold ") || s.equals("drop") || s.equals("engine")) {
            if (!app.projectName().get().equals(PROJECT)) throw new IllegalStateException("project is '" + app.projectName().get() + "', not " + PROJECT);
            if (s.equals("engine")) { app.activateEngine(); return; }
            if (!mine()) throw new IllegalStateException("not on " + TRACK);
            String rest = s.contains(" ") ? s.substring(s.indexOf(' ') + 1) : "";
            switch (s.split(" ")[0]) { case "load" -> track.endOfDeviceChainInsertionPoint().insertFile(rest); case "mod" -> patch.mod(rest); case "lock" -> patch.lock(rest); case "res" -> device.resourceInsertionPoint().insertFile(rest); case "read" -> { done.clear(); failed.clear(); todo.clear(); busy = keep = true; Path f = Paths.get("Polymer read"); pages(f, new StringBuilder("  {\"file\": \"read\", \"name\": " + q(device.name().get()) + ", \"pages\": ["), 0); } case "knobs" -> { int i = 0; for (String x : rest.split(" ")) { if (!x.equals("-")) knobs[i].value().setImmediately(Double.parseDouble(x)); i++; } } case "newpage" -> page.createPresetPage(); case "delpage" -> { if (rest.equals("host")) host.deleteObjects("Delete page", page); else page.deleteObject(); } case "page" -> page.selectedPageIndex().set(Integer.parseInt(rest)); case "map" -> knobs[Integer.parseInt(rest)].isBeingMapped().set(true); case "clicked" -> patch.clicked(); case "direct" -> patch.direct(rest); case "hold" -> patch.hold(rest.charAt(0) - '0', rest.endsWith("on")); case "drop" -> track.deleteObject(); default -> patch.state(); }
            return;
        }
        if (s.equals("state")) { log("  project='" + app.projectName().get() + "' tracks=" + tracks.itemCount().get() + " track='" + track.name().get() + "' engine=" + app.hasActiveEngine().get() + " device=" + look()); return; }
        if (s.equals("stop")) { todo.clear(); return; }
        if (s.startsWith("files ")) {   // devices or presets, one path after the other, with | between
            if (busy || !mine()) throw new IllegalStateException("busy, or not on " + TRACK);
            for (String f : s.substring(6).split("\\|")) todo.add(Paths.get(f));   // a > b: device a with modulator b put into it
            done.clear(); failed.clear(); busy = true; clear(this::next); return;
        }
        slow = s.startsWith("slow"); if (slow) s = "go" + s.substring(4);   // the same with long waits, to check a doubtful result
        if (!s.startsWith("go") || busy) throw new IllegalArgumentException("unknown or busy");
        if (!app.projectName().get().equals(PROJECT)) throw new IllegalStateException("project is '" + app.projectName().get() + "', not " + PROJECT);
        Set<String> only = new HashSet<>(); for (String n : s.substring(2).split(",")) if (!n.isBlank()) only.add(n.trim());
        try (var files = Files.list(Paths.get(BuildInfo.DEVICES))) {
            files.filter(f -> f.toString().endsWith(".bwdevice") && (only.isEmpty() || only.contains(title(f)))).sorted().forEach(todo::add);
        }
        done.clear(); failed.clear(); busy = true;
        if (mine()) { clear(this::next); return; }
        int before = tracks.itemCount().get();
        app.createInstrumentTrack(-1);
        host.scheduleTask(() -> {   // rename only a track that is certainly the new, empty one
            if (tracks.itemCount().get() != before + 1 || device.exists().get()) { busy = false; todo.clear(); log("ERROR new track not selected"); return; }
            track.name().set(TRACK);
            host.scheduleTask(this::next, 500);
        }, 900);
    }

    private boolean mine() { return app.projectName().get().equals(PROJECT) && track.name().get().equals(TRACK); }

    private void next() {
        Path f = todo.poll();
        if (f == null || !alive) { finish(); return; }
        if (!mine()) { todo.clear(); log("ERROR track or project changed, stopped"); finish(); return; }
        String[] parts = f.toString().split(">");
        track.endOfDeviceChainInsertionPoint().insertFile(parts[0]);
        settle(() -> device.exists().get() && !device.name().get().isEmpty(), slow ? 80 : 25, in -> {
          for (int i = 1; i < parts.length; i++) patch.mod(parts[i]);
          settle(() -> in, parts.length > 1 ? 30 : 0, ok -> {
            if (!ok) { failed.add(title(f)); log("  FAILED " + title(f)); clear(this::next); return; }
            StringBuilder b = new StringBuilder("  {\"file\": " + q(title(f)) + ", \"name\": " + q(device.name().get()) + ", \"type\": " + q(device.deviceType().get())
                + ", \"layers\": " + device.hasLayers().get() + ", \"pads\": " + device.hasDrumPads().get() + ", \"slots\": " + list(device.slotNames().get()) + ", \"pages\": [");
            pages(f, b, 0);
          });
        });
    }

    private void pages(Path f, StringBuilder b, int p) {
        String[] names = page.pageNames().get();
        if (p >= names.length) {
            done.add(b.append(names.length > 0 ? "\n  ]}" : "]}").toString());
            log("  " + title(f) + ": " + names.length + " pages");
            if (keep) { keep = false; finish(); return; }   // what is on the track stays
            clear(this::next); return;
        }
        page.selectedPageIndex().set(p);
        settle(() -> page.selectedPageIndex().get() == p, slow ? 20 : 6, ok -> {
            if (!ok) { failed.add(title(f) + " page " + p); log("  FAILED " + title(f) + " page " + p); }
            b.append(p > 0 ? ",\n" : "\n").append("    {\"page\": ").append(q(names[p])).append(", \"knobs\": [");
            for (int i = 0; i < 8; i++) {
                RemoteControl k = knobs[i]; SettableRangedValue v = k.value();
                b.append(i > 0 ? ", " : "");
                if (!k.exists().get()) { b.append("null"); continue; }
                b.append("{\"name\": ").append(q(k.name().get())).append(", \"value\": ").append(num(v.get())).append(", \"shown\": ").append(q(v.displayedValue().get()))
                    .append(", \"origin\": ").append(num(v.getOrigin().get())).append(", \"steps\": ").append(v.discreteValueCount().get());
                String[] o = v.discreteValueNames().get(); if (o != null && o.length > 0) b.append(", \"options\": ").append(list(o));
                b.append('}');
            }
            b.append("]}");
            pages(f, b, p + 1);
        });
    }

    /** Empties the track, but only our own one. */
    private void clear(Runnable then) {
        if (!mine()) { todo.clear(); log("ERROR track or project changed, stopped"); finish(); return; }
        if (!device.exists().get()) { then.run(); return; }
        device.deleteObject();
        settle(() -> !device.exists().get(), 4, ok -> { if (ok) then.run(); else { todo.clear(); log("ERROR device stays, stopped"); finish(); } });
    }

    private void finish() {
        if (!busy) return;
        busy = false;
        try { Files.writeString(run.resolve("devices.json"), "[\n" + String.join(",\n", done) + "\n]\n"); } catch (IOException e) { log("ERROR " + e); }
        log("DONE " + done.size() + " devices, failed " + failed);
    }

    interface Test { boolean ok(); }
    interface Then { void go(boolean ok); }
    private String look() {
        StringBuilder b = new StringBuilder().append(device.exists().get()).append(device.name().get()).append(Arrays.toString(page.pageNames().get())).append(page.selectedPageIndex().get());
        for (RemoteControl k : knobs) b.append('|').append(k.exists().get()).append(k.name().get()).append(k.value().displayedValue().get()).append(k.value().discreteValueCount().get()).append(k.value().getOrigin().get());
        return b.toString();
    }
    /** Goes on once the test holds and nothing has changed for a while. */
    private void settle(Test t, int least, Then then) { settle(t, least, then, "", 0, 0); }
    private void settle(Test t, int least, Then then, String last, int calm, int n) {
        if (!alive) return;
        String now = look(); boolean ok = t.ok(); int c = ok && now.equals(last) ? calm + 1 : 0;
        if (c >= CALM && n >= least) { then.go(true); return; }
        if (n > LIMIT) { then.go(false); return; }
        host.scheduleTask(() -> settle(t, least, then, now, c, n + 1), TICK);
    }

    private static String title(Path f) { return f.getFileName().toString().replaceAll("\\.bw(device|preset|modulator)$", ""); }
    private static String num(double d) { return String.format(Locale.ROOT, "%.4f", d); }
    private static String list(String[] a) { StringJoiner j = new StringJoiner(", ", "[", "]"); for (String s : a) j.add(q(s)); return j.toString(); }
    private static String q(String s) {
        StringBuilder b = new StringBuilder("\"");
        for (char c : s.toCharArray()) b.append(c == '"' || c == '\\' ? "\\" + c : c < 32 ? String.format("\\u%04x", (int) c) : "" + c);
        return b.append('"').toString();
    }
    void log(String s) {
        try { Files.writeString(run.resolve("out.log"), s + "\n", StandardOpenOption.CREATE, StandardOpenOption.APPEND); } catch (IOException e) { host.errorln("" + e); }
    }
}
