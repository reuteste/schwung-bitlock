package bitlock;

import com.bitwig.extension.callback.*;
import com.bitwig.extension.controller.api.*;
import java.util.*;

/** The mode OWN: 16 chords of any notes for each track. They are made on Move and kept here, in the project. */
final class Chords {
    static final int SLOTS = 16, MOST = 8, ROOM = 4000, PART = 4;
    private final Sequencer seq;
    private final Map<Integer, int[][]> tracks = new TreeMap<>();
    private final SettableStringValue stored;
    private String written = "";
    private boolean dirty = true;
    private long storeAt = Long.MAX_VALUE;

    Chords(Sequencer seq, ControllerHost host) {
        this.seq = seq;
        stored = host.getDocumentState().getStringSetting("Chords", "Bitlock", ROOM, "");
        if (stored instanceof Setting s) s.hide();
        stored.addValueObserver((StringValueChangedCallback) v -> { if (!written.equals(v)) load((String) v); });
    }

    void trackChanged() { dirty = true; }
    boolean keeps(int track) { return tracks.containsKey(track); }
    /** No chord is ever changed in place, so both can have the same. */
    void copy(int from, int to) { if (tracks.containsKey(from)) { tracks.put(to, tracks.get(from).clone()); if (save().length() > ROOM) tracks.remove(to); } }

    /** d: the place, and the notes in it; none empties it. */
    void set(int[] d) {
        if (d.length < 1 || d[0] >= SLOTS || d.length > MOST + 1) return;
        int[][] l = tracks.computeIfAbsent(seq.track(), t -> none());
        int[] was = l[d[0]]; dirty = true;
        l[d[0]] = Arrays.stream(d, 1, d.length).sorted().distinct().toArray();
        if (save().length() > ROOM) l[d[0]] = was; else storeAt = seq.now() + 500;   /* 14 tracks with 16 chords of 8 notes fit */
    }

    void tick() {
        if (seq.now() >= storeAt) { storeAt = Long.MAX_VALUE; written = save(); stored.set(written); seq.stored(); }
        if (!dirty) return;
        dirty = false;
        int[][] l = tracks.getOrDefault(seq.track(), none());
        for (int q = 0; q < SLOTS / PART; q++) {
            byte[] b = new byte[PART * (MOST + 1)]; int n = 0;
            for (int i = 0; i < PART; i++) { int[] c = l[q * PART + i]; b[n++] = (byte) c.length; for (int x : c) b[n++] = (byte) x; }
            seq.link().set(Link.CHORDS, q, Arrays.copyOf(b, n));
        }
    }

    private static int[][] none() { int[][] l = new int[SLOTS][]; Arrays.fill(l, new int[0]); return l; }

    /* "3=3034373e,,3c": track 3 has a chord in place 1 and one note in place 3, all notes as two hex digits */
    private String save() {
        StringJoiner all = new StringJoiner(";");
        tracks.forEach((t, l) -> {
            StringBuilder s = new StringBuilder();
            for (int[] c : l) { for (int x : c) s.append(String.format("%02x", x)); s.append(','); }
            int end = s.length(); while (end > 0 && s.charAt(end - 1) == ',') end--;
            if (end > 0) all.add(t + "=" + s.substring(0, end));
        });
        return all.toString();
    }

    private void load(String s) {
        written = s; tracks.clear(); storeAt = Long.MAX_VALUE; dirty = true;
        for (String part : s.split(";")) try {
            String[] kv = part.split("="), c = kv.length == 2 ? kv[1].split(",") : new String[0];
            int[][] l = none();
            for (int i = 0; i < Math.min(SLOTS, c.length); i++) {
                int[] n = new int[Math.min(MOST, c[i].length() / 2)];
                for (int k = 0; k < n.length; k++) n[k] = Integer.parseInt(c[i].substring(k * 2, k * 2 + 2), 16) & 127;
                l[i] = n;
            }
            if (c.length > 0) tracks.put(Integer.parseInt(kv[0]), l);
        } catch (NumberFormatException e) { /* a part this version does not know */ }
    }
}
