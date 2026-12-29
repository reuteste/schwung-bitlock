package bitlock;

import com.bitwig.extension.controller.api.*;
import java.util.*;
import java.util.function.*;

/**
 * The mode MONO: a line of single notes. Bitwig knows no ties, so one is a note that ends a little after the next one has begun, and a step without a
 * note that is held belongs to a note of more than one step.
 * Two equal notes cannot overlap (measured in 6.2 Beta 3: lengthening the first, or moving either onto the other's pitch, damages both). So equal notes that
 * are tied become one long note, and when a note is moved onto its neighbour's pitch the tie waits until they differ again.
 */
final class Line {
    /** Its place in Move's list of modes. */
    static final int MODE = 7;
    /** In steps: how far a tied note reaches into the next one, how long a short one is, and what counts as nothing. */
    static final double TIE = .1, SHORT = .25, HAIR = .005;
    static final int ACCENT = 127, LOUD = 120;
    /** What comes with a new note: tied to the one before, short, and: only the pitch, if there is a note already. */
    static final int TIED = 1, CUT = 2, PITCH = 4;
    /** Steps the clip's grid has more than Bitlock shows. While the line turns, the notes that go around wait there. */
    static final int SPARE = 16;

    /** Something to do now; what it returns tells when Bitwig has done it, null means at once. */
    private interface Job { BooleanSupplier run(); }
    private record Note(int x, int key, double length) { double end() { return x + length; } }

    private final Sequencer seq;
    private final Deque<Job> jobs = new ArrayDeque<>();
    private BooleanSupplier done;
    private long until;
    /** Steps that lost their tie because the note before has the same pitch now. */
    private Set<Integer> parted = new HashSet<>();
    /** The notes before the last throw, by step. */
    private Map<Integer, Integer> before = new TreeMap<>();

    Line(Sequencer seq) { this.seq = seq; }

    boolean on() { return seq.setup() != null && seq.setup().mode(seq.track()) == MODE; }
    /** Another clip or track: nothing may be written there that was meant for this one. */
    void letGo() { jobs.clear(); done = null; parted = new HashSet<>(); before = new TreeMap<>(); }

    /* ---------- one after another: Bitwig reports a change a moment later, and the next one has to see it */

    private void add(Job j) { if (jobs.size() < 256) jobs.add(j); tick(); }
    /** These go before all that waits. */
    private void next(Job... list) { for (int i = list.length - 1; i >= 0; i--) jobs.addFirst(list[i]); }
    private boolean running;
    private long look, again;
    /** Bitwig does not say when only the velocity or the repeats of a note have changed. So the steps are read anew for a moment after each change, and now and then for what was changed by hand. */
    void look() { look = seq.now() + 300; }
    void tick() {
        if (running) return;
        if ((seq.now() < look || seq.now() >= again) && on()) { again = seq.now() + 500; seq.stepsChanged(); }
        running = true;
        try {
            while (done == null || done.getAsBoolean() || seq.now() > until) {
                Job j = jobs.poll();
                done = null;
                if (j == null) return;
                until = seq.now() + 500; look();
                done = j.run();
            }
        } finally { running = false; }
    }

    /* ---------- from Move */

    void command(int[] d) {
        if (d.length < 2) return;
        switch (d[0]) {
            case 0 -> { if (Sequencer.need(d, 6)) { int[] at = seq.on(d, 5); give(at, d[1], d[2], d[3], d[4]); } }
            case 1 -> each(d, s -> s.setVelocity(Math.max(1, d[1]) / 127.0));
            case 2 -> { for (int x : sorted(d)) add(() -> d[1] == 0 ? untie(x) : tie(x, d[1] == 2)); }
            case 3 -> { for (int x : sorted(d)) add(() -> { List<Note> l = at(x); parted.remove(x); return lengths(l, n -> d[1] == 1 ? SHORT : 1); }); }
            case 4 -> each(d, s -> Sequencer.hits(s, d[1]));
            case 5 -> { int[] at = sorted(d); add(() -> { Map<Integer, Integer> to = new TreeMap<>(); for (int x : at) for (Note n : at(x)) to.put(id(n), moved(n.key, d[1] - 64)); return pitches(to); }); }
            case 6 -> add(() -> turn(d[1] < 64 ? -1 : 1));
            case 7 -> { if (Sequencer.need(d, 4)) add(() -> dice(d[1], new Random(d[2] << 7 | d[3]))); }
            case 8 -> add(this::back);
            default -> { }
        }
    }
    private int[] sorted(int[] d) { int[] at = seq.on(d, 2); Arrays.sort(at); return at; }
    private void each(int[] d, Consumer<NoteStep> work) { int[] at = sorted(d); add(() -> { for (int x : at) for (Note n : at(x)) work.accept(seq.at(x, n.key)); return null; }); }

    /** The note for these steps: with PITCH the ones that have a note keep everything else. */
    private void give(int[] at, int note, int velocity, int flags, int hits) {
        Arrays.sort(at);
        add(() -> {
            Map<Integer, Integer> to = new TreeMap<>();
            List<Job> fresh = new ArrayList<>();
            for (int x : at) {
                List<Note> l = at(x);
                if ((flags & PITCH) == 0 || l.isEmpty()) { fresh.add(() -> write(x, note, velocity, flags, hits, 0)); continue; }
                Note keep = l.stream().filter(n -> (n.key & 127) == note).findFirst().orElse(l.get(0));
                for (Note n : l) if (n != keep) seq.remove(x, n.key);
                to.put(id(keep), keep.key & ~127 | note);
            }
            next(fresh.toArray(new Job[0]));
            return pitches(to);
        });
    }
    /** A note that was just played, or put on a step by a tap. length: in steps, 0 if it is not known. */
    void play(int x, int note, int velocity, int flags, int hits, int length) { add(() -> write(x, note, velocity, flags, hits, length)); }
    /** The pad of a recorded note was let go after so many steps. It ends where the next one begins, and if that is tied to it, it stays so. */
    void ended(int x, int note, int steps) { add(() -> { for (Note n : at(x)) if (n.key == note && n.length < room(x) + HAIR) return lengths(List.of(n), m -> Math.min(steps, room(x))); return null; }); }
    void clear(int x) { add(() -> { BooleanSupplier cut = reach(x, false, Set.of()); seq.clear(x); parted.remove(x); return () -> seq.here(x).isEmpty() && (cut == null || cut.getAsBoolean()); }); }

    /* ---------- the notes as Bitwig has them now */

    private static int id(Note n) { return n.x << 11 | n.key; }
    private Note note(int x, int key) { return new Note(x, key, seq.at(x, key).duration() / seq.step()); }
    private List<Note> at(int x) { List<Note> l = new ArrayList<>(); for (int key : seq.here(x)) l.add(note(x, key)); return l; }
    private List<Note> all() { List<Note> l = new ArrayList<>(); for (int x = 0; x < Sequencer.LONG; x++) l.addAll(at(x)); return l; }
    /** The step before this one on which a note begins, in the same round of the loop. */
    private int last(int x) { for (int y = x - 1; y >= seq.from(); y--) if (!seq.here(y).isEmpty()) return y; return -1; }
    /** Steps until the next note, or to the end. */
    private int room(int x) { for (int y = x + 1; y < seq.to(); y++) if (!seq.here(y).isEmpty()) return y - x; return Math.max(1, seq.to() - x); }
    /** How long what sounds on this step goes on, counted from there: 0 for silence. */
    private double rest(int x) { double r = 0; for (int y = x > seq.from() ? seq.from() : x; y <= x; y++) for (Note n : at(y)) r = Math.max(r, n.end() - x); return r; }
    /** No further than to the next equal note. */
    private double limit(int x, int key, double length) { for (int y = x + 1; y < Sequencer.LONG && y < x + length; y++) if (seq.here(y).contains(key)) return y - x; return length; }

    /** Gives notes other lengths, and tells when Bitwig has them. */
    private BooleanSupplier lengths(List<Note> of, ToDoubleFunction<Note> to) {
        Map<Note, Double> want = new LinkedHashMap<>();
        for (Note n : of) { double v = to.applyAsDouble(n); if (Math.abs(v - n.length) > .001) { want.put(n, v); seq.at(n.x, n.key).setDuration(v * seq.step()); seq.touch(n.x); } }
        return want.isEmpty() ? null : () -> { for (Map.Entry<Note, Double> w : want.entrySet()) { Note n = w.getKey(); if (seq.has(n.x, n.key) && Math.abs(note(n.x, n.key).length - w.getValue()) > .001) return false; } return true; };
    }

    /** What comes from before ends where step x begins, or with a tie a little after it. A note that is also on step x cannot reach into it. */
    private BooleanSupplier reach(int x, boolean tie, Set<Integer> on) {
        int y = last(x);
        List<Note> l = new ArrayList<>();
        for (int i = 0; i < x; i++) l.addAll(at(i));
        return lengths(l, n -> tie && n.x == y && !on.contains(n.key) ? x - n.x + TIE : n.end() > x + HAIR ? x - n.x : n.length);
    }

    /* ---------- ties */

    /** hold: whatever is on the step gives way to the note before. */
    private BooleanSupplier tie(int x, boolean hold) {
        int y = last(x);
        if (y < 0) return null;
        parted.remove(x);
        Set<Integer> here = new TreeSet<>(seq.here(x)), there = new TreeSet<>(seq.here(y));
        if (!hold && !here.isEmpty() && !here.equals(there)) return reach(x, true, here);
        double rest = here.isEmpty() || hold ? Math.max(1, rest(x)) : rest(x);
        next(() -> lengths(at(y), n -> limit(y, n.key, x - y + rest)));
        if (here.isEmpty()) return null;
        seq.clear(x);
        return () -> seq.here(x).isEmpty();
    }
    private BooleanSupplier untie(int x) { parted.remove(x); return reach(x, false, Set.of()); }

    /** Exactly this note on step x. A note that was there is moved, which keeps its locks. What was held beyond this step is still held, now with this note. */
    private BooleanSupplier write(int x, int note, int velocity, int flags, int hits, double length) {
        int y = last(x);
        boolean tie = (flags & TIED) != 0 && y >= 0, shorter = (flags & CUT) != 0;
        List<Note> here = at(x);
        int channel = here.isEmpty() ? 0 : here.get(0).key & ~127, key = channel | note;
        parted.remove(x);
        if (tie && seq.here(y).equals(Set.of(key))) return tie(x, true);
        double rest = rest(x), goes = shorter ? SHORT : length > 0 ? Math.min(length, room(x)) : rest > 1 + HAIR && (!here.isEmpty() || rest > 1.5) ? rest : 1;
        next(() -> {
            double all = limit(x, key, goes);
            if (here.isEmpty()) { seq.place(x, note, velocity, all); return () -> seq.has(x, key); }
            Note keep = here.stream().filter(n -> n.key == key).findFirst().orElse(here.get(0));
            for (Note n : here) if (n != keep) seq.remove(x, n.key);
            if (keep.key != key) seq.move(x, keep.key, 0, note - (keep.key & 127));
            return () -> seq.here(x).equals(Set.of(key));
        }, () -> {
            if (!seq.has(x, key)) return null;   /* taken away meanwhile */
            NoteStep s = seq.at(x, key);
            if (!here.isEmpty()) s.setVelocity(velocity / 127.0);
            if (hits > 1 || Sequencer.hits(s) > 1) Sequencer.hits(s, hits);
            seq.touch(x);
            return lengths(at(x), n -> limit(x, key, goes));
        }, () -> tie ? reach(x, true, Set.of(key)) : null);
        /* first of all nothing overlaps, so that no two equal notes can meet */
        BooleanSupplier a = reach(x, false, Set.of()), b = lengths(here, n -> Math.min(1, n.length));
        return a == null ? b : b == null ? a : () -> a.getAsBoolean() && b.getAsBoolean();
    }

    /* ---------- other pitches: to gives notes, by id, their new key */

    private BooleanSupplier pitches(Map<Integer, Integer> to) {
        List<Note> all = all();
        ToIntFunction<Note> will = n -> to.getOrDefault(id(n), n.key);
        /* two notes of a step on the same pitch would be one */
        for (Note a : all) for (Note b : all) if (a.x == b.x && a.key != b.key && will.applyAsInt(a) == will.applyAsInt(b)) { to.remove(id(a)); to.remove(id(b)); }
        Map<Note, Double> meanwhile = new LinkedHashMap<>(), after = new LinkedHashMap<>();
        for (Note a : all) {
            double full = a.length, mid = full, end = full; int was = -1;
            for (int z : parted) if (last(z) == a.x) { full = mid = end = Math.max(full, z - a.x + TIE); was = z; }
            for (Note b : all) if (b.x > a.x && a.x + full > b.x + HAIR) {
                boolean same = will.applyAsInt(a) == will.applyAsInt(b);
                if (same || will.applyAsInt(a) == b.key) mid = Math.min(mid, b.x - a.x);
                if (same) { if (b.x - a.x < end && last(b.x) == a.x) was = b.x; end = Math.min(end, b.x - a.x); }
            }
            if (was >= 0) { if (end < full) parted.add(was); else parted.remove(was); }
            if (mid < a.length) meanwhile.put(a, mid);
            if (Math.abs(end - Math.min(mid, a.length)) > .001) after.put(a, end);
        }
        next(() -> {
            List<Note> go = all.stream().filter(n -> will.applyAsInt(n) != n.key).toList();
            /* from left to right, and in a step away from each other */
            List<Note> order = new ArrayList<>(go);
            order.sort(Comparator.<Note>comparingInt(n -> n.x).thenComparingInt(n -> will.applyAsInt(n) > n.key ? -n.key : n.key));
            for (Note n : order) seq.move(n.x, n.key, 0, will.applyAsInt(n) - n.key);
            return go.isEmpty() ? null : () -> go.stream().allMatch(n -> seq.has(n.x, will.applyAsInt(n)));
        }, () -> {
            Map<Integer, Double> ends = new HashMap<>();
            after.forEach((n, v) -> ends.put(n.x << 11 | will.applyAsInt(n), v));
            return lengths(after.keySet().stream().filter(n -> seq.has(n.x, will.applyAsInt(n))).map(n -> note(n.x, will.applyAsInt(n))).toList(), n -> ends.get(id(n)));
        });
        return lengths(new ArrayList<>(meanwhile.keySet()), meanwhile::get);
    }

    /** One note of the scale up or down if the pads show only those, or so many half steps. */
    private int moved(int key, int by) {
        int n = (key & 127) + by, bits = seq.setup().scale(), root = seq.setup().root();
        if (Math.abs(by) == 1 && seq.setup().on(Setup.IN_KEY)) while (n >= 0 && n < 128 && (bits >> Math.floorMod(n - root, 12) & 1) == 0) n += by;
        return n < 0 || n > 127 ? key : key & ~127 | n;
    }

    /* ---------- the whole line */

    /** Everything one step on. What goes over the end waits behind the clip until its place is free. Notes keep their locks and all else. */
    private BooleanSupplier turn(int by) {
        int from = seq.from(), to = seq.to(), n = to - from;
        List<Note> all = all(), go = all.stream().filter(a -> a.x >= from && a.x < to).toList();
        if (go.isEmpty() || n < 2) return null;
        IntUnaryOperator at = x -> x < from || x >= to ? x : from + Math.floorMod(x - from + by, n);
        parted = new HashSet<>(parted.stream().map(at::applyAsInt).toList());
        Map<Integer, Integer> was = before; before = new TreeMap<>(); was.forEach((x, key) -> before.put(at.applyAsInt(x), key));
        /* those that meet an equal one at the new place end there */
        Map<Note, Double> less = new LinkedHashMap<>();
        for (Note a : go) for (Note b : all) if (a.key == b.key && at.applyAsInt(b.x) > at.applyAsInt(a.x) && at.applyAsInt(a.x) + a.length > at.applyAsInt(b.x) + .0001) less.merge(a, (double) at.applyAsInt(b.x) - at.applyAsInt(a.x), Math::min);
        next(() -> {
            int edge = by > 0 ? to - 1 : from, behind = to;
            for (Note a : all) behind = Math.max(behind, (int) Math.ceil(a.end()));
            int wait = behind + 8 < Sequencer.LONG + SPARE ? behind + 8 : Sequencer.LONG + SPARE / 2;
            List<Note> order = new ArrayList<>(go);
            order.sort(Comparator.comparingInt(a -> by > 0 ? -a.x : a.x));
            for (Note a : order) seq.move(a.x, a.key, a.x == edge ? wait - a.x : by, 0);
            for (Note a : order) if (a.x == edge) seq.move(wait, a.key, at.applyAsInt(a.x) - wait, 0);
            Set<Integer> want = new HashSet<>();
            for (Note a : go) want.add(at.applyAsInt(a.x) << 11 | a.key);
            /* the reports come one by one. In a line of equal notes nothing seems to move, so there is a shortest time as well */
            long least = seq.now() + 100;
            return () -> { if (seq.now() < least) return false; int k = 0; for (int x = from; x < to; x++) for (int key : seq.here(x)) { if (!want.contains(x << 11 | key)) return false; k++; } return k == want.size(); };
        });
        return lengths(new ArrayList<>(less.keySet()), less::get);
    }

    /** New notes of the key for all steps that have a single one; when, how long and how loud stays. */
    private BooleanSupplier dice(int base, Random r) {
        int[] scale = java.util.stream.IntStream.range(0, 12).filter(i -> (seq.setup().scale() >> i & 1) == 1).toArray();
        Map<Integer, Integer> to = new TreeMap<>();
        Map<Integer, Integer> was = new TreeMap<>();
        int prev = -1, tiedTo = -1;
        for (int x = seq.from(); x < seq.to(); x++) {
            List<Note> l = at(x);
            if (l.size() != 1) continue;
            Note n = l.get(0);
            int key = prev;
            /* two tied notes that are equal would be no tie */
            for (int tries = 0; tries < 50 && (key == prev && x == tiedTo || key < 0 || tries == 0); tries++) {
                double p = r.nextDouble();
                key = base + (p < .3 ? 0 : p < .4 ? 12 : scale[r.nextInt(scale.length)] + (r.nextDouble() < .22 ? 12 : 0));
                while (key > 127) key -= 12;
            }
            was.put(x, n.key); to.put(id(n), n.key & ~127 | key);
            prev = key; tiedTo = n.length > room(x) + HAIR ? x + room(x) : -1;
        }
        if (to.isEmpty()) return null;
        before = was;
        return pitches(to);
    }
    /** The notes before the last throw, on the steps that still have one. Once more brings the thrown ones again. */
    private BooleanSupplier back() {
        Map<Integer, Integer> to = new TreeMap<>(), now = new TreeMap<>();
        before.forEach((x, key) -> { List<Note> l = at(x); if (l.size() == 1) { to.put(id(l.get(0)), key); now.put(x, l.get(0).key); } });
        if (to.isEmpty()) return null;
        before = now;
        return pitches(to);
    }

    /* ---------- to Move */

    /** For each of the 64 steps from base on: more bits for its flags, its note, or on a held step the one that sounds, and how often it is struck. */
    void tell(int base, byte[][] out) {
        double reach = 0; int voice = 0, from = seq.from(), to = seq.to();
        for (int x = Math.min(from, base); x < base + Sequencer.STEPS; x++) {
            if (x == from || x == to) reach = 0;   /* the loop cuts every note */
            List<Note> l = at(x);
            boolean on = !l.isEmpty(), tied = reach > x + (on ? HAIR : .5);
            if (x >= base) {
                byte[] b = out[(x - base) / 16]; int i = (x - base) % 16, flags = tied ? 16 : 0, hits = 1;
                if (on) {
                    NoteStep s = seq.at(x, l.get(0).key);
                    flags |= (s.velocity() * 127 >= LOUD - .5 ? 8 : 0) | (l.get(0).length < .5 ? 32 : 0) | (l.size() > 1 ? 64 : 0);
                    hits = Sequencer.hits(s);
                }
                b[i] |= (byte) flags; b[16 + i] = (byte) (on ? l.get(0).key & 127 : tied ? voice : 0); b[32 + i] = (byte) Math.min(127, hits);
            }
            for (Note n : l) if (!seq.at(x, n.key).isMuted()) { reach = Math.max(reach, n.end()); voice = l.get(0).key & 127; }
        }
    }
}
