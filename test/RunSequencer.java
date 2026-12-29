import bitlock.*;
import com.bitwig.extension.callback.*;
import com.bitwig.extension.controller.api.*;
import java.util.*;

public class RunSequencer {
    /** Pages of a device that Move can show. */
    static final int SEEN = 32;
    static FakeBitwig f = new FakeBitwig(); static FakeBitwig.Node host, track, tracks, clip, dev, rc;
    static void ok(String n, boolean b, Object... why) { if (!b) { System.out.println("FAIL " + n + " " + Arrays.deepToString(why) + "\n" + f.log); System.exit(1); } System.out.println("ok  " + n); }
    static int[] st(int t, int i) { return SequencerTest.state(t, i); }
    static void send(int... m) { SequencerTest.send(m[0], Arrays.copyOfRange(m, 1, m.length)); SequencerTest.run(150); }
    static FakeBitwig.Note note(int x, int y) { return f.notes.get(FakeBitwig.id(0, x, y)); }
    static void set(FakeBitwig.Node n, Class<?> t, String k, Object v) { f.node(n, k, t).put(v); }
    static int[] cat(int[] a, int... b) { int[] r = Arrays.copyOf(a, a.length + b.length); System.arraycopy(b, 0, r, a.length, b.length); return r; }
    static void fire(FakeBitwig.Node n, String k, Object... v) { FakeBitwig.fire(n.kids.get(k), v); }
    static boolean logged(String part) { return f.log.stream().anyMatch(s -> s.contains(part)); }

    static void drums() {
        FakeBitwig.Node drum = f.find(track, "createDeviceBank[1]", "getItemAt[0]"), one = f.find(drum, "createDrumPadBank[1]"), pads = f.find(drum, "createDrumPadBank[16]");
        FakeBitwig.Node in = f.find(one, "getItemAt[0]", "createDeviceBank[3]", "getItemAt[0]");
        f.find(pads, "getItemAt[0]", "exists").put(true); f.find(one, "getItemAt[0]", "name").put("Kick"); f.find(drum, "exists").put(true); SequencerTest.run(700);
        ok("drum track seen", st(0x5f, 0)[0] == 1 && st(0x5f, 0)[1] == 36 && st(0x5f, 0)[2] == 36 && (st(0x5f, 0)[3] & 1) == 1 && st(0x5f, 0)[19] == 'K', st(0x5f, 0));
        ok("another drum's notes are not steps", flag(9) == 0);
        send(0x13, 4, 1, 60, 100); ok("trig goes to the chosen drum", note(4, 36) != null && note(4, 60) == null && flag(4) == 1);
        send(0x23, 38); ok("choosing a drum", (int) f.find(one, "scrollPosition").value == 38 && flag(4) == 0 && st(0x5f, 0)[2] == 38);
        SequencerTest.send(0x23, 36); SequencerTest.run(48, 24); ok("its steps are on Move soon, also with Bitwig's slow ticks", flag(4) == 1, flag(4));
        SequencerTest.send(0x23, 38); SequencerTest.run(48, 24); ok("and those of the next one", flag(4) == 0, flag(4)); SequencerTest.run(600, 24);
        send(0x23, 41); int[] full = new int[64]; for (int x = 0; x < 64; x++) { SequencerTest.send(0x13, x, 1, 41, 100); full[x] = x; } SequencerTest.run(400); send(0x15, 0, 0, 80, 0, 41, 63); send(0x23, 45); SequencerTest.run(600); ok("a drum with no notes", flag(0) == 0 && flag(63) == 0);
        SequencerTest.send(0x23, 41); SequencerTest.run(24, 24); ok("a full clip's notes come at once too", Arrays.stream(full).allMatch(x -> (flag(x) & 1) == 1), flag(0), flag(63)); SequencerTest.run(240, 24); ok("its locks follow", flag(63) == 3 && flag(62) == 1, flag(63));
        for (int x : full) SequencerTest.send(0x13, x, 0, 0, 0); SequencerTest.run(200); send(0x23, 38); ok("as before", f.notes.values().stream().noneMatch(n -> n == note(0, 41)) && note(4, 36) != null, f.notes.keySet());
        send(0x15, 0, 0, 80, 0, 48, 4); ok("lock makes this drum's trig", note(4, 38) != null && note(4, 38).mod.size() == 1 && note(4, 36).mod.isEmpty() && flag(4) == 3, f.notes.keySet());
        send(0x23, 36); SequencerTest.run(600); SequencerTest.send(0x23, 38); SequencerTest.run(48, 24); ok("chosen again, with its lock", flag(4) == 3, flag(4)); SequencerTest.run(384, 24); var late = new HashMap<>(note(4, 38).mod); note(4, 38).mod.clear(); SequencerTest.run(168, 24); ok("what Bitwig changes late without a word is seen too", flag(4) == 1, flag(4)); note(4, 38).mod.putAll(late); f.touch(FakeBitwig.id(0, 4, 38)); SequencerTest.run(100);
        send(0x12, 4); send(0x19, 2, 40, 90, 4); ok("drum added to the held step", note(4, 40) != null && note(4, 38) != null && st(0x60, 0)[1] == 21, st(0x60, 0));
        send(0x19, 2, 40, 90, 4); ok("and taken off", note(4, 40) == null && note(4, 38) != null);
        send(0x1b, 4); send(0x23, 42); send(0x1c, 7); ok("a trig can be copied to another drum", note(7, 42) != null && note(7, 38) == null && note(7, 42).mod.size() == 1);
        send(0x23, 38); send(0x3e, 1, 4); ok("muting leaves the other drums", note(4, 38).muted && !note(4, 36).muted && flag(4) == 7); send(0x23, 36); ok("which show no mute", flag(4) == 1, flag(4)); send(0x23, 38);
        send(0x13, 4, 0, 0, 0); ok("clearing leaves the other drums", note(4, 38) == null && note(4, 36) != null);
        f.find(in, "name").put("E-Kick"); f.find(in, "exists").put(true);
        for (var e : in.kids.entrySet()) if (e.getKey().startsWith("createCursorRemoteControlsPage") && e.getKey().contains("_0,")) f.find((FakeBitwig.Node) e.getValue(), "pageNames").put(new String[] { "Main" });
        SequencerTest.run(200); ok("the pad's own device comes first", st(0x56, 0)[1] == 4 && st(0x56, 0)[2] == 10, st(0x56, 0));
        send(0x24, 52); ok("pads scrolled", (int) f.find(pads, "scrollPosition").value == 52 && st(0x5f, 0)[1] == 52 && st(0x5f, 0)[2] == 38);
    }

    static void patterns() {
        FakeBitwig.Node scenes = f.find(tracks, "sceneBank"), t0 = f.find(tracks, "getItemAt[0]", "clipLauncherSlotBank"), slots = f.find(track, "clipLauncherSlotBank");
        for (int i = 0; i < 3; i++) f.find(scenes, "getItemAt[" + i + "]", "exists").put(true);
        for (int i = 0; i < 2; i++) { fire(t0, "addHasContentObserver", i, true); fire(slots, "addHasContentObserver", i, true); }
        SequencerTest.run(100); ok("patterns listed", (st(0x5e, 0)[2] & 7) == 5 && (st(0x5e, 0)[3] & 7) == 5 && st(0x5e, 0)[4] == 4 && st(0x5e, 0)[5] == 0, st(0x5e, 0));
        f.log.clear(); send(0x20, 1); ok("stopped: a pattern is only shown", logged("select[1]") && !logged("launchScene") && st(0x5e, 0)[0] == 1, f.log);
        f.find(clip, "clipLauncherSlot", "sceneIndex").put(0); f.notes.put(FakeBitwig.id(0, 1, 60), new FakeBitwig.Note());
        SequencerTest.run(200); ok("the clip before is not shown in an empty pattern", st(0x53, 0)[0] == 0 && flag(4) == 0, st(0x53, 0));
        int before = f.notes.size(); f.log.clear(); fire(slots, "addHasContentObserver", 1, false); send(0x13, 5, 1, 60, 100);
        ok("nor edited: a new clip is made", f.notes.size() == before && logged("createEmptyClip[1, 4]"), f.log);
        fire(slots, "addHasContentObserver", 1, true); f.find(clip, "clipLauncherSlot", "sceneIndex").put(1); SequencerTest.run(200); ok("and gets the trig", f.notes.size() == before + 1);
        ok("Play starts it", SequencerTest.launch() && logged("launchScene[1]"));
        SequencerTest.playing = true; fire(t0, "addIsPlayingObserver", 1, true); SequencerTest.run(50); f.log.clear();
        send(0x20, 0); ok("playing: it waits for the bar", logged("launchScene[0]") && !logged("select[0]") && st(0x5e, 0)[0] == 1 && st(0x5e, 0)[1] == 0, st(0x5e, 0));
        fire(t0, "addIsPlayingObserver", 1, false); fire(t0, "addIsPlayingObserver", 0, true); SequencerTest.run(50); ok("then the steps follow", logged("select[0]") && st(0x5e, 0)[0] == 0 && st(0x5e, 0)[1] == 127);
        SequencerTest.playing = false; f.log.clear(); send(0x21, 0, 4); ok("copying to a pattern that is not there makes scenes", f.log.stream().filter(s -> s.endsWith("createScene")).count() == 2 && logged("copySlotsOrScenes"), f.log);
        f.log.clear(); send(0x21, 5, 1); ok("nothing copied from a missing pattern", f.log.isEmpty(), f.log);
        send(0x22, 1); ok("clear pattern", logged("deleteObjects"), f.log);
        f.log.clear(); send(0x22, 2); ok("an empty one is left alone", f.log.isEmpty(), f.log);
        fire(f.find(tracks, "getItemAt[63]", "clipLauncherSlotBank"), "addHasContentObserver", 2, true); SequencerTest.run(50); f.log.clear(); send(0x22, 2); ok("clear pattern reaches the 64th track", logged("deleteObjects"), f.log); fire(f.find(tracks, "getItemAt[63]", "clipLauncherSlotBank"), "addHasContentObserver", 2, false); SequencerTest.run(50);
    }

    /** Bitwig reports another project's name and clips in one go, and only the name after "Save as". */
    static void projects() {
        FakeBitwig.Node name = f.find(host, "createApplication", "projectName"), t0 = f.find(tracks, "getItemAt[0]", "clipLauncherSlotBank"), t1 = f.find(tracks, "getItemAt[1]", "clipLauncherSlotBank"), slots = f.find(track, "clipLauncherSlotBank"), at = f.find(track, "position"), in = f.find(clip, "clipLauncherSlot", "sceneIndex");
        java.util.function.BiConsumer<Integer, Boolean> has = (i, v) -> { fire(t0, "addHasContentObserver", i, v); fire(slots, "addHasContentObserver", i, v); };
        java.util.function.IntSupplier shown = () -> st(0x5e, 0)[0];
        SequencerTest.playing = false; for (int i = 0; i < 16; i++) { has.accept(i, i == 4); fire(t1, "addHasContentObserver", i, false); fire(t0, "addIsPlayingObserver", i, false); fire(slots, "addIsPlayingObserver", i, false); fire(slots, "addIsSelectedObserver", i, false); }
        name.put("One"); SequencerTest.run(600); ok("project opened: the pattern with a clip", shown.getAsInt() == 4 && logged("select[4]"), st(0x5e, 0));
        send(0x20, 9); ok("an empty pattern can still be chosen", shown.getAsInt() == 9);
        name.put("One, saved as"); SequencerTest.run(600); ok("and stays after Save as", shown.getAsInt() == 9, st(0x5e, 0));
        at.put((int) at.value + 1); SequencerTest.run(600); ok("and on another track", shown.getAsInt() == 9, st(0x5e, 0));
        f.log.clear(); has.accept(4, false); has.accept(6, true); has.accept(7, true); at.put((int) at.value - 1); name.put("Two"); SequencerTest.run(600);
        ok("next project: its first clip, not the number before", shown.getAsInt() == 6 && logged("select[6]") && !logged("select[9]"), st(0x5e, 0), f.log);
        fire(slots, "addIsSelectedObserver", 6, true); in.put(6); SequencerTest.run(300); send(0x20, 7); in.put(7); SequencerTest.run(100); f.log.clear(); has.accept(6, false); has.accept(2, true); has.accept(3, true); name.put("Three"); SequencerTest.run(600);
        ok("a pattern chosen before is not started in it", shown.getAsInt() == 2 && !(SequencerTest.launch() && logged("launchScene")), st(0x5e, 0), f.log);
        has.accept(2, false); has.accept(5, true); fire(slots, "addIsSelectedObserver", 7, true); name.put("Four"); SequencerTest.run(600); ok("the clip chosen in Bitwig goes first", shown.getAsInt() == 7, st(0x5e, 0));
        has.accept(3, false); has.accept(2, true); fire(slots, "addIsPlayingObserver", 5, true); name.put("Five"); SequencerTest.run(600); ok("before it the one Play goes on with", shown.getAsInt() == 5, st(0x5e, 0));
        fire(slots, "addIsPlayingObserver", 5, false); fire(slots, "addIsSelectedObserver", 7, false); fire(slots, "addIsSelectedObserver", 11, true); for (int i = 0; i < 16; i++) has.accept(i, false); fire(t1, "addHasContentObserver", 3, true); fire(t1, "addHasContentObserver", 8, true); name.put("Six"); SequencerTest.run(600);
        ok("no clip on this track: one of the other tracks' patterns", shown.getAsInt() == 3, st(0x5e, 0));
        fire(t1, "addHasContentObserver", 1, true); fire(t1, "addIsPlayingObserver", 8, true); name.put("Seven"); SequencerTest.run(600); ok("the one they play first", shown.getAsInt() == 8, st(0x5e, 0));
        for (int i = 0; i < 16; i++) fire(t1, "addHasContentObserver", i, false); fire(t1, "addIsPlayingObserver", 8, false); name.put("Empty"); SequencerTest.run(600); ok("an empty project starts with the first", shown.getAsInt() == 0, st(0x5e, 0));
        send(0x13, 2, 1, 60, 100); f.log.clear(); name.put("Eight"); has.accept(3, true); f.find(clip, "exists").put(true); in.put(3); int notes = f.notes.size(); SequencerTest.run(1000); ok("an edit still waiting for its clip does not reach the next project", f.notes.size() == notes, f.notes.keySet());
    }

    /** The first page of a device, from the pairs in PAGE. */
    static int first(int device) { int[] p = st(0x56, 0); for (int i = 0, at = 0; i < p[1]; at += p[3 + i++ * 2]) if (p[2 + i * 2] == device) return at; return -1; }
    static String pageName() { int[] p = st(0x56, 0); int at = 3 + p[1] * 2; return name(p, at + (p[at - 1] & 63)); }
    static boolean isOff() { int[] p = st(0x56, 0); return (p[2 + p[1] * 2] & 64) != 0; }

    /** A device with 15 pages, as Phase-4 has. */
    static void manyPages() {
        List<FakeBitwig.Node> all = new ArrayList<>(); for (int p = 0; p < SEEN; p++) { String mine = "_" + p + ","; for (var e : dev.kids.entrySet()) if (e.getKey().startsWith("createCursorRemoteControlsPage") && e.getKey().contains(mine)) all.add((FakeBitwig.Node) e.getValue()); }
        ok(SEEN + " readers for a device", all.size() == SEEN, dev.kids.keySet());
        String[] names = new String[15]; for (int p = 0; p < 15; p++) names[p] = "Page " + (p + 1);
        Object was = f.find(all.get(0), "getParameter[0]", "name").value; for (int p = 0; p < SEEN; p++) { f.find(all.get(p), "getParameter[0]", "exists").put(true); f.find(all.get(p), "getParameter[0]", "name").put("Knob of " + (p + 1)); } f.find(all.get(0), "pageNames").put(names);
        SequencerTest.run(100); int[] p = st(0x56, 0); int from = first(0);
        int devices = p[1], at = -1; for (int i = 0; i < devices; i++) if (p[2 + i * 2] == 0) at = i;
        ok("one number for its 15 pages", p[3 + at * 2] == 15 && p[2 + (devices - 2) * 2] == 6 && p[3 + (devices - 2) * 2] == 1, p);
        for (int i = 0; i < 15; i++) if ((int) f.find(all.get(i), "selectedPageIndex").value != i) ok("reader " + i + " stays on its page", false);
        for (int i = 0; i < 15; i++) { send(0x17, from + i); if (st(0x56, 0)[0] != from + i || !pageName().equals("Page " + (i + 1)) || !new String(chars(st(0x57, 0))).endsWith("Knob of " + (i + 1))) ok("page " + (i + 1) + " opens", false, st(0x56, 0), st(0x57, 0)); }
        ok("all 15 pages open with their own knobs", true);
        SequencerTest.run(3000); int full = 0; for (int i = 0; i < SEEN; i++) if (f.find(all.get(i), "getParameter[0]", "name").wanted > 0) full++;
        ok("on page 15 only the first four and the near ones report in full", full == 7, full);
        FakeBitwig.Node far = f.find(all.get(8), "getParameter[0]"); f.find(far, "name").put("Changed meanwhile"); f.find(far, "value").put(.25); send(0x17, from + 8);
        ok("a far page catches up when it is opened", new String(chars(st(0x57, 0))).endsWith("Changed meanwhile") && st(0x57, 0)[2] == 32, st(0x57, 0)); send(0x17, from + 14);
        send(0x25, 1); head(1); send(0x27, from + 14, 0, 96, 0); send(0x17, from); SequencerTest.run(4000); head(2); head(3); SequencerTest.run(50); FakeBitwig.Node held = f.find(all.get(14), "getParameter[0]", "value"); ok("a page stays on while one of its knobs is held", held.wanted > 0);
        send(0x28, from + 14, 0); send(0x25, 0); SequencerTest.run(3000); ok("and goes off afterwards", held.wanted < 1); head(-1); send(0x17, from + 14);
        Object last = f.find(all.get(14), "getParameter[0]").proxy; int x = 3; send(0x13, x, 1, 60, 100); send(0x15, from + 14, 0, 80, 0, 48, x);
        int[] keys = f.notes.keySet().stream().mapToInt(i -> i).filter(i -> i / 2048 == x).toArray(); ok("a lock on page 15", keys.length == 1 && f.notes.get(keys[0]).mod.containsKey(last) && flag(x) == 3 && (st(0x59, 0)[0] >> x & 1) == 1, keys);
        send(0x17, from); ok("counts on page 1 too, but is not one of its knobs", flag(x) == 3 && (st(0x59, 0)[0] >> x & 1) == 0);
        send(0x1a, from + 14, 0); ok("and can be cleared from there", f.notes.get(keys[0]).mod.isEmpty() && flag(x) == 1);
        send(0x17, from + 15); ok("the mix comes after them", st(0x56, 0)[0] == from + 15); send(0x17, 126); ok("a page that is not there is refused", st(0x56, 0)[0] == from + 15);
        send(0x13, x, 0, 0, 0);
        f.find(all.get(0), "getParameter[0]", "name").put(was); for (int i = 1; i < 16; i++) f.find(all.get(i), "getParameter[0]", "exists").put(false); f.find(all.get(0), "pageNames").put(new String[] { "Filter" }); SequencerTest.run(100);
    }
    static char[] chars(int[] b) { char[] c = new char[b.length]; for (int i = 0; i < b.length; i++) c[i] = (char) b[i]; return c; }

    static List<Integer> on(int x) { List<Integer> l = new ArrayList<>(); for (int y = 0; y < 128; y++) if (note(x, y) != null) l.add(y); return l; }

    /** The mode Chord: Move names all notes, then the lowest one stands for them. */
    static void chords() {
        Object q = f.find(rc, "getParameter[0]").proxy; send(0x17, first(0)); f.find(clip, "getLoopLength").put(4.0); TreeMap<Integer, FakeBitwig.Note> before = new TreeMap<>(f.notes);
        for (int x = 0; x < 16; x++) if (!on(x).isEmpty()) send(0x13, x, 0, 0, 0);
        send(0x3a, 60, 64, 67); send(0x13, 1, 1, 60, 90); ok("in the other modes a trig is one note", on(1).equals(List.of(60)), on(1)); send(0x2d, 17, 0, 3); SequencerTest.run(600);
        send(0x13, 2, 1, 60, 90); ok("a trig with a chord", on(2).equals(List.of(60, 64, 67)) && note(2, 67).vel == note(2, 60).vel && flag(2) == 1, on(2)); send(0x13, 3, 1, 50, 90); ok("another note than its lowest is just that note", on(3).equals(List.of(50)));
        send(0x15, 0, 0, 80, 0, 60, 2, 5); ok("a lock on a chord and on an empty step", on(5).equals(List.of(60, 64, 67)) && on(5).stream().allMatch(y -> note(5, y).mod.containsKey(q)) && on(2).stream().allMatch(y -> note(2, y).mod.containsKey(q)) && flag(5) == 3, on(5));
        send(0x14, 2, 0, 50, 60, 5); send(0x3a, 57, 60, 64, 67); send(0x19, 3, 57, 90, 5); SequencerTest.run(300); ok("another chord keeps locks and settings, also on a note more", on(5).equals(List.of(57, 60, 64, 67)) && on(5).stream().allMatch(y -> note(5, y).mod.containsKey(q) && note(5, y).chance == .5), on(5));
        FakeBitwig.Note stays = note(5, 60); send(0x3a, 60, 65, 67); send(0x19, 3, 60, 90, 5, 8); SequencerTest.run(300); ok("a note less, and the same on an empty step", on(5).equals(List.of(60, 65, 67)) && note(5, 60) == stays && note(5, 65).mod.containsKey(q) && on(8).equals(List.of(60, 65, 67)), on(5), on(8));
        send(0x12, 5); ok("the held step tells its notes", st(0x5a, 0)[1] == 3 && st(0x5a, 0)[2] == 60 && st(0x5a, 0)[4] == 67, st(0x5a, 0)); send(0x12, 127);
        send(0x2c, 60, 0, 127, 0, 0, 0, 1 | 1 << 4, 0, 0, 0, 0, 0, 0, 0, 0, 0); SequencerTest.run(300); ok("the generator writes chords", on(0).equals(List.of(60, 65, 67)) && on(4).equals(List.of(60, 65, 67)) && on(2).isEmpty(), f.notes.keySet());
        for (int x = 0; x < 16; x++) if (!on(x).isEmpty()) send(0x13, x, 0, 0, 0); send(0x2d, 17, 0, 0); f.notes.putAll(before); before.keySet().forEach(f::touch); f.find(clip, "getLoopLength").put(3.0); SequencerTest.run(600);
    }

    /** The mode Build: Move makes the chords, up to eight notes, and Bitwig remembers the switches: per track, and four sets for the project. */
    static void builds() {
        TreeMap<Integer, FakeBitwig.Note> before = new TreeMap<>(f.notes); f.find(clip, "getLoopLength").put(4.0); for (int x = 0; x < 16; x++) if (!on(x).isEmpty()) send(0x13, x, 0, 0, 0);
        FakeBitwig.Node saved = f.find((FakeBitwig.Node) host.kids.get("getDocumentState"), "getStringSetting[Settings, Bitlock, 4000, ]"); int[] all = { 36, 48, 52, 55, 59, 62, 65, 69 };
        f.find(track, "position").put(0); SequencerTest.run(900); send(0x2d, 17, 0, 5); send(0x3a, 36, 48, 52, 55, 59, 62, 65, 69); send(0x13, 2, 1, 36, 90); SequencerTest.run(300); ok("a trig with eight notes", on(2).equals(Arrays.stream(all).boxed().toList()), on(2)); send(0x12, 2); ok("the held step tells how many", st(0x5a, 0)[1] == 8 && st(0x5a, 0)[2] == 36 && st(0x5a, 0)[5] == 55, st(0x5a, 0)); send(0x12, 127);
        send(0x3a, 48, 52, 55); send(0x19, 3, 48, 90, 2); SequencerTest.run(300); ok("five notes less", on(2).equals(List.of(48, 52, 55)), on(2)); send(0x3a, 36, 48, 52, 55, 59, 62, 65, 69); send(0x19, 3, 36, 90, 2); SequencerTest.run(300); ok("and all eight again", on(2).equals(Arrays.stream(all).boxed().toList()), on(2));
        int v = 8192 | 1 << 10 | 7; send(0x2d, 20, v >> 7, v & 127); ok("the switches come back", w14(st(0x66, 20)) == v, st(0x66, 20)); send(0x2d, 22, 2, 6); SequencerTest.run(700); String s = (String) saved.value; ok("and are kept in the project", s.matches(".*(^|;)c-?\\d+=" + v + "(;.*)?") && s.matches(".*(^|;)22=262(;.*)?"), s);
        f.find(track, "position").put(3); SequencerTest.run(200); ok("another track has its own switches, but the same sets", w14(st(0x66, 20)) == 0 && w14(st(0x66, 22)) == 262, st(0x66, 20)); f.find(track, "position").put(0); SequencerTest.run(900); ok("and this one still its own", w14(st(0x66, 20)) == v, st(0x66, 20));
        send(0x2d, 20, 64, 3); send(0x2d, 22, 0, 0); SequencerTest.run(700); saved.put(s); SequencerTest.run(50); ok("read back from the project", w14(st(0x66, 20)) == v && w14(st(0x66, 22)) == 262, st(0x66, 20));
        send(0x2d, 22, 0, 0); send(0x2d, 20, 64, 3); for (int x = 0; x < 16; x++) if (!on(x).isEmpty()) send(0x13, x, 0, 0, 0); send(0x2d, 17, 0, 0); f.notes.putAll(before); before.keySet().forEach(f::touch); f.find(clip, "getLoopLength").put(3.0); SequencerTest.run(700);
    }
    /** The mode Own: 16 chords per track, kept in the project. */
    static void owns() {
        FakeBitwig.Node saved = f.find((FakeBitwig.Node) host.kids.get("getDocumentState"), "getStringSetting[Chords, Bitlock, 4000, ]"); String none = "[0, 0, 0, 0]"; ok("no chords at first", Arrays.toString(st(0x6c, 0)).equals(none) && Arrays.toString(st(0x6c, 3)).equals(none), st(0x6c, 0));
        send(0x3d, 1, 55, 48, 52); send(0x3d, 3, 60); send(0x3d, 15, 36, 48, 52, 55, 59, 62, 65, 127); SequencerTest.run(100); ok("they come back, low to high", Arrays.toString(st(0x6c, 0)).equals("[0, 3, 48, 52, 55, 0, 1, 60]") && Arrays.toString(st(0x6c, 3)).equals("[0, 0, 0, 8, 36, 48, 52, 55, 59, 62, 65, 127]"), st(0x6c, 0), st(0x6c, 3));
        SequencerTest.run(600); String s = (String) saved.value; ok("and are kept in the project", s.equals("0=,303437,,3c,,,,,,,,,,,,243034373b3e417f"), s); send(0x3d, 16, 60); send(0x3d, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9); SequencerTest.run(100); ok("no 17th place and no 9th note", Arrays.toString(st(0x6c, 0)).startsWith("[0, 3,"), st(0x6c, 0));
        f.find(track, "position").put(3); SequencerTest.run(200); ok("another track has its own chords", Arrays.toString(st(0x6c, 0)).equals(none), st(0x6c, 0)); send(0x3d, 0, 50); f.find(track, "position").put(0); SequencerTest.run(900); ok("beside those of the first", ((String) saved.value).equals(s + ";3=32") && st(0x6c, 0)[1] == 3, saved.value);
        for (int t = 10; t < 30; t++) { f.find(track, "position").put(t); SequencerTest.run(20); for (int i = 0; i < 16; i++) send(0x3d, i, 40, 41, 42, 43, 44, 45, 46, 47); } SequencerTest.run(700); ok("what has no room in the project is not taken", ((String) saved.value).length() <= 4000 && Arrays.toString(st(0x6c, 3)).equals(none), ((String) saved.value).length(), st(0x6c, 3)); f.find(track, "position").put(0); SequencerTest.run(900);
        saved.put("0=,303437;x=1;3;4=zz"); SequencerTest.run(50); ok("read back from the project, odd parts left out", Arrays.toString(st(0x6c, 0)).equals("[0, 3, 48, 52, 55, 0, 0]") && Arrays.toString(st(0x6c, 3)).equals(none), st(0x6c, 0)); send(0x3d, 1); SequencerTest.run(700); ok("a place is emptied, and a track without chords takes no room", Arrays.toString(st(0x6c, 0)).equals(none) && "".equals(saved.value), st(0x6c, 0), saved.value);
    }
    static int w14(int[] b) { return b[0] << 7 | b[1]; }

    /** The mode Trigger: a rhythm that is in no clip plays the held notes. The steps are 120 ms long here. */
    static void triggers() {
        FakeBitwig.Node in = (FakeBitwig.Node) f.find(host, "getMidiInPort[0]").kids.entrySet().stream().filter(e -> e.getKey().startsWith("createNoteInput")).findFirst().get().getValue(), arp = f.find(in, "arpeggiator");
        FakeBitwig.Node pos = (FakeBitwig.Node) f.find(host, "createTransport").kids.get("getPosition"); TreeMap<Integer, FakeBitwig.Note> before = new TreeMap<>(f.notes); f.find(clip, "getLoopLength").put(4.0);
        for (int x = 0; x < 16; x++) if (!on(x).isEmpty()) send(0x13, x, 0, 0, 0); send(0x2d, 17, 0, 4); send(0x3b, 1, 4); send(0x3b, 0, 0, 1); send(0x3b, 0, 2, 1); send(0x3b, 0, 3, 1); send(0x3b, 0, 3, 0); int[] t = st(0x6b, 0);
        ok("the steps are the rhythm, not the clip", t[0] == 4 && t[1] == 5 && t.length == 11 && f.notes.isEmpty(), t); drain(); SequencerTest.run(1000); ok("no held pad, no note", raw().isEmpty() && st(0x6b, 1)[0] == 127, raw());
        SequencerTest.send(0x3c, 2, 60, 90, 64, 100); ok("stopped: the first pad starts the rhythm at once", raw().equals("+60 +64 "), raw()); drain(); StringBuilder when = new StringBuilder(); for (int i = 1; i <= 72; i++) { SequencerTest.run(10); String e = drain(); if (!e.isEmpty()) when.append(i).append(e); }
        ok("and it goes on by itself", when.toString().equals("10-60 -64 24+60 +64 34-60 -64 48+60 +64 58-60 -64 72+60 +64 "), when); SequencerTest.send(0x3c, 0); ok("letting go ends it", raw().equals("-60 -64 "), raw()); drain(); SequencerTest.run(600); ok("and nothing more comes", raw().isEmpty() && f.find(arp, "isEnabled").value.equals(false));
        SequencerTest.playing = true; Map<Integer, String> at = play(pos, 40, 8, false); ok("playing without a pad: silence", at.values().stream().allMatch(String::isEmpty) && f.find(arp, "isEnabled").value.equals(true) && (double) f.find(arp, "rate").value == .25, at);
        SequencerTest.send(0x3c, 1, 62, 77); at = play(pos, 48, 16, false); boolean right = true; for (int n = 49; n < 64; n++) right &= at.get(n).equals(n % 4 == 0 || n % 4 == 2 ? "62" : ""); ok("the arpeggiator has the notes exactly at the steps that are set", right && f.notes.isEmpty(), at);
        SequencerTest.send(0x3c, 2, 62, 77, 65, 80); at = play(pos, 64, 8, false); ok("one pad more plays from the next step on", at.get(66).equals("62 65") && at.get(68).equals("62 65") && at.get(67).isEmpty(), at); send(0x3b, 0, 3, 1); at = play(pos, 80, 8, false); ok("the rhythm can be changed while it plays", at.get(83).equals("62 65") && at.get(81).isEmpty(), at);
        send(0x25, 1); play(pos, 96, 16, true); SequencerTest.run(100); ok("recorded where they sounded, as hard as they were played", on(2).equals(List.of(62, 65)) && on(7).equals(List.of(62, 65)) && on(1).isEmpty() && on(5).isEmpty() && Math.round(note(2, 62).vel * 127) == 77 && Math.round(note(2, 65).vel * 127) == 80, f.notes.keySet());
        int many = f.notes.size(); SequencerTest.send(0x3c, 0); play(pos, 112, 16, true); ok("also where the playhead was told late or not at all", List.of(0, 2, 4, 6, 8, 10, 12, 14).stream().allMatch(x -> !on(x).isEmpty()) && f.notes.keySet().stream().map(k -> k >> 11).noneMatch(x -> x % 4 == 1), f.notes.keySet()); ok("nothing is recorded without a pad", f.notes.size() == many, many, f.notes.size()); send(0x25, 0); SequencerTest.send(0x3c, 1, 40, 90); play(pos, 128, 16, true); ok("nor without Record", f.notes.size() == many);
        drain(); SequencerTest.run(700); FakeBitwig.Node saved = f.find((FakeBitwig.Node) host.kids.get("getDocumentState"), "getStringSetting[Settings, Bitlock, 4000, ]"); String s = (String) saved.value; ok("the rhythm is kept in the project", s.matches(".*r-?\\d+=4/d(;.*)?"), s); send(0x3b, 2, 127, 127, 127, 127, 127, 127, 127, 127, 127, 1); ok("all 64 steps", Arrays.equals(Arrays.copyOfRange(st(0x6b, 0), 1, 11), new int[] { 127, 127, 127, 127, 127, 127, 127, 127, 127, 1 }), st(0x6b, 0)); SequencerTest.run(600); String full = (String) saved.value; saved.put(s); SequencerTest.run(50); ok("and comes back from there", st(0x6b, 0)[1] == 13 && full.contains("4/ffffffffffffffff"), st(0x6b, 0), full);
        SequencerTest.send(0x3c, 1, 40, 90); play(pos, 144, 3, false); drain(); send(0x2d, 17, 0, 2); ok("in another mode no note hangs, and the pads are direct again", f.find(arp, "isEnabled").value.equals(false) && !raw().contains("+"), raw()); drain(); play(pos, 160, 8, false); ok("and the rhythm rests", raw().isEmpty(), raw()); send(0x2d, 17, 0, 4);
        SequencerTest.send(0x3c, 1, 60, 90); play(pos, 168, 4, false); SequencerTest.gone(); ok("Move gone or another track: no note hangs", given.isEmpty() || drain().contains("-60"), given); at = play(pos, 176, 8, false); ok("and nothing more comes from the pads", at.values().stream().allMatch(String::isEmpty), at);
        SequencerTest.send(0x3c, 1, 41, 90); play(pos, 184, 5, false); send(0x3b, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0); drain(); play(pos, 192, 8, false); ok("an empty rhythm is silent", raw().isEmpty() && f.find(arp, "isEnabled").value.equals(false), raw());
        SequencerTest.playing = false; SequencerTest.send(0x3c, 0); send(0x3b, 1, 16); for (int x = 0; x < 16; x++) if (!on(x).isEmpty()) send(0x13, x, 0, 0, 0); send(0x2d, 17, 0, 0); head(-1); f.notes.putAll(before); before.keySet().forEach(f::touch); f.find(clip, "getLoopLength").put(3.0); SequencerTest.run(600);
    }
    /** A message of the pads, which the note input gets too. */
    static void midi(int status, int note, int v) { fire(f.find(host, "getMidiInPort[0]"), "setMidiCallback", status, note, v); }

    /** The clip as "step:note+offset*repeats=length ", offset in hundredths. */
    static String written() { StringBuilder b = new StringBuilder(); f.notes.forEach((id, n) -> { b.append(id >> 11).append(":").append(id & 127); long o = Math.round(n.offset * 100); if (o != 0) b.append(o > 0 ? "+" : "").append(o); if (n.repOn) b.append("*").append(n.count); b.append("=").append(Math.round(n.dur * 400)).append(" "); }); return b.toString(); }
    static void wipe() { for (int x = 0; x < 64; x++) if (!on(x).isEmpty()) SequencerTest.send(0x13, x, 0, 0, 0); SequencerTest.run(300); }
    static final int ARP = 29, LATCH = 33;

    /** Arpeggiator and latch, and that what is heard is what gets recorded. Steps are 120 ms long. */
    static void arps() {
        FakeBitwig.Node in = (FakeBitwig.Node) f.find(host, "getMidiInPort[0]").kids.entrySet().stream().filter(e -> e.getKey().startsWith("createNoteInput")).findFirst().get().getValue(), arp = f.find(in, "arpeggiator"), latch = f.find(in, "noteLatch");
        FakeBitwig.Node pos = (FakeBitwig.Node) f.find(host, "createTransport").kids.get("getPosition"), saved = f.find((FakeBitwig.Node) host.kids.get("getDocumentState"), "getStringSetting[Settings, Bitlock, 4000, ]");
        TreeMap<Integer, FakeBitwig.Note> before = new TreeMap<>(f.notes); f.find(clip, "getLoopLength").put(4.0); wipe();
        ok("off, and the pads are direct", st(0x66, ARP)[1] == 0 && f.find(arp, "isEnabled").value.equals(false) && st(0x66, ARP + 1)[1] == 4 && st(0x66, ARP + 3)[1] == 50, st(0x66, ARP), st(0x66, ARP + 3));
        f.log.clear(); send(0x2d, ARP, 0, 2); ok("up, sixteenths, half as long", f.find(arp, "mode").value.equals("up") && (double) f.find(arp, "rate").value == .25 && (double) f.find(arp, "gateLength").value == .5 && f.find(arp, "isEnabled").value.equals(true) && st(0x66, ARP)[1] == 2, f.log);
        send(0x2d, ARP + 2, 0, 1); send(0x2d, ARP + 5, 0, 30); send(0x2d, ARP + 6, 0, 1); ok("octaves, humanize, pressure", (int) f.find(arp, "octaves").value == 1 && (double) f.find(arp, "humanize").value == .3 && f.find(arp, "usePressureToVelocity").value.equals(true)); send(0x2d, ARP, 1, 99); ok("no more patterns than there are", st(0x66, ARP)[1] == 17 && f.find(arp, "mode").value.equals("pinky-down"), st(0x66, ARP));
        send(0x2d, ARP, 0, 2); send(0x2d, ARP + 5, 0, 0); send(0x2d, ARP + 6, 0, 0); SequencerTest.run(700); String s = (String) saved.value; ok("kept in the project, for this track", s.matches("(.*;)?a-?\\d+=2/4/1/50/0/0/0(;.*)?"), s);
        String odd = s.replaceAll("=2/4/1/50/0/0/0", "=99/99/-3/50/9"); saved.put(odd); SequencerTest.run(50); ok("nonsense in there does no harm", st(0x66, ARP)[1] == 17 && st(0x66, ARP + 1)[1] == 7 && st(0x66, ARP + 2)[1] == 0 && st(0x66, LATCH)[1] == 2, st(0x66, ARP)); saved.put(s); SequencerTest.run(50); ok("and it comes back from there", st(0x66, ARP)[1] == 2 && st(0x66, ARP + 2)[1] == 1);

        /* recorded by Bitwig's own overdub, only as long as an arpeggio is what gets recorded */
        FakeBitwig.Node slots, over = (FakeBitwig.Node) f.find(host, "createTransport").kids.get("isClipLauncherOverdubEnabled"); slots = f.find(track, "clipLauncherSlotBank"); int here = st(0x5e, 0)[0]; over.put(false); send(0x2d, ARP + 2, 0, 0); SequencerTest.playing = true; send(0x25, 1); SequencerTest.run(60); ok("no overdub while the clip in front stands", over.value.equals(false));
        fire(slots, "addIsPlayingObserver", here, true); head(3); SequencerTest.run(60); ok("overdub while it runs and is recorded", over.value.equals(true)); head(-1); SequencerTest.run(60); ok("also where the loop begins again and the playhead is away", over.value.equals(true)); head(3); midi(0x90, 60, 90); SequencerTest.send(0x26, 1, 60, 90); head(4); SequencerTest.run(60); head(5); midi(0x80, 60, 0); SequencerTest.send(0x26, 0, 60, 0); SequencerTest.run(300); ok("and nothing is written from here", f.notes.isEmpty(), written());
        send(0x2d, ARP, 0, 0); ok("not without the arpeggiator", over.value.equals(false)); send(0x2d, ARP, 0, 2); ok("with it again", over.value.equals(true)); send(0x25, 0); ok("Record off", over.value.equals(false)); over.put(true); send(0x25, 1); send(0x25, 0); ok("switched on in Bitwig it stays on", over.value.equals(true)); over.put(false);
        for (int x : new int[] { 1, 8, 12 }) send(0x13, x, 1, 72, 100); send(0x2d, 2, 0, 1); head(6); send(0x25, 1); midi(0x90, 60, 90); SequencerTest.run(300); for (int x = 7; x < 11; x++) { head(x); SequencerTest.run(100); } ok("old notes go ahead of it, if they are to be erased", note(8, 72) == null && note(12, 72) != null && note(1, 72) != null, written());
        for (int x = 11; x < 24; x++) { head(x & 15); SequencerTest.run(100); } ok("in one loop", f.notes.isEmpty(), written()); f.log.clear(); send(0x13, 9, 1, 72, 100); head(8); SequencerTest.run(100); head(9); SequencerTest.run(100); ok("not in the next", note(9, 72) != null, written()); midi(0x80, 60, 0); send(0x2d, 2, 0, 0); wipe();
        send(0x2d, LATCH, 0, 1); ok("latch", f.find(latch, "mode").value.equals("chord") && f.find(latch, "isEnabled").value.equals(true)); midi(0x90, 62, 90); midi(0x80, 62, 0); f.log.clear(); SequencerTest.halt(); ok("Stop ends it", logged("noteLatch.releaseNotes") && logged("arpeggiator.releaseNotes"), f.log);
        f.log.clear(); SequencerTest.gone(); ok("Move gone or another track: the same", logged("noteLatch.releaseNotes"), f.log); send(0x2d, LATCH, 0, 2); ok("toggle", f.find(latch, "mode").value.equals("toggle"));
        /* Trigger mode has the arpeggiator to itself */
        send(0x3b, 0, 0, 1); send(0x2d, 17, 0, 4); SequencerTest.run(100); ok("Trigger mode takes it, without latch and overdub", over.value.equals(false) && f.find(arp, "mode").value.equals("all") && (double) f.find(arp, "gateLength").value == 1 && f.find(latch, "isEnabled").value.equals(false), f.find(arp, "mode").value); send(0x2d, 17, 0, 2); SequencerTest.run(50); ok("and gives it back", f.find(arp, "mode").value.equals("up") && (double) f.find(arp, "gateLength").value == .5 && f.find(latch, "isEnabled").value.equals(true) && f.find(arp, "isEnabled").value.equals(true)); send(0x3b, 0, 0, 0); send(0x2d, 17, 0, 0);

        /* latch without the arpeggiator: the clip gets the notes as long as they sound */
        send(0x2d, ARP, 0, 0); send(0x2d, LATCH, 0, 1); wipe(); send(0x25, 1); head(2); SequencerTest.run(20); midi(0x90, 60, 90); SequencerTest.send(0x26, 1, 60, 90); SequencerTest.run(100); midi(0x80, 60, 0); SequencerTest.send(0x26, 0, 60, 0); SequencerTest.run(240); ok("a latched note is not over yet", note(2, 60) != null && note(2, 60).dur == .25, written());
        head(6); SequencerTest.run(20); midi(0x90, 64, 90); SequencerTest.send(0x26, 1, 64, 90); SequencerTest.run(60); ok("the next one ends it", note(2, 60).dur == .75 && note(6, 64) != null, written()); SequencerTest.run(300); SequencerTest.halt(); SequencerTest.run(60); ok("or Stop", note(6, 64).dur > .5, written()); send(0x2d, LATCH, 0, 0);
        /* pressure, as hard as it was at most */
        wipe(); head(3); SequencerTest.run(20); midi(0x90, 60, 90); SequencerTest.send(0x26, 1, 60, 90); for (int v : new int[] { 10, 64, 30 }) midi(0xa0, 60, v); midi(0xa0, 61, 127); SequencerTest.run(60); ok("pressure waits for the end of the note", note(3, 60).pressure == 0); midi(0x80, 60, 0); SequencerTest.send(0x26, 0, 60, 0); SequencerTest.run(60); ok("then the highest is written", Math.abs(note(3, 60).pressure - 64 / 127.0) < .001, note(3, 60).pressure);
        send(0x2d, 36, 0, 1); ok("pad pressure can be switched off for the project", st(0x66, 36)[1] == 1); send(0x2d, 36, 0, 0);
        send(0x25, 0); SequencerTest.playing = false; fire(slots, "addIsPlayingObserver", here, false); SequencerTest.run(100); for (int i = 0; i < 7; i++) send(0x2d, ARP + i, 0, new int[] { 0, 4, 0, 50, 0, 0, 0 }[i]); SequencerTest.run(700); ok("back at the start nothing is kept", !((String) saved.value).matches("(.*;)?a-?\\d+=.*"), saved.value);
        wipe(); head(-1); f.notes.putAll(before); before.keySet().forEach(f::touch); f.find(clip, "getLoopLength").put(3.0); SequencerTest.run(600);
    }
    /** Knobs clicked in Bitwig with the mouse: a page of their own after the track's. */
    static void clicked() {
        FakeBitwig.Node[] c = new FakeBitwig.Node[8], q = new FakeBitwig.Node[8]; for (int k = 0; k < 8; k++) { c[k] = f.find(host, "createLastClickedParameter[BITLOCK_CLICKED_" + (k + 1) + ", Bitlock clicked knob " + (k + 1) + "]"); q[k] = f.find(c[k], "parameter"); }
        int page = st(0x56, 0)[0], mine = first(7); send(0x17, mine); ok("its page is empty at first", st(0x56, 0)[0] == mine && name(st(0x56, 0), 3 + st(0x56, 0)[1] * 2).startsWith("Clicked") && st(0x57, 0)[0] == 0, st(0x56, 0));
        for (int k = 0; k < 8; k++) { f.find(q[k], "name").put("Cutoff"); f.find(q[k], "value").put(.5); f.find(q[k], "exists").put(true); } SequencerTest.run(100);
        ok("all eight follow the mouse, so only the first is shown", st(0x57, 0)[0] == 3 && st(0x57, 1)[0] == 0 && st(0x57, 7)[0] == 0, st(0x57, 0), st(0x57, 1));
        send(0x16, mine, 1, 10, 0); ok("the others do nothing", (double) f.find(q[1], "value").value == .5); send(0x16, mine, 0, 96, 0); ok("turned, it is kept", Math.abs((double) f.find(q[0], "value").value - .75) < .001 && f.find(c[0], "isLocked").value.equals(true) && st(0x57, 0)[0] == 1, st(0x57, 0));
        for (int k = 1; k < 8; k++) f.find(q[k], "value").put(.75); SequencerTest.run(100); ok("the next place is free, but not for the same knob", st(0x57, 1)[0] == 0, st(0x57, 1));
        f.find(q[0], "value").put(.6); SequencerTest.run(60); f.find(q[1], "value").put(.6); SequencerTest.run(200); ok("nor when one tells its value later", st(0x57, 1)[0] == 0, st(0x57, 1));
        f.find(q[1], "value").put(.1); SequencerTest.run(250); ok("one of the same name with a value of its own is another", st(0x57, 1)[0] == 3, st(0x57, 1)); f.find(q[1], "value").put(.6); SequencerTest.run(100); ok("and stays that", st(0x57, 1)[0] == 3);
        f.find(q[1], "name").put("Decay"); SequencerTest.run(60); ok("another one clicked", st(0x57, 1)[0] == 3 && st(0x57, 2)[0] == 0 && new String(chars(st(0x57, 1))).endsWith("Decay"), st(0x57, 1));
        send(0x13, 5, 1, 60, 100); send(0x15, mine, 1, 80, 0, 60, 5); ok("a lock on it keeps it too", note(5, 60).mod.containsKey(q[1].proxy) && f.find(c[1], "isLocked").value.equals(true) && (st(0x59, 0)[10] >> 5 & 1) == 1 && flag(5) == 3, note(5, 60).mod, st(0x59, 0));
        send(0x2a, 0, mine, 0, 1, 1); ok("not for scenes", st(0x62, 0)[0] == 0, st(0x62, 0)); send(0x1a, mine, 1); ok("locks cleared", note(5, 60).mod.isEmpty());
        f.find(q[1], "name").put(""); f.find(q[1], "value").put(.35); SequencerTest.run(250); ok("a macro without a name gets one", st(0x57, 1)[0] == 1 && new String(chars(st(0x57, 1))).endsWith("Knob 2"), st(0x57, 1)); f.find(q[2], "name").put(""); f.find(q[2], "value").put(.2); SequencerTest.run(250); ok("and the next one is told apart", st(0x57, 2)[0] == 3 && new String(chars(st(0x57, 2))).endsWith("Knob 3"), st(0x57, 2)); f.find(q[2], "name").put("Cutoff"); f.find(q[1], "name").put("Decay"); SequencerTest.run(100);
        send(0x70, 1); ok("let go again", f.find(c[1], "isLocked").value.equals(false) && st(0x57, 1)[0] == 3, st(0x57, 1)); send(0x70, 0); send(0x70, 99); send(0x13, 5, 0, 0, 0);
        for (int k = 0; k < 8; k++) f.find(q[k], "exists").put(false); send(0x17, page);
    }

    /** The two special pages of the mixer. */
    static void sides() {
        FakeBitwig.Node one = f.find(tracks, "getItemAt[0]"), two = f.find(tracks, "getItemAt[1]"), bank = f.find(host, "createStemBank[8]"), drums = f.find(bank, "getItemAt[0]"), other = f.find(bank, "getItemAt[1]"), fader = f.find(host, "createTransport", "crossfade", "value");
        for (FakeBitwig.Node t : new FakeBitwig.Node[] { one, two }) f.find(t, "exists").put(true); f.find(one, "crossFadeMode").put("AB"); f.find(two, "crossFadeMode").put("B");
        send(0x34, 8, 0); ok("crossfade: the side of each track", st(0x65, 0)[0] == 8 && st(0x65, 0)[2] == 64 && name(st(0x65, 0), 4).equals("AB") && st(0x65, 1)[2] == 127 && name(st(0x65, 1), 4).equals("B") && st(0x65, 5)[1] == 0 && name(st(0x65, 127), 3).equals("Crossfade"), st(0x65, 0), st(0x65, 1), st(0x65, 127));
        send(0x35, 0, 8, 0, 0); ok("to A", f.find(one, "crossFadeMode").value.equals("A") && st(0x65, 0)[2] == 0 && name(st(0x65, 0), 4).equals("A"), st(0x65, 0)); send(0x35, 0, 8, 64, 0); ok("both", f.find(one, "crossFadeMode").value.equals("AB"));
        send(0x35, 71, 8, 0, 0); ok("the master has no side", !logged("createMasterTrack[0].crossFadeMode="), f.log); send(0x2d, 40, 127, 127); ok("the crossfader itself", (double) fader.value == 1 && st(0x66, 40)[0] == 127, st(0x66, 40)); fader.put(.5);
        f.find(drums, "name").put("Drums"); f.find(drums, "volume", "value").put(.5); f.find(drums, "volume", "value", "displayedValue").put("0.0 dB"); f.find(drums, "exists").put(true); f.find(drums, "mute").put(true); SequencerTest.run(50); ok("stems are quiet while another page is open", st(0x6d, 0) == null);
        send(0x34, 9, 0); ok("stems", st(0x65, 0)[0] == 9 && st(0x65, 0)[1] == 9 && st(0x65, 0)[2] == 64 && name(st(0x65, 0), 4).equals("0.0 dB") && st(0x6d, 0)[0] == 3 && name(st(0x6d, 0), 1).equals("Drums") && st(0x65, 1)[1] == 0 && name(st(0x65, 127), 3).equals("Stems"), st(0x65, 0), st(0x6d, 0), st(0x65, 127));
        send(0x35, 0, 9, 64, 0); ok("half way is exactly half", (double) f.find(drums, "volume", "value").value == .5, f.find(drums, "volume", "value").value); send(0x35, 0, 9, 127, 127); send(0x36, 2, 0); send(0x36, 3, 0); ok("their volume, solo and mute", (double) f.find(drums, "volume", "value").value == 1 && f.find(drums, "solo").value.equals(true) && f.find(drums, "mute").value.equals(false) && st(0x65, 0)[1] == 11 && st(0x6d, 0)[0] == 1, st(0x65, 0), st(0x6d, 0));
        f.log.clear(); send(0x35, 1, 9, 1, 1); send(0x36, 2, 1); send(0x35, 9, 9, 1, 1); send(0x36, 3, 9); ok("one that is not there does nothing", f.log.isEmpty(), f.log); send(0x36, 0, 1); ok("tracks keep their solo", f.find(two, "solo").value.equals(true)); send(0x36, 0, 1);
        send(0x34, 9, 1); ok("the group of tracks does not matter", st(0x65, 8)[0] == 9 && st(0x65, 8)[1] == 11 && st(0x65, 127)[2] == 1, st(0x65, 8)); send(0x34, 127); f.find(drums, "exists").put(false); f.find(two, "exists").put(false); SequencerTest.run(60);
    }

    /** Devices change places from Move, and what belongs to them goes along. */
    static void moving() {
        FakeBitwig.Node bank = f.find(track, "createDeviceBank[6]"), two = f.find(bank, "getItemAt[1]"), three = f.find(bank, "getItemAt[2]");
        f.find(two, "name").put("Filter"); f.find(three, "name").put("Delay"); for (FakeBitwig.Node d : new FakeBitwig.Node[] { two, three }) { page(d, "Knob"); f.find(d, "exists").put(true); } SequencerTest.run(200); ok("three devices", item(0)[2] == 5 && st(0x56, 0)[1] == 5, item(0), st(0x56, 0));
        send(0x2a, 1, first(0), 0, 127, 0); send(0x17, first(0)); SequencerTest.run(1200); FakeBitwig.Node scenes = f.find((FakeBitwig.Node) host.kids.get("getDocumentState"), "getStringSetting[Scenes, Bitlock, 16000, ]"); ok("a scene on the first", scenes.value.toString().contains("/-1/0/"), scenes.value);
        String one = (String) f.find(bank, "getItemAt[0]", "name").value; java.util.function.Consumer<String[]> named = l -> { for (int i = 0; i < l.length; i++) f.find(bank, "getItemAt[" + i + "]", "name").put(l[i]); };
        f.log.clear(); SequencerTest.send(0x30, 2, 0, 2); SequencerTest.run(100); ok("it goes behind the last", logged("getItemAt[2].afterDeviceInsertionPoint.moveDevices"), f.log);
        ok("the shown page stays until it is there", st(0x56, 0)[0] == first(0)); named.accept(new String[] { "Filter", "Delay", one }); SequencerTest.run(100); ok("then it goes along", st(0x56, 0)[0] == first(2), st(0x56, 0)); SequencerTest.run(1200); ok("and the scene", scenes.value.toString().contains("/-1/2/") && !scenes.value.toString().contains("/-1/0/"), scenes.value);
        f.log.clear(); SequencerTest.send(0x30, 2, 2, 0); SequencerTest.run(100); named.accept(new String[] { one, "Filter", "Delay" }); SequencerTest.run(1200); ok("the same one again, back in front", logged("getItemAt[0].beforeDeviceInsertionPoint.moveDevices") && scenes.value.toString().contains("/-1/0/") && st(0x56, 0)[0] == first(0), f.log, scenes.value);
        f.log.clear(); send(0x30, 2, 1, 1); send(0x30, 2, 1, 5); send(0x30, 2, 5, 1); send(0x30, 2, 1); send(0x30, 9, 1, 0); ok("nowhere to go", !logged("moveDevices") && !logged("copyDevices"), f.log);
        f.log.clear(); SequencerTest.send(0x30, 3, 0); SequencerTest.run(100); ok("a copy goes behind the one just moved", logged("getItemAt[0].afterDeviceInsertionPoint.copyDevices"), f.log); page(f.find(bank, "getItemAt[3]"), "Knob"); f.find(bank, "getItemAt[3]", "exists").put(true); named.accept(new String[] { one, one, "Filter", "Delay" }); SequencerTest.run(1200); ok("and it keeps its scene", scenes.value.toString().contains("/-1/0/"), scenes.value);
        SequencerTest.send(0x30, 2, 2, 0); SequencerTest.run(1800); SequencerTest.run(1200); ok("what Bitwig refuses moves nothing here", scenes.value.toString().contains("/-1/0/"), scenes.value);
        SequencerTest.send(0x30, 2, 0, 1); SequencerTest.run(300); ok("two of the same name change places: nothing to see", scenes.value.toString().contains("/-1/0/")); SequencerTest.run(1500); ok("but it is counted as done after a while", scenes.value.toString().contains("/-1/1/"), scenes.value);
        SequencerTest.send(0x30, 2, 1, 0); SequencerTest.run(1800); ok("and back", scenes.value.toString().contains("/-1/0/"), scenes.value);
        send(0x2b, 1, first(0), 0); for (FakeBitwig.Node d : new FakeBitwig.Node[] { two, three, f.find(bank, "getItemAt[3]") }) f.find(d, "exists").put(false); SequencerTest.run(1200);
    }

    /** An audio track: its clips are recorded from the steps. */
    static void loops() {
        FakeBitwig.Node slots = f.find(track, "clipLauncherSlotBank"), transport = f.find(host, "createTransport"), action = f.find(transport, "clipLauncherPostRecordingAction"), time = f.find(transport, "getClipLauncherPostRecordingTimeOffset"), roll = f.find(transport, "preRoll");
        f.log.clear(); send(0x72, 0, 5); ok("not on a note track", f.log.isEmpty(), f.log); boolean[] had = new boolean[3]; for (int i = 0; i < 3; i++) { had[i] = (st(0x5e, 0)[2 + i] & 8) != 0; fire(slots, "addHasContentObserver", i, false); }
        set(track, SettableBooleanValue.class, "canHoldNoteData", false); set(track, SettableBooleanValue.class, "canHoldAudioData", true); SequencerTest.run(60); ok("an audio track is told", st(0x53, 0)[2] == 2, st(0x53, 0));
        FakeBitwig.Node timing = f.find(transport, "defaultLaunchQuantization"), marker = f.find(transport, "playStartPosition"); Object before = timing.value; timing.put("1"); marker.put(8.0);
        f.log.clear(); SequencerTest.send(0x72, 0, 1); SequencerTest.run(300); ok("a step arms the track, records and starts", logged("track.arm=true") && logged("getItemAt[1].record") && logged("createTransport.play"), f.log);
        fire(slots, "addIsRecordingQueuedObserver", 1, true); SequencerTest.run(50); ok("it waits for the bar", (st(0x5e, 0)[3] & 96) == 64, st(0x5e, 0)); SequencerTest.playing = true; f.log.clear(); send(0x72, 0, 1); ok("pressed again it does not", logged("track.stop"), f.log);
        fire(slots, "addIsRecordingQueuedObserver", 1, false); fire(slots, "addIsRecordingObserver", 1, true); fire(slots, "addHasContentObserver", 1, true); ok("together with the transport: nothing waits for a bar", timing.value.equals("none")); SequencerTest.run(50); ok("recording", (st(0x5e, 0)[3] & 96) == 32, st(0x5e, 0)); ok("then the launch timing is as before", timing.value.equals("1")); f.log.clear(); send(0x72, 0, 1); ok("the step ends it, and it plays", logged("getItemAt[1].launch"), f.log);
        fire(slots, "addIsRecordingObserver", 1, false); fire(slots, "addIsPlayingObserver", 1, true); f.log.clear(); send(0x72, 0, 1); ok("playing: the step stops it", logged("track.stop"), f.log); fire(slots, "addIsPlayingObserver", 1, false); f.log.clear(); send(0x72, 0, 1); ok("then it plays again", logged("getItemAt[1].launch") && !logged("record"), f.log); send(0x72, 1, 1); ok("deleted", logged("getItemAt[1].deleteObject"), f.log); send(0x72, 1, 7); ok("an empty one is not", !logged("getItemAt[7].deleteObject"));
        SequencerTest.playing = false; marker.put(9.5); f.log.clear(); SequencerTest.send(0x72, 0, 2); SequencerTest.run(300); ok("from the middle of a bar it waits for the next", timing.value.equals("1") && logged("getItemAt[2].record"), timing.value); { int play = -1, rec = -1; for (int i = 0; i < f.log.size(); i++) { if (f.log.get(i).contains("createTransport.play")) play = i; if (f.log.get(i).contains("getItemAt[2].record")) rec = i; } ok("and is asked for after the start", play >= 0 && play < rec, f.log); }
        marker.put(4.0); SequencerTest.send(0x72, 0, 2); SequencerTest.run(300); ok("off", timing.value.equals("none")); SequencerTest.run(2000); ok("if nothing came of it, it is as before too", timing.value.equals("1")); timing.put(before); SequencerTest.playing = true;
        /* Bitwig arms no track without an input */
        FakeBitwig.Node arm = f.find(track, "arm"); arm.put(false); int no = st(0x5d, 0)[0]; Object[] refuse = { null }; arm.observers.add((BooleanValueChangedCallback) v -> { if (v && refuse[0] != null) f.later.add(() -> arm.put(false)); }); refuse[0] = 1; f.log.clear(); send(0x72, 0, 2); SequencerTest.run(300); ok("no input: nothing is recorded, and Move is told", !logged("record") && st(0x5d, 0)[0] == no + 1, f.log, st(0x5d, 0)); refuse[0] = null; arm.put(false);
        SequencerTest.playing = false; action.put("off"); time.put(4.0); SequencerTest.run(50); ok("as long as wanted", st(0x66, 37)[1] == 0); send(0x2d, 37, 0, 3); ok("four bars, then it plays on", (double) time.value == 16 && action.value.equals("play_recorded") && st(0x66, 37)[1] == 3, st(0x66, 37)); send(0x2d, 38, 0, 1); ok("or the next one is recorded", action.value.equals("record_next_free_slot") && st(0x66, 38)[1] == 1);
        send(0x2d, 37, 0, 0); ok("by hand again", action.value.equals("off") && st(0x66, 37)[1] == 0 && st(0x66, 38)[1] == 1, st(0x66, 38)); send(0x2d, 38, 0, 0); ok("what comes after waits", action.value.equals("off") && st(0x66, 38)[1] == 0); send(0x2d, 37, 0, 1); ok("for a length", action.value.equals("play_recorded") && (double) time.value == 4); time.put(20.0); SequencerTest.run(50); ok("a length from Bitwig is the nearest", st(0x66, 37)[1] == 3, st(0x66, 37)); send(0x2d, 39, 0, 2); ok("count-in", roll.value.equals("two_bars") && st(0x66, 39)[1] == 2); send(0x2d, 39, 0, 0); send(0x2d, 37, 0, 0);
        set(track, SettableBooleanValue.class, "canHoldNoteData", true); set(track, SettableBooleanValue.class, "canHoldAudioData", false); for (int i = 0; i < 3; i++) fire(slots, "addHasContentObserver", i, had[i]); SequencerTest.run(300);
    }
    static final TreeSet<Integer> given = new TreeSet<>();
    /** What went into the note input since the last time: "+60 " and "-60 ". */
    static String drain() { String r = raw(); for (String e : r.split(" ")) if (!e.isEmpty()) { int n = Integer.parseInt(e.substring(1)); if (e.charAt(0) == '+') given.add(n); else given.remove(n); } f.log.clear(); return r; }
    /** What went into the note input: "+60 " and "-60 ". */
    static String raw() { StringBuilder b = new StringBuilder(); for (String l : f.log) if (l.contains(".sendRawMidiEvent[")) { String[] d = l.substring(l.indexOf(".sendRawMidiEvent[") + 18, l.length() - 1).split(", "); b.append(d[0].equals("144") ? "+" : "-").append(d[1]).append(" "); } return b.toString(); }
    /** The transport runs from a step on and tells its place unevenly, every 20 to 50 ms and up to 20 ms late: what the note input holds at the start of each step. */
    static Map<Integer, String> play(FakeBitwig.Node pos, int from, int steps, boolean head) {
        Map<Integer, String> at = new TreeMap<>(); Random any = new Random(5); int tell = 0;
        for (int ms = -40; ms < steps * 120; ms += 10) {
            if (ms >= tell || ms == -40) { pos.put((from + (ms - any.nextInt(3) * 10) / 120.0) * .25); tell = ms + 20 + any.nextInt(4) * 10; }
            /* the playhead is told unevenly too: one step in five late, one not at all */
            int k = ms / 120; if (head && ms >= 0 && k % 5 != 3 && ms % 120 == (k % 5 == 1 ? 90 : 20)) head((from + k) % 16);
            SequencerTest.run(10); drain();
            if (ms >= 0 && ms % 120 == 0) at.put(from + ms / 120, given.toString().replaceAll("[\\[\\],]", ""));
        }
        return at;
    }

    /** A new page for what Bitwig gives none: made from Move, filled by clicks in Bitwig. */
    static void learn() {
        List<FakeBitwig.Node> all = new ArrayList<>(); for (int p = 0; p < 4; p++) { String mine = "_" + p + ","; for (var e : dev.kids.entrySet()) if (e.getKey().startsWith("createCursorRemoteControlsPage") && e.getKey().contains(mine)) all.add((FakeBitwig.Node) e.getValue()); }
        FakeBitwig.Node page = all.get(1); String[] with = { "Filter", "Page 1" }; int from = first(0); send(0x17, first(6)); f.log.clear();
        send(0x7a, 1, 0); ok("Bitwig is asked for a new page", logged("createPresetPage") && !logged("isBeingMapped"), f.log);
        f.find(all.get(0), "pageNames").put(with); SequencerTest.run(150); ok("Move goes there, and the first place waits for a click", st(0x56, 0)[0] == from + 1 && pageName().equals("Page 1") && st(0x56, 1)[0] == 0 && logged("getParameter[0].isBeingMapped=true"), st(0x56, 0), st(0x56, 1));
        f.log.clear(); SequencerTest.run(1700); ok("it asks again after Escape in Bitwig", logged("getParameter[0].isBeingMapped=true") && !logged("=false"), f.log);
        f.log.clear(); f.find(page, "getParameter[0]", "name").put("Macro 1"); f.find(page, "getParameter[0]", "exists").put(true); SequencerTest.run(150); ok("a click there, and the next place waits", st(0x56, 1)[0] == 1 && st(0x57, 0)[0] == 1 && logged("getParameter[1].isBeingMapped=true"), st(0x56, 1), f.log);
        f.log.clear(); send(0x7a, 0); ok("enough: the page stays as it is", st(0x56, 1)[0] == 127 && logged("getParameter[1].isBeingMapped=false") && !logged("deleteObject") && pageName().equals("Page 1"), f.log);
        f.find(page, "getParameter[0]", "exists").put(false); f.find(all.get(0), "pageNames").put(new String[] { "Filter" }); SequencerTest.run(150); f.log.clear();
        send(0x7a, 1, 0); f.find(all.get(0), "pageNames").put(new String[] { "Page 1", "Filter" }); SequencerTest.run(150); ok("where another page stood, its old knobs do not count", st(0x56, 1)[0] == 127 && !logged("isBeingMapped"), f.log);
        boolean was = f.find(rc, "getParameter[0]", "exists").value.equals(true); f.find(rc, "getParameter[0]", "exists").put(false); SequencerTest.run(150); ok("the new page may come first", st(0x56, 0)[0] == from && pageName().equals("Page 1") && st(0x56, 1)[0] == 0, st(0x56, 0));
        f.log.clear(); send(0x7a, 0); ok("a page without a knob stays, for Bitwig cannot delete it", st(0x56, 1)[0] == 127 && logged("isBeingMapped=false") && !logged("deleteObject"), f.log);
        Object[] rest = new Object[8]; for (int k = 1; k < 8; k++) { FakeBitwig.Node e = f.find(rc, "getParameter[" + k + "]", "exists"); rest[k] = Boolean.TRUE.equals(e.value); e.put(false); }
        f.log.clear(); send(0x7a, 1, 0); SequencerTest.run(100); ok("started on it again, the tool goes on there", st(0x56, 0)[0] == from && st(0x56, 1)[0] == 0 && logged("getParameter[0].isBeingMapped=true") && !logged("createPresetPage"), f.log); send(0x7a, 0); for (int k = 1; k < 8; k++) f.find(rc, "getParameter[" + k + "]", "exists").put(rest[k]); f.find(rc, "getParameter[0]", "exists").put(was);
        f.find(all.get(0), "pageNames").put(new String[] { "Filter" }); SequencerTest.run(150); send(0x7a, 1, 0); f.find(all.get(0), "pageNames").put(with); SequencerTest.run(150); f.log.clear(); send(0x17, first(6)); ok("another page on Move ends it", st(0x56, 1)[0] == 127 && logged("isBeingMapped=false"), f.log);
        f.find(all.get(0), "pageNames").put(new String[] { "Filter" }); SequencerTest.run(150); f.log.clear(); send(0x7a, 1, 0); SequencerTest.run(3200); ok("Bitwig makes none", st(0x56, 1)[0] == 127 && !logged("deleteObject"), f.log);
        String[] full = new String[SEEN]; Arrays.fill(full, "P"); f.find(all.get(0), "pageNames").put(full); SequencerTest.run(150); f.log.clear(); send(0x7a, 1, 0); ok("no page that Move could not show", !logged("createPresetPage"), f.log); send(0x7a, 1, 6); send(0x7a, 1); ok("nor one for the mix", !logged("createPresetPage"), f.log);
        f.find(all.get(0), "pageNames").put(new String[] { "Filter" }); SequencerTest.run(150); send(0x17, from);
    }

    /** An Organ: Bitwig's page "Envelope" repeats the drawbars, so ours stands there. */
    /** Polymer names a page after each of its parts, and that is how its first page knows them. */
    static void polymer() {
        FakeBitwig.Node q = f.find(rc, "getParameter[0]"); Object[] was = { f.find(q, "name").value, f.find(q, "discreteValueCount").value, f.find(q, "discreteValueNames").value }; int page = st(0x56, 0)[0]; send(0x17, first(0));
        String[][] sets = { { "Main", "Swarm", "Vowels", "ADSR" }, { "Perform", "SVF", "Phase-1" }, { "Main", "Envelope", "Fizz" }, { "Main", "Sine", "ADSR" } }, want = { { "Swarm", "Vowels" }, { "Phase-1", "SVF" }, { "", "Fizz" }, { "" } }; boolean right = true; StringBuilder got = new StringBuilder();
        for (int i = 0; i < sets.length; i++) { f.find(rc, "pageNames").put(sets[i]); SequencerTest.run(150); String is = name(st(0x67, 0), 1); got.append(is).append('|'); right &= st(0x67, 0)[0] == 0 && is.equals(String.join("\n", want[i])); }
        ok("the oscillator and the filter of a Polymer, also after another was chosen", right, got);
        f.find(rc, "pageNames").put(new String[] { "Main", "Swarm", "Vowels" }); SequencerTest.run(150); send(0x17, first(6)); ok("nothing on the track's page", st(0x67, 0).length == 1, st(0x67, 0)); send(0x17, first(0));
        f.find(q, "discreteValueCount").put(5); f.find(q, "discreteValueNames").put(new String[] { "i", "\u0268", "\u00f8", "\u0254", "\u0152" }); SequencerTest.run(100); ok("vowels are spelled so that Move can show them", name(st(0x58, 0), 0).equals("i\ni-\noe\naw\nOE"), name(st(0x58, 0), 0));
        f.find(q, "discreteValueNames").put(was[2] == null ? new String[0] : was[2]); f.find(q, "discreteValueCount").put(was[1] == null ? 0 : was[1]); f.find(rc, "pageNames").put(new String[] { "Filter" }); SequencerTest.run(200); send(0x17, page);
    }

    static void organ() {
        FakeBitwig.Node organ = (FakeBitwig.Node) dev.kids.entrySet().stream().filter(e -> e.getKey().startsWith("createSpecificBitwigDevice") && e.getKey().contains("f2dcfe9a")).findFirst().get().getValue(), attack = f.find(organ, "createParameter[ATTACK]"), release = f.find(organ, "createParameter[RELEASE]");
        List<FakeBitwig.Node> all = new ArrayList<>(); for (int p = 0; p < 5; p++) { String mine = "_" + p + ","; for (var e : dev.kids.entrySet()) if (e.getKey().startsWith("createCursorRemoteControlsPage") && e.getKey().contains(mine)) all.add((FakeBitwig.Node) e.getValue()); }
        Object[] was = { f.find(rc, "getParameter[0]", "name").value, f.find(rc, "getParameter[1]", "name").value }; String[][] knobs = { { "1 (Sub)", "2 (5th)" }, { "9 (22nd)", "" }, { "9 (22nd)", "Output" }, { "1 (Sub)", "2 (5th)" }, { "Rate", "Waveshape" } };
        for (int p = 0; p < 5; p++) for (int k = 0; k < 2; k++) { f.find(all.get(p), "getParameter[" + k + "]", "name").put(knobs[p][k]); f.find(all.get(p), "getParameter[" + k + "]", "exists").put(!knobs[p][k].isEmpty()); }
        f.find(all.get(0), "pageNames").put(new String[] { "Bars", "...", "Common", "Envelope", "Vibrato" }); SequencerTest.run(200); int from = first(0); send(0x17, from + 3);
        ok("on another device such a page stays", pageName().equals("Envelope") && new String(chars(st(0x57, 0))).endsWith("1 (Sub)"));
        for (FakeBitwig.Node x : new FakeBitwig.Node[] { attack, release }) { f.find(x, "exists").put(true); f.find(x, "value").put(.5); } SequencerTest.run(200); send(0x17, from + 3); int[] p = st(0x56, 0);
        ok("an Organ shows its envelope there", p[0] == from + 3 && p[3] == 5 && pageName().equals("Envelope") && new String(chars(st(0x57, 0))).endsWith("Attack") && new String(chars(st(0x57, 1))).endsWith("Release") && st(0x57, 2)[0] == 0 && st(0x57, 7)[0] == 0, p, st(0x57, 0));
        send(0x16, from + 3, 0, 32, 0); ok("its knobs turn", Math.abs((double) f.find(attack, "value").value - .25) < .001); send(0x13, 1, 1, 60, 100); send(0x15, from + 3, 1, 80, 0, 60, 1); ok("and can be locked", note(1, 60).mod.containsKey(release.proxy) && note(1, 60).mod.size() == 1 && flag(1) == 3 && (st(0x59, 0)[10] >> 1 & 1) == 1);
        send(0x17, from + 4); ok("the page after it is still the next one", pageName().equals("Vibrato") && flag(1) == 3); send(0x17, from); ok("the drawbars stay on their page", new String(chars(st(0x57, 0))).endsWith("1 (Sub)"));
        f.find(all.get(3), "getParameter[1]", "name").put("Glide"); SequencerTest.run(200); send(0x17, from + 3); ok("a page someone changed stays", pageName().equals("Envelope") && new String(chars(st(0x57, 1))).endsWith("Glide") && st(0x56, 0)[3] == 5);
        send(0x13, 1, 0, 0, 0); for (FakeBitwig.Node x : new FakeBitwig.Node[] { attack, release }) f.find(x, "exists").put(false); for (int i = 1; i < 5; i++) for (int k = 0; k < 2; k++) f.find(all.get(i), "getParameter[" + k + "]", "exists").put(false);
        for (int k = 0; k < 2; k++) f.find(rc, "getParameter[" + k + "]", "name").put(was[k]); f.find(all.get(0), "pageNames").put(new String[] { "Filter" }); SequencerTest.run(300);
    }

    /** A Sampler: one more page, with knobs that are on none of its own. */
    static void slices() {
        FakeBitwig.Node sampler = (FakeBitwig.Node) dev.kids.entrySet().stream().filter(e -> e.getKey().startsWith("createSpecificBitwigDevice") && e.getKey().contains("468bc14b")).findFirst().get().getValue(), sel = f.find(sampler, "createParameter[SELECT]"); Object q = sel.proxy;
        TreeMap<Integer, FakeBitwig.Note> before = new TreeMap<>(f.notes); int page = first(0) + 1, pages = Arrays.stream(st(0x56, 0)).skip(2).limit(st(0x56, 0)[1] * 2L).filter(x -> true).sum();
        ok("other devices have no slice page, and its knobs report nothing", !pageName().equals("Slice") && f.find(sel, "value").wanted < 1 && st(0x6a, 0).length == 0);
        for (String id : new String[] { "SELECT", "TRANSPOSE", "SAMPLE_START", "SPEED", "AMP_ATTACK_TIME", "AMP_RELEASE_TIME", "GAIN" }) f.find(sampler, "createParameter[" + id + "]", "exists").put(true);
        SequencerTest.run(300); send(0x17, page); ok("a Sampler has one more page, after its own", Arrays.stream(st(0x56, 0)).skip(2).limit(st(0x56, 0)[1] * 2L).sum() == pages + 1 && pageName().equals("Slice") && st(0x56, 0)[0] == page, st(0x56, 0));
        ok("with names of our own", new String(chars(st(0x57, 0))).endsWith("Slice") && new String(chars(st(0x57, 1))).endsWith("Pitch") && new String(chars(st(0x57, 5))).endsWith("Release") && new String(chars(st(0x57, 7))).endsWith("OFFCount"), st(0x57, 7));
        int[] c = w(16 / 64.0); f.log.clear(); send(0x16, page, 7, c[0], c[1]); ok("the count", new String(chars(st(0x57, 7))).endsWith("16Count") && st(0x57, 7)[2] == c[0] && !logged("Settings"), st(0x57, 7));
        SequencerTest.run(700); ok("is kept in the project once the knob rests", logged("n" + SequencerTest.place() + "=16"), f.log);
        f.notes.clear(); for (int x = 0; x < 64; x++) for (int y = 0; y < 128; y++) if (before.containsKey(FakeBitwig.id(0, x, y))) f.touch(FakeBitwig.id(0, x, y));
        f.find(clip, "getLoopLength").put(16.0); int[] a = amount(SequencerTest.lock(9, 16, 0)); send(0x15, page, 0, a[0], a[1], 60, 2, 17);
        ok("a slice on two steps", SequencerTest.slice(note(2, 60).mod.get(q), 16) == 9 && st(0x6a, 0)[4] == a[0] && st(0x6a, 0)[5] == a[1] && st(0x6a, 1)[2] == a[0] && st(0x6a, 0)[0] == 64 && st(0x6a, 0)[1] == 0 && flag(2) == 3, st(0x6a, 0));
        send(0x15, page, 7, 90, 0, 60, 2); send(0x2a, 0, page, 7, 90, 0); ok("the count can neither be locked nor go into a scene", note(2, 60).mod.size() == 1 && st(0x62, 0)[0] == 0);
        f.find(sel, "value").put(.5); send(0x2c, 48, 0, 0, 40, 3, 9, 127, 127, 127, 127, 127, 127, 127, 127, 127, 1); int[] seen = new int[17]; boolean all = true;
        for (int x = 0; x < 64; x++) { FakeBitwig.Note n = note(x, x == 2 || x == 17 ? 60 : 48); Double m = n == null ? null : n.mod.get(q); if (m == null) { all = false; continue; } seen[SequencerTest.slice(.5 + m, 16)]++; }
        ok("the generator draws from all slices", all && Arrays.stream(seen).filter(n -> n > 0).count() >= 14 && Arrays.stream(seen).max().getAsInt() <= 12, seen);
        send(0x16, page, 7, 0, 0); f.find(sel, "value").put(.5); send(0x2c, 48, 0, 0, 10, 3, 9, 127, 127, 127, 127, 127, 127, 127, 127, 127, 1); all = true; for (int x = 0; x < 64; x++) all &= Math.abs(note(x, x == 2 || x == 17 ? 60 : 48).mod.get(q)) <= .1001; ok("and around the knob while there is no count", all);
        FakeBitwig.Node kept = f.find((FakeBitwig.Node) host.kids.get("getDocumentState"), "getStringSetting[Settings, Bitlock, 4000, ]"); kept.put("2=0;n" + SequencerTest.place() + "=41;nonsense=x"); SequencerTest.run(100); ok("a project brings its count", new String(chars(st(0x57, 7))).endsWith("41Count"), st(0x57, 7)); kept.put(""); SequencerTest.run(100); ok("another one has none", new String(chars(st(0x57, 7))).endsWith("OFFCount"));
        send(0x17, page - 1); ok("the other pages do not get the slices", st(0x6a, 0).length == 0 && flag(2) == 3); SequencerTest.run(3000);
        f.find(sel, "value").put(0.0); for (String id : new String[] { "SELECT", "TRANSPOSE", "SAMPLE_START", "SPEED", "AMP_ATTACK_TIME", "AMP_RELEASE_TIME", "GAIN" }) f.find(sampler, "createParameter[" + id + "]", "exists").put(false);
        SequencerTest.run(300); ok("without the Sampler the page is gone", Arrays.stream(st(0x56, 0)).skip(2).limit(st(0x56, 0)[1] * 2L).sum() == pages);
        List<Integer> mine = new ArrayList<>(f.notes.keySet()); f.notes.clear(); f.notes.putAll(before); mine.addAll(before.keySet()); mine.forEach(f::touch); f.find(clip, "getLoopLength").put(3.0); SequencerTest.run(500);
    }
    static int[] amount(double a) { int i = 8192 + (int) Math.round(a * 8191); return new int[] { i >> 7, i & 127 }; }

    static void head(int x) { f.find(clip, "playingStep").put(x); }
    static int[] w(double v) { int i = (int) Math.round(v * 16383); return new int[] { i >> 7, i & 127 }; }

    /** 125 bpm: a step lasts 120 ms. */
    static void performance() {
        f.find(track, "createDeviceBank[1]", "getItemAt[0]", "exists").put(false); f.find(clip, "clipLauncherSlot", "sceneIndex").put(0); f.find(clip, "getLoopLength").put(4.0);
        f.notes.clear(); for (int x = 0; x < 64; x++) for (int y : new int[] { 36, 38, 42, 48, 50, 60, 62, 64 }) f.touch(FakeBitwig.id(0, x, y));
        SequencerTest.run(900); int page = first(0); send(0x17, page);
        ok("clean start", st(0x53, 0)[0] == 1 && flag(0) == 0 && st(0x5f, 0)[0] == 0 && st(0x57, 0)[0] == 1, st(0x53, 0), st(0x57, 0));
        FakeBitwig.Node knob = f.find(rc, "getParameter[0]", "value"); Object p0 = f.find(rc, "getParameter[0]").proxy;
        SequencerTest.playing = true; send(0x25, 1); ok("recording on", st(0x61, 0)[0] == 1);
        head(4); SequencerTest.run(20); SequencerTest.send(0x26, 1, 60, 90); SequencerTest.run(20); ok("early note goes on this step", note(4, 60) != null && note(4, 60).offset == 0);
        SequencerTest.run(290); SequencerTest.send(0x26, 0, 60, 0); SequencerTest.run(50); ok("held for three steps", note(4, 60).dur == .75, note(4, 60).dur);
        head(6); SequencerTest.run(90); SequencerTest.send(0x26, 1, 62, 80); SequencerTest.run(20); ok("late note waits", note(7, 62) == null); head(7); SequencerTest.run(50); ok("then goes on the next step", note(7, 62) != null);
        head(15); SequencerTest.run(100); SequencerTest.send(0x26, 1, 64, 80); head(0); SequencerTest.run(50); ok("round the end of the clip", note(0, 64) != null && note(15, 64) == null);
        knob.put(.5); send(0x27, page, 0, 96, 0); head(3); SequencerTest.run(50); ok("turning locks the coming step", Math.abs(note(4, 60).mod.get(p0) - .25) < .001 && note(7, 62).mod.isEmpty(), note(4, 60).mod);
        head(4); head(5); SequencerTest.run(30); ok("no trigs made for it", note(5, 60) == null && note(6, 60) == null); send(0x28, page, 0); head(6); SequencerTest.run(30); ok("letting go ends it", note(7, 62).mod.isEmpty());
        send(0x25, 0); head(8); SequencerTest.run(20); SequencerTest.send(0x26, 1, 60, 90); SequencerTest.run(50); ok("nothing recorded when off", note(8, 60) == null); SequencerTest.playing = false;

        double was = note(4, 60).mod.get(p0);
        send(0x16, page, 0, 64, 0); SequencerTest.run(500); ok("locks move along as a rule", note(4, 60).mod.get(p0) == was);
        send(0x2d, 0, 0, 1); ok("absolute on", st(0x61, 0)[1] == 1, st(0x61, 0)); knob.put(.5);
        send(0x16, page, 0, 25, 77); SequencerTest.run(500); ok("absolute: the lock still sounds at 75 %", Math.abs((double) knob.value + note(4, 60).mod.get(p0) - .75) < .001 && (double) knob.value < .21, knob.value, note(4, 60).mod);
        send(0x2d, 0, 0, 0); knob.put(.4);

        send(0x2a, 1, page, 0, w(1)[0], w(1)[1]); ok("scene B set and heard", (double) knob.value == 1 && st(0x62, 0)[0] == 1 && st(0x62, 0)[5] == 1 && st(0x62, 0)[1] == 127, st(0x62, 0));
        send(0x29, 0, 0); ok("fade back to the normal value", Math.abs((double) knob.value - .4) < .001);
        send(0x2a, 0, page, 0, w(.2)[0], w(.2)[1]); send(0x29, w(.5)[0], w(.5)[1]); ok("half way between A and B", Math.abs((double) knob.value - .6) < .001, knob.value);
        SequencerTest.run(1200); String saved = f.log.stream().filter(s -> s.contains("getStringSetting") && s.contains("=")).reduce((x, y) -> y).orElse(""); ok("kept in the project", saved.contains("/0=6553,3277,16383"), saved);
        send(0x2b, 0, page, 0); send(0x2b, 1, page, 0); ok("taken out of both", Math.abs((double) knob.value - .4) < .001 && st(0x62, 0)[0] == 0, knob.value, st(0x62, 0));

        /* a shape: many locks at once, each for its own steps */
        int before = f.notes.size(); double[] want = { -.3, .001, .3 }; int[] at = { 0, 4, 7 }; f.log.clear();
        for (int i = 0; i < 3; i++) { int[] v = amount(want[i]); SequencerTest.send(0x15, page, 0, v[0], v[1], 48, at[i]); } SequencerTest.run(300);
        FakeBitwig.Note[] got = { note(0, 64), note(4, 60), note(7, 62) }; boolean fits = true; for (int i = 0; i < 3; i++) fits &= Math.abs(got[i].mod.getOrDefault(p0, 9.0) - want[i]) < .0002;
        ok("a shape: every note gets its lock, also the one next to nothing, and no note is made", fits && f.notes.size() == before && flag(4) == 3 && (st(0x59, 0)[0] & 0b10010001) == 17 && (st(0x59, 0)[1] & 1) == 1, st(0x59, 0));
        send(0x1a, page, 0); ok("and all of it goes again", got[0].mod.isEmpty() && got[1].mod.isEmpty() && got[2].mod.isEmpty());

        f.log.clear(); int[] g = { 0x2c, 48, 0, 0, 40, 1, 2, 17, 34, 0, 0, 0, 0, 0, 0, 0, 0 };   /* steps 1, 5, 9, 13 */
        send(g); ok("generator", flag(0) == 3 && flag(4) == 3 && flag(8) == 3 && flag(12) == 3 && flag(7) == 0 && flag(1) == 0, f.notes.keySet());
        ok("keeps trigs that stay", note(4, 60) != null && note(4, 48) == null && note(8, 48) != null); ok("random locks differ", !note(4, 60).mod.get(p0).equals(note(8, 48).mod.get(p0)));
        ok("still nothing lost", f.log.stream().noneMatch(s -> s.startsWith("LOST")), f.log);
    }

    static Object val(FakeBitwig.Node n, String... path) { return f.find(n, path).value; }
    static int text(int[] d) { return d[0] << 7 | d[1]; }

    static String words(int[] d) { StringBuilder b = new StringBuilder(); for (int i = 2; i < d.length; i++) b.append((char) d[i]); return b.toString(); }

    /** Raw, Bitwig's scale is a mask of notes and its key a pitch class; set, both are a place in a list, from 0 to 1. */
    static void scales(FakeBitwig.Node key, FakeBitwig.Node scale) {
        FakeBitwig.Node kept = f.find((FakeBitwig.Node) host.kids.get("getDocumentState"), "getStringSetting[Settings, Bitlock, 4000, ]"); String before = (String) kept.value;
        f.find(scale, "discreteValueCount").put(14); f.find(scale, "discreteValueNames").put(new String[] { "Major", "Minor", "Double Harmonic Major" }); f.find(scale, "displayedValue").put("Largo \u00e4"); scale.raw(2741); SequencerTest.run(50);
        ok("Bitwig's key and scale", st(0x66, 13)[1] == 0 && text(st(0x66, 14)) == 0 && words(st(0x66, 14)).equals("Major") && text(st(0x66, 25)) == 2741 && text(st(0x66, 26)) == 14, st(0x66, 13), st(0x66, 14), st(0x66, 25), st(0x66, 26));
        key.raw(9); scale.put(1 / 13.0); scale.raw(1453); SequencerTest.run(50); ok("changed in Bitwig", st(0x66, 13)[1] == 9 && text(st(0x66, 14)) == 1 && words(st(0x66, 14)).equals("Minor") && text(st(0x66, 25)) == 1453, st(0x66, 13), st(0x66, 14));
        send(0x2d, 13, 0, 6); send(0x2d, 14, 0, 2); ok("changed on Move", Math.abs((double) key.value * 11 - 6) < 1e-9 && Math.abs((double) scale.value * 13 - 2) < 1e-9 && words(st(0x66, 14)).equals("Double Harmonic Major"), key.value, scale.value, st(0x66, 14));
        send(0x2d, 14, 0, 13); ok("a scale without a name in the list", (double) scale.value == 1.0 && words(st(0x66, 14)).equals("Largo a"), words(st(0x66, 14)));
        f.log.clear(); send(0x2d, 14, 0, 14); send(0x2d, 13, 0, 12); send(0x2d, 25, 0, 1); send(0x2d, 26, 0, 1); ok("nothing that is not in the lists", f.log.isEmpty(), f.log);
        send(0x2d, 9, 0, 100); ok("Bitlock keeps neither of them itself", logged("9=100") && !logged("13=") && !logged("14="), f.log);
        f.log.clear(); kept.put("9=50;13=9;14=2;15=1"); SequencerTest.run(50); ok("a project made with 0.10.0: its key stays out of Bitwig's, the rest counts", f.log.isEmpty() && st(0x66, 9)[1] == 50 && st(0x66, 15)[1] == 1 && text(st(0x66, 14)) == 13, f.log);
        f.log.clear(); send(0x2d, 9, 0, 60); ok("and is not written again", logged("9=60") && !logged("13=") && !logged("14="), f.log);
        kept.put(before == null ? "" : before); key.raw(0); scale.put(0.0); scale.raw(2741); send(0x2d, 9, 0, 0); SequencerTest.run(50);
    }

    static void mutes() {
        send(0x15, 0, 0, 80, 0, 48, 2); FakeBitwig.Note n = note(2, 64); var mod = new HashMap<>(n.mod); f.log.clear();
        SequencerTest.send(0x3e, 1, 2); SequencerTest.run(40); ok("Move hears of a mute at once, for the next tap", flag(2) == 7, flag(2)); SequencerTest.send(0x3e, 0, 2); SequencerTest.run(40); ok("and when it plays again", flag(2) == 3, flag(2));
        send(0x3e, 1, 2); ok("a muted step", n.muted && flag(2) == 7 && f.notes.containsValue(n), flag(2)); ok("keeps its note, its locks and its settings", note(2, 64) == n && n.mod.equals(mod) && n.chance == .5 && n.count == 3);
        send(0x1b, 2); send(0x1c, 11); ok("a copy of it is muted too", note(11, 64).muted && flag(11) == 7 && !note(9, 48).muted && flag(9) == 1, flag(11));
        send(0x19, 1, 67, 90, 2); ok("a note more is muted like the others", note(2, 67).muted && flag(2) == 7); send(0x3e, 0, 2, 11); ok("they play again", !n.muted && !note(2, 67).muted && !note(11, 64).muted && flag(2) == 3 && flag(11) == 3);
        note(2, 67).muted = true; f.touch(FakeBitwig.id(0, 2, 67)); SequencerTest.run(50); ok("one muted note does not make a muted step", flag(2) == 3); send(0x3e, 1, 2); ok("which mutes all of them", n.muted && note(2, 67).muted && flag(2) == 7);
        n.muted = false; note(2, 67).muted = false; f.touch(FakeBitwig.id(0, 2, 67)); SequencerTest.run(50); ok("unmuted in Bitwig", flag(2) == 3);
        int before = f.notes.size(); f.log.clear(); send(0x3e, 1, 12); ok("an empty step stays empty", f.notes.size() == before && flag(12) == 0 && f.log.isEmpty(), f.log);
        send(0x19, 1, 67, 90, 2); send(0x13, 11, 0, 0, 0); send(0x1a, 0, 0); ok("as before", flag(2) == 1 && flag(11) == 0 && note(2, 67) == null, flag(2));
    }

    static void setup() {
        FakeBitwig.Node groove = f.find(host, "createGroove"), tr = f.find(host, "createTransport"), slots = f.find(track, "clipLauncherSlotBank"), one = f.find(tracks, "getItemAt[0]"), two = f.find(tracks, "getItemAt[1]");
        f.find(track, "position").put(0); SequencerTest.run(900);
        f.find(tr, "tempo", "value").put(120.0); send(0x2d, 4, 0, 1); ok("swing for the clip switches the groove on", (boolean) val(clip, "getShuffle") && (double) val(groove, "getEnabled", "value") == 1 && st(0x66, 4)[1] == 1);
        send(0x2d, 5, 64, 0); ok("swing amount", Math.abs((double) val(groove, "getShuffleAmount", "value") - .5) < .001 && st(0x66, 5)[0] == 64);
        send(0x2d, 11, 0, 1); send(0x2d, 16, 0, 5); ok("metronome, clip start", (boolean) val(tr, "isMetronomeEnabled") && val(clip, "launchQuantization").equals("1") && st(0x66, 16)[1] == 5, val(clip, "launchQuantization"));
        f.log.clear(); send(0x2d, 10, 9, 96); ok("tempo", logged("setRaw[124.8]"), f.log);
        f.log.clear(); SequencerTest.send(0x3f, 0); ok("a tap goes to Bitwig at once", logged("tapTempo"), f.log);
        ok("launch timing as it is in Bitwig", st(0x66, 27)[1] == 0 && st(0x66, 28)[1] == 0); f.find(tr, "defaultLaunchQuantization").put("1"); f.find(clip, "launchMode").put("synced"); SequencerTest.run(50); ok("and when it changes there", st(0x66, 28)[1] == 4 && st(0x66, 27)[1] == 4, st(0x66, 28), st(0x66, 27));
        send(0x2d, 28, 0, 0); send(0x2d, 27, 0, 2); ok("launch timing set from Move", val(tr, "defaultLaunchQuantization").equals("none") && val(clip, "launchMode").equals("continue_or_from_start") && val(clip, "launchQuantization").equals("1") && st(0x66, 28)[1] == 0 && st(0x66, 27)[1] == 2);
        f.log.clear(); send(0x2d, 28, 0, 9); send(0x2d, 27, 0, 5); ok("nothing Bitwig does not know", f.log.isEmpty(), f.log);
        scales(f.find(tr, "rootKey", "value"), f.find(tr, "scale", "value"));
        ok("melodic: all notes of a step", st(0x5f, 0)[0] == 0); send(0x2d, 17, 0, 1); SequencerTest.run(600); ok("drum mode without a Drum Machine: all pads there, one note shown", st(0x5f, 0)[0] == 1 && (st(0x5f, 0)[3] & 1) == 1 && flag(4) == 0 && logged("t0=1"), st(0x5f, 0), flag(4));
        f.find(track, "createDeviceBank[1]", "getItemAt[0]", "exists").put(true); send(0x2d, 17, 0, 2); SequencerTest.run(600); ok("melodic on a Drum Machine", st(0x5f, 0)[0] == 0 && flag(4) != 0);
        send(0x2d, 17, 0, 4); SequencerTest.run(600); ok("Trigger on a Drum Machine has the drums", st(0x5f, 0)[0] == 1, st(0x5f, 0));
        f.find(track, "createDeviceBank[1]", "getItemAt[0]", "exists").put(false); send(0x2d, 17, 0, 0); SequencerTest.run(600);

        send(0x12, 4); send(0x14, 8, 0, 5, 48, 4); send(0x14, 9, 0, 21, 48, 4); FakeBitwig.Note n = note(4, 60);
        ok("a cycle of one's own", n.recOn && n.len == 5 && n.mask == 21 && st(0x5a, 0)[24] == 5 && st(0x5a, 0)[26] == 21 && st(0x5a, 0)[10] == 17, st(0x5a, 0));
        send(0x14, 8, 0, 2, 48, 4); ok("a shorter cycle is never silent", n.len == 2 && n.mask == 1); send(0x14, 8, 0, 1, 48, 4); ok("cycle off", !n.recOn);
        ok("a gain never set shows as 0 dB", st(0x5a, 0)[18] == 50, st(0x5a, 0));
        send(0x14, 10, 0, 50, 48, 4); send(0x14, 11, 1, 0, 48, 4); send(0x14, 16, 0, 20, 48, 4); send(0x14, 17, 0, 127, 48, 4); send(0x14, 18, 0, 25, 48, 4); send(0x14, 19, 0, 0, 48, 4); send(0x14, 20, 1, 72, 48, 4); send(0x14, 21, 0, 80, 48, 4);
        ok("expressions", n.velEnd == -.5 && n.velCurve == .28 && n.spread == .2 && n.release == 1 && n.gain == .5 && n.pan == -1 && n.timbre == 1 && n.pressure == .8);
        int[] h = st(0x5a, 0); ok("and back to Move", h.length == 31 && h[16] == 20 && h[17] == 127 && h[18] == 25 && h[20] == 0 && h[21] == 1 && h[22] == 72 && h[23] == 80 && h[28] == 50 && h[29] == 1, h);
        send(0x1b, 4); send(0x1c, 6); FakeBitwig.Note c = note(6, 60); ok("copied too", c.pan == -1 && c.gain == .5 && c.release == 1 && c.pressure == .8 && c.spread == .2 && c.timbre == 1, c.pan); send(0x13, 6, 0, 0, 0); send(0x12, 127);

        f.log.clear(); send(0x37, 1, 50); ok("quantize", logged("quantize[0.5, 0.5]"), f.log); send(0x38, 0); ok("double", logged("duplicateContent")); f.log.clear(); f.find(clip, "getLoopLength").put(48.0); send(0x38, 0); ok("not beyond 256 steps", f.log.isEmpty(), f.log); f.find(clip, "getLoopLength").put(4.0);

        for (FakeBitwig.Node t : new FakeBitwig.Node[] { one, two }) { f.find(t, "exists").put(true); f.find(t, "volume", "exists").put(true); f.find(t, "volume", "value").put(.5); f.find(t, "volume", "value", "displayedValue").put("-6 dB"); f.find(t, "sendBank", "getItemAt[0]", "exists").put(true); f.find(t, "sendBank", "getItemAt[0]", "name").put("Reverb"); }
        SequencerTest.run(50); ok("no mixer traffic while it is closed", st(0x65, 0) == null); send(0x34, 0); ok("mixer", st(0x65, 0)[1] == 9 && st(0x65, 0)[2] == 64 && name(st(0x65, 0), 4).equals("-6 dB") && st(0x65, 127)[1] == 3 && name(st(0x65, 127), 3).equals("Volume") && st(0x65, 5)[1] == 0, st(0x65, 0), st(0x65, 127));
        send(0x35, 1, 0, 127, 127); ok("fader", (double) val(two, "volume", "value") == 1); send(0x36, 0, 1); send(0x36, 1, 1); ok("solo, arm", (boolean) val(two, "solo") && (boolean) val(two, "arm") && st(0x65, 1)[1] == 15, st(0x65, 1)); send(0x36, 0, 1); ok("solo off", !(boolean) val(two, "solo"));
        send(0x34, 2); ok("send", name(st(0x65, 127), 3).equals("Reverb")); send(0x34, 127);

        /* levels: only while a screen shows them, and only with the option on */
        fire(one, "addVuMeterObserver0", 100); fire(one, "addVuMeterObserver1", 90); fire(two, "addVuMeterObserver1", 127); send(0x17, first(0)); fire(one, "addVuMeterObserver0", 99); SequencerTest.run(100); ok("no levels while nothing shows them", st(0x68, 0)[0] != 99, st(0x68, 0)); fire(one, "addVuMeterObserver0", 100);
        send(0x34, 0); int[] lv = st(0x68, 0); ok("levels of the tracks", lv.length == 16 && lv[0] == 100 && lv[1] == 90 && lv[2] == 0 && lv[3] == 127, lv);
        fire(one, "addVuMeterObserver0", 60); SequencerTest.run(60); ok("they follow", st(0x68, 0)[0] == 60);
        send(0x2d, 19, 0, 1); fire(one, "addVuMeterObserver0", 10); SequencerTest.run(100); ok("levels switched off", st(0x68, 0)[0] == 60 && st(0x66, 19)[1] == 1 && logged("19=1"), st(0x68, 0));
        send(0x2d, 19, 0, 0); SequencerTest.run(60); ok("and on again", st(0x68, 0)[0] == 10); send(0x34, 127); fire(one, "addVuMeterObserver0", 20); SequencerTest.run(100); ok("quiet once the mixer is closed", st(0x68, 0)[0] == 10);
        /* the last eight of 64: only what Move shows is sent, and the title says which eight it is */
        FakeBitwig.Node last = f.find(tracks, "getItemAt[63]"), far = f.find(tracks, "getItemAt[17]"); for (FakeBitwig.Node q : new FakeBitwig.Node[] { last, far }) { f.find(q, "exists").put(true); f.find(q, "volume", "exists").put(true); f.find(q, "volume", "value").put(.25); }
        fire(last, "addVuMeterObserver1", 77); send(0x34, 0, 7); ok("the last eight tracks", st(0x65, 63)[1] == 9 && st(0x65, 63)[2] == 32 && st(0x65, 127)[2] == 7 && st(0x65, 17) == null && st(0x68, 7)[15] == 77 && st(0x68, 2) == null, st(0x65, 63), st(0x65, 127), st(0x68, 7));
        send(0x34, 0, 0, 0, 63, 127, 127, 127, 127, 127, 127); f.find(tracks, "getItemAt[63]", "volume", "value").put(.75); SequencerTest.run(100); ok("beside folded groups: the tracks Move names", st(0x65, 63)[2] == 95 && st(0x65, 127)[2] == 0, st(0x65, 63)); fire(last, "addVuMeterObserver1", 55); SequencerTest.run(60); ok("with their levels", st(0x68, 7)[15] == 55, st(0x68, 7)); f.find(tracks, "getItemAt[63]", "volume", "value").put(.25);
        f.find(far, "volume", "value").put(.5); SequencerTest.run(100); ok("a fader that is not shown stays quiet", st(0x65, 17) == null); send(0x34, 0, 2); ok("until it is", st(0x65, 17)[2] == 64 && st(0x65, 127)[2] == 2, st(0x65, 17));
        send(0x35, 17, 0, 127, 127); send(0x36, 0, 17); ok("and it can be moved and soloed", (double) val(far, "volume", "value") == 1 && (boolean) val(far, "solo")); send(0x36, 0, 17); send(0x34, 0, 99); ok("not past the last", st(0x65, 127)[2] == 8); send(0x34, 127); for (FakeBitwig.Node q : new FakeBitwig.Node[] { last, far }) f.find(q, "exists").put(false); SequencerTest.run(50);
        /* the page after the main tracks: seven effect tracks and the master, which has no sends */
        FakeBitwig.Node fx = f.find(host, "createEffectTrackBank[7, 6, 0]", "getItemAt[0]"), master = f.find(host, "createMasterTrack[0]");
        for (FakeBitwig.Node q : new FakeBitwig.Node[] { fx, master }) { f.find(q, "exists").put(true); f.find(q, "volume", "exists").put(true); f.find(q, "volume", "value").put(.5); f.find(q, "volume", "value", "displayedValue").put("-9 dB"); }
        f.find(fx, "sendBank", "getItemAt[1]", "exists").put(true); fire(fx, "addVuMeterObserver0", 33); fire(master, "addVuMeterObserver1", 44);
        send(0x34, 0, 8); ok("effect track and master", st(0x65, 64)[1] == 9 && st(0x65, 71)[1] == 9 && st(0x65, 71)[2] == 64 && name(st(0x65, 71), 4).equals("-9 dB") && st(0x65, 65)[1] == 0 && st(0x65, 127)[2] == 8, st(0x65, 64), st(0x65, 71), st(0x65, 127));
        ok("their levels", st(0x68, 8).length == 16 && st(0x68, 8)[0] == 33 && st(0x68, 8)[15] == 44, st(0x68, 8)); ok("a send of an effect track counts", st(0x65, 127)[1] == 4, st(0x65, 127));
        send(0x35, 71, 0, 127, 127); send(0x35, 64, 0, 0, 0); send(0x36, 0, 64); send(0x36, 1, 71); ok("they can be moved, soloed and armed", (double) val(master, "volume", "value") == 1 && (double) val(fx, "volume", "value") == 0 && (boolean) val(fx, "solo") && (boolean) val(master, "arm"));
        send(0x34, 3, 8); send(0x35, 71, 3, 127, 127); send(0x35, 72, 0, 1, 1); send(0x36, 0, 72); ok("no sends on the master", st(0x65, 71)[0] == 3 && st(0x65, 71)[1] == 5 && st(0x65, 64)[1] == 11, st(0x65, 71), st(0x65, 64));
        send(0x36, 0, 64); send(0x36, 1, 71); send(0x34, 127); for (FakeBitwig.Node q : new FakeBitwig.Node[] { fx, master }) f.find(q, "exists").put(false); f.find(fx, "sendBank", "getItemAt[1]", "exists").put(false); SequencerTest.run(50);

        /* the note a Tuner hears */
        FakeBitwig.Node ear = f.find(dev, "createSpecificBitwigDevice[e0ec7fdd-8b04-468b-8ebe-d320495957dc]", "createTunerOutput"); int at = first(0); send(0x17, at);
        ok("no tuner in other devices", st(0x69, 0).length == 1 && st(0x69, 0)[0] == 0, st(0x69, 0));
        f.find(ear, "exists").put(true); f.find(ear, "confidence").put(1.0); f.find(ear, "pitchHz").put(441.6); f.find(ear, "errorCents").put(6.3); f.find(ear, "detectedNote").put("A\u266f3"); SequencerTest.run(100);
        int[] tn = st(0x69, 0); ok("note, cents, Hz", tn[0] == 1 && tn[1] == 127 && text(new int[] { tn[2], tn[3] }) == 563 && (tn[4] << 14 | tn[5] << 7 | tn[6]) == 4416 && name(tn, 7).equals("A#3"), tn);
        f.find(ear, "confidence").put(0.0); SequencerTest.run(100); ok("silence", st(0x69, 0)[1] == 0); f.find(ear, "exists").put(false); SequencerTest.run(100); ok("gone with the device", st(0x69, 0).length == 1, st(0x69, 0));

        /* knobs that move by themselves */
        FakeBitwig.Node moving = f.find(rc, "getParameter[0]", "modulatedValue"); moving.put(.25); SequencerTest.run(100); int was = st(0x5c, 0)[0]; moving.put(.75); SequencerTest.run(100); ok("played values", was == 31 || was == 32, was); ok("they follow too", st(0x5c, 0)[0] == 95 || st(0x5c, 0)[0] == 96, st(0x5c, 0));
        send(0x2d, 18, 0, 1); int still = st(0x5c, 0)[0]; moving.put(.1); SequencerTest.run(100); ok("motion switched off", st(0x5c, 0)[0] == still && logged("18=1")); send(0x2d, 18, 0, 0); SequencerTest.run(60); ok("motion on again", st(0x5c, 0)[0] == 12, st(0x5c, 0));

        /* replace: 16 steps, old notes on 2, 4 and 9 */
        for (int x : new int[] { 2, 9 }) send(0x13, x, 1, 48, 100); send(0x13, 4, 1, 48, 100); send(0x2d, 2, 0, 1); SequencerTest.playing = true; send(0x25, 1); head(1); SequencerTest.run(30); ok("replace waits for the first note", note(2, 48) != null);
        head(3); SequencerTest.run(20); SequencerTest.send(0x26, 1, 62, 90); SequencerTest.run(20); SequencerTest.send(0x26, 0, 62, 0); ok("first note", note(3, 62) != null);
        for (int i = 4; i < 19; i++) { head(i % 16); SequencerTest.run(120); if (i == 5) { SequencerTest.send(0x26, 1, 65, 90); SequencerTest.send(0x26, 0, 65, 0); } }
        ok("one loop later only the new notes are left", f.notes.keySet().stream().allMatch(k -> k % 128 == 62 || k % 128 == 65) && note(3, 62) != null && f.notes.size() == 2, f.notes.keySet());
        for (int i = 3; i < 19; i++) { head(i % 16); SequencerTest.run(120); } ok("then nothing more goes", f.notes.size() == 2, f.notes.keySet()); send(0x25, 0); send(0x2d, 2, 0, 0);

        /* takes: pattern 1 is shown and full, 2 is taken, 3 is free */
        fire(slots, "addHasContentObserver", 0, true); fire(slots, "addHasContentObserver", 1, true); send(0x2d, 3, 0, 1); f.log.clear(); send(0x25, 1); SequencerTest.run(50);
        ok("recording goes into a copy", logged("getItemAt[2].replaceInsertionPoint.copySlotsOrScenes"), f.log); ok("not before it is there", !logged("launchWithOptions"));
        fire(slots, "addHasContentObserver", 2, true); SequencerTest.run(50); ok("the copy plays on at once", logged("getItemAt[2].launchWithOptions[none, continue_or_synced]") && logged("select[2]") && st(0x5e, 0)[0] == 2 && (st(0x5e, 0)[4] & 8) == 8, f.log);
        f.find(clip, "clipLauncherSlot", "sceneIndex").put(2); f.log.clear(); send(0x25, 1); SequencerTest.run(50); ok("Record on twice makes one take", f.log.isEmpty(), f.log); send(0x25, 0);
        send(0x39, 1, 2); ok("the take being shown stays", !logged("deleteObject")); send(0x39, 0, 0); ok("back to the first", logged("getItemAt[0].launchWithOptions") && st(0x5e, 0)[0] == 0); send(0x39, 1, 2); ok("a take deleted", logged("getItemAt[2].deleteObject"), f.log);
        SequencerTest.playing = false; f.find(clip, "clipLauncherSlot", "sceneIndex").put(1); f.log.clear(); fire(slots, "addIsPlayingObserver", 0, true); send(0x39, 0, 1); ok("stopped: Play starts the chosen take", !logged("launch") && SequencerTest.launch() && logged("clip") | logged(".launch"), f.log);
        fire(slots, "addIsPlayingObserver", 0, false); fire(slots, "addHasContentObserver", 2, false); send(0x39, 0, 0); f.find(clip, "clipLauncherSlot", "sceneIndex").put(0); send(0x2d, 3, 0, 0); SequencerTest.run(200);
        ok("nothing lost so far", f.log.stream().noneMatch(s -> s.startsWith("LOST")), f.log);
    }

    static int[] item(int i) { return st(0x63, i); }
    static FakeBitwig.Node reader(FakeBitwig.Node of, int number, int p) { return (FakeBitwig.Node) of.kids.entrySet().stream().filter(e -> e.getKey().startsWith("createCursorRemoteControlsPage") && e.getKey().contains("bitlock" + number + "_" + p + ",")).findFirst().get().getValue(); }
    static List<Integer> groups() { int[] p = st(0x56, 0); List<Integer> l = new ArrayList<>(); for (int i = 0; i < p[1]; i++) { l.add(p[2 + i * 2]); l.add(p[3 + i * 2]); } return l; }
    static List<Integer> listed() { List<Integer> l = new ArrayList<>(); for (int i = 1; i <= item(0)[2]; i++) l.add(item(i)[0]); return l; }

    /** The remotes of the track and of the project: there only once Bitwig has pages, and then like any other knobs. */
    static void remotes() {
        FakeBitwig.Node root = f.find(host, "getProject", "getRootTrackGroup"); int page = st(0x56, 0)[0]; ok("no remotes, no pages", first(8) < 0 && first(9) < 0 && !listed().contains(8) && !listed().contains(9), groups(), listed());
        for (int n = 8; n < 10; n++) for (int p = 0; p < 6; p++) for (int k = 0; k < 2; k++) { FakeBitwig.Node q = f.find(reader(n == 8 ? track : root, n, p), "getParameter[" + k + "]"); f.find(q, "name").put((n == 8 ? "Own " : "All ") + p + k); f.find(q, "value").put(.5); f.find(q, "exists").put(true); }
        f.find(reader(root, 9, 0), "pageNames").put(new String[] { "Perform" }); SequencerTest.run(100); ok("the project's page", first(9) == first(7) - 1 && first(8) < 0 && listed().indexOf(9) == listed().size() - 2, groups(), listed());
        f.find(reader(track, 8, 0), "pageNames").put(new String[] { "A", "B", "C", "D", "E", "F" }); SequencerTest.run(100); int mine = first(8), all = first(9);
        ok("the track's stand between its mix and the project's", mine == first(6) + 1 && all == mine + 6 && first(7) == all + 1 && listed().subList(listed().size() - 4, listed().size()).equals(List.of(6, 8, 9, 7)), groups(), listed());
        send(0x17, mine); ok("they say what they are", name(st(0x56, 0), 3 + st(0x56, 0)[1] * 2).equals("Track remotesA") && new String(chars(st(0x57, 0))).endsWith("Own 00") && !isOff(), st(0x56, 0)); send(0x17, mine + 5); ok("also the last one, once it is shown", pageName().equals("F") && new String(chars(st(0x57, 1))).endsWith("Own 51"), st(0x57, 1));
        FakeBitwig.Node q = f.find(reader(track, 8, 0), "getParameter[1]"), g = f.find(reader(root, 9, 0), "getParameter[0]"); send(0x17, mine); send(0x16, mine, 1, 96, 0); ok("they turn", Math.abs((double) f.find(q, "value").value - .75) < .001, f.find(q, "value").value);
        send(0x13, 5, 1, 60, 100); send(0x15, mine, 1, 80, 0, 60, 5); send(0x17, all); ok("project remotes", pageName().equals("Perform") && name(st(0x56, 0), 3 + st(0x56, 0)[1] * 2).startsWith("Project remotes"), st(0x56, 0)); send(0x15, all, 0, 80, 0, 60, 5);
        ok("both can be locked", note(5, 60).mod.containsKey(q.proxy) && note(5, 60).mod.containsKey(g.proxy) && (st(0x59, 0)[0] >> 5 & 1) == 1 && flag(5) == 3, note(5, 60).mod, st(0x59, 0));
        int was = st(0x62, 0)[0]; send(0x2a, 0, all, 0, 1, 1); ok("and be in a scene", st(0x62, 0)[0] == was + 1, st(0x62, 0)); send(0x2b, 0, all, 0); ok("and out of it", st(0x62, 0)[0] == was, st(0x62, 0));
        boolean on = (boolean) f.find(dev, "isEnabled").value; send(0x30, 4, 0); ok("nothing to switch off here", on == (boolean) f.find(dev, "isEnabled").value && !isOff());
        send(0x13, 5, 0, 0, 0); f.find(reader(root, 9, 0), "pageNames").put(new String[0]); f.find(reader(track, 8, 0), "pageNames").put(new String[0]); SequencerTest.run(100); ok("gone again", first(8) < 0 && first(9) < 0 && !listed().contains(9), groups(), listed()); send(0x17, page);
    }
    static String name(int[] d, int from) { return new String(d, from, d.length - from); }
    static FakeBitwig.Node box, in, sibs;
    static void page(FakeBitwig.Node d, String knob) { for (var e : d.kids.entrySet()) if (e.getKey().startsWith("createCursorRemoteControlsPage") && e.getKey().contains("_0,")) { FakeBitwig.Node r = (FakeBitwig.Node) e.getValue(); f.find(r, "pageNames").put(new String[] { "Main" }); FakeBitwig.Node p = f.find(r, "getParameter[0]"); f.find(p, "exists").put(true); f.find(p, "name").put(knob); f.find(p, "value").put(.5); } }

    static void rack() {
        box = (FakeBitwig.Node) track.kids.entrySet().stream().filter(e -> e.getKey().contains("BITLOCK_BOX")).findFirst().get().getValue(); in = (FakeBitwig.Node) track.kids.entrySet().stream().filter(e -> e.getKey().contains("BITLOCK_IN")).findFirst().get().getValue();
        sibs = f.find(in, "createSiblingsDeviceBank[6]"); FakeBitwig.Node layers = f.find(box, "createLayerBank[16]"), one = f.find(layers, "getItemAt[0]"), two = f.find(layers, "getItemAt[1]"), first = f.find(sibs, "getItemAt[0]");
        f.find(dev, "isEnabled").put(true); SequencerTest.run(100); ok("device list", item(0)[0] == 0 && item(0)[2] == 3 && item(1)[1] == 8 && name(item(1), 2).equals("Polysynth") && name(item(2), 2).equals("Track") && item(3)[0] == 7 && name(item(3), 2).equals("Clicked"), item(0), item(1));
        f.log.clear(); send(0x2e, 0); ok("a plain device has no inside", item(0)[0] == 0 && f.log.isEmpty(), f.log);
        f.find(dev, "deviceType").put("instrument"); SequencerTest.run(50); int kind = item(1)[1]; f.find(dev, "deviceType").put("note-effect"); f.find(dev, "isPlugin").put(true); SequencerTest.run(50); ok("the kind of a device", kind == 24 && item(1)[1] == 104, kind, item(1)); f.find(dev, "deviceType").put("audio-effect"); f.find(dev, "isPlugin").put(false);
        f.find(dev, "isEnabled").put(false); f.find(dev, "hasLayers").put(true); SequencerTest.run(50); ok("container, off", item(1)[1] == 11, item(1));
        send(0x17, 0); ok("its knob page says so", isOff() && pageName().equals("Filter"), st(0x56, 0)); send(0x30, 4, 0); ok("and switches it on", !isOff() && (boolean) f.find(dev, "isEnabled").value); send(0x30, 4, 0); ok("and off", isOff() && !(boolean) f.find(dev, "isEnabled").value);
        send(0x17, 1); f.log.clear(); send(0x30, 4, 0); ok("the track's own page has no switch", !isOff() && !logged("isEnabled"), f.log);
        /* its layers are named on its page, once the box stands on it; and it is not sent there for ever */
        send(0x17, 0); f.log.clear(); for (FakeBitwig.Node l : new FakeBitwig.Node[] { one, two }) f.find(l, "exists").put(true); f.find(one, "name").put("Lead"); f.find(two, "name").put("A bass far too long to show"); SequencerTest.run(3000);
        long tries = f.log.stream().filter(s -> s.contains("BITLOCK_BOX") && s.contains("selectDevice")).count(); ok("no layers before the box is there", st(0x67, 0)[0] == 0 && tries > 1 && tries <= 5, st(0x67, 0), tries);
        f.find(box, "createEqualsValue[]").put(true); SequencerTest.run(50); ok("layers by name", st(0x67, 0)[0] == 2 && name(st(0x67, 0), 1).equals("Lead\nA bass far too long "), st(0x67, 0), name(st(0x67, 0), 1));
        f.find(dev, "hasLayers").put(false); SequencerTest.run(50); ok("none for a plain device", st(0x67, 0)[0] == 0 && st(0x67, 0).length == 1); f.find(dev, "hasLayers").put(true); f.find(two, "name").put(""); f.find(one, "name").put(""); for (FakeBitwig.Node l : new FakeBitwig.Node[] { one, two }) f.find(l, "exists").put(false); SequencerTest.run(50);
        send(0x30, 0, 0); ok("switched on", (boolean) f.find(dev, "isEnabled").value);
        int before = flag(4);
        f.find(box, "exists").put(true); f.find(box, "name").put("Layers"); f.find(box, "hasLayers").put(true); f.find(in, "exists").put(true); f.find(in, "createEqualsValue[]").put(true);
        for (FakeBitwig.Node l : new FakeBitwig.Node[] { one, two }) f.find(l, "exists").put(true); f.find(one, "name").put("Lead"); f.find(one, "createDeviceBank[1]", "getItemAt[0]", "exists").put(true);
        send(0x2e, 0); ok("its layers", item(0)[0] == 1 && item(0)[1] == 1 && item(0)[2] == 2 && name(item(0), 4).equals("Layers") && item(1)[1] == 1 && item(2)[1] == 5, item(0), item(1), item(2));
        send(0x30, 0, 0); ok("a layer is muted", (boolean) f.find(one, "mute").value && item(1)[1] == 3 && item(2)[1] == 5 && (boolean) f.find(dev, "isEnabled").value, item(1)); send(0x30, 0, 0); ok("and heard again", item(1)[1] == 1, item(1)); f.log.clear(); send(0x30, 0, 9); send(0x30, 0, 63); send(0x30, 0, 64); ok("no layer, no pad, a slot: nothing", !logged("mute") && !logged("isEnabled"), f.log);
        f.find(box, "hasDrumPads").put(true); SequencerTest.run(50); send(0x30, 0, 63); FakeBitwig.Node drumPad = f.find(track, "createDeviceBank[1]", "getItemAt[0]", "createDrumPadBank[1]", "getItemAt[0]"); ok("a drum pad is muted", (boolean) f.find(drumPad, "mute").value && item(1)[0] == 63 && (item(1)[1] & 2) == 2, item(1)); send(0x30, 0, 63); f.find(box, "hasDrumPads").put(false); SequencerTest.run(50);
        f.log.clear(); send(0x30, 1, 0); ok("a layer is never deleted as a device", !logged("deleteObject"), f.log);
        send(0x2e, 0); SequencerTest.run(700); ok("not getting in is told", item(0)[0] == 1 && item(0)[3] == 1 && logged("selectFirstInLayer[0]"), item(0));
        f.find(first, "exists").put(true); f.find(first, "name").put("EQ-2"); f.find(first, "isEnabled").put(true); page(first, "Gain"); send(0x2e, 0); f.find(in, "createEqualsValue[]").put(false); SequencerTest.run(200);
        ok("the devices in it, knobs too", item(0)[0] == 2 && item(0)[2] == 1 && name(item(1), 2).equals("EQ-2") && st(0x56, 0)[1] == 1 && st(0x56, 0)[2] == 20, item(0), st(0x56, 0));
        Object gain = ((FakeBitwig.Node) ((FakeBitwig.Node) first.kids.entrySet().stream().filter(e -> e.getKey().startsWith("createCursorRemoteControlsPage") && e.getKey().contains("_0,")).findFirst().get().getValue()).kids.get("getParameter[0]")).proxy;
        send(0x15, 0, 0, 80, 0, 48, 4); boolean on = f.notes.values().stream().anyMatch(n -> n.mod.keySet().stream().anyMatch(k -> k.toString().contains("BITLOCK_IN"))); ok("lock on a nested device", on && (flag(4) & 2) == 2, f.notes.keySet());
        f.log.clear(); send(0x31, 0, 0); ok("add goes behind the last one", logged("afterDeviceInsertionPoint.browse"), f.log);
        f.log.clear(); send(0x31, 1, 20); ok("replace", logged("replaceDeviceInsertionPoint.browse"), f.log);
        f.log.clear(); send(0x31, 2, 20); ok("add before a nested device", logged("createSiblingsDeviceBank[6].getItemAt[0].beforeDeviceInsertionPoint.browse"), f.log);
        f.log.clear(); send(0x31, 2, 23); send(0x31, 2, 0); ok("not before one that is not in this chain", !logged("browse"), f.log);
        f.log.clear(); send(0x30, 1, 20); ok("remove", logged("deleteObject"), f.log);
        f.find(in, "createEqualsValue[]").put(true); send(0x2f, 0); ok("out to the layers", item(0)[0] == 1 && item(0)[1] == 1, item(0));
        f.log.clear(); send(0x2e, 1); ok("an empty layer opens", item(0)[0] == 2 && item(0)[2] == 0, item(0)); send(0x31, 0, 0); ok("and can be filled", logged("getItemAt[1].endOfDeviceChainInsertionPoint.browse"), f.log);
        send(0x2f, 0); send(0x2f, 0); ok("back on the track", item(0)[0] == 0 && item(0)[1] == 0 && st(0x56, 0)[2] == 0, item(0), st(0x56, 0)); ok("its locks still count", (flag(4) & before) == before, flag(4), before);
        send(0x2e, 0); f.find(box, "exists").put(false); SequencerTest.run(700); ok("a container that goes away", item(0)[0] == 0, item(0)); f.find(box, "exists").put(true);
        send(0x2e, 0); f.find(track, "position").put(7); SequencerTest.run(100); ok("another track starts at the top", item(0)[0] == 0, item(0)); f.find(track, "position").put(0); SequencerTest.run(900);
    }

    static void browser() {
        FakeBitwig.Node b = f.find(host, "createPopupBrowser"), res = f.find(b, "resultsColumn"), cat = f.find(b, "categoryColumn"), loc = f.find(b, "locationColumn");
        FakeBitwig.Node type = f.find(b, "selectedContentTypeIndex"), count = f.find(res, "entryCount"), cur = f.find(res, "createCursorItem");
        SequencerTest.run(3100); type.put(-1); f.find(b, "contentTypeNames").put(new String[] { "Devices", "Presets" }); f.find(b, "exists").put(true); SequencerTest.run(200); ok("a browser opened on the Mac stays there", st(0x64, 0)[0] == 0 && (int) type.value == -1);
        send(0x31, 0, 0); ok("until asked for", st(0x64, 0)[0] == 1); f.find(b, "exists").put(false); f.log.clear(); send(0x31, 0, 0); ok("add at the end of the track", logged("track.endOfDeviceChainInsertionPoint.browse"), f.log);
        f.find(b, "exists").put(true); count.put(300); f.find(cat, "getWildcardItem", "hitCount").put(300); f.find(loc, "getWildcardItem", "hitCount").put(12); SequencerTest.run(200);
        ok("browser shown", (int) type.value == 0 && st(0x64, 0)[0] == 1 && st(0x64, 0)[2] == 2 && st(0x64, 0)[3] == 44 && name(st(0x64, 0), 7).equals("Devices"), st(0x64, 0)); ok("only filters that belong here", st(0x64, 5)[0] == 1 && st(0x64, 8)[0] == 0);
        f.log.clear(); send(0x32, 1); send(0x32, 2, 63); ok("nothing chosen, nothing loaded", f.log.isEmpty(), f.log);
        send(0x32, 2, 67); ok("three on", f.log.stream().filter(s -> s.endsWith("selectNextFile")).count() == 3 && st(0x64, 0)[6] == 3 && (int) f.find(res, "createItemBank[4]", "scrollPosition").value == 1, f.log, st(0x64, 0));
        send(0x32, 4, 0, 66); ok("filter", f.log.stream().filter(s -> s.contains("categoryColumn.createCursorItem.selectNext")).count() == 2 && st(0x64, 0)[6] == 0, f.log);
        send(0x32, 5, 0); ok("filter off", (boolean) f.find(cat, "getWildcardItem", "isSelected").value && f.log.stream().filter(s -> s.contains("selectedContentTypeIndex=")).count() == 2 && (int) type.value == 0, f.log);
        FakeBitwig.Node text = f.find(b, "searchText"); ok("Bitwig allows the search", st(0x64, 12)[0] == 1 && st(0x64, 12).length == 1, st(0x64, 12)); send(0x71, 4, 'v', 'e', 'r', 'b'); ok("text search", text.value.equals("verb") && name(st(0x64, 12), 1).equals("verb") && st(0x64, 0)[6] == 0, text.value, st(0x64, 0)); send(0x71, 0); ok("and none", text.value.equals("") && st(0x64, 12).length == 1);
        send(0x32, 3, 65); ok("other content", (int) type.value == 1); send(0x32, 3, 65); ok("the last kind is the end", (int) type.value == 1);
        f.find(cur, "exists").put(true); f.log.clear(); send(0x32, 1); ok("load", logged("commit"), f.log); f.find(b, "exists").put(false); SequencerTest.run(50); ok("closed", st(0x64, 0)[0] == 0);
        /* before the first device: its number is the new one's, and Move's knobs go there */
        send(0x17, st(0x56, 0)[1] > 0 ? 1 : 0); f.log.clear(); send(0x31, 2, 0); ok("add before a device", logged("beforeDeviceInsertionPoint.browse") && !logged("replaceDevice") && !logged("endOfDeviceChain"), f.log); int was = st(0x56, 0)[0];
        f.find(b, "exists").put(true); SequencerTest.run(200); send(0x32, 1); f.find(b, "exists").put(false); SequencerTest.run(200); ok("then its page", logged("commit") && was > 0 && st(0x56, 0)[0] == 0, was, st(0x56, 0));
        f.log.clear(); send(0x33, 1); send(0x33, 2); ok("new tracks", logged("createAudioTrack[-1]") && logged("createEffectTrack[-1]"), f.log);
        f.find(dev, "exists").put(false); f.log.clear(); send(0x33, 0); f.find(track, "position").put(3); SequencerTest.run(200); ok("a new instrument track asks for its instrument", logged("createInstrumentTrack[-1]") && logged("endOfDeviceChainInsertionPoint.browse"), f.log);
    }

    /** Groups, and what is kept for a track: by its id, because two tracks can have the same position. Tracks: A, G (B, H (C)), D. */
    static void numbers() {
        FakeBitwig.Node docs = (FakeBitwig.Node) host.kids.get("getDocumentState"), table = f.find(docs, "getStringSetting[Tracks, Bitlock, 4000, ]"), saved = f.find(docs, "getStringSetting[Settings, Bitlock, 4000, ]"), chords = f.find(docs, "getStringSetting[Chords, Bitlock, 4000, ]"), scenes = f.find(docs, "getStringSetting[Scenes, Bitlock, 16000, ]"), name = f.find(host, "createApplication", "projectName"), id = f.find(track, "channelId"), at = f.find(track, "position");
        String[] ids = { "aaaa", "9999", "bbbb", "8888", "cccc", "dddd" }, parents = { "root", "root", "9999", "9999", "8888", "root" }; int[] places = { 0, 1, 0, 1, 0, 2 };
        java.util.function.IntConsumer go = i -> { at.put(places[i]); id.put(ids[i]); SequencerTest.run(400); };
        java.util.function.IntFunction<FakeBitwig.Node> t = i -> f.find(tracks, "getItemAt[" + i + "]");
        java.util.function.IntFunction<FakeBitwig.Node> tree = i -> f.find(host, "createMainTrackBank[64, 0, 0]", "getItemAt[" + i + "]");
        for (int i = 0; i < 6; i++) { f.find(t.apply(i), "channelId").put(ids[i]); f.find(tree.apply(i), "channelId").put(ids[i]); f.find(tree.apply(i), "createParentTrack[0, 0]", "channelId").put(parents[i]); if (i == 1 || i == 3) { f.find(t.apply(i), "isGroup").put(true); f.find(t.apply(i), "isGroupExpanded").put(true); } }
        SequencerTest.run(500); ok("groups: how deep each track is, and what is open", Arrays.equals(Arrays.copyOf(st(0x50, 72), 7), new int[] { 0, 24, 1, 25, 2, 0, 0 }), st(0x50, 72)); f.log.clear();
        send(0x74, 1); ok("folded: all in it are hidden", logged("isGroupExpanded=false") && Arrays.equals(Arrays.copyOf(st(0x50, 72), 6), new int[] { 0, 8, 33, 57, 34, 0 }), st(0x50, 72)); send(0x74, 1); send(0x74, 3); ok("the inner one only", Arrays.equals(Arrays.copyOf(st(0x50, 72), 6), new int[] { 0, 24, 1, 9, 34, 0 }), st(0x50, 72)); send(0x74, 3); f.log.clear(); send(0x74, 0); send(0x74, 90); ok("a track is not folded", !logged("isGroupExpanded"), f.log);

        /* D is dragged into the group above it: Bitwig tells its parent only once the list was moved away and back */
        id.put("aaaa"); at.put(5); SequencerTest.run(600); f.log.clear(); id.put("bbbb"); at.put(6); SequencerTest.run(600); ok("another track: nothing has moved", !logged("scrollPosition=1") && !logged("scrollPosition=0"), f.log); at.put(3); SequencerTest.run(20); ok("tracks have moved: the list goes away", logged("scrollPosition=1"), f.log); f.find(tree.apply(0), "createParentTrack[0, 0]", "channelId").put("9999"); SequencerTest.run(50); ok("what it tells meanwhile does not count", st(0x50, 72)[0] == 0 && st(0x50, 72)[5] == 0); f.find(tree.apply(0), "createParentTrack[0, 0]", "channelId").put("root"); f.find(tree.apply(5), "createParentTrack[0, 0]", "channelId").put("8888"); SequencerTest.run(400); ok("and back", logged("scrollPosition=0") && st(0x50, 72)[5] == 2 && st(0x50, 72)[0] == 0, st(0x50, 72));
        f.log.clear(); SequencerTest.run(600); ok("then it rests", !logged("scrollPosition")); f.find(tree.apply(5), "createParentTrack[0, 0]", "channelId").put("root"); at.put(0); SequencerTest.run(500); id.put(""); SequencerTest.run(400);

        /* as version 0.11 has left it: by position. A and B had the same */
        saved.put("9=0;t0=3;c0=5;a0=2/4/1/50/0/0/0;t2=2;n0/-1/0=16;r0=4/d"); chords.put("0=3c"); scenes.put("0=100;0/-1/0/0/1=8192,0,16383"); table.put(""); go.accept(0); name.put("Old"); SequencerTest.run(400); ok("an old project reads as before", st(0x66, 17)[1] == 3 && st(0x6c, 0)[1] == 60, st(0x66, 17));
        go.accept(2); ok("also in a group", st(0x66, 17)[1] == 3); go.accept(5); ok("and after it", st(0x66, 17)[1] == 2); SequencerTest.run(1500); ok("reading writes nothing", "".equals(table.value) && ((String) saved.value).startsWith("9=0;t0=3"), table.value, saved.value);
        go.accept(2); send(0x2d, 17, 0, 1); SequencerTest.run(1500); go.accept(0); ok("two tracks with the same position no longer share", st(0x66, 17)[1] == 3, st(0x66, 17)); go.accept(2); ok("each has its own", st(0x66, 17)[1] == 1 && st(0x66, 29)[1] == 2 && st(0x6c, 0)[1] == 60, st(0x66, 17), st(0x66, 29));
        String numbers = (String) table.value; ok("their numbers are in the project", numbers.matches("aaaa=0;dddd=2;bbbb=\\d+;cccc=\\d+"), numbers); int b = Integer.parseInt(numbers.replaceAll(".*bbbb=(\\d+).*", "$1")); ok("with all that was there", b > 2 && ((String) saved.value).contains("t" + b + "=1") && ((String) saved.value).contains("n" + b + "/-1/0=16") && ((String) saved.value).contains("r" + b + "=4/d"), saved.value);
        send(0x3d, 1, 50); SequencerTest.run(1500); ok("chords too", ((String) chords.value).startsWith("0=3c;") && ((String) chords.value).contains(b + "=3c,32"), chords.value);
        at.put(7); SequencerTest.run(400); ok("a track that is moved keeps its own", st(0x66, 17)[1] == 1); id.put("eeee"); at.put(0); SequencerTest.run(400); ok("a new one has nothing, wherever it is", st(0x66, 17)[1] == 0 && st(0x6c, 0)[1] == 0, st(0x66, 17)); send(0x2d, 17, 0, 6); SequencerTest.run(700); String all = (String) table.value; ok("until it is given something", all.startsWith(numbers + ";eeee="), all);

        /* another project, and back: the numbers come before or after the rest */
        String s = (String) saved.value, c = (String) chords.value, p = (String) scenes.value; id.put("ffff"); saved.put("t0=4"); chords.put(""); scenes.put(""); name.put("Other"); table.put("ffff=0"); SequencerTest.run(600); ok("another project has its own numbers", st(0x66, 17)[1] == 4, st(0x66, 17));
        table.put(all); id.put("bbbb"); name.put("Old"); saved.put(s); chords.put(c); scenes.put(p); SequencerTest.run(600); ok("and back again", st(0x66, 17)[1] == 1 && st(0x6c, 0).length == 6, st(0x66, 17), st(0x6c, 0)); go.accept(0); ok("each with what it had", st(0x66, 17)[1] == 3 && st(0x6c, 0).length == 5, st(0x6c, 0));
        saved.put(""); chords.put(""); scenes.put(""); table.put(""); name.put("New"); SequencerTest.run(600); f.log.clear(); go.accept(2); send(0x2d, 17, 0, 2); SequencerTest.run(1500); go.accept(0); ok("in a new project they are never shared", st(0x66, 17)[1] == 0 && ((String) table.value).matches("bbbb=\\d+"), table.value); go.accept(2); send(0x2d, 17, 0, 0); SequencerTest.run(700); ok("nothing kept, no numbers", "".equals(table.value), table.value);
        go.accept(0); clips(); id.put(""); at.put(0); SequencerTest.run(400);
    }

    /** The clip screen: one clip of one track. Tracks as in numbers(): A, G (B, H (C)), D. */
    static void clips() {
        java.util.function.IntFunction<FakeBitwig.Node> t = i -> f.find(tracks, "getItemAt[" + i + "]", "clipLauncherSlotBank"); FakeBitwig.Node slots = f.find(track, "clipLauncherSlotBank");
        java.util.function.IntUnaryOperator first = r -> st(0x6e, r)[1]; for (int i = 0; i < 16; i++) for (int k = 0; k < 6; k++) { fire(t.apply(k), "addHasContentObserver", i, false); fire(t.apply(k), "addIsPlayingObserver", i, false); }
        SequencerTest.playing = false; SequencerTest.run(600); fire(t.apply(0), "addHasContentObserver", 0, true); SequencerTest.run(50); ok("no clip states while the screen is closed", st(0x6e, 0) == null);
        send(0x75, 0, 2, 5, 127); ok("four tracks, those in groups too", st(0x6e, 0).length == 17 && st(0x6e, 0)[0] == 0 && first.applyAsInt(0) == 1 && st(0x6e, 1)[0] == 2 && st(0x6e, 2)[0] == 5 && st(0x6e, 3) == null, st(0x6e, 0));
        String[] on = { "addHasContentObserver", "addIsPlayingObserver", "addIsPlaybackQueuedObserver", "addIsRecordingObserver", "addIsRecordingQueuedObserver", "addIsStopQueuedObserver" }; boolean each = true;
        for (int k = 0; k < 6; k++) { fire(t.apply(2), on[k], 15, true); SequencerTest.run(50); each &= st(0x6e, 1)[16] == 1 << k; fire(t.apply(2), on[k], 15, false); } ok("everything a clip can do", each);
        f.log.clear(); SequencerTest.chosen(0); send(0x76, 0, 0, 0); ok("a tap starts one clip, also while stopped", logged("getItemAt[0].clipLauncherSlotBank.launch[0]") && !logged("launchScene") && !logged("selectInMixer") && st(0x5e, 0)[0] == 0, f.log); ok("so Play is left alone", !(SequencerTest.launch() && logged("launchScene")), f.log);
        SequencerTest.playing = true; fire(t.apply(0), "addIsPlayingObserver", 0, true); f.log.clear(); send(0x76, 0, 0, 0); ok("a playing clip stops", logged("getItemAt[0].clipLauncherSlotBank.stop") && !logged("launch["), f.log); fire(t.apply(0), "addIsStopQueuedObserver", 0, true); f.log.clear(); send(0x76, 0, 0, 0); ok("or goes on after all", logged("launch[0]") && !logged(".stop"), f.log);
        fire(t.apply(0), "addIsStopQueuedObserver", 0, false); fire(t.apply(0), "addIsPlayingObserver", 0, false); f.log.clear(); send(0x76, 0, 0, 7); ok("an empty place is only shown", !logged("launch") && !logged(".stop") && st(0x5e, 0)[0] == 7, f.log);
        fire(t.apply(5), "addHasContentObserver", 3, true); f.log.clear(); send(0x76, 0, 5, 3); ok("a clip of another track: it is chosen", logged("getItemAt[5].clipLauncherSlotBank.launch[3]") && logged("getItemAt[5].selectInMixer") && logged("getItemAt[5].selectInEditor") && st(0x5e, 0)[0] == 7, f.log);
        fire(slots, "addIsPlayingObserver", 1, true); fire(t.apply(0), "addIsPlayingObserver", 1, true); SequencerTest.chosen(5); f.find(track, "channelId").put("dddd"); SequencerTest.run(600); ok("and its steps shown, not those of the clip that still plays", st(0x5e, 0)[0] == 3, st(0x5e, 0)); f.find(track, "channelId").put("aaaa"); SequencerTest.run(150); ok("not before the list names this track too", st(0x5e, 0)[0] == 3, st(0x5e, 0)); SequencerTest.chosen(0); SequencerTest.run(100); ok("only this once, and at once", st(0x5e, 0)[0] == 1, st(0x5e, 0)); SequencerTest.run(500); fire(slots, "addIsPlayingObserver", 1, false); fire(t.apply(0), "addIsPlayingObserver", 1, false);

        f.log.clear(); send(0x76, 1, 5, 3); ok("delete one clip", logged("deleteObjects") && !logged("launch"), f.log); f.log.clear(); send(0x76, 1, 5, 4); send(0x76, 1, 90, 0); send(0x76, 0, 1); send(0x76, 0, 0, 16); ok("nothing there, no such track, too short", f.log.isEmpty(), f.log);
        f.log.clear(); send(0x76, 2, 2, 1, 5, 3); ok("copy to another track", logged("getItemAt[2].clipLauncherSlotBank.getItemAt[1].replaceInsertionPoint.copySlotsOrScenes") && !logged("deleteObjects"), f.log); f.log.clear(); send(0x76, 2, 5, 3, 5, 3); send(0x76, 2, 2, 1, 5, 9); send(0x76, 2, 1, 1, 5, 3); ok("not on itself, not from an empty place, not to a group", f.log.isEmpty(), f.log);
        /* a group stands for its tracks: B has a clip in 0, C in 1, the track inside the inner group */
        fire(t.apply(1), "addHasContentObserver", 0, true); fire(t.apply(2), "addHasContentObserver", 0, true); fire(t.apply(4), "addHasContentObserver", 1, true); f.log.clear(); send(0x76, 2, 1, 1, 1, 0); ok("copy in a group: each of its tracks", logged("getItemAt[2].clipLauncherSlotBank.getItemAt[1].replaceInsertionPoint") && !logged("getItemAt[1].clipLauncherSlotBank.getItemAt[1].replace") && logged("deleteObjects"), f.log);
        f.log.clear(); send(0x76, 1, 1, 0); ok("delete in a group", logged("deleteObjects"), f.log); f.log.clear(); send(0x76, 0, 1, 0); ok("start a group", logged("getItemAt[1].clipLauncherSlotBank.launch[0]"), f.log);
        send(0x75, 127, 127, 127, 127); int was = first.applyAsInt(0); fire(t.apply(0), "addHasContentObserver", 0, false); SequencerTest.run(60); ok("quiet once it is closed", first.applyAsInt(0) == was); SequencerTest.playing = false; for (int i = 0; i < 6; i++) for (int k = 0; k < 4; k++) fire(t.apply(i), "addHasContentObserver", k, false); SequencerTest.run(100);
    }

    /** Recording into Bitwig's arranger. */
    static void arranger() {
        FakeBitwig.Node t = f.find(host, "createTransport"), rec = f.find(t, "isArrangerRecordEnabled"), over = f.find(t, "isClipLauncherOverdubEnabled"), active = f.find(t, "isLauncherActive"), at = f.find(t, "playPosition"), marker = f.find(t, "playStartPosition"); Object had = marker.value; boolean before = SequencerTest.playing;
        FakeBitwig.Node roll = f.find(t, "preRoll"); Object rolls = roll.value; roll.put("two_bars"); f.find(clip, "exists").put(true); for (int i = 0; i < 16; i++) fire(f.find(track, "clipLauncherSlotBank"), "addIsPlayingObserver", i, false); for (FakeBitwig.Node n : new FakeBitwig.Node[] { rec, over, active }) n.put(false); marker.put(16.0); at.put(16.0); SequencerTest.playing = false; send(0x25, 0); SequencerTest.run(300); ok("no recording", SequencerTest.arranger()[0] == 0, SequencerTest.arranger());
        f.log.clear(); send(0x79, 0); ok("recording starts, and Bitwig with it", rec.value.equals(true) && over.value.equals(true) && logged("createTransport.play") && !logged(".launch") && SequencerTest.arranger()[0] == 1, f.log);
        { int r = -1, p = -1; for (int i = 0; i < f.log.size(); i++) { if (f.log.get(i).contains("isArrangerRecordEnabled=true")) r = i; if (p < 0 && (f.log.get(i).contains(".launch") || f.log.get(i).contains("createTransport.play"))) p = i; } ok("recording first", r >= 0 && r < p, f.log); }
        SequencerTest.playing = true; SequencerTest.run(30); ok("the place before the count-in", SequencerTest.arranger()[1] == 0); at.put(8.1); SequencerTest.run(30); ok("eight beats before", SequencerTest.arranger()[1] == 8, SequencerTest.arranger()); at.put(12.0); SequencerTest.run(30); ok("four, and no clip yet", SequencerTest.arranger()[1] == 4 && !logged(".launch"), f.log); at.put(15.3); SequencerTest.run(30); ok("one: the clip starts on the next beat", SequencerTest.arranger()[1] == 1 && logged("launchWithOptions[1/4, default]"), f.log); f.log.clear(); at.put(15.9); SequencerTest.run(30); ok("once", !logged(".launch")); at.put(16.02); SequencerTest.run(30); ok("then it records", SequencerTest.arranger()[1] == 0); at.put(2.0); SequencerTest.run(30); ok("a jump back later is no count-in", SequencerTest.arranger()[1] == 0);
        send(0x79, 0); SequencerTest.playing = false; SequencerTest.run(60); roll.put("none"); f.log.clear(); send(0x79, 0); ok("without a count-in the clip starts everything", logged(".launch") && !logged("launchWithOptions") && !logged("createTransport.play"), f.log); SequencerTest.playing = true; SequencerTest.run(60);
        send(0x25, 1); head(3); SequencerTest.run(30); f.log.clear(); send(0x26, 1, 71, 90); SequencerTest.run(60); send(0x26, 0, 71, 0); SequencerTest.run(200); ok("Bitwig writes what is played, not Bitlock", !logged("setStep") && note(3, 71) == null && note(4, 71) == null, f.log);
        active.put(true); ok("clips play", SequencerTest.arranger()[0] == 3, SequencerTest.arranger()); SequencerTest.playing = false; SequencerTest.run(60); ok("stop ends the recording, and overdub is as before", rec.value.equals(false) && over.value.equals(false) && SequencerTest.arranger()[0] == 2, SequencerTest.arranger());
        f.log.clear(); send(0x79, 1); ok("back to the arranger, which starts", logged("returnToArrangement") && logged("createTransport.play") && !logged(".launch"), f.log); SequencerTest.playing = true; f.log.clear(); send(0x79, 1); ok("while it plays it only changes over", logged("returnToArrangement") && !logged("createTransport.play"), f.log);
        over.put(true); f.log.clear(); send(0x79, 0); ok("into a running song, without a start", rec.value.equals(true) && !logged("createTransport.play") && !logged(".launch"), f.log); at.put(20.0); SequencerTest.run(900); at.put(9.0); SequencerTest.run(30); ok("no count-in", SequencerTest.arranger()[1] == 0); send(0x79, 0); ok("off again, it plays on, and overdub stays as it was", rec.value.equals(false) && over.value.equals(true) && !logged("createTransport.stop"));
        over.put(false); rec.put(true); SequencerTest.run(60); ok("switched on in Bitwig: overdub is not ours", over.value.equals(false) && (SequencerTest.arranger()[0] & 1) == 1); send(0x79, 0); ok("Move ends that too", rec.value.equals(false)); send(0x79, 0); ok("on", over.value.equals(true)); rec.put(false); SequencerTest.run(60); ok("ended in Bitwig: overdub goes too", over.value.equals(false) && (SequencerTest.arranger()[0] & 1) == 0);
        roll.put(rolls); SequencerTest.playing = before; send(0x25, 0); active.put(false); marker.put(had); SequencerTest.run(300);
    }

    /** Clips of more than 64 steps, steps of another length, and where a clip begins and ends. */
    static void longClips() {
        FakeBitwig.Node len = f.find(clip, "getLoopLength"), from = f.find(clip, "getLoopStart"), play = f.find(clip, "getPlayStart"), stop = f.find(clip, "getPlayStop"), docs = (FakeBitwig.Node) host.kids.get("getDocumentState"), saved = f.find(docs, "getStringSetting[Settings, Bitlock, 4000, ]"); double was = (double) len.value; send(0x2d, 17, 0, 0);
        for (int key : new ArrayList<>(f.notes.keySet())) f.notes.remove(key); f.find(clip, "exists").put(true); SequencerTest.run(1200); f.notes.clear(); send(0x18, 0, 1); ok("128 steps", (double) len.value == 32 && st(0x53, 0)[1] == 0 && st(0x53, 0)[3] == 1 && st(0x53, 0)[6] == 0, st(0x53, 0)); send(0x18, 127, 7); ok("256 at most", (double) len.value == 64 && st(0x53, 0)[3] == 2);
        send(0x13, 5, 1, 60, 100); send(0x77, 1); ok("the next 64 are empty", st(0x53, 0)[6] == 1 && flag(5) == 0, st(0x53, 0)); send(0x13, 5, 1, 62, 100); ok("a trig there", note(69, 62) != null && note(5, 62) == null && flag(5) == 1); send(0x12, 5); ok("held there", st(0x5a, 0)[0] == 5 && st(0x5a, 0)[2] == 62, st(0x5a, 0));
        Object p0 = f.find(rc, "getParameter[0]").proxy; send(0x17, 0); send(0x15, 0, 0, 80, 0, 48, 5); ok("locks", note(69, 62).mod.containsKey(p0) && !note(5, 60).mod.containsKey(p0) && flag(5) == 3, st(0x54, 0)); send(0x14, 0, 0, 64, 48, 5, 7); ok("fields, on an empty step too", Math.abs(note(69, 62).vel - 64 / 127.0) < .01 && note(71, 48) != null && note(7, 48) == null);
        send(0x1b, 5); send(0x77, 0); ok("back: held steps are let go", st(0x5a, 0)[0] == 127 && flag(5) == 1); send(0x1c, 9); ok("copied from one part to another", note(9, 62) != null && note(9, 62).mod.containsKey(p0)); send(0x3e, 1, 9); ok("mute", note(9, 62).muted && !note(69, 62).muted && (flag(9) & 4) == 4); send(0x1a, 0, 0); ok("clearing a knob's locks reaches the whole clip", note(69, 62).mod.isEmpty() && note(9, 62).mod.isEmpty());
        send(0x77, 9); ok("not past the last", st(0x53, 0)[6] == 3, st(0x53, 0)); head(200); SequencerTest.run(30); ok("the playhead, here", st(0x55, 0)[0] == 8 && st(0x55, 0)[1] == 3, st(0x55, 0)); send(0x77, 0); ok("and elsewhere", st(0x55, 0)[0] == 127 && st(0x55, 0)[1] == 3, st(0x55, 0));
        SequencerTest.playing = true; send(0x25, 1); head(199); SequencerTest.run(20); head(200); send(0x26, 1, 64, 90); SequencerTest.run(60); ok("played where the clip is, not where Move looks", note(200, 64) != null, f.notes.keySet().stream().map(k -> k / 2048).toList()); send(0x26, 0, 64, 0); send(0x25, 0); SequencerTest.playing = false; head(-1);

        /* where it begins and ends */
        send(0x2d, 42, 0, 16); ok("length by knob", (double) len.value == 4 && st(0x53, 0)[1] == 16 && st(0x66, 42)[1] == 16); send(0x2d, 41, 0, 8); ok("the loop moves, as long as before", (double) from.value == 2 && (double) len.value == 4 && st(0x53, 0)[1] == 24 && st(0x53, 0)[5] == 8 && st(0x66, 42)[1] == 16, st(0x53, 0)); { Object playWas = play.value, loopWas = from.value; play.put(2.0); send(0x2d, 41, 0, 12); ok("a play start at its start goes along", (double) from.value == 3 && (double) play.value == 3, play.value); play.put(1.0); send(0x2d, 41, 0, 8); ok("another one stays", (double) play.value == 1); play.put(playWas); from.put(loopWas); SequencerTest.run(60); } send(0x18, 20); ok("Loop + step sets its end", (double) len.value == 3 && (double) from.value == 2);
        send(0x2d, 43, 0, 4); ok("play start", (double) play.value == 1 && st(0x53, 0)[10] == 4 && st(0x66, 43)[1] == 4, st(0x53, 0)); stop.put(8.0); send(0x2d, 44, 0, 0); ok("no loop: from play start to stop", !(boolean) f.find(clip, "isLoopEnabled").value && st(0x53, 0)[8] == 0 && st(0x53, 0)[5] == 4 && st(0x53, 0)[1] == 32, st(0x53, 0)); send(0x18, 16); ok("and its end", (double) stop.value == 4 && (double) len.value == 3); send(0x2d, 42, 0, 8); ok("by knob", (double) stop.value == 3); send(0x2d, 41, 0, 99); ok("never empty", (double) play.value == 2.75, play.value);
        send(0x2d, 44, 0, 1); send(0x2d, 43, 0, 0); send(0x2d, 41, 0, 0); f.log.clear(); send(0x78, 65); send(0x78, 52); ok("transpose", logged("transpose[1]") && logged("transpose[-12]"), f.log); send(0x2d, 17, 0, 1); f.log.clear(); send(0x78, 65); ok("not drums", !logged("transpose"), f.log); send(0x2d, 17, 0, 0);

        /* steps of another length: Bitwig sends the notes again, at new places */
        f.notes.clear(); send(0x18, 16); send(0x13, 2, 1, 60, 100); send(0x77, 1); f.log.clear(); send(0x2d, 45, 0, 3); ok("thirty-seconds: twice as many steps", logged("setStepSize[0.125]") && st(0x53, 0)[1] == 32 && st(0x53, 0)[7] == 3 && st(0x53, 0)[6] == 0 && st(0x66, 45)[1] == 3, st(0x53, 0), f.log);
        f.notes.put(FakeBitwig.id(0, 4, 60), f.notes.remove(FakeBitwig.id(0, 2, 60))); fire4(4, 60); SequencerTest.run(300); ok("a note that has moved is not left behind", flag(4) == 1 && flag(2) == 0, st(0x54, 0)); send(0x13, 6, 1, 60, 100); ok("a new one is as long as a step", note(6, 60).dur == .125); send(0x14, 1, 1, 72, 48, 6); ok("two steps", note(6, 60).dur == .25 && st(0x5a, 0)[0] == 127);
        SequencerTest.run(700); ok("kept with the track", ((String) saved.value).contains("g") && ((String) saved.value).matches(".*\\bg-?\\d+=3.*"), saved.value); send(0x2d, 45, 0, 9); ok("no such length", st(0x66, 45)[1] == 3); f.log.clear(); send(0x2d, 17, 0, 4); ok("Trigger mode: sixteenths", logged("setStepSize[0.25]") && st(0x53, 0)[7] == 2 && st(0x53, 0)[1] == 16, st(0x53, 0)); send(0x2d, 17, 0, 0); ok("and back", st(0x53, 0)[7] == 3 && st(0x53, 0)[1] == 32); send(0x2d, 45, 0, 5); ok("triplets", st(0x53, 0)[1] == 24, st(0x53, 0)); send(0x2d, 45, 0, 2);
        f.notes.clear(); len.put(was); SequencerTest.run(700);
    }
    static void fire4(int x, int note) { f.changed(FakeBitwig.id(0, x, note)); }

    /** The mode MONO as "note length", in steps, with ' for an accent and *n for hits. */
    static String line() {
        StringJoiner j = new StringJoiner(" ");
        for (int x = 0; x < 16; x++) for (int y : on(x)) { FakeBitwig.Note n = note(x, y); j.add(x + ":" + y + (n.vel > .95 ? "'" : "") + (n.dur == .25 ? "" : "/" + Math.round(n.dur * 400) / 100.0) + (n.repOn && n.count > 0 ? "*" + (n.count + 1) : "")); }
        return j.toString();
    }
    static void is(String what, String want) { ok(what, line().equals(want) && f.log.stream().noneMatch(s -> s.startsWith("CLASH") || s.startsWith("LOST")), line(), f.log.stream().filter(s -> s.startsWith("CLASH") || s.startsWith("LOST")).toList()); }
    /** What Move is told: for each step its note, - for held, ^ for tied, and the switches. */
    static String told(int to) {
        StringJoiner j = new StringJoiner(" "); int[] d = st(0x54, 0);
        for (int x = 0; x < to; x++) { int b = d[x], n = d[16 + x], h = d[32 + x]; j.add((b & 1) == 0 ? (b & 16) != 0 ? "-" + n : "." : ((b & 16) != 0 ? "^" : "") + n + ((b & 8) != 0 ? "a" : "") + ((b & 32) != 0 ? "s" : "") + ((b & 64) != 0 ? "+" : "") + (h > 1 ? "r" + h : "")); }
        return j.toString();
    }
    static void blank() { for (int key : new ArrayList<>(f.notes.keySet())) { f.notes.remove(key); f.touch(key); } SequencerTest.run(300); f.log.clear(); }

    /** The mode Mono: ties, and what Bitwig does not allow. */
    static void mono() {
        final int LINE = 0x7b, WRITE = 0, ACC = 1, TIE = 2, SHORT = 3, ROLL = 4, MOVE = 5, TURN = 6, DICE = 7, BACK = 8;
        FakeBitwig.Node tr = f.find(host, "createTransport"), root = f.find(tr, "rootKey", "value"), scale = f.find(tr, "scale", "value"); double rootWas = root.raw, scaleWas = scale.raw, playWas = SequencerTest.playing ? 1 : 0;
        SequencerTest.playing = false; send(0x2d, 17, 0, 0); f.find(clip, "getLoopStart").put(0.0); f.find(clip, "getLoopLength").put(4.0); f.find(clip, "getPlayStart").put(0.0); blank(); Object p0 = f.find(rc, "getParameter[0]").proxy; send(0x17, first(0));
        ok("the other modes hear of notes only", st(0x54, 0).length == 16, st(0x54, 0)); send(0x3a, 60, 64, 67); send(0x2d, 17, 0, 7); SequencerTest.run(600); ok("this one of the line", st(0x54, 0).length == 48 && st(0x54, 3).length == 48); f.strict = true;
        for (int lag : new int[] { 1, 4 }) {
            f.lag = lag; String slow = lag > 1 ? " (slow)" : ""; Runnable more = () -> SequencerTest.run(200 * lag);
            send(0x13, 0, 1, 60, 90); more.run(); is("a tap is one note, never a chord" + slow, "0:60");
            send(LINE, WRITE, 62, 90, 1, 1, 1); more.run(); is("tied to the one before" + slow, "0:60/1.1 1:62"); ok("Move knows" + slow, told(4).equals("60 ^62 . ."), told(4));
            send(LINE, WRITE, 62, 90, 1, 1, 2); more.run(); is("the same note tied is one long note" + slow, "0:60/1.1 1:62/2.0"); ok("a held step" + slow, told(4).equals("60 ^62 -62 ."), told(4));
            send(LINE, TIE, 2, 3); more.run(); is("held on" + slow, "0:60/1.1 1:62/3.0"); send(LINE, WRITE, 65, 127, 2, 3, 3); more.run(); is("a note takes its step from a held one, with accent, short and roll" + slow, "0:60/1.1 1:62/2.0 3:65'/0.25*3"); ok("all of it on Move" + slow, told(5).equals("60 ^62 -62 65asr3 ."), told(5));
            send(0x15, 0, 0, 80, 0, 60, 3); send(LINE, WRITE, 64, 90, 0, 1, 3); more.run(); is("written again" + slow, "0:60/1.1 1:62/2.0 3:64"); ok("which keeps its lock" + slow, note(3, 64).mod.containsKey(p0) && !note(3, 64).repOn);
            send(LINE, WRITE, 62, 90, 1, 1, 4); more.run(); send(LINE, WRITE, 62, 90, 0, 1, 2); more.run(); is("the same note again without a tie" + slow, "0:60/1.1 1:62 2:62 3:64/1.1 4:62");
            send(LINE, TIE, 1, 2); more.run(); is("tied then: one note" + slow, "0:60/1.1 1:62/2.0 3:64/1.1 4:62"); send(LINE, TIE, 1, 3); more.run(); is("and that into the next" + slow, "0:60/1.1 1:62/2.1 3:64/1.1 4:62"); ok("ties all the way" + slow, told(5).equals("60 ^62 -62 ^64 ^62"), told(5));
            send(LINE, TIE, 0, 1, 3); more.run(); is("ties off" + slow, "0:60 1:62/2.0 3:64/1.1 4:62"); send(LINE, TIE, 1, 0); more.run(); is("nothing before the first step" + slow, "0:60 1:62/2.0 3:64/1.1 4:62"); send(LINE, TIE, 1, 7); more.run(); is("a tie on an empty step holds up to there" + slow, "0:60 1:62/2.0 3:64/1.1 4:62/4.0"); ok("on Move" + slow, told(9).equals("60 62 -62 64 ^62 -62 -62 -62 ."), told(9));
            send(LINE, TIE, 0, 6); more.run(); is("no longer" + slow, "0:60 1:62/2.0 3:64/1.1 4:62/2.0"); send(LINE, ACC, 127, 0, 3, 9); send(LINE, SHORT, 1, 0, 3); send(LINE, ROLL, 4, 1); more.run(); is("switches, not on empty steps" + slow, "0:60'/0.25 1:62/2.0*4 3:64'/0.25 4:62/2.0"); send(LINE, ACC, 90, 0, 3); send(LINE, SHORT, 0, 0, 3); send(LINE, ROLL, 1, 1); more.run(); is("off" + slow, "0:60 1:62/2.0 3:64 4:62/2.0"); ok("nothing left of them on Move" + slow, told(6).equals("60 62 -62 64 62 -62"), told(6));

            /* onto the neighbour's pitch and past it */
            send(LINE, TIE, 1, 3, 4); more.run(); is("tied on both sides" + slow, "0:60 1:62/2.1 3:64/1.1 4:62/2.0"); send(LINE, MOVE, 63, 3); more.run(); is("half a step down" + slow, "0:60 1:62/2.1 3:63/1.1 4:62/2.0"); send(LINE, MOVE, 63, 3); more.run(); is("the same as both: no ties" + slow, "0:60 1:62/2.0 3:62 4:62/2.0"); send(LINE, MOVE, 63, 3); more.run(); is("past them they are back" + slow, "0:60 1:62/2.1 3:61/1.1 4:62/2.0");
            send(LINE, MOVE, 76, 3); more.run(); is("an octave" + slow, "0:60 1:62/2.1 3:73/1.1 4:62/2.0"); ok("the lock went along" + slow, note(3, 73).mod.containsKey(p0)); SequencerTest.send(LINE, MOVE, 52, 3); for (int i = 0; i < 11; i++) SequencerTest.send(LINE, MOVE, 65, 1); more.run(); more.run(); more.run(); more.run(); is("fast taps, one after another" + slow, "0:60 1:73/2.1 3:61/1.1 4:62/2.0");
            send(LINE, WRITE, 61, 0, 4, 0, 1); more.run(); is("a pad on a held step: only the pitch, and equal notes part" + slow, "0:60 1:61/2.0 3:61/1.1 4:62/2.0"); send(LINE, WRITE, 62, 90, 4, 1, 1, 9); more.run(); is("on an empty one a new note" + slow, "0:60 1:62/2.1 3:61/1.1 4:62/2.0 9:62");

            /* turn and dice */
            String was = line(); var lock = note(3, 61).mod.get(p0); send(LINE, TURN, 65); more.run(); is("one step on" + slow, "1:60 2:62/2.1 4:61/1.1 5:62/2.0 10:62"); send(LINE, TURN, 63); more.run(); is("and back" + slow, was); for (int i = 0; i < 16; i++) SequencerTest.send(LINE, TURN, 65); SequencerTest.run(2500 * lag); is("all the way round nothing is lost" + slow, was); ok("with its lock" + slow, lock.equals(note(3, 61).mod.get(p0)));
            for (int i = 0; i < 11; i++) SequencerTest.send(LINE, TURN, 65); SequencerTest.run(2000 * lag); is("held over the end" + slow, "4:62 11:60 12:62/2.1 14:61/1.1 15:62/2.0"); ok("the loop cuts it" + slow, told(2).equals(". ."), told(2)); send(LINE, WRITE, 62, 90, 0, 1, 0); send(LINE, TURN, 65); more.run(); is("an equal note after it: it ends there" + slow, "0:62 1:62 5:62 12:60 13:62/2.1 15:61/1.1");
            was = line(); String rhythm = was.replaceAll(":\\d+", ""); send(LINE, DICE, 45, 3, 77); more.run(); String thrown = line(); ok("new notes, same rhythm" + slow, !thrown.equals(was) && thrown.replaceAll(":\\d+", "").equals(rhythm) && f.log.stream().noneMatch(s -> s.startsWith("CLASH")), was, thrown, f.log); send(LINE, BACK, 0); more.run(); is("the notes before" + slow, was); send(LINE, BACK, 0); more.run(); is("and those again" + slow, thrown); blank();
        }
        f.lag = 1;
        /* only the notes of the key */
        root.raw(9); scale.raw(0b10110101101); SequencerTest.run(50); send(0x2d, 15, 0, 1); send(LINE, WRITE, 57, 90, 0, 1, 0); send(LINE, WRITE, 60, 90, 0, 1, 1); send(LINE, MOVE, 65, 0, 1); is("in A minor", "0:59 1:62"); send(LINE, MOVE, 63, 0, 1); send(LINE, MOVE, 63, 0, 1); is("down", "0:55 1:59"); send(LINE, MOVE, 52, 0); is("octaves as they are", "0:43 1:59"); for (int i = 0; i < 40; i++) SequencerTest.send(LINE, MOVE, 52, 0); SequencerTest.run(600); is("not below the lowest note", "0:7 1:59");
        for (int x = 0; x < 16; x++) SequencerTest.send(LINE, WRITE, 57, 90, 0, 1, x); SequencerTest.run(900); boolean key = true, many = false; for (int i = 0; i < 30; i++) { send(LINE, DICE, 45, i, 9); SequencerTest.run(100); Set<Integer> all = new HashSet<>(); for (int x = 0; x < 16; x++) for (int y : on(x)) { all.add(y); key &= y >= 45 && y <= 69 && (0b10110101101 >> (y - 9) % 12 & 1) == 1; } many |= all.size() > 5; } ok("dice stays in the key", key && many, line()); send(0x2d, 15, 0, 0); blank();
        /* changed by hand in Bitwig, which is not reported */
        send(LINE, WRITE, 57, 90, 0, 1, 0); SequencerTest.run(900); note(0, 57).vel = 1; note(0, 57).repOn = true; note(0, 57).count = 2; SequencerTest.run(600); ok("Move sees it soon", told(1).equals("57ar3"), told(1)); blank();
        /* what other modes have written */
        for (int y : new int[] { 60, 64, 67 }) f.notes.put(FakeBitwig.id(0, 2, y), new FakeBitwig.Note()); for (int y : new int[] { 60, 64, 67 }) { note(2, y).dur = .25; note(2, y).vel = .8; f.touch(FakeBitwig.id(0, 2, y)); } SequencerTest.run(100); ok("a chord is marked", told(3).equals(". . 60+"), told(3)); send(LINE, MOVE, 65, 2); send(LINE, ACC, 127, 2); send(LINE, WRITE, 65, 90, 1, 1, 3); is("the switches leave it whole", "2:61'/1.1 2:65' 2:68'/1.1 3:65"); send(LINE, WRITE, 50, 0, 4, 0, 2); is("a pad makes it one note", "2:50'/1.1 3:65");
        note(3, 65).muted = true; f.touch(FakeBitwig.id(0, 3, 65)); send(LINE, TIE, 1, 5); ok("a muted note holds nothing", told(6).equals(". . 50a ^65 . ."), told(6)); blank();
        /* the loop begins later */
        f.find(clip, "getLoopStart").put(1.0); f.find(clip, "getLoopLength").put(2.0); SequencerTest.run(300); send(LINE, WRITE, 50, 90, 0, 1, 3); send(LINE, WRITE, 52, 90, 1, 1, 4); is("no tie into its first step", "3:50 4:52"); send(LINE, WRITE, 53, 90, 1, 1, 11); is("inside it", "3:50 4:52/7.1 11:53"); send(LINE, TURN, 65); SequencerTest.run(200); is("only the loop turns", "3:50 4:53 5:52/7.1"); ok("Move: held to its end", told(14).equals(". . . 50 53 52 -52 -52 -52 -52 -52 -52 . ."), told(14)); f.find(clip, "getLoopStart").put(0.0); f.find(clip, "getLoopLength").put(4.0); blank();
        /* taps on steps, the generator, 256 steps */
        send(LINE, WRITE, 50, 90, 0, 1, 0); send(LINE, TIE, 1, 5); send(0x13, 3, 1, 52, 90); is("a tap in a held note: the rest goes on from there", "0:50/3.0 3:52/3.0"); send(0x13, 3, 0, 0, 0); is("and off", "0:50/3.0"); send(LINE, WRITE, 52, 90, 1, 1, 3); send(0x13, 3, 0, 0, 0); is("no tie into nothing", "0:50/3.0"); send(0x2d, 17, 0, 2); SequencerTest.run(300); ok("short messages again", st(0x54, 0).length == 16 && flag(0) == 1 && flag(1) == 0, st(0x54, 0)); send(0x2d, 17, 0, 7); blank();
        f.find(clip, "getLoopLength").put(64.0); SequencerTest.run(200); send(0x77, 3); send(LINE, WRITE, 50, 90, 0, 1, 63); send(0x77, 0); send(LINE, WRITE, 51, 90, 0, 1, 0); send(LINE, TURN, 65); SequencerTest.run(300); ok("a clip of 256 steps turns too", note(0, 50) != null && note(1, 51) != null && f.notes.size() == 2, f.notes.keySet()); send(LINE, TURN, 63); SequencerTest.run(300); ok("back", note(255, 50) != null && note(0, 51) != null && f.notes.size() == 2, f.notes.keySet()); f.find(clip, "getLoopLength").put(4.0); blank();
        /* played while it runs: 120 ms a step */
        SequencerTest.playing = true; send(0x25, 1); java.util.function.IntConsumer go = x -> { head(x); SequencerTest.run(120); }; for (int x = 0; x < 3; x++) go.accept(x);
        head(3); SequencerTest.run(20); SequencerTest.send(0x26, 1, 60, 90, 0, 1); SequencerTest.run(100); go.accept(4); head(5); SequencerTest.run(20); SequencerTest.send(0x26, 1, 64, 127, 0, 1); SequencerTest.run(30); SequencerTest.send(0x26, 0, 60, 0); SequencerTest.run(70); is("played over the next: tied", "3:60/2.1 5:64'"); go.accept(6); go.accept(7); SequencerTest.send(0x26, 0, 64, 0); SequencerTest.run(50); is("held as long as the pad", "3:60/2.1 5:64'/3.0");
        go.accept(8); head(9); SequencerTest.run(20); SequencerTest.send(0x26, 1, 65, 90, 2, 3); SequencerTest.run(40); SequencerTest.send(0x26, 0, 65, 0); SequencerTest.run(60); is("with what is held on Move", "3:60/2.1 5:64'/3.0 9:65/0.25*3"); for (int x = 10; x < 16; x++) go.accept(x); head(0); for (int x = 0; x < 4; x++) go.accept(x); head(4); SequencerTest.run(20); SequencerTest.send(0x26, 1, 67, 90, 0, 1); SequencerTest.run(60); SequencerTest.send(0x26, 0, 67, 0); SequencerTest.run(40); is("in the next round: one note at a time", "3:60 4:67/1.1 5:64'/3.0 9:65/0.25*3".replace("4:67/1.1", line().contains("4:67/1.1") ? "4:67/1.1" : "4:67"));
        send(0x2d, 2, 0, 1); head(5); SequencerTest.run(20); SequencerTest.send(0x26, 1, 64, 90, 0, 1); SequencerTest.run(60); SequencerTest.send(0x26, 0, 64, 0); SequencerTest.run(40); ok("the same note again, with old notes to be erased", note(5, 64) != null, line()); for (int x = 6; x < 12; x++) go.accept(x); is("those that follow go", line().replaceAll(" 9:.*", "")); send(0x2d, 2, 0, 0); send(0x25, 0); SequencerTest.playing = false; head(-1); blank();

        /* many random gestures: never two equal notes over each other, one note on a step, and Move draws what is there */
        Random r = new Random(5); for (int round = 0; round < 1500; round++) {
            int x = r.nextInt(16), z = r.nextInt(16), n = 60 + r.nextInt(4), k = r.nextInt(12); f.lag = 1 + round / 500;
            switch (k) { case 0, 1, 2 -> SequencerTest.send(LINE, WRITE, n, r.nextBoolean() ? 127 : 90, r.nextInt(4), 1 + r.nextInt(4), x); case 3 -> SequencerTest.send(LINE, WRITE, n, 90, 4, 1, x, z); case 4, 5 -> SequencerTest.send(LINE, TIE, 1 + r.nextInt(2), x); case 6 -> SequencerTest.send(LINE, TIE, 0, x, z); case 7 -> SequencerTest.send(LINE, SHORT, r.nextInt(2), x);
                case 8, 9 -> SequencerTest.send(LINE, MOVE, r.nextBoolean() ? 63 : 65, x, z); case 10 -> SequencerTest.send(LINE, TURN, r.nextBoolean() ? 63 : 65); default -> { if (r.nextInt(3) == 0) SequencerTest.send(LINE, r.nextBoolean() ? DICE : BACK, 60, r.nextInt(128), r.nextInt(128)); else SequencerTest.send(0x13, x, r.nextInt(2), n, 90); } }
            if (r.nextInt(3) > 0) SequencerTest.run(r.nextInt(60)); if (round % 10 < 9) continue;
            SequencerTest.run(4000); boolean one = true; for (int i = 0; i < 16; i++) one &= on(i).size() < 2; boolean trouble = f.log.stream().anyMatch(s -> s.startsWith("CLASH") || s.startsWith("LOST")); if (!one || trouble || f.notes.keySet().stream().anyMatch(i -> i / 2048 > 15)) ok("random gestures, round " + round, false, line());
            double reach = 0; int voice = 0; StringJoiner want = new StringJoiner(" "); for (int i = 0; i < 16; i++) { List<Integer> l = on(i); if (l.isEmpty()) { want.add(reach > i + .5 ? "-" + voice : "."); continue; } voice = l.get(0); FakeBitwig.Note q = note(i, voice); int hits = q.repOn ? q.count + 1 : 1; want.add((reach > i + .01 ? "^" : "") + voice + (q.vel > .95 ? "a" : "") + (q.dur < .1 ? "s" : "") + (hits > 1 ? "r" + hits : "")); reach = Math.max(reach, i + q.dur * 4); }
            if (!told(16).equals(want.toString())) ok("Move has the line, round " + round, false, told(16), want.toString());
        }
        ok("1500 random gestures: nothing damaged, and Move has the line as it is", true);
        f.lag = 1; f.strict = false; blank(); send(0x2d, 17, 0, 0); root.raw(rootWas); scale.raw(scaleWas); SequencerTest.playing = playWas > 0; f.log.clear(); SequencerTest.run(300);
    }

    static int flag(int x) { return st(0x54, x / 16)[x % 16]; }

    public static void main(String[] a) {
        host = f.make(ControllerHost.class, "host"); track = f.make(CursorTrack.class, "track");
        SequencerTest.boot(host.proxy, track.proxy, (tracks = f.make(TrackBank.class, "tracks")).proxy, f::settle);
        clip = (FakeBitwig.Node) track.kids.entrySet().stream().filter(e -> e.getKey().startsWith("createLauncherCursorClip")).findFirst().get().getValue();
        FakeBitwig.Node bank = (FakeBitwig.Node) track.kids.entrySet().stream().filter(e -> e.getKey().equals("createDeviceBank[6]")).findFirst().get().getValue();
        dev = f.find(bank, "getItemAt[0]");
        ok("starts on the mix page", st(0x56, 0)[1] == 2 && st(0x56, 0)[2] == 6 && st(0x56, 0)[4] == 7, st(0x56, 0));
        set(track, SettableBooleanValue.class, "canHoldNoteData", true);
        f.find(clip, "getLoopLength").put(4.0); f.find(clip, "isLoopEnabled").put(true);

        send(0x13, 2, 1, 60, 100);
        ok("first trig makes a clip", f.log.stream().anyMatch(s -> s.startsWith("createEmptyClip[0, 4]")) && f.notes.isEmpty(), f.notes);
        f.find(clip, "exists").put(true); SequencerTest.run(200);
        ok("and is placed when the clip is there", note(2, 60) != null && flag(2) == 1);
        ok("clip length", Arrays.equals(st(0x53, 0), new int[] { 1, 16, 1, 0, 0, 0, 0, 2, 1, 0, 0 }), st(0x53, 0));

        f.find(dev, "name").put("Polysynth"); f.find(dev, "exists").put(true);
        for (var e : dev.kids.entrySet()) if (e.getKey().startsWith("createCursorRemoteControlsPage")) { FakeBitwig.Node r = (FakeBitwig.Node) e.getValue(); if (!e.getKey().contains("_0,")) continue; rc = r; f.find(r, "pageNames").put(new String[] { "Filter" }); f.find(r, "selectedPageIndex").put(0);
            for (int k = 0; k < 2; k++) { FakeBitwig.Node p = f.find(r, "getParameter[" + k + "]"); f.find(p, "exists").put(true); f.find(p, "name").put("Knob" + k); f.find(p, "value").put(0.5); } }
        SequencerTest.run(300);
        ok("device page comes first", st(0x56, 0)[0] == 0 && st(0x56, 0)[1] == 3 && st(0x57, 0)[0] == 1, st(0x56, 0));
        Object p0 = f.find(rc, "getParameter[0]").proxy;

        send(0x12, 2); ok("held step detail", st(0x5a, 0)[0] == 2 && st(0x5a, 0)[1] == 1 && st(0x5a, 0)[2] == 60 && st(0x5a, 0)[8] == 100, st(0x5a, 0));
        send(0x15, 0, 0, 80, 0, 48, 2); ok("lock on a trig", Math.abs(note(2, 60).mod.get(p0) - .25) < .001 && flag(2) == 3);
        ok("held lock reported", st(0x5b, 0)[2] == 1 && st(0x5b, 0)[4] == 80, st(0x5b, 0)); ok("lock map", st(0x59, 0)[0] == 4, st(0x59, 0));
        send(0x15, 0, 0, 80, 0, 48, 6); ok("lock on an empty step makes a trig", note(6, 48) != null && note(6, 48).mod.containsKey(p0) && flag(6) == 3);
        send(0x15, 0, 1, 90, 0, 48, 2, 6, 9); ok("lock on three steps", note(2, 60).mod.size() == 2 && note(6, 48).mod.size() == 2 && note(9, 48).mod.size() == 1);
        send(0x14, 2, 0, 50, 48, 2); ok("chance", note(2, 60).chance == .5 && note(2, 60).chanceOn && st(0x5a, 0)[9] == 50);
        send(0x14, 3, 0, 9, 48, 2); ok("1:2", note(2, 60).recOn && note(2, 60).len == 2 && note(2, 60).mask == 1 && st(0x5a, 0)[10] == 9);
        send(0x14, 3, 0, 7, 48, 2); ok("fill", !note(2, 60).recOn && note(2, 60).occOn && st(0x5a, 0)[10] == 7);
        send(0x14, 3, 0, 0, 48, 2); ok("always", !note(2, 60).occOn && st(0x5a, 0)[10] == 0);
        send(0x14, 5, 0, 4, 48, 2); ok("retrig: 4 hits are 3 cuts in Bitwig", note(2, 60).repOn && note(2, 60).count == 3 && st(0x5a, 0)[12] == 4); send(0x14, 5, 0, 1, 48, 2); ok("off", !note(2, 60).repOn && st(0x5a, 0)[12] == 1); send(0x14, 5, 0, 8, 48, 2); ok("8 at most", note(2, 60).count == 7 && st(0x5a, 0)[12] == 8); note(2, 60).count = 0; f.touch(FakeBitwig.id(0, 2, 60)); SequencerTest.run(50); ok("a new note says yes and 0: it is struck once", st(0x5a, 0)[12] == 1); send(0x14, 5, 0, 4, 48, 2);
        send(0x14, 4, 0, 30, 48, 2); ok("microtiming", Math.abs(note(2, 60).offset + .2) < 1e-9 && st(0x5a, 0)[11] == 30);
        send(0x14, 1, 3, 16, 48, 2); ok("length", note(2, 60).dur == 1.0);
        send(0x14, 7, 0, 71, 48, 2); ok("transpose", note(2, 60).transpose == 7);
        send(0x19, 0, 64, 90, 2); ok("new pitch keeps the locks", note(2, 60) == null && note(2, 64).mod.size() == 2 && note(2, 64).count == 3);
        send(0x19, 1, 67, 90, 2); ok("chord note gets them too", note(2, 64) != null && note(2, 67).mod.size() == 2 && note(2, 67).transpose == 7 && st(0x5a, 0)[1] == 2);
        send(0x19, 1, 67, 90, 2); ok("same pad takes it away", note(2, 67) == null && note(2, 64) != null);
        send(0x1b, 2); send(0x1c, 6); ok("paste replaces, locks included", note(6, 48) == null && note(6, 64).mod.equals(note(2, 64).mod) && note(6, 64).offset == note(2, 64).offset && note(6, 64).chance == .5);
        send(0x1c, 6); ok("paste again on the same note", note(6, 64).mod.size() == 2);
        send(0x15, 0, 0, 64, 0, 48, 2); ok("lock removed", note(2, 64).mod.size() == 1 && note(6, 64).mod.size() == 2);
        send(0x1a, 0, 1); ok("locks cleared in the clip", note(2, 64).mod.isEmpty() && note(9, 48).mod.isEmpty() && note(6, 64).mod.size() == 1 && flag(2) == 1 && flag(6) == 3);
        mutes();
        send(0x16, 0, 0, 127, 127); ok("knob", (double) f.find(rc, "getParameter[0]", "value").value == 1.0);
        send(0x18, 12); ok("clip length set", (double) f.find(clip, "getLoopLength").value == 3.0 && st(0x53, 0)[1] == 12);
        send(0x13, 6, 0, 0, 0); ok("clear", note(6, 64) == null && flag(6) == 0);
        ok("what Polymer, Filter+ and Sweep are made of, by their pages", SequencerTest.parts("Polymer", "Swarm", "SVF", "ADSR").equals(List.of("Swarm", "SVF")) && SequencerTest.parts("Polymer", "Low-pass MG").equals(List.of("", "Low-pass MG")) && SequencerTest.parts("Filter+", "Saturator", "Saturator", "Vowels", "LFO").equals(List.of("Saturator", "Vowels"))
            && SequencerTest.parts("Sweep", "XP", "LFO", "Fizz").equals(List.of("", "XP", "Fizz")) && SequencerTest.parts("OSC", "FILTER").isEmpty());
        send(0x17, 1); ok("mix page", st(0x56, 0)[0] == 1 && flag(2) == 1);
        ok("nothing written to an empty step", f.log.stream().noneMatch(s -> s.startsWith("LOST")));
        f.log.clear(); send(0x1d, 0); send(0x1d, 1); ok("undo, redo", f.log.size() == 2 && f.log.get(0).endsWith(".undo") && f.log.get(1).endsWith(".redo"), f.log);
        manyPages(); slices(); chords(); builds(); owns(); mono(); triggers(); arps(); organ(); polymer(); learn(); drums(); patterns(); performance(); setup(); longClips(); arranger(); rack(); clicked(); remotes(); sides(); moving(); loops(); browser(); projects(); numbers();
    }
}
