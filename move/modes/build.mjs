/* Chords put together by hand. The two lower rows play them, one on each note of the scale. The third row switches the 3rd, 5th, 7th ... on and
   off, for all of them. On top: turn the chord over, open it, a bass note, and four stored sets of switches.
   Bitwig only remembers the switches (settings SWITCHES per track, SETS for the project); a chord is made here. */
import { V } from "../link.mjs"; import { fits, give, key, same, sounding } from "./chord.mjs"; import { melodic, scaleOf } from "./melodic.mjs";
/* in the order of the pads: name on the screen, and how many notes of the scale above the root */
export const PARTS = [["3", 2], ["5", 4], ["7", 6], ["9", 8], ["11", 10], ["13", 12], ["S2", 1], ["S4", 3]];
const THIRDS = 0b11000001;   /* 3rd, sus2 and sus4: only one of them at a time, so there are never more than eight notes */
const START = [0b11, 0b111, 0b1101, 0b10000010], HELD = 300;   /* triad, 7th, 9th and sus4, as the rows of CHORD */
const count = (on) => { let n = 0; for (; on; on &= on - 1) n++; return n; };
/* SWITCHES: 8 bits for the parts, open, bass, 3 bits for the turns, and one that says it was ever set. SETS: 8 bits and such a one */
const read = (e) => { const v = e.get(V.SWITCHES), s = v >> 13 ? { on: v & 255, open: !!(v & 256), bass: !!(v & 512), inv: v >> 10 & 7 } : { on: START[0], open: false, bass: false, inv: 0 }; s.inv = Math.min(s.inv, count(s.on)); return s; };
const setOf = (e, i) => { const v = e.get(V.SETS + i); return v >> 8 ? v & 255 : START[i]; };
const up = (a, b) => a - b;

/* the chord on a note of the scale: { root, iv: part -> half steps above it, notes: low to high } */
export function make(e, at, s = read(e)) {
    const { root: r, notes: scale } = key(e), l = scale.length, deg = (d) => 48 + r + e.ui.oct * 12 + Math.floor(d / l) * 12 + scale[d % l], root = deg(at), iv = {};
    PARTS.forEach(([name, d], i) => { if (s.on >> i & 1) iv[name] = deg(at + d) - root; });
    let n = [root, ...Object.values(iv).map((d) => root + d)].sort(up);
    for (let i = 0; i < s.inv && i < n.length - 1; i++) n = [...n.slice(1), n[0] + 12].sort(up);
    if (s.open) n = n.map((x, i) => i % 2 ? x + 12 : x); if (s.bass) n.push(root - 12);
    n = [...new Set(n)].sort(up); return { root, iv, bass: s.bass, notes: n[0] < 0 || n.at(-1) > 127 ? [] : n };
}
/* in capitals, as the screen has no others: "C MAJ9", "G 7 SUS4", "C MAJ/E" */
export function nameOf({ root, iv, bass, notes }, noteName) {
    const pitch = (n) => noteName(n).replace(/-?\d+$/, ""), t = iv[3], f = iv[5], s = iv[7], sus = iv.S2 !== undefined || iv.S4 !== undefined, only = Object.keys(iv).length; let q = "", num = "", more = ""; const add = [];
    if (t === 3) q = f === 6 && (s === undefined || s === 9) ? "DIM" : "MIN";
    if (s !== undefined) {
        if (s === 11) q += q ? " MAJ" : "MAJ";
        const top = iv[9] !== 14 ? 7 : iv[13] === 21 ? 13 : iv[11] === 17 ? 11 : 9; num = top; if (iv[11] === 17 && top < 11) add.push(11); if (iv[13] === 21 && top < 13) add.push(13);
    } else {
        if (iv[13] === 21) num = iv[9] === 14 ? "6/9" : "6"; else if (iv[9] === 14) add.push(9); if (iv[11] === 17) add.push(11);
        if (t === 4 && f === 8) q = "AUG"; else if (t === 4 && !num && !add.length) q = "MAJ";
    }
    if (add.length) more = " ADD" + add.join(" ");
    if (iv.S4 !== undefined) more = " SUS4" + more; if (iv.S2 !== undefined) more = " SUS2" + more;
    if (t === undefined && !sus) { if (only === 1 && f === 7) num = "5"; else if (only) more += " NO3"; }
    if (f === 6 && q !== "DIM") more += "-5"; if (f === 8 && q !== "AUG") more += "+5";
    if (iv[9] === 13) more += "-9"; if (iv[9] === 15) more += "+9"; if (iv[11] === 16) more += "-11"; if (iv[11] === 18) more += "+11"; if (iv[13] === 20) more += "-13";
    const low = bass || !notes.length ? root : notes[0]; return `${pitch(root)} ${q}${num}${more}`.replace(/ +/g, " ").trim() + (pitch(low) === pitch(root) ? "" : "/" + pitch(low));
}
const degree = (p) => (p & 7) + (p >> 3) * 7;
export const build = {
    name: "BUILD", rows: ["CHORDS", "CHORDS", "3RD-13TH", "INV, SETS"], stores: true,
    kind: (e, p) => { const s = read(e); return p < 16 ? (p & 7) % 7 ? 1 : 2 : p < 24 ? s.on >> (p & 7) & 1 ? 2 : 1 : p > 27 ? setOf(e, p - 28) === s.on ? 2 : 1 : (p < 26 ? s.inv : p < 27 ? s.open : s.bass) ? 2 : 1; },
    notes: (e, p) => p < 16 ? make(e, degree(p)).notes : [],
    tones: (e) => { const t = make(e, e.ui.root).notes; return t.length ? t : [60, 64, 67]; },
    light(e, p, x) {
        const { C, m } = e;
        if (p < 16) {
            const n = this.notes(e, p); if (!n.length) return C.Black;
            return x.on || x.held.length && fits(m.held, n) ? C.White : same(sounding(m), n) ? C.NeonGreen : !e.holding() && degree(p) === e.ui.root ? C.LightGrey : (p & 7) % 7 === 0 ? x.col : C.DarkGrey;
        }
        const on = this.kind(e, p) === 2; return p < 24 ? on ? C.BrightOrange : C.BurntSienna : p < 28 ? on ? C.VividYellow : C.Olive : on ? C.LightGrey : C.DarkGrey;
    },
    press(e, p, notes, v) {
        const { ui } = e; ui.root = degree(p); ui.force = v; for (const l of ui.lent.values()) l.used = true;
        if (e.holding() && e.m.clip.notes) { ui.onStep = ui.root; write(e); }
        if (e.link.up) e.toast(nameOf(make(e, ui.root), e.noteName));
    },
    /* the upper pads. A tap stays; held while a chord is played, a switch counts only until it is let go */
    tap(e, p) {
        if (p < 16) return false;
        const { ui, m } = e, x = p & 7, s = read(e), was = { ...s }, lend = (bits, flag) => ui.lent.set(p, { at: e.now(), used: false, bits, flag, was }); lend(0);
        if (e.holding() && m.clip.notes && ui.onStep === null && m.held.step === e.steps()[0]) for (let at = 0; at < 15 && ui.onStep === null; at++) if (fits(m.held, make(e, at, s).notes)) ui.onStep = at;
        if (p < 24) { const bits = THIRDS >> x & 1 ? THIRDS : 1 << x; s.on = s.on >> x & 1 ? s.on & ~(1 << x) : s.on & ~bits | 1 << x; lend(bits); }
        else if (x < 2) s.inv = Math.max(0, Math.min(count(s.on), s.inv + (x ? 1 : -1)));
        else if (x < 4) { const f = x === 2 ? "open" : "bass"; s[f] = !s[f]; lend(0, f); }
        else if (e.copying()) { e.put(V.SETS + x - 4, 256 | s.on); e.toast(`SET ${x - 3} STORED`); return true; }
        else s.on = setOf(e, x - 4);
        change(e, s); if (e.holding() && m.clip.notes) { ui.used = true; if (ui.onStep === null) e.toast("PLAY A CHORD FIRST"); else write(e); }
        return true;
    },
    up(e, p, l) {
        if (!l.used || e.now() - l.at < HELD || !l.bits && !l.flag) return;
        const s = read(e); if (l.bits) s.on = s.on & ~l.bits | l.was.on & l.bits; else s[l.flag] = l.was[l.flag]; if (l.was.inv <= count(s.on)) s.inv = Math.max(s.inv, l.was.inv); change(e, s);
    },
    arrows(e, d) { melodic.arrows(e, d); e.renote(); },
    /* for the screen, while an upper pad is touched */
    picture(e) {
        const s = read(e), c = make(e, e.ui.root, s), k = scaleOf(e.m);
        return { title: "CHORD", name: nameOf(c, e.noteName), notes: c.notes, parts: PARTS.map(([t], i) => ({ t, on: !!(s.on >> i & 1) })), key: `${e.noteName(k.root + 60).replace(/-?\d+$/, "")} ${k.name}`, shape: [s.inv && "INV " + s.inv, s.open && "OPEN", s.bass && "BASS"].filter(Boolean).join("  ") };
    },
};
function change(e, s) { s.inv = Math.min(s.inv, count(s.on)); e.put(V.SWITCHES, 8192 | s.inv << 10 | (s.bass ? 512 : 0) | (s.open ? 256 : 0) | s.on); }
const write = (e) => give(e, make(e, e.ui.onStep).notes, e.ui.force);
