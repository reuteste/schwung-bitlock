/* Devices with others inside, splits, the Grid, and tools. info: what Bitlock knows beside the knobs: pads of the drum track, names of the layers */
import { TOP, BOT, MID, TAU, clamp, noise } from "../canvas.mjs";
const R = Math.round, pick = (v, n) => Math.round(v * (n - 1)), both = (v) => (v - .5) * 2;
/* a level standing at the right edge */
const level = (s, v, x = 118, w = 9) => { const h = R(v * 26); if (s.ghost) return s.dots(x, BOT - h, w, 2); s.vdots(x - 5); s.dots(x, 11, w, 2); s.rect(x, BOT - h, w, h + 1); };
const cut = (s, t, w) => { t = t.toUpperCase(); while (t.length * 5 > w) t = t.slice(0, -1); return t; };

/* the pads as they lie under the left hand; the chosen one is solid */
const pads = (s, v, info) => {
    level(s, v.out); if (s.ghost) return; const d = info?.pads;
    for (let i = 0; i < 16; i++) { const x = 1 + (i & 3) * 10, y = 31 - (i >> 2) * 7, on = d ? d.pads[i] & 1 : i < 8; if (d && d.base + i === d.lane) s.round(x, y, 9, 6); else if (on) { s.box(x, y, 9, 6); s.rect(x + 3, y + 2, 3, 2); } else s.dots(x + 3, y + 3, 3, 2); }
    if (!d) return; s.vdots(43); const t = cut(s, d.name || "", 128), big = t.length * 10 <= 64; s.text(48, big ? 14 : 18, big ? t : cut(s, t, 62), { z: big ? 2 : 1 }); s.text(48, 29, d.pads.filter((x) => x & 1).length + " SOUNDS");
};
/* layers lie on top of each other, named by what is inside */
const layers = (s, v, info) => {
    if (v.mix !== undefined) { level(s, v.gain, 107, 7); level(s, v.mix, 120, 7); } else level(s, v.gain); if (s.ghost) return; const l = info?.inside?.names ?? [], all = info?.inside?.count ?? 0, n = l.length ? Math.min(3, l.length) : 3, w = v.mix === undefined ? 100 : 90;
    for (let i = 0; i < n; i++) { const y = 10 + i * 9, x = (n - 1 - i) * 3; s.rect(x, y, w - 6, 10, 0); s.box(x, y, w - 6, 10); const more = i === 2 && all > 3; if (l[i]) s.text(x + 4, y + 3, more ? `+ ${all - 2} MORE` : cut(s, l[i], w - 14)); }
};
/* one after the other; the dotted way leads past them */
const chain = (s, v) => { level(s, v.gain, 107, 7); level(s, v.mix, 120, 7); if (s.ghost) return; s.rect(0, 28, 98, 1); for (let i = 0; i < 3; i++) s.box(8 + i * 30, 21, 20, 15); s.dots(4, 13, 90, 3); s.vdots(4, 13, 15, 3); s.vdots(94, 13, 15, 3); };
/* four corners and where you stand between them: the nearest one is the strongest */
/* corners as in Bitwig: C and D on top */
const xy = (s, v) => {
    const x = 40 + v.x * 47, y = 36 - v.y * 25; if (s.ghost) return s.ring(x, y, 3, 2); s.box(37, 9, 54, 30); s.dots(40, 24, 48); s.vdots(64, 11, 26, 4); s.line(x, 10, x, 37, 2); s.line(38, y, 89, y, 2); s.disc(x, y, 2);
    for (const [n, a, b] of [["C", 0, 1], ["D", 1, 1], ["A", 0, 0], ["B", 1, 0]]) { const X = a ? 94 : 0, Y = b ? 10 : 25, w = R((a ? v.x : 1 - v.x) * (b ? v.y : 1 - v.y) * 34); s.text(a ? X : 28, Y, n); s.dots(X, Y + 9, 34); if (w) s.rect(a ? X : 34 - w, Y + 7, w, 4); }
};

/* a texture for each part, so a part looks the same on every page: 0 solid, 1 grey, 2 lines, 3 empty */
function part(s, k, x, y, w, h) { if (w < 1 || h < 1) return; if (k === 0) return s.rect(x, y, w, h); if (k === 1) s.greyBox(x, y, w, h, true); else if (k === 2) for (let i = y + 2; i < y + h; i += 4) s.rect(x, i, w, 1); s.rect(x, y, w, 1); s.rect(x, y, 1, h); s.rect(x + w - 1, y, 1, h); }
/* how loud every part is and where it stands between left and right */
const mix = (letters) => (s, v) => letters.forEach((t, i) => {
    const w = 128 / letters.length, h = R(v["g" + i] * 20), pan = v["p" + i] ?? .5, x = R(i * w + 3 + pan * (w - 22)); if (s.ghost) return s.dots(x, BOT - h, 16, 2);
    part(s, i, x, BOT - h, 16, h + 1); s.dots(i * w + 3, BOT, w - 6, 2); s.text(i * w, 10, t, { w: w }); if (i) s.vdots(i * w);
});
/* which parts are heard */
const heard = (letters) => (s, v) => { if (s.ghost) return; const w = 128 / letters.length; letters.forEach((t, i) => { const on = v["o" + i] > .5, x = R(i * w + w / 2 - 10); on ? s.round(x, 13, 20, 21) : s.box(x, 13, 20, 21); s.text(x, 18, t, { w: 21, z: t.length > 1 ? 1 : 2, c: on ? 0 : 1 }); if (!on) s.line(x + 3, 30, x + 16, 16, 2); }); };
/* bands: the walls are the crossovers, the height is how loud each one is */
const bands = (cuts, letters) => (s, v) => {
    const at = [0, ...cuts.map((c, i) => R(8 + v[c] * 105 + i * 6)), 128]; for (let i = 1; i < at.length - 1; i++) at[i] = clamp(at[i], at[i - 1] + 8, 128 - (at.length - 1 - i) * 8);
    letters.forEach((t, i) => { const h = R(4 + (v["g" + i] ?? .75) * 23), x = at[i] + (i ? 2 : 0), w = at[i + 1] - x - 1; if (s.ghost) return s.dots(x, BOT - h, w, 3); part(s, letters.length - 1 - i, x, BOT - h, w, h + 1); if (h > 9) { s.rect(x + w / 2 - 4, BOT - 8, 8, 8, 0); s.text(x + w / 2 - 4, BOT - 6, t, { w: 9 }); } if (i) s.vdots(at[i]); });
};
/* many narrow bands dealt out to four chains, like cards */
const deal = (s, v) => { const n = R(2 + v.n * 35), warp = (u) => clamp(u + both(v.bend) * .4 * u * (1 - u) * 2, 0, 1); let a = 0; for (let i = 0; i < n; i++) { const b = R(warp((i + 1) / n) * 128), k = (i + R(v.spin * 3)) % 4, h = 27 - k * 3; if (s.ghost) s.vdots(b - 1, TOP, 28, 4); else if (k === 0) s.rect(a, BOT - h, b - a - 1, h + 1); else part(s, k, a, BOT - h, b - a - 1, h + 1); a = b; } };
/* the overtones: every n-th goes to A, the others to B, and what lies under the line is noise */
const harmonics = (s, v) => { const n = 2 + pick(v.pattern, 24), floor = R(v.floor * 20); if (s.ghost) return s.dots(0, BOT - floor, 128); for (let i = 1; i < 25; i++) { const h = R(26 * Math.exp(-i * .06) * (1 + both(v.tilt) * .4 * (i / 12 - 1))), a = i % n === 0; if (a) s.rect(i * 5, BOT - h, 3, h + 1); else s.rect(i * 5 + 1, BOT - h, 1, h + 1); } s.greyBox(0, BOT - floor, 128, floor + 1, true); s.vdots(4 + v.lo * 50, TOP, 28, 2); s.vdots(60 + v.hi * 62, TOP, 28, 2); };
/* a phrase falling from loud to quiet: two lines cut it into three parts */
const loud = (s, v) => { const hi = 4 + v.hi * 22, lo = Math.min(hi - 2, 2 + v.lo * 20); if (s.ghost) { s.dots(0, BOT - hi, 128, 3); s.dots(0, BOT - lo, 128, 3); return; } for (let x = 0; x < 128; x++) { const u = x / 127 * 3, q = u % 1, h = R(27 * [1, .8, .6][Math.min(2, Math.floor(u))] * Math.exp(-q * 2.4) * (.8 + noise(x) * .2)); if (h > hi) s.rect(x, BOT - h, 1, h + 1); else if (h > lo) s.grey(x, BOT - h, BOT, true); else s.grey(x, BOT - h, BOT); s.px(x, BOT - h); } s.dots(0, BOT - hi, 128, 2); s.dots(0, BOT - lo, 128, 2); };
/* the middle stands, the sides lie */
const midSide = (s, v) => { const m = 1 + v.m * 12, w = 2 + v.s * 58; s.ring(64, 23.5, w, s.ghost ? 5 : 1, m); if (s.ghost) return; s.dots(0, 23, 128); s.vdots(64); s.text(68, 10, "M"); s.text(122, 17, "S"); };
/* the hit goes one way, what rings after it the other */
const hitAndTone = (s, v) => { const len = .08 + v.decay * .3, at = 4 + R((.06 + (.5 + both(v.bias) * .5) * .3) * 127); if (s.ghost) return s.vdots(at, TOP, 28, 3); for (let x = 4; x < 128; x++) { const u = (x - 4) / 123, h = R(13 * Math.exp(-u / len) * (.8 + noise(x) * .2) + 2 * (1 - u)); x < at ? s.rect(x, 23 - h, 1, 2 * h + 1) : (s.grey(x, 23 - h, 23 + h, true), s.px(x, 23 - h), s.px(x, 23 + h)); } s.vdots(at, TOP, 28, 2); };

/* The Grid: your own patch, so nobody knows what a knob does. Modules on cables, each filling up with its knob */
const spot = (i) => [2 + i % 4 * 32 + (i > 3 ? 8 : 0), i < 4 ? 10 : 27], CABLES = [[0, 1], [1, 6], [2, 3], [4, 5], [5, 2], [6, 7], [0, 4], [3, 7]];
const grid = (s, v) => {
    const has = (i) => v["k" + i] !== undefined; if (!s.ghost) for (const [a, b] of CABLES) if (has(a) && has(b)) { const [x0, y0] = spot(a), [x1, y1] = spot(b); let p = null; for (let i = 0; i <= 16; i++) { const t = i / 16, q = [x0 + 17 + (x1 - x0 - 17) * t, y0 + 5 + (y1 - y0) * t + Math.sin(t * Math.PI) * 5]; if (p) s.line(...p, ...q); p = q; } }
    for (let i = 0; i < 8; i++) if (has(i)) { const [x, y] = spot(i), w = R(v["k" + i] * 14); if (s.ghost) { s.vdots(x + 2 + w, y + 2, 7, 2); continue; } s.rect(x - 1, y - 1, 20, 13, 0); s.box(x, y, 18, 11); s.rect(x + 2, y + 2, w, 7); s.rect(x - 1, y + 4, 1, 3); s.rect(x + 18, y + 4, 1, 3); }
};

/* two speakers, and where left and right come out */
const places = (s, a, b, ga = 1, gb = 1) => { const x = (p) => 14 + p * 100; if (s.ghost) { s.vdots(x(a), 14, 20); s.vdots(x(b), 14, 20); return; } for (const [X, d] of [[2, 1], [125, -1]]) { s.rect(X - 1, 20, 3, 8); s.line(X + 2 * d, 19, X + 5 * d, 14); s.line(X + 2 * d, 28, X + 5 * d, 33); s.line(X + 5 * d, 14, X + 5 * d, 33); } s.dots(10, 24, 108, 3); [[a, "L", ga], [b, "R", gb]].forEach(([p, t, g], i) => { const h = R(g * 5), Y = i ? 30 : 17; if (Math.abs(a - b) > .12) { s.disc(x(p), 24, 1 + h); s.text(x(p) - 4, 22, t, { w: 9, c: h > 2 ? 0 : 1 }); } else { s.disc(x(p), Y, h); s.text(x(p) - 4, Y - 2, t, { w: 9, c: h > 2 ? 0 : 1 }); } }); };
const tool = (s, v) => { const w = v.width * .5, c = v.pan, swap = v.swap > .5; places(s, clamp(c + (swap ? w : -w), 0, 1), clamp(c + (swap ? -w : w), 0, 1), .4 + v.gain * .6, .4 + v.gain * .6); };
const tone = (s, v) => { const a = 13 * v.gain; s.curve(0, 127, (u) => MID - Math.sin(u * TAU * (1 + v.freq * 15)) * a * (v.mix ?? 1)); if (!s.ghost) s.dots(0, 23, 128); };
const offset = (s, v) => { s.curve(0, 127, (u) => MID - both(v.dc) * 8 - Math.sin(u * TAU * 3) * 5, MID); if (!s.ghost) { s.dots(0, 23, 128, 2); s.dotted(0, 127, (u) => MID - Math.sin(u * TAU * 3) * 5); } };
const scope = (s, v) => { const w = (g, d) => (u) => MID - (Math.sin(u * TAU * 2 + d) + Math.sin(u * TAU * 4 + d) * .4) * (3 + g * 11) * .7, y = MID - both(v.trig) * 12; s.curve(0, 127, w(v.a, 0)); if (s.ghost) return; s.dotted(0, 127, w(v.b, 1)); s.dots(0, y, 128, 3); s.rect(0, y - 1, 3, 3); };
/* two outputs sending pulses */
const UNITS = [1 / 96, 1 / 64, 1 / 48, 1 / 32, 1 / 24, 1 / 16, 1 / 12, 1 / 8, 1 / 6, 1 / 4, 1 / 3, 1 / 2, 1, 2, 4, 8];
const clocks = (s, v) => [1, 2].forEach((n) => { const y = n === 1 ? 21 : 36, off = pick(v["m" + n], 6) === 5, len = clamp(UNITS[pick(v["u" + n], 16)] * (1 + pick(v["c" + n], 9)) * 128, 4, 127), w = pick(v["p" + n], 5) === 4 ? len / 2 : 1 + pick(v["p" + n], 5); if (s.ghost) return; s.text(2, y - 6, n); for (let x = 9; x < 127; x += len) { const e = Math.min(127, x + w), z = Math.min(127, x + len); if (off) { s.dots(x, y, z - x); continue; } s.rect(x, y - 9, 1, 10); s.rect(x, y - 9, e - x + 1, 1); s.rect(e, y - 9, 1, 10); s.rect(e, y, z - e + 1, 1); } });
const voltage = (s, v) => { const y = MID - both(v.value) * 12, k = .01 + v.smooth * .3; s.curve(0, 112, (u) => u < .2 ? MID : MID + (y - MID) * (1 - Math.exp(-(u - .2) / k))); if (s.ghost) return; s.dots(0, 23, 113); s.ring(120, y, 4); s.disc(120, y, 1); };
/* a cable from outside and how much comes in */
const plug = (a, b) => (s, v) => { const l = [a, b].filter((r) => r && v[r] !== undefined); l.forEach((r, i) => level(s, v[r], 120 - (l.length - 1 - i) * 13, 7)); if (s.ghost) return; s.box(2, 15, 26, 18); s.ring(15, 24, 5); s.disc(15, 24, 1); let p = null; for (let i = 0; i <= 40; i++) { const u = i / 40, q = [20 + u * 48, 24 + Math.sin(u * Math.PI * 2) * 9]; if (p) { s.line(...p, ...q); s.line(p[0], p[1] + 1, q[0], q[1] + 1); } p = q; } s.rect(68, 20, 10, 9); s.rect(78, 23, 8, 3); s.rect(87, 23, 3, 3); };
const muted = (s, v) => { if (s.ghost) return; [["IN", v.a], ["SOURCE", v.b]].forEach(([t, q], i) => { const y = 11 + i * 14; s.text(2, y + 3, t); s.dots(36, y + 5, 58, q > .5 ? 4 : 1); if (q > .5) { s.line(58, y, 68, y + 10); s.line(68, y, 58, y + 10); } s.box(98, y, 28, 11); s.text(98, y + 3, q > .5 ? "MUTE" : "ON", { w: 29 }); }); };
const number = (label) => (s, v) => { if (s.ghost) return; const n = "" + (1 + pick(v.n, 128)); s.text(2, 11, label); s.text(2, 20, n, { z: 3 }); for (let i = 0; i < 128; i++) { const x = 64 + i % 16 * 4, y = 10 + (i >> 4) * 3.5; if (i === n - 1) s.rect(x - 1, y - 1, 4, 4); else s.px(x, y); } };

const G = (l) => Object.fromEntries(l.flatMap(([g, p], i) => p ? [["g" + i, g], ["p" + i, p]] : [["g" + i, g]])), O = (l) => Object.fromEntries(l.map((n, i) => ["o" + i, n])), NUM = [..."1234"];
export default [
    { on: "Drum Machine", at: { out: "Output" }, draw: pads, knows: true }, { on: "Instrument Layer", at: { gain: "Gain" }, draw: layers, knows: true }, { on: "FX Layer", at: { gain: "Wet Gain", mix: "Mix" }, draw: layers, knows: true }, { on: "Chain", at: { gain: "Wet Gain", mix: "Mix" }, draw: chain }, { on: "XY FX|XY Instrument", at: { x: "X", y: "Y" }, draw: xy },
    { on: "Multiband FX-2", at: { f: "Freq" }, draw: bands(["f"], ["L", "H"]) }, { on: "Multiband FX-3", at: { g0: "Lo Gain", g1: "Mid Gain", g2: "Hi Gain", a: "Lo Freq", b: "Hi Freq" }, draw: bands(["a", "b"], ["L", "M", "H"]) },
    { on: "Freq Split", at: { n: "Splits", spin: "Spin", bend: "Bend" }, draw: deal }, { on: "Freq Split", at: G(NUM.map((n) => [n + " Gain", n + " Pan"])), draw: mix(NUM) }, { on: "Freq Split", at: O(NUM.map((n) => n + " On")), draw: heard(NUM) },
    { on: "Harmonic Split", at: { lo: "Lo Freq", hi: "Hi Freq", tilt: "Tilt", floor: "Thresh.", pattern: "Pattern" }, draw: harmonics }, { on: "Harmonic Split", at: G([["A Gain", "A Pan"], ["B Gain", "B Pan"], ["Non Gain", "Non Pan"]]), draw: mix(["A", "B", "NOISE"]) }, { on: "Harmonic Split", at: O(["A On", "B On", "Non On"]), draw: heard(["A", "B", "N"]) },
    { on: "Loud Split", at: { hi: "Hi Thresh", lo: "Lo Thresh" }, draw: loud }, { on: "Loud Split", at: { hi: "Rel Hi Thr.", lo: "Rel Lo Thr." }, draw: loud }, { on: "Loud Split", at: G([["Loud Gain", "Loud Pan"], ["Mid Gain", "Mid Pan"], ["Quiet Gain", "Quiet Pan"]]), draw: mix(["LOUD", "MID", "QUIET"]) }, { on: "Loud Split", at: O(["Loud On", "Mid On", "Quiet On"]), draw: heard(["L", "M", "Q"]) },
    { on: "Mid-Side Split", at: { m: "M Gain", s: "S Gain" }, draw: midSide }, { on: "Transient Split", at: { bias: "Bias", decay: "Decay" }, draw: hitAndTone }, { on: "Transient Split", at: G([["Trans Gain", "Trans Pan"], ["TonesGain", "Tones Pan"]]), draw: mix(["HIT", "TONE"]) }, { on: "Transient Split", at: O(["Trans On", "Tones On"]), draw: heard(["HIT", "TONE"]) },
    { on: "Poly Grid|FX Grid|Note Grid", any: true, at: {}, draw: grid },
    { on: "Dual Pan", at: { a: "Pan L", b: "Pan R" }, draw: (s, v) => places(s, v.a, v.b) }, { on: "Tool", at: { gain: "Gain", pan: "Pan", width: "St. Width", swap: "Swap L/R" }, draw: tool }, { on: "Test Tone", at: { freq: "Freq", gain: "Gain", mix: "Mix" }, draw: tone }, { on: "DC Offset", at: { dc: "DC" }, draw: offset }, { on: "Oscilloscope", at: { a: "A Gain", b: "B Gain", trig: "Trig Lvl" }, draw: scope },
    { on: "HW Clock Out", at: Object.fromEntries([1, 2].flatMap((n) => [["m" + n, `U${n} Mode`], ["c" + n, `U${n} Count`], ["u" + n, `U${n} Unit`], ["p" + n, `U${n} Pulse`]])), draw: clocks }, { on: "HW CV Out", at: { value: "Value", smooth: "Smooth" }, draw: voltage },
    { on: "HW FX", at: { in: "Input", mix: "Mix" }, draw: plug("in", "mix") }, { on: "HW Instrument", at: { in: "Gain" }, draw: plug("in") }, { on: "Audio Receiver", at: { in: "Src Gain", mix: "Mix" }, draw: plug("in", "mix") }, { on: "Note Receiver", at: { a: "Mute In", b: "Mute Src" }, draw: muted },
    { on: "MIDI Program Change", at: { n: "Program" }, draw: number("PROGRAM") }, { on: "MIDI Song Select", at: { n: "Song" }, draw: number("SONG") },
];
