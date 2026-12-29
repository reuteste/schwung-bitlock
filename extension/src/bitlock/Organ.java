package bitlock;

/** Bitwig's Organ has an attack and a release, but on none of its knob pages: the one called "Envelope" repeats the drawbars (6.2 Beta 3). */
final class Organ {
    static final java.util.UUID ORGAN = java.util.UUID.fromString("f2dcfe9a-7b66-4c84-984a-b25685a1c21a");
    static final String PAGE = "Envelope";
    static final String[] KNOBS = { "ATTACK", "RELEASE" }, NAMES = { "Attack", "Release" };

    private Organ() { }
}
