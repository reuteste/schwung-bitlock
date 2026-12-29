package bitlock;

/** How the Sampler reads its "Select" value, measured in Bitwig 6.2 Beta 3: down to one of 128 steps, and those shared evenly among the slices. */
final class Slices {
    /** Bitwig's Sampler, its parameters on the slice page, and what they are called on Move. The eighth knob, how many slices, is Bitlock's own. */
    static final java.util.UUID SAMPLER = java.util.UUID.fromString("468bc14b-b2e7-45a1-9666-e83117fe404e");
    static final String PAGE = "Slice";
    static final String[] KNOBS = { "SELECT", "TRANSPOSE", "SAMPLE_START", "SPEED", "AMP_ATTACK_TIME", "AMP_RELEASE_TIME", "GAIN", "BITLOCK_COUNT" },
        NAMES = { "Slice", "Pitch", "Start", "Speed", "Attack", "Release", "Gain", "Count" };
    static final int SELECT = 0, COUNT = 7, MOST = 64;
    /** The smallest lock: Move takes anything less for none. */
    static final double LEAST = .004;

    private Slices() { }

    /** The slice, from 1, that Bitwig plays at this value. */
    static int at(double v, int count) { return (int) Math.max(0, Math.min(127, Math.floor(v * 128))) * count / 128 + 1; }

    /**
     * A value well inside a slice, but in its lower half: then locks made while the knob is at 0, where Bitwig starts, still move by
     * whole slices with it (up to 58 slices).
     */
    static double value(int slice, int count) { return (slice - 1) / (double) count + Math.max(1.1, 48.0 / count) / 128; }

    /** The lock that plays a slice from this knob value. Never 0, so that a step keeps its slice when the knob is on the same one. */
    static double lock(int slice, int count, double base) {
        double a = value(slice, count) - base;
        return Math.abs(a) >= LEAST ? a : at(base + LEAST, count) == slice ? LEAST : -LEAST;
    }
}
