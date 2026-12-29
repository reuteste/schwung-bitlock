package bitlock.names;

import com.bitwig.extension.controller.api.*;
import java.nio.file.*;
import java.util.*;

/**
 * Can the knobs of modulators be reached by address, "MODULATORS/<slot>/CONTENTS/<id>"? Works on the device Names has put on its own track.
 * Bitwig tells no list of ids; these stand in the presets that come with it.
 */
final class Patch {
    static final UUID POLYMER = UUID.fromString("8f58138b-03aa-4e9d-83bd-a038c99a4ed5"), POLY_GRID = UUID.fromString("a33bba66-8cd4-4f89-aee5-68bf67f70a54");
    static final int SLOTS = 16;
    static final String[] IDS = ("VALUE V1 V2 V3 V4 S1 S2 S3 S4 B1 VA VBB VB SA SB X Y SX SY TL TR BL BR SELECT AMOUNT DEPTH RATE RATE_BEAT TIME BEAT_TIME SMOOTH SMOOTHING PHASE PHASE_MOD SHAPE FORM CURVE BIPOLAR INVERT "
        + "ATTACK DECAY SUSTAIN RELEASE ATTACK_TIME DECAY_TIME HOLD_TIME RELEASE_TIME SUSTAIN_LEVEL ATTACK_SHAPE DECAY_SHAPE RELEASE_SHAPE T1 T2 T3 T4 V0 CURVE_1 CURVE_2 CURVE_3 CURVE_4 LOOP SYNC SINGLE_TRIGGER LOOPING "
        + "GAIN DRIVE LOW_CUT HIGH_CUT MODE TIMEBASE TRIGGER SHUFFLE OFFSET FEEDBACK LAG A B MIX X0 X1 X2 X3 STEPS REVERSE PENDULUM INCREMENT CC CHANNEL VELOCITY_DEPTH FILL CROSSFADE PLAYING CLOCK_RATE_MOD CLOCK_TIMEBASE CLOCK_RATE "
        + "STEP1 STEP2 STEP3 STEP4 STEP5 STEP6 STEP7 STEP8 PITCH0 PITCH1 PITCH11 CH1 CH2 CH16 DELAY FADE_IN TABLE_INDEX SPREAD LOW HIGH ROOT PRESSURE TIMBRE VELOCITY RELATIVE_TIMBRE RELEASE_VELOCITY TIME_MODE RATE_MODE RETRIGGER "
        + "RECTIFY INPUT_SELECT ENABLE_FILTER LEVELS QUANTIZE CENTER LABEL").split(" ");

    private final Names main; private final ControllerHost host; private final CursorTrack track; private final Device device;
    private final Parameter[][] at = new Parameter[SLOTS][IDS.length];
    private final Parameter[] grid = new Parameter[SLOTS];
    private final LastClickedParameter[] clicks = new LastClickedParameter[2];
    private final Map<String, Parameter> odd = new LinkedHashMap<>();
    private final Map<String, String> names = new HashMap<>();
    private volatile String[] direct = {};
    static final String[] OTHER = other();
    /** Other ways to write the address, and knobs that are surely there. */
    static String[] other() {
        List<String> l = new ArrayList<>(List.of("OUTPUT", "CONTENTS/OUTPUT", "PITCH", "CONTENTS/PITCH", "CUTOFF", "GAIN", "CONTENTS/MODULES/14/CONTENTS/PITCH", "MODULES/14/CONTENTS/PITCH", "CONTENTS/MODULES/14/PITCH", "CONTENTS/MODULES/4/CONTENTS/CUTOFF", "GLIDE_TIME", "GLIDE", "VELOCITY_SENSITIVITY", "VEL_SENS", "PAN", "MIX"));
        for (int n = 0; n < 12; n++) for (String v : new String[] { "VALUE", "V1", "AMOUNT" }) for (String w : new String[] { "../MODULATORS/%d/CONTENTS/%s", "/MODULATORS/%d/CONTENTS/%s", "//MODULATORS/%d/CONTENTS/%s", "./../MODULATORS/%d/CONTENTS/%s", "MODULATORS/%d/%s", "CONTENTS/MODULATORS/%d/CONTENTS/%s", "CONTENTS/MODULATORS/%d/%s", "MODULATORS/%d/CONTENTS/CONTENTS/%s", "MODULATORS.%d.CONTENTS.%s", "MODULATOR_%d/%s" }) l.add(String.format(w, n, v));
        return l.toArray(new String[0]);
    }
    private final ModulationSourceBank sources;
    private final PinnableCursorClip clip;
    private final Transport transport;

    Patch(Names main, ControllerHost host, CursorTrack track, Device device) {
        this.main = main; this.host = host; this.track = track; this.device = device;
        SpecificBitwigDevice p = device.createSpecificBitwigDevice(POLYMER), g = device.createSpecificBitwigDevice(POLY_GRID);
        for (int s = 0; s < SLOTS; s++) { for (int i = 0; i < IDS.length; i++) at[s][i] = watch(p.createParameter("MODULATORS/" + s + "/CONTENTS/" + IDS[i])); grid[s] = watch(g.createParameter("MODULATORS/" + s + "/CONTENTS/VALUE")); }
        for (String x : OTHER) odd.put(x, watch(p.createParameter(x)));
        odd.put("Organ ATTACK", watch(device.createSpecificBitwigDevice(UUID.fromString("f2dcfe9a-7b66-4c84-984a-b25685a1c21a")).createParameter("ATTACK")));
        device.addDirectParameterIdObserver(x -> direct = (String[]) (Object) x);
        device.addDirectParameterNameObserver(40, (id, name) -> names.put(id, name));
        sources = device.createModulationSourceBank(48); sources.itemCount().markInterested();
        for (int i = 0; i < 48; i++) { ModulationSource m = (ModulationSource) sources.getItemAt(i); m.exists().markInterested(); m.name().markInterested(); m.outputValue().markInterested(); }
        clip = track.createLauncherCursorClip("DNC", "Device Names Clip", 16, 128); clip.exists().markInterested(); clip.setStepSize(.25); clip.addNoteStepObserver(s -> { });
        for (int i = 0; i < clicks.length; i++) { clicks[i] = host.createLastClickedParameter("DNL" + i, "Names Clicked " + i); clicks[i].isLocked().markInterested(); watch(clicks[i].parameter()); }
        transport = host.createTransport(); transport.isPlaying().markInterested(); track.volume().value().markInterested();
    }
    private static Parameter watch(Parameter p) {
        SettableRangedValue v = p.value();
        for (Value x : new Value[] { p.exists(), p.name(), v, v.displayedValue(), v.discreteValueCount(), v.discreteValueNames(), v.getOrigin(), p.modulatedValue() }) x.markInterested();
        return p;
    }
    private static String show(Parameter p) {
        String[] o = p.value().discreteValueNames().get();
        return "'" + p.name().get() + "' " + String.format(Locale.ROOT, "%.3f", p.value().get()) + " (" + p.value().displayedValue().get() + ") steps " + p.value().discreteValueCount().get() + (o != null && o.length > 0 ? " " + Arrays.toString(o) : "")
            + String.format(Locale.ROOT, " origin %.2f", p.value().getOrigin().get());
    }

    void state() {
        for (int s = 0; s < SLOTS; s++) { StringBuilder b = new StringBuilder(); for (int i = 0; i < IDS.length; i++) if (at[s][i].exists().get()) b.append("\n      ").append(IDS[i]).append(' ').append(show(at[s][i])); if (b.length() > 0) main.log("    slot " + s + b); if (grid[s].exists().get()) main.log("    grid slot " + s + " VALUE " + show(grid[s])); }
        int none = 0; for (var e : odd.entrySet()) if (e.getValue().exists().get()) main.log("    other " + e.getKey() + " " + show(e.getValue())); else none++;
        main.log("    other: " + none + " of " + odd.size() + " do not exist");
        StringBuilder d = new StringBuilder("    direct " + direct.length + ":"); for (String x : direct) d.append(" ").append(x).append("=").append(names.get(x)); main.log(d.toString());
        StringBuilder b = new StringBuilder("    sources " + sources.itemCount().get() + ":");
        for (int i = 0; i < 48; i++) { ModulationSource m = (ModulationSource) sources.getItemAt(i); if (m.exists().get()) b.append(" ").append(m.name().get()).append(","); }
        main.log(b.toString());
    }

    /** Which value a source has, before and after a knob was set by its direct id. */
    private String outputs() { StringBuilder b = new StringBuilder(); for (int i = 0; i < 48; i++) { ModulationSource m = (ModulationSource) sources.getItemAt(i); if (m.exists().get()) b.append(String.format(Locale.ROOT, " %s=%.2f", m.name().get(), m.outputValue().get())); } return b.toString(); }
    void direct(String rest) {
        String[] a = rest.split(" "); double v = Double.parseDouble(a[0]);
        main.log("    before" + outputs());
        for (int i = 1; i < a.length; i++) device.setDirectParameterValueNormalized(a[i], v, 1);
        host.scheduleTask(() -> main.log("    after " + outputs() + "\nDONE direct"), 400);
    }
    void clicked() {
        for (LastClickedParameter c : clicks) main.log("    clicked " + (c.parameter().exists().get() ? show(c.parameter()) : "-") + " locked " + c.isLocked().get());
        main.log("DONE clicked");
    }
    void hold(int i, boolean on) { clicks[i].isLocked().set(on); }

    void mod(String file) { device.modulatorInsertionPoint().insertFile(file); }

    /** A lock on the first modulator that has this id: written, read back, then played with the track turned down. */
    void lock(String id) {
        int i = Arrays.asList(IDS).indexOf(id); Parameter q = id.equals("clicked0") ? clicks[0].parameter() : id.equals("clicked1") ? clicks[1].parameter() : null; for (int s = 0; i >= 0 && s < SLOTS && q == null; s++) if (at[s][i].exists().get()) q = at[s][i];
        if (q == null) { main.log("    no " + id); return; }
        Parameter p = q; double loud = track.volume().value().get(), old = p.value().get();
        track.volume().value().setImmediately(0); p.value().setImmediately(.25); track.clipLauncherSlotBank().createEmptyClip(0, 4);
        host.scheduleTask(() -> { main.log("    set to .25, reads " + show(p) + ", clip " + clip.exists().get()); for (int x = 0; x < 16; x += 4) clip.setStep(0, x, 48, 100, .5); }, 500);
        host.scheduleTask(() -> { clip.getStep(0, 4, 48).setModulation(p, .5); clip.getStep(0, 12, 48).setModulation(p, -.2); }, 900);
        host.scheduleTask(() -> { main.log("    lock on steps 0, 4, 12 reads " + clip.getStep(0, 0, 48).modulation(p) + ", " + clip.getStep(0, 4, 48).modulation(p) + ", " + clip.getStep(0, 12, 48).modulation(p)); ((ClipLauncherSlot) track.clipLauncherSlotBank().getItemAt(0)).launch(); }, 1300);
        StringBuilder b = new StringBuilder("    played:"); double[] last = { -1 };
        for (int t = 1400; t < 6000; t += 25) host.scheduleTask(() -> { double v = p.modulatedValue().get(); if (Math.abs(v - last[0]) > .002) { b.append(String.format(Locale.ROOT, " %.3f", v)); last[0] = v; } }, t);
        host.scheduleTask(() -> { transport.stop(); main.log(b.toString()); p.value().setImmediately(old); track.volume().value().setImmediately(loud); main.log("DONE lock"); }, 6100);
    }
}
