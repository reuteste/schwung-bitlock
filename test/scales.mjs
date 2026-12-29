// Scales for the tests: name and notes above the key. The first 23 are Bitwig 6.2 Beta 3's own, in its order; the last three are made up, as the notes come as a mask that could be anything.
import { V } from "../move/link.mjs";
export const SCALES = [["Major", [0, 2, 4, 5, 7, 9, 11]], ["Minor", [0, 2, 3, 5, 7, 8, 10]], ["Dorian", [0, 2, 3, 5, 7, 9, 10]], ["Phrygian", [0, 1, 3, 5, 7, 8, 10]],
    ["Lydian", [0, 2, 4, 6, 7, 9, 11]], ["Mixolydian", [0, 2, 4, 5, 7, 9, 10]], ["Locrian", [0, 1, 3, 5, 6, 8, 10]], ["Harmonic Major", [0, 2, 4, 5, 7, 8, 11]],
    ["Harmonic Minor", [0, 2, 3, 5, 7, 8, 11]], ["Overtone Scale", [0, 2, 4, 6, 7, 9, 10]], ["Jazz Minor", [0, 2, 3, 5, 7, 9, 11]], ["Blues Major", [0, 2, 3, 4, 7, 9]],
    ["Blues Minor", [0, 3, 5, 6, 7, 10]], ["Double Harmonic Major", [0, 1, 4, 5, 7, 8, 11]], ["Double Harmonic Minor", [0, 2, 3, 6, 7, 8, 11]], ["Whole Tone", [0, 2, 4, 6, 8, 10]],
    ["Half-diminished", [0, 2, 3, 5, 6, 8, 10]], ["Diminished WH", [0, 2, 3, 5, 6, 8, 9, 11]], ["Diminished HW", [0, 1, 3, 4, 6, 7, 9, 10]], ["Major Pentatonic", [0, 2, 4, 7, 9]],
    ["Minor Pentatonic", [0, 3, 5, 7, 10]], ["Major Triad", [0, 4, 7]], ["Minor Triad", [0, 3, 7]], ["All Twelve", [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]],
    ["Three Close Notes", [0, 1, 6]], ["One Note", [0]]];
export const bitsOf = (notes) => notes.reduce((b, n) => b | 1 << n, 0);
/* what Bitwig's side sends for a scale: [setting, value, text] each */
export const scaleValues = (name, root) => { const i = SCALES.findIndex((s) => s[0] === name); return [[V.ROOT, root, ""], [V.SCALE, i, name], [V.SCALE_NOTES, bitsOf(SCALES[i][1]), ""], [V.SCALE_COUNT, SCALES.length, ""]]; };
