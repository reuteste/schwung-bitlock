package bitlock;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Set;

/** The exchangeable parts of Polymer, Filter+ and Sweep. Bitwig does not say which are chosen, but it names their knob pages after them. */
final class Modules {
    private static final Set<String> OSCILLATORS = Set.of("Sine", "Triangle", "Pulse", "Sawtooth", "Union", "Phase-1", "Swarm", "Bite", "Wavetable", "Scrawl"),
        FILTERS = Set.of("Low-pass MG", "Low-pass LD", "Low-pass SK", "Sallen-Key", "SVF", "Comb", "XP", "Vowels", "Fizz", "Rasp", "Ripple");
    private Modules() { }

    /**
     * The oscillator and the filter, or nothing; for Sweep the second filter too. The oscillator is empty if it has no page (Scrawl, which you
     * draw with the mouse). Filter+ and Sweep have a waveshaper in its place, and only Saturator has a page.
     */
    static List<String> chosen(String[] pages) {
        List<String> filters = Arrays.stream(pages).filter(FILTERS::contains).limit(2).toList();
        if (filters.isEmpty()) return List.of();
        List<String> all = new ArrayList<>(List.of(Arrays.stream(pages).filter(p -> OSCILLATORS.contains(p) || p.equals("Saturator")).findFirst().orElse("")));
        all.addAll(filters);
        return all;
    }
}
