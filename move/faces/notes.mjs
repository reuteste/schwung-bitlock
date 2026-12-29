/* Note devices: notes in dots, what becomes of them solid */
import { TOP, BOT, MID, TAU, clamp, frac, noise } from "../canvas.mjs";
const R = Math.round, pick = (v, n) => Math.round(v * (n - 1)), both = (v) => (v - .5) * 2, eight = (n, from = 1) => Object.fromEntries(Array.from({ length: 8 }, (_, i) => ["k" + i, n.replace("#", from + i)]));
const each = (v, f) => { for (let i = 0; i < 8; i++) if (v["k" + i] !== undefined) f(v["k" + i], i, i * 16 + 2); }, count = (from) => Array.from({ length: 8 }, (_, i) => "" + (from + i));
const note = (s, x, y, w, h = 4) => { if (s.ghost) return s.dots(x, y, w, 2); s.rect(x, y, Math.max(1, w), h); };
/* beats on a grid of quarters */
const grid = (s, n = 4) => { if (!s.ghost) for (let i = 1; i < n; i++) s.vdots(i * 128 / n, TOP, 28, 4); };

/* eight values under eight fingers: bars from the floor, bars from the middle, blocks at their pitch, lengths, switches */
export const bars = (s, v) => each(v, (q, _, x) => { const h = R(q * 26); if (s.ghost) return s.dots(x, BOT - h, 12, 2); s.dots(x, BOT, 12, 2); s.rect(x, BOT - h, 12, h + 1); });
export const swings = (s, v) => { if (!s.ghost) s.dots(0, 23, 128); each(v, (q, _, x) => { const h = R(both(q) * 13); if (s.ghost) return s.dots(x, 23 - h, 12, 2); s.rect(x, h > 0 ? 23 - h : 23, 12, Math.abs(h) + 1); }); };
const blocks = (s, v) => { if (!s.ghost) s.dots(0, 23, 128); each(v, (q, _, x) => note(s, x, 22 - R(both(q) * 12), 12)); };
const lengths = (s, v) => each(v, (q, _, x) => { const w = R(q * 14); if (s.ghost) return s.vdots(x - 1 + w, 17, 12, 2); s.dots(x - 1, 30, 14, 2); s.rect(x - 1, 18, w, 10); });
export const switches = (s, v) => each(v, (q, i, x) => { if (s.ghost) return; q > .5 ? s.round(x, 14, 12, 19) : s.box(x, 14, 12, 19); if (q > .5) s.rect(x + 3, 17, 6, 3, 0); else s.dots(x + 3, 29, 6, 2); });
/* from the channel or note above each knob to where it is sent */
const wires = (n, first) => (s, v) => { if (!s.ghost) for (let i = 0; i < n; i++) s.rect(4 + i * 120 / (n - 1), 10, 2, 2); each(v, (q, i) => { const to = 5 + q * 120, from = i * 16 + 8; s.line(from, 34, to, 13, s.ghost ? 3 : 1); if (s.ghost) return; s.rect(from - 1, 34, 3, 4); s.rect(to - 2, 10, 4, 3); }); };

/* what a held chord turns into over one bar */
function arp(s, v) {
    const n = 2 ** pick(v.rate, 7), N = 3 * (1 + pick(v.oct, 4)), m = pick(v.shape, 17), w = 128 / n, steps = 1 + pick(v.steps, 16), z = Math.max(1, 2 * N - 2), len = Math.max(1, w * Math.min(1, v.gate * 1.05)), h = 2 + R(v.velo * 2);
    const at = (c) => { const k = c % N, p = c % z, ud = p < N ? p : z - p, low = 1 + (c >> 1) % (N - 1), mid = Math.floor((N - 1) / 2) + (c % 2 ? 1 + (c % N >> 1) : -(c % N >> 1)); return [0, k, N - 1 - k, ud, ud, N - 1 - ud, N - 1 - ud, Math.floor(noise(c + 3) * N), Math.floor(noise((c >> 1) + 9) * N), c % 3 === 2 ? c % N : k, c % 3 === 2 ? c % N : N - 1 - k, clamp(mid, 0, N - 1), clamp(N - 1 - mid, 0, N - 1), c % 2 ? low : 0, c % 2 ? N - low : 0, c % 2 ? N - 1 - low : N - 1, c % 2 ? low - 1 : N - 1][m]; };
    if (!s.ghost) for (let y = 0; y < 3; y++) s.dots(0, BOT - y * 9, 128);
    for (let i = 0; i < n; i++) for (const j of m ? [at(v.again > .5 ? i % steps : i)] : [0, 1, 2]) note(s, i * w, BOT - 3 - j * 24 / Math.max(1, N - 1), R(len) - (len >= w - 1 && w > 3 ? 1 : 0), h);
}
/* the pitch slides home; with a pause the slide waits */
const slide = (s, v) => { const t = .1 + (v.use > .5 ? v.beats : v.time) * .8, k = 2 ** (both(v.curve) * 2.5), d = both(v.pitch) * 60; s.curve(0, 127, (u) => 23.5 - clamp(d * (u < t ? 1 - (u / t) ** k : 0), -13, 13)); if (s.ghost) return; s.dots(0, 23, 128); s.vdots(t * 127); };
/* dotted where the note was played, solid where it sounds */
const later = (s, v) => { const on = v.on === undefined || v.on > .5, d = on ? 6 + (v.use > .5 ? v.beats * 80 + both(v.nudge ?? .5) * 8 : v.time * 80) : 0; if (!s.ghost) { grid(s); for (const y of [19, 27]) { s.dots(2, y, 32, 2); s.dots(2, y - 3, 32, 2); } s.rect(2, 10, 1, 27); if (d > 5) { s.line(4, 12, 2 + d, 12); s.px(1 + d, 11); s.px(1 + d, 13); } } for (const y of [16, 24]) note(s, 2 + d, y, 32, 5); };
/* a ball: every bounce is a note, and lower than the last */
function dribble(s, v) {
    let t = 0, d = 18 + (v.use > .5 ? v.beats : v.time) * 50, h = 1; const k = 1 - v.damp * .6, least = 2 + v.least * 12; if (!s.ghost) s.dots(0, BOT, 128, 2);
    for (let i = 0; i < 24 && t < 127 && d > least; i++) { const a = t, w = d, H = 25 * h; for (let x = 0; x < w && a + x < 127; x += s.ghost ? 3 : 1) { const q = x / w * 2 - 1; s.px(a + x, BOT - 2 - H * (1 - q * q)); } if (!s.ghost) s.rect(a, BOT - 2, 3, 3); t += d; d *= k; h *= k; }
}
/* one note and its echoes: distance is time, thickness is velocity, height is pitch */
function echoes(s, v) {
    const n = v.inf > .5 ? 24 : v.count === undefined ? 7 : pick(v.count, 33); let x = 1, d = v.beats === undefined ? 15 : 6 + (v.use > .5 ? v.beats * 60 + both(v.nudge ?? .5) * 5 : v.time * 60), y = v.pitch === undefined ? 22 : 24, h = 9, w = Math.min(9, d - 1); grid(s);
    for (let i = 0; i <= n && x < 127; i++) { if (i === 1) h *= .35 + (v.first ?? .8) * .5; const H = clamp(R(h), 1, 10), Y = clamp(y, 10, 36); if (i || !(v.skip > .5)) note(s, x, Y - H / 2, w, H); else if (!s.ghost) s.dots(x, Y, w, 2); x += d * (1 + (v.rand ?? 0) * (noise(i + 4) - .5)); d = Math.max(3, d * (1 + both(v.fbtime ?? .5) * .3)); h += v.fbvelo === undefined ? -.6 : both(v.fbvelo) * 9; w = clamp(w * (1 + both(v.gate ?? .5) * .4), 1, d); y -= both(v.pitch ?? .5) * 10; }
}
/* sixteen steps: dots are the grid, notes stand where they are really played */
const human = (s, v) => { for (let i = 0; i < 16; i++) { const on = noise(i + 40) < v.chance, h = 18 - (on ? noise(i + 7) * v.velo * 16 : 0), x = i * 8 + 2 + (on ? (noise(i + 21) - .5) * v.time * 14 : 0); if (s.ghost) { s.dots(x, BOT - h, 3, 2); continue; } s.vdots(i * 8 + 2, TOP, 28, 3); s.rect(x, BOT - h, 3, h + 1); } };
const snap = (s, v) => { const g = [1, 2, 4, 8, 16, 32, 1.33, 2.67, 5.33, 10.7, 21.3, 3, 6, 12, 24, 48][pick(v.timing, 16)], w = 128 / g; if (!s.ghost) for (let i = 0; i * w < 128; i++) s.vdots(i * w, TOP, 28, w < 5 ? 6 : 2); for (let i = 0; i < 8; i++) { const x = 4 + i * 16 + (noise(i + 11) - .5) * 14, to = R(x / w) * w, off = Math.abs(to - x) / w, X = off < v.forgive * .5 ? x : x + (to - x) * v.amount, y = 12 + i % 3 * 9; if (!s.ghost) s.dots(x, y + 5, 7, 2); note(s, clamp(X, 0, 124), y, 7); } };
const spread = (s, v) => { for (let i = 0; i < 16; i++) { const p = v.pon > .5 ? (v.two > .5 ? noise(i + 60) - .5 : noise(i + 60) * .5) * v.pitch * 50 : 0, h = 4 - (v.von > .5 ? noise(i + 80) * v.velo * 6 : 0); note(s, i * 8 + 1, clamp(22 - p, 10, 34), 6, Math.max(1, R(h))); } if (!s.ghost) s.dots(0, 27, 128); };

const MAJOR = [0, 2, 4, 5, 7, 9, 11], mode = (i) => MAJOR.map((x) => (x - MAJOR[i] + 12) % 12), HARM = [0, 2, 3, 5, 7, 8, 11], MEL = [0, 2, 3, 5, 7, 9, 11];
const NINE = [0, 5, 1, 2, 3, 4, 6].map(mode).concat([HARM, MEL]), MANY = [...NINE.slice(0, 7), [0, 2, 4, 5, 7, 8, 11], HARM, [0, 2, 4, 6, 7, 9, 10], MEL, [0, 2, 3, 4, 7, 9], [0, 3, 5, 6, 7, 10], [0, 1, 4, 5, 7, 8, 11], [0, 2, 3, 6, 7, 8, 11], [0, 2, 4, 6, 8, 10], [0, 2, 3, 5, 6, 8, 10], [0, 2, 3, 5, 6, 8, 9, 11], [0, 1, 3, 4, 6, 7, 9, 10], [0, 2, 4, 7, 9], [0, 3, 5, 7, 10], [0, 4, 7], [0, 3, 7]];
/* two octaves; a mark on every key of the scale, a tall one on its first */
const keyboard = (scales) => (s, v) => {
    if (s.ghost) return; const root = pick(v.key, 12), set = scales[pick(v.scale, scales.length)], has = (n) => set.includes((n - root + 24) % 12), black = (n) => [1, 3, 6, 8, 10].includes(n % 12), W = 9; let k = 0;
    for (let n = 0; n < 24; n++) if (!black(n)) { s.box(1 + k * W, 10, W + 1, 28); if (has(n)) s.rect(4 + k * W, n % 12 === root ? 27 : 33, 4, n % 12 === root ? 9 : 3); k++; }
    k = 0; for (let n = 0; n < 24; n++) if (!black(n)) k++; else { s.rect(k * W - 2, 10, 7, 16); if (has(n)) s.rect(k * W, n % 12 === root ? 15 : 21, 3, n % 12 === root ? 9 : 3, 0); }
};
/* three chords, pressed only for a moment and ringing on; with "by Chord" until the next one */
const latch = (s, v) => { [[14, 21, 28], [11, 19, 26], [16, 23, 32]].forEach((c, i) => c.slice(0, v.mono > .5 ? 1 : 3).forEach((y) => { const x = 2 + i * 42; if (s.ghost) return; s.rect(x, y, 9, 4); const m = pick(v.mode, 3), l = m === 0 ? 31 : m === 1 ? (i === 1 ? 70 : 24) : 31 * (.3 + v.velo * .7); for (let q = 0; q < l && x + 10 + q < 127; q += 2) { s.px(x + 10 + q, y); s.px(x + 10 + q, y + 3); } })); grid(s, 3); };
/* a field, low to high keys across and soft to loud upwards; grey is what gets through */
const field = (s, v) => { const x0 = 1 + v.lk * 125, x1 = 1 + v.hk * 125, y0 = BOT - v.lv * 27, y1 = BOT - v.hv * 27, keep = v.mode > .5 === false; if (s.ghost) { s.dots(x0, y1, x1 - x0, 3); s.dots(x0, y0, x1 - x0, 3); return; } if (keep) s.greyBox(x0, y1, x1 - x0, y0 - y1, true); else { s.greyBox(1, TOP, 126, 28, true); s.rect(x0, y1, x1 - x0, y0 - y1, 0); } s.line(x0, y1, x1, y1); s.line(x0, y0, x1, y0); s.line(x0, y1, x0, y0); s.line(x1, y1, x1, y0); };
const lengthOf = (s, v) => { const l = 6 + (v.use > .5 ? v.beats : v.time) * 90, at = v.mode > .5 ? 52 : 4, h = v.set > .5 ? 4 + v.velo * 16 : 12; if (!s.ghost) { grid(s); s.dots(4, 12, 48, 2); s.vdots(4, 12, 25, 2); s.vdots(52, 12, 25, 2); } note(s, at, 34 - h, Math.min(l, 124 - at), h); };
/* how often a note comes again in half a bar */
const again = (s, v) => { const per = [3, 14, .5, 1, 2, 4, 8, 16, .67, 1.33, 2.67, 5.33, 10.7, 1.5, 3, 6, 12, 24, 1][pick(v.base, 19)] * (.5 + v.rate * 3), n = clamp(R(per * 2), 1, 42), w = 128 / n; for (let i = 0; i < n; i++) { const on = v.off < .5 && noise(i + 31) <= v.chance + .001, h = Math.max(2, 25 * (.25 + .75 * v.decay ** (i / n * 3))), l = Math.max(1, w * v.gate - 1); if (s.ghost) s.dots(i * w, BOT - h, l, 2); else if (on || !i) s.rect(i * w, BOT - h, l, h + 1); else s.dots(i * w, BOT, l, 2); } };
/* hits spread as evenly as they go, turned round, some of them louder */
const euclid = (s, v) => {
    const n = 2 + pick(v.steps, 31), k = Math.max(1, R(n * v.density)), r = R(v.rot * n), loud = Math.max(0, R(k * v.accents)), w = 128 / n, low = 6 + v.low * 14; let c = 0;
    for (let i = 0; i < n; i++) { const j = (i + r) % n, hit = Math.floor(j * k / n) !== Math.floor((j - 1) * k / n), a = hit && c++ < loud, h = a ? 26 : low; if (s.ghost) { if (hit) s.dots(i * w, BOT - h, w - 1, 2); continue; } if (hit) s.rect(i * w, BOT - h, Math.max(1, w - 2), h + 1); else s.rect(i * w + w / 2 - 1, BOT - 1, 2, 2); }
};
const moved = (s, v) => { const d = (.5 - v.oct) * 72 + both(v.semis) * 48 + both(v.fine), y = (i) => 22 - R(13 * Math.tanh(d / 24)) + [0, -3, 2, 4][i]; for (let i = 0; i < 4; i++) { if (!s.ghost) s.dots(4 + i * 32, 24 + [0, -3, 2, 4][i], 22, 2); note(s, 4 + i * 32, clamp(y(i), 9, 34), 22); } };
/* a room with walls; a ball for every held note, and a note whenever one touches a wall */
const room = (s, v) => {
    const n = 3 + pick(v.sides, 6), r = 13.5, p = Array.from({ length: n }, (_, i) => { const t = i / n * TAU - TAU / 4 + both(v.rot) * Math.PI; return [64 + Math.cos(t) * r * 2.2, 23.5 + Math.sin(t) * r]; }); p.forEach((a, i) => s.line(...a, ...p[(i + 1) % n], s.ghost ? 3 : 1)); if (s.ghost) return;
    for (let i = 0; i < 3; i++) { const a = v.angle * TAU + i * 2.1, x = 64 + Math.cos(a) * r, y = 23.5 + Math.sin(a) * r * .45; s.disc(x, y, 1 + R(v.radius * 2)); for (let k = 4; k < 5 + v.speed * 18 * (1 - v.damp * .7); k += 2) s.px(x - Math.cos(a + 1) * k * 1.6, y - Math.sin(a + 1) * k * .6); }
};
/* one row of the pattern: as long as it is, as loud as it is, and its number */
const stepRow = (n) => ({ on: "Stepwise", at: { note: "Note " + n, velo: "Velo " + n, rate: "Rate " + n, len: "Length " + n, mute: "Mute " + n }, draw: (s, v) => {
    const l = 1 + pick(v.len, 16), h = 3 + R(v.velo * 22); if (s.ghost) return s.dots(20, BOT - h, l * 6.7, 2); s.text(1, 15, n, { z: 3 }); for (let i = 0; i < 16; i++) { const x = R(20 + i * 6.7); if (i >= l) s.rect(x + 1, BOT - 1, 2, 2); else v.mute > .5 ? s.box(x, BOT - h, 5, h + 1) : s.rect(x, BOT - h, 5, h + 1); } } });
/* four strokes over six strings: down, or up */
const strum = (s, v) => { const n = 1 + pick(v.steps, 4), slow = 1 + (1 - v.rate) * 3; for (let i = 0; i < n; i++) { const up = v["u" + (i + 1)] > .5, x = 4 + i * 128 / n; for (let k = 0; k < 6; k++) { const X = x + (up ? 5 - k : k) * slow; note(s, X, 11 + k * 5, 128 / n - 26 / Math.sqrt(n) - 2, 2); } if (!s.ghost && i) s.vdots(i * 128 / n, TOP, 28, 4); } };
const grace = (s, v) => { for (let k = 0; k < 6; k++) note(s, 4 + k * (1 + v.grace * 14), 11 + k * 5, 40, 2); if (!s.ghost) s.vdots(4); };
/* soft to loud in, soft to loud out */
const velocity = (s, v) => { const m = clamp(v.at, .02, .98), y = (u) => u < m ? v.min + (v.mid - v.min) * u / m : v.mid + (v.max - v.mid) * (u - m) / (1 - m), f = (o) => (u) => BOT - clamp(y(u) + o, 0, 1) * 27; s.curve(24, 104, f(0), BOT); if (s.ghost) return; s.line(24, BOT, 104, 10, 4); if (v.rand > .02) { s.dotted(24, 104, f(v.rand / 2)); s.dotted(24, 104, f(-v.rand / 2)); } const x = 24 + m * 80, Y = BOT - v.mid * 27; s.rect(x - 2, clamp(Y - 2, 9, 34), 5, 5); };
/* an octave as a ruler: dots every half tone, long marks where the notes really are */
const ruler = (s, at) => { if (!s.ghost) { s.rect(0, BOT, 128, 1); for (let i = 0; i <= 12; i++) s.vdots(1 + i * 10.5, 27, 10, 2); } for (const x of at) { if (x > 1.01) continue; s.ghost ? s.vdots(1 + x * 126, 12, 15, 3) : s.rect(1 + x * 126, 12, 2, 26); } };
const tuned = (s, v) => ruler(s, Object.keys(v).filter((k) => k[0] === "k").map((k) => v[k] * 2)), equal = (s, v) => { const n = 1 + pick(v.steps, 125); ruler(s, Array.from({ length: Math.min(n, 60) + 1 }, (_, i) => i / n * v.whole * 2)); };

const wide = (on, name, from, draw, labels = count(from)) => ({ on, at: eight(name, from), wide: labels, draw }), MAP = (on, names, n) => ({ on, at: Object.fromEntries(names.map((x, i) => ["k" + i, x])), draw: wires(n) }), CLASS = (from, n) => Array.from({ length: n }, (_, i) => "Output Pitch Class " + String(from + i).padStart(2, "0")), DEGREES = "1 1# 2 2# 3 4 4# 5 5# 6 6# 7".split(" ");
export default [
    { on: "Arpeggiator", at: { shape: "Shape", oct: "Octaves", rate: "Note Rate", steps: "Steps", again: "Retrig", gate: "Gates %", velo: "Velo %" }, draw: arp }, ...[1, 9].flatMap((f) => [wide("Arpeggiator", "Pitch #", f, blocks), wide("Arpeggiator", "Velo #", f, bars), wide("Arpeggiator", "Gate #", f, lengths)]),
    { on: "Bend", at: { pitch: "Pitch", curve: "Curve", use: "Use 16ths", beats: "Beats", time: "Time" }, draw: slide }, { on: "Bend", at: { on: "Pre-delay", use: "Del 16ths", beats: "Del Beats", time: "Del Time" }, draw: later }, { on: "Note Delay", at: { use: "Use 16ths", beats: "Beats", nudge: "Offset", time: "Time" }, draw: later },
    wide("Channel Filter", "Ch #", 1, switches), wide("Channel Filter", "Ch #", 9, switches), { ...wide("Channel Map", "Ch # to", 1, wires(16)) }, { ...wide("Channel Map", "Ch # to", 9, wires(16)) },
    { on: "Dribble", at: { damp: "Damping", least: "Shortest", use: "Use 16ths", beats: "Beats", time: "Time" }, draw: dribble }, { on: "Echo", at: { use: "Use 16ths", beats: "Beats", nudge: "Offset", time: "Time", first: "Echo Velo", count: "Echo #", inf: "?", skip: "Skip First" }, draw: echoes },
    { on: "Echo", at: { fbtime: "FB Time", rand: "FB Rand", gate: "FB Gate" }, draw: (s, v) => echoes(s, { ...v, fbtime: .5 + v.fbtime / 2, gate: .5 + v.gate / 2 }) }, { on: "Echo", at: { fbvelo: "FB Velo", pitch: "FB Pitch" }, draw: echoes }, { on: "Humanize", at: { chance: "Chance", time: "Time", velo: "Velocity" }, draw: human },
    { on: "Key Filter+", at: { key: "Key", scale: "Scale" }, draw: keyboard(MANY) }, { on: "Key Filter", at: { key: "Key", scale: "Scale" }, draw: keyboard(NINE) }, { on: "Latch", at: { mode: "Mode", velo: "Velo %", mono: "Mono" }, draw: latch },
    { on: "Micro-pitch", at: { k0: "Note 1", k1: "Note 2", k2: "Note 3", k3: "Note 4", amount: "Amount" }, draw: tuned }, { on: "Micro-pitch", at: { k0: "Note 5", k1: "Note 6", k2: "Note 7", k3: "Note 8", k4: "Note 9", k5: "Note 10", k6: "Note 11", k7: "Interval" }, draw: tuned }, { on: "Micro-pitch", at: { steps: "Steps", whole: "Interval" }, draw: equal },
    wide("Multi-note", "Pitch #", 1, blocks), wide("Multi-note", "Enable #", 1, switches), wide("Multi-note", "Velo #", 1, swings), wide("Multi-note", "Spread #", 1, bars), wide("Multi-note", "Chance #", 1, bars),
    { on: "Note Filter", at: { lk: "Lo Key", hk: "Hi Key", lv: "Lo Vel", hv: "Hi Vel", mode: "Mode" }, draw: field }, { on: "Note Length", at: { use: "Use 16ths", beats: "Beats", time: "Time", mode: "Mode", set: "Set Velo", velo: "Velo" }, draw: lengthOf },
    { on: "Note Repeats", at: { base: "Timebase", rate: "Rate", gate: "Gate", chance: "Chance", off: "Disable", decay: "Decay" }, draw: again }, { on: "Note Repeats", at: { steps: "Steps", density: "Density", rot: "Rotate", accents: "Accents", low: "Lo Vel." }, draw: euclid }, { on: "Transpose Map", at: { by: "Transp.", oct: "Octave", root: "Root" }, draw: (s, v) => moved(s, { oct: .5, semis: .5 + (v.by - .5) / 4, fine: .5 }) }, { on: "Note Transpose", at: { oct: "Octave", semis: "Semis", fine: "Fine" }, draw: moved },
    { on: "Quantize", at: { timing: "Timing", amount: "Amount", forgive: "Forgive" }, draw: snap }, { on: "Randomize", at: { pon: "Pitch?", pitch: "Pitch %", two: "? Pitch?", von: "Velo?", velo: "Velo %" }, draw: spread },
    { on: "Ricochet", at: { sides: "Sides", rot: "Rotate", damp: "Damping", radius: "Radius", speed: "Speed", angle: "Angle" }, draw: room }, { on: "Stepwise", at: { k0: "Velo 5", k1: "Velo 6", k2: "Velo 7", k3: "Velo 8", k4: "Velo 1", k5: "Velo 2", k6: "Velo 3", k7: "Velo 4" }, wide: [..."56781234"], draw: bars }, ...[1, 2, 3, 4, 5, 6, 7, 8].map(stepRow),
    { on: "Strum", at: { base: "Timebase", rate: "Rate", steps: "Steps", u1: "Step1 Up", u2: "Step2 Up", u3: "Step3 Up", u4: "Step4 Up" }, draw: strum }, { on: "Strum", at: { grace: "Grace" }, draw: grace }, { on: "Velocity Curve", at: { min: "Min Out", mid: "Mid Out", at: "Mid In", max: "Max Out", rand: "Random" }, draw: velocity },
    { ...MAP("Transpose Map", CLASS(0, 8), 12), wide: DEGREES.slice(0, 8) }, { ...MAP("Transpose Map", CLASS(8, 4), 12), wide: DEGREES.slice(8) }, wide("MIDI CC", "K# Value", 1, bars), wide("Step MOD", "Step #", 1, swings), wide("Step MOD", "Step #", 9, swings),
];
