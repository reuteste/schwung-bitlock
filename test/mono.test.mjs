// The mode MONO on the real Move module: every pad, what Bitwig is told, and the little figure.
import assert from "node:assert"; import { stage, DEVICES, steps } from "./stage.mjs"; import { T, V } from "../move/link.mjs"; import { scaleValues } from "./scales.mjs"; import { walk } from "../move/modes/mono.mjs"; import * as C from "../../schwung/src/shared/constants.mjs";
const s = await stage(), { dev, state, run, w, bytes } = s, value = (id, v, t = "") => state(T.VALUE, id, ...w(v), ...bytes(t));
const line = (text, q = 0) => { state(T.STEPS, q, ...steps(text)); run(); };
const pad = (p, on = true, v = 100) => dev.in(on ? 0x90 : 0x80, 68 + p, on ? v : 0), step = (x, on = true) => dev.in(on ? 0x90 : 0x80, 16 + x, on ? 100 : 0), cc = (c, v) => dev.in(0xb0, c, v), quiet = () => { run(2500); s.sent(); };
const tap = (p) => { pad(p); run(30); pad(p, false); run(30); }, play = (on, rec) => { state(T.TRANSPORT, 0, on ? 1 : 0, ...w(1200), 0); state(T.MODE, 0, rec ? 1 : 0, 0, 0, 0); run(); };
const told = (type = T.LINE) => s.sent().filter((x) => x[4] === type).map((x) => x.slice(5, x.indexOf(0xf7)).join(" ")), is = (what, want, type) => assert.deepEqual(told(type), want, what), led = (p) => dev.leds[68 + p];
const ACC = 16, TIE = 17, SHORT = 18, ROLL = 19, BACK = 22, ON = 23, DOWN12 = 24, DOWN = 25, UP = 26, UP12 = 27, TURN = 30, DICE = 31;
s.show(DEVICES.find((d) => d.file === "Polysynth"), 0); for (const x of scaleValues("Major", 0)) value(...x); value(V.MODE, 7); line("48 50 . 52"); quiet();

/* the upper pads are about the step touched last */
tap(ACC); is("accent on step 1", ["1 127 0"]); line("48a 50 . 52"); tap(ACC); is("and off, as loud as other notes", ["1 90 0"]); line("48 50 . 52"); tap(TIE); is("nothing before step 1", []);
tap(ON); tap(TIE); is("step 2 tied", ["2 1 1"]); line("48 ^50 . 52"); tap(TIE); is("untied", ["2 0 1"]); tap(SHORT); is("short", ["3 1 1"]); line("48 50s . 52"); tap(SHORT); is("not short", ["3 0 1"]);
for (const n of [2, 3, 4, 1]) { tap(ROLL); is("roll " + n, [`4 ${n} 1`]); line(`48 50r${n} . 52`); } line("48 50 . 52");
tap(UP); tap(DOWN); tap(UP12); tap(DOWN12); is("moved", ["5 65 1", "5 63 1", "5 76 1", "5 52 1"]); tap(ON); tap(ACC); tap(UP); tap(ROLL); tap(SHORT); is("an empty step has nothing to change", []); tap(TIE); is("but it can be held", ["2 1 2"]); line("48 50 -50 52"); tap(TIE); is("and let go", ["2 0 2"]); line("48 50 . 52");
for (let i = 0; i < 14; i++) tap(ON); s.sent(); tap(ACC); is("round the end", ["1 127 0"]); tap(BACK); tap(TIE); is("back over the start to the last step", ["2 1 15"]); for (let i = 0; i < 4; i++) tap(ON); quiet();
tap(TURN); is("turn", ["6 65"]); tap(ACC); is("the chosen step goes along, and it is empty until Bitwig answers", []); line(". 48 50 . 52"); tap(ACC); is("the same note", ["1 127 4"]); cc(49, 127); tap(TURN); is("turned back", ["6 63"]); tap(DICE); is("the notes before", ["8 0"]); cc(49, 0); line("48 50 . 52"); tap(DICE); const [d] = told(); assert.match(d, /^7 36 \d+ \d+$/); quiet();

tap(ROLL); tap(ROLL); tap(ROLL); tap(ACC); tap(ACC); is("fast taps go on from each other", ["4 2 3", "4 3 3", "4 4 3", "1 127 3", "1 90 3"]); line("48a 50 . 52"); line("48 50 . 52"); quiet();
/* held steps, several at once; letting go does not switch them */
step(1); step(3); run(200); s.sent(); tap(ACC); is("held steps", ["1 127 1 3"]); tap(UP12); is("both", ["5 76 1 3"]); pad(0); run(); is("a note pad gives them its note", ["0 36 90 4 1 1 3"]); pad(0, false); step(1, false); step(3, false); run(); is("no step switched", [], T.TRIG); quiet();
step(5); run(30); step(5, false); run(); is("a tap still makes a note", ["5 1 36 90"], T.TRIG); line("48 50 . 52"); quiet();

/* the colours as designed, by their numbers in Move's palette, as the names do not always fit them */
line("48a 50 . 52r3"); for (let i = 0; i < 16; i++) tap(BACK); for (let i = 0; i < 16; i++) if (led(ACC) !== 3) tap(ON); quiet(); const lamps = () => [ACC, TIE, SHORT, ROLL, DOWN12, DOWN, UP, UP12, TURN, BACK].map(led).join(" ");
assert.equal(lamps(), "3 95 77 115 22 23 23 22 9 118", "an accent"); tap(ON); line("48a ^50s . 52r3"); quiet(); assert.equal(lamps(), "69 46 7 115 22 23 23 22 9 118", "tied and short"); tap(ON); quiet(); assert.equal(lamps(), "69 95 77 115 107 107 107 107 9 118", "empty"); tap(ON); quiet(); assert.equal(lamps(), "69 95 77 26 22 23 23 22 9 118", "a roll"); line("48 50 . 52"); quiet();

/* what the pads play */
const notes = () => [...Array(16).keys()].map((p) => { pad(p); run(20); const n = s.sent().filter((x) => (x[4] ?? 0) !== T.PING); pad(p, false); run(20); s.sent(); return n; });
s.sent(); notes(); assert.equal(led(3), led(1), "the keys that are in the scale look the same"); assert.notEqual(led(8 + 1), led(1), "and black keys darker"); assert.equal(led(8 + 3), 0, "no black key there"); assert.equal(led(20), 0); assert.equal(led(21), 0);
quiet();

/* writing: Record on while it stands still */
play(false, true); quiet(); tap(0); tap(2); is("one step after another", ["0 36 90 0 1 0", "0 40 90 0 1 1"]); pad(ACC); run(); tap(1); pad(ACC, false); run(); is("an accent held", ["0 38 127 0 1 2"]); pad(TIE); pad(SHORT); pad(ROLL); run(); tap(1); pad(TIE, false); pad(SHORT, false); pad(ROLL, false); run(); is("all others", ["0 38 90 3 3 3"]);
pad(0); run(); pad(4); run(); pad(0, false); pad(4, false); run(); is("played over each other: tied", ["0 36 90 0 1 4", "0 43 90 1 1 5"]); line("36 40 38a ^38sr3 36 ^43"); tap(TIE); is("the tie holds on", ["2 2 6"]); tap(UP); is("the upper pads are about what was just written", []); line("36 40 38a ^38sr3 36 ^43 -43"); tap(ON); tap(3); is("a step left out", ["0 41 90 0 1 8"]); line("36 40 38a ^38sr3 36 ^43 -43 . 41"); tap(DOWN); is("the last one down", ["5 63 8"]); tap(ACC); is("and accented", ["1 127 8"]);
for (let i = 0; i < 7; i++) tap(ON); s.sent(); tap(0); is("from the start again", ["0 36 90 0 1 0"]); play(false, false); quiet(); tap(ACC); is("afterwards the last one is chosen", ["1 127 0"]); quiet();

/* while it plays and records */
state(T.CLIP, 0, 1, 16, 1); play(true, true); const head = (x) => { state(T.HEAD, 0, x); run(); };
line("36 40 38 . 36"); s.sent();
head(0); pad(ACC); run(); head(1); head(2); head(3); head(4); pad(ACC, false); run(); assert.deepEqual(told().map((x) => x.split(" ").slice(0, 2).join(" ")), ["1 127", "1 127", "1 127"], "held: every note that passes, and letting go changes nothing");
play(false, false); quiet();

/* the figure */
const world = (text, len = 16) => { const b = steps(text); return { m: { flags: [...b.slice(0, 16), ...Array(48).fill(0)], line: [...b.slice(16, 32), ...Array(48).fill(0)] }, start: () => 0, first: () => 0, end: () => len }; };
const e = world("60 -60 ^62 . 64a . . ."); assert.deepEqual([walk(e, .1).a, walk(e, .1).k, walk(e, .1).low], [0, null, true]); assert.equal(walk(e, 1.2).x, 1); assert.equal(walk(e, 1.95).b, 2, "on to the tied note"); assert.equal(walk(e, 1.95).jump, 0, "without a hop"); assert.equal(walk(e, 2.2).k, null); assert.equal(walk(e, 3.2).b, 4); assert.ok(walk(e, 3.2).jump > 6, "higher onto an accent"); assert.equal(walk(world(". . ."), 1), null, "nothing to stand on");
for (const t of ["60", ". . 60", "60 -60 -60", "60 ^61 ^62 ^60", ". 60 -60 . ^61 . 62a", Array(16).fill("60").join(" "), "60 " + Array(15).fill("-60").join(" ")]) for (const len of [1, 3, 8, 16]) { const o = world(t, len); let was = null; for (let p = 0; p < len; p += .05) { const f = walk(o, p); if (!f) continue; assert.ok(Number.isFinite(f.x) && f.a >= 0 && f.a < len && (f.k === null || f.k >= 0 && f.k <= 1.0001), JSON.stringify([t, len, p, f])); if (was !== null) assert.ok(Math.min(Math.abs(f.x - was), len - Math.abs(f.x - was) % len) < 1.01, `no jumps: ${t} ${len} ${p} ${was} ${f.x}`); was = f.x; } }
assert.ok(dev.maxPerTick <= 12, "lights " + dev.maxPerTick); console.log("ok  mono");
