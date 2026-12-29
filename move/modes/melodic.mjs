/* All pads are keys, a fourth apart from row to row. Bitwig's key and scale colour them, or leave out what is not in the scale. */
import { V } from "../link.mjs";
/* a scale comes as twelve bits, one for each half step above the key */
const lists = new Map(), listOf = (bits) => { let l = lists.get(bits); if (!l) lists.set(bits, l = [...Array(12).keys()].filter((n) => bits >> n & 1)); return l; };
export const MAJOR = 0b101010110101, MINOR = 0b10110101101;
/* the key and scale of the project in Bitwig; before it has told them, C major */
export const scaleOf = (m) => ({ root: m.values[V.ROOT].v % 12, bits: m.values[V.SCALE_NOTES].v || MAJOR, get notes() { return listOf(this.bits); }, name: m.values[V.SCALE].text.toUpperCase(), only: m.values[V.IN_KEY].v === 1 });
/* chords count in notes of the scale, which needs about seven. A scale with fewer takes them from major or minor if at most one of its notes is not in there, and one that has all notes of major from major */
export function chordNotes(bits) {
    const n = listOf(bits).length, out = (full) => listOf(bits & ~full).length;
    return listOf(n < 7 ? [MAJOR, MINOR].sort((a, b) => out(a) - out(b)).find((full) => out(full) < 2) ?? bits : n > 7 && (bits & MAJOR) === MAJOR ? MAJOR : bits);
}
export const melodic = {
    name: "KEYS",
    notes(e, p) {
        const s = scaleOf(e.m), at = (p >> 3) * 3 + (p & 7), l = s.notes.length;
        const n = 36 + e.ui.oct * 12 + (s.only ? s.root + Math.floor(at / l) * 12 + s.notes[at % l] : (p >> 3) * 5 + (p & 7));
        return n < 0 || n > 127 ? [] : [n];
    },
    light(e, p, x) {
        const { C, m } = e, [n] = this.notes(e, p), s = scaleOf(m); if (n === undefined) return C.Black;
        const k = (n - s.root + 12) % 12;
        return x.down.includes(n) || x.held.includes(n) ? C.White : m.sounding.includes(n) ? C.NeonGreen : k === 0 ? x.col : s.notes.includes(k) ? C.DarkGrey : C.Black;
    },
    press(e, p, notes, v) {
        const { ui, m } = e; ui.note = notes[0];
        if (e.holding() && m.clip.notes) { ui.used = true; for (const n of notes) { e.link.cmd(e.T.PITCH, [ui.chord ? 1 : 0, n, v, ...e.steps()]); ui.chord = true; } }
        else if (e.link.up) e.toast(e.noteName(notes[0]));
    },
    arrows(e, d) { e.ui.oct = Math.max(-3, Math.min(4, e.ui.oct + d)); e.toast("OCTAVE " + e.ui.oct); },
};
