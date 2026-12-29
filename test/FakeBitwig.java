import com.bitwig.extension.controller.api.*;
import java.lang.reflect.*;
import java.util.*;

/** Just enough of Bitwig's API to run Sequencer: any interface answers, values can be observed, one clip holds notes. */
final class FakeBitwig {
    /** An object of the API. Children and values are made on first use. */
    final class Node implements InvocationHandler {
        final Class<?> type; final String path; final Map<String, Object> kids = new HashMap<>(); final List<Object> observers = new ArrayList<>(); Object value, unseen; double raw; int wanted = 1;
        Node(Class<?> type, String path) { this.type = type; this.path = path; }
        Object proxy;
        public Object invoke(Object p, Method m, Object[] a) throws Throwable {
            String n = m.getName(); Class<?> r = m.getReturnType();
            if (n.equals("hashCode")) return System.identityHashCode(this);
            if (n.equals("equals")) return p == a[0];
            if (n.equals("toString")) return path;
            /* as in Bitwig: counted, and what is not subscribed neither reports nor changes for the reader */
            if (n.equals("unsubscribe")) { if (wanted < 1) throw new IllegalStateException("unsubscribe called more times than subscribe: " + path); wanted--; return null; }   /* as Bitwig does */
            if (n.equals("subscribe")) { if (++wanted == 1 && unseen != null) { Object v = unseen; later.add(() -> { if (unseen == v) put(v); }); } return null; }
            Object special = clipCall(this, n, a);
            if (special != SKIP) return special;
            if (n.startsWith("add") && n.endsWith("Observer")) { if (n.equals("addValueObserver")) { observers.add(a[a.length - 1]); if (value != null) fire(a[a.length - 1], value); } else kids.put(n.equals("addVuMeterObserver") ? n + a[1] : n, a[a.length - 1]); return null; }
            if (n.equals("get") && wanted < 1) throw new IllegalStateException("read while not subscribed: " + path);
            if (n.equals("setMidiCallback")) { kids.put(n, a[0]); return null; }
            if (n.equals("getRaw")) return raw;
            if (n.equals("get") || n.equals("getAsDouble") || n.equals("getAsInt")) return value != null ? value : zero(r);
            if (n.equals("set") || n.equals("setImmediately")) { log.add(path + "=" + a[0]); put(a[0]); return null; }
            if (r.isInterface() && !r.getName().startsWith("java")) { String k = n + (a == null ? "" : Arrays.toString(Arrays.stream(a).filter(x -> x instanceof Integer || x instanceof UUID && n.startsWith("createSpecific") || (n.endsWith("Setting") || n.equals("createCursorDevice") || n.equals("createCursorRemoteControlsPage") || n.equals("createParameter") || n.equals("createLastClickedParameter")) && x instanceof String).toArray())); if (n.equals("getItemAt")) r = type == DeviceLayerBank.class ? DeviceLayer.class : type == BrowserResultsItemBank.class ? BrowserResultsItem.class : type == DeviceBank.class ? Device.class : type == SendBank.class ? Send.class : type == DrumPadBank.class ? DrumPad.class : type == SceneBank.class ? Scene.class : type == TrackBank.class ? Track.class : type == StemBank.class ? Stem.class : type == ClipLauncherSlotBank.class ? ClipLauncherSlot.class : r; if (n.equals("createCursorItem")) r = type == BrowserFilterColumn.class || type.getSimpleName().endsWith("FilterColumn") ? CursorBrowserFilterItem.class : CursorBrowserResultItem.class; return node(this, k, r).proxy; }
            if (r == void.class) { log.add(path + "." + n + (a == null ? "" : Arrays.toString(a))); return null; }
            return zero(r);
        }
        /** The value behind the one from 0 to 1. Bitwig works it out, here a test says it. */
        void raw(double v) { raw = v; Object o = kids.get("addRawValueObserver"); if (o != null) fire(o, v); }
        void put(Object v) { if (wanted < 1) { unseen = v; return; } unseen = null; value = v; for (Object o : new ArrayList<>(observers)) fire(o, v); }
    }
    static final Object SKIP = new Object();
    static Object zero(Class<?> r) { return r == boolean.class ? (Object) false : r == int.class ? (Object) 0 : r == double.class ? (Object) 0.0 : r == String.class || r == Object.class ? "" : null; }
    static void fire(Object cb, Object... args) {
        for (Method m : cb.getClass().getInterfaces()[0].getMethods()) if (Modifier.isAbstract(m.getModifiers()) && m.getParameterCount() == args.length) { try { m.setAccessible(true); m.invoke(cb, args); } catch (InvocationTargetException e) { throw new RuntimeException(e.getCause()); } catch (Exception e) { continue; } return; }
        throw new IllegalStateException("no callback for " + Arrays.toString(args) + " on " + cb.getClass());
    }
    final List<String> log = new ArrayList<>();
    Node make(Class<?> t, String path) { Node n = new Node(t, path); n.proxy = Proxy.newProxyInstance(t.getClassLoader(), new Class<?>[] { t }, n); return n; }
    Node node(Node of, String k, Class<?> r) { return (Node) of.kids.computeIfAbsent(k, x -> make(r, of.path + "." + k)); }
    Node find(Node n, String... path) { for (String s : path) { n = (Node) n.kids.get(s); if (n == null) throw new IllegalArgumentException("missing " + s); } return n; }

    /* ---------- the clip */
    static final class Note { double vel, dur, offset, chance = 1, curve, velEnd, velCurve, transpose, spread, release = .5, gain, pan, timbre, pressure; boolean chanceOn, occOn, recOn, repOn, muted; NoteOccurrence occ = NoteOccurrence.ALWAYS; int len = 1, mask = 1, count = 1; final Map<Object, Double> mod = new LinkedHashMap<>(); }
    final TreeMap<Integer, Note> notes = new TreeMap<>();          /* x * 2048 + channel * 128 + y */
    final Deque<Runnable> later = new ArrayDeque<>();             /* Bitwig applies edits a moment afterwards */
    Object noteObserver; final Map<Integer, Object> steps = new HashMap<>();
    static int id(int c, int x, int y) { return x * 2048 + c * 128 + y; }
    /** Ticks until Bitwig has done what it was told. */
    int lag = 1, ticks;
    void settle() { if (++ticks % lag == 0) while (!later.isEmpty()) { later.poll().run(); clash(); } }
    /** Real Bitwig damages equal notes that overlap: the second begins later. No mode that knows its line should let that happen. */
    boolean strict;
    private void clash() {
        if (strict) for (Map.Entry<Integer, Note> a : notes.entrySet()) for (int x = a.getKey() / 2048 + 1; x * .25 < a.getKey() / 2048 * .25 + a.getValue().dur - 1e-6; x++)
            if (notes.containsKey(x * 2048 + a.getKey() % 2048)) log.add("CLASH of " + a.getKey() % 128 + " on " + a.getKey() / 2048 + " and " + x);
    }
    void changed(int id) { if (noteObserver != null) fire(noteObserver, step(id)); }
    void touch(int id) { changed(id); }
    private Object step(int id) { return steps.computeIfAbsent(id, i -> Proxy.newProxyInstance(NoteStep.class.getClassLoader(), new Class<?>[] { NoteStep.class }, (p, m, a) -> noteCall(i, m, a))); }
    private Object noteCall(int id, Method m, Object[] a) throws Exception {
        String n = m.getName(); Note o = notes.get(id);
        switch (n) {
            case "x": return id / 2048; case "y": return id % 128; case "channel": return id / 128 % 16; case "toString": return "note" + id; case "hashCode": return id; case "equals": return p(a[0], id);
            case "state": for (Object s : Class.forName("com.bitwig.extension.controller.api.NoteStep$State").getEnumConstants()) if (s.toString().equals(o == null ? "Empty" : "NoteOn")) return s; throw new IllegalStateException();
        }
        if (n.startsWith("set")) { Object v = a[a.length - 1]; later.add(() -> { Note w = notes.get(id); if (w == null) { log.add("LOST " + n + " on empty step " + id / 2048); return; }
            switch (n) { case "setVelocity" -> w.vel = (double) v; case "setDuration" -> w.dur = (double) v; case "setOffset" -> w.offset = (double) v; case "setChance" -> w.chance = (double) v; case "setIsChanceEnabled" -> w.chanceOn = (boolean) v;
                case "setIsOccurrenceEnabled" -> w.occOn = (boolean) v; case "setOccurrence" -> w.occ = (NoteOccurrence) v; case "setIsRecurrenceEnabled" -> w.recOn = (boolean) v; case "setRecurrence" -> { w.len = (int) a[0]; w.mask = (int) a[1]; }
                case "setIsRepeatEnabled" -> w.repOn = (boolean) v; case "setRepeatCount" -> w.count = (int) v; case "setRepeatCurve" -> w.curve = (double) v; case "setRepeatVelocityEnd" -> w.velEnd = (double) v; case "setTranspose" -> w.transpose = (double) v; case "setRepeatVelocityCurve" -> w.velCurve = (double) v; case "setVelocitySpread" -> w.spread = (double) v; case "setReleaseVelocity" -> w.release = (double) v; case "setGain" -> w.gain =  2 * (double) v; case "setPan" -> w.pan = (double) v; case "setTimbre" -> w.timbre = (double) v; case "setPressure" -> w.pressure = (double) v;
                case "setIsMuted" -> w.muted = (boolean) v;
                case "setModulation" -> { if ((double) v == 0) w.mod.remove(a[0]); else w.mod.put(a[0], (double) v); } default -> throw new IllegalStateException(n); }
            /* seen in real Bitwig: removing a lock is not always reported, and a change of the velocity or the repeats never. Muting is, at once */
            if (!(n.equals("setModulation") && (double) v == 0 || n.equals("setVelocity") || n.equals("setRepeatCount") || n.equals("setIsRepeatEnabled"))) changed(id); }); return null; }
        if (o == null) return zero(m.getReturnType());
        return switch (n) { case "velocity" -> o.vel; case "duration" -> o.dur; case "offset" -> o.offset; case "chance" -> o.chance; case "isChanceEnabled" -> o.chanceOn; case "isOccurrenceEnabled" -> o.occOn; case "occurrence" -> o.occ;
            case "isRecurrenceEnabled" -> o.recOn; case "recurrenceLength" -> o.len; case "recurrenceMask" -> o.mask; case "isRepeatEnabled" -> o.repOn; case "isMuted" -> o.muted; case "repeatCount" -> o.count; case "repeatCurve" -> o.curve; case "repeatVelocityEnd" -> o.velEnd;
            case "transpose" -> o.transpose; case "repeatVelocityCurve" -> o.velCurve; case "velocitySpread" -> o.spread; case "releaseVelocity" -> o.release; case "gain" -> o.gain; case "pan" -> o.pan; case "timbre" -> o.timbre; case "pressure" -> o.pressure; case "modulation" -> o.mod.getOrDefault(a[0], 0.0); default -> zero(m.getReturnType()); };
    }
    private boolean p(Object x, int id) { return x == steps.get(id); }
    private void remove(int id) { if (notes.remove(id) != null) changed(id); }
    private Object clipCall(Node n, String m, Object[] a) {
        if (n.type != PinnableCursorClip.class) {
            if (m.equals("scheduleTask")) { later.add((Runnable) a[0]); return null; }
            if (m.equals("createEmptyClip")) { log.add("createEmptyClip" + Arrays.toString(a)); return null; }
            if (m.equals("addHasContentObserver") || m.equals("addIsPlayingObserver") || m.equals("addIsRecordingObserver") || m.equals("addIsRecordingQueuedObserver") || m.equals("addIsPlaybackQueuedObserver") || m.equals("addIsStopQueuedObserver")) { n.kids.put(m, a[0]); return null; }
            return SKIP;
        }
        switch (m) {
            case "addNoteStepObserver": noteObserver = a[0]; return null;
            case "getStep": return step(id((int) a[0], (int) a[1], (int) a[2]));
            case "setStep": { if (a.length < 5) return null; int id = id((int) a[0], (int) a[1], (int) a[2]); int v = (int) a[3]; double d = (double) a[4]; later.add(() -> { Note o = new Note(); o.vel = v / 127.0; o.dur = d; notes.put(id, o); changed(id); }); return null; }
            case "clearStep": { int id = id((int) a[0], (int) a[1], (int) a[2]); later.add(() -> remove(id)); return null; }
            case "clearStepsAtX": { int from = id((int) a[0], (int) a[1], 0); later.add(() -> { for (int i = from; i < from + 128; i++) remove(i); }); return null; }
            case "moveStep": { int from = id((int) a[0], (int) a[1], (int) a[2]), to = from + (int) a[3] * 2048 + (int) a[4]; later.add(() -> { Note o = notes.remove(from); if (o == null) return; changed(from); notes.put(to, o); changed(to); }); return null; }
            default: return SKIP;
        }
    }
}
