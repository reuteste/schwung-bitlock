package bitlock;

import com.bitwig.extension.callback.*;
import com.bitwig.extension.controller.api.*;
import java.util.*;

/**
 * Where the tracks are: which group each is in, whether that is folded, and the number under which Bitlock keeps what belongs to a track.
 * Bitwig counts a track's position inside its group, so two tracks can have the same one, and it changes when tracks are moved. Only the id
 * stays, also in the saved project. It is long, so each id gets a small number, which is kept in the project beside the settings.
 */
final class Places {
    private static final int TRACKS = Sequencer.TRACKS, GROUP = 8, OPEN = 16, HIDDEN = 32, DEEPEST = 7;
    /** The place of the groups among the messages about tracks. */
    static final int GROUPS = Mixer.STRIPS;
    private final Sequencer seq;
    private final Track[] track = new Track[TRACKS];
    private final String[] id = new String[TRACKS];
    /**
     * The parents come from a list of their own. Bitwig goes on telling the old one when a track is dragged into the group right above it, until the list moves:
     * so this one is scrolled away and back whenever tracks may have moved. For that time what was known before holds.
     */
    private final TrackBank tree;
    private final String[] leaf = new String[TRACKS], leafOf = new String[TRACKS];
    private final Map<String, String> parent = new HashMap<>();
    private static final long AWAY = 100, BACK = 200;
    private int turn;
    private long turnAt;
    private boolean stale;
    private final boolean[] group = new boolean[TRACKS], open = new boolean[TRACKS];
    private final Map<String, Integer> numbers = new LinkedHashMap<>();
    private final SettableStringValue stored;
    private String written = "", mine = "", was = "";
    private int at = -1;
    private boolean dirty = true, moved;

    Places(Sequencer seq, ControllerHost host, CursorTrack cursor, TrackBank tracks) {
        this.seq = seq;
        for (int n = 0; n < TRACKS; n++) {
            int i = n;
            Track t = track[i] = (Track) tracks.getItemAt(i);
            id[i] = "";
            t.channelId().addValueObserver((StringValueChangedCallback) v -> { id[i] = (String) v; dirty = stale = true; });
            t.isGroup().addValueObserver((BooleanValueChangedCallback) v -> { group[i] = v; dirty = true; });
            t.isGroupExpanded().addValueObserver((BooleanValueChangedCallback) v -> { open[i] = v; dirty = true; });
        }
        tree = host.createMainTrackBank(TRACKS, 0, 0);
        tree.setContentFilter(TrackBankContentFilter.ALL_CHANNELS);
        TrackBank tops = host.createMainTrackBank(TRACKS, 0, 0);
        tops.setContentFilter(TrackBankContentFilter.TOP_LEVEL_CHANNELS);
        for (int n = 0; n < TRACKS; n++) {
            int i = n;
            leaf[i] = leafOf[i] = "";
            Track t = (Track) tree.getItemAt(i);
            t.channelId().addValueObserver((StringValueChangedCallback) v -> { leaf[i] = (String) v; dirty = true; });
            t.createParentTrack(0, 0).channelId().addValueObserver((StringValueChangedCallback) v -> { leafOf[i] = (String) v; dirty = true; });
            ((Track) tops.getItemAt(i)).channelId().addValueObserver((StringValueChangedCallback) v -> stale = true);
        }
        stored = host.getDocumentState().getStringSetting("Tracks", "Bitlock", 4000, "");
        if (stored instanceof Setting s) s.hide();
        stored.addValueObserver((StringValueChangedCallback) v -> { if (!written.equals(v)) { load((String) v); seq.trackMoved(); } });
        cursor.channelId().addValueObserver((StringValueChangedCallback) v -> { mine = (String) v; seq.trackMoved(); });
        /* without an id there is only the position. With one, it matters only in a project that has no numbers yet, and then after the id */
        cursor.position().addValueObserver((IntegerValueChangedCallback) v -> { at = v; if (mine.isEmpty()) seq.trackMoved(); else moved = true; });
    }

    /** The selected track, never the same for two. */
    String mine() { return mine.isEmpty() ? "" + at : mine; }

    /** Whether the list says too that this track is the selected one. */
    boolean is(int i) { return i < TRACKS && !mine.isEmpty() && mine.equals(id[i]); }

    /** The number of the selected track. Up to version 0.11 it was the position, and so it stays until something is kept. */
    int number() { return mine.isEmpty() || numbers.isEmpty() ? at : numbers.computeIfAbsent(mine, k -> free()); }

    private int free() { int n = 0; while (numbers.containsValue(n) || seq.keeps(n)) n++; return n; }
    /** The place of the group a track is in. -1: in none */
    private int above(int i) { String is = parent.get(id[i]); if (is != null) for (int p = i - 1; p >= 0; p--) if (is.equals(id[p])) return p; return -1; }
    /** What the position of this track would be if it were selected: counted inside its group. */
    private int position(int i) { int n = 0, p = above(i); for (int k = 0; k < i; k++) if (above(k) == p) n++; return n; }

    /** Something is about to be kept: from now on by the number of the track. What an older version has kept by position, all tracks with that position still have. */
    void fix() {
        if (!numbers.isEmpty() || mine.isEmpty() || turn != 0 || !parent.containsKey(id[0])) return;   /* right after a project was opened: the next time */
        for (int i = 0; i < TRACKS; i++) if (!id[i].isEmpty() && above(i) < 0) numbers.put(id[i], position(i));
        for (int i = 0; i < TRACKS; i++) if (!id[i].isEmpty() && above(i) >= 0) add(id[i], position(i));
        if (!numbers.containsKey(mine)) add(mine, at);
        seq.renumbered(numbers.get(mine));
    }
    private void add(String track, int was) { int n = free(); numbers.put(track, n); seq.copyKept(was, n); }

    /** With what is kept for the tracks; those with nothing need no number there. */
    void store() {
        StringJoiner j = new StringJoiner(";");
        numbers.forEach((k, n) -> { if (seq.keeps(n)) j.add(k + "=" + n); });
        String s = j.toString();
        if (!s.equals(written)) { written = s; stored.set(s); }
    }

    private void load(String s) {
        written = s; numbers.clear();
        for (String part : s.split(";")) try { String[] kv = part.split("="); if (kv.length == 2) numbers.put(kv[0], Integer.parseInt(kv[1])); } catch (NumberFormatException e) { /* a part this version does not know */ }
    }
    /** Another project. */
    void opened() { load((String) stored.get()); }

    void fold(int i) { if (i < TRACKS && group[i]) track[i].isGroupExpanded().set(!open[i]); }
    boolean isGroup(int i) { return group[i]; }
    /** The tracks of a group and of the groups in it, but not these groups. */
    List<Integer> inside(int i) {
        List<Integer> l = new ArrayList<>();
        for (int t = i + 1; t < TRACKS; t++) if (!group[t]) for (int p = above(t); p >= 0; p = above(p)) if (p == i) l.add(t);
        return l;
    }

    void tick(long now) {
        /* the same track at another position has been moved, any other is only selected */
        if (moved) { moved = false; if (mine.equals(was)) stale = true; seq.trackMoved(); }
        was = mine;
        if (turn == 0 && stale) { stale = false; turn = 1; turnAt = now; tree.scrollPosition().set(1); }
        else if (turn == 1 && now - turnAt >= AWAY) { turn = 2; turnAt = now; tree.scrollPosition().set(0); }
        else if (turn == 2 && now - turnAt >= BACK) { turn = 0; dirty = true; }
        if (!dirty) return;
        dirty = false;
        /* ids without a parent are tracks that are not there yet: they are told first */
        if (turn == 0) { parent.clear(); for (int i = 0; i < TRACKS; i++) if (!leaf[i].isEmpty() && !leafOf[i].isEmpty()) parent.put(leaf[i], leafOf[i]); }
        byte[] b = new byte[TRACKS];
        for (int i = 0; i < TRACKS; i++) {
            int p = above(i);
            b[i] = (byte) ((p < 0 ? 0 : Math.min(DEEPEST, (b[p] & 7) + 1)) | (group[i] ? GROUP : 0) | (open[i] ? OPEN : 0) | (p >= 0 && ((b[p] & HIDDEN) != 0 || !open[p]) ? HIDDEN : 0));
        }
        seq.link().set(Link.TRACK, GROUPS, b);
    }
}
