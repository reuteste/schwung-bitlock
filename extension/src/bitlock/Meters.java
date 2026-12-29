package bitlock;

import com.bitwig.extension.callback.*;
import com.bitwig.extension.controller.api.*;
import java.util.*;

/** What moves by itself: the levels of the eight tracks Move shows, and the note a Tuner hears. Only sent while Move shows it, at most 25 times a second. */
final class Meters {
    private static final int EVERY = 40, EIGHT = Mixer.SHOWN * 2;
    /** Bitwig's Tuner, the only device with a tuner inside. */
    private static final UUID TUNER = UUID.fromString("e0ec7fdd-8b04-468b-8ebe-d320495957dc");
    private final Link link;
    /** left and right of each track, 0 to 127 */
    private final byte[] level = new byte[Mixer.STRIPS * 2];
    private final Map<Device, TunerOutput> tuners = new HashMap<>();
    private Device shown;
    private boolean levels, levelDirty, tunerDirty = true;
    private int[] levelOf = { };
    private long levelAt, tunerAt;

    Meters(Track[] strips, Link link) {
        this.link = link;
        for (int i = 0; i < level.length; i++) {
            int n = i;
            strips[i / 2].addVuMeterObserver(128, i % 2, true, v -> { level[n] = (byte) Math.max(0, Math.min(127, v)); levelDirty = true; });
        }
    }

    /** Every device Move can show may be a Tuner. */
    void device(Device d) {
        TunerOutput t = d.createSpecificBitwigDevice(TUNER).createTunerOutput();
        tuners.put(d, t);
        t.exists().addValueObserver((BooleanValueChangedCallback) v -> heard(d));
        t.confidence().addValueObserver((DoubleValueChangedCallback) v -> heard(d));
        t.errorCents().addValueObserver((DoubleValueChangedCallback) v -> heard(d));
        t.pitchHz().addValueObserver((DoubleValueChangedCallback) v -> heard(d));
        t.detectedNote().addValueObserver((StringValueChangedCallback) v -> heard(d));
    }

    private void heard(Device d) { if (d == shown) tunerDirty = true; }

    /** show: Move has a screen with levels; of: of which tracks; device: the one whose knobs it shows, or null */
    void tick(long now, boolean show, int[] of, Device device) {
        if (show && (!levels || !Arrays.equals(of, levelOf))) levelDirty = true;
        levels = show; levelOf = of;
        if (device != shown) { shown = device; tunerDirty = true; tunerAt = 0; }
        if (levels && levelDirty && now - levelAt >= EVERY) { levelDirty = false; levelAt = now; Arrays.stream(of).map(t -> t / Mixer.SHOWN).distinct().forEach(b -> link.set(Link.METER, b, Arrays.copyOfRange(level, b * EIGHT, (b + 1) * EIGHT))); }
        if (tunerDirty && now - tunerAt >= EVERY) { tunerDirty = false; tunerAt = now; link.set(Link.TUNER, 0, tuner(shown == null ? null : tuners.get(shown))); }
    }

    private static byte[] tuner(TunerOutput t) {
        if (t == null || !t.exists().get()) return new byte[] { 0 };
        byte[] note = BitlockExtension.ascii(((String) t.detectedNote().get()).replace('\u266f', '#').replace('\u266d', 'b'), 6), b = new byte[7 + note.length];
        double sure = t.confidence().get();
        int cents = (int) Math.round((clamp(t.errorCents().get(), -50, 50) + 50) * 10), hz = (int) Math.round(clamp(t.pitchHz().get(), 0, 99999) * 10);
        /* a weak reading must not look like none */
        b[0] = 1; b[1] = (byte) (sure > 0 ? Math.max(1, Math.round(clamp(sure, 0, 1) * 127)) : 0); b[2] = (byte) (cents >> 7); b[3] = (byte) (cents & 127);
        b[4] = (byte) (hz >> 14); b[5] = (byte) (hz >> 7 & 127); b[6] = (byte) (hz & 127);
        System.arraycopy(note, 0, b, 7, note.length);
        return b;
    }

    private static double clamp(double v, double a, double b) { return Math.max(a, Math.min(b, v)); }
}
