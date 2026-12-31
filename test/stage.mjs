// The real Move module with Bitwig's real devices on its screen, for tests and pictures. Devices come from spike/names.
import { readFileSync, writeFileSync } from "node:fs"; import { deflateSync } from "node:zlib"; import { createHash } from "node:crypto";
import { boot, unpack } from "./device.mjs"; import { T, VERSION } from "../move/link.mjs";
export const DEVICES = JSON.parse(readFileSync(new URL("../spike/names/devices.json", import.meta.url)));
/* The Organ's page "Envelope" repeats its drawbars. Bitlock shows its attack and release there (Organ.java); their values are made up */
{ const p = DEVICES.find((d) => d.name === "Organ").pages.find((q) => q.page === "Envelope"); p.knobs = [["Attack", .25, "20.0 ms"], ["Release", .4, "150 ms"]].map(([name, value, shown]) => ({ name, value, shown, origin: 0, steps: -1 })).concat(Array(6).fill(null)); }
/* Polymer and the Grids give each oscillator and filter a page of its own. These devices hold one each, as measured in Bitwig 6.2 */
export const MODULES = JSON.parse(readFileSync(new URL("../spike/names/modules.json", import.meta.url)));
const device = (n) => DEVICES.find((d) => d.file === n), main = device("Polymer").pages[0], pageOf = (m) => ({ page: m.module, knobs: m.knobs }), of = (k) => MODULES.filter((m) => m.kind === k).map(pageOf), module = (n) => MODULES.find((m) => m.module === n);
export const PATCHES = [
    ...MODULES.filter((m) => m.kind === "oscillator" || m.kind === "filter").map((m) => ({ file: "Polymer: " + m.module, name: "Polymer", pages: [main, ...(m.kind === "filter" ? [pageOf(module("Union")), pageOf(m)] : [pageOf(m), pageOf(module("Low-pass MG"))])] })), { file: "Polymer: Scrawl", name: "Polymer", pages: [main, pageOf(module("Low-pass MG"))] },
    /* a waveshaper has no page of its own: these were made by clicking its knobs. A modulator brings its page to any device */
    { file: "Filter+: Saturator", name: "Filter+", pages: [device("Filter+").pages[0], ...MODULES.filter((m) => m.module === "Saturator").map(pageOf), pageOf(module("Vowels"))] }, { file: "Filter+: shapers", name: "Filter+", pages: of("shaper") },
    /* "Convert to Sweep" in Bitwig: the page of Filter+ stays, its filter becomes the second one, after XP */
    { file: "Sweep: converted", name: "Sweep", pages: [device("Filter+").pages[0], ...device("Sweep").pages.slice(1, 3), device("Filter+").pages[1]] },
    /* and on to a Grid, where the pages stay as they are */
    { file: "FX Grid: converted", name: "FX Grid", pages: [device("Filter+").pages[0], ...device("Sweep").pages.slice(1, 3), device("Filter+").pages[1]] },
    { file: "FX Grid: from Filter+", name: "FX Grid", pages: device("Filter+").pages }, { file: "FX Grid: from Sweep", name: "FX Grid", pages: device("Sweep").pages }, { file: "Delay+: modulators", name: "Delay+", pages: of("modulator") },
    { file: "Poly Grid: all", name: "Poly Grid", pages: MODULES.filter((m) => m.kind !== "modulator" && m.kind !== "shaper").map(pageOf) }];
/* which oscillator and which filter a Polymer has, or which shaper and filters a Filter+ or Sweep (Modules.java) */
const kinds = (k) => MODULES.filter((m) => m.kind === k).map((m) => m.module), parts = (pages) => { const f = pages.map((p) => p.page).filter((p) => kinds("filter").includes(p)).slice(0, 2); return f.length ? [pages.find((p) => kinds("oscillator").includes(p.page) || p.page === "Saturator")?.page ?? "", ...f] : []; };
export { parts };
let clock = 1e6; Date.now = () => clock;
/* what Bitwig's side sends: plain letters, cut to length (BitlockExtension.ascii) */
const VOWELS = Object.fromEntries("ɪ I|ʏ Y|ɨ i-|ʉ u-|ɯ uu|ø oe|ɘ e-|ɵ o-|ɣ ov|ɤ ov|ə uh|ɛ eh|œ oeh|ɜ er|ɞ or|ʌ ah|ɔ aw|æ ae|ɐ ar|Œ OE|ɶ OE|ɑ aa|ɒ ao".split("|").map((x) => x.split(" ")));
export const ascii = (s, max) => [...String(VOWELS[s] ?? s).replace(/ß/g, "ss").normalize("NFD").replace(/\p{M}/gu, "")].map((c) => c >= " " && c < "\x7f" ? c : "?").join("").slice(0, max);
const bytes = (s) => [...Buffer.from(s)], w = (v) => [v >> 7, v & 127], to14 = (x) => Math.round(Math.max(0, Math.min(1, x)) * 16383), amount = (a) => 8192 + Math.round(a * 8191);
export async function stage() {
    let sent = [], seq = 0; const dev = await boot((p) => { sent.push(unpack(p)); return true; });
    const sx = (t, ...d) => dev.feed([0xf0, 0x7d, 0x42, 0x4c, t, ...d, 0xf7]), state = (t, i, ...d) => sx(t, seq++ & 127, i, ...d);
    const run = (ms = 40) => { for (let i = 0; i < ms; i += 10) { clock += 10; dev.tick(); if (sent.at(-1)?.[4] === T.PING) sx(T.PONG, seq - 1 & 127); } };
    run(); const h = sent[0]; sx(T.WELCOME, VERSION, h[6], h[7]);
    state(T.TRACK, 0, 5, 0, 60, 127, ...bytes("Bass")); state(T.TRACK, 1, 1, 0, 60, 127, ...bytes("Lead")); state(T.TRANSPORT, 0, 0, ...w(1240), 0); state(T.CLIP, 0, 1, 16, 1); state(T.STEPS, 0, ...Array(16).fill(0));
    let at = null;
    const param = (k, q, v = q.value) => {
        const n = q.steps > 1 && q.steps < 128 ? q.steps : 0, text = ascii(q.options ? q.options[Math.round(v * (q.options.length - 1))] : q.shown, 16);
        state(T.PARAM, k, 1, n, ...w(to14(v)), text.length, ...bytes(text), ...bytes(ascii(q.name, 24)));
        const o = n && q.options && q.options.length === n ? q.options.map((x) => ascii(x, 12)).join("\n") : ""; state(T.OPTIONS, k, ...bytes(o.length <= 140 ? o : ""));
    };
    const s = {
        dev, T, state, sx, run, w, amount, param, bytes, to14, sent: () => { const r = sent; sent = []; return r; },
        /* page: its number in the device, or a page made up for the test; name: what the device is called */
        show(device, page, { values = [], name = device.name ?? device.file, reach = false } = {}) {
            const list = device.pages ?? [], p = typeof page === "number" ? list[page] : page, n = Math.max(1, list.length), title = ascii(name, 24); at = p;
            state(T.PAGE, 0, typeof page === "number" ? page : 0, 2, 0, n, 7, 1, title.length, ...bytes(title), ...bytes(ascii(p?.page ?? "", 24)));
            for (let k = 0; k < 8; k++) { const q = p?.knobs[k]; if (q) param(k, q, values[k] ?? q.value); else { state(T.PARAM, k, 0); state(T.OPTIONS, k); } }
            if (!device.layers) state(T.INSIDE, 0, 0, ...bytes(parts(list).join("\n"))); state(T.SYNCED, 0); run();
        },
        hold(step, locks = {}) {   /* locks: knob -> value on that step; null lets go */
            if (step === null) { for (let i = 16; i < 32; i++) dev.in(0x80, i, 0); return run(400); }
            dev.in(0x90, 15 + step, 100); const f = [0, 0]; for (const k in locks) f[Math.floor(k / 7)] |= 1 << k % 7;
            state(T.HELD, 0, step - 1, 1, 48, 0, 0, 0, 100, 0, 100, 100, 0, 50, 1, 0, 100, 64, 0, 64, 50, 0, 100, 0, 100, 0, 1, 0, 1, 0, 100, 0, 100);
            state(T.HELD_LOCKS, 0, step - 1, dev.page ?? 0, ...f, ...Array.from({ length: 8 }, (_, k) => w(k in locks ? amount(locks[k] - (at?.knobs[k]?.value ?? 0)) : 8192)).flat()); run(300);
        },
        rack(items, view = 0, title = "") { state(T.RACK, 0, view, view, items.length, 0, ...bytes(title)); items.forEach(([n, f, x], i) => state(T.RACK, i + 1, n, f, ...bytes(x))); run(); },
        touch(k) { dev.in(0x90, k, 127); run(); }, release(k) { dev.in(0x80, k, 0); run(1300); },
        shot: () => dev.px.slice(),
    };
    return s;
}
/* what Bitwig says of the steps in the mode MONO. "60" a note, then a accent, s short, + several, r3 three hits; "^60" tied, "-60" held, "." empty */
export function steps(text) {
    const f = [], n = [], h = []; for (let t of text.split(" ").filter(Boolean)) {
        if (t === ".") { f.push(0); n.push(0); h.push(0); continue; } if (t[0] === "-") { f.push(16); n.push(+t.slice(1)); h.push(0); continue; }
        const g = /^(\^?)(\d+)(a?)(s?)(\+?)(?:r(\d))?$/.exec(t); f.push(1 | (g[1] ? 16 : 0) | (g[3] ? 8 : 0) | (g[4] ? 32 : 0) | (g[5] ? 64 : 0)); n.push(+g[2]); h.push(+(g[6] ?? 1));
    }
    while (f.length < 16) { f.push(0); n.push(0); h.push(0); } return [...f, ...n, ...h];
}
export const hash = (px) => createHash("sha1").update(px).digest("base64url").slice(0, 10);
/* a sheet of screens as a PNG */
export function sheet(file, shots, cols = 4, Z = 3) {
    const gw = 128 * Z + 12, gh = 64 * Z + 12, W = cols * gw + 12, H = Math.ceil(shots.length / cols) * gh + 12, img = Buffer.alloc((W + 1) * H, 90); for (let y = 0; y < H; y++) img[y * (W + 1)] = 0;
    shots.forEach((b, n) => { const ox = 13 + n % cols * gw, oy = 12 + Math.floor(n / cols) * gh; for (let y = 0; y < 64 * Z; y++) for (let x = 0; x < 128 * Z; x++) img[(oy + y) * (W + 1) + ox + x] = b[Math.floor(y / Z) * 128 + Math.floor(x / Z)] ? 240 : 6; });
    const table = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n >>> 0; }), crc = (b) => { let c = ~0; for (const x of b) c = table[(c ^ x) & 255] ^ c >>> 8; return ~c >>> 0; };
    const chunk = (t, d) => { const l = Buffer.alloc(4), q = Buffer.concat([Buffer.from(t), d]), e = Buffer.alloc(4); l.writeUInt32BE(d.length); e.writeUInt32BE(crc(q)); return Buffer.concat([l, q, e]); }, head = Buffer.alloc(13); head.writeUInt32BE(W, 0); head.writeUInt32BE(H, 4); head[8] = 8;
    writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", deflateSync(img)), chunk("IEND", Buffer.alloc(0))]));
}
