/* Drive: the bend on the left; on the right a clean wave in dots and what becomes of it */
import { TOP, BOT, MID, TAU, clamp, noise } from "../canvas.mjs";
const R = Math.round, pick = (v, n) => Math.round(v * (n - 1)), both = (v) => (v - .5) * 2;
export function bendAndWave(s, f, loud = .8) {
    const y = (x) => MID - clamp(x, -1, 1) * 13; s.curve(0, 28, (u) => y(f(u * 2 - 1, 0))); s.curve(38, 127, (u) => y(f(Math.sin(u * TAU * 2) * loud, u)), MID); if (s.ghost) return;
    s.dots(0, 23, 29, 3); s.vdots(14); s.vdots(33); s.dotted(38, 127, (u) => MID - Math.sin(u * TAU * 2) * 7);
}
/* over the threshold the slope changes; the +- knobs pull the upper and the lower half apart */
export const above = (s, v) => { const G = 1 + v.drive * 3; bendAndWave(s, (x) => {
    const S = x < 0 ? -1 : 1, a = Math.abs(x) * G, t = clamp(v.thr + (v.dt - .5) * S * .7, .08, 1), k = clamp(1 - v.knee + (v.dk - .5) * S, .02, 1) * .3, r = clamp(v.ratio + (v.dr - .5) * S, 0, 1) * .5, o = a - t;
    return S * (o < -k ? a : o > k ? t + o * r : a + (r - 1) * (o + k) ** 2 / (4 * k));
}); };
/* under the threshold quiet parts sink */
export const below = (s, v) => bendAndWave(s, (x) => { const a = Math.abs(x), t = v.thr * .8, r = 1 + (v.ratio - .5) * 5, k = .02 + v.knee * .3; return Math.sign(x) * (a > t + k ? a : Math.max(0, a - Math.max(0, t + k - a) * (r - 1) * .5)); });
/* smooth, class A, class AB, stairs, folded sines and folds */
const AMP = [(x) => Math.tanh(x), (x) => x > 0 ? Math.tanh(x) : Math.tanh(x * .6) / .8, (x) => { const a = Math.max(0, Math.abs(x) - .12); return Math.sign(x) * Math.tanh(a * 1.2); }, (x) => R(Math.tanh(x) * 4) / 4,
    (x) => Math.sin(x * 1.5), ...[1, 1.6, 2.4].map((k) => (x) => { const p = ((x * k + 1) % 4 + 4) % 4; return p < 2 ? p - 1 : 3 - p; })];
const amp = (s, v) => { const f = AMP[pick(v.mode, 8)], g = .6 + v.drive * 4, b = v.bias * .5; bendAndWave(s, (x, u) => (f(x * g + b) - f(b)) * (1 - v.sag * .5 * Math.min(1, u * 2))); };
/* slew rounds the corners the clipping makes */
const distortion = (s, v) => { const g = 1 + v.drive * 7, b = both(.5 + v.dc / 2) * .4, soft = .15 + v.slew * .85; bendAndWave(s, (x) => { const h = x * g + b; return (Math.tanh(h) * (1 - soft) + clamp(h, -1, 1) * soft) * .92; }); };
/* fewer steps up, longer steps along, shaken by jitter */
function bits(s, v) {
    const n = 2 + (1 - v.q) * 14, w = 1.5 + (1 - v.freq) * 12, wave = (u) => Math.sin(u * TAU * 2);
    s.curve(0, 127, (u) => { const i = Math.floor(u * 127 / w), y = wave(clamp((i + .5 + (noise(i) - .5) * v.jitter * 2) * w / 127, 0, 1)); return Math.abs(y) < v.gate * .5 ? MID : MID - R(y * n / 2) / (n / 2) * 12; }, MID); if (!s.ghost) s.dotted(0, 127, (u) => MID - wave(u) * 12);
}
/* the box itself: width, height, and depth as its side */
function cabinet(s, v) {
    const w = 24 + v.w * 50, h = 13 + v.h * 12, d = 2 + v.d * 14, x = 60 - (w + d) / 2, y = BOT - h, up = d * .35, L = (a, b, c, e) => s.line(a, b, c, e, s.ghost ? 3 : 1);
    L(x, y, x + w, y); L(x, BOT, x + w, BOT); L(x, y, x, BOT); L(x + w, y, x + w, BOT); L(x, y, x + d, y - up); L(x + d, y - up, x + w + d, y - up); L(x + w, y, x + w + d, y - up); L(x + w, BOT, x + w + d, BOT - up); L(x + w + d, y - up, x + w + d, BOT - up);
    if (s.ghost) return; const n = w > 48 ? 2 : 1, r = Math.min(h / 2 - 2, w / n / 2 - 2); for (let i = 0; i < n; i++) { const cx = R(x + w * (i + .5) / n), cy = R(y + h / 2); s.ring(cx, cy, r); s.disc(cx, cy, Math.max(1, R(r * .35))); }
    const waves = R(v.mix * 4); for (let i = 0; i < 4; i++) for (let a = -6; a <= 6; a += i < waves ? 1 : 4) s.px(106 + i * 5 + Math.cos(a / 8) * 4 - 4, MID + a * (1 + i * .25));
}
export default [
    { on: "Saturator", at: { thr: "Hi Thresh", knee: "Hi Knee", ratio: "Hi Ratio", dt: "Thresh ?", dk: "Knee ?", dr: "Ratio ?", drive: "Drive" }, draw: above }, { on: "Saturator", at: { thr: "Lo Thresh", knee: "Lo Knee", ratio: "Lo Ratio" }, draw: below },
    { on: "Amp", at: { drive: "Drive", mode: "Mode", bias: "Bias", sag: "Sag" }, draw: amp }, { on: "Amp", at: { w: "Width", h: "Height", d: "Depth", mix: "Mix" }, draw: cabinet },
    { on: "Distortion", at: { drive: "Drive", slew: "Slew", dc: "DC Bias" }, draw: distortion }, { on: "Bit-8", at: { q: "Q Amt", gate: "Gate Thr.", freq: "Freq", jitter: "Jitter" }, draw: bits },
];
