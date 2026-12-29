/* How Bitwig's Sampler reads "Select": down to one of 128 steps, and those shared evenly among the slices (measured in 6.2 Beta 3). As in Slices.java. */
export const SLICE = 0, COUNT = 7, MOST = 64, LEAST = .004;   /* the knobs of the slice page; the smallest lock */
/* the slice, from 1, that plays at this value */
export const sliceAt = (v, n) => Math.floor(Math.max(0, Math.min(127, Math.floor(v * 128))) * n / 128) + 1;
/* a value well inside a slice, but in its lower half: then locks made while the knob is at 0 still move by whole slices with it (up to 58 slices) */
export const valueOf = (slice, n) => (slice - 1) / n + Math.max(1.1, 48 / n) / 128;
/* the lock that plays a slice from this knob value. Never 0, so a step keeps its slice when the knob is on the same one */
export function lockTo(slice, n, base) { const a = valueOf(slice, n) - base; return Math.abs(a) >= LEAST ? a : sliceAt(base + LEAST, n) === slice ? LEAST : -LEAST; }
/* the knob goes in 64ths; below 2 there is nothing to choose from */
export const countOf = (v) => { const n = Math.round(v * MOST); return n < 2 ? 0 : n; };
