/* Delays and rooms: the hit on the left, then what comes back. Up is left, down is right */
import { TOP, BOT, clamp, noise } from "../canvas.mjs";
const R = Math.round, pick = (v, n) => Math.round(v * (n - 1)), both = (v) => (v - .5) * 2, MIDDLE = 24;
function ruler(s) { s.dots(0, MIDDLE, 128, 3); for (let i = 1; i < 4; i++) s.vdots(i * 32, TOP, 28, 4); s.rect(0, 11, 3, 26); }
function tap(s, x, l, r, w = 3) { x = R(x); l = R(l * 13); r = R(r * 13); if (s.ghost) { if (l) s.dots(x - 1, MIDDLE - l, w + 2, 2); if (r) s.dots(x - 1, MIDDLE + r, w + 2, 2); return; } if (l) s.rect(x, MIDDLE - l, w, l + 1); if (r) s.rect(x, MIDDLE, w, r + 1); }
/* what is cut away below and above, as a bar along the floor */
function band(s, lo, hi) { if (s.ghost || lo === undefined) return; s.dots(0, BOT, 128, 3); const a = R(lo * 127), b = R(hi * 127); s.rect(Math.min(a, b), BOT, Math.max(2, Math.abs(b - a)), 1); }
/* dl and dr: distance in pixels. fl and fr: what comes back on the same side, lr and rl: on the other */
function echoes(s, { dl, dr = dl, fl, fr = fl, lr = 0, rl = 0, mix = .5, shift = 0, w = 3, duck = 0, left = 1, right = 1 }) {
    if (!s.ghost) ruler(s); let l = left, r = right; const loud = .5 + mix * .5; dl = Math.max(3, dl); dr = Math.max(3, dr);
    for (let n = 1; n < 40 && (n * dl < 126 || n * dr < 126) && l + r > .06; n++) {
        const a = n * dl, b = n * dr, quiet = (x) => 1 - duck * Math.exp(-x / 40);
        if (a + shift < 126) tap(s, a + shift, Math.min(1, l) * loud * quiet(a), 0, w); if (b - shift < 126) tap(s, b - shift, 0, Math.min(1, r) * loud * quiet(b), w);
        [l, r] = [Math.min(1, l * fl + r * rl), Math.min(1, r * fr + l * lr)];
    }
}
const UNIT = [0, 8, 16, 32];
const plusTime = (s, v) => { const u = pick(v.unit, 4), d = u ? (1 + pick(v.beats, 8)) * UNIT[u] * (.5 + v.fine) : 4 + v.time * 60, sh = both(v.detune) * 5; echoes(s, { dl: d + sh, dr: d + (v.st > .5 ? -sh : sh), fl: clamp(v.fb * 1.2, 0, .98), mix: v.mix }); };
const plusTone = (s, v) => { echoes(s, { dl: 22, fl: v.ever > .5 ? 1 : clamp(v.fb * 1.2, 0, .98), mix: v.mix, w: R(2 + v.blur * 9), duck: v.duck }); band(s, v.lo, v.hi); };
const plusSides = (s, v) => { const p = pick(v.pattern, 4), other = 1 - v.width; echoes(s, { dl: 22, fl: p < 2 ? .7 : 0, lr: p < 2 ? 0 : .8, rl: p < 2 ? 0 : .8, left: p === 3 ? other : 1, right: p === 2 ? other : 1 }); if (!s.ghost) for (const y of [-1, 1]) s.dots(4, MIDDLE + y * R(2 + v.clip * 11), 124, 2); };
/* sixteenths or free time, then a nudge */
const time = (use, beats, free, nudge) => (use === undefined || use > .5 ? (1 + pick(beats, 16)) * 8 : 4 + free * 60) * (1 + both(nudge ?? .5) * .2);
const one = (s, v) => { echoes(s, { dl: time(v.use, v.beats, v.free, v.nudge), fl: clamp(v.fb, 0, .98), mix: v.mix }); band(s, v.lo, v.hi); };
const two = (s, v) => { echoes(s, { dl: v.bl === undefined ? 20 : time(v.ul, v.bl, v.tl, v.nl), dr: v.br === undefined ? 26 : time(v.ur, v.br, v.tr, v.nr), fl: clamp(v.fl ?? .6, 0, .98), fr: clamp(v.fr ?? .6, 0, .98), rl: (v.rl ?? 0) * .6, lr: (v.lr ?? 0) * .6, mix: v.mix }); band(s, v.lo, v.hi); };
/* two short echoes on each side, blurred into each other */
const blur = (s, v) => { if (!s.ghost) { s.dots(0, MIDDLE, 128, 3); s.rect(0, 11, 3, 26); } for (const [d, f, up] of [[v.t1l ?? .3, v.f1l ?? .5, 1], [v.t2l ?? .45, v.f2l ?? .5, 1], [v.t1r ?? .4, v.f1r ?? .5, 0], [v.t2r ?? .55, v.f2r ?? .5, 0]]) { const D = 4 + d * 36; let h = .95; for (let x = D; x < 126 && h > .06; x += D) { tap(s, x, up ? h : 0, up ? 0 : h, 1); h *= .2 + f * .75; } } };

/* Delay-4: one lane per tap */
const lanes = (s, f) => { for (let i = 1; i < 5; i++) { const y = 10 + (i - 1) * 7; if (!s.ghost) { s.text(1, y, i); s.dots(7, y + 2, 121); } f(i, y); } };
const taps = (s, v) => { if (!s.ghost) for (let i = 1; i < 4; i++) s.vdots(6 + i * 30, TOP, 28, 2); lanes(s, (i, y) => { const x = 6 + (1 + pick(v["b" + i], 16) + both(v["o" + i])) * 7.5; if (s.ghost) s.vdots(x, y, 6, 2); else s.rect(clamp(x - 2, 6, 124), y, 4, 6); }); };
const cuts = (s, v) => lanes(s, (i, y) => { const a = 6 + v["l" + i] * 121, b = 6 + v["h" + i] * 121; if (s.ghost) { s.vdots(a, y, 6, 2); s.vdots(b, y, 6, 2); } else s.rect(Math.min(a, b), y + 1, Math.max(2, Math.abs(b - a)), 3); });
const places = (s, v) => { if (!s.ghost) s.vdots(67, TOP, 28, 2); lanes(s, (i, y) => { const w = R(2 + v["l" + i] * 18), x = R(clamp(6 + v["p" + i] * 121 - w / 2, 6, 127 - w)); if (s.ghost) s.vdots(x, y, 6, 2); else s.round(x, y, w, 6); }); };
const each = (o) => { const at = {}; for (const k in o) for (let i = 1; i < 5; i++) at[k + i] = o[k](i); return at; };

/* the gap before the room answers, the first echoes, then the tail; buildup lets it swell */
function room(s, v) {
    const x0 = 5 + (v.pre ?? .1) * 28, xe = x0 + 8 + (v.size ?? .5) * 22, L = 8 + v.time * 75, late = v.late ?? .6, soft = (v.build ?? 0) * .8, loud = .7 + (v.mix ?? .5) * .3, top = (x) => 25 * loud * (.35 + late * .65) * Math.exp(-(x - xe) / L) * (1 - soft * Math.exp(-(x - xe) / 8));
    if (s.ghost) return s.curve(R(xe), 127, (u) => BOT - top(xe + u * (127 - xe)));
    s.rect(0, 11, 3, 27); s.dots(0, BOT, 128, 2); for (let i = 0; i < 6; i++) { const h = R((23 - i * 2) * loud * (.25 + (1 - late) * .75)); s.rect(x0 + (xe - x0) * (i / 6) ** 1.3, BOT - h, 1, h + 1); }
    const thick = .3 + (v.diff ?? .6) * .4; for (let x = R(xe); x < 128; x++) { const h = R(top(x)); let y = 0; while (y <= h) { const l = 1 + Math.floor(noise(x * 71 + y * 13) * 4 * thick); s.rect(x, BOT - Math.min(h, y + l - 1), 1, Math.min(l, h - y + 1)); y += l + 1 + Math.floor(noise(x * 31 + y * 7) * 3 * (1 - thick)); } }
}
const L16 = { bl: "Beats L", br: "Beats R" };
export default [
    { on: "Delay+", at: { unit: "Unit", time: "Time", beats: "Beats", fine: "Unit %", detune: "Detune", st: "StDetune", fb: "FB", mix: "Mix" }, draw: plusTime },
    { on: "Delay+", at: { blur: "Blur", ever: "Forever", duck: "Ducking", lo: "Lo Cut", hi: "Hi Cut", fb: "FB", mix: "Mix" }, draw: plusTone }, { on: "Delay+", at: { clip: "ClipLvl", pattern: "Pattern", width: "St. Width" }, draw: plusSides },
    { on: "Delay-1", at: { use: "Use 16ths", free: "Delay", beats: "Beats", nudge: "Offset", fb: "Feedback", mix: "Mix" }, may: { lo: "Low", hi: "High" }, draw: one },
    { on: "Delay-2", at: { ...L16, ul: "Use 16s L", ur: "Use 16s R", tl: "Delay L", tr: "Delay R", nl: "Offset L", nr: "Offset R" }, draw: two },
    { on: "Delay-2", at: { rl: "Cross R?L", lr: "Cross L?R", fl: "FB L", fr: "FB R" }, may: { lo: "Low", hi: "High" }, draw: two }, { on: "Delay-2", at: { ...L16, fl: "FB L", fr: "FB R", mix: "Mix" }, may: { lo: "Low", hi: "High" }, draw: two },
    { on: "Delay-4", at: each({ b: (i) => "Beats " + i, o: (i) => "Offset@" + i }), draw: taps }, { on: "Delay-4", at: each({ l: (i) => "Low " + i, h: (i) => "High " + i }), draw: cuts }, { on: "Delay-4", at: each({ l: (i) => "Output " + i, p: (i) => "Pan " + i }), draw: places },
    { on: "Blur", at: { t1l: "Time 1L", t2l: "Time 2L", t1r: "Time 1R", t2r: "Time 2R" }, may: { f1l: "FB 1L", f2l: "FB 2L", f1r: "FB 1R", f2r: "FB 2R" }, draw: blur }, { on: "Blur", at: { f1l: "FB 1L", f2l: "FB 2L", f1r: "FB 1R", f2r: "FB 2R" }, draw: blur },
    { on: "Reverb", at: { time: "R. Time", late: "Early/Late", diff: "Diffusion", build: "Buildup" }, may: { size: "Size", pre: "Pre-delay", mix: "Mix" }, draw: room },
    { on: "Convolution", at: { pre: "Pre-delay", mix: "Mix", tune: "Tune" }, draw: (s, v) => room(s, { ...v, time: .55 }) },
];
