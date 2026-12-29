/* One pad, one chord. The columns are the notes of the scale, the rows the kind of chord. Never more than four notes: the ninth leaves out the fifth. */
import { chordNotes, melodic, scaleOf } from "./melodic.mjs";
export const KINDS = [["TRIAD", [0, 2, 4]], ["7TH", [0, 2, 4, 6]], ["9TH", [0, 2, 6, 8]], ["SUS4", [0, 3, 4]]];   /* from the bottom, counted in notes of the scale */
export const key = ({ m }) => { const s = scaleOf(m); return { root: (s.root + 5) % 12 - 5, notes: chordNotes(s.bits) }; };
/* in capitals, as the screen has no others: "A MIN7", "C MAJ9", "B MIN7-5"; what has no name here is called SUS */
const NAMES = { "4 7": "MAJ", "3 7": "MIN", "3 6": "DIM", "4 8": "AUG", "4 7 11": "MAJ7", "3 7 10": "MIN7", "4 7 10": "7", "3 6 10": "MIN7-5", "3 6 9": "DIM7", "3 7 11": "MIN MAJ7", "4 8 11": "MAJ7+5", "4 8 10": "7+5", "5 7": "SUS4", "6 7": "SUS+4", "5 6": "SUS4-5" };
const NINTH = { "4 11": "MAJ", "3 10": "MIN", "4 10": "", "3 9": "DIM", "3 11": "MIN MAJ" };
export function chordName(notes, noteName) {
    const up = notes.slice(1).map((n) => n - notes[0]), ninth = up[2] > 12 ? NINTH[up[0] + " " + up[1]] : undefined;
    return noteName(notes[0]).replace(/-?\d+$/, "") + " " + (ninth !== undefined ? ninth + ({ 13: "7-9", 14: "9", 15: "7+9" })[up[2]] : NAMES[up.join(" ")] ?? "SUS");
}
/* for all modes with chords: are these the same notes; what sounds now, low to high; does a step hold exactly this chord (Bitwig tells how many
   notes it has and the lowest four); and the held steps get exactly these notes */
export const same = (a, b) => a.length === b.length && a.every((n, i) => n === b[i]), sounding = (m) => [...new Set(m.sounding)].sort((a, b) => a - b), fits = (held, n) => n.length > 0 && held.count === n.length && same(held.notes, n.slice(0, 4));
export function give(e, n, v) { if (!n.length) return; e.ui.used = true; e.link.cmd(e.T.CHORD, n); e.link.cmd(e.T.PITCH, [3, n[0], v, ...e.steps()]); }
export const chord = {
    name: "CHORD", rows: KINDS.map((k) => k[0]),
    notes(e, p) {
        const s = key(e), l = s.notes.length, out = KINDS[p >> 3][1].map((d) => { const at = (p & 7) + d; return 60 + s.root + e.ui.oct * 12 + Math.floor(at / l) * 12 + s.notes[at % l]; });
        return out[0] < 0 || out.at(-1) > 127 ? [] : out;
    },
    tones(e) { const t = e.ui.tones ?? this.notes(e, 0); return t.length ? t : [60, 64, 67]; },
    light(e, p, x) {
        const { C, m } = e, notes = this.notes(e, p); if (!notes.length) return C.Black;
        return x.on || m.held.count === x.held.length && same(x.held, notes) ? C.White : same(sounding(m), notes) ? C.NeonGreen
            : !e.holding() && same(this.tones(e), notes) ? C.LightGrey : (p & 7) % 7 === 0 ? x.col : C.DarkGrey;
    },
    press(e, p, notes, v) {
        e.ui.tones = notes;
        if (e.holding() && e.m.clip.notes) give(e, notes, v);
        if (e.link.up) e.toast(chordName(notes, e.noteName));
    },
    arrows: melodic.arrows,
};
