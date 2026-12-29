package bitlock;

import com.bitwig.extension.callback.*;
import com.bitwig.extension.controller.api.*;
import java.util.*;

/** Live recording, absolute locks, scenes A and B with the morph between them, and the generator. */
final class Performance {
    private static final int KNOBS = 8;
    private static final double TINY = 0.0005;

    /** flags and hits: only in the mode MONO, as in Line. */
    private record Note(int step, int key, int velocity, double offset, long at, int flags, int hits) { }
    private record Turn(Parameter knob, double value) { }
    private static final class Base { final double from; long at; Base(double from) { this.from = from; } }
    /** One knob in the scenes of its track. NaN: not in that scene. */
    private static final class Entry { double base; final double[] side = { Double.NaN, Double.NaN }; }

    private final Sequencer seq;
    private final SettableBooleanValue absolute, free;
    private final SettableStringValue stored;
    private final Map<Integer, Turn> turns = new HashMap<>();
    private final Map<Parameter, Base> moved = new LinkedHashMap<>();
    private final List<Note> pending = new ArrayList<>();
    private final Map<Integer, Note> sounding = new HashMap<>();
    /** Pads that are down, and how hard they were pressed at most since then: a note in a clip has only one pressure. */
    private final Set<Integer> down = new HashSet<>();
    private final Map<Integer, Integer> force = new HashMap<>();
    /** Replace: by drum note, or -1 for everything, where the old notes still have to go. */
    private final Map<Integer, Erase> erasing = new HashMap<>();
    private static final class Erase { int next, left; }
    /** By "track/drum/device/page/knob", with -1 for no drum. */
    private final Map<String, Entry> scenes = new TreeMap<>();
    private final Map<Integer, Double> morphs = new TreeMap<>();
    private String written = "";
    private boolean rec, isAbsolute, isFree, modeDirty = true;
    private long headAt, storeAt = Long.MAX_VALUE;
    boolean scenesDirty = true;

    Performance(Sequencer seq, ControllerHost host) {
        this.seq = seq;
        DocumentState doc = host.getDocumentState();
        absolute = doc.getBooleanSetting("Absolute locks", "Bitlock", false);
        free = doc.getBooleanSetting("Record off the grid", "Bitlock", false);
        stored = doc.getStringSetting("Scenes", "Bitlock", 16000, "");
        if (stored instanceof Setting s) s.hide();
        absolute.addValueObserver((BooleanValueChangedCallback) v -> { isAbsolute = v; modeDirty = true; });
        free.addValueObserver((BooleanValueChangedCallback) v -> { isFree = v; modeDirty = true; });
        stored.addValueObserver((StringValueChangedCallback) v -> { if (!written.equals(v)) load((String) v); });
    }

    void command(int type, int[] d) {
        switch (type) {
            case Link.REC -> { boolean was = rec; rec = d[0] == 1; if (was && !rec) endAll(); modeDirty = true; dropped(); if (rec && !was) seq.newTake(); if (rec && seq.playing()) seq.withClip(() -> { }); }
            case Link.PLAYED -> { if (Sequencer.need(d, 3) && !seq.triggers().arpeggiates()) {   /* an arpeggio is recorded by Bitwig */
                 if (d[0] == 1) down(d[1], d[2], d.length > 4 ? d[3] : 0, d.length > 4 ? d[4] : 1); else up(d[1]); } }
            case Link.KNOB_REC -> { Parameter q = knob(d, 0); if (q != null && Sequencer.need(d, 4)) turns.put(d[0] * KNOBS + d[1], new Turn(q, Sequencer.share(d[2] << 7 | d[3]))); }
            case Link.KNOB_FREE -> { if (Sequencer.need(d, 2)) turns.remove(d[0] * KNOBS + d[1]); }
            case Link.MORPH -> { if (Sequencer.need(d, 2)) { morph(Sequencer.share(d[0] << 7 | d[1])); } }
            case Link.SCENE_SET -> {
                Parameter q = knob(d, 1);
                if (q == null || !Sequencer.need(d, 5) || d[0] > 1 || seq.pages().get(d[1]).device >= Rack.NEST || seq.pages().get(d[1]).device == Sequencer.CLICKED) return;   /* a scene only knows places on the track */
                Entry e = scenes.computeIfAbsent(key(seq.pages().get(d[1]), d[2]), k -> { Entry n = new Entry(); n.base = q.value().get(); return n; });
                e.side[d[0]] = Sequencer.share(d[3] << 7 | d[4]);
                morph(d[0]);
            }
            case Link.SCENE_CLEAR -> {
                Parameter q = knob(d, 1);
                if (q == null || d[0] > 1) return;
                String key = key(seq.pages().get(d[1]), d[2]);
                Entry e = scenes.get(key);
                if (e == null) return;
                e.side[d[0]] = Double.NaN;
                morph(morphs.getOrDefault(seq.track(), 0.0));
                if (Double.isNaN(e.side[0]) && Double.isNaN(e.side[1])) scenes.remove(key);
            }
            case Link.GENERATE -> { if (Sequencer.need(d, 16)) seq.withClip(() -> generate(d)); }
            case Link.SETTING -> { if (Sequencer.need(d, 3)) { if (d[0] < 2) (d[0] == 0 ? absolute : free).set(d[2] == 1); else seq.setup().set(d[0], d[1] << 7 | d[2]); } }
            default -> { }
        }
    }

    private Parameter knob(int[] d, int at) {
        if (d.length < at + 2 || d[at] >= seq.pages().size() || d[at + 1] >= KNOBS) return null;
        Sequencer.Page p = seq.pages().get(d[at]);
        if (!seq.has(p, d[at + 1])) return null;
        seq.keep(p, d[at + 1]);
        return p.knobs[d[at + 1]];
    }

    /** A knob still held for recording, or whose locks are not yet rewritten: its value is read again. */
    boolean uses(Parameter[] knobs) { for (Parameter q : knobs) if (moved.containsKey(q) || turns.values().stream().anyMatch(t -> t.knob == q)) return true; return false; }

    boolean recording() { return rec; }
    void padsUp() { down.clear(); }

    void dropped() { turns.clear(); pending.clear(); sounding.clear(); force.clear(); erasing.clear(); scenesDirty = true; }

    void tick(long now) {
        if (!pending.isEmpty()) for (Note n : new ArrayList<>(pending)) if (seq.head() == n.step && now - headAt >= 30 || now - n.at > 1000) { pending.remove(n); if (now - n.at <= 1000) write(n); }
        finishAbsolute(false);
        if (modeDirty) { modeDirty = false; seq.link().set(Link.MODE, 0, new byte[] { (byte) (rec ? 1 : 0), (byte) (isAbsolute ? 1 : 0), (byte) (isFree ? 1 : 0) }); }
        if (scenesDirty) { scenesDirty = false; sendScenes(); }
        if (now >= storeAt) { storeAt = Long.MAX_VALUE; String s = save(); if (!s.equals(written)) { written = s; stored.set(s); seq.stored(); } }
    }

    /* ---------- recording */

    /** The playhead went on: turned knobs lock the step that comes next, so the lock is heard at once. */
    void moved() {
        headAt = seq.now();
        int x = seq.head();
        if (rec && x >= 0) erase(after(x));
        if (!rec || x < 0 || turns.isEmpty()) return;
        int next = after(x);
        for (Turn t : turns.values()) for (int key : seq.here(next)) {
            double a = t.value - t.knob.value().get();
            if (Math.abs(a - seq.lock(seq.at(next, key), t.knob)) > .002) seq.at(next, key).setModulation(t.knob, Math.abs(a) < .004 ? 0 : a);
            seq.touch(next);
        }
    }

    private int after(int x) { return x + 1 < seq.to() ? x + 1 : Math.min(seq.from(), Sequencer.LONG - 1); }

    private void down(int note, int velocity, int flags, int hits) {
        int x = seq.head(), latch = seq.setup().latch();
        /* with latch the notes before end now, not when their pads were let go */
        if (latch == 1 && down.isEmpty()) endAll();
        down.add(note);
        if (latch == 2 && !seq.triggers().holds(note)) { end(note); return; }
        if (!rec || !seq.playing() || x < 0) return;
        double late = Math.max(0, Math.min(1, (seq.now() - headAt) / seq.stepMs()));
        boolean next = late >= .5;
        int step = next ? after(x) : x;
        /* another pad is held since a step before: these two are tied */
        if (sounding.values().stream().anyMatch(m -> m.step != step)) flags |= Line.TIED;
        Note n = new Note(step, note, Math.max(1, velocity), isFree ? (next ? late - 1 : Math.min(.49, late)) : 0, seq.now(), flags, hits);
        sounding.put(note, n);
        if (seq.setup().on(Setup.REPLACE)) replace(n);
        if (seq.arranger().writes()) { sounding.remove(note); return; }
        /* a note rounded up is written once the playhead is past its start, or it would sound a second time */
        if (next) pending.add(n); else write(n);
    }

    /** A note of Trigger mode: it has sounded exactly on this step. */
    void played(int x, int note, int velocity) {
        if (!rec) return;
        Note n = new Note(x, note, velocity, 0, seq.now(), 0, 1);
        if (seq.setup().on(Setup.REPLACE)) replace(n);
        if (!seq.arranger().writes()) write(n);
    }

    /** A note was given to the arpeggiator, whose notes Bitwig records. Only the old ones are ours to take away. */
    void arpeggio(int note) { if (rec && seq.playing() && seq.head() >= 0 && seq.setup().on(Setup.REPLACE)) replace(new Note(seq.head(), note, 1, 0, seq.now(), 0, 1)); }

    /** A pad is pressed harder or less hard. */
    void pressed(int note, int value) { if (sounding.containsKey(note)) force.merge(note, value, Math::max); }

    /** The first note played starts a loop in which the old notes go, a step ahead of the playhead. After it, notes add up again. */
    private void replace(Note n) {
        int lane = seq.lane() >= 0 ? n.key : -1;
        if (erasing.containsKey(lane)) return;
        Erase e = new Erase();
        e.next = after(n.step); e.left = seq.to() - seq.from() - 1;
        erasing.put(lane, e);
        if (!seq.line().on()) seq.erase(n.step, lane);   /* a line has room for one note on a step anyway */
    }

    private void erase(int upTo) {
        for (Map.Entry<Integer, Erase> m : erasing.entrySet()) {
            Erase e = m.getValue();
            int ahead = Math.floorMod(upTo - e.next, Math.max(1, seq.to() - seq.from()));
            if (ahead > 4) continue;   /* the playhead is still on the step before, or jumped */
            for (int i = 0; i <= ahead && e.left > 0; i++) { seq.erase(e.next, m.getKey()); e.next = after(e.next); e.left--; }
        }
    }

    private void write(Note n) {
        if (seq.line().on()) seq.line().play(n.step, n.key, n.velocity, n.flags, n.hits, 0);
        else if (seq.has(n.step, n.key)) seq.at(n.step, n.key).setVelocity(n.velocity / 127.0);   /* keeps its locks */
        else seq.place(n.step, n.key, n.velocity);
        if (Math.abs(n.offset) > .02) seq.later(n.step, n.key, s -> s.setOffset(n.offset));
    }

    private void up(int note) { down.remove(note); if (seq.setup().latch() == 0) end(note); }

    void endAll() { for (int n : new ArrayList<>(sounding.keySet())) end(n); }
    private void end(int note) {
        Note n = sounding.remove(note);
        Integer hard = force.remove(note);
        if (n == null) return;
        if (hard != null && hard > 0) seq.later(n.step, n.key, s -> s.setPressure(hard / 127.0));
        long steps = Math.round((seq.now() - n.at) / seq.stepMs());
        if (seq.line().on()) { if (steps > 1 && (n.flags & Line.CUT) == 0) seq.later(n.step, n.key, s -> seq.line().ended(n.step, n.key, (int) steps)); }
        else if (steps > 1) seq.later(n.step, n.key, s -> s.setDuration(Math.min(steps, seq.to()) * seq.step()));
    }

    /* ---------- absolute locks: when the knob rests, its locks are rewritten so that they sound as before */

    void turning(Sequencer.Page p, int k, Parameter q, double v) {
        Entry e = scenes.get(key(p, k));
        if (e != null) { e.base = v; changed(); }
        if (isAbsolute) moved.computeIfAbsent(q, x -> new Base(q.value().get())).at = seq.now();
    }

    void finishAbsolute(boolean all) {
        if (moved.isEmpty()) return;
        for (Parameter q : new ArrayList<>(moved.keySet())) {
            Base b = moved.get(q);
            if (!all && seq.now() - b.at < 300) continue;
            moved.remove(q);
            double to = q.value().get();
            if (Math.abs(to - b.from) <= TINY) continue;
            for (int x = 0; x < Sequencer.LONG; x++) for (int key : seq.here(x)) {
                NoteStep s = seq.at(x, key);
                double a = seq.lock(s, q);
                if (Math.abs(a) <= TINY) continue;
                double n = Math.max(0, Math.min(1, b.from + a)) - to;
                s.setModulation(q, Math.abs(n) < .001 ? .001 : n);   /* 0 would delete the lock */
                seq.touch(x);
            }
        }
    }

    /* ---------- scenes */

    /** Devices have moved: from the old place to the new one. */
    void moved(Map<String, String> to) { if (Sequencer.renamed(scenes, to)) changed(); }
    boolean keeps(int track) { return scenes.keySet().stream().anyMatch(k -> k.startsWith(track + "/")); }
    void copy(int from, int to) {
        Sequencer.copied(scenes, from, to, e -> { Entry n = new Entry(); n.base = e.base; n.side[0] = e.side[0]; n.side[1] = e.side[1]; return n; });
        if (morphs.containsKey(from)) morphs.put(to, morphs.get(from));
    }
    private String key(Sequencer.Page p, int k) { return seq.place(p) + "/" + p.index + "/" + k; }
    private void changed() { scenesDirty = true; storeAt = seq.now() + 1000; }

    private void morph(double t) {
        morphs.put(seq.track(), t);
        for (Sequencer.Page p : seq.known()) for (int k = 0; k < KNOBS; k++) {
            Entry e = scenes.get(key(p, k));
            if (e == null || !p.knobs[k].exists().get()) continue;
            double a = Double.isNaN(e.side[0]) ? e.base : e.side[0], b = Double.isNaN(e.side[1]) ? e.base : e.side[1];
            p.knobs[k].value().setImmediately(a + (b - a) * t);
        }
        changed();
    }

    private void sendScenes() {
        byte[] b = new byte[7 + 4 * KNOBS];
        String mine = seq.track() + "/";
        b[0] = (byte) Math.min(127, scenes.keySet().stream().filter(k -> k.startsWith(mine)).count());
        wide(b, 1, morphs.getOrDefault(seq.track(), 0.0));
        for (int k = 0; k < KNOBS; k++) {
            Entry e = scenes.get(key(seq.page(), k));
            if (e != null) for (int s = 0; s < 2; s++) if (!Double.isNaN(e.side[s])) { b[3 + s * 2 + k / 7] |= (byte) (1 << k % 7); wide(b, 7 + (s * KNOBS + k) * 2, e.side[s]); }
        }
        seq.link().set(Link.SCENES, 0, b);
    }

    private static void wide(byte[] b, int i, double v) { int w = (int) Math.round(Math.max(0, Math.min(1, v)) * 16383); b[i] = (byte) (w >> 7); b[i + 1] = (byte) (w & 127); }

    /** Kept in the Bitwig project. */
    private String save() {
        StringJoiner j = new StringJoiner(";");
        morphs.forEach((t, m) -> { if (scenes.keySet().stream().anyMatch(k -> k.startsWith(t + "/"))) j.add(t + "=" + round(m)); });
        scenes.forEach((k, e) -> j.add(k + "=" + round(e.base) + "," + round(e.side[0]) + "," + round(e.side[1])));
        return j.toString();
    }
    private static String round(double v) { return Double.isNaN(v) ? "-" : String.valueOf(Math.round(v * 16383)); }
    private static double number(String s) { return s.equals("-") ? Double.NaN : Sequencer.share(Integer.parseInt(s)); }

    private void load(String s) {
        scenes.clear(); morphs.clear(); written = s; storeAt = Long.MAX_VALUE; scenesDirty = true;
        try {
            for (String part : s.split(";")) {
                if (part.isEmpty()) continue;
                String[] kv = part.split("="), v = kv[1].split(",");
                if (v.length == 1) { morphs.put(Integer.parseInt(kv[0]), number(v[0])); continue; }
                Entry e = new Entry(); e.base = number(v[0]); e.side[0] = number(v[1]); e.side[1] = number(v[2]);
                scenes.put(kv[0], e);
            }
        } catch (RuntimeException e) { scenes.clear(); morphs.clear(); }
    }

    /* ---------- generator: note, velocity spread, knob to lock (127 none), its spread, seed (2), 64 steps as 10 x 7 bits */

    private void generate(int[] d) {
        Random r = new Random(d[4] << 7 | d[5]);
        Parameter q = d[2] < KNOBS && seq.has(seq.page(), d[2]) ? seq.page().knobs[d[2]] : null;
        int slices = d[2] == Slices.SELECT ? seq.slices() : 0;   /* any slice is as likely as the others, wherever the knob is */
        for (int x = Math.max(seq.base(), seq.from()); x < Math.min(seq.base() + Sequencer.STEPS, seq.to()); x++) {
            int i = x - seq.base();
            boolean on = (d[6 + i / 7] >> i % 7 & 1) == 1;
            double v = r.nextDouble() * 2 - 1, w = r.nextDouble() * 2 - 1;
            if (!on) { if (!seq.here(x).isEmpty()) seq.clear(x); continue; }
            seq.each(new int[] { x }, 0, d[0], s -> {
                if (d[1] > 0) s.setVelocity(Math.max(1, Math.min(127, 100 + v * d[1])) / 127.0);
                if (q != null && d[3] > 0) { double base = q.value().get(); s.setModulation(q, slices > 0 ? Slices.lock(Math.min(slices, 1 + (int) ((w + 1) / 2 * slices)), slices, base) : Math.max(0, Math.min(1, base + w * d[3] / 100)) - base); }
            });
        }
    }
}
