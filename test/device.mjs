// Runs the real Move module on the Mac: real shared code, fake hardware calls.
import { createRequire } from "node:module"; import { fileURLToPath, pathToFileURL } from "node:url"; import { mkdtempSync } from "node:fs"; import { tmpdir } from "node:os"; import { join } from "node:path";
const here = (f) => fileURLToPath(new URL(f, import.meta.url));
const { build } = createRequire(here("../../schwung-movy/package.json"))("esbuild");
export async function boot(sendExternal) {
    const out = join(mkdtempSync(join(tmpdir(), "bitlock-")), "ui.mjs");
    await build({ entryPoints: [here("../move/main.mjs")], bundle: true, format: "esm", outfile: out, plugins: [{ name: "shared", setup(b) { b.onResolve({ filter: /^\/data\/UserData\/schwung\/shared\// }, (a) => ({ path: here("../../schwung/src/shared/" + a.path.slice(29)) })); } }] });
    const px = new Uint8Array(8192), leds = {}, ccs = {}, dev = { leds, ccs, px, ledCount: 0, maxPerTick: 0, strokes: 0, said: [] };   /* strokes: fill_rect calls since the screen was cleared; said: what went to the screen reader, which is on in every test */
    Object.assign(globalThis, {
        clear_screen: () => { px.fill(0); dev.strokes = 0; }, print() {}, text_width: (t) => t.length * 6,
        fill_rect(x, y, w, h, c) { dev.strokes++; for (let j = Math.max(0, y); j < Math.min(64, y + h); j++) for (let i = Math.max(0, x); i < Math.min(128, x + w); i++) px[j * 128 + i] = c; },
        move_midi_internal_send(p) { dev.ledCount++; (p[1] === 0x90 ? leds : ccs)[p[2]] = p[3]; return true; },
        move_midi_external_send: (p) => sendExternal(p),
        host_send_screenreader: (t) => { dev.said.push(t); },
    });
    await import(pathToFileURL(out)); globalThis.init();
    dev.tick = () => { dev.ledCount = 0; globalThis.tick(); dev.maxPerTick = Math.max(dev.maxPerTick, dev.ledCount); };
    dev.feed = (b) => { for (let i = 0; i < b.length; i += 3) globalThis.onMidiMessageExternal([b[i], b[i + 1] ?? 0, b[i + 2] ?? 0]); };
    dev.in = (a, b, c) => globalThis.onMidiMessageInternal([a, b, c]);
    dev.shot = () => { let s = ""; for (let y = 0; y < 64; y += 2) { for (let x = 0; x < 128; x++) s += " ▀▄█"[px[y * 128 + x] + 2 * px[(y + 1) * 128 + x]]; s += "\n"; } return s; };
    return dev;
}
export const unpack = (p) => { const b = []; for (let i = 0; i < p.length; i += 4) { const c = p[i] & 15; b.push(...p.slice(i + 1, i + 1 + (c === 4 || c > 7 ? 3 : c - 4))); } return b; };
