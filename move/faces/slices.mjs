/* The slice page of a Sampler: which step plays which slice, as high as it stands in the sample.
   info: n slices (0: not set yet); at: the slice of each of the 16 steps, 0 without a trig; plain: steps without a lock, which play the slice of the knob;
   held: the step under the finger, -1 none, 16 when it is not among these; slice: the one it plays; head: the step playing now */
const R = Math.round;
function map(c, i, x0, cw, top, bot, numbers) {
    const H = bot - top + 1, h = Math.max(2, Math.min(5, Math.floor(H / i.n))); let raised = -2;
    i.at.forEach((k, st) => {
        const x = R(x0 + st * cw), w = R(x0 + (st + 1) * cw) - x - 1, on = st === i.held; if (st % 4 === 0 && st) c.vdots(x - 1, top, H, 3);
        if (!k) { if (numbers) c.rect(x + (w >> 1), 35, 1, 1); else c.px(x + (w >> 1), bot); return; }
        const y = bot - h + 1 - R((k - 1) / (i.n - 1) * (H - h));
        if (on) c.vdots(x + (w >> 1), y + h, bot - y - h + 1, 2);
        if (i.plain.includes(st)) { for (let a = 0; a < w; a++) for (let b = 0; b < h; b++) c.px(x + a, y + b, a + b & 1 ? 0 : 1); } else c.rect(x, y, w, h);
        if (on) { c.rect(x - 1, y - 1, w + 2, 1); c.rect(x - 1, y + h, w + 2, 1); }
        if (!numbers) return;
        /* two wide numbers side by side would touch: every second one moves up, below its bar or, when that is low, above it */
        const up = k > 9 && i.at[st - 1] > 9 && raised !== st - 1, ny = !up ? 33 : y + h < 26 ? 26 : y - 7; if (up) raised = st;
        if (st === i.head) c.rect(x - 1, ny - 1, w + 2, 7); c.text(x + (k > 9 ? 0 : 2), ny, k, { small: true, c: st === i.head ? 0 : 1 });
    });
}
function draw(c, v, i) {
    if (c.ghost) return;
    if (!i.n) { c.text(0, 11, "NOT SET UP YET", { w: 128 }); c.text(0, 21, "IN BITWIG: USE * SELECT", { w: 128 }); c.text(0, 30, "THEN KNOB 8: COUNT", { w: 128 }); return; }
    if (i.held < 0) return map(c, i, 0, 8, 9, 30, true);
    c.text(0, 9, i.slice, { z: 3, w: 44 }); c.text(0, 30, "OF " + i.n, { w: 44 }); c.vdots(48); map(c, i, 52, 4.75, 10, 37, false);
}
export const slicePicture = { id: "own-slices", at: {}, knows: true, draw };
