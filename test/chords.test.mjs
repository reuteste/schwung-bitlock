// The Chord mode by itself: every pad of every key, scale and octave.
import assert from "node:assert"; import { chord, chordName } from "../move/modes/chord.mjs"; import { build, make, nameOf, PARTS } from "../move/modes/build.mjs"; import { own, parse } from "../move/modes/own.mjs"; import { chordNotes } from "../move/modes/melodic.mjs"; import { SCALES, bitsOf } from "./scales.mjs"; import { MODES } from "../move/modes/index.mjs"; import { V } from "../move/link.mjs";
const NN = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"], noteName = (n) => NN[n % 12] + (Math.floor(n / 12) - 2);
const at = (scale, root, oct = 0) => { const values = Array.from({ length: 29 }, () => ({ v: 0, text: "" })); values[V.SCALE_NOTES].v = bitsOf(SCALES[scale][1]); values[V.SCALE].text = SCALES[scale][0]; values[V.ROOT].v = root; return { m: { values }, ui: { oct }, noteName }; };
const names = (scale, root, row) => [...Array(8).keys()].map((c) => chordName(chord.notes(at(scale, root), row * 8 + c), noteName)).join(", "), of = (n) => SCALES.findIndex((s) => s[0] === n);
assert.equal(MODES.indexOf(chord), 3, "projects remember this number"); assert.deepEqual(MODES.map((m) => m.name), ["AUTO", "DRUM", "KEYS", "CHORD", "TRIGGER", "BUILD", "OWN", "MONO"]);
assert.deepEqual([0, 7, 8, 16, 24].map((p) => chord.notes(at(0, 0), p)), [[60, 64, 67], [72, 76, 79], [60, 64, 67, 71], [60, 64, 71, 74], [60, 65, 67]]);
assert.equal(names(0, 0, 0), "C MAJ, D MIN, E MIN, F MAJ, G MAJ, A MIN, B DIM, C MAJ");
assert.equal(names(of("All Twelve"), 0, 1), names(of("Major"), 0, 1), "all twelve notes make no chords, so major does"); assert.equal(names(of("Blues Minor"), 9, 1), names(of("Minor"), 9, 1)); assert.equal(names(of("Whole Tone"), 0, 0), "C AUG, D AUG, E AUG, F# AUG, G# AUG, A# AUG, C AUG, D AUG"); assert.deepEqual(chordNotes(bitsOf([0, 1, 4, 6, 7, 10])), [0, 1, 4, 6, 7, 10], "a scale of its own stays as it is");
assert.equal(names(of("Minor"), 9, 0), "A MIN, B DIM, C MAJ, D MIN, E MIN, F MAJ, G MAJ, A MIN"); assert.equal(names(of("Minor"), 9, 1), "A MIN7, B MIN7-5, C MAJ7, D MIN7, E MIN7, F MAJ7, G 7, A MIN7"); assert.equal(names(of("Minor"), 9, 2), "A MIN9, B MIN7-9, C MAJ9, D MIN9, E MIN7-9, F MAJ9, G 9, A MIN9");
assert.equal(names(of("Minor Pentatonic"), 9, 1), names(of("Minor"), 9, 1)); assert.equal(names(of("Major Pentatonic"), 7, 0), names(of("Major"), 7, 0)); assert.equal(chord.notes(at(of("Minor"), 9), 0)[0], 57, "the higher keys start below C3, not far above");
let n = 0; const wide = new Set();
for (let s = 0; s < SCALES.length; s++) for (let r = 0; r < 12; r++) for (let o = -3; o <= 4; o++) {
    const seen = new Set();
    for (let p = 0; p < 32; p++) {
        const c = chord.notes(at(s, r, o), p); if (!c.length) continue; n++;
        assert(c.length <= 4 && c.every((x, i) => x >= 0 && x < 128 && (!i || x > c[i - 1])), `${SCALES[s][0]} ${r} ${o} ${p}: ${c}`); assert(!seen.has(c.join()), "no chord twice"); seen.add(c.join());
        if (SCALES[s][1].length === 7) for (const x of c) assert(SCALES[s][1].includes((x - r + 120) % 12), `in the key: ${SCALES[s][0]} ${r} ${c}`);
        const name = chordName(c, noteName); if (!/^[A-G]#? [A-Z0-9 +-]+$/.test(name) || name.length > 15) wide.add(name);
    }
    if (Math.abs(o) < 3 && SCALES[s][1].length > 4) assert.equal(seen.size, 32, "no dead pads near the middle");   /* three notes over eight columns run out of MIDI */
}
assert(!wide.size, [...wide].join());
console.log(`ok  chords: ${n} pads in key, sorted, at most four notes`);

// The mode BUILD by itself: names against notes written out by hand, then every switch, turn, key and octave.
const bench = (scale, root, oct = 0) => { const e = at(scale, root, oct); e.get = (id) => id === V.SWITCHES ? e.v : 0; e.v = 0; return e; }, bits = (t) => t.split(" ").filter(Boolean).reduce((b, x) => b | 1 << PARTS.findIndex((p) => p[0] === x), 0);
const one = (deg, parts, o = {}, scale = 0, root = 0) => { const c = make(bench(scale, root), deg, { on: bits(parts), inv: 0, open: false, bass: false, ...o }); return nameOf(c, noteName) + " | " + c.notes.join(" "); };
for (const [deg, parts, o, want] of [[0, "3 5", {}, "C MAJ | 48 52 55"], [1, "3 5", {}, "D MIN | 50 53 57"], [6, "3 5", {}, "B DIM | 59 62 65"], [6, "3 5 7", {}, "B MIN7-5 | 59 62 65 69"], [0, "3 5 7", {}, "C MAJ7 | 48 52 55 59"], [4, "3 5 7", {}, "G 7 | 55 59 62 65"], [4, "3 5 7 9 13", {}, "G 13 | 55 59 62 65 69 76"], [1, "3 5 7 9", {}, "D MIN9 | 50 53 57 60 64"],
    [0, "3 5 7 9 11 13", { bass: true }, "C MAJ13 | 36 48 52 55 59 62 65 69"], [0, "S4 5", {}, "C SUS4 | 48 53 55"], [0, "S2 5", {}, "C SUS2 | 48 50 55"], [0, "5", {}, "C 5 | 48 55"], [0, "", {}, "C | 48"], [0, "3 5 9", {}, "C ADD9 | 48 52 55 62"], [1, "3 5 9", {}, "D MIN ADD9 | 50 53 57 64"], [0, "3 5 13", {}, "C 6 | 48 52 55 69"], [0, "3 5 9 13", {}, "C 6/9 | 48 52 55 62 69"], [2, "3 5 7 9", {}, "E MIN7-9 | 52 55 59 62 65"], [3, "3 5 7 9 11", {}, "F MAJ9+11 | 53 57 60 64 67 71"],
    [0, "3 5", { inv: 1 }, "C MAJ/E | 52 55 60"], [0, "3 5", { inv: 2 }, "C MAJ/G | 55 60 64"], [0, "3 5", { open: true }, "C MAJ | 48 55 64"], [0, "3 5 7", { open: true, bass: true }, "C MAJ7 | 36 48 55 64 71"], [7, "3 5", {}, "C MAJ | 60 64 67"], [4, "S4 5 7", {}, "G 7 SUS4 | 55 60 62 65"], [0, "3 5", { inv: 1, bass: true }, "C MAJ | 36 52 55 60"]]) assert.equal(one(deg, parts, o), want);
for (let row = 0; row < 4; row++) for (let c = 0; c < 8; c++) {   /* the four sets it starts with are the four rows of CHORD, an octave lower */
    const n = chord.notes(at(0, 0), row * 8 + c).map((x) => x - 12), b = make(bench(0, 0), c, { on: [3, 7, 13, 130][row], inv: 0, open: false, bass: false }); assert.deepEqual(b.notes, n); if (row < 3) assert.equal(nameOf(b, noteName), chordName(n, noteName));
}
let made = 0; const odd = new Set();
for (let s = 0; s < SCALES.length; s++) for (const r of [0, 5, 6, 11]) for (const o of [-3, 0, 4]) for (let q = 0; q < 256; q++) {
    if (((q & 1) + (q >> 6 & 1) + (q >> 7)) > 1) continue; const e = bench(s, r, o);
    for (const k of [{}, { inv: 2 }, { inv: 6, open: true, bass: true }]) for (let d = 0; d < 15; d += 2) {
        const c = make(e, d, { on: q, inv: 0, open: false, bass: false, ...k }); if (!c.notes.length) continue; made++;
        assert(c.notes.length <= 8 && c.notes.every((x, i) => x >= 0 && x < 128 && (!i || x > c.notes[i - 1])), `${s} ${r} ${o} ${q} ${d}: ${c.notes}`); const t = nameOf(c, noteName); if (!/^[A-G]#?( [A-Z0-9 +\/-]+)?(\/[A-G]#?)?$/.test(t) || t.length > 27) odd.add(t);
    }
}
assert(!odd.size, [...odd].slice(0, 9).join()); console.log(`ok  build: ${made} chords sorted, inside MIDI, at most eight notes, with a name`);

// The mode OWN by itself: names for notes that were just picked.
for (const [notes, want] of [[[48, 52, 55], "C MAJ"], [[52, 55, 60], "C MAJ/E"], [[45, 52, 55, 60], "A MIN7"], [[43, 53, 57, 60], "F ADD9/G"], [[48, 55], "C 5"], [[48], "C"], [[48, 53, 55], "C SUS4"], [[48, 50, 55], "C SUS2"], [[53, 56, 60, 62], "F MIN6"], [[52, 56, 59, 62], "E 7"], [[48, 52, 55, 58, 63], "C 7+9"], [[59, 62, 65], "B DIM"], [[36, 48, 51, 55, 58, 61, 66, 75], "C MIN7-9+11"], [[48, 52, 56], "C AUG"], [[48, 60, 72], "C"]]) assert.equal(nameOf(parse(notes), noteName), want, notes.join());
for (let i = 0; i < 20000; i++) { const n = [...new Set(Array.from({ length: 1 + i % 8 }, (_, k) => (i * 7919 + k * 104729 + k * k * 31) % 128))].sort((a, b) => a - b), t = nameOf(parse(n), noteName); assert(/^[A-G]#?( [A-Z0-9 +\/-]+)?(\/[A-G]#?)?$/.test(t), n + ": " + t); }
console.log("ok  own: any notes have a name");
