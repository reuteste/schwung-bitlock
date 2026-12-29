/* Synths and the sampler */
import { BOT, MID, TAU, TOP, clamp, frac, noise } from "../canvas.mjs";
import { filterCurve } from "./filters.mjs";
export const pick = (v, n) => Math.round(v * (n - 1));
const R = Math.round, saw = (p) => 1 - 2 * p, tri = (p) => p < .5 ? 4 * p - 1 : 3 - 4 * p;
/* a phase that runs fast first and slow later, bent at k */
export const bend = (p, k) => { k = clamp(k, .04, .96); return p < k ? p / k / 2 : .5 + (p - k) / (1 - k) / 2; };

/* the wave you hear, unison as a dotted shadow, the sub below, left and right as two bars */
function osc(s, v) {
    const n = 3 * 2 ** ((v.pitch - .5) * 2), w = (p) => { const q = frac(frac(p) * (1 + v.sync * 3)); return saw(q) * (1 - v.shape) + (q < .1 + v.pw * .8 ? 1 : -1) * v.shape; }, y = (d) => (u) => 19 - w(u * n + d) * 8;
    s.curve(0, 117, y(0)); if (s.ghost) return;
    if (v.uni > .05) s.dotted(0, 117, y(v.uni * .22));
    const a = R(v.sub * 3), high = (x) => frac(x / 118 * n / 2) < .1 + v.subpw * .8;
    if (a) for (let x = 0; x < 118; x++) { const h = high(x); s.px(x, h ? 34 - a : 34 + a); if (h) s.grey(x, 34 - a, 34, true); } else s.dots(0, 34, 118, 3);
    [[121, 2 - v.pan * 2], [125, v.pan * 2]].forEach(([x, l]) => { const h = R(26 * Math.min(1, l)); s.rect(x, BOT - h, 3, h + 1); });
}
const oscAt = (n, p) => ({ pitch: `Osc${n}Pitch`, sync: `Sync${n}`, uni: `Uni${n}`, pan: p, shape: `Shape${n}`, pw: `PW${n}`, sub: `Sub${n}`, subpw: `Sub PW${n}` });
/* three levels standing on the floor, with a letter under each */
function levels(s, x, list) { list.forEach(([t, l], i) => { const X = x + i * 9, h = R(l * 18); if (s.ghost) return s.dots(X, 30 - h, 7, 2); s.dots(X, 30, 7, 2); s.rect(X, 30 - h, 7, h); s.text(X, 33, t, { w: 8 }); }); }
const mixAndFilter = (mode) => (s, v) => { filterCurve(s, 0, 92, mode, v.freq, v.reso, v.drive); levels(s, 100, [["1", Math.min(1, 2 - v.mix * 2)], ["2", Math.min(1, v.mix * 2)], ["N", v.noise]]); if (!s.ghost) s.vdots(96); };

const SUBS = [(p) => Math.sin(p * TAU), (p) => p < .5 ? Math.sin(p * TAU) * 2 - 1 : -1, tri, (p) => p < .5 ? 1 : -1, (p) => p < .25 ? 1 : -1, saw];
function polymer(s, v) {
    const w = SUBS[pick(v.wave, 6)], n = 4 / 2 ** pick(v.oct, 3), a = 3 + v.sub * 9;
    s.curve(0, 90, (u) => MID - w(frac(u * n)) * a, null); levels(s, 100, [["O", 1 - v.sub], ["S", v.sub], ["N", v.noise]]); if (!s.ghost) { s.dots(0, 23, 91); s.vdots(95); }
}
function union(s, v) {
    const sum = Math.max(.3, v.pulse + v.saw + v.tri), w = (p) => { p = frac(p); return ((p < .05 + v.pw * .9 ? 1 : -1) * v.pulse + saw(p) * v.saw + tri(p) * v.tri) / sum; }, n = 3 * 2 ** ((v.pitch - .5) * 2), d = (v.detune - .5) * .6;
    s.curve(0, 127, (u) => MID - w(u * n) * 12); if (s.ghost) return; if (Math.abs(d) > .02) s.dotted(0, 127, (u) => MID - w(u * n + d) * 12); s.dots(0, 23, 128);
}

/* one box per operator, solid when it is on, with its modulation below; the wave shows how rough the sum gets */
function fm(s, v) {
    const m = [v.m1, v.m2, v.m3, v.m4], on = [v.on1, v.on2, v.on3, v.on4].map((x) => x === undefined || x > .5), lev = [v.l1, v.l2, v.l3, v.l4], mix = lev[0] !== undefined, amount = (i) => mix ? lev[i] : m[i];
    s.curve(80, 127, (u) => {
        const t = u * TAU * 1.5; let q = 0, sum = 0;
        for (let i = 3; i >= 0; i--) if (on[i]) { const o = Math.sin(t * [1, 2, 3, 7][i] + (mix ? 0 : q * m[i] * 4)); q = o; sum += mix ? o * lev[i] : 0; }
        return MID - clamp(mix ? sum * .8 : q, -1, 1) * 12;
    });
    for (let i = 0; i < 4; i++) {
        const x = 1 + i * 19, w = R(amount(i) * 16); if (s.ghost) { s.vdots(x + w, 32, 6, 2); continue; }
        const full = on[i] && !(mix && lev[i] < .01); full ? s.round(x, 12, 16, 16) : s.box(x, 12, 16, 16); s.text(x, 15, i + 1, { w: 17, z: 2, c: full ? 0 : 1 }); s.dots(x, 36, 16, 2); s.rect(x, 33, w, full ? 4 : 1);
    }
}
const four = (a, b) => Object.fromEntries([1, 2, 3, 4].map((i) => [a + i, b.replace("#", i)]));

/* Phase-4: the oscillator as a circle. Shape opens the slice, modulation dents the rim, a thicker line pushes harder */
const phaseWave = (v, fb = 0) => (u) => { const q = frac(u * 2), form = v.form ?? 0; return MID - Math.sin(bend(q, v.shape) * TAU + Math.sin(q * TAU * R(1 + form * 6)) * v.mod * 2 + fb) * 11; };
function push(s, letters, amounts, x1, y1, gap) {
    letters.forEach((n, i) => {
        const step = 28 / letters.length, y = 10 + step * (i + .5), a = amounts[i], h = R(a * 4);
        if (a > .02) for (let j = 0; j <= h; j++) s.line(12, y + j - h / 2, x1, y1 + i * gap + j - h / 2); else s.dots(12, y, x1 - 14);
        s.disc(6, R(y), 3); s.text(3, R(y) - 2, n, { w: 8, c: 0, small: 1 });
    });
}
const phase = (letters) => (s, v) => {
    const cx = 56, cy = 23, n = R(2 + v.form * 7), rim = (t) => 13 - v.mod * 4 * (1 + Math.sin(t * n)) / 2;
    for (let a = 0; a < 110; a += s.ghost ? 3 : 1) { const t = a / 110 * TAU, r = rim(t); s.px(cx + Math.cos(t) * r, cy + Math.sin(t) * r); if (!s.ghost && t < v.shape * TAU) for (let q = 2; q < r - 1; q += 2) s.px(cx + Math.cos(t - TAU / 4) * q, cy + Math.sin(t - TAU / 4) * q); }
    s.curve(84, 127, phaseWave(v, v.fb)); if (s.ghost) return;
    push(s, letters, [v.a, v.b, v.c], 42, 20, 3.5); const f = R(v.fb * 6); if (f) s.ring(cx + 15, cy - 6, f);
};
const phaseAt = (me) => { const l = [..."RBYM"].filter((x) => x !== me); return { on: "Phase-4", at: { shape: "Shape", alg: "Alg.", form: "Formant", mod: "Mod.", fb: me + " FB", a: `${l[0]}?${me} %`, b: `${l[1]}?${me} %`, c: `${l[2]}?${me} %` }, draw: phase(l) }; };
const phaseMain = (s, v) => { s.curve(0, 54, phaseWave(v)); filterCurve(s, 64, 127, "L2", v.freq, v.reso, 0, v.amt); if (!s.ghost) s.vdots(59); };
const intoFilter = (s, v) => { filterCurve(s, 72, 127, "L2", .55, .3, 0); if (!s.ghost) push(s, [..."RBYM"], [v.r, v.b, v.y, v.m].map((x) => Math.abs(x - .5) * 2), 66, 17, 4); };
/* four round voices, each as full as it is loud */
const voices = (s, v) => [v.r, v.b, v.y, v.m].forEach((l, i) => { const x = 16 + i * 32, r = R(l * 11); if (s.ghost) return s.ring(x, 23, r, 3); s.ring(x, 23, 13, 2); if (r) s.disc(x, 23, r); s.text(x - 4, 21, "RBYM"[i], { w: 9, c: r > 3 ? 0 : 1 }); });

const BARS = ["1 (Sub)", "2 (5th)", "3 (Fund.)", "4 (8th)", "5 (12th)", "6 (15th)", "7 (17th)", "8 (19th)"];
/* drawbars you pull down, each under its own knob */
const organ = (s, v) => BARS.forEach((_, i) => {
    const x = 3 + i * 16, n = R(v[i] * 8), y = 10 + n * 2, dark = i % 3 === 1; if (s.ghost) return s.dots(x - 2, y + 5, 14, 2);
    s.rect(x + 3, 10, 4, n * 2 + 2); for (let k = 0; k < n; k += 2) s.rect(x + 3, 11 + k * 2, 4, 1, 0);
    dark ? s.round(x, y + 1, 10, 9) : s.box(x, y + 1, 10, 9); s.text(x, y + 3, n, { w: 11, c: dark ? 0 : 1 });
});

/* a key is held for the time of the line below, then let go */
const swell = (s, v) => {
    const up = .55, a = v.attack * (up - .06), r = .02 + v.release * .42, end = 1 - Math.exp(-4);
    s.curve(0, 127, (u) => BOT - 3 - 23 * (u < up ? Math.min(1, a > .004 ? u / a : 1) : u < up + r ? (Math.exp(-4 * (u - up) / r) - 1 + end) / end : 0), BOT - 3); if (s.ghost) return;
    s.rect(0, BOT - 1, R(up * 127), 2); s.dots(R(up * 127) + 2, BOT, 60); s.vdots(R(up * 127), TOP, 24);
};

/* start and loop on one tape, arrows for speed and direction. Bitwig does not tell us the waveform, so none is drawn */
function sampler(s, v) {
    const x = (q) => R(2 + q * 123), a = x(v.start), loop = v.offs !== undefined; if (s.ghost) { s.vdots(a, 12, 26); if (loop) s.vdots(x(v.offs), 12, 26); return; }
    s.dots(0, 24, 128); s.box(a, 16, Math.max(4, 126 - a), 17);
    const d = v.speed - .5, step = Math.max(5, R(5 + Math.abs(d) * 40)); if (Math.abs(d) > .01) for (let i = a + 5; i < 121; i += step) for (let j = 0; j < 4; j++) { const o = d > 0 ? 3 - j : j; s.px(i + o, 24 - j); s.px(i + o, 24 + j); }
    if (!loop) return; const l = Math.max(a, x(v.offs)), m = R(clamp(l + v.len * 123, l + 3, 126)); s.greyBox(l + 1, 17, m - l - 1, 15);
    for (const [q, e] of [[l, 1], [m, -1]]) { s.rect(q, 12, 1, 25); s.rect(e > 0 ? q : q - 4, 12, 5, 1); s.rect(e > 0 ? q : q - 4, 36, 5, 1); }
}

/* silence, then the wobble fading in */
export const vibrato = (s, v) => {
    const from = v.delay * .5, to = from + v.fade * .45 + .01, n = 4 + v.rate * 10, a = v.amount * 12;
    s.curve(0, 127, (u) => MID - Math.sin(bend(frac(u * n), v.shape) * TAU) * a * clamp((u - from) / (to - from), 0, 1), MID); if (!s.ghost) { s.vdots(from * 127); s.dots(0, 23, 128); }
};

export default [
    { on: "Polysynth", at: oscAt(1, "Osc1 Pan"), draw: osc }, { on: "Polysynth", at: oscAt(2, "Osc2Pan"), draw: osc },
    { on: "Polysynth", at: { mix: "1/2 Mix", noise: "Noise", freq: "HPF Freq", reso: "HPF Reso" }, may: { drive: "Drive" }, draw: mixAndFilter("H2") },
    { on: "Polysynth", at: { mix: "1/2 Mix", noise: "Noise", freq: "Filt Freq", reso: "Reso" }, may: { drive: "Drive" }, draw: mixAndFilter("L4") },
    { on: "Polymer", at: { sub: "Osc/Sub", oct: "Octave", wave: "Waveform", noise: "Oscs/Noise" }, draw: polymer },
    { on: "Polymer", at: { pulse: "Pulse %", pw: "PW", saw: "Saw %", tri: "Tri %", pitch: "Pitch", detune: "Detune" }, draw: union },
    { on: "FM-4", at: { ...four("m", "OP# Mod"), ...four("on", "OP# On") }, draw: fm }, { on: "FM-4", at: four("m", "# Mod%"), draw: fm }, { on: "FM-4", at: four("l", "# Level"), draw: fm },
    { on: "Phase-4", at: { shape: "Shape", mod: "Mod.", freq: "Filt Freq", reso: "Filt Reso" }, may: { amt: "F. Env" }, draw: phaseMain }, ...[..."RBYM"].map(phaseAt),
    { on: "Phase-4", at: { r: "R?Filt%", b: "B?Filt%", y: "Y?Filt", m: "M?Filt%" }, draw: intoFilter }, { on: "Phase-4", at: { r: "R Mix", b: "B Mix", y: "Y Mix", m: "M Mix" }, draw: voices },
    { on: "Organ", at: { ...BARS }, wide: ["SUB", "5TH", "1ST", "8TH", "12", "15", "17", "19"], draw: organ }, { on: "Organ", at: { attack: "Attack", release: "Release" }, draw: swell },
    { on: "Sampler", at: { speed: "Speed", start: "Start" }, may: { offs: "? Offset", len: "? Len" }, draw: sampler },
    { on: "Polysynth|Polymer|FM-4|Phase-4|Organ|Sampler|Poly Grid", at: { rate: "Rate", shape: "Waveshape", delay: "Delay", fade: "Fade-in", amount: "Amount" }, draw: vibrato },
];
