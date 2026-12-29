// The Move module on its own: connection screen, lights, pads.
import assert from "node:assert"; import { boot, unpack } from "./device.mjs"; import { T, VERSION } from "../move/link.mjs";
let sent = [], jam = false; const dev = await boot((p) => { if (jam) return false; sent.push(unpack(p)); return true; });
const sx = (t, ...d) => dev.feed([0xf0, 0x7d, 0x42, 0x4c, t, ...d, 0xf7]), ticks = (n) => { for (let i = 0; i < n; i++) dev.tick(); };
const ok = (n, f) => { f(); console.log("ok  " + n); };
ticks(30);
ok("says hello, stays dark", () => { assert.equal(sent[0][4], T.HELLO); assert(Object.values(dev.leds).every((c) => c === 0)); });
ok("pads are silent before connecting", () => { sent = []; dev.in(0x90, 68, 100); dev.in(0x80, 68, 0); assert.equal(sent.length, 0); sent = []; });
const wait = dev.shot(); await new Promise((r) => setTimeout(r, 1050)); dev.tick(); const h = sent.at(-1);
sx(T.WELCOME, VERSION, h[6], h[7]); sx(T.TRACK, 0, 0, 1, 127, 0, 0, ...Buffer.from("Drums")); sx(T.TRACK, 1, 1, 5, 0, 0, 127, ...Buffer.from("Bass")); sx(T.TRANSPORT, 2, 0, 1, 9, 96); sx(T.CLIP, 3, 0, 1, 16, 1); sx(T.SYNCED, 4, 0); ticks(30); await new Promise((r) => setTimeout(r, 50)); ticks(1);
ok("shows tracks", () => { assert.notEqual(dev.shot(), wait); assert.equal(dev.ccs[43], 1); assert.equal(dev.ccs[42], 120); assert.equal(dev.leds[68], 17); });
ok("lights are paced", () => assert(dev.maxPerTick <= 12, "" + dev.maxPerTick));
ok("pad plays, octave change keeps its note-off", () => { sent = []; dev.in(0x90, 70, 99); dev.in(0xb0, 55, 127); dev.in(0x80, 70, 0); dev.in(0x90, 70, 99); dev.in(0x80, 70, 0); assert.deepEqual(sent, [[0x90, 38, 99], [0x80, 38, 0], [0x90, 50, 99], [0x80, 50, 0]]); });
ok("a refused note-off is retried, before the next note", () => { sent = []; dev.in(0x90, 70, 99); jam = true; dev.in(0x80, 70, 0); dev.tick(); jam = false; dev.in(0x90, 71, 99); dev.in(0x80, 71, 0); dev.tick(); assert.deepEqual(sent.filter((m) => m[0] !== 0xf0), [[0x90, 50, 99], [0x80, 50, 0], [0x90, 51, 99], [0x80, 51, 0]]); });
ok("track button and play", () => { sent = []; dev.in(0xb0, 43, 127); dev.in(0xb0, 85, 127); dev.in(0xb0, 41, 127); dev.tick(); assert.deepEqual(sent.map((m) => m.slice(4, -1)), [[T.SELECT, 0], [T.PLAY, 0]]); });
ok("closing releases notes and says goodbye", () => { dev.in(0x90, 71, 99); sent = []; globalThis.onUnload(); assert.deepEqual(sent[0], [0x80, 51, 0]); assert.equal(sent[1][4], T.BYE); assert.equal(dev.chip.length, 2); });
if (process.argv[2]) console.log(wait);
