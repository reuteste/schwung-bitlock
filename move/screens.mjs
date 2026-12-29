/* Bitlock's screens that are no knob pages: mixer, patterns, clip length, lists, browser, waiting for Bitwig. Drawn straight on the display,
   between the header (rows 0-6, see look.mjs) and the hints (from row 55) */
import { fontPrint4x5, fontWidth4x5 } from "/data/UserData/schwung/shared/param_pages/font4x5.mjs";
import { fontPrint, fontWidth } from "/data/UserData/schwung/shared/param_pages/font_tamzen6x12.mjs";
import { drawBankBar } from "/data/UserData/schwung/shared/param_pages/render_page_movy.mjs";
import { drawIcon } from "./icons.mjs"; import { header } from "./look.mjs";
const R = Math.round, wide = (t) => fontWidth4x5(t), cut = (t, w) => { while (t && wide(t) > w) t = t.slice(0, -1); return t; };
/* z times as large; w to centre in; returns the width */
function say(ctx, x, y, t, { c = 1, z = 1, w = 0 } = {}) {
    t = String(t).toUpperCase(); const n = wide(t) * z; if (w) x += Math.max(0, w - n >> 1);
    fontPrint4x5(z === 1 ? ctx : { fillRect: (a, b, q, h, k) => ctx.fillRect(a * z + x, b * z + y, q * z, h * z, k) }, z === 1 ? x : 0, z === 1 ? y : 0, t, c); return n;
}
const dots = (ctx, x, y, n, gap = 3) => { for (let i = 0; i < n; i += gap) ctx.fillRect(x + i, y, 1, 1, 1); }, vdots = (ctx, x, y, n, gap = 3) => { for (let i = 0; i < n; i += gap) ctx.fillRect(x, y + i, 1, 1, 1); };
const box = (ctx, x, y, w, h) => { ctx.fillRect(x + 1, y, w - 2, 1, 1); ctx.fillRect(x + 1, y + h - 1, w - 2, 1, 1); ctx.fillRect(x, y + 1, 1, h - 2, 1); ctx.fillRect(x + w - 1, y + 1, 1, h - 2, 1); };
const round = (ctx, x, y, w, h, c = 1) => { ctx.fillRect(x + 1, y, w - 2, h, c); ctx.fillRect(x, y + 1, w, h - 2, c); };

/* a level, left and right, two pixels each, with its highest point held above. l: [left, right, held left, held right], 0 to 1 */
export function levelBars(ctx, x, top, bot, l) {
    const H = bot - top; dots(ctx, x, bot, 4, 2);
    for (let c = 0; c < 2; c++) { const h = R(l[c] * H), p = R(l[c + 2] * H); if (h) ctx.fillRect(x + c * 2, bot - h, 2, h + 1, 1); if (p > h + 1) ctx.fillRect(x + c * 2, bot - p, 2, 1, 1); }
}
/* small letters look like capitals here, so a flat gets the name of the same key as a sharp */
const FLATS = { Db: "C#", Eb: "D#", Fb: "E", Gb: "F#", Ab: "G#", Bb: "A#", Cb: "B" };
/* what a Tuner hears: the note, how far off, and a needle that stands in the middle when it is right */
export function tunerPage(ctx, { note, cents, hz, index, count, groups }) {
    drawBankBar(ctx, index, count, groups); const [, name, oct] = /^(.*?)(-?\d*)$/.exec(note.replace(/^[A-G]b/, (t) => FLATS[t] ?? t)), off = R(cents), right = Math.abs(off) <= 3, w = wide(name) * 5, x = 64 - (w >> 1);
    if (right) { box(ctx, x - 7, 9, w + 13, 31); box(ctx, x - 6, 10, w + 11, 29); } say(ctx, x, 12, name, { z: 5 }); say(ctx, x + w + (right ? 8 : 3), 27, oct, { z: 2 });
    say(ctx, 0, 13, (off > 0 ? "+" : "") + off, { z: 2 }); say(ctx, 0, 28, right ? "IN TUNE" : off < 0 ? "FLAT" : "SHARP"); const f = hz.toFixed(1); say(ctx, 128 - wide(f), 13, f); say(ctx, 128 - wide("HZ"), 20, "HZ");
    for (let c = -50; c <= 50; c += 10) { const h = c % 50 ? 3 : 7; ctx.fillRect(64 + c * 6 / 5, 47 - (h >> 1), 1, h, 1); } dots(ctx, 4, 47, 121, 2);
    const at = 64 + R(Math.max(-50, Math.min(50, cents)) * 1.2); ctx.fillRect(Math.min(64, at), 46, Math.abs(at - 64) + 1, 3, 1); ctx.fillRect(at - 1, 41, 3, 13, 1); if (right) { ctx.fillRect(at - 3, 41, 7, 2, 1); ctx.fillRect(at - 3, 52, 7, 2, 1); }
}

/* tracks: eight of { n (its number), v, chosen, mute, solo, arm, touched, level (as levelBars, or null; not beside pans, which are bars too) } or null. A muted fader is hollow, a dot is record, S is solo */
export function mixerPage(ctx, { tracks, pan, index, count }) {
    drawBankBar(ctx, index, count, Array.from({ length: count }, (_, i) => i)); const TOP = 11, BOT = 44, H = BOT - TOP - 2;
    tracks.forEach((t, i) => {
        const x = i * 16; if (!t) { dots(ctx, x + 2, 49, 7); return; }
        if (pan) {   /* a balance: how much is left on the left, and on the right */
            [[1, 2 - 2 * t.v], [6, 2 * t.v]].forEach(([a, much]) => { const h = R(Math.min(1, much) * H); vdots(ctx, x + a + 1, TOP, BOT - TOP, 4); if (t.mute && h > 2) { ctx.fillRect(x + a, BOT - h, 4, h + 1, 1); ctx.fillRect(x + a + 1, BOT - h + 1, 2, h - 1, 0); } else ctx.fillRect(x + a, BOT - h, 4, h + 1, 1); });
        } else {
            const y = BOT - 1 - R(t.v * H), h = BOT - y + 1; vdots(ctx, x + 5, TOP, BOT - TOP, 2);
            if (t.mute) { ctx.fillRect(x + 3, y, 5, h, 0); ctx.fillRect(x + 3, y, 1, h, 1); ctx.fillRect(x + 7, y, 1, h, 1); ctx.fillRect(x + 3, BOT, 5, 1, 1); } else ctx.fillRect(x + 3, y, 5, h, 1);
            round(ctx, x + 1, y - 2, 9, 5); ctx.fillRect(x + 3, y, 5, 1, 0);
        }
        if (t.arm) round(ctx, x + 11, 10, 4, 4); if (t.solo) say(ctx, x + 11, 16, "S");
        if (t.level && !pan) levelBars(ctx, x + 11, 23, BOT, t.level);
        if (t.chosen || t.touched) ctx.fillRect(x, 46, 11, 7, 1); say(ctx, x, 47, t.n, { w: 11, c: t.chosen || t.touched ? 0 : 1 });
    });
}

/* which side of the crossfader each track is on, and where that stands. tracks: eight of { n, v (0 for A, 1 for B, between them both), chosen, touched } or null; at: 0 to 1 */
export function crossPage(ctx, { tracks, at, index, count }) {
    drawBankBar(ctx, index, count, Array.from({ length: count }, (_, i) => i));
    tracks.forEach((t, i) => {
        const x = i * 16 + 2; if (!t) { dots(ctx, x, 49, 7); return; }
        [["A", t.v < .75], ["B", t.v > .25]].forEach(([s, on], k) => { const y = 10 + k * 12; on ? round(ctx, x, y, 11, 10) : dots(ctx, x + 2, y + 9, 7, 2); say(ctx, x, y + 3, s, { w: 11, c: on ? 0 : 1 }); });
        if (t.chosen || t.touched) ctx.fillRect(x, 46, 11, 7, 1); say(ctx, x, 47, t.n, { w: 11, c: t.chosen || t.touched ? 0 : 1 });
    });
    say(ctx, 2, 37, "A"); say(ctx, 122, 37, "B"); dots(ctx, 10, 39, 108, 2); ctx.fillRect(64, 37, 1, 5, 1); round(ctx, 10 + R(at * 103), 35, 5, 9);
}

/* typing on the pads: what is typed, how much is found, and the letters as they lie. keys: 32 of them from the top left */
export function typePage(ctx, { text, keys, note }) {
    const big = wide(text) * 2 <= 108 ? 2 : 1, n = say(ctx, 1, big > 1 ? 10 : 13, text, { z: big }); ctx.fillRect(3 + n, 9, 1, 11, 1); say(ctx, 0, 14, text ? "" : "TYPE ON THE PADS", { w: 128 });
    dots(ctx, 0, 22, 128, 2); keys.forEach((k, i) => { say(ctx, (i & 7) * 13 + (i % 8 === 7 ? 2 : 0), 25 + (i >> 3) * 7, k, { w: 12 }); });
    vdots(ctx, 107, 25, 27, 2); note.forEach((t, i) => say(ctx, 109, 26 + i * 7, t, { w: 19 }));
}

/* a group's mark: a triangle that points down while it is open */
const mark = (ctx, x, y, open, c) => { for (let i = 0; i < 3; i++) open ? ctx.fillRect(x + i, y + 1 + i, 5 - i * 2, 1, c) : ctx.fillRect(x + 1 + i, y + i, 1, 5 - i * 2, c); };
/* as the pads lie: four tracks with eight clips each. rows: { name, chosen, mute, group, open, clips: eight of { there, playing, next, stops, rec, now (its steps are shown), from (being copied) } } or null */
export function clipsPage(ctx, { rows }) {
    rows.forEach((row, r) => {
        const y = 9 + r * 11; if (!row) { dots(ctx, 0, y + 4, 128, 4); return; }
        if (row.chosen) round(ctx, 0, y, 37, 9); const c = row.chosen ? 0 : 1, x0 = row.group ? 8 : 2; if (row.group) mark(ctx, 2, y + 2, row.open, c); say(ctx, x0, y + 2, cut(row.name.toUpperCase(), 36 - x0), { c }); if (row.mute) for (let i = 1; i < 36; i += 2) ctx.fillRect(i, y + 4, 1, 1, c);
        row.clips.forEach((q, k) => {
            const x = 40 + k * 11, solid = q.playing && !q.stops || q.rec, ink = solid ? 0 : 1;
            if (solid) round(ctx, x, y, 10, 9); else if (q.there) box(ctx, x, y, 10, 9); else ctx.fillRect(x + 4, y + 4, 2, 1, 1);
            if (q.rec) round(ctx, x + 3, y + 2, 4, 5, 0); else if (q.playing) for (let i = 0; i < 3; i++) ctx.fillRect(x + 3 + i, y + 2 + i, 1, 5 - i * 2, ink); else if (q.next) { ctx.fillRect(x + 3, y + 2, 1, 5, 1); ctx.fillRect(x + 5, y + 3, 1, 3, 1); }
            if (q.now) ctx.fillRect(x + 1, y + 9, 8, 1, 1); if (q.from) for (let i = 0; i < 10; i += 2) { ctx.fillRect(x + i, y, 1, 1, i & 2 ? 1 : 0); ctx.fillRect(x + i, y + 8, 1, 1, i & 2 ? 1 : 0); }
        });
    });
}
/* rows: up to four of { name, right, depth, group, open, now (the track Move works on), add, chosen }; share: where the list stands */
export function tracksPage(ctx, { rows, share }) {
    rows.forEach((r, i) => {
        const y = 10 + i * 11, c = r.chosen ? 0 : 1, right = r.right ?? "", x = 9 + (r.depth ?? 0) * 6, end = share === null ? 128 : 124; let t = r.name.toUpperCase(); if (r.chosen) round(ctx, 0, y - 1, end, 11);
        if (r.now) ctx.fillRect(2, y + 3, 3, 3, c); if (r.group) mark(ctx, x - 1, y + 2, r.open, c); if (r.add) { ctx.fillRect(x - 1, y + 4, 5, 1, c); ctx.fillRect(x + 1, y + 2, 1, 5, c); }
        const from = x + (r.group || r.add ? 7 : 0), room = end - 6 - from - (right ? wide(right) + 3 : 0); if (fontWidth(t) <= room) fontPrint(ctx, from, y, t, c); else say(ctx, from, y + 2, cut(t, room), { c }); if (right) say(ctx, end - 3 - wide(right), y + 2, right, { c });
    });
    if (share !== null) { vdots(ctx, 127, 10, 43); ctx.fillRect(126, 9 + R(share * 36), 2, 8, 1); }
}

/* the beats left until the recording begins, a box for each of the last sixteen */
export function countPage(ctx, left) {
    say(ctx, 0, 14, left, { z: 5, w: 60 }); for (let i = 0; i < 16; i++) { const x = 66 + (i & 3) * 15, y = 11 + (i >> 2) * 10; i < left ? ctx.fillRect(x, y, 13, 8, 1) : dots(ctx, x, y + 7, 13, 3); }
}

/* on: which of the 64 steps have a note. bar: steps in one, from: the steps before these 64 */
export function lengthPage(ctx, { len, on, none, bar = 16, from = 0 }) {
    if (none) { drawIcon(ctx, 53, 14, "note", 1, 2); say(ctx, 0, 43, "NO CLIP ON THIS TRACK", { w: 128 }); return; }
    const bars = Math.floor(len / bar), rest = len % bar; say(ctx, 0, 11, len, { z: 3, w: 40 }); say(ctx, 0, 30, len === 1 ? "STEP" : "STEPS", { w: 40 }); say(ctx, 0, 40, bars ? bars + (bars > 1 ? " BARS" : " BAR") : "", { w: 40 }); if (rest && bars) say(ctx, 0, 47, "+ " + rest, { w: 40 }); else if (from) say(ctx, 0, 47, "FROM " + (from + 1), { w: 40 });
    for (let i = 0; i < 64; i++) { const x = 45 + (i % 16) * 5 + (i % 16 >> 2), y = 10 + (i >> 4) * 11; from + i >= len ? ctx.fillRect(x + 1, y + 7, 1, 1, 1) : on[i] ? ctx.fillRect(x, y, 4, 9, 1) : ctx.fillRect(x, y + 6, 4, 3, 1); }
}

/* a chord that is put together on the pads: its name, its notes on three octaves of keys, and the switches in the order of their pads.
   parts: { t, on }, or in their place a line of text; shape: what stands at the bottom right */
const BLACK = [1, 3, 6, 8, 10];
export function chordPage(ctx, { name, notes, parts = [], line = "", shape }) {
    say(ctx, 1, wide(name) * 2 > 126 ? 14 : 11, wide(name) * 2 > 126 ? cut(name, 126) : name, { z: wide(name) * 2 > 126 ? 1 : 2 });
    const from = Math.floor((notes[0] ?? 48) / 12) * 12, on = new Set(notes.map((n) => { n -= from; while (n > 35) n -= 12; return n; })); let k = 0;
    for (let n = 0; n < 36; n++) { if (BLACK.includes(n % 12)) continue; const x = 1 + k++ * 6; box(ctx, x, 24, 7, 15); if (on.has(n)) ctx.fillRect(x + 1, 33, 5, 5, 1); }
    k = 0; for (let n = 0; n < 36; n++) { if (!BLACK.includes(n % 12)) { k++; continue; } const x = k * 6 - 1; ctx.fillRect(x, 24, 5, 8, 1); if (on.has(n)) ctx.fillRect(x + 1, 27, 3, 3, 0); }
    parts.forEach((p, i) => { const x = i * 16; if (p.on) round(ctx, x, 42, 15, 9); else dots(ctx, x + 3, 50, 9, 2); say(ctx, x, 44, p.t, { w: 15, c: p.on ? 0 : 1 }); });
    say(ctx, 0, 44, line, { w: 128 }); say(ctx, 1, 57, notes.length + (notes.length === 1 ? " NOTE" : " NOTES")); say(ctx, 127 - wide(shape), 57, shape);
}

/* the mode MONO: sixteen steps as blocks, higher for a higher note, joined where they are tied, and a little figure that plays them. c: as mono.page makes it.
   Returns when it has to be drawn again although nothing has changed, 0 for never */
const runs = (l) => l.flatMap((r, y) => [...r.matchAll(/#+/g)].map((q) => [q.index - 2, y - 5, q[0].length])), UPRIGHT = [".###.", "#####", "#.#.#", "#####", ".#.#."], LOW = [".....", ".###.", "#.#.#", "#####", "##.##"], ASLEEP = [".###.", "#####", "#####", "#####", ".#.#."], HOP = 170;
const FIGURE = [UPRIGHT, LOW, ASLEEP].map(runs), EYES = [[-1, -3, 1], [1, -3, 1]], was = { x: null, y: 30, fx: 20, fy: 30, t: 0 };
function figure(ctx, x, y, k) { x = R(x); y = R(y); const put = (l, c) => { for (const [a, b, w] of l) { const from = Math.max(0, x + a), to = Math.min(128, x + a + w); if (to > from) ctx.fillRect(from, y + b, to - from, 1, c); } }; if (k < 2) put(EYES, 0); put(FIGURE[k], 1); }
export function linePage(ctx, c) {
    const { steps, figure: f, now } = c, ns = steps.flatMap((q) => q?.on ? [q.n] : []), mid = (Math.min(...ns) + Math.max(...ns)) / 2, span = Math.max(12, Math.max(...ns) - Math.min(...ns));
    const Y = (n, x) => c.wild ? 18 + (c.wild * 7 + x * 11) % 15 : ns.length ? Math.max(15, Math.min(36, R(27 - (n - mid) / span * 15))) : 36;
    steps.forEach((q, x) => { if (q) { ctx.fillRect(x * 8 + 1, 38, 1, 1, 1); ctx.fillRect(x * 8 + 5, 38, 1, 1, 1); } });
    if (c.cur >= 0 && c.cur < 16 && (!c.writes || c.blink)) { ctx.fillRect(c.cur * 8, 38, 8, 1, 1); ctx.fillRect(c.cur * 8 + 2, 39, 4, 1, 1); } if (c.writes && c.cur >= 0 && c.cur < 16) vdots(ctx, c.cur * 8, 11, 26, 2);
    if (!ns.length) say(ctx, 0, 20, c.writes ? "PLAY A NOTE" : "REC TO WRITE", { w: 128 });
    steps.forEach((q, x) => {
        if (!q || q.n === null) return; const a = Y(q.n, x); if (!q.on) { ctx.fillRect(Math.max(0, x * 8 - 1), a, x ? 8 : 7, 2, 1); return; }
        const top = q.acc ? a - 3 : a, h = q.acc ? 5 : 2, n = Math.min(4, q.hits);
        if (n > 1) { const gap = [0, 0, 4, 3, 2][n]; for (let i = 0; i < n; i++) ctx.fillRect(x * 8 + 1 + i * gap, top - (q.acc ? 0 : 1), n === 2 ? 3 : 1, h + 1, 1); } else ctx.fillRect(x * 8 + 1, top, q.short ? 3 : 6, h, 1);
        const from = x ? steps[x - 1]?.n : c.prev; if (q.tie && from != null) { const b = Y(from, x - 1); ctx.fillRect(x * 8, Math.min(a, b), 1, Math.abs(a - b) + 2, 1); if (x) ctx.fillRect(x * 8 - 3, b, 3, 2, 1); }
    });
    /* on which row it stands on a step of the 64: on its note, higher on an accent */
    const on = (x) => c.bits[x] & 1, top = (x) => Y(c.line[x], x - c.off) - (c.bits[x] & 8 ? 3 : on(x) && steps[x - c.off]?.hits > 1 ? 1 : 0); let again = 0;
    if (f.stands === undefined) {   /* it plays */
        was.x = null; const low = f.held ? Y(c.line[f.a], f.a - c.off) : top(f.a), x = (f.x - c.off) * 8 + 4; let y = low; if (f.k !== null) y = Math.max(14, low + (top(f.b) - low) * f.k - f.jump * 4 * f.k * (1 - f.k));
        const kind = f.k === null && f.low && !f.still ? 1 : 0; for (const o of [-c.loop * 8, 0, c.loop * 8]) if (x + o > -4 && x + o < 132) figure(ctx, x + o, y, kind);
    } else if (f.stands >= c.off && f.stands < c.off + 16) {   /* it waits on the chosen step, and hops when another one is chosen */
        const x = (f.stands - c.off) * 8 + 4, y = on(f.stands) ? top(f.stands) : c.bits[f.stands] & 16 ? Y(c.line[f.stands], f.stands - c.off) : 37, part = () => f.still ? 1 : Math.min(1, (now - was.t) / HOP);
        if (was.x !== x || was.y !== y) { const k = part(); if (was.x === null) { was.fx = x; was.fy = y; } else { was.fx += (was.x - was.fx) * k; was.fy += (was.y - was.fy) * k; } was.x = x; was.y = y; was.t = now; }
        const k = part(), sleeps = k === 1 && !f.still && now % 2600 > 2450; figure(ctx, was.fx + (x - was.fx) * k, Math.max(14, was.fy + (y - was.fy) * k - (was.fx === x ? 3 : 8) * 4 * k * (1 - k)), k === 1 && now - was.t < HOP + 60 && !f.still ? 1 : sleeps ? 2 : 0);
        again = f.still ? 0 : now - was.t < HOP + 60 ? now + 1 : sleeps ? now + 2600 - now % 2600 : now + 2451 - now % 2600;
    }
    say(ctx, 1, 42, c.note, { z: 2 }); let a = 128;
    for (const s of [...c.how].reverse()) { const w = wide(s.t) + 4; a -= w; if (s.on) round(ctx, a, 43, w, 9); else dots(ctx, a + 2, 51, w - 4, 2); say(ctx, a + 2, 45, s.t, { c: s.on ? 0 : 1 }); a -= 2; }
    return again;
}

/* up to four lines beside a large icon. rows: { name, right, chosen }; share: where the list stands, 0 to 1 */
export function listPage(ctx, { rows, icon, note = "", share = null }) {
    drawIcon(ctx, 2, 12, icon, 1, 2); say(ctx, 0, 40, cut(note, 27), { w: 27 }); vdots(ctx, 28, 10, 43);
    rows.forEach((r, i) => {
        const y = 10 + i * 11, c = r.chosen ? 0 : 1, right = r.right ?? "", w = right ? wide(right) + 4 : 0; let t = r.name.toUpperCase(); if (r.chosen) round(ctx, 31, y - 1, share === null ? 97 : 94, 11);
        const room = (share === null ? 91 : 88) - w; if (fontWidth(t) <= room) fontPrint(ctx, 34, y, t, c); else say(ctx, 34, y + 2, cut(t, room), { c }); if (right) say(ctx, 125 - wide(right), y + 2, right, { c });
    });
    if (share !== null) { vdots(ctx, 127, 10, 43); ctx.fillRect(126, 9 + R(share * 36), 2, 8, 1); }
}
/* the seven filters of the browser as seven pieces of the line below the header: thick when one is chosen */
export const filterLine = (ctx, filters) => filters.forEach((f, i) => { const x = R(i * 128 / 7), w = R((i + 1) * 128 / 7) - x - 2; f === "" ? dots(ctx, x, 7, w) : ctx.fillRect(x, 7, w, f === "ALL" ? 1 : 2, 1); });
/* all of them at once; the one under the finger is solid. filters: [name, value or "ALL" or ""] */
export function filterPage(ctx, filters, touched) {
    filters.forEach(([name, value], i) => { const y = 9 + i * 6 + (i > touched ? 2 : i === touched ? 1 : 0), on = i === touched, c = on ? 0 : 1, a = wide(name) + 5, v = cut((value || "-").toUpperCase(), 122 - a), b = 126 - wide(v); if (on) ctx.fillRect(0, y - 1, 128, 7, 1); say(ctx, 2, y, name, { c }); if (!on) dots(ctx, a, y + 4, b - a - 2, 4); say(ctx, b, y, v, { c }); });
}

/* Move and Bitwig with a plug between them */
export function connectPage(ctx, { old }) {
    say(ctx, 0, 2, "BITLOCK", { z: 3, w: 128 }); for (const [x, t] of [[2, "MOVE"], [88, "BITWIG"]]) { box(ctx, x, 22, 38, 15); say(ctx, x, 27, t, { w: 38 }); }
    if (old) { ctx.fillRect(40, 29, 48, 1, 1); ctx.fillRect(56, 23, 16, 13, 0); say(ctx, 56, 25, "=", { z: 2, w: 16 }); for (let i = 0; i < 12; i++) ctx.fillRect(69 - i, 23 + i, 2, 1, 1); }
    else { dots(ctx, 42, 29, 10, 3); dots(ctx, 78, 29, 10, 3); round(ctx, 53, 26, 8, 7); ctx.fillRect(61, 27, 3, 1, 1); ctx.fillRect(61, 31, 3, 1, 1); box(ctx, 67, 25, 10, 9); }
    say(ctx, 0, 41, old ? "BOTH NEED THE SAME" : "WAITING FOR BITWIG", { w: 128 }); say(ctx, 0, 48, old ? "BITLOCK VERSION" : "ON THE USB-C CABLE", { w: 128 });
}

/* the header while a scene is edited: where the fade stands between A and B, in place of the device */
export function fadeHeader(ctx, tab, fade, right) {
    const x = wide(tab) + 13; header(ctx, tab, "", cut(right.toUpperCase(), 128 - x - 40)); say(ctx, x, 1, "A"); dots(ctx, x + 6, 3, 24, 2); say(ctx, x + 32, 1, "B"); ctx.fillRect(x + 6 + R(fade * 21), 1, 3, 5, 1);
}
