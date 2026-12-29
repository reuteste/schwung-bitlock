/* 16 chords of any notes. The two lower rows play them. The upper rows are a small keyboard, white keys below and black keys above, that puts
   notes into the chord played last, or takes them out. Bitwig keeps the chords, 16 for each track (OWN_CHORD, CHORDS). */
import { nameOf } from "./build.mjs"; import { fits, give, same, sounding } from "./chord.mjs";
/* half steps above C on the pads of a small keyboard */
export const WHITE = [0, 2, 4, 5, 7, 9, 11, 12], BLACK = [, 1, 3, , 6, 8, 10];
const MOST = 8, base = (e) => 48 + e.ui.oct * 12;
const keyAt = (e, p) => { const d = p < 16 ? undefined : p < 24 ? WHITE[p & 7] : BLACK[p & 7]; return d === undefined ? null : base(e) + d; };
const pc = (n) => (n % 12 + 12) % 12;

/* what any notes are, for nameOf: the root is the lowest one that has a third and a fifth above it, else simply the lowest */
export function parse(notes) {
    const set = new Set(notes.map(pc)), read = (r) => {
        const h = (d) => set.has(pc(r + d)), iv = {}; if (h(4)) iv[3] = 4; else if (h(3)) iv[3] = 3; if (h(7)) iv[5] = 7; else if (h(6) && iv[3]) iv[5] = 6; else if (h(8) && iv[3] === 4) iv[5] = 8;
        if (h(11)) iv[7] = 11; else if (h(10)) iv[7] = 10; else if (h(9) && iv[5] === 6 && iv[3] === 3) iv[7] = 9;
        if (h(2)) iv[iv[3] ? 9 : "S2"] = iv[3] ? 14 : 2; else if (h(1)) iv[9] = 13; else if (h(3) && iv[3] === 4) iv[9] = 15; if (h(5)) iv[iv[3] ? 11 : "S4"] = iv[3] ? 17 : 5; else if (h(6) && iv[5] === 7) iv[11] = 18; if (h(9) && iv[7] !== 9) iv[13] = 21; else if (h(8) && iv[5] === 7) iv[13] = 20; return iv;
    };
    const root = notes.find((r) => { const iv = read(r); return iv[3] && iv[5]; }) ?? notes[0]; return { root, iv: read(root), notes };
}
const title = (e, notes) => notes.length ? nameOf(parse(notes), e.noteName) : "EMPTY";
export const own = {
    name: "OWN", rows: ["CHORDS", "CHORDS", "KEYS", "KEYS"],
    kind: (e, p) => { const l = e.chord(p < 16 ? p : e.ui.slot), n = keyAt(e, p); return p < 16 ? l.length ? 2 : 1 : n === null ? 0 : l.includes(n) ? 2 : 1; },
    /* a key sounds the whole chord as long as it is held, unless the chord's own pad does */
    notes: (e, p) => p < 16 ? e.chord(p) : e.ui.lent.get(p)?.alone ? e.chord(e.ui.slot) : [],
    fills: (e, p) => p < 16,
    tones: (e) => { const l = e.chord(e.ui.slot); return l.length ? l : [e.ui.note]; },
    light(e, p, x) {
        const { C, m, ui } = e, n = keyAt(e, p);
        if (p > 15) return n === null ? C.Black : x.on ? C.White : e.chord(ui.slot).includes(n) ? C.BrightOrange : C.BurntSienna;
        const l = e.chord(p); return x.on || l.length && x.held.length && fits(m.held, l) ? C.White : l.length && same(sounding(m), l) ? C.NeonGreen : !e.holding() && p === ui.slot ? C.LightGrey : l.length ? x.col : C.DarkGrey;
    },
    press(e, p, notes, v) {
        const { ui } = e; ui.slot = p; ui.force = v; if (!notes.length) { ui.onStep = null; return e.show(); }
        if (e.holding() && e.m.clip.notes) { ui.onStep = p; give(e, notes, v); }
        if (e.link.up) e.toast(title(e, notes));
    },
    tap(e, p) {
        const { ui, m } = e, n = keyAt(e, p); if (n === null) return false; ui.lent.set(p, { alone: false });
        if (e.holding() && m.clip.notes && ui.onStep === null) {   /* the step has one of these chords: then that one is meant */
            const at = m.held.step === e.steps()[0] ? [ui.slot, ...Array(16).keys()].find((i) => fits(m.held, e.chord(i))) : undefined;
            if (at === undefined) { ui.used = true; e.toast("PLAY A CHORD FIRST"); return true; } ui.onStep = ui.slot = at;
        }
        const l = e.chord(ui.slot), next = l.includes(n) ? l.filter((x) => x !== n) : [...l, n].sort((a, b) => a - b); if (next.length > MOST) { e.toast("8 NOTES AT MOST"); return true; }
        ui.lent.set(p, { alone: !e.pressed(ui.slot) }); e.store(ui.slot, next);
        if (e.holding() && m.clip.notes) { ui.used = true; give(e, next, ui.force); }
        return true;
    },
    arrows(e, d) { e.ui.oct = Math.max(-3, Math.min(4, e.ui.oct + d)); e.toast("KEYS FROM " + e.noteName(base(e))); },
    picture(e) {
        const l = e.chord(e.ui.slot), names = l.map(e.noteName), wide = names.join("  ");
        return { title: "OWN CHORD", key: "PAD " + (e.ui.slot + 1), name: title(e, l), notes: l, line: !l.length ? "PICK NOTES ON THE UPPER PADS" : l.length < 6 ? wide : names.map((t) => t.replace(/-?\d+$/, "")).join(" "), shape: "KEYS FROM " + e.noteName(base(e)) };
    },
};
