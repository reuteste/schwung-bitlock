package bitlock;

import com.bitwig.extension.callback.*;
import com.bitwig.extension.controller.api.*;
import java.util.*;
import java.util.function.*;

/** The device list Move shows, the way into containers, Bitwig's browser, and new tracks. */
final class Rack {
    /** Devices beside each other inside a container are numbered from here. */
    static final int NEST = 20;
    private static final int SIZE = 6, LAYERS = 16, ROWS = 4, SLOT = 64, CHOSEN_PAD = 63;
    private static final int CONTAINER = 1, OFF = 2, EMPTY = 4, KNOBS = 8, INSTRUMENT = 16, NOTES = 32, PLUGIN = 64;
    /** TOP: the track's devices. CHAINS: layers, pad and slots of the box. CHAIN: the devices in one of them. */
    private enum View { TOP, CHAINS, CHAIN }
    private record Item(int number, int flags, String name) { }

    private final Sequencer seq;
    private final ControllerHost host;
    private final Application app;
    private final CursorTrack track;
    private final TrackBank tracks;
    /** box: the container whose chains are listed. in: a device in the open chain, or the box itself. */
    private final PinnableCursorDevice box, in;
    private final BooleanValue same;
    private final DeviceBank beside;
    private final DeviceLayerBank layers;
    private final Device[] inLayer = new Device[LAYERS];
    private View view = View.TOP;
    private int depth, failed, sent, entering = -1, empty = -1;
    private long since, enterUntil;
    private boolean dirty = true;
    /** Whether the box stands on one of the track's own devices, to read the names of its layers. */
    private final Map<Device, BooleanValue> onBox = new HashMap<>();
    private long sentBoxAt = -100000, lookAt = Long.MAX_VALUE;
    private int tries;

    private final PopupBrowser browser;
    /** null: Bitwig does not allow it, see BitlockDefinition. */
    private SettableStringValue words;
    private final BrowserResultsItemBank rows;
    private final BrowserItem chosen;
    private final BrowserFilterColumn[] columns;
    private final BrowserFilterItem[] wild, picked;
    private boolean mine, typed, browserDirty = true;
    private int at = -1;
    private long openedAt, askedAt = -100000, filteredAt = -100000, nudgeAt;
    private int nudged = -1;

    /** A device on its way to another place. to < 0: a copy, right behind it. Then the names, before and as they have to be: a cursor on it keeps telling its old place */
    private int moving = -1, movingTo;
    private long movingSince, sentOff;
    private List<String> wereNamed, toBeNamed;

    private int before = -1;
    private long newUntil, trackUntil, backAt = Long.MAX_VALUE;
    private int oldTrack = -1;

    Rack(Sequencer seq, ControllerHost host, Application app, CursorTrack track, TrackBank tracks) {
        this.seq = seq; this.host = host; this.app = app; this.track = track; this.tracks = tracks;
        box = track.createCursorDevice("BITLOCK_BOX", "Bitlock container", 0, CursorDeviceFollowMode.FIRST_DEVICE);
        in = track.createCursorDevice("BITLOCK_IN", "Bitlock nested device", 0, CursorDeviceFollowMode.FIRST_DEVICE);
        watch(box);
        box.isNested().markInterested(); box.position().markInterested();
        box.slotNames().addValueObserver((ObjectValueChangedCallback) v -> dirty = true);
        in.exists().markInterested();
        same = in.createEqualsValue(box);
        same.markInterested();
        beside = in.createSiblingsDeviceBank(SIZE);
        for (int i = 0; i < SIZE; i++) { watch(sibling(i)); seq.device(sibling(i), NEST + i); }
        layers = box.createLayerBank(LAYERS);
        for (int i = 0; i < LAYERS; i++) {
            layer(i).exists().addValueObserver((BooleanValueChangedCallback) v -> dirty = true);
            layer(i).name().addValueObserver((StringValueChangedCallback) v -> dirty = true);
            layer(i).mute().addValueObserver((BooleanValueChangedCallback) v -> dirty = true);
            inLayer[i] = (Device) layer(i).createDeviceBank(1).getItemAt(0);
            inLayer[i].exists().addValueObserver((BooleanValueChangedCallback) v -> dirty = true);
        }

        browser = host.createPopupBrowser();
        browser.exists().addValueObserver((BooleanValueChangedCallback) this::opened);
        try {
            SettableStringValue s = browser.searchText();
            s.addValueObserver((StringValueChangedCallback) v -> browserDirty = true);
            words = s;
        } catch (RuntimeException | LinkageError e) { host.println("Bitlock: no text search, " + e.getMessage()); }
        browser.contentTypeNames().markInterested();
        browser.selectedContentTypeIndex().addValueObserver((IntegerValueChangedCallback) v -> browserDirty = true);
        browser.resultsColumn().entryCount().addValueObserver((IntegerValueChangedCallback) v -> browserDirty = true);
        rows = (BrowserResultsItemBank) browser.resultsColumn().createItemBank(ROWS);
        for (int i = 0; i < ROWS; i++) result((BrowserItem) rows.getItemAt(i));
        rows.scrollPosition().markInterested();
        chosen = (BrowserItem) browser.resultsColumn().createCursorItem();
        chosen.exists().markInterested();
        columns = new BrowserFilterColumn[] { browser.categoryColumn(), browser.creatorColumn(), browser.tagColumn(), browser.locationColumn(),
            browser.deviceColumn(), browser.fileTypeColumn(), browser.smartCollectionColumn() };
        wild = new BrowserFilterItem[columns.length]; picked = new BrowserFilterItem[columns.length];
        for (int k = 0; k < columns.length; k++) {
            wild[k] = columns[k].getWildcardItem(); picked[k] = (BrowserFilterItem) columns[k].createCursorItem();
            result(wild[k]); result(picked[k]);
            wild[k].isSelected().addValueObserver((BooleanValueChangedCallback) v -> { if (v && seq.now() - filteredAt < 1500) nudge(); });
            wild[k].hitCount().addValueObserver((IntegerValueChangedCallback) v -> browserDirty = true);
        }
    }

    /** Bitwig 6.2 keeps the old results when a filter goes back to "all", until the kind of content changes: go there and back. */
    private void nudge() {
        String[] names = (String[]) browser.contentTypeNames().get();
        int i = browser.selectedContentTypeIndex().get();
        if (!mine || nudged >= 0 || i < 0 || names == null || names.length < 2) return;
        filteredAt = -100000; nudged = i; nudgeAt = seq.now() + 100;
        browser.selectedContentTypeIndex().set(i > 0 ? i - 1 : 1);
    }

    private void result(BrowserItem x) {
        x.exists().addValueObserver((BooleanValueChangedCallback) v -> browserDirty = true);
        x.name().addValueObserver((StringValueChangedCallback) v -> browserDirty = true);
        x.isSelected().addValueObserver((BooleanValueChangedCallback) v -> browserDirty = true);
    }

    /** Also for the devices Sequencer owns. */
    void watch(Device d) {
        d.exists().addValueObserver((BooleanValueChangedCallback) v -> dirty = true);
        d.name().addValueObserver((StringValueChangedCallback) v -> dirty = true);
        d.deviceType().addValueObserver((EnumValueChangedCallback) v -> dirty = true);
        for (BooleanValue b : new BooleanValue[] { d.isPlugin(), d.hasLayers(), d.hasDrumPads(), d.hasSlots() }) b.addValueObserver((BooleanValueChangedCallback) v -> dirty = true);
        d.isEnabled().addValueObserver((BooleanValueChangedCallback) v -> { dirty = true; seq.switched(d); });
    }

    /** A device of the track itself, or of the chosen pad. */
    void own(Device d) { watch(d); BooleanValue v = box.createEqualsValue(d); v.addValueObserver((BooleanValueChangedCallback) x -> dirty = true); onBox.put(d, v); }

    private Device sibling(int i) { return (Device) beside.getItemAt(i); }
    private DeviceLayer layer(int i) { return (DeviceLayer) layers.getItemAt(i); }
    private static boolean container(Device d) { return d.hasLayers().get() || d.hasDrumPads().get() || d.hasSlots().get(); }
    private String[] slots() { String[] s = box.hasSlots().get() ? (String[]) box.slotNames().get() : null; return s == null ? new String[0] : s; }

    void changed() { dirty = true; }
    /** Move's knobs show the devices inside a container. */
    boolean nested() { return view == View.CHAIN && empty < 0 || view == View.CHAINS && box.isNested().get(); }

    /** Back to the track's own devices. */
    void reset() { entering = empty = -1; before = -1; if (view != View.TOP) go(View.TOP, 0); dirty = true; }

    private void go(View v, int d) { view = v; depth = d; since = seq.now(); entering = -1; dirty = true; seq.levelChanged(); }

    /* ---------- the list */

    private List<Item> items() {
        List<Item> out = new ArrayList<>();
        switch (view) {
            case TOP -> { seq.top((n, d) -> item(out, n, d)); out.add(new Item(Sequencer.MIX, KNOBS, "Track")); if (seq.hasPages(Sequencer.REMOTES)) out.add(new Item(Sequencer.REMOTES, KNOBS, "Track remotes")); if (seq.hasPages(Sequencer.GLOBAL)) out.add(new Item(Sequencer.GLOBAL, KNOBS, "Project remotes")); out.add(new Item(Sequencer.CLICKED, KNOBS, "Clicked")); }
            case CHAIN -> { if (empty < 0) for (int i = 0; i < SIZE; i++) item(out, NEST + i, sibling(i)); }
            case CHAINS -> {
                if (box.hasDrumPads().get()) out.add(new Item(CHOSEN_PAD, CONTAINER | (seq.padDevice().exists().get() ? 0 : EMPTY) | (seq.pad().mute().get() ? OFF : 0), seq.padName()));
                else for (int i = 0; i < LAYERS; i++) if (layer(i).exists().get()) out.add(new Item(i, CONTAINER | (inLayer[i].exists().get() ? 0 : EMPTY) | (layer(i).mute().get() ? OFF : 0), (String) layer(i).name().get()));
                String[] s = slots();
                for (int i = 0; i < s.length && i < 8; i++) out.add(new Item(SLOT + i, CONTAINER, s[i]));
            }
        }
        return out;
    }

    private void item(List<Item> out, int n, Device d) {
        if (d.exists().get()) out.add(new Item(n, (container(d) ? CONTAINER : 0) | (d.isEnabled().get() ? 0 : OFF) | (seq.hasPages(n) ? KNOBS : 0) | kind(d), (String) d.name().get()));
    }

    /** For the icon of a device Move does not know by name. */
    private static int kind(Device d) { String t = (String) d.deviceType().get(); return (d.isPlugin().get() ? PLUGIN : 0) | (t.equals("instrument") ? INSTRUMENT : t.equals("note-effect") ? NOTES : 0); }

    /**
     * The names of the layers in the container whose knobs Move shows. While the list shows the track the box is free, so it stands on
     * that container.
     */
    private void sendInside() {
        Device d = seq.shownDevice();
        List<String> names = new ArrayList<>();
        int n = 0;
        if (d != null && view == View.TOP && d.hasLayers().get() && !d.hasDrumPads().get()) {
            BooleanValue there = onBox.get(d);
            if (there == null) n = 0;
            else if (!there.get()) { long now = seq.now(); if (now - sentBoxAt >= 200 && tries++ < 5) { sentBoxAt = now; to(box, d); } if (tries < 5) lookAt = now + 200; }
            else { tries = 0; for (int i = 0; i < LAYERS; i++) if (layer(i).exists().get() && ++n <= 3) names.add((String) layer(i).name().get()); }
        } else tries = 0;
        byte[] t = BitlockExtension.ascii("", 0), b;
        for (String s : names) { byte[] x = BitlockExtension.ascii(s, 20); b = java.util.Arrays.copyOf(t, t.length + x.length + (t.length > 0 ? 1 : 0)); if (t.length > 0) b[t.length] = '\n'; System.arraycopy(x, 0, b, b.length - x.length, x.length); t = b; }
        b = new byte[1 + t.length]; b[0] = (byte) n; System.arraycopy(t, 0, b, 1, t.length);
        seq.link().set(Link.INSIDE, 0, b);
    }

    /** Layers and slots are numbered too, so never take one for a device. */
    private Device device(int n) {
        if (view == View.CHAINS) return null;
        Device d = n >= NEST ? n < NEST + SIZE ? sibling(n - NEST) : null : seq.topDevice(n);
        return d != null && d.exists().get() && (n >= NEST) == (view == View.CHAIN) ? d : null;
    }

    private void send() {
        List<Item> list = items();
        byte[] title = BitlockExtension.ascii(view == View.TOP ? "" : (String) box.name().get(), 18), b = new byte[4 + title.length];
        b[0] = (byte) view.ordinal(); b[1] = (byte) Math.min(100, depth); b[2] = (byte) list.size(); b[3] = (byte) (failed & 127);
        System.arraycopy(title, 0, b, 4, title.length);
        for (int i = 0; i < list.size(); i++) {
            byte[] name = BitlockExtension.ascii(list.get(i).name, 18), x = new byte[2 + name.length];
            x[0] = (byte) list.get(i).number; x[1] = (byte) list.get(i).flags;
            System.arraycopy(name, 0, x, 2, name.length);
            seq.link().set(Link.RACK, 1 + i, x);
        }
        for (int i = list.size(); i < sent; i++) seq.link().set(Link.RACK, 1 + i, new byte[0]);
        sent = list.size();
        seq.link().set(Link.RACK, 0, b);
        sendInside();
    }

    /* ---------- in and out */

    private static void to(PinnableCursorDevice c, Device d) { c.selectDevice(d); c.isPinned().set(true); }

    private void enter(int n) {
        long now = seq.now();
        if (view != View.CHAINS) {
            Device d = device(n);
            if (d == null || !container(d)) return;
            seq.leaving();
            to(box, d); to(in, d);
            seq.nestedPage(n >= NEST ? n : NEST, 0);
            empty = -1;
            go(View.CHAINS, depth + 1);
            return;
        }
        String[] s = slots();
        if (n >= SLOT) { if (n - SLOT >= s.length) return; in.selectFirstInSlot(s[n - SLOT]); }
        else if (n == CHOSEN_PAD) { if (!box.hasDrumPads().get()) return; if (!seq.padDevice().exists().get()) { blank(n); return; } in.selectFirstInKeyPad(seq.lane()); }
        else { if (n >= LAYERS || !layer(n).exists().get()) return; if (!inLayer[n].exists().get()) { blank(n); return; } in.selectFirstInLayer(n); }
        in.isPinned().set(true);
        entering = n; enterUntil = now + 600; since = now;
    }

    /** A chain without devices: nothing to stand on, but devices can be added. */
    private void blank(int n) { empty = n; go(View.CHAIN, depth + 1); }

    private void leave() {
        seq.leaving();
        if (view == View.CHAIN) { empty = -1; to(in, box); seq.nestedPage(NEST + Math.max(0, box.position().get()), 0); go(View.CHAINS, Math.max(1, depth - 1)); }
        else if (view == View.CHAINS && box.isNested().get()) { box.selectParent(); box.isPinned().set(true); go(View.CHAIN, Math.max(1, depth - 1)); }
        else reset();
    }

    void tick(long now) {
        if (entering >= 0 && now - since >= 60) {
            if (in.exists().get() && !same.get()) { seq.leaving(); seq.nestedPage(NEST, 0); go(View.CHAIN, depth + 1); }
            else if (now > enterUntil) { entering = -1; failed++; dirty = true; }
        }
        if (empty >= 0 && now - since > 100 && (empty == CHOSEN_PAD ? seq.padDevice() : inLayer[empty]).exists().get()) { int n = empty; empty = -1; view = View.CHAINS; depth--; enter(n); }
        if (view != View.TOP && now - since > 500) {
            if (!box.exists().get()) reset();
            else if (view == View.CHAIN && empty < 0 && (!in.exists().get() || same.get())) { to(in, box); go(View.CHAINS, Math.max(1, depth - 1)); }
        }
        if (moving >= 0) move(now);
        if (before >= 0) {
            int n = count();
            if (now > newUntil) before = -1;
            else if (n > before) { before = -1; if (n <= SIZE) { if (view == View.TOP) seq.topPage(n - 1); else seq.nestedPage(NEST + n - 1, 0); } }
        }
        if (now >= backAt) { backAt = Long.MAX_VALUE; Track t = (Track) tracks.getItemAt(oldTrack); if (t.exists().get()) { t.selectInMixer(); t.selectInEditor(); } }
        if (browser.exists().get() && mine && !typed && now - openedAt >= 80) { typed = true; browser.selectedContentTypeIndex().set(0); at = -1; }
        if (now >= lookAt) { lookAt = Long.MAX_VALUE; dirty = true; }
        if (dirty) { dirty = false; send(); }
        if (nudged >= 0 && now >= nudgeAt) { if (browser.exists().get()) browser.selectedContentTypeIndex().set(nudged); nudged = -1; browserDirty = true; }
        if (browserDirty && nudged < 0) { browserDirty = false; sendBrowser(); }
    }

    private int count() { int n = 0; for (int i = 0; i < SIZE; i++) if ((view == View.TOP ? seq.topDevice(i) : sibling(i)).exists().get()) n++; return n; }

    /** A track just made on Move: once it is there and empty, look for its instrument. */
    void trackChanged() {
        reset();
        if (seq.now() > trackUntil) return;
        trackUntil = 0;
        host.scheduleTask(() -> { if (!seq.topDevice(0).exists().get()) browse(0, 0); }, 400);
    }

    /* ---------- from Move */

    void command(int type, int[] d) {
        switch (type) {
            case Link.ENTER -> enter(d[0]);
            case Link.LEAVE -> { if (view != View.TOP) leave(); }
            case Link.DEVICE -> {
                if (d[0] == 4) { turn(seq.shownDevice()); return; }
                if (d[0] == 0 && view == View.CHAINS && Sequencer.need(d, 2)) { mute(d[1]); return; }
                Device x = Sequencer.need(d, 2) ? device(d[1]) : null;
                if (x == null) return;
                if (d[0] == 0) { turn(x); return; }
                if (d[0] > 1) {
                    int base = view == View.CHAIN ? NEST : 0, to = d[0] == 3 ? -1 : Sequencer.need(d, 3) ? d[2] : d[1] - base;
                    if (moving >= 0 || d[0] > 3 || d[1] - base >= SIZE || to == d[1] - base || to >= 0 && device(base + to) == null) return;
                    seq.leaving();
                    moving = d[1] - base; movingTo = to; movingSince = seq.now(); sentOff = 0;
                    return;
                }
                seq.leaving();
                /* never stand on what goes away */
                if (view == View.CHAIN) for (int i = SIZE - 1; i >= 0; i--) if (NEST + i != d[1] && sibling(i).exists().get()) { to(in, sibling(i)); break; }
                x.deleteObject();
            }
            case Link.BROWSE -> { if (Sequencer.need(d, 2)) browse(d[0], d[1]); }
            case Link.BROWSER_CMD -> { if (browser.exists().get() && mine) browserCommand(d); }
            case Link.NEW_TRACK -> {
                if (d[0] == 0) { trackUntil = seq.now() + 2000; app.createInstrumentTrack(-1); }
                else if (d[0] == 1) app.createAudioTrack(-1);
                else { oldTrack = seq.chosen(); backAt = seq.now() + 500; app.createEffectTrack(-1); }   /* Move cannot show effect tracks, so go back */
            }
            default -> { }
        }
    }

    private static void turn(Device d) { if (d != null && d.exists().get()) d.isEnabled().set(!d.isEnabled().get()); }
    /** What stands beside each other in a container is muted; a slot has no such switch. */
    private void mute(int n) {
        Channel c = n == CHOSEN_PAD ? box.hasDrumPads().get() ? seq.pad() : null : n < LAYERS && layer(n).exists().get() ? layer(n) : null;
        if (c != null) c.mute().set(!c.mute().get());
    }

    private List<String> names(int base) {
        List<String> out = new ArrayList<>();
        for (int i = 0; i < SIZE; i++) { Device d = device(base + i); if (d != null) out.add((String) d.name().get()); }
        return out;
    }

    /** Bitwig takes 70 to 160 ms. What is kept by place goes along once it has happened, not before. */
    private void move(long now) {
        int base = view == View.CHAIN ? NEST : 0;
        if (now - movingSince > 1500 || view == View.CHAINS) { moving = -1; return; }
        if (sentOff == 0) {
            Device x = device(base + moving), to = movingTo < 0 ? x : device(base + movingTo);
            if (x == null || to == null) { moving = -1; return; }
            if (now - movingSince < 50) return;
            InsertionPoint p = movingTo < 0 || movingTo > moving ? to.afterDeviceInsertionPoint() : to.beforeDeviceInsertionPoint();
            if (movingTo < 0) p.copyDevices(x); else p.moveDevices(x);
            sentOff = now;
            wereNamed = names(base); toBeNamed = new ArrayList<>(wereNamed);
            if (movingTo < 0) toBeNamed.add(moving + 1, wereNamed.get(moving)); else toBeNamed.add(movingTo, toBeNamed.remove(moving));
            if (toBeNamed.size() > SIZE) toBeNamed.remove(SIZE);
            return;
        }
        /* two of the same name: nothing to see, so it is done after a while */
        if (toBeNamed.equals(wereNamed) ? now - sentOff < 400 : !names(base).equals(toBeNamed)) return;
        Map<Integer, Integer> places = new HashMap<>();
        if (movingTo < 0) for (int i = moving + 1; i < SIZE - 1; i++) places.put(base + i, base + i + 1);
        else {
            places.put(base + moving, base + movingTo);
            for (int i = Math.min(moving, movingTo); i <= Math.max(moving, movingTo); i++) if (i != moving) places.put(base + i, base + i + (i > moving ? -1 : 1));
        }
        moving = -1;
        if (!places.isEmpty()) seq.moved(places);
    }

    /** mode: 0 at the end, 1 instead of device n, 2 before it */
    private void browse(int mode, int n) {
        if (browser.exists().get()) { mine = typed = browserDirty = true; at = -1; newFrom = newAt = -1; return; }   /* one opened on the Mac: go on with that */
        InsertionPoint p = null;
        if (mode > 0) { Device d = device(n); if (d != null) p = mode == 1 ? d.replaceDeviceInsertionPoint() : d.beforeDeviceInsertionPoint(); }
        else if (view == View.TOP) p = track.endOfDeviceChainInsertionPoint();
        else if (view == View.CHAIN && empty == CHOSEN_PAD) p = seq.pad().exists().get() ? seq.pad().endOfDeviceChainInsertionPoint() : seq.pad().insertionPoint();
        else if (view == View.CHAIN && empty >= 0) p = layer(empty).endOfDeviceChainInsertionPoint();
        else if (view == View.CHAIN) for (int i = SIZE - 1; i >= 0 && p == null; i--) if (sibling(i).exists().get()) p = sibling(i).afterDeviceInsertionPoint();
        if (p == null) return;
        seq.leaving();
        askedAt = seq.now(); newFrom = mode == 0 && empty < 0 ? count() : -1; newAt = mode > 0 ? n : -1;
        p.browse();
    }
    /** newFrom: how many devices there were, when one is added at the end. newAt: the number a device gets that replaces another or goes before it. */
    private int newFrom = -1, newAt = -1;

    /* ---------- the browser */

    /** Only a browser asked for on Move is shown there. */
    private void opened(boolean open) {
        mine = open && seq.now() - askedAt < 3000;
        askedAt = -100000;
        typed = false; at = -1; openedAt = seq.now(); browserDirty = true;
    }

    private int total() { return Math.max(0, browser.resultsColumn().entryCount().get()); }

    private void browserCommand(int[] d) {
        int n = d.length > 1 ? d[1] - 64 : 0;
        switch (d[0]) {
            case 0 -> browser.cancel();
            case 1 -> { if (chosen.exists().get()) { before = newFrom; newUntil = seq.now() + 3000; if (newAt >= 0) { if (newAt >= NEST) seq.nestedPage(newAt, 0); else seq.topPage(newAt); newAt = -1; } browser.commit(); } }
            case 2 -> {
                int total = total();
                if (total == 0 || at < 0 && n < 0) return;
                for (int i = 0; i < Math.abs(n); i++) if (n > 0) browser.selectNextFile(); else browser.selectPreviousFile();
                at = Math.max(0, Math.min(total - 1, at + n));
                rows.scrollPosition().set(Math.max(0, Math.min(total - ROWS, at - 1)));
                browserDirty = true;
            }
            case 3 -> {
                String[] names = (String[]) browser.contentTypeNames().get();
                if (names == null || names.length == 0) return;
                if (nudged >= 0) return;
                at = -1; typed = browserDirty = true;
                browser.selectedContentTypeIndex().set(Math.max(0, Math.min(names.length - 1, browser.selectedContentTypeIndex().get() + n)));
            }
            case 4 -> {
                if (d.length < 3 || d[1] >= columns.length) return;
                at = -1; browserDirty = true;
                filteredAt = seq.now();
                Cursor c = (Cursor) picked[d[1]];
                for (int i = 0; i < Math.abs(d[2] - 64); i++) if (d[2] > 64) c.selectNext(); else c.selectPrevious();
            }
            case 5 -> { if (d.length > 1 && d[1] < columns.length) { at = -1; browserDirty = true; filteredAt = seq.now(); wild[d[1]].isSelected().set(true); } }
            default -> { }
        }
    }

    /** The whole text, each time a letter comes or goes. */
    void search(int[] d) {
        if (words == null || !browser.exists().get() || !mine) return;
        StringBuilder s = new StringBuilder();
        for (int i = 1; i < d.length && i <= d[0]; i++) s.append((char) d[i]);
        at = -1; browserDirty = true;
        words.set(s.toString());
    }

    private void sendBrowser() {
        Link link = seq.link();
        if (!browser.exists().get() || !mine) { link.set(Link.BROWSER, 0, new byte[] { 0 }); return; }
        /* replacing starts on the device that is there */
        if (at < 0) for (int i = 0; i < ROWS; i++) if (((BrowserItem) rows.getItemAt(i)).exists().get() && ((BrowserItem) rows.getItemAt(i)).isSelected().get()) at = Math.max(0, rows.scrollPosition().get()) + i;
        String[] names = (String[]) browser.contentTypeNames().get();
        int type = browser.selectedContentTypeIndex().get(), total = total();
        byte[] name = BitlockExtension.ascii(names != null && type >= 0 && type < names.length ? names[type] : "", 18), b = new byte[7 + name.length];
        b[0] = 1;
        for (int i = 0; i < 3; i++) { b[1 + i] = (byte) (total >> 14 - 7 * i & 127); b[4 + i] = (byte) (at + 1 >> 14 - 7 * i & 127); }
        System.arraycopy(name, 0, b, 7, name.length);
        for (int i = 0; i < ROWS; i++) { BrowserItem x = (BrowserItem) rows.getItemAt(i); line(1 + i, (x.exists().get() ? 1 : 0) | (x.isSelected().get() ? 2 : 0), (String) x.name().get()); }
        for (int k = 0; k < columns.length; k++) {
            /* a column that does not belong to this kind of content keeps its old counts */
            boolean on = picked[k].exists().get() && !wild[k].isSelected().get(), fits = on || k == columns.length - 1 || wild[k].hitCount().get() == total;
            line(1 + ROWS + k, (fits ? 1 : 0) | (on ? 2 : 0), on ? (String) picked[k].name().get() : "");
        }
        line(1 + ROWS + columns.length, words != null ? 1 : 0, words != null ? (String) words.get() : "");
        link.set(Link.BROWSER, 0, b);
    }

    private void line(int index, int flags, String text) {
        byte[] t = BitlockExtension.ascii(text == null ? "" : text, 24), b = new byte[1 + t.length];
        b[0] = (byte) flags;
        System.arraycopy(t, 0, b, 1, t.length);
        seq.link().set(Link.BROWSER, index, b);
    }
}
