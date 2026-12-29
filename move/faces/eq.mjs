/* Equalisers: every band adds to one curve */
import { TOP, BOT, MID, clamp } from "../canvas.mjs";
const R = Math.round, pick = (v, n) => Math.round(v * (n - 1)), both = (v) => (v - .5) * 2;
/* bands: { t, f, g, q }. t: bell, lo and hi shelf, notch, H and L with poles for the cuts; f 0 to 1, g -1 to 1, q 0 to 1 */
function level(u, bands) {
    let y = 0;
    for (const { t, f, g = 0, q = .4 } of bands) {
        const d = u - f;
        if (t === "bell") y += g * Math.exp(-((d * (4 + q * 18)) ** 2)); else if (t === "lo") y += g / (1 + Math.exp(d * 22)); else if (t === "hi") y += g / (1 + Math.exp(-d * 22));
        else if (t === "notch") y -= 1.6 * Math.exp(-((d * (12 + q * 30)) ** 2)); else y -= Math.max(0, t[0] === "H" ? -d : d) * t[1] * 5 - (q - .33) * .5 * Math.exp(-((d * 14) ** 2));
    }
    return y;
}
export function eqCurve(s, x0, x1, bands, loud = 1) { s.curve(x0, x1, (u) => MID - clamp(level(u, bands) * loud * 13, -13.4, 13.4), MID); if (!s.ghost) s.dots(x0, 23, x1 - x0); }
function handle(s, x, y, t, full = true) { x = R(x); y = R(clamp(y, 13, 34)); s.rect(x - 4, y - 4, 8, 9, 0); full ? s.round(x - 3, y - 3, 7, 7) : s.box(x - 3, y - 3, 7, 7); s.text(x - 3, y - 2, t, { w: 8, small: 1, c: full ? 0 : 1 }); }

const row = (n, name) => Object.fromEntries(Array.from({ length: n }, (_, i) => ["b" + (i + 1), `${i + 1} ${name}`]));
const LOW = ["H2", "H4", "bell", "lo"], HIGH = ["L2", "L4", "bell", "hi"];
/* one kind of knob for all bands: each band stands above its own knob, except on the frequency page, where it moves */
const bands = (n, what) => (s, v) => {
    const loud = v.amount ?? 1, shift = both(v.shift ?? .5) * .2, ids = Array.from({ length: n }, (_, i) => i), val = (i) => v["b" + (i + 1)], home = (i) => (i + .5) / 8;
    if (what === "Freq") {
        ids.forEach((i) => { const x = clamp(val(i) + shift, .03, .97) * 127; if (s.ghost) return s.vdots(x, 12, 8); s.line(8 + i * 16, BOT, x, 19, 2); });
        if (!s.ghost) { s.dots(0, 15, 128); ids.forEach((i) => handle(s, clamp(val(i) + shift, .03, .97) * 127, 15, i + 1)); } return;
    }
    const list = ids.map((i) => what === "Gain" ? { t: "bell", f: home(i), g: both(val(i)) * 1.2, q: .45 } : what === "Q" ? { t: "bell", f: home(i), g: .8, q: .3 + val(i) * 2.4 }
        : what === "Mode" ? { t: i === 0 ? LOW[pick(val(i), 4)] : i === n - 1 ? HIGH[pick(val(i), 4)] : val(i) > .5 ? "notch" : "bell", f: home(i), g: .6, q: .8 } : { t: "bell", f: home(i), g: val(i) > .5 ? .7 : 0, q: .8 });
    eqCurve(s, 0, n * 16 - 1, list, loud); if (s.ghost) return;
    ids.forEach((i) => handle(s, 8 + i * 16, what === "Gain" ? MID - level(home(i), list) * loud * 13 : 34, i + 1, what !== "On" || val(i) > .5));
    if (n < 8) { s.vdots(n * 16 + 1); const h = R(both(v.out ?? .5) * 12); s.dots(114, 23, 10, 2); s.rect(114, h > 0 ? 23 - h : 23, 10, Math.max(1, Math.abs(h))); }
};
const eq2 = (s, v) => eqCurve(s, 0, 127, [{ t: LOW[pick(v.lt, 4)], f: v.lf, g: both(v.lg), q: v.lq }, { t: HIGH[pick(v.ht, 4)], f: v.hf, g: both(v.hg), q: v.hq }]);
function dj(s, v) {
    const a = .1 + (v.lf ?? .4) * .35, b = .55 + (v.hf ?? .5) * .35, x = [0, R(a * 127), R(b * 127), 127];
    s.curve(0, 127, (u) => MID - 13 * (both(v.lg) / (1 + Math.exp((u - a) * 30)) + both(v.hg) / (1 + Math.exp((b - u) * 30)) + both(v.mg) * (1 / (1 + Math.exp((a - u) * 30)) - 1 / (1 + Math.exp((b - u) * 30)))), MID); if (s.ghost) return;
    s.dots(0, 23, 128); s.vdots(x[1]); s.vdots(x[2]);
    ["L", "M", "H"].forEach((t, i) => { const on = v[["l", "m", "h"][i] + "on"]; if (on !== undefined) handle(s, (x[i] + x[i + 1]) / 2, 33, t, on > .5); });
}
const tilt = (s, v) => { s.curve(0, 127, (u) => MID - both(v.gain) * 12 * Math.tanh((u - .1 - v.freq * .8) * (4 + v.slope * 20)), MID); if (!s.ghost) { s.dots(0, 23, 128); s.vdots((.1 + v.freq * .8) * 127); } };
const sculpt = (s, v) => eqCurve(s, 0, 127, [{ t: "lo", f: .1 + v.lf * .2, g: v.lb }, { t: "lo", f: .18 + v.lf * .2, g: -v.lc * .8 }, { t: "bell", f: .6 + v.pf * .25, g: v.pb, q: .8 - v.bw * .7 }, { t: "hi", f: .72 + v.hf * .2, g: -v.hc }]);
const focus = (s, v) => eqCurve(s, 0, 127, [{ t: "bell", f: .3 + v.lf * .18, g: v.lb, q: .2 }, { t: "bell", f: .3 + v.cf * .45, g: -v.cut, q: .3 }, { t: "bell", f: .58 + v.hf * .18, g: v.hb, q: .2 }]);
const deEss = (s, v) => { eqCurve(s, 0, 127, [{ t: "hi", f: .4 + v.freq * .5, g: -v.amount }]); if (!s.ghost) s.vdots((.4 + v.freq * .5) * 127); };
const tone = (lo, mid, f, hi) => [{ t: "lo", f: .25, g: both(lo) }, { t: "bell", f: .25 + f * .5, g: both(mid), q: .2 }, { t: "hi", f: .75, g: both(hi) }];
const ampTone = (s, v) => { eqCurve(s, 0, 60, tone(v.lo, v.mid, v.f, v.hi), .8); eqCurve(s, 68, 127, tone(v.lo2, v.mid2, v.f2, v.hi2), .8); if (!s.ghost) s.vdots(64); };
/* how long lows and highs ring, against the middle */
const damp = (s, v) => { eqCurve(s, 0, 127, [{ t: "lo", f: .05 + v.lf * .4, g: both(v.lt) }, { t: "hi", f: .55 + v.hf * .4, g: both(v.ht) }]); if (!s.ghost) { s.vdots((.05 + v.lf * .4) * 127); s.vdots((.55 + v.hf * .4) * 127); } };

const five = ["1", "2", "3", "4", "5", "AMT", "SHF", "OUT"], EQ2 = { lt: "Lo Type", lg: "Lo Gain", lf: "Lo Freq", lq: "Lo Q", ht: "Hi Type", hg: "Hi Gain", hf: "Hi Freq", hq: "Hi Q" };
export default [
    ...["Gain", "Freq", "Q"].map((n) => ({ on: "EQ+", at: row(8, n), wide: five.map((_, i) => "" + (i + 1)), draw: bands(8, n) })),
    ...["Gain", "Freq", "Q", "Mode", "On"].map((n) => ({ on: "EQ-5", at: row(5, n), may: { amount: "Amount", shift: "Shift", out: "Output" }, wide: five, draw: bands(5, n) })),
    { on: "EQ-2", at: EQ2, draw: eq2 },
    { on: "EQ-DJ", at: { lg: "Lo Gain", mg: "Mid Gain", hg: "Hi Gain" }, may: { lf: "Lo Freq", hf: "Hi Freq", lon: "Lo On", mon: "Mid On", hon: "Hi On" }, draw: dj },
    { on: "Tilt", at: { freq: "Freq", gain: "Gain", slope: "Slope" }, draw: tilt },
    { on: "Sculpt", at: { lf: "Lo Freq", lb: "Lo Boost", lc: "Lo Cut", hf: "Hi Freq", pf: "Peak Freq", pb: "PeakBoost", bw: "Peak BW", hc: "Hi Cut" }, draw: sculpt },
    { on: "Focus", at: { lb: "Lo Boost", cut: "Cut Gain", hb: "Hi Boost", lf: "Lo Freq", cf: "Cut Freq", hf: "Hi Freq" }, draw: focus },
    { on: "De-Esser", at: { freq: "Freq", amount: "Amount" }, draw: deEss },
    { on: "Amp", at: { lo: "Lo", hi: "Hi", lo2: "Lo@2", hi2: "Hi@2", mid: "Mid", f: "InMidFreq", mid2: "Mid@2", f2: "OutMidFreq" }, draw: ampTone },
    { on: "Reverb", at: { lf: "Lo Freq", lt: "Lo Time", hf: "Hi Freq", ht: "Hi Time" }, draw: damp },
];
