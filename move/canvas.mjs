/* The picture area, rows 9-38 of the screen. Each column is one number with a bit per row, so filling is cheap; what goes to
   the display is a short list of rectangles, kept until the picture changes. */
import { fontPrint4x5, fontWidth4x5 } from "/data/UserData/schwung/shared/param_pages/font4x5.mjs";
import { fontPrint5x3, fontWidth5x3 } from "/data/UserData/schwung/shared/param_pages/font5x3.mjs";
export const W = 128, TOP = 10, BOT = 37, MID = 23.5, TAU = Math.PI * 2;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), frac = (x) => x - Math.floor(x);
export const noise = (i) => { let h = Math.imul(i | 0, 0x9e3779b1); h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b); return ((h ^ h >>> 13) >>> 0) / 4294967296; };
const Y0 = 9, ROWS = 30, R = Math.round, span = (y, h) => { const a = Math.max(0, y - Y0), b = Math.min(ROWS, y - Y0 + h); return b > a ? ((1 << b - a) - 1) << a : 0; };
const EVEN = 0x2aaaaaaa;   /* rows 10, 12, ... 38 */

export class Canvas {
    constructor() { this.ink = new Int32Array(W); this.mass = new Int32Array(W); this.ghost = false; this.fillRect = (x, y, w, h, c) => this.rect(x, y, w, h, c); }
    clear() { this.ink.fill(0); this.mass.fill(0); this.ghost = false; }
    rect(x, y, w, h, c = 1) {
        x = R(x); y = R(y); w = R(w); const m = span(y, R(h)); if (!m) return;
        for (let i = Math.max(0, x), e = Math.min(W, x + w); i < e; i++) if (c) this.ink[i] |= m; else { this.ink[i] &= ~m; this.mass[i] &= ~m; }
    }
    px(x, y, c = 1) { x = R(x); y = R(y) - Y0; if (x < 0 || x >= W || y < 0 || y >= ROWS) return; if (c) this.ink[x] |= 1 << y; else { this.ink[x] &= ~(1 << y); this.mass[x] &= ~(1 << y); } }
    round(x, y, w, h, c = 1) { x = R(x); y = R(y); w = R(w); h = R(h); this.rect(x + 1, y, w - 2, h, c); this.rect(x, y + 1, 1, h - 2, c); this.rect(x + w - 1, y + 1, 1, h - 2, c); }
    box(x, y, w, h) { x = R(x); y = R(y); w = R(w); h = R(h); this.round(x, y, w, h); this.rect(x + 1, y + 1, w - 2, h - 2, 0); }
    dots(x, y, n, gap = 4) { for (let i = 0; i < n; i += gap) this.px(x + i, y); }
    vdots(x, y = TOP, n = 28, gap = 3) { for (let i = 0; i < n; i += gap) this.px(x, y + i); }
    /* grey: every other row of every other column (dense: of every column), from row a to row b */
    grey(x, a, b, dense = false) { x = R(x); if (x < 0 || x >= W || x & 1 && !dense) return; const lo = R(Math.min(a, b)); this.mass[x] |= span(lo, R(Math.max(a, b)) - lo + 1) & EVEN; }
    greyBox(x, y, w, h, dense) { for (let i = 0; i < w; i++) this.grey(x + i, y, y + h - 1, dense); }
    line(x0, y0, x1, y1, gap = 1, c = 1) { const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))); for (let i = 0; i <= n; i += gap) this.px(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, c); }
    ring(cx, cy, r, gap = 1, ry = r) { const n = Math.ceil(r * 7); for (let i = 0; i < n; i += gap) this.px(cx + r * Math.cos(i / n * TAU), cy + ry * Math.sin(i / n * TAU)); }
    disc(cx, cy, r, c = 1) { for (let x = -r; x <= r; x++) { const h = Math.floor(Math.sqrt(Math.max(0, r * r + r * .6 - x * x))); this.rect(cx + x, cy - h, 1, 2 * h + 1, c); } }
    /* f(0..1) is a row. Under a lock the normal sound is drawn first with ghost on: dots, and no grey down to the floor */
    curve(x0, x1, f, floor = null) {
        let p = null; const n = Math.max(1, x1 - x0);
        for (let x = x0; x <= x1; x++) {
            const y = R(clamp(f((x - x0) / n), Y0, 38));
            if (this.ghost) { if (x % 3 === 0) this.px(x, y); continue; }
            if (floor !== null) this.grey(x, y, floor);
            if (p === null || Math.abs(p - y) < 2) this.px(x, y); else if (p < y) this.rect(x, p + 1, 1, y - p); else this.rect(x, y, 1, p - y);
            p = y;
        }
    }
    dotted(x0, x1, f) { const g = this.ghost; this.ghost = true; this.curve(x0, x1, f); this.ghost = g; }
    /* o: c colour, small font, z times as large, w to centre in */
    text(x, y, t, o = {}) {
        t = String(t).toUpperCase(); const z = o.z ?? 1, wide = (o.small ? fontWidth5x3 : fontWidth4x5)(t) * z; if (o.w) x = R(x) + Math.max(0, o.w - wide >> 1);
        (o.small ? fontPrint5x3 : fontPrint4x5)({ fillRect: (a, b, w, h) => this.rect(x + a * z, y + b * z, w * z, h * z, o.c ?? 1) }, 0, 0, t, 1); return x + wide;
    }
    /* ends at the right edge */
    right(y, t) { if (t) this.text(W - fontWidth4x5(t), y, t); }
    /* rectangles as x, y, w, h, colour */
    strokes() {
        const out = []; let lo = W, hi = -1, rows = 0;
        for (let x = 0; x < W; x++) { const m = this.mass[x]; if (m) { rows |= m; if (x < lo) lo = x; hi = x; } }
        if (rows) {   /* whole columns, then every other row is taken out again: far fewer strokes than dots */
            columns(out, (x) => { const m = this.mass[x]; return m | m << 1 & m >> 1; }, lo, hi);
            const a = 31 - Math.clz32(rows & -rows), b = 31 - Math.clz32(rows); for (let r = a + 1; r < b; r += 2) out.push(lo, Y0 + r, hi - lo + 1, 1, 0);
        }
        columns(out, (x) => this.ink[x], 0, W - 1); return out;
    }
}
/* upright runs, joined sideways while neighbours are alike */
function columns(out, get, from, to) {
    let open = [];
    for (let x = from; x <= to + 1; x++) {
        let m = x > to ? 0 : get(x); const next = [];
        while (m) { const y = 31 - Math.clz32(m & -m), n = 31 - Math.clz32(~(m >>> y) & -~(m >>> y)); m &= ~(((1 << n) - 1) << y); const k = open.findIndex((o) => o[1] === y && o[2] === n); next.push(k < 0 ? [x, y, n] : open.splice(k, 1)[0]); }
        for (const [a, y, n] of open) out.push(a, Y0 + y, x - a, n, 1);
        open = next;
    }
}
