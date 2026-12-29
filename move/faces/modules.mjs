/* The oscillators and filters of the Grid. They sit in Polymer, in Filter+ and in your own patches, and Bitwig gives each its own page.
   The waves are as Bitwig draws them; for the filters it draws nothing, so these show the idea */
import { TOP, BOT, MID, TAU, clamp, frac } from "../canvas.mjs";
import { bend, levels, pick, saw, tri } from "./synths.mjs"; import { filterCurve, combCurve, FIFTEEN } from "./filters.mjs";
const R = Math.round, sine = (p, k = .5) => -Math.cos(bend(p, k) * TAU), both = (v) => (v - .5) * 2;

/* ---------- oscillators: a wave is a function of the phase, 0 to 1. Pitch squeezes it, a detuned second one is dotted */
const sync = (p, v) => frac(p * (1 + (v.sync ?? 0) * 8)), fold = (x, k) => { x = x * (1 + k * 8) / 4 + .25; return 4 * Math.abs(x - Math.floor(x + .5)) - 1; };
const WAVES = {
    /* Skew moves the top, Fold turns it over again and again */
    Sine: (v) => (p) => { const w = sine(p, v.skew); return v.fold > .01 ? fold(w, v.fold) : w; },
    Triangle: (v) => (p) => { const w = tri(bend(p, v.skew)); return v.fold > .01 ? fold(w, v.fold) : w; },
    Pulse: (v) => (p) => sync(p, v) < .05 + v.pw * .9 ? 1 : -1,
    /* straight in the middle, a step at one end and steep edges at the other */
    Sawtooth: (v) => (p) => { const x = both(sync(p, v)); return Math.sign(x) * Math.abs(x) ** 2 ** (both(v.shape) * 1.6); },
    Union: (v) => { const sum = Math.max(.3, v.pulse + v.saw + v.tri); return (p) => ((p < .05 + v.pw * .9 ? 1 : -1) * v.pulse + saw(p) * v.saw + tri(p) * v.tri) / sum; },
    /* five ways to bend a circle: SAW, PW, HALF, DBL, SIN. Formant runs through it more often, feedback roughens it */
    "Phase-1": (v) => {
        const k = .5 - .46 * v.shape, e = 1 - .9 * v.shape, n = 1 + pick(v.form ?? 0, 9), rule = pick(v.algo ?? 0, 5), cos = (x) => Math.cos(x * n * TAU), sin = (x) => Math.sin(x * n * TAU);
        const w = [(q) => cos(bend(q, k)), (q) => cos(q < k ? q / k / 2 : q < 1 - k ? .5 : 1 - (1 - q) / k / 2), (q) => sin(q < e / 2 ? q / e : q < .5 ? .5 : q), (q) => -cos(q) * (1 - v.shape) - cos(q * 2) * v.shape, (q) => q < e ? sin(q / e) : 0][rule];
        return (p) => w(frac(p + (v.fb ?? 0) * .12 * Math.sin(p * TAU * 5)));
    },
};
const wave = (of) => (s, v) => {
    const f = WAVES[of](v), n = 3 * 2 ** both(v.pitch), d = (v.detune - .5) * .6, y = (o) => (u) => MID - f(frac(u * n + o)) * 12;
    s.curve(0, 127, y(0)); if (s.ghost) return; if (Math.abs(d) > .02) s.dotted(0, 127, y(d)); s.dots(0, 23, 128);
};
/* the circle: Shape opens the slice, as in Phase-4 */
const circle = (s, v) => {
    const f = WAVES["Phase-1"](v), n = 2 * 2 ** both(v.pitch), r = 13; s.curve(36, 127, (u) => MID - f(frac(u * n)) * 12); if (s.ghost) return;
    s.ring(14, 23, r); for (let a = 0; a < v.shape * TAU; a += .06) for (let q = 2; q < r - 1; q += 2) s.px(14 + Math.cos(a - TAU / 4) * q, 23 + Math.sin(a - TAU / 4) * q); s.dots(36, 23, 92);
};
/* a hill of voices around the note. Spread pulls them apart, Skirt says how loud the outer ones are */
const hill = (k) => { const e = 2 ** (-both(k) * 2); return (t) => Math.max(0, 1 - Math.abs(t)) ** e; };
const swarm = (s, v) => {
    const f = hill(v.skirt), w = 3 + v.spread * 39, sinus = v.wave > .5; s.curve(0, 86, (u) => { const t = (u * 86 - 43) / (w + 1); return BOT - 25 * f(t); }, s.ghost ? null : BOT); if (s.ghost) return;
    for (let i = 0; i < 8; i++) { const t = (i - 3.5) / 3.9, h = R(25 * f(t)); s.rect(43 + t * w, BOT - h, 1, h + 1); }
    s.vdots(90); s.curve(95, 127, (u) => MID - (sinus ? Math.sin(u * TAU * 2) : saw(frac(u * 2))) * 8);
};
/* two waves that disturb each other: B widens A, A bends the pitch of B */
const bite = (s, v) => {
    const n = 2 ** (both(v.pitch) * 1.5) * 4, up = (u) => { const k = clamp(v.a + v.pwm * .45 * Math.sin(u * n * TAU), .04, .96); return tri(bend(frac(u * 4), k)); }, low = (u) => frac(u * n + v.xfm * 1.2 * tri(frac(u * 4))) < .05 + v.b * .9 ? 1 : -1;
    s.curve(10, 92, (u) => 16 - up(u) * 6 * v.la); s.curve(10, 92, (u) => 31 - low(u) * 6 * v.lb); levels(s, 100, [["A", v.la], ["B", v.lb], ["R", v.rm]]); if (s.ghost) return;
    s.text(1, 14, "A"); s.text(1, 29, "B"); s.dots(10, 23, 83); s.vdots(96);
};
/* the table as a stack of waves. Bitwig does not tell which table it is, so this one goes from round to sharp */
const table = (k) => (p) => (1 - k) * Math.sin(p * TAU) + k * (.55 * saw(p) + .45 * Math.sin(p * TAU * (2 + R(k * 3))));
const wavetable = (s, v) => {
    const n = 2 * 2 ** both(v.pitch), f = table(v.index), voices = pick(v.uni ?? 0, 5), y = (o) => (u) => MID - f(frac(u * n + o)) * 11, d = .03 + v.udet * .3;
    const at = (i, w) => (u) => 34 - i * 5 - w(u) * 2.8; if (!s.ghost) for (let i = 0; i < 5; i++) s.curve(i * 5, 43 + i * 5, at(i, table(i / 4)));
    const i = v.index * 4, x = i * 5, y0 = at(i, f); s.curve(x, x + 43, y0); if (!s.ghost) { s.curve(x, x + 43, (u) => y0(u) + 1); s.vdots(68); }
    s.curve(73, 127, y(0)); if (s.ghost) return; if (voices) s.dotted(73, 127, y(d)); if (voices > 1) s.dotted(73, 127, y(-d)); s.dots(73, 23, 55);
};

/* ---------- filters */
const modes = (list) => (v) => list[pick(v.mode ?? 0, list.length)], drawn = (mode) => (s, v) => filterCurve(s, 0, 127, mode(v), v.freq, v.reso, v.drive, v.amt);
const peak = (u, at, wide) => Math.exp(-(((u - at) / wide) ** 2)), low = (u, c, steep) => 1 / (1 + Math.exp((u - c) * steep)), place = (f) => .08 + f * .84;
const comb = (s, v) => combCurve(s, 0, 127, v.freq, v.fb * .92 * (v.sign > .5 ? -1 : 1), v.damp);
/* two humps that pull at each other, one at the cutoff and one where the feedback is cut. The other mode turns them over */
const fizz = (x0, x1) => (s, v) => {
    const a = place(v.freq), b = place(v.cut), t = both(v.color), h = (u) => { const g = .3 * low(u, Math.max(a, b), 16) + (.35 + v.fb * .35) * peak(u, a, .09) + (.12 + v.fb * .6) * peak(u, b, .06) + v.fb * .1 * Math.cos((u - a) * 60) * peak(u, a, .3); return (v.alt > .5 ? .72 - g * .8 : g) * (1 + t * both(u) * .6); };
    s.curve(x0, x1, (u) => BOT - clamp(h(u) * (1 + v.drive * .25), 0, 1) * 25, BOT); if (!s.ghost) s.vdots(x0 + b * (x1 - x0), TOP, 28, 2);
};
/* a low-pass or band-pass with splinters above the cutoff: beside each other, in octaves, or drawn towards it */
const rasp = (x0, x1) => (s, v) => {
    const c = place(v.freq), way = pick(v.way, 3), h = .1 + v.bright * .45, band = v.type > .5, at = (k) => way === 0 ? k * .075 : way === 1 ? Math.log2(k + 1) * .17 : .42 * (1 - .68 ** k), base = (u) => band ? (.4 + v.reso * .5) * peak(u, c, .16 - v.reso * .08) : .6 * low(u, c, 18) + v.reso * .4 * peak(u, c, .06);
    s.curve(x0, x1, (u) => { let g = base(u); for (let k = 1; k < 7; k++) g = Math.max(g, h * .84 ** k * Math.max(0, 1 - Math.abs(u - c - at(k)) / .018)); return BOT - clamp(g * (1 + v.drive * .25), 0, 1) * 25; }, BOT);
};
/* one ringing peak that makes waves: slow ones for Earth, quick ones for Wind, broken ones for Fire */
const ripple = (x0, x1) => (s, v) => {
    const c = place(v.freq), b = place(v.cut), f = both(v.fb), n = pick(v.nature, 3), w = [26, 60, 60][n], y = (u) => { let r = Math.cos((u - c) * w); if (n === 2) r = r > 0 ? 1 : -1; return .5 * low(u, c, 14) + (.1 + Math.abs(f) * .4) * peak(u, c, .05) + f * .26 * r * Math.exp(-Math.abs(u - c) * 3.2) * (.3 + .7 * low(u, b + .25, 12)); };
    s.curve(x0, x1, (u) => BOT - clamp(y(u) * (1 + v.drive * .25), 0, 1) * 25, BOT);
};
/* the first two formants of Bitwig's 27 vowels in Hertz, in its order, and the letters as it writes them, five rows each */
const VOWELS = `i 240 2400 .#. ... .#. .#. .#.|y 235 2100 #..# #..# .### ...# .##.|I 360 2100 ### .#. .#. .#. ###|Y 350 1800 #...# .#.#. ..#.. ..#.. ..#..|i- 290 1900 .#. ... .#. ### .#.|u- 290 1600 .#.#. .#.#. ##### .#.#. .###.|uu 300 1390 #.#.# #.#.# #.#.# #.#.# .####|u 250 595 #..# #..# #..# #..# .###
e 390 2300 .##. #..# #### #... .##.|oe 370 1900 .###. #..## #.#.# ##..# .###.|e- 400 1650 .##. #..# #### ...# .##.|o- 390 1450 .##. #..# #### #..# .##.|ov 460 1310 #...# .#.#. ..#.. .#.#. .###.|o 360 640 .##. #..# #..# #..# .##.|uh 500 1500 .##. ...# #### #..# .##.|eh 610 1900 .### #... .##. #... .###
oeh 585 1710 .#.#. #.#.# #.### #.#.. .#.##|er 580 1550 ###. ...# .##. ...# ###.|or 570 1350 .##. #..# #.#. #..# .##.|ah 600 1170 ..#.. ..#.. .#.#. .#.#. #...#|aw 500 700 ##. ..# ..# ..# ##.|ae 750 1750 ##.#. ..#.# .#### #.#.. .#.##|ar 700 1350 ###. #..# ###. #... .##.|a 850 1610 .##. ...# .### #..# .###
OE 820 1530 .#### #.#.. #.### #.#.. .####|aa 750 940 .### #..# #..# #..# .###|ao 700 760 ###. #..# #..# #..# ###.`.split(/[|\n]/).map((x) => { const [, a, b, ...l] = x.split(" "), at = (f) => Math.log2(f / 150) / 4.74; return { a: at(+a), b: at(+b), l }; });
const letter = (s, n, x, y, z) => VOWELS[n].l.forEach((r, j) => [...r].forEach((c, i) => { if (c === "#") s.rect(x + i * z, y + j * z, z, z); }));
/* Blend walks from the first vowel over the third to the fifth */
const formants = (s, x0, x1, one, two, t, v) => {
    const mixed = (k) => VOWELS[one][k] * (1 - t) + VOWELS[two][k] * t, move = both(v.freq) * .25, a = mixed("a") + move, b = mixed("b") + move, wide = .1 - v.reso * .07, kind = pick(v.kind, 3);
    s.curve(x0, x1, (u) => BOT - clamp((.85 * peak(u, a, wide) + .65 * peak(u, b, wide) + (.35 - kind * .1) * peak(u, .88 + move, wide) + .12 * low(u, b, 12) + (kind === 2 ? .15 * (1 - low(u, b, 12)) : 0)) * (1 + v.drive * .2), 0, 1) * 26, BOT);
};
const vowels = (s, v) => {
    const l = [v.v1, v.v3, v.v5].map((x) => pick(x, 27)), t = v.blend * 2, first = t < 1 ? 0 : 1; formants(s, 0, 91, l[first], l[first + 1], t - first, v); if (s.ghost) return;
    const near = R(t), big = VOWELS[l[near]].l; s.vdots(95); letter(s, l[near], R(113 - big[0].length * 1.5), 10, 3); s.dots(101, 28, 25); s.rect(R(100 + v.blend * 24), 27, 3, 3); l.forEach((n, i) => letter(s, n, R(113 + (i - 1) * 11 - VOWELS[n].l[0].length / 2), 33, 1));
};

/* ---------- Polymer's first page: which oscillator, which filter, and how loud the parts are */
const PLAIN = { skew: .5, fold: 0, sync: 0, pw: .5, shape: .5, pulse: 1, saw: .6, tri: 0 }, F = { freq: .5, reso: .5, drive: 0, fb: .6, cut: .72, color: .5, alt: 0, way: .5, bright: .7, type: 0, nature: .5, kind: 0 };
const SIGNS = {
    Swarm: (s) => { for (let i = 0; i < 9; i++) { const h = R(12 * hill(.5)((i - 4) / 4.6)); s.rect(5 + i * 4, 22 - h, 2, h + 1); } }, Bite: (s) => { s.curve(0, 41, (u) => 13 - tri(frac(u * 3)) * 3); s.curve(0, 41, (u) => 20 - (frac(u * 4) < .5 ? 2 : -2)); },
    Wavetable: (s) => { for (const i of [2, 1, 0]) { const w = table(i / 2); s.curve(i * 5, 31 + i * 5, (u) => 20 - i * 4 - w(u) * 2); } }, "Phase-1": (s) => { s.ring(8, 16, 6); for (let a = 0; a < TAU * .7; a += .15) for (let q = 1; q < 6; q++) s.px(8 + Math.cos(a - TAU / 4) * q, 16 + Math.sin(a - TAU / 4) * q); const f = WAVES["Phase-1"]({ shape: .7 }); s.curve(19, 41, (u) => 16 - f(frac(u * 1.5)) * 6); },
    /* the one you draw yourself. It has no knobs, so no page */
    Scrawl: (s) => { let p = null; for (const q of [[0, 20], [8, 11], [15, 13], [21, 18], [27, 21], [33, 11], [41, 17]]) { if (p) s.line(...p, ...q); s.rect(q[0] - (q[0] ? 1 : 0), q[1] - 1, 3, 3); p = q; } },
};
const sign = (s, n) => { if (SIGNS[n]) return SIGNS[n](s); const f = WAVES[n](PLAIN); s.curve(0, 41, (u) => 16 - f(frac(u * 2)) * 6); };
export const LETTERS = { "Low-pass MG": "MG", "Low-pass LD": "LD", "Low-pass SK": "SK", "Sallen-Key": "S-KEY", SVF: "SVF", XP: "XP", Comb: "COMB", Vowels: "VOWEL", Fizz: "FIZZ", Rasp: "RASP", Ripple: "RIPPLE" };
/* a filter in general, between two columns */
export const shape = (s, n, a = 49, b = 92, c = .45) => { const v = { ...F, freq: c + .05 }; n === "Comb" ? combCurve(s, a, b, c + .25, .8, 0) : n === "Vowels" ? formants(s, a, b, 23, 23, 0, v) : n === "Fizz" ? fizz(a, b)(s, v) : n === "Rasp" ? rasp(a, b)(s, v) : n === "Ripple" ? ripple(a, b)(s, { ...v, fb: .85 }) : filterCurve(s, a, b, n === "Low-pass MG" ? "L4" : n === "XP" ? "L3" : "L2", c, .45); };
const SUBS = [(p) => Math.sin(p * TAU), (p) => p < .5 ? Math.sin(p * TAU) * 2 - 1 : -1, tri, (p) => p < .5 ? 1 : -1, (p) => p < .25 ? 1 : -1, saw];
function polymer(s, v, info) {
    const [o, f] = info?.inside?.names ?? [], known = WAVES[o] || SIGNS[o] || o === "" && LETTERS[f], w = SUBS[pick(v.wave, 6)], n = 4 / 2 ** pick(v.oct, 3); levels(s, 100, [["O", 1 - v.sub], ["S", v.sub], ["N", v.noise]]); if (!s.ghost) s.vdots(96);
    if (!known || !LETTERS[f]) { const a = 3 + v.sub * 9; s.curve(0, 90, (u) => MID - w(frac(u * n)) * a); if (!s.ghost) s.dots(0, 23, 91); return; }
    s.curve(0, 41, (u) => 31.5 - w(frac(u * n)) * (2 + v.sub * 4)); if (s.ghost) return; sign(s, o || "Scrawl"); s.vdots(45); s.dots(0, 24, 42);
    shape(s, f); const t = LETTERS[f], x = 93 - t.length * 4; s.rect(x - 2, 9, 96 - x, 8, 0); s.text(x, 10, t, { small: 1 });
}

const HOSTS = "Polymer|Poly Grid|FX Grid|Note Grid", WITH = HOSTS + "|Filter+|Sweep", tune = { pitch: "Pitch", detune: "Detune" }, cut = { freq: "Cutoff", reso: "Reso", drive: "Drive", keys: "Keytrack" }, amt = { amt: "Ctf Mod" };
export const FILTERS = Object.keys(LETTERS), OSCILLATORS = [...Object.keys(WAVES), ...Object.keys(SIGNS)];
export default [
    { on: "Polymer", at: { sub: "Osc/Sub", oct: "Octave", wave: "Waveform", noise: "Oscs/Noise" }, draw: polymer, knows: true },
    { on: HOSTS, at: { pulse: "Pulse %", pw: "PW", saw: "Saw %", tri: "Tri %", ...tune }, draw: wave("Union") }, { on: HOSTS, at: { pw: "PW", sync: "Sync", ...tune }, draw: wave("Pulse") }, { on: HOSTS, at: { shape: "Shape", sync: "Sync", ...tune }, draw: wave("Sawtooth") },
    { on: HOSTS, at: { skew: "Skew", fold: "Fold", ...tune }, title: "Triangle", draw: wave("Triangle") }, { on: HOSTS, at: { skew: "Skew", fold: "Fold", ...tune }, draw: wave("Sine") },
    { on: HOSTS, at: { shape: "Shape", fb: "FB (PM)", algo: "Algo", form: "Formant", ...tune }, draw: circle }, { on: HOSTS, at: { spread: "Spread", skirt: "Skirt", wave: "Waveform" }, draw: swarm }, { on: HOSTS, at: { index: "Index", uni: "Unison", udet: "U.Detune", ...tune }, draw: wavetable },
    { on: HOSTS, at: { pwm: "A PWM %", xfm: "B ExpFM %", a: "A PW", b: "B PW", pitch: "B Pitch?", la: "A Level", lb: "B Level", rm: "Ring Level" }, draw: bite },
    { on: WITH, at: { freq: "Cutoff", reso: "Reso", drive: "Drive", bright: "Bright", way: "Mode", type: "Filter Type" }, draw: rasp(0, 127) }, { on: WITH, at: { freq: "Cutoff", fb: "FB Gain", drive: "Drive", cut: "FB Cutoff", color: "Color", alt: "Alt Mode" }, draw: fizz(0, 127) }, { on: WITH, at: { freq: "Cutoff", fb: "FB Gain", drive: "Drive", cut: "FB Cutoff", nature: "Nature" }, draw: ripple(0, 127) },
    { on: WITH, at: { freq: "Cutoff", reso: "Reso", drive: "Drive", kind: "Topology", blend: "Blend", v1: "Vowel 1", v3: "Vowel 3", v5: "Vowel 5" }, draw: vowels }, { on: WITH, at: { freq: "Cutoff", fb: "FB", keys: "Keytrack", sign: "FB ?", damp: "Damping" }, draw: comb },
    { on: WITH, at: { ...cut, mode: "Mode", non: "Nonlin" }, may: amt, draw: drawn(modes("L1 L2 L3 L4 L6 L8 B2 B4 B6 B8 H1 H2 H3 H4 H6 H8".split(" "))) }, { on: WITH, at: { ...cut, mode: "Mode", amt: "Freq Mod" }, draw: drawn(modes(FIFTEEN)) }, { on: WITH, at: { ...cut, mode: "Mode" }, may: amt, draw: drawn(modes(["L2", "B2", "H2", "N"])) },
    { on: WITH, at: { ...cut, mode: "Slope" }, may: amt, draw: drawn(modes(["L1", "L2", "L3", "L4"])) }, { on: WITH, at: cut, may: amt, draw: drawn(() => "L4") },
];
