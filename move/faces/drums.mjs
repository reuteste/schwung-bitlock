/* Drum voices: the drum itself, its model number, and the hit as tune, sweep, decay, click and noise shape it */
import { BOT, TAU, clamp, noise } from "../canvas.mjs";
const legs = (s, y) => { s.line(17, y, 17, 37); s.line(17, 32, 10, 37); s.line(17, 32, 24, 37); };
const arc = (s, y, r, h) => { for (let x = -r; x <= r; x++) s.px(17 + x, y + h * Math.sqrt(1 - x * x / (r * r))); };
const DRUM = {
    kick(s) { s.ring(17, 23, 13); s.ring(17, 23, 10, 2); s.disc(17, 23, 3); s.line(6, 33, 3, 37); s.line(28, 33, 31, 37); },
    snare(s) { s.ring(17, 16, 14, 1, 4); s.line(3, 16, 3, 30); s.line(31, 16, 31, 30); arc(s, 30, 14, 4); for (let x = 6; x < 30; x += 3) s.line(x, 24, x + 1, 31); },
    hat(s) { s.ring(17, 17, 14, 1, 2); s.ring(17, 22, 14, 1, 2); s.line(17, 10, 17, 16); legs(s, 22); },
    open(s) { s.ring(17, 14, 14, 1, 2); s.ring(17, 24, 14, 1, 2); s.line(17, 10, 17, 14); s.vdots(17, 16, 8, 2); legs(s, 24); },
    tom(s) { s.ring(17, 14, 12, 1, 4); s.line(5, 14, 7, 30); s.line(29, 14, 27, 30); arc(s, 30, 10, 3); s.line(8, 31, 5, 37); s.line(26, 31, 29, 37); },
    clap(s) { [8, 14, 11, 6].forEach((h, i) => s.rect(5 + i * 7, 24 - h, 3, h * 2)); s.dots(2, 24, 30); },
    bell(s) { s.line(11, 13, 23, 13); s.line(11, 13, 4, 34); s.line(23, 13, 30, 34); s.ring(17, 34, 13, 1, 3); s.rect(15, 10, 5, 3); },
    cymbal(s) { for (let i = 0; i < 3; i++) s.line(3, 21 - i, 31, 14 - i, i === 1 ? 1 : 2); s.rect(15, 14, 5, 3); legs(s, 17); },
    maracas(s) { s.disc(10, 16, 6); s.disc(24, 16, 6); s.line(12, 22, 19, 37); s.line(22, 22, 15, 37); },
    claves(s) { for (let i = 0; i < 3; i++) { s.line(4 + i, 33, 27 + i, 14); s.line(5 + i, 14, 28 + i, 33); } },
    rim(s) { DRUM.tom(s); s.line(3, 11, 32, 18); s.line(3, 12, 32, 19); },
};
const NOISY = "hat open clap cymbal maracas".split(" "), SHORT = { claves: .3, rim: .3, bell: .45 };
/* t tune, d decay, a attack, sw how far the pitch falls, c click, n noise, w drive or shape, flam how far the claps stand apart */
const voice = (kind, model) => (s, v) => {
    const all = NOISY.includes(kind), { t = .5, d = SHORT[kind] ?? .5, a = 0, sw = kind === "kick" || kind === "tom" ? .25 : .05, c = 0, n = 0, w = 0, flam } = v;
    const x0 = 40, x1 = 126, y = 24, len = .05 + d * .5, up = a * .3, gap = flam === undefined ? 0 : .025 + flam * .05;
    const env = (u) => { if (gap) { const i = Math.min(3, Math.floor(u / gap)); return i < 3 ? Math.exp(-(u - i * gap) / .018) : Math.exp(-(u - 3 * gap) / len); } return u < up ? u / up : Math.exp(-(u - up) / len); }, h = (u) => env(u) * 13;
    if (s.ghost) { s.curve(x0, x1, (u) => y - h(u)); s.curve(x0, x1, (u) => y + h(u)); return; }
    DRUM[kind](s); s.dots(x0, y, x1 - x0, 3); let ph = 0, last = y;
    for (let x = x0; x <= x1; x++) {
        const u = (x - x0) / (x1 - x0), rough = n * .6 + c * Math.exp(-u * 40); ph += (.035 + t * .08) * (1 + sw * 5 * Math.exp(-u * 14));
        const tone = clamp(Math.sin(ph * TAU) * (1 + w * 2.5), -1, 1) * (1 - n * .5), z = all ? (noise(x * 71 + 5) * 1.6 - .8) * (1 + w) : tone + (noise(x * 71 + 5) * 2 - 1) * rough, Y = Math.round(y - clamp(z, -1, 1) * h(u));
        s.line(x, all || n > .45 ? y : last, x, Y); last = Y;
    }
    s.rect(113, 10, 12, 12, 0); s.text(115, 10, model, { z: 2 });
};
const V = (on, kind, at, may = {}) => ({ on, at, may, draw: voice(kind, on[1]) }), TD = { t: "Tune", d: "Decay" };
/* v1 Snare: which part of the noise gets through */
const noiseBand = (s, v) => { const lo = .04 + v.lo * .7, hi = .2 + v.hi * .76, q = 12 + v.q * 40; s.curve(0, 127, (u) => BOT - clamp(.75 / (1 + Math.exp((lo - u) * q)) / (1 + Math.exp((u - hi) * q)), 0, 1) * 27, BOT); };
export default [
    V("v0 Kick", "kick", { ...TD, sw: "Punch", c: "Click" }, { w: "Shape", n: "Noise" }), V("v0 Zap Kick", "kick", { ...TD, sw: "Zap" }), V("v0 Snare", "snare", { ...TD, n: "Noise", c: "Click" }),
    V("v0 Tom", "tom", { ...TD, sw: "Punch", c: "Click" }, { n: "Air", w: "Shape" }), V("v0 Hat", "hat", { ...TD, w: "Tone" }), V("v0 Cymbal", "cymbal", { ...TD, w: "Tone" }),
    V("v1 Kick", "kick", { t: "Tuning", d: "Osc Decay", sw: "Amount" }, { w: "Shape" }), V("v1 Snare", "snare", { ...TD, n: "Noise" }), { on: "v1 Snare", at: { hi: "High Cut", lo: "N Lo-Cut", q: "Filter Q" }, draw: noiseBand },
    V("v1 Tom", "tom", { t: "Tuning", d: "Osc Decay" }, { c: "Click", w: "Shape" }), V("v1 Hat", "hat", { a: "Attack", d: "Decay" }, { w: "Comb Mix" }), V("v1 Clap", "clap", { d: "Decay", flam: "Repeat" }), V("v1 Cowbell", "bell", { t: "Osc1 Pitch" }, { w: "Osc Mix" }), V("v1 Cowbell", "bell", { a: "Attack", d: "Decay" }),
    V("v8 Kick", "kick", { ...TD, sw: "Punch", c: "Click" }, { w: "Drive" }), V("v8 Snare", "snare", { ...TD, n: "Snappy", c: "Click" }), V("v8 Tom", "tom", { ...TD, sw: "Punch", c: "Click" }, { n: "Noise" }), V("v8 Hat", "hat", TD, { w: "Dirt" }), V("v8 Clap", "clap", { ...TD, flam: "Flam" }),
    V("v8 Claves", "claves", TD), V("v8 Cowbell", "bell", TD, { w: "Color" }), V("v8 Cymbal", "cymbal", TD, { w: "Color" }), V("v8 Maracas", "maracas", { ...TD, a: "Attack" }), V("v8 Rimshot", "rim", { t: "Tune", w: "Bite" }, { n: "Noise" }),
    V("v9 Kick", "kick", { ...TD, sw: "Punch", c: "Click" }, { w: "Shape", n: "Buzz" }), V("v9 Snare", "snare", { ...TD, n: "Snappy", c: "Click" }, { w: "Drive" }), V("v9 Tom", "tom", { ...TD, sw: "Punch", c: "Snap" }), V("v9 Clap", "clap", { ...TD, flam: "Flam" }), V("v9 Rimshot", "rim", { t: "Tune" }, { w: "Tone" }),
    V("v9 Hat Closed", "hat", TD, { w: "Impact" }), V("v9 Hat Open", "open", TD, { w: "Impact" }), V("v9 Crash", "cymbal", TD, { w: "Impact" }), V("v9 Ride", "cymbal", TD, { w: "Impact" }),
];
