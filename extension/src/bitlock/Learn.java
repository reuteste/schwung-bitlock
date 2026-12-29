package bitlock;

import com.bitwig.extension.controller.api.*;
import java.util.List;
import java.util.function.LongSupplier;

/**
 * A new knob page for what Bitwig gives none: many modules of the Grid, macros, buttons. Started from Move on the device that is shown; then every knob clicked in
 * Bitwig takes the next place. Bitwig keeps the page with the device, so it is there the next time. An extension cannot put a knob on a page by itself,
 * and it cannot delete a page (deleteObject does nothing, Bitwig 6.2 Beta 3). So a page left empty stays, and starting on it goes on there.
 */
final class Learn {
    static final int NONE = 127;
    /** How long Bitwig may take to show the new page, how long nobody clicks before it ends, and how often a place asks again (Escape in Bitwig ends the asking). */
    private static final long COMES = 3000, IDLE = 90_000, AGAIN = 1500;
    private final Sequencer seq;
    private final Link link;
    private final LongSupplier clock;
    private Sequencer.Page from, page;
    private List<String> before = List.of();
    private int at = NONE;
    private long until, askAt;

    Learn(Sequencer seq, Link link, LongSupplier clock) { this.seq = seq; this.link = link; this.clock = clock; }

    boolean on() { return from != null; }

    /** 1 and the number of a device: a new page there. 0: that is all, or never mind. */
    void command(int[] d) { if (on()) stop(); else if (d.length > 1 && d[0] == 1) start(seq.pageAt(d[1], 0)); }

    private void start(Sequencer.Page p) {
        Sequencer.Page here = seq.shown();
        boolean goesOn = p != null && here.device == p.device && here.remote != null && here.exists() && empty(here);
        if (p == null || !goesOn && seq.pageAt(p.device, p.all().length) == null) { send(); return; }   /* a page Move could not show */
        from = p; page = goesOn ? here : null; at = NONE; before = List.of(p.all()); until = clock.getAsLong() + COMES;
        if (!goesOn) p.remote.createPresetPage();
    }

    void stop() {
        if (page != null && at < Sequencer.KNOBS) knob().isBeingMapped().set(false);
        from = page = null; at = NONE; send();
    }

    private static boolean empty(Sequencer.Page p) { for (Parameter k : p.knobs) if (k.exists().get()) return false; return true; }
    private RemoteControl knob() { return (RemoteControl) page.knobs[at]; }
    private void ask() { askAt = clock.getAsLong() + AGAIN; knob().isBeingMapped().set(true); }
    void send() { link.set(Link.PAGE, 1, new byte[] { (byte) at }); }

    void tick(long now) {
        if (!on()) return;
        if (now > until) { stop(); return; }
        if (page == null) {
            String[] is = from.all(); if (is.length <= before.size()) return;
            int i = 0; while (i < before.size() && before.get(i).equals(is[i])) i++;
            page = seq.pageAt(from.device, i); if (page == null) return;
            seq.show(page); return;
        }
        if (seq.shown() != page) { stop(); return; }   /* Move went on to something else */
        if (at == NONE) {   /* where another page stood before, its knobs are still told for a moment */
            if (!page.knobs[0].exists().get()) { at = 0; until = now + IDLE; ask(); send(); }
            return;
        }
        if (page.knobs[at].exists().get()) {
            until = now + IDLE; at++;
            if (at == Sequencer.KNOBS) { stop(); return; }
            ask(); send();
        } else if (now >= askAt) ask();
    }
}
