// Pictures for the manual, made by Bitlock itself: its screens as small PNGs, and the lights of pads, steps and buttons as colours.
import { readFileSync } from "node:fs"; import { deflateSync } from "node:zlib";
import { stage, DEVICES, PATCHES, steps as lineOf } from "../test/stage.mjs"; import { own, CC } from "../test/own.mjs"; import { scaleValues } from "../test/scales.mjs"; import { V } from "../move/link.mjs";

/* 128 x 64 dots, or w x h, one bit each */
const table = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n >>> 0; });
const crc = (b) => { let c = ~0; for (const x of b) c = table[(c ^ x) & 255] ^ c >>> 8; return ~c >>> 0; };
const chunk = (t, d) => { const l = Buffer.alloc(4), e = Buffer.alloc(4), q = Buffer.concat([Buffer.from(t), d]); l.writeUInt32BE(d.length); e.writeUInt32BE(crc(q)); return Buffer.concat([l, q, e]); };
export function png(px, w = 128, h = 64) {
    const row = 1 + Math.ceil(w / 8), img = Buffer.alloc(row * h), head = Buffer.from([0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0]); head.writeUInt32BE(w); head.writeUInt32BE(h, 4);
    px.forEach((v, i) => { const x = i % w; if (v) img[Math.floor(i / w) * row + 1 + (x >> 3)] |= 128 >> (x & 7); });
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", deflateSync(img, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}
/* the colours of Move's lights, from the table in Schwung's constants. A light is brighter than its number says, and grey is what the eye sees */
const HEX = {}; for (const m of readFileSync(new URL("../../schwung/src/shared/constants.mjs", import.meta.url), "utf8").matchAll(/(\d+)(?: :)? +#([0-9A-F]{6})/g)) HEX[m[1]] ??= m[2];
export function led(i) {
    if (!i || i === 124) return "#262626"; if (i === 119) return "#5c5c5c"; if (i === 118) return "#9a9a9a";
    const c = [0, 2, 4].map((k) => parseInt(HEX[i].slice(k, k + 2), 16)), f = i > 64 && i < 117 ? 1.35 : 255 / Math.max(...c); return "#" + c.map((v) => Math.min(255, Math.round(v * f)).toString(16).padStart(2, "0")).join("");
}

export async function shoot() {
    const screens = {}, looks = {}; { const s = await stage(); own(s, (n) => { screens[n] = s.shot(); }); }
    const s = await stage(), { dev, state, T, run, w, bytes } = s, press = (c) => { dev.in(0xb0, c, 127); run(); }, let_ = (c) => { dev.in(0xb0, c, 0); run(); }, value = (id, v) => state(T.VALUE, id, ...w(v));
    const keep = (name) => { run(300); screens[name] = s.shot(); looks[name] = { pads: Array.from({ length: 32 }, (_, p) => led(dev.leds[68 + p])), steps: Array.from({ length: 16 }, (_, i) => led(dev.leds[16 + i])), rows: [43, 42, 41, 40].map((c) => led(dev.ccs[c])), cc: { ...dev.ccs } }; };
    const RGB = [[127, 20, 10], [127, 60, 0], [127, 110, 0], [0, 80, 127], [90, 0, 127], [0, 127, 90], [127, 0, 70], [40, 127, 0]], NAMES = ["Kick", "Snare", "Hats", "Bass", "Keys", "Pad", "Lead", "Vox", "FX", "Perc"];
    NAMES.forEach((n, i) => state(T.TRACK, i, 1 | (i === 5 ? 2 : 0) | (i === 3 ? 4 : 0), ...RGB[i % 8], ...bytes(n)));
    const trigs = (...f) => state(T.STEPS, 0, ...f); state(T.CLIP, 0, 1, 16, 1); trigs(1, 0, 0, 3, 0, 0, 3, 0, 1, 0, 0, 1, 0, 0, 1, 0);
    const poly = DEVICES.find((d) => d.file === "Polysynth"), filter = poly.pages.findIndex((p) => p.page === "FILTER"); s.show(poly, filter); dev.page = filter;
    value(V.MODE, 2); for (const [id, v, t] of scaleValues("Minor", 9)) state(T.VALUE, id, ...w(v), ...bytes(t)); keep("sound"); keep("keys");
    s.touch(0); keep("which steps"); s.release(0);
    s.hold(7, { 0: .85, 1: .7 }); keep("lock"); s.hold(null);
    state(T.TRANSPORT, 0, 1, ...w(1240), 0); state(T.HEAD, 0, 4); keep("playing"); state(T.HEAD, 0, 127); state(T.TRANSPORT, 0, 0, ...w(1240), 0);
    press(CC.LOOP); keep("loop"); let_(CC.LOOP);
    press(CC.SHIFT); keep("shift"); looks.shift.icons = Array.from({ length: 16 }, (_, i) => dev.ccs[16 + i] > 0); let_(CC.SHIFT);
    value(V.MODE, 3); keep("chord");
    value(V.MODE, 5); value(V.SWITCHES, 8192 | 0b111); keep("build"); const pad = (p, name) => { dev.in(0x90, 68 + p, 90); keep(name); dev.in(0x80, 68 + p, 0); run(2200); }; pad(0, "build played"); pad(19, "build switch"); value(V.SWITCHES, 8192 | 0b111);
    value(V.MODE, 6); const mine = (q, ...l) => state(T.CHORDS, q, ...[0, 1, 2, 3].flatMap((i) => [(l[i] ?? []).length, ...(l[i] ?? [])]));
    mine(0, [45, 52, 57, 60], [41, 48, 57, 60], [48, 52, 55, 64], [43, 50, 55, 59]); mine(1, [50, 53, 57, 60], [40, 52, 55, 62], [45, 52, 59, 60, 64], []); run(); pad(0, "own played"); keep("own"); pad(22, "own key");
    value(V.MODE, 7); state(T.STEPS, 0, ...lineOf("45a -45 57 ^60 . 45s 45s 64ar3 -64 ^62 60 . 48a ^50 ^52 57r2")); run(2600); keep("mono"); trigs(1, 0, 0, 3, 0, 0, 3, 0, 1, 0, 0, 1, 0, 0, 1, 0); run();
    value(V.MODE, 1); state(T.DRUMS, 0, 1, 36, 38, 3, 3, 3, 1, 1, 1, 1, 3, 1, 1, 0, 0, 0, 0, 0, 0, ...bytes("Snare")); keep("drum"); state(T.DRUMS, 0, 0, 36, 36, ...Array(16).fill(0));
    /* the rhythm of Trigger mode with three pads held */
    value(V.MODE, 4); { const on = [0, 3, 6, 10, 12], b = Array(10).fill(0); on.forEach((x) => b[Math.floor(x / 7)] |= 1 << x % 7); state(T.TRIGGERS, 0, 16, ...b); } run(); for (const p of [8, 11, 14]) dev.in(0x90, 68 + p, 90); keep("trigger"); for (const p of [8, 11, 14]) dev.in(0x80, 68 + p, 0); run(2200); value(V.MODE, 2);
    state(T.PATTERNS, 0, 2, 5, 9, 1, 11, 9, 1, 9, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0); state(T.TRANSPORT, 0, 1, ...w(1240), 0); press(CC.MENU);
    const clips = (r, t, ...f) => state(T.CLIPS, r, t, ...Array.from({ length: 16 }, (_, i) => f[i] ?? 0)); clips(0, 0, 1, 1, 3, 1, 1, 5); clips(1, 1, 1, 3, 1, 0, 1, 1); clips(2, 2, 0, 1, 3, 1, 0, 5); clips(3, 3, 1, 1, 3, 1, 1, 5); keep("clips"); let_(CC.MENU); state(T.TRANSPORT, 0, 0, ...w(1240), 0);
    press(CC.SHIFT); press(CC.MENU); let_(CC.SHIFT); keep("tracks"); let_(CC.MENU);
    press(CC.SHIFT); dev.in(0x90, 16, 100); dev.in(0x80, 16, 0); let_(CC.SHIFT); state(T.MIXER, 16, 0, 4, ...bytes("Volume")); NAMES.forEach((n, i) => state(T.MIXER, i, 0, 9 | (i === 1 ? 2 : 0) | (i === 3 ? 4 : 0), ...w(12000), ...bytes("0 dB"))); keep("mixer");
    /* the letters of the browser's search */
    press(CC.BACK); let_(CC.BACK); state(T.BROWSER, 0, 1, 0, 0, 4, 0, 0, 1, 0); state(T.BROWSER, 12, 1); press(CC.MENU); let_(CC.MENU); keep("search"); state(T.BROWSER, 0, 0, 0, 0, 0, 0, 0, 0, 0); run(900);
    /* the quick start: one track, steps 1, 4, 7 and 9, in A minor */
    trigs(1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0); press(CC.LOOP); keep("start steps"); let_(CC.LOOP);
    const hold = (notes, chance = 100) => { dev.in(0x90, 22, 100); state(T.HELD, 0, 6, notes.length, ...notes, ...Array(4 - notes.length).fill(0), 100, ...w(100), chance, 0, 50, 1, ...w(100), 64, 0, 100, 50, ...w(100), ...w(100), 0, 1, ...w(1), ...w(100), ...w(100)); state(T.HELD_LOCKS, 0, 6, filter, 0, 0, ...Array(8).fill(w(8192)).flat()); run(300); }, go = () => { dev.in(0x80, 22, 0); run(700); };
    hold([45, 52]); keep("start notes"); go(); hold([45, 52], 35); press(3); let_(3); s.touch(2); keep("start chance"); s.release(2); go();
    state(T.PATTERNS, 0, 0, 1, 11, 9, ...Array(14).fill(0)); state(T.TRANSPORT, 0, 1, ...w(1240), 0); press(CC.MENU); clips(0, 0); clips(1, 1); clips(2, 2); clips(3, 3, 3, 5); keep("start patterns"); let_(CC.MENU);
    /* Polymer and its modules, on a Move of their own */
    const p = await stage(), all = PATCHES.at(-1).pages, module = (n) => all.findIndex((x) => x.page === n), take = (name, pages, i, values, file = "Polymer") => { p.show({ file, pages }, i, { values }); p.run(300); screens["module/" + name] = p.shot(); };
    take("polymer", [PATCHES[0].pages[0], all[module("Wavetable")], all[module("Rasp")]], 0); take("wavetable", all, module("Wavetable"), [.55, .5, .5, 0, .5, .25, .5, .5]); take("vowels", all, module("Vowels"), [.5, .6, .5, .5, .25, 23 / 26, 0, .3462]);
    const sweep = DEVICES.find((d) => d.file === "Sweep").pages, shapers = PATCHES.find((d) => d.file === "Filter+: shapers").pages; take("sweep", sweep, 0, [.5, 0, 1], "Sweep"); take("heat", [{ ...shapers.find((x) => x.page === "Heat"), page: "Page 2" }], 0, [.3], "Filter+");
    return { screens, looks };
}
