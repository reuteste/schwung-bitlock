/* The waveshapers of the Grid, which also sit in Filter+ and Sweep, and the first pages of these two.
   A shaper has no page of its own (only Saturator has). But on a page made in Bitwig or from Move its knob is called like the shaper: "Heat", "Shred".
   Left what it does to a level, right a sine before (dots) and after. The bends are measured in Bitwig 6.2 Beta 3, drive 0 to 1 is 0 to 40 dB */
import { MID, clamp } from "../canvas.mjs"; import { bendAndWave, above, below } from "./drive.mjs"; import { lfo, FOUR } from "./filters.mjs"; import { LETTERS, shape } from "./modules.mjs";
const R = Math.round, db = (v) => 10 ** (v * 2), both = (v) => (v - .5) * 2;
/* those that swing to and fro would only be noise on 28 columns: from +14 dB on they are pushed less */
const slow = (v) => db(v < .35 ? v : .35 + (v - .35) * .25);
const fold = (x) => { const p = ((x + 1) % 4 + 4) % 4; return p < 2 ? p - 1 : 3 - p; };
export const SHAPE = {
    "Distortion": (x, v) => Math.tanh(x * db(v)), "Hard Clip": (x, v) => clamp(x * db(v), -1, 1), "Push": (x, v) => Math.tanh(x * db(v) * .73), "Heat": (x, v) => Math.asinh(x * db(v) * 2) * .22,
    "Wavefolder": (x, v) => fold(x * slow(v)), "Soar": (x, v) => { const z = x * slow(v); return z * Math.exp(1 - Math.abs(z)); }, "Howl": (x, v) => { const z = x * slow(v); return Math.sin(z * 1.75) * 1.07 / Math.sqrt(1 + z * z / 4); },
    "Shred": (x, v) => { const z = x * slow(v); return Math.abs(z) > 4 ? 0 : -(.35 + .15 * Math.abs(z)) * Math.sin(z * Math.PI); },
    "Quantizer": (x, v) => { const n = 10 ** ((v - 1) * 3); return clamp(R(x / n) * n, -1, 1); }, "Chebyshev": (x, v) => Math.cos((1 + Math.min(v, .4) * 31) * Math.acos(clamp(x, -1, 1))),
};
/* one fills the page; several stand side by side, in the order of their knobs */
const shapers = (s, v) => {
    const l = Object.keys(v); if (l.length === 1) return bendAndWave(s, (x) => SHAPE[l[0]](x, v[l[0]]), 1);
    l.slice(0, 4).forEach((n, i) => { const x = i * 32; s.curve(x + 1, x + 29, (u) => MID - SHAPE[n](u * 2 - 1, v[n]) * 13); if (s.ghost) return; s.dots(x + 1, 23, 29, 3); s.vdots(x + 15); });
};
/* a page where they are only guests keeps its dials */
const NAMES = Object.keys(SHAPE), mine = (names) => { const l = names.filter(Boolean); return l.filter((n) => SHAPE[n]).length * 2 >= l.length; };
/* bias lets one side through less */
const diode = (s, v) => { const g = db(v.drive), b = both(v.bias); bendAndWave(s, (x) => clamp(x * g, -1 + Math.max(0, b), 1 + Math.min(0, b)), 1); };
const rectifier = (s, v) => bendAndWave(s, (x) => Math.abs(x) * both(x < 0 ? v.n : v.p), 1);

/* ---------- Filter+: what is in it, and the LFO that moves it. The shaper is only known if it is a Saturator */
const label = (s, n, end) => { const t = LETTERS[n], x = end - t.length * 4; s.rect(x - 2, 9, end - x + 2, 8, 0); s.text(x, 10, t, { small: 1 }); };
const wave = (s, v, x0) => lfo(v.wave === undefined ? null : FOUR, x0)(s, v);
const filterPlus = (s, v, info) => {
    const [o, f] = info?.inside?.names ?? []; if (!LETTERS[f]) return wave(s, v, 0); wave(s, v, 76); if (s.ghost) return;
    const x = o === "Saturator" ? 30 : 0; if (x) { s.curve(0, 24, (u) => { const a = u * 2 - 1; return MID - Math.sign(a) * Math.min(.6, Math.abs(a) * 1.4) * 13; }); s.dots(0, 23, 25, 3); s.vdots(27); }
    shape(s, f, x, 68); label(s, f, 69); s.vdots(72);
};
/* Sweep: two filters. Cutoff moves both, or one against the other; Routing: only the first, both side by side, the first into the second.
   A Sweep converted from a Filter+ keeps that one's page, without these knobs: then nothing tells how the two are connected */
const sweep = (s, v, info) => {
    const [, a, b] = info?.inside?.names ?? []; if (!LETTERS[a] || !LETTERS[b]) return wave(s, v, 0); const own = v.way !== undefined, d = own ? (v.cut - .5) * .6 : 0, way = own ? R(v.way * 2) : null;
    if (!own && s.ghost) return wave(s, v, 98);
    if (!s.ghost) { wave(s, v, 98); s.vdots(94); } shape(s, a, 0, 38, .45 + d); const g = s.ghost; if (way === 0) s.ghost = true; shape(s, b, 50, 90, .45 + (v.flip > .5 ? -d : d)); s.ghost = g; if (g) return;
    label(s, a, 39); label(s, b, 91); if (!own) s.vdots(44); if (way === 1) { s.rect(42, 27, 5, 1); s.rect(44, 25, 1, 5); } if (way === 2) { s.rect(40, 27, 8, 1); s.rect(45, 25, 1, 5); s.rect(46, 26, 1, 3); }
};

/* "Convert to" in Bitwig takes these pages along: from Filter+ to Sweep, and from both to the Grids. So the page of Filter+ may have two filters behind it */
const either = (s, v, info) => (LETTERS[info?.inside?.names?.[2]] ? sweep : filterPlus)(s, v, info);

const GRIDS = "Poly Grid|FX Grid|Note Grid", WITH = GRIDS + "|Filter+|Sweep", main = { skew: "LFO Skew", ster: "LFO Ster.", mix: "Mix" };
export default [
    { on: WITH, at: { ...main, time: "Timebase", wave: "Wave" }, draw: either, knows: true }, { on: GRIDS + "|Sweep", at: { ...main, cut: "Cutoff", flip: "Flip Cutoff", way: "Routing" }, draw: sweep, knows: true },
    ...NAMES.map((n, i) => ({ on: WITH, at: { [n]: n }, may: Object.fromEntries(NAMES.slice(i + 1).map((m) => [m, m])), when: mine, draw: shapers })),
    { on: WITH, at: { drive: "Drive", bias: "Bias", cut: "Cutoff" }, draw: diode }, { on: WITH, at: { n: "Negative %", p: "Positive %" }, draw: rectifier },
    { on: WITH, at: { thr: "Hi Thresh", knee: "Knee ?", ratio: "Ratio ?", dt: "Thresh ?", dk: "Knee Skew", dr: "Ratio Skew", drive: "Drive" }, draw: above }, { on: WITH, at: { thr: "Lo Thresh", knee: "Lo Knee", ratio: "Lo Ratio" }, draw: below },
];
