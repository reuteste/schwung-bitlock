// The sums behind the slice page: every slice of every count is hit, with the rounding of the link, and also when the knob moves the locks along.
import assert from "node:assert"; import { readFileSync } from "node:fs"; import { sliceAt, valueOf, lockTo, countOf, LEAST } from "../move/slices.mjs"; import { amount14, to14 } from "../move/mirror.mjs";
/* heard in Bitwig 6.2 Beta 3 from a sample with 41 cuts */
const HEARD = [[0, 1], [.0175, 1], [.025, 1], [.03, 1], [.05, 2], [.09, 4], [.14, 6], [.15385, 7], [.2, 9], [.215, 9], [.30769, 13], [.315, 13], [.325, 14], [.475, 20], [.48718, 20], [.65, 27], [.66667, 28], [.675, 28], [1, 41]];
for (const [v, k] of HEARD) assert.equal(sliceAt(v, 41), k, `at ${v}`);
const wire = (v) => to14(v) / 16383, lock = (a) => (amount14(a) - 8192) / 8191, play = (base, a, n) => sliceAt(Math.max(0, Math.min(1, base + a)), n);
let sums = 0;
for (let n = 2; n <= 64; n++) for (let k = 1; k <= n; k++) {
    assert.equal(sliceAt(wire(valueOf(k, n)), n), k, `knob on ${k} of ${n}`);
    for (const base of [0, .3, .5, 1, ...Array.from({ length: n }, (_, i) => wire(valueOf(i + 1, n)))]) { const a = lock(lockTo(k, n, base)); sums++; assert(Math.abs(a) >= LEAST, `a lock on the knob's own slice stays a lock: ${k} of ${n}`); assert.equal(play(base, a, n), k, `${k} of ${n} from ${base}`); }
    for (let j = 1; j + k - 1 <= n; j++) { if (n <= 58) assert.equal(play(wire(valueOf(j, n)), lock(lockTo(k, n, 0)), n), k + j - 1, `${k} of ${n} moved along by ${j - 1}`);
        for (const from of [1, 2, n]) if (k + j - from >= 1 && Math.abs(k - from) > 0) assert.equal(play(wire(valueOf(j, n)), lock(lockTo(k, n, wire(valueOf(from, n)))), n), Math.max(1, k + j - from), `${k} of ${n}, knob from ${from} to ${j}`); }
}
assert.deepEqual([0, 1 / 64, 2 / 64, 16 / 64, 1].map(countOf), [0, 0, 2, 16, 64]);
/* the same numbers on both sides */
const java = readFileSync(new URL("../extension/src/bitlock/Slices.java", import.meta.url), "utf8"); assert(java.includes("Math.max(1.1, 48.0 / count) / 128") && java.includes("LEAST = .004") && java.includes("* count / 128 + 1"));
console.log(`ok  slices: every one of 2 to 64 is hit (${sums} locks), and as heard in Bitwig`);
