/* Filters, and what moves them */
import { TOP, BOT, MID, TAU, clamp, frac } from "../canvas.mjs";
const R = Math.round, pick = (v, n) => Math.round(v * (n - 1));
/* what is left of the sound at u (0 low, 1 high): L low-pass, H high-pass, B band-pass, N notch, K peak, X both sides, - nothing; then the poles */
function gain(u, mode, c, r) {
    const d = (u - c) * 9, p = 1 + (+mode[1] || 2) * .5, peak = r * .5 * Math.exp(-d * d * 1.1);
    switch (mode[0]) {
        case "L": return .62 / (1 + Math.exp(d * p)) + peak;
        case "H": return .62 / (1 + Math.exp(-d * p)) + peak;
        case "B": case "X": return (.5 + r * .5) * Math.exp(-d * d * (.15 + r * .5) * p * .5);
        case "N": return .62 * (1 - Math.exp(-d * d * (.5 + r * 2)));
        case "K": return .4 + (.1 + r * .5) * Math.exp(-d * d * 1.2);
        default: return .62;
    }
}
/* amt: an envelope pushing the cutoff, .5 is none; it shows as an arrow */
export function filterCurve(s, x0, x1, mode, freq, reso, drive = 0, amt = .5) {
    const c = .08 + freq * .84, w = x1 - x0; s.curve(x0, x1, (u) => BOT - clamp(gain(u, mode, c, reso) * (1 + drive * .25), 0, 1) * 25, BOT); if (s.ghost) return;
    const a = x0 + c * w, b = clamp(a + (amt - .5) * w * .8, x0 + 1, x1), d = Math.sign(b - a);
    if (Math.abs(b - a) > 4) { s.line(a, 11, b, 11); for (let i = 1; i < 3; i++) { s.px(b - d * i, 11 - i); s.px(b - d * i, 11 + i); } s.rect(a, 10, 1, 3); }
}
const EIGHT = "L2 L4 B2 B4 H2 H4 N -".split(" "), FIFTEEN = "L4 L3 L2 L1 H4 H3 H2 H1 B4 B2 K N X X X".split(" ");
/* the envelope that moves the filter, small on the right */
function envelope(s, v) {
    if (s.ghost) return; s.vdots(96); const H = 25, k = v.curve === undefined ? 1.6 : 1.6 * 2 ** ((v.curve - .5) * 4);
    if (v.a === undefined) { const l = .15 + v.d * .85; return s.curve(100, 127, (u) => BOT - (u < l ? (1 - u / l) ** k : 0) * H, BOT); }
    const a = v.a * .25, d = a + .04 + v.d * .3, r = .72 + .02 + v.r * .26;
    s.curve(100, 127, (u) => BOT - H * (u < a ? u / a : u < d ? 1 - (1 - v.s) * (1 - (1 - (u - a) / (d - a)) ** k) : u < .72 ? v.s : u < r ? v.s * (1 - (u - .72) / (r - .72)) : 0), BOT);
}
const filter = (modes) => (s, v) => {
    const env = v.d !== undefined; filterCurve(s, 0, env ? 92 : 127, modes ? modes[pick(v.mode ?? 0, modes.length)] : "L4", v.freq, v.reso, v.drive ?? v.shaper ?? 0, v.amt); if (env) envelope(s, v);
};
const noiseFilter = (s, v) => { const on = v.on > .5; filterCurve(s, 0, 112, "L4", v.freq, v.reso, v.drive, on ? .5 + v.mod / 2 : .5); const h = R(v.level * 26); if (s.ghost) return s.dots(120, BOT - h, 8, 2); s.vdots(116); s.dots(120, BOT, 8, 2); on ? s.rect(120, BOT - h, 8, h) : s.box(120, BOT - Math.max(3, h), 8, Math.max(3, h)); };
/* teeth: the lower the frequency, the closer they stand; negative feedback turns them over */
function comb(s, v) { const n = 2 + (1 - v.freq) * 14, f = (v.fb - .5) * 1.8; s.curve(0, 127, (u) => BOT - 2 - 23 * ((1 - v.mix) * .5 + v.mix * (1 - Math.abs(f)) / Math.sqrt(1 + f * f - 2 * f * Math.cos(u * n * TAU))), BOT); }

const six = (n) => Object.fromEntries([1, 2, 3, 4, 5, 6].map((i) => ["k" + i, `${n} ${i}`]));
/* six ringing peaks; what a page does not hold stands at its middle */
const bank = (what) => (s, v) => {
    const all = (v.all ?? .5) - .5, of = (i) => { const k = v["k" + i]; return { x: what === "Freq" ? clamp(k + all * .5, .02, .98) : (i - .5) / 8, g: what === "Gain" ? clamp(k + all, 0, 1) : .7, q: what === "Q" ? clamp(k + all, 0, 1) : .75 }; }, l = [1, 2, 3, 4, 5, 6].map(of);
    s.curve(0, 127, (u) => { let g = 0; for (const p of l) { const d = (u - p.x) * (14 + p.q * p.q * 70); g = Math.max(g, p.g * Math.exp(-d * d)); } return BOT - g * 20; }, BOT); if (s.ghost) return;
    l.forEach((p, i) => { const x = R(p.x * 127), y = Math.max(TOP, R(BOT - p.g * 20) - 7); s.rect(x - 2, y - 1, 5, 7, 0); s.text(x - 1, y, i + 1, { small: 1 }); });
};
/* the voice as a row of bands */
function vocoder(s, v) {
    const n = R(8 + (v.bands ?? .4) * 24), lo = (v.lo ?? .1) * 60, hi = 66 + (v.hi ?? .95) * 61, w = (hi - lo) / n, shift = ((v.formant ?? .5) - .5) * .5, tilt = ((v.bright ?? .5) - .5) * 1.2, thick = Math.max(1, R((w - 1) * (.35 + (v.width ?? .6) * .65))), loud = .75 + ((v.voice ?? .5) - .5) * .8;
    for (let i = 0; i < n; i++) {
        const u = (i + .5) / n, f = (c, q) => Math.exp(-(((u - c - shift) * q) ** 2)), h = R(clamp((.15 + .8 * f(.14, 8) + .65 * f(.42, 9) + .5 * f(.72, 10)) * loud * (1 + tilt * (u - .5) * 2), (v.floor ?? 0) * .6, v.top ?? 1) * 27);
        if (s.ghost) s.dots(lo + i * w, BOT - h, thick, 2); else s.rect(lo + i * w, BOT - h, thick, h + 1);
    }
    if (!s.ghost) s.dots(0, BOT, 128, 2);
}

const WAVES = { sine: (p) => Math.sin(p * TAU), triangle: (p) => p < .25 ? p * 4 : p < .75 ? 2 - p * 4 : p * 4 - 4, square: (p) => p < .5 ? 1 : -1, up: (p) => 2 * p - 1, down: (p) => 1 - 2 * p };
const step = (i) => frac(Math.sin((i + 3) * 78.233) * 43758.5) * 2 - 1, FOUR = [WAVES.triangle, WAVES.square, WAVES.sine, WAVES.down], SEVEN = [WAVES.sine, WAVES.triangle, WAVES.square, WAVES.up, WAVES.down];
/* cycles in a bar for Hertz, Kilohertz, Bar, 1/2 ... Hold */
const PER_BAR = [3, 14, 1, 2, 4, 8, 16, 32, 1.33, 2.67, 5.33, 10.7, 21.3, 3, 6, 12, 24, 48, 0];
/* the wave over one bar; the dotted one is the other side when stereo pulls them apart */
const lfo = (waves) => (s, v) => {
    const t = v.time === undefined ? -1 : pick(v.time, 19), n = Math.min(48, t < 0 ? 1 + (v.rate ?? .25) * 9 : PER_BAR[t] * (1 + (v.rate ?? 0) * 3)), kind = waves ? pick(v.wave, waves.length + (waves === SEVEN ? 2 : 0)) : 0, k = clamp(v.skew ?? .5, .04, .96), one = v.bi !== undefined && v.bi < .5;
    const depth = v.depth !== undefined ? (v.depth - .5) * 2 : v.mix ?? 1, a = (one ? 12.5 : 12) * (v.depth === undefined ? .2 + depth * .8 : depth), ph = (v.phase ?? .5) - .5;
    const w = (p) => { const i = Math.floor(p), q = p - i, b = q < k ? q / k / 2 : .5 + (q - k) / (1 - k) / 2; return waves && kind >= waves.length ? (kind === waves.length ? step(i) : step(i) + (step(i + 1) - step(i)) * (1 - Math.cos(q * Math.PI)) / 2) : (waves ? waves[kind] : WAVES.sine)(b); };
    const base = one ? BOT : MID, y = (d) => (u) => base - (one ? (w(u * n + ph + d + 9) + 1) : w(u * n + ph + d + 9)) * a, off = ((v.ster ?? .5) - .5) * 2;
    s.curve(0, 127, y(0), base); if (s.ghost) return; for (let i = 1; i < 4; i++) s.vdots(i * 32, TOP, 28, 4); if (Math.abs(off) > .02) s.dotted(0, 127, y(off)); s.dots(0, base, 128);
};

/* for plug-ins that call their knobs cutoff and resonance; most of them mean a low-pass */
export const borrowed = { draw: filter() };
export default [
    { on: "Polysynth", at: { freq: "Filt Freq", reso: "Reso", amt: "FEG Amount", d: "FEG D", curve: "FEG Curve" }, may: { shaper: "Shaper%" }, draw: filter() },
    { on: "Polysynth", at: { freq: "Filt Freq", reso: "Reso", amt: "FEG Amt", a: "FEG A", d: "FEG D", s: "FEG S", r: "FEG R" }, may: { curve: "FEG Curve" }, draw: filter() },
    { on: "Polymer|Filter+", at: { freq: "Cutoff", reso: "Reso", drive: "Drive" }, may: { amt: "Ctf Mod" }, draw: filter() },
    { on: "FM-4", at: { freq: "N Cutoff", reso: "N Reso", drive: "N Drive", mod: "N Mod%", on: "Noise On", level: "N Level" }, draw: noiseFilter },
    { on: "Phase-4", at: { freq: "Filt Freq", reso: "Filt Reso", mode: "F. Type" }, may: { drive: "F. Drive", amt: "F. Env" }, draw: filter(EIGHT) },
    { on: "Sampler", at: { freq: "Filt Freq", reso: "Filt Reso", mode: "Filt Mode" }, draw: filter(["-", ...EIGHT.slice(0, 7), "K"]) },
    { on: "Filter", at: { freq: "Freq", reso: "Reso", mode: "Mode" }, may: { pre: "Pre", post: "Post" }, draw: filter(EIGHT) },
    { on: "Ladder", at: { freq: "Freq", reso: "Reso", mode: "Mode" }, may: { amt: "Env %" }, draw: filter(FIFTEEN) },
    { on: "Sweep", at: { freq: "Cutoff", reso: "Reso", mode: "Mode" }, may: { drive: "Drive", amt: "Freq Mod" }, draw: filter(FIFTEEN) },
    { on: "Sweep", at: { freq: "Cutoff", reso: "FB Gain", drive: "Drive" }, may: { amt: "Freq Mod" }, draw: filter() },
    { on: "Filter+|Sweep", at: { skew: "LFO Skew", ster: "LFO Ster.", mix: "Mix" }, may: { time: "Timebase", wave: "Wave" }, draw: (s, v) => lfo(v.wave === undefined ? null : FOUR)(s, v) },
    { on: "Filter+|Sweep", at: { wave: "Wave", skew: "Skew", rate: "Rate", time: "Timebase", phase: "Phase", bi: "Bipolar" }, draw: lfo(FOUR) },
    { on: "Ladder", at: { rate: "Rate", phase: "Phase", depth: "LFO %", wave: "Wave" }, draw: lfo(SEVEN) },
    { on: "Comb", at: { freq: "Frequency", fb: "Feedback", mix: "Mix" }, draw: comb },
    ...["Freq", "Q", "Gain"].map((n) => ({ on: "Resonator Bank", at: six(n), may: { all: n }, wide: ["1", "2", "3", "4", "5", "6", "", "ALL"], draw: bank(n) })),
    { on: "Vocoder", at: { formant: "Formant", bright: "Bright", width: "Bandwidth" }, may: { voice: "Mod Gain" }, draw: vocoder },
    { on: "Vocoder", at: { floor: "Floor", top: "Ceiling", lo: "Lo Freq", hi: "Hi Freq", bands: "Bands" }, draw: vocoder },
];
