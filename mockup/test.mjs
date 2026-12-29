// node test.mjs  ->  gesture checks; with "shots" also prints the screens
import assert from "node:assert"; import { Bitlock, DEMOS, COL } from "./model.mjs";
const buf = new Uint8Array(8192), ctx = { fillRect(x, y, w, h, c) { assert([x, y, w, h].every(Number.isFinite)); x |= 0; y |= 0; for (let j = Math.max(0, y); j < Math.min(64, y + h); j++) for (let i = Math.max(0, x); i < Math.min(128, x + w); i++) buf[j * 128 + i] = c ? 1 : 0; } };
const shot = () => { a.draw(ctx); let s = ""; for (let y = 0; y < 64; y += 2) { for (let x = 0; x < 128; x++) s += " ▀▄█"[buf[y * 128 + x] + 2 * buf[(y + 1) * 128 + x]]; s += "\n"; } return s; };
let a; const act = (l) => { for (const c of l) { const [v, n, x] = c.split(" "); if (v === "p") a.press(n); if (v === "r") { a.long = true; a.release(n); a.long = false; } if (v === "tap") { a.press(n); a.draw(ctx); a.leds(); a.release(n); } if (v === "t") for (let i = 0; i < 25; i++) a.turn(n, x / 25); if (v === "w") for (let i = 0; i < n / 33; i++) a.tick(33); a.draw(ctx); a.leds(); } };
const ok = (name, setup, fn) => { a = new Bitlock(); setup && setup(); fn(); console.log("ok  " + name); };
const demo = (id) => DEMOS.find((d) => d.id === id).run.forEach(([, x]) => act(x));
const near = (x, y) => assert(Math.abs(x - y) < .001, `${x} != ${y}`);
ok("tap toggles", 0, () => { demo("trig"); assert(!a.lane()[4] && a.lane()[9]); });
ok("lock keeps the normal value", 0, () => { demo("lock"); near(a.lane()[0].locks.d0p0k0, .35); assert.equal(a.leds().step1, COL.lock); assert.equal(a.tr.base["0|d0p0k0"], undefined); act(["tap undo"]); assert.deepEqual(a.lane()[0].locks, {}); });
ok("touch shows where", 0, () => { act(["p knob1"]); const l = a.leds(); assert.equal(l.step4, COL.lock); assert.equal(l.step1, COL.dim); });
ok("several steps", 0, () => { demo("multi"); for (const i of [0, 6, 8]) near(a.lane()[i].locks.d0p0k3, .5); });
ok("remove one lock", 0, () => { demo("unlock"); assert.deepEqual(Object.keys(a.lane()[11 - 0] ?? a.lane()[11]).length > 0, true); assert.deepEqual(Object.keys(a.lane()[11].locks), ["d0p0k1"]); });
ok("clear a parameter's locks in the clip", 0, () => { act(["p delete", "p knob1"]); assert(Object.values(a.lane()).every((s) => s.locks.d0p0k0 === undefined)); });
ok("trig page", 0, () => { demo("trigpage"); assert.equal(a.lane()[6].chance, 60); assert.equal(a.lane()[6].retrig, 4); });
ok("note then chord", 0, () => { demo("note"); assert.equal(a.lane()[8].notes.length, 2); });
ok("copy with locks", 0, () => { demo("copy"); assert.deepEqual(a.lane()[15], a.lane()[11]); assert(a.lane()[12]); });
ok("length", 0, () => { demo("length"); assert.equal(a.clip().len, 12); assert.equal(a.leds().step13, COL.out); });
ok("pattern queue and mute", 0, () => { demo("pattern"); assert.equal(a.s.pat, 1); assert(a.s.tracks[2].mute); });
ok("drum lane", 0, () => { demo("drum"); assert.equal(a.tr.lane, 4); near(a.lane()[2].locks.d0p0k7, .35); });
ok("empty step: normal trig", 0, () => { act(["p step2", "p knob1", "t knob1 0.2", "r knob1", "r step2"]); assert(!a.lane()[1].only); });
ok("empty step: lock only", () => { a.opt.empty = "lock"; }, () => { act(["p step2", "p knob1", "t knob1 0.2", "r knob1", "r step2"]); assert(a.lane()[1].only); assert.equal(a.leds().step2, COL.lockOnly); });
ok("hold opens trig page (option)", () => { a.opt.hold = "step"; }, () => { act(["p step1"]); assert(a.onStepPage); act(["tap jog"]); assert(!a.onStepPage); });
ok("split pads (option)", () => { a.opt.pads = "split"; }, () => { act(["tap pad0_4"]); assert.equal(a.s.sel, 0); act(["tap pad3_7"]); assert.equal(a.s.sel, 15); });
ok("just holding changes nothing", 0, () => { const b = JSON.stringify(a.s.tracks[1].clips); act(["p step1", "r step1"]); assert.equal(JSON.stringify(a.s.tracks[1].clips), b); });
if (process.argv[2]) { a = new Bitlock(); console.log(shot()); act(["p step12", "p knob1"]); console.log(shot()); act(["r knob1", "tap jog"]); console.log(shot()); }
