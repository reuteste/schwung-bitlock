/* What moves a sound: envelopes, LFOs, chance, followers. Bitwig lets you add a modulator to every device, and the Grid has the same as modules,
   so these pages are known by their knobs wherever they turn up. Each kind has a picture of its own, so you see at a glance which one you hold */
import { TOP, BOT, MID, TAU, clamp, frac, noise } from "../canvas.mjs";
import { bend, pick, tri, vibrato } from "./synths.mjs";
const R = Math.round, both = (v) => (v - .5) * 2, step = (i) => noise(i * 7 + 11) * 2 - 1;

/* ---------- envelopes: one stage after the other, its letter below. A stage is letter, width in dots, the level it ends at, how it is bent (-1 to 1) */
const FLOOR = 30, HIGH = 20;
/* down: it hangs from the top, for an amount below 0 */
function stages(s, list, x = 0, end = 127, down = false) {
    const base = down ? 11 : FLOOR, to1 = down ? -HIGH : HIGH; let y = 0; const z = Math.min(1, (end - x) / list.reduce((n, l) => n + l[1], 0));   /* long ones are squeezed so that all fit */
    for (const [t, w, to, k = 0] of list) {
        const a = R(x), b = R(Math.min(end, x + Math.max(1, w * z))), from = y, e = 2 ** (k * 2.2); s.curve(a, b, (u) => base - to1 * (from + (to - from) * (to >= from ? u ** e : 1 - (1 - u) ** e)), base);
        if (!s.ghost && t && b - a > 4) s.text(a, 33, t, { w: b - a + 1, small: 1 });
        if (!s.ghost && b < end) s.vdots(b, FLOOR + 2, 6, 2); x = b; y = to;
    }
    if (!s.ghost) s.dots(R(x), base, end + 1 - R(x), 3);
}
/* the key is down as long as the bar below */
const key = (s, x0, x1, y = BOT) => { if (!s.ghost) s.rect(x0, y - 1, x1 - x0, 2); };
const four = (s, v, x0, x1) => { const w = (x1 - x0) / 127; stages(s, [["A", (2 + v.a * 70) * w, 1, -.25], ["D", (2 + v.d * 76) * w, v.s, .5], ["S", 30 * w, v.s], ["R", (2 + v.r * 76) * w, 0, .5]], x0, x1); };
const adsr = (s, v) => four(s, v, 0, 127);
/* two on one page, a row of knobs each */
const pair = (s, v) => { four(s, v, 0, 59); four(s, { a: v.a2, d: v.d2, s: v.s2, r: v.r2 }, 68, 127); if (!s.ghost) s.vdots(64); };
const ahdsr = (s, v) => { const n = both(v.amount ?? 1), g = .2 + .8 * Math.abs(n); stages(s, [["A", 2 + (v.a ?? .4) * 56, g, -both(v.sa ?? .5)], ["H", 1 + (v.h ?? .3) * 44, g], ["D", 2 + (v.d ?? .5) * 64, g * (v.s ?? .5), both(v.sd ?? .5)], ["S", 26, g * (v.s ?? .5)], ["R", 2 + (v.r ?? .5) * 70, 0, both(v.sr ?? .5)]].filter((x) => x[0] !== "H" || v.h !== undefined || v.sa !== undefined), 0, 127, n < 0); };
/* once up and at once down again, whatever the key does: only the start counts */
const ad = (s, v) => stages(s, [["A", 2 + v.a * 90, 1, -.25], ["D", 3 + v.d * 110, 0, .6]]);
/* stays up as long as the key is held */
const ar = (s, v) => { const a = 2 + v.a * 70, r = 3 + v.r * 80, z = Math.min(1, 127 / (a + 34 + r)), x = R(a * z); stages(s, [["A", a, 1, -.25], ["", 34, 1], ["R", r, 0, .6]]); key(s, x + 3, x + R(34 * z) - 2, 35); };
/* a string: it swings wide when it is plucked and comes to rest, sooner when the key is let go */
const pluck = (s, v) => {
    const a = v.a * .2, up = .55, d = .05 + v.d * v.d * 1.2, r = .02 + v.r * .4, gate = (v.gate ?? 1) > .5, env = (u) => u < a ? u / a : Math.exp(-(u - a) / d) * (gate && u > up ? Math.exp(-(u - up) / r) : 1);
    s.curve(0, 127, (u) => MID - 1 - Math.sin(u * TAU * 11) * env(u) * 12.5); if (s.ghost) return;
    s.dotted(0, 127, (u) => MID - 1 - env(u) * 12.5); s.dotted(0, 127, (u) => MID - 1 + env(u) * 12.5); if (gate) key(s, 0, R(up * 127));
};

/* ---------- waves that go round and round. How many fit in a bar: Hertz, Kilohertz, bar, 1/2 ... 1/32, dotted, triplets, then the odd ones that hold still */
const PER_BAR = [3, 14, 1, 2, 4, 8, 16, 32, 1.33, 2.67, 5.33, 10.7, 21.3, 3, 6, 12, 24, 48], fits = (time, of, rate) => { const k = pick(time, of); return k >= PER_BAR.length ? 1 : Math.min(48, PER_BAR[k] * (1 + rate * 3)); }, size = (v) => .25 + .75 * (v.amount ?? 1);   /* at 0 % you still see what it would do */
const bars = (s, base) => { if (s.ghost) return; for (let i = 1; i < 4; i++) s.vdots(i * 32, TOP, 28, 4); s.dots(0, base, 128); };
/* Tilt leans it over, Curve makes it round or pointed; it waits, then grows */
const bent = (p, tilt, curve) => { const t = tri(bend(p, clamp(.5 + tilt * .48, .02, .98))), c = curve; return c >= 0 ? t * (1 - c) + Math.sin(t * Math.PI / 2) * c : Math.sign(t) * Math.abs(t) ** (1 - c * 2.5); };
const lfo = (s, v) => {
    const n = fits(v.time, 22, v.rate), from = v.delay * .5, to = from + v.fade * .45 + .001, tilt = both(v.tilt), curve = both(v.curve), a = size(v) * 12.5;
    s.curve(0, 127, (u) => u < from ? MID : MID - bent(frac((u - from) * n + .25), tilt, curve) * a * clamp((u - from) / (to - from), 0, 1), MID); bars(s, 23); if (!s.ghost && from > .02) s.vdots(from * 127, TOP, 28, 2);
};
/* the older LFO chooses one of seven waves; here they stand in a row, the chosen one large */
const SEVEN = [(p) => Math.sin(p * TAU), (p) => tri(frac(p + .25)), (p) => frac(p) < .5 ? 1 : -1, (p) => 2 * frac(p) - 1, (p) => 1 - 2 * frac(p), (p) => step(Math.floor(p)), (p) => { const i = Math.floor(p), q = p - i; return step(i) + (step(i + 1) - step(i)) * (1 - Math.cos(q * Math.PI)) / 2; }];
const classic = (s, v) => {
    const f = SEVEN[pick(v.wave, 7)], hz = pick(v.mode, 4) === 0, n = hz ? 1 + v.rate * 9 : clamp(2 ** (pick(v.time, 12) - 5) * [1, 1, 2 / 3, 1.5][pick(v.mode, 4)], .25, 40), one = v.bi < .5, base = one ? 29 : 20, c = 2 ** (-both(v.curve) * 1.6), a = one ? 19 : 9.5;
    const w = (p) => { const y = f(p); return one ? 2 * ((y + 1) / 2) ** c : Math.sign(y) * Math.abs(y) ** c; }; s.curve(0, 127, (u) => base - w(u * n + v.phase - .5 + 14) * a / (one ? 2 : 1), base); if (s.ghost) return;
    s.dots(0, base, 128); SEVEN.forEach((g, i) => { const x = 8 + i * 17, on = i === pick(v.wave, 7); if (on) s.rect(x - 2, 31, 14, 8); for (let k = 0, p = null; k < 10; k++) { const y = R(35 - g(i > 4 ? k / 2.6 + 14 : k / 10) * 2); const lo = p === null ? y : Math.min(p, y), hi = p === null ? y : Math.max(p, y); s.rect(x + k, lo, 1, hi - lo + 1, on ? 0 : 1); p = y; } });
};
/* sixteen steps of a bar, late ones pushed by Shuffle: every step falls (or rises) as Tilt and Curve say */
const beat = (s, v) => {
    const n = 2 ** (1 + R(v.rate * 4)), late = (v.shuffle ?? 0) * .33, tilt = both(v.tilt), curve = both(v.curve), one = (v.bi ?? 0) < .5, base = one ? 31 : 20, a = 10 * size(v);
    const edge = (i) => (i + (i & 1 ? late : 0)) / n, y = (u) => { const q = frac(u + (v.offset ?? .5) - .5); let i = Math.min(n - 1, Math.floor(q * n)); if (q < edge(i)) i--; const p = clamp((q - edge(i)) / (edge(i + 1) - edge(i)), 0, .999), w = bent(frac(p + .25), tilt, curve); return base - (one ? w + 1 : w) * a; };
    s.curve(0, 127, y, base); if (s.ghost) return; for (let i = 0; i < 4; i++) s.rect(i * 32, 35, 5, 3); for (let i = 0; i < 16; i++) if (i % 4) s.rect(i * 8, 36, 2, 1);
};
/* up once, or again and again; ticks count the 16ths */
const ramp = (s, v) => {
    const len = .25 + v.time * .7, again = (v.loop ?? 0) > .5, e = 2 ** (-both(v.curve ?? .5) * 2.2), turn = (v.invert ?? 0) > .5, g = size(v), w = (p) => { const y = p ** e; return (turn ? 1 - y : y) * g; }, end = turn ? 0 : g;
    s.curve(0, 127, (u) => 33 - 22 * (again ? w(frac(u / len)) : u < len ? w(u / len) : end), 33); if (s.ghost) return;
    s.vdots(len * 127, TOP, 24, 2); if ((v.beats ?? 0) > .5) for (let i = 0; i < 16; i++) s.rect(i * 8, i % 4 ? 36 : 35, 1, i % 4 ? 1 : 3); else s.dots(0, 36, 128);
};

/* a shape made of points, going round. Which one was drawn in Bitwig cannot be read, so this one stands for all; Lag Time rounds its corners */
const POINTS = [[0, -.4], [.14, .95], [.33, .2], [.55, .6], [.76, -.95], [1, -.4]], through = (l, u) => { let i = 1; while (i < l.length - 1 && u > l[i][0]) i++; const [a, b] = l[i - 1], [c, d] = l[i]; return b + (d - b) * clamp((u - a) / (c - a), 0, 1); };
/* the middle of a stretch around u: the longer, the rounder */
const soft = (f, u, w) => { if (w < .002) return f(u); let g = 0; for (let i = -4; i <= 4; i++) g += f(u + i / 4 * w); return g / 9; };
const lag = (v) => (v.smooth ?? 0) > .5 ? .01 + (v.lag ?? .5) ** 2 * .3 : 0;
const curves = (s, v) => {
    const n = clamp(fits(v.time, 20, both(clamp(v.rate, .5, 1)) / 3), 1, 7), a = 12.5 * size(v), f = (p) => through(POINTS, frac(p)), y = (p) => MID - soft(f, p, lag(v)) * a, off = v.phase - .5;
    s.curve(0, 127, (u) => y(u * n + off), MID); if (s.ghost) return; s.dots(0, 23, 128); if (n > 5 || lag(v)) return;
    for (let k = -1; k <= n; k++) for (const [p, h] of POINTS.slice(1)) { const x = R((p + k - off) / n * 127); if (x > 0 && x < 127) { s.rect(x - 1, MID - h * a - 1, 3, 3, 0); s.box(x - 1, MID - h * a - 1, 3, 3); } }
};
/* the same once, from a note on; the part between the brackets is the one that can repeat */
const ONCE = [[0, 0], [.08, 1], [.3, .35], [.46, .8], [.62, .3], [1, 0]], LONG = [1, .8, .3, 1, .7, .5, .38, .28, .2, .85, .6, .44, .33, .24, .6, .42, .32, .24, .18, 1, 1];
const segments = (s, v) => {
    const len = clamp(LONG[pick(v.time, 21)] * (.4 + v.rate), .12, 1), a = 22 * size(v), f = (u) => through(ONCE, clamp(u / len, 0, 1)); s.curve(0, 127, (u) => 33 - soft(f, u, lag(v) * len) * a, 33); if (s.ghost) return;
    const x = (p) => R(p * len * 127), [l, r] = [x(.3), x(.62)]; s.rect(l, 36, r - l, 1); s.rect(l, 34, 1, 3); s.rect(r, 34, 1, 3); if (!lag(v)) for (const [p, h] of ONCE) { const q = Math.max(1, x(p)); s.box(q - 1, 33 - h * a - 1, 3, 3); } s.dots(x(1), 33, 128 - x(1), 3);
    if (v.single > .5) s.text(120, 10, "1", { small: 1 });
};
/* four times on to a new level, each as long as you say */
const four4 = (s, v) => {
    const w = [v.t1, v.t2, v.t3, v.t4].map((t) => 6 + Math.sqrt(t) * 70), z = Math.min(1, 122 / w.reduce((a, b) => a + b)), l = [0, v.p1, v.p2, v.p3, v.p4], y = (p) => 31 - p * 20; let x = 2;
    for (let i = 0; i < 4; i++) { const a = R(x), b = R(x += w[i] * z); s.curve(a, b, (u) => y(l[i] + (l[i + 1] - l[i]) * u), 31); if (s.ghost) continue; s.box(b - 1, y(l[i + 1]) - 1, 3, 3); if (b - a > 5) s.text(b - 1, 34, i + 1, { small: 1 }); }
    if (!s.ghost) { s.box(1, y(0) - 1, 3, 3); s.dots(R(x), 31, 128 - R(x), 3); }
};
/* its second page: where it starts, and from which stage it goes round again. The other levels are on the first page, so here they are only an example */
const round4 = (s, v) => {
    const l = [v.p0, .9, .55, .75, .25], x = (i) => 10 + i * 24, y = (p) => 27 - p * 16, from = pick(v.loop, 5); if (s.ghost) return s.dots(x(0) - 4, y(l[0]), 9, 2);
    for (let i = 0; i < 5; i++) { if (i) s.line(x(i - 1), y(l[i - 1]), x(i), y(l[i]), i > 1 ? 2 : 1); s.box(x(i) - 1, y(l[i]) - 1, 3, 3); s.text(x(i) - 1, 30, i, { small: 1 }); } s.disc(x(0), R(y(l[0])), 2);
    if (from) { const a = x(from), b = x(4) + (from === 4 ? 8 : 0); s.rect(a, 37, b - a + 1, 1); for (let i = 1; i < 3; i++) s.rect(a + i, 37 - i, 1, 2 * i + 1); } s.vdots(113); s.text(116, 20, (v.beats ?? 0) > .5 ? "1/4" : "S", { small: 1, w: 12 });
};

/* ---------- a finger on a field: from a corner, or from the middle, where it leans to four or eight sides */
const field = (n) => (s, v) => {
    const cx = 24, r = 12, x = cx + both(v.x) * r, y = MID - both(v.y) * r; if (s.ghost) { s.ring(x, y, 2, 2); return; }
    if (!n) { s.box(cx - 14, 9, 29, 29); s.dots(cx - 12, y, 26, 2); s.vdots(x, 10, 28, 2); s.disc(R(x), R(y), 2); }
    else {
        const a0 = n === 4 ? Math.PI / 4 : 0, at = Array.from({ length: n }, (_, i) => [Math.cos(a0 + i / n * TAU), Math.sin(a0 + i / n * TAU)]), m = [both(v.x), both(v.y)];
        for (const [a, b] of at) { const g = clamp(1.25 - Math.hypot(a - m[0], b - m[1]) * (n === 4 ? .85 : 1.1), 0, 1), px = cx + a * (n === 4 ? 16 : 13), py = MID - b * (n === 4 ? 16 : 13); s.line(x, y, px, py, g > .3 ? 2 : 4); s.disc(R(px), R(py), R(g * 3)); if (g < .3) s.ring(px, py, 1.5); }
        s.disc(R(x), R(y), 1);
    }
    ["x", "y"].forEach((k, i) => { const q = 14 + i * 14, from = n ? 92 : 62, to = 62 + v[k] * 60; s.text(53, q, k, {}); s.dots(62, q + 2, 61, 4); s.rect(Math.min(from, to), q + 1, Math.abs(to - from) + 1, 3); s.rect(R(to) - 1, q - 1, 3, 7); });
};

/* ---------- chance */
/* noise is looked at now and then, and that value held: dots are the noise, the stems where it is looked at */
const hold = (s, v) => {
    const n = clamp(R(fits(v.time, 19, v.rate)), 2, 32), smooth = v.smooth, fb = both(v.fb) * .8, at = []; for (let i = 0; i <= n; i++) at.push(i > 1 ? step(i) * (1 - Math.abs(fb)) + at[i - 2] * fb : step(i));
    const one = (v.bi ?? 1) < .5, base = one ? BOT : MID, y = (i) => base - (one ? (at[i] + 1) * 12 : at[i] * 12.5), f = (u) => { const p = Math.min(n - .001, u * n), i = Math.floor(p), q = p - i; return i && smooth > .02 && q < smooth ? y(i - 1) + (y(i) - y(i - 1)) * (1 - Math.cos(q / smooth * Math.PI)) / 2 : y(i); };
    s.curve(0, 127, f, base); if (s.ghost) return; for (let i = 0; i < n; i++) { const x = i * 127 / n; s.vdots(x, TOP, 28, 4); s.rect(x, y(i) - 1, 3, 3); } for (let x = 0; x < 128; x += 3) s.px(x, TOP + noise(x + 400) * 27);
};
/* a new number every time: balls thrown at a height nobody knows, Smooth draws the way between them */
const random = (s, v) => {
    const n = clamp(R(fits(v.time, 19, v.rate)), 3, 20), g = size(v), one = (v.bi ?? 0) < .5, base = one ? BOT - 1 : MID, fb = both(v.fb) * .8, at = []; for (let i = 0; i < n; i++) at.push(i ? step(i + 40) * (1 - Math.abs(fb)) + at[i - 1] * fb : step(40));
    const x = (i) => 4 + i * 120 / (n - 1), y = (i) => base - (one ? (at[i] + 1) / 2 * 22 : at[i] * 11) * g;
    if (v.smooth > .02) s.curve(4, 124, (u) => { const p = Math.min(n - 1.001, u * (n - 1)), i = Math.floor(p), q = p - i, k = clamp((q - 1 + v.smooth) / v.smooth, 0, 1); return y(i) + (y(i + 1) - y(i)) * (1 - Math.cos(k * Math.PI)) / 2; });
    if (s.ghost) { for (let i = 0; i < n; i++) s.px(x(i), y(i)); return; } for (let i = 0; i < n; i++) { const r = n < 13 ? 2 : 1; s.vdots(x(i), Math.min(y(i), base), Math.abs(y(i) - base), 2); s.disc(R(x(i)), R(y(i)), r); } s.dots(0, base, 128);
};

/* ---------- sound that is listened to: grey is the sound, the line what is made of it */
const HITS = [[.03, 1], [.3, .55], [.52, .85], [.8, .4]], loud = (u) => { let g = 0; for (const [t, h] of HITS) if (u >= t) g = Math.max(g, h * Math.exp(-(u - t) * 16)); return g; };
const follower = (s, v) => {
    const up = .0008 + v.rise ** 2 * .3, down = .004 + v.fall ** 2 * .9, y = new Float32Array(128); for (let x = 1, e = 0; x < 128; x++) { const g = loud(x / 127); e += (g * ((v.rms ?? 0) > .5 ? .7 : 1) - e) * (1 - Math.exp(-1 / 127 / ((g > e ? up : down) + ((v.rms ?? 0) > .5 ? .03 : 0)))); y[x] = e; }
    s.curve(0, 127, (u) => BOT - y[R(u * 127)] * 26); if (s.ghost) return; for (let x = 0; x < 128; x += 2) { const h = R(loud(x / 127) * 24 * (.5 + .5 * noise(x + 90))); s.rect(x, BOT - h, 1, h + 1); }
};

/* ---------- a mixer: as many faders as knobs, the dash on top is left and right */
const mixer = (s, v) => {
    const n = Object.keys(v).filter((k) => k[0] === "l").length, w = 128 / n; for (let i = 0; i < n; i++) {
        const x = R(i * w + w / 2), l = v["l" + i], h = R(l * 20), p = v["p" + i]; if (s.ghost) { s.dots(x - 6, 32 - h, 13, 2); continue; }
        s.rect(x, 12, 1, 21); for (let k = 0; k < 5; k++) s.px(x - 8, 12 + k * 5); s.rect(x - 5, 30 - h, 11, 5, 0); s.round(x - 5, 30 - h, 11, 5); s.rect(x - 3, 32 - h, 7, 1, 0);
        if (p !== undefined) { s.dots(x - 9, 36, 19, 3); s.rect(R(x + both(p) * 8) - 1, 35, 3, 3); } else s.text(x - 1, 34, i + 1, { small: 1 });
    }
};
const many = (k, n, name, from = 0) => Object.fromEntries(Array.from({ length: n - from }, (_, i) => [k + (i + from), `${name} ${i + from + 1}`]));

const HOSTS = "Polymer|Poly Grid|FX Grid|Note Grid", turn = { rate: "Rate", time: "Timebase" };
const VECTORS = [4, 8].map((n) => ({ at: { x: "X", y: "Y" }, title: "Vector-" + n, draw: field(n) }));
/* for any device: modulators bring their page along */
export const ANYWHERE = [
    { at: { rate: "Rate", offset: "Offset", tilt: "Tilt", curve: "Curve", shuffle: "Shuffle", bi: "Bipolar" }, may: { amount: "Amount" }, draw: beat }, { at: { time: "Time", beats: "Use 16ths", curve: "Curve", invert: "Invert", loop: "Looping" }, may: { amount: "Amount" }, draw: ramp },
    { at: { ...turn, phase: "Phase", mode: "Mode", smooth: "Smooth?", lag: "Lag Time" }, may: { amount: "Amount" }, draw: curves }, { at: { ...turn, single: "SingleTrig", smooth: "Smooth?", lag: "Lag Time" }, may: { amount: "Amount" }, draw: segments },
    { at: { p1: "P1 Value", p2: "P2 Value", p3: "P3 Value", p4: "P4 Value", t1: "Time?1", t2: "Time?2", t3: "Time?3", t4: "Time?4" }, draw: four4 }, { at: { p0: "P0 Value", beats: "Use 1/4s", loop: "Loop" }, title: "4-Stage", draw: round4 },
    ...VECTORS, { at: { x: "X", y: "Y" }, title: "XY", draw: field(0) }, { at: { rate: "Rate", shape: "Waveshape", delay: "Delay", fade: "Fade-in", amount: "Amount" }, draw: vibrato },
    { at: { ...turn, tilt: "Tilt", curve: "Curve", delay: "Delay", fade: "Fade-in" }, may: { amount: "Amount" }, draw: lfo },
    { at: { mode: "Mode", ...turn, phase: "Phase", wave: "Waveform", bi: "Bipolar", curve: "Curve" }, draw: classic },
    { at: { ...turn, smooth: "Smooth", fb: "FB", mode: "Mode" }, may: { bi: "Bipolar", amount: "Amount" }, draw: random },
    { at: { ...turn, smooth: "Smooth", fb: "FB" }, may: { bi: "Bipolar" }, draw: hold },
    { at: { a: "Attack", h: "Hold", d: "Decay", s: "Sustain", r: "Release" }, may: { amount: "Amount", sa: "A Curve", sd: "D Curve", sr: "R Curve" }, draw: ahdsr }, { at: { sa: "Shape A", sd: "Shape D", sr: "Shape R" }, may: { amount: "Amount" }, draw: ahdsr },
    { at: { a: "Attack", d: "Decay", s: "Sustain", r: "Release", amount: "Amount" }, title: "ADSR", draw: ahdsr },
].map((f) => ({ on: "*", ...f }));
export default [
    { ...ANYWHERE.find((f) => f.at.h), on: HOSTS },   /* it has the four of the ADSR too, so it comes first */
    { on: "Polymer", at: { a: "Attack", d: "Decay", s: "Sustain", r: "Release", a2: "Attack@2", d2: "Decay@2", s2: "Sustain@2", r2: "Release@2" }, draw: pair },
    { on: HOSTS, at: { a: "Attack", d: "Decay", s: "Sustain", r: "Release" }, shy: true, draw: adsr }, { on: HOSTS, at: { a: "Attack", d: "Decay", r: "Release", gate: "Note Gate" }, draw: pluck },
    { on: HOSTS, at: { a: "Attack", d: "Decay", trig: "Note Trig" }, draw: ad }, { on: HOSTS, at: { a: "Attack", r: "Release", gate: "Note Gate" }, draw: ar },
    { on: HOSTS, at: { ...many("l", 4, "Level"), ...many("p", 4, "Pan") }, draw: mixer }, { on: HOSTS, at: many("l", 3, "Level"), may: many("l", 6, "Level", 3), draw: mixer },
    { on: HOSTS, at: { rise: "Rise", fall: "Fall" }, may: { rms: "Mode" }, draw: follower }, ...VECTORS.map((f) => ({ ...f, on: HOSTS })), { on: HOSTS, at: { x: "X", y: "Y" }, draw: field(0) },
];
