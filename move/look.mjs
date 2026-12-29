/* How Bitlock's screens look: the header with its tab, and a sound page with one picture above eight names. */
import { drawHeader, drawBankBar, drawLabelCell } from "/data/UserData/schwung/shared/param_pages/render_page_movy.mjs";
import { fontPrint4x5, fontWidth4x5 } from "/data/UserData/schwung/shared/param_pages/font4x5.mjs";
import { Canvas } from "./canvas.mjs"; import { drawIcon } from "./icons.mjs";

const fit = (t, w) => { t = t.trim(); while (t && fontWidth4x5(t) > w) t = t.slice(0, -1); return t; };
/* a filled tab with a slanted edge, a name beside it and one on the right; the middle one gives way */
export function header(ctx, tab, name = "", right = "") {
    tab = fit(tab.toUpperCase(), 118); const w = tab ? fontWidth4x5(tab) + 5 : 0;
    if (tab) { ctx.fillRect(0, 0, w, 7, 1); ctx.fillRect(w, 0, 1, 5, 1); ctx.fillRect(w + 1, 0, 1, 3, 1); fontPrint4x5(ctx, 2, 1, tab, 0); }
    const x = w + 5; right = fit(right.toUpperCase(), name ? Math.max(56, 118 - x - fontWidth4x5(name.toUpperCase())) : 123 - x);
    const r = right ? fontWidth4x5(right) : 0; name = fit(name.toUpperCase(), 120 - x - r);
    if (name) fontPrint4x5(ctx, x, 1, name, 1); if (r) fontPrint4x5(ctx, 127 - r, 1, right, 1);
}
/* a knob under the finger takes the whole header: full name and value */
export const touchHeader = (ctx, name, value) => drawHeader(ctx, name, value, true);

const canvas = new Canvas(); let drawnFor = "", strokes = [];
/* The picture is drawn again only when a value moved by more than a pixel would show. base: the normal sound, dotted under a lock */
function picture(ctx, face, now, base, info) {
    const at = face.at, read = (l) => { const v = {}; for (const r in at) v[r] = l[at[r]]; return v; };
    let id = face.id + (base ? "L" : "") + (face.knows ? JSON.stringify(info) : ""); for (const r in at) id += "," + now[at[r]] + (base ? "/" + base[at[r]] : "");
    if (id !== drawnFor) {
        canvas.clear(); if (base) { canvas.ghost = true; face.draw(canvas, read(base), info); canvas.ghost = false; }
        face.draw(canvas, read(now), info); strokes = canvas.strokes(); drawnFor = id;
    }
    for (let i = 0; i < strokes.length; i += 5) ctx.fillRect(strokes[i], strokes[i + 1], strokes[i + 2], strokes[i + 3], strokes[i + 4]);
}
const ROW = { x0: 0, cellW: 32 }, WIDE = { x0: 0, cellW: 16 }, fine = (v) => Math.round(Math.max(0, Math.min(1, v)) * 250) / 250;
/* what fits over a touched knob: its value, or the short form of it */
const cell = (k) => { const v = k.value.toUpperCase(); return fit(k.below && fontWidth4x5(v) > 30 ? k.below.toUpperCase() : v, 30); };
/* info: what a picture can show beside its knobs. ghost: show base as dots, normally when a knob is locked. values: at most four knobs, with what they are set to below them. knobs: eight of { label, value, now, base, locked, from (where its line starts), live, marked } or null. value: as text; now and base: 0 to 1 */
export function picturePage(ctx, { face, knobs, touched, index, count, groups, info, ghost, values }) {
    drawBankBar(ctx, index, count, groups);
    const now = knobs.map((k) => k ? fine(k.now) : 0); picture(ctx, face, now, ghost ?? knobs.some((k) => k?.locked) ? knobs.map((k) => k ? fine(k.base) : 0) : null, info);
    knobs.forEach((k, i) => {
        const wide = face.wide, col = wide ? i : i & 3, x = col * (wide ? 16 : 32) + (wide ? 1 : 2), y = wide ? 43 : i < 4 ? 39 : 47, w = wide ? 13 : 28;
        if (!k && values && i > 3) { const t = knobs[i - 4] ? fit((knobs[i - 4].below ?? knobs[i - 4].value).toUpperCase(), 31) : ""; fontPrint4x5(ctx, x + (w - fontWidth4x5(t) >> 1), y + 1, t, 1); return; }
        if (!k) { for (let d = 0; d < 3; d++) ctx.fillRect(x + (w >> 1) - 4 + d * 3, y + 3, 1, 1, 1); return; }
        const held = i === touched, from = k.from, a = Math.round(Math.min(from, now[i]) * w), b = Math.round(Math.max(from, now[i]) * w);
        drawLabelCell(ctx, wide ? WIDE : ROW, col, y, wide ? face.wide[i] ?? k.label : k.label, wide ? "" : cell(k), held && !wide, held || k.locked, k.live, k.marked);
        for (let d = 0; d < w; d += 3) ctx.fillRect(x + d, y + 7, 1, 1, 1); ctx.fillRect(x + a, y + 7, Math.max(1, b - a), 1, 1);
    });
}
/* a page without a single knob: what the device is, and why there is nothing to turn */
export function emptyPage(ctx, { icon, index, count, groups, note = "NO KNOBS ON THIS PAGE" }) {
    drawBankBar(ctx, index, count, groups); drawIcon(ctx, 53, 13, icon, 1, 2); small(ctx, 43, note);
}
const small = (ctx, y, t) => fontPrint4x5(ctx, Math.max(0, 128 - fontWidth4x5(t) >> 1), y, t, 1);
/* the devices in the order the sound runs. items: { icon, name, note, off (striped), inside (an arrow below), add (a dotted box), mark (a word in place of the icon) }; the chosen one is solid and has its name below.
   apart: things to choose from, not one after the other */
export function chainPage(ctx, items, chosen, apart = false) {
    const top = Math.max(0, Math.min(chosen - 3, items.length - 6)), seen = items.slice(top, top + 6), dots = (x, y, n, up) => { for (let i = 0; i < n; i += 3) ctx.fillRect(up ? x : x + i, up ? y + i : y, 1, 1, 1); };
    seen.forEach((d, i) => {
        const x = (apart ? 65 - seen.length * 21 / 2 | 0 : 2) + i * 21, on = top + i === chosen, y = 10;
        if (on) { ctx.fillRect(x + 1, y, 16, 19, 1); ctx.fillRect(x, y + 1, 18, 17, 1); }
        else if (d.add) { dots(x, y, 18); dots(x, y + 18, 18); dots(x, y, 19, true); dots(x + 17, y, 19, true); }
        else { ctx.fillRect(x + 1, y, 16, 1, 1); ctx.fillRect(x + 1, y + 18, 16, 1, 1); ctx.fillRect(x, y + 1, 1, 17, 1); ctx.fillRect(x + 17, y + 1, 1, 17, 1); }
        if (d.mark) fontPrint4x5(ctx, x + (18 - fontWidth4x5(d.mark) >> 1), y + 7, d.mark, on ? 0 : 1); else drawIcon(ctx, x + 3, y + 4, d.icon, on ? 0 : 1); if (d.off) for (let r = y + 3; r < y + 17; r += 2) ctx.fillRect(x + 2, r, 14, 1, on ? 1 : 0);
        if (d.inside) { ctx.fillRect(x + 6, y + 20, 6, 1, 1); ctx.fillRect(x + 7, y + 21, 4, 1, 1); ctx.fillRect(x + 8, y + 22, 2, 1, 1); }
        if (i && !apart && !d.add && !seen[i - 1].add) ctx.fillRect(x - 3, y + 9, 3, 1, 1);
    });
    if (top) dots(0, 16, 9, true); if (top + 6 < items.length) dots(127, 16, 9, true);
    const d = items[chosen]; if (!d) return; const name = d.name.toUpperCase(), z = fontWidth4x5(name) * 2 <= 126 ? 2 : 1;
    fontPrint4x5({ fillRect: (a, b, w, h, c) => ctx.fillRect(a * z, b * z, w * z, h * z, c) }, (128 / z - fontWidth4x5(name)) >> 1, z > 1 ? 17 : 36, name, 1); small(ctx, 47, d.note);
}
