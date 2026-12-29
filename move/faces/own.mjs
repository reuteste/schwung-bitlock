/* Bitlock's own pages: what a held step does, the settings on Shift + step, the generator, and the track's volume, pan and sends.
   draw(canvas, _, i): i holds the real values, named in main.mjs, not 0 to 1 as for devices */
import { TOP, BOT, TAU, clamp, noise } from "../canvas.mjs";
const R = Math.round, base = (s) => s.dots(0, BOT, 128, 2);
/* "1/16", "16th", "1/8T": the number of them in a bar */
export const inBar = (text, or) => { const n = +(/1\/(\d+)/.exec(text) ?? /(\d+)(?:th|nd|rd)/.exec(text) ?? [])[1]; return n >= 1 && n <= 64 ? /T/.test(text) ? n * 1.5 : n : or; };

/* where the repeats of a note start, 0 to 1. As in Bitwig: below 0 they crowd at the start, above it at the end */
const starts = (n, curve) => Array.from({ length: n + 1 }, (_, i) => (i / n) ** (2 ** (-curve / 60)));
/* their velocities, 0 to 1. The end is a share of the way to the top, or to nothing */
const fades = (n, vel, end, curve) => Array.from({ length: n }, (_, i) => vel + (end > 0 ? 1 - vel : vel) * end / 100 * (i / n) ** (2 ** (-curve / 50)));

/* left: which note sounds, right: when. One note has a large name and a bar as high as it is hard; of several, each has its name and a bar of its own, high ones on top.
   names: as they sound, lowest first. from: as written, when transposed. more: notes beyond these. none: an empty step. names is null for drums and for several steps: only the transpose.
   Chance thins the bars out; chance and condition are written out when they matter */
const trig = (s, _, i) => {
    const signed = (i.tr > 0 ? "+" : "") + i.tr, many = i.names?.length > 1, often = i.chance < 100 ? i.chance + "%" : "", when = i.cond === "ALWAYS" ? "" : i.cond;
    const x0 = many ? 22 : 50, x1 = many ? 101 : 128, top = !many && (often || when) ? 17 : TOP, w = Math.min(30, (x1 - x0 - 8) / (i.len + .3)), b = x0 + 4 + w * .5, L = Math.max(3, i.len * w), a = b + i.micro / 100 * w;
    s.vdots(x0); for (let k = 0; b + k * w < x1; k++) if (w > 5 || k % 4 === 0) s.vdots(b + k * w, top, BOT - top, k ? 4 : 2);
    const at = starts(i.rep, i.curve), vel = fades(i.rep, i.vel / 127, i.end, i.fall);
    /* a row of the note's repeats, standing on y and at most h high */
    const row = (y, h, least) => { for (let k = 0; k < i.rep; k++) { const x = a + at[k] * L, n = Math.max(1, R((at[k + 1] - at[k]) * L) - (i.rep > 1 ? 1 : 0)), q = R(least + vel[k] * (h - least)); s.rect(x, y - q + 1, Math.min(n, x1 - x), q); } };
    if (many) {
        const n = i.names.length, step = Math.min(11, Math.floor(30 / n)), y0 = TOP - 1 + (30 - step * n >> 1);
        i.names.forEach((t, k) => { const y = y0 + (n - 1 - k) * step; s.text(0, y + (step - 6 >> 1), t); row(y + step - 2, step - 2, 1); });
        s.right(9, often); s.right(15, when); if (i.tr) s.right(21, signed); if (i.more) { s.right(27, "+" + i.more); s.right(33, "MORE"); }
    } else {
        const t = i.none ? "" : i.names ? i.names[0] ?? "" : signed, big = t.length * 15 - 3 > 48 ? 2 : 3; if (t) s.text(0, 9, t, { z: big });
        if (i.none) s.text(0, 21, "NO NOTE", { w: 48 }); else if (!i.names) s.text(0, 28, "TRANSPOSE"); else if (t && i.tr) { s.text(0, 27, signed); s.text(0, 33, "FROM " + i.from); }
        s.dots(x0 + 3, BOT, x1 - x0 - 3, 2); if (!i.none) row(BOT, BOT - top - 1, 4);
        s.right(9, [when, often].filter(Boolean).join("  "));
    }
    if (i.chance < 100) for (let x = R(a); x < Math.min(x1, a + L); x++) for (let y = top; y < BOT; y++) if (noise(x * 31 + y * 57) > .2 + i.chance / 125) s.px(x, y, 0);
};
/* left: the passes it plays on. Right: how its repeats fade */
const repeat = (s, _, i) => {
    for (let k = 0; k < 8; k++) { const x = (k & 3) * 13, y = 10 + (k >> 2) * 14, on = i.pass >> k & 1; if (k >= i.cycle) { s.dots(x + 5, y + 6, 3, 2); continue; } on ? s.round(x, y, 12, 13) : s.box(x, y, 12, 13); s.text(x + 1, y + 4, k + 1, { w: 12, c: on ? 0 : 1 }); }
    s.vdots(56); s.dots(61, BOT, 67, 2); const n = Math.max(1, i.rep), shown = n > 1 ? n : 6, w = 67 / shown, v = i.vel / 127, vel = fades(shown, v, i.end, i.fall);
    /* without retrig there is nothing to fade yet: dots show what it would be */
    for (let k = 0; k < shown; k++) { const h = R(2 + vel[k] * 24), x = 61 + k * w, q = Math.max(3, w - 2); if (n > 1 || !k) s.rect(x, BOT - h, q, h + 1); else s.dots(x, BOT - h, q, 2); }
};
/* one note: height gain, tail release, dots above and below the spread of its velocity, grain timbre, belly pressure, below it the pan */
const expression = (s, _, i) => {
    const g = i.gain / 100, h = R(3 + g * 14), F = 31, t = 3 + R(36 * (1 - i.release / 127)), full = 82, grain = (i.timbre + 100) / 200;
    s.dots(0, F, 128, 3); s.line(12, F - h, 12, F);
    for (let x = 12; x <= full + t && x < 128; x++) {
        const a = x > full ? 1 - (x - full) / t : 1, b = x > 20 && x < full ? Math.sin((x - 20) / (full - 20) * Math.PI) * i.pressure / 100 * 4 : 0, y = R(h * a + b); s.px(x, F - y);
        for (let q = 1; q < y; q++) if (noise(x * 7 + (F - q) * 131) < grain * .92) s.px(x, F - q);
    }
    if (i.spread) { const d = 1 + R(i.spread / 100 * 6); s.dots(2, F - h - d, 9, 2); s.dots(2, Math.min(F, F - h + d), 9, 2); s.vdots(6, F - h - d, d * 2, 2); }
    s.text(0, 34, "L"); s.text(123, 34, "R"); s.dots(8, 36, 112, 4); s.rect(63, 34, 1, 4); s.round(61 + i.pan / 100 * 52, 34, 5, 5);
};

const tempo = (s, _, i) => {
    s.text(0, 10, i.bpm.toFixed(1), { z: 3, w: 128 }); base(s);
    for (let k = 0; k < 4; k++) { const h = i.click ? R((k ? 3 : 6) * (.35 + i.volume)) : 0; s.rect(9 + k * 31, BOT - h, 18, h + 1); if (!i.click) s.vdots(9 + k * 31, BOT - 5, 5, 2); }
};
/* one bar: every second step leaves its dotted line, tall ones carry the accent */
const swing = (s, _, i) => {
    const n = Math.min(32, inBar(i.rate, 16)), w = 128 / n, every = Math.max(1, R(n / inBar(i.accentRate, 4))), wide = Math.max(2, w * .4); base(s);
    for (let k = 0; k < n; k++) { const x = k * w, d = k % 2 && i.on ? i.amount * w * .6 : 0, h = R(10 + (k % every ? 0 : i.accent * 16)); if (d >= .5) s.vdots(x, TOP, 28, 3); s.rect(x + d, BOT - h, wide, h + 1); }
};
const NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"], BLACK = [1, 3, 6, 8, 10];
/* two octaves; what is in the scale is marked, the key itself with a block. Keys that the pads leave out are dotted */
const keys = (s, _, i) => {
    const has = (n) => i.notes.includes((n - i.root + 24) % 12); let k = 0;
    for (let n = 0; n < 24; n++) { if (BLACK.includes(n % 12)) continue; const x = k++ * 6; s.box(x, 10, 7, 28); if (!has(n)) { if (i.only) for (let y = 27; y < 37; y += 2) s.dots(x + 1 + (y >> 1 & 1), y, 5, 2); } else n % 12 === i.root ? s.rect(x + 1, 27, 5, 10) : s.disc(x + 3, 32, 1); }
    k = 0; for (let n = 0; n < 24; n++) { if (!BLACK.includes(n % 12)) { k++; continue; } const x = k * 6 - 2; s.rect(x, 10, 5, 15); if (has(n)) s.rect(x + 1, n % 12 === i.root ? 17 : 20, 3, n % 12 === i.root ? 6 : 2, 0); }
    const words = i.scale.split(/[ -]/), n = words.length; s.text(88, n > 2 ? 9 : 11, NOTES[i.root], { z: n > 2 ? 2 : 3, w: 40 }); words.forEach((t, j) => s.text(86, (n > 2 ? 21 : n > 1 ? 28 : 31) + j * 6, t, { w: 42, small: t.length > 8 }));
};
/* dotted: where notes are now; solid: where a click puts them */
const quantize = (s, _, i) => {
    const n = [4, 8, 16, 32, 12, 24][i.grid], w = 128 / n, beat = n / 4; for (let k = 0; k < n; k++) s.vdots(k * w, TOP, 28, k % beat ? 4 : 2);
    for (const [x, y] of [[3, 31], [21, 23], [37, 27], [52, 15], [70, 31], [83, 19], [101, 23], [114, 11]]) { const t = x + (R(x / w) * w - x) * i.amount / 100; s.dots(x, y, 9, 2); s.dots(x, y + 5, 9, 2); s.rect(t, y, Math.min(8, 128 - R(t)), 6); }
};
/* the clip from its first step to its last, as high as the knob then stands; the long dotted line is the knob itself. Bars: notes that get a lock; dots: the shape where there is no note;
   upright dots: a note that keeps the lock it has */
const shape = (s, _, i) => {
    if (i.none) return s.text(0, 21, i.none, { w: 128 });
    const n = i.to.length, w = 128 / n, y = (v) => BOT - R(v * (BOT - TOP)), b = y(i.base); s.dots(0, b, 128, 4);
    i.to.forEach((v, k) => { const x = R(k * w), wide = Math.max(1, R((k + 1) * w) - x - 1), a = y(v); if (i.on[k] && i.old[k]) s.vdots(x + (wide >> 1), TOP, 28, 2); else if (i.on[k]) s.rect(x, Math.min(a, b), wide, Math.abs(a - b) + 1); else s.dots(x, a, wide, 2); });
};
/* old notes: outlines, or dots when they will be erased. New ones are solid, and off the grid without quantize */
const record = (s, _, i) => {
    base(s); for (const [x, y, w] of [[2, 28, 20], [30, 20, 12], [48, 28, 16], [72, 14, 22], [98, 24, 14]]) if (i.erase) { s.dots(x, y, w, 3); s.dots(x, y + 5, w, 3); } else s.box(x, y, w, 6);
    for (let x = 0; x < 128; x += 16) s.vdots(x, TOP, 28, 4); for (const [x, y, w, off] of [[16, 13, 12, 4], [32, 32, 12, -3], [64, 21, 12, 5]]) s.rect(x + (i.free ? off : 0), y, w, 5); s.line(86, TOP, 86, BOT); s.rect(84, TOP, 5, 2);
    if (i.takes) for (let k = 2; k >= 0; k--) s.box(108 + k * 4, 11 + (2 - k) * 3, 11, 8);
};
/* the 32 pads as they are now: i.pads 2 for the key or a drum, 1 for a note of the scale, 0 for none; i.rows: what each row plays, from the bottom */
const padMode = (s, _, i) => {
    i.pads.forEach((q, p) => { const x = (p & 7) * 10, y = 31 - (p >> 3) * 7; q === 2 ? s.round(x, y, 9, 6) : q ? s.box(x, y, 9, 6) : s.dots(x + 3, y + 3, 3, 2); });
    if (i.rows) return i.rows.forEach((t, r) => s.text(84, 32 - r * 7, t));
    s.text(82, i.auto ? 13 : 18, i.name, { z: 2, w: 46 }); if (i.auto) s.text(82, 28, "AUTO", { w: 46 });
};
/* dots: how hard the pads are hit; solid: what is played */
const velocity = (s, _, i) => {
    [.7, .45, .9, .5, .8, .35, .6, .55].forEach((q, k) => { const h = R((i.fixed ? i.fixed / 127 : q) * 26), t = R(q * 26), x = 1 + k * 9; s.rect(x, BOT - h, 6, h + 1); if (i.fixed) for (let d = -1; d < 7; d += 2) s.px(x + d, BOT - t, t < h && d >= 0 && d < 6 ? 0 : 1); });
    i.fixed ? s.text(76, 16, i.fixed, { z: 3, w: 52 }) : s.text(76, 20, "OFF", { z: 2, w: 52 });
};
/* the steps as a ring, so it shows how evenly the hits lie; beside it their velocities, and their locks as bars from the top */
const generate = (s, _, i) => {
    const n = i.on.length, hits = i.on.filter(Boolean).length;
    i.on.forEach((o, k) => { const t = k / n * TAU - TAU / 4, x = 25 + Math.cos(t) * 23, y = 23.5 + Math.sin(t) * 12.5; o ? n > 32 ? s.rect(x - 1, y - 1, 2, 2) : s.disc(x, y, n > 16 ? 1 : 2) : s.px(x, y); }); s.text(11, 15, hits, { z: 2, w: 30 }); s.text(11, 27, "OF " + n, { w: 30 });
    s.dots(56, BOT, 72, 2); const w = 72 / n, wide = Math.max(1, w > 3 ? w - 1.5 : w - 1);
    i.on.forEach((o, k) => { if (!o) return; const x = 56 + k * w, h = R((1 - i.spread / 100 * noise(k + 9)) * (i.lock ? 17 : 24)); s.rect(x, BOT - h, wide, h + 1); if (i.lock) s.rect(x, TOP, wide, R(1 + i.depth / 100 * noise(k + 30) * 7)); });
};
/* the notes of a chord of three in the order of each pattern, as places in the list from low to high; for "all" there is no order */
const ORDERS = ["all", (n) => up(n), (n) => [...up(n), ...up(n).reverse().slice(1, -1)], (n) => [...up(n), ...up(n).reverse()], (n) => up(n).reverse(), (n) => [...up(n).reverse(), ...up(n).slice(1, -1)], (n) => [...up(n).reverse(), ...up(n)],
    (n) => up(n).map((k) => (k * 2 + 1) % n), (n) => up(n * 2).map((k) => Math.floor(noise(k + 4) * n)), (n) => inwards(up(n)), (n) => inwards(up(n).reverse()), (n) => inwards(up(n)).reverse(), (n) => inwards(up(n).reverse()).reverse(),
    (n) => up(n).slice(1).flatMap((k) => [0, k]), (n) => up(n).slice(1).reverse().flatMap((k) => [0, k]), (n) => up(n).slice(0, -1).flatMap((k) => [n - 1, k]), (n) => up(n).slice(0, -1).reverse().flatMap((k) => [n - 1, k])];
const up = (n) => [...Array(n).keys()], inwards = (l) => l.map((_, i) => l[i % 2 ? l.length - 1 - (i >> 1) : i >> 1]);
/* one bar of what the arpeggiator plays from a chord. Off: the chord as it is held. A line below: latch holds it, dotted: each pad by itself */
const arp = (s, _, i) => {
    if (i.none) return s.text(0, 21, i.none, { w: 128 });
    const pitches = []; for (let o = 0; o <= (i.pattern ? i.octaves : 0); o++) for (const q of [0, 4, 7]) pitches.push(o * 12 + q);
    const top = pitches[pitches.length - 1], y = (q) => 31 - R(q / Math.max(12, top) * 20); if (i.latch) i.latch > 1 ? s.dots(0, BOT, 128, 3) : s.rect(0, BOT, 128, 1); else s.dots(0, BOT, 64, 4);
    if (!i.pattern) { const w = i.latch ? 128 : 64; for (const q of pitches) s.box(0, y(q), w, 4); return; }
    const w = 128 / i.perBar, order = ORDERS[i.pattern - 1], list = order === "all" ? null : order(pitches.length), wide = Math.max(1, R(w * i.gate / 100) - (i.gate > 90 ? 1 : 0)), h = w < 6 ? 2 : 3;
    for (let k = 0; k * w < (i.latch ? 128 : 127); k++) { const off = i.human ? R((noise(k + 11) - .5) * w * i.human / 100 * .8) : 0; for (const q of list ? [pitches[list[k % list.length]]] : pitches) s.rect(Math.max(0, k * w + off), y(q), wide, h); }
};
/* a take as a wave, as long as it will be, with the count-in before it as clicks and what comes after it. bars 0: until it is ended by hand */
const loop = (s, _, i) => {
    const x0 = i.count ? 6 + i.count * 7 : 0, x1 = 96, w = x1 - x0, n = i.bars || 1; for (let k = 0; k < i.count; k++) s.rect(k * 7, 22, 3, BOT - 22 - (k ? 4 : 0));
    s.dots(x0, BOT, w, 2); for (let x = x0; x < x1; x++) { const u = (x - x0) / w, a = i.bars || u < .6 ? 1 : (1 - u) * 2.5, q = Math.max(1, R((2 + 9 * Math.abs(Math.sin(u * n * TAU / 2)) * (.4 + .6 * noise(x * 13))) * a)); if (i.bars || u < .6 || x % 2) s.rect(x, 23 - q, 1, q * 2); }
    if (i.bars) for (let k = 0; k <= n; k++) { const x = x0 + R(k * (w - 1) / n); s.vdots(x, TOP, 28, k % n ? 4 : 2); }
    s.vdots(100); s.text(102, 12, "THEN", { w: 26 }); i.then.split(" ").forEach((t, k) => s.text(102, 21 + k * 7, t, { w: 26 }));
};
/* the clip from its start: its bars, its notes on Move, the loop as a bracket above them, a flag where it starts to play. Without a loop an arrow shows where it ends. All in steps; on: the notes, counted from the step "from" */
const clip = (s, _, i) => {
    if (i.none) return s.text(0, 21, "NO CLIP", { w: 128 });
    const total = Math.max(1, Math.ceil(Math.max(i.end, i.play + 1) / i.bar)) * i.bar, X = (v) => R(v * 127 / total), bars = total / i.bar, each = bars > 16 ? 4 : 1, a = X(i.start), b = Math.max(a + 2, X(i.end)); s.dots(0, BOT, 128, 2);
    for (let k = 0; k <= bars; k += each) { s.vdots(X(k * i.bar), 17, BOT - 17, k % 4 ? 4 : 2); if (k < bars && (bars < 9 || !(k % 4))) s.text(X(k * i.bar) + 2, 31, k + 1); }
    if (i.loop) { s.rect(a, 10, b - a + 1, 3); s.rect(a, 10, 2, 7); s.rect(b - 1, 10, 2, 7); } else { s.dots(a, 11, b - a, 2); for (let k = 0; k < 4; k++) s.rect(b - 3 + k, 8 + k, 1, 7 - k * 2); }
    for (const x of i.on) { const at = i.from + x, q = X(at + 1) - X(at); s.rect(X(at), at < i.end && at >= Math.min(i.start, i.play) ? 21 : 25, Math.max(1, q - 1), at < i.end && at >= Math.min(i.start, i.play) ? 8 : 2); }
    const p = X(i.play); s.rect(p, 17, 1, BOT - 16); for (let k = 0; k < 3; k++) s.rect(p + 1 + k, 17 + k, 1, 5 - k * 2);
    if (i.head >= 0) s.rect(X(i.head), 19, 1, 12);
};
/* one picture above each option. A knob turns from the dots to the line, and its lock goes along or stays; recorded notes on the grid or as played; a value that moves; levels */
const options = (s, _, i) => {
    const now = 20, was = 34; s.dots(1, was, 28, 3); s.rect(1, now, 28, 1); s.line(5, was - 1, 5, now + 2); s.rect(4, now + 2, 3, 1); const y = (i.stay ? was : now) - 9; s.rect(16, y, 8, 3); s.vdots(19, y + 4, 5, 2);
    for (let k = 0; k < 3; k++) { s.vdots(35 + k * 9, TOP, 28, 3); s.rect(35 + k * 9 + (i.free ? [4, -2, 3][k] : 0), 14 + k * 8, 7, 4); }
    s.dots(66, 24, 27, 3); if (i.motion) { s.curve(66, 92, (u) => 24 - 9 * Math.sin(u * TAU)); s.round(70, 13, 5, 5); } else { s.rect(66, 24, 27, 1); s.round(77, 22, 5, 5); }
    for (let k = 0; k < 5; k++) { const h = [15, 24, 9, 19, 5][k]; if (i.levels) s.rect(98 + k * 6, BOT - h, 4, h + 1); else s.dots(98 + k * 6, BOT, 4, 2); }
};
/* a knob on the computer's screen, clicked, goes to a place on the page */
const learn = (s, _, i) => {
    s.box(0, 11, 46, 26); s.rect(0, 15, 46, 1); s.ring(17, 26, 6); s.line(17, 26, 21, 22); s.dots(29, 21, 12, 2); s.dots(29, 25, 9, 2); s.dots(29, 29, 12, 2);
    for (let k = 0; k < 9; k++) s.rect(20, 27 + k, Math.min(k + 1, 9 - Math.max(0, k - 6) * 3), 1); s.line(19, 26, 19, 37, 1, 0); s.line(20, 26, 29, 35, 1, 0);
    for (let x = 51; x < 65; x += 3) s.px(x, 24); s.line(63, 21, 66, 24); s.line(63, 27, 66, 24);
    for (let k = 0; k < 8; k++) { const x = 72 + k % 4 * 15, y = k < 4 ? 11 : 25; if (k) s.round(x, y, 11, 11), s.rect(x + 1, y + 1, 9, 9, 0), s.dots(x + 3, y + 5, 6, 2); else { s.round(x, y, 11, 11); s.line(x + 5, y + 5, x + 8, y + 2, 1, 0); } }
};
/* a fader, the place between the speakers, and a bar for each send */
const track = (s, v, i) => {
    if (s.ghost) { s.dots(4, BOT - v.k0 * 26, 18, 2); s.vdots(38 + v.k1 * 38, 13, 18, 2); for (let k = 2; k < 8; k++) if (v["k" + k] !== undefined) s.dots(90 + (k - 2) * 6, BOT - v["k" + k] * 26, 5, 2); return; }
    const y = BOT - v.k0 * 26; s.vdots(13, TOP, 28, 2); s.rect(10, y, 7, BOT - y + 1); s.round(4, y - 2, 19, 5); s.rect(6, y, 15, 1, 0); s.vdots(29);
    const x = 38 + v.k1 * 38; s.text(31, 20, "L"); s.text(81, 20, "R"); s.dots(38, 22, 39, 2); s.rect(57, 12, 1, 20); s.rect(Math.min(57, x), 21, Math.abs(x - 57), 3); s.round(x - 2, 14, 5, 17); s.vdots(86);
    let n = 0; for (let k = 2; k < 8; k++) { if (v["k" + k] === undefined) continue; const b = 90 + (k - 2) * 6, h = R(v["k" + k] * 26); s.dots(b, TOP, 5, 2); s.rect(b, BOT - h, 5, h + 1); n++; } if (!n) { s.text(88, 17, "NO", { w: 40 }); s.text(88, 24, "SENDS", { w: 40 }); }
};
const page = (id, draw) => ({ id: "own-" + id, at: {}, knows: true, draw });
export const OWN = { trig: page("trig", trig), repeat: page("repeat", repeat), expression: page("expression", expression), tempo: page("tempo", tempo), swing: page("swing", swing), keys: page("keys", keys), quantize: page("quantize", quantize), shape: page("shape", shape),
    record: page("record", record), pads: page("pads", padMode), velocity: page("velocity", velocity), generate: page("generate", generate), options: page("options", options), learn: page("learn", learn), arp: page("arp", arp), loop: page("loop", loop), clip: page("clip", clip) };
/* the track's own page; sends have names of their own, so knobs count by place */
export const trackFace = (names) => { const at = {}; names.forEach((n, k) => { if (n) at["k" + k] = k; }); return "k0" in at && "k1" in at ? { id: "own-track", at, labels: ["VOL"], draw: track } : null; };
