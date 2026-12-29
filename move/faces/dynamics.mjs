/* Loudness: what goes in against what comes out, and a hit as it is pushed down and let go */
import { TOP, BOT, MID, TAU, clamp } from "../canvas.mjs";
const R = Math.round, both = (v) => (v - .5) * 2;
/* bend at t with a soft knee k: x below, slope r above */
const knee = (x, t, r, k) => { const d = x - t; return d < -k ? x : d > k ? t + d * r : x + (r - 1) * (d + k) ** 2 / (4 * k); };
function inOut(s, f, marks) { s.curve(0, 30, (u) => BOT - 27 * clamp(f(u), 0, 1), BOT); if (s.ghost) return; s.line(0, BOT, 30, TOP, 3); s.rect(0, BOT, 31, 1); marks.forEach((t) => s.vdots(R(t * 30), TOP, 28, 2)); s.vdots(35); }
/* a hit from 50 to 84: the line sinks with the attack and comes back with the release */
function ride(s, depth, att, rel) {
    const A = .015 + att * .3, B = .04 + rel * .45, low = 1 - Math.exp(-.38 / A);
    s.curve(40, 127, (u) => 12 + depth * (u < .12 ? 0 : u < .5 ? 1 - Math.exp(-(u - .12) / A) : low * Math.exp(-(u - .5) / B))); if (s.ghost) return; s.dots(40, 11, 88); s.dots(40, BOT, 88, 3); s.round(50, 34, 34, 4);
}
/* thr and ratio as knobs; make, push and out in the middle change nothing */
function compressor(s, v) {
    const t = clamp(v.thr - both(v.push ?? .5) * .3, .02, 1), slope = 1 - (v.ratio ?? .8) * .97, k = .01 + (v.knee ?? 0) * .25, up = both(v.make ?? .5) * .2 + both(v.lift ?? .5) * .1;
    inOut(s, (u) => knee(u, t, slope, k) + up, [t]); ride(s, Math.sqrt((1 - slope) * (1 - t)) * 23, v.att ?? .3, v.rel ?? .4);
}
/* below the lower and above the upper threshold the line bends its own way */
function dynamics(s, v) {
    const hi = clamp(v.ht, .05, 1), lo = Math.min(v.lt, hi - .02), a = 1 - both(v.hr) * .95, b = 1 + both(v.lr) * 2, k = .01 + (v.hk ?? .2) * .15;
    inOut(s, (u) => u < lo ? lo - (lo - u) * Math.max(0, b) : knee(u, hi, Math.max(0, a), k), [lo, hi]); ride(s, clamp((1 - a) * (1 - hi) * 40, -1, 20), v.att, v.rel);
}
const HITS = [[.04, .95, .1], [.27, .45, .09], [.5, .75, .12], [.76, .3, .07]], loud = (u) => { let l = 0; for (const [x, h, d] of HITS) if (u >= x) l = Math.max(l, h * Math.exp(-(u - x) / d)); return l; };
/* four hits: what the gate lets through is grey, the rest only an outline */
function gate(s, v) {
    const t = v.thr, hold = .01 + v.rel * .14, open = (u) => { let o = 0; for (const [x, h, d] of HITS) if (h > t && u >= x) { const end = x + d * Math.log(h / Math.max(.02, t)); o = Math.max(o, u < end ? Math.min(1, (u - x) / (.002 + v.att * .06)) : Math.exp(-(u - end) / hold)); } return Math.max(o, 1 - v.depth); };
    s.curve(0, 127, (u) => BOT - loud(u) * open(u) * 26, BOT); if (s.ghost) return; s.dotted(0, 127, (u) => BOT - loud(u) * 26); s.dots(0, BOT - t * 26, 128, 2);
}
/* a wave against the ceiling */
function limiter(s, v) { const g = 7 * 2 ** (both(v.gain) * 1.6), c = 2 + v.top * 10; s.curve(0, 127, (u) => MID - clamp(Math.sin(u * TAU * 4) * g * (.65 + .35 * Math.sin(u * 5)), -c, c), MID); if (s.ghost) return; for (const y of [MID - c - 1, MID + c + 1]) s.dots(0, y, 128, 2); }
/* hits above the threshold are played again as notes below */
function replacer(s, v) {
    s.curve(0, 127, (u) => 28 - loud(u) * 17, 28); if (s.ghost) return; s.dots(0, 28 - v.thr * 17, 128, 2); let from = -1;
    for (const [x, h] of HITS) { const X = R(x * 127), on = h > v.thr && X >= from; if (on) from = X + v.hold * 40; const w = R(4 + v.hold * 18), l = R(1 + v.velo * 6); if (on) s.rect(X, BOT - l, w, l + 1); else s.dots(X, BOT, w, 2); }
}
/* the front of a hit and its body, each louder or softer */
function transient(s, v) {
    const base = (u) => u < .04 ? 0 : .55 * Math.exp(-(u - .04) / .1) + .3 * Math.exp(-(u - .04) / .45), T = .03 + v.at * .2, S = .15 + v.st * .5;
    s.curve(0, 127, (u) => BOT - clamp(base(u) * (1 + both(v.ag) * 1.1 * Math.exp(-(u - .04) / T) + both(v.sg) * 1.3 * (1 - Math.exp(-(u - .04) / T)) * Math.exp(-Math.max(0, u - .04 - S) * 3)), 0, 1) * 26, BOT); if (!s.ghost) s.dotted(0, 127, (u) => BOT - base(u) * 26);
}
/* four bands: how strongly each is held, and for how long */
const four = (s, v) => ["l", "a", "b", "h"].forEach((n, i) => {
    const x = i * 32 + 2, h = R(v[n] * 22), w = 6 + v[n + "t"] * 20; if (s.ghost) return s.curve(x, x + 26, (u) => BOT - (u * 26 < w ? h * (1 - u * 26 / w) : 0));
    s.curve(x, x + 26, (u) => BOT - (u * 26 < w ? h * (1 - u * 26 / w) : 0), BOT); s.text(x + 13, 11, ["LO", "LM", "HM", "HI"][i], { small: 1, w: 14 });
});

const more = { make: "Make-up", push: "Input" };
export default [
    { on: "Compressor+|Compressor", at: { thr: "Threshold", ratio: "Ratio", att: "Attack", rel: "Release" }, may: more, draw: compressor },
    { on: "Compressor+", at: { thr: "Threshold", ratio: "Ratio" }, may: { ...more, knee: "Knee", lift: "Low Lift" }, draw: compressor },
    { on: "Compressor+", at: { l: "Lo %", a: "Lo Mid %", b: "Hi Mid %", h: "Hi %", lt: "Low Time", at: "Lo Mid T", bt: "Hi Mid T", ht: "Hi Time" }, draw: four },
    { on: "Over", at: { thr: "Threshold", knee: "Knee" }, draw: compressor },
    { on: "Dynamics", at: { ht: "Hi Thresh", hr: "Hi Ratio", lt: "Lo Thresh", lr: "Lo Ratio", att: "Attack", rel: "Release" }, may: { hk: "Hi Knee" }, draw: dynamics },
    { on: "Gate", at: { thr: "Threshold", depth: "Depth", att: "Attack", rel: "Release" }, draw: gate },
    { on: "Peak Limiter", at: { gain: "Gain", top: "Ceiling" }, draw: limiter },
    { on: "Replacer", at: { thr: "Thresh", hold: "Hold", velo: "Velo" }, draw: replacer },
    { on: "Transient Control", at: { ag: "Gain", at: "Time", sg: "Gain@2", st: "Time@2" }, draw: transient },
];
