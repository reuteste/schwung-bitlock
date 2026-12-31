// Draws the animations of the manual and of README.md into manual/images/gif/: NAME.gif, and one picture of it as NAME.png for readers who want no motion.
// Every frame is what Bitlock's own code drew and lit while somebody presses its buttons; bitwig.mjs answers in place of Bitwig. Needs ffmpeg and Google Chrome (or CHROME=/path/to/it).
//   node manual/gifs.mjs [name,name]
import { execFileSync, spawn } from "node:child_process"; import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs"; import { tmpdir } from "node:os"; import { join } from "node:path"; import { fileURLToPath } from "node:url";
import { H as PANEL_H, SPOT, W as PANEL_W, panel } from "../../schwung-movy/scripts/site/panel.mjs"; import { clip, step, studio, STEP_MS, V } from "./bitwig.mjs"; import { led, png } from "./shots.mjs";
const ME = fileURLToPath(import.meta.url), OUT = fileURLToPath(new URL("images/gif/", import.meta.url)), CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const BUTTON = { click: 3, track1: 43, track2: 42, track3: 41, track4: 40, shift: 49, session: 50, back: 51, capture: 52, down: 54, up: 55, undo: 56, loop: 58, copy: 60, left: 62, right: 63, play: 85, rec: 86, mute: 88, sample: 118, delete: 119 }, EVERY = 6, BAR = 16 * STEP_MS;

/* ---------- the hands. Whatever they do takes time, and a frame is kept every 60 ms */
async function hands() {
    const x = await studio(), { dev, B } = x, frames = [], held = new Set(), angle = Array(10).fill(0); let text = "", n = 0;
    const look = () => { const on = (c) => dev.ccs[c] ?? 0, rgb = { play: 85, rec: 86, sample: 118 };
        return { text, held: [...held].map((q) => q === "click" ? "jog" : q), angle: angle.map(Math.round), px: Array.from(dev.px), pads: Array.from({ length: 32 }, (_, p) => led(dev.leds[68 + p])), steps: Array.from({ length: 16 }, (_, i) => led(dev.leds[16 + i])), icons: Array.from({ length: 16 }, (_, i) => on(16 + i)),
            leds: { ...Object.fromEntries([1, 2, 3, 4].map((r) => ["track" + r, led(on(BUTTON["track" + r]))])), ...Object.fromEntries(Object.entries(rgb).filter(([, c]) => on(c) && on(c) !== 119).map(([k, c]) => [k, led(on(c))])), ...Object.fromEntries(["session", "back", "capture", "left", "right"].filter((k) => on(BUTTON[k]) > 100).map((k) => [k, "#e8e8e8"])) } }; };
    const h = {
        ...x, frames, wait(ms) { for (let i = 0; i < ms; i += 10) { x.tick(n); if (n++ % EVERY === 0 && h.on) frames.push({ ms: EVERY * 10, ...look() }); } },
        say(t) { text = t; }, begin(t = "") { x.open(); h.on = true; text = t; },
        press(b) { held.add(b); dev.in(0xb0, BUTTON[b], 127); h.wait(120); }, release(b) { held.delete(b); dev.in(0xb0, BUTTON[b], 0); h.wait(80); },
        tap(b, ms = 240) { h.press(b); h.wait(ms - 120); h.release(b); h.wait(160); },
        hold(i) { held.add("step" + i); dev.in(0x90, 15 + i, 100); h.wait(400); }, drop(i) { held.delete("step" + i); dev.in(0x80, 15 + i, 0); h.wait(200); },
        step(i, ms = 180) { held.add("step" + i); dev.in(0x90, 15 + i, 100); h.wait(ms); held.delete("step" + i); dev.in(0x80, 15 + i, 0); h.wait(260); },
        down(p) { held.add(`pad${3 - (p >> 3)}_${p & 7}`); dev.in(0x90, 68 + p, 100); }, up(p) { held.delete(`pad${3 - (p >> 3)}_${p & 7}`); dev.in(0x80, 68 + p, 0); }, pad(p, ms = 320, then = 160) { h.down(p); h.wait(ms); h.up(p); h.wait(then); },
        touch(k) { held.add("knob" + k); dev.in(0x90, k - 1, 127); h.wait(260); }, let(k) { held.delete("knob" + k); dev.in(0x80, k - 1, 0); h.wait(120); },
        /** by ticks of the knob. A whole way on a device page is 200 */
        turn(k, by, ms = 900) { const i = k ? k - 1 : 8, was = held.has("knob" + k); if (k && !was) h.touch(k); if (!k) { held.add("volume"); h.wait(200); } const N = Math.round(ms / 20); let done = 0; for (let q = 1; q <= N; q++) { const to = Math.round(by * q / N), d = to - done; done = to; if (d) dev.in(0xb0, k ? 70 + k : 79, d & 127); angle[i] += d * 1.6; h.wait(20); } h.wait(320); if (k && !was) h.let(k); if (!k) { held.delete("volume"); h.wait(100); } },
        jog(d, times = 1, gap = 420) { for (let i = 0; i < times; i++) { held.add("jog"); dev.in(0xb0, 14, d & 127); angle[9] += d * 24; h.wait(140); held.delete("jog"); h.wait(gap - 140); } },
        shiftStep(i) { h.press("shift"); h.wait(420); held.add("step" + i); dev.in(0x90, 15 + i, 100); h.wait(200); held.delete("step" + i); dev.in(0x80, 15 + i, 0); h.release("shift"); h.wait(400); },
        /** until the next bar begins, and some bars more */
        bars(m = 0) { const left = () => (15 - B.pos % 16) * STEP_MS + B.wait; h.wait(Math.max(10, left()) + m * BAR); },
        at(k) { while (B.pos % 16 !== k) h.wait(10); },
        bass(more = {}) { B.chain = [x.copyOf("Polysynth")]; B.page = 3; x.put(3, 0, clip({ 1: 45, 4: step(45, { "3/0": .16, "3/1": .3 }), 7: 57, 9: 48, 12: step(45, { "3/0": -.22 }), 15: 52 }, more)); x.pages()[3].knobs[0].value = .56; },
        noClip(t = 3, p = 0) { delete B.clips[`${t}/${p}`]; delete B.plays[t]; }, setup: (id, v, t) => { B.values[id] = [v, t]; },
    };
    return h;
}
const drumKit = (h) => {
    const { B } = h, names = [["Kick", "v9 Kick"], ["Snare", "v9 Snare"], ["Closed Hat", "v9 Hat Closed"], ["Open Hat", "v9 Hat Open"], ["Clap", "v9 Clap"], ["Tom", "v9 Tom"], ["Rim", "v9 Rimshot"], ["Ride", "v9 Ride"]]; B.sel = 0; B.tracks[0].name = "Drums"; B.drums = { lane: 36, kit: names.map(([name, device]) => ({ name, device })) }; h.setup(V.MODE, 0);
    B.chain = [h.copyOf("v9 Kick")]; h.put(0, 0, clip({ 1: 36, 3: 38, 5: [36, 37], 7: 38, 9: 36, 11: [36, 38], 13: [36, 37], 15: 38, 16: 38 }));
};
/* what plays on the other tracks: which patterns have clips */
const project = (h) => { for (const [t, l] of [[0, [0, 1, 2, 3]], [1, [0, 1, 2]], [2, [0, 1, 3]], [3, [1, 2, 3]]]) for (const p of l) h.B.clips[`${t}/${p}`] ??= clip({ 1: 45 + p, 5: 48, 9: 45, 11: 52 - p, 14: 57 }); h.B.plays = { 0: 0, 1: 0, 2: 0, 3: 0 }; };

/* ---------- one script for each animation */
const SCRIPTS = {
    start(h) {
        h.bass(); h.noClip(); h.begin("Play a pad"); h.wait(500); h.pad(12, 400);
        h.say("Tap steps 1, 4, 7 and 9"); for (const i of [1, 4, 7, 9]) h.step(i); h.say("Press Play"); h.tap("play"); h.bars(1);
        h.say("Hold step 7, play another pad"); h.hold(7); h.pad(25, 500); h.drop(7); h.bars(); h.say("Hold step 7, turn knob 1"); h.hold(7); h.turn(1, 60); h.wait(300); h.drop(7); h.say("Only step 7 has the new value"); h.bars(2);
    },
    lock(h) {
        h.bass(); h.begin("Hold step 7"); h.wait(400); h.hold(7); h.say("Turn knob 1"); h.turn(1, 58, 1100); h.say("Turn knob 2"); h.turn(2, 80, 1100); h.wait(300); h.say("Let go: step 7 has two locks"); h.drop(7); h.wait(900); h.say("Press Play"); h.tap("play"); h.say("The picture follows the locks"); h.bars(2);
    },
    find(h) {
        h.bass(); const c = h.B.clips["3/0"].steps; c[6].locks["3/0"] = .25; c[14].locks["3/1"] = .4; h.begin("Yellow steps have locks"); h.wait(1000);
        h.say("Touch knob 1: these steps lock it"); h.touch(1); h.wait(1300); h.let(1); h.wait(200); h.say("Touch knob 2: other steps"); h.touch(2); h.wait(1300); h.let(2); h.wait(200);
        h.say("Hold Delete, touch knob 1"); h.press("delete"); h.touch(1); h.wait(500); h.let(1); h.release("delete"); h.say("Its locks are gone from the clip"); h.wait(1600);
    },
    live(h) {
        h.bass(); h.begin("Record is on: turn knob 1"); h.tap("rec"); h.tap("play"); h.at(1); h.touch(1); h.turn(1, 70, 1300); h.turn(1, -110, 1500); h.let(1); h.say("The turn is now locks on the notes"); h.tap("rec"); h.bars(1);
    },
    copy(h) {
        h.bass(); h.begin("Hold Copy, tap step 4"); h.wait(500); h.press("copy"); h.wait(200); h.step(4); h.wait(300); h.say("Then steps 6 and 14"); h.step(6); h.step(14); h.release("copy"); h.wait(500);
        h.say("Hold Mute, tap step 9"); h.press("mute"); h.wait(200); h.step(9); h.release("mute"); h.wait(600); h.say("Hold Delete, tap step 15"); h.press("delete"); h.wait(200); h.step(15); h.release("delete"); h.wait(1100);
    },
    length(h) {
        h.bass(); h.begin("Hold Loop, tap step 12"); h.wait(500); h.press("loop"); h.wait(400); h.step(12); h.wait(700); h.say("Turn the jog wheel: whole bars"); h.jog(1, 2, 700); h.wait(400); h.release("loop"); h.wait(300);
        h.say("Right: the next 16 steps"); h.tap("right"); h.wait(300); h.step(17 - 16); h.step(5); h.step(11); h.wait(300); h.say("Left: back"); h.tap("left"); h.wait(900);
    },
    clip(h) {
        h.bass({ len: 32 }); const c = h.B.clips["3/0"]; Object.assign(c.steps, { 16: step(45), 20: step(52), 22: step(50), 26: step(48), 28: step(45), 32: step(57), 36: step(55), 40: step(52), 44: step(50) });
        h.begin("Shift + step 2: the clip editor"); h.wait(300); h.shiftStep(2); h.wait(400); h.say("Knob 1: the loop starts in bar 2"); h.turn(1, 16, 1000); h.wait(300); h.say("Knob 3: play from the third beat"); h.turn(3, -8, 800); h.wait(300); h.say("Two beats of intro, then the loop"); h.tap("play"); h.wait(BAR * 2.3);
    },
    trig(h) {
        h.bass(); h.begin("Hold step 7, click the jog wheel"); h.wait(400); h.hold(7); h.tap("click"); h.wait(500); h.say("Knob 3: how likely it plays"); h.turn(3, -100, 1100); h.say("Knob 4: a condition"); h.turn(4, 82, 1100); h.say("Knob 6: repeats"); h.turn(6, 145, 1200); h.say("Knob 7: how they crowd"); h.turn(7, 60, 1100); h.wait(700);
    },
    cycle(h) {
        h.bass(); h.begin("Hold step 7, click the jog wheel twice"); h.wait(400); h.hold(7); h.tap("click"); h.wait(300); h.tap("click"); h.wait(400); h.say("Knob 1: a cycle of 4 passes"); h.turn(1, 60, 1200); h.wait(300);
        h.say("Pads: play on passes 1, 3 and 4"); h.pad(26, 300, 500); h.pad(27, 300, 900); h.drop(7); h.wait(500);
    },
    scale(h) {
        h.bass(); h.begin("Shift + step 9: key and scale"); h.wait(300); h.shiftStep(9); h.wait(400); h.say("Knob 1: the key"); h.turn(1, -82, 1500); h.say("Knob 2: the scale"); h.turn(2, 8, 900); h.wait(300); h.say("Knob 3: only notes of the key"); h.turn(3, 6, 400); h.wait(700);
        h.say("Now every pad fits"); for (const p of [0, 1, 2, 3, 4, 5, 6, 7]) h.pad(p, 170, 30); h.wait(500);
    },
    drum(h) {
        drumKit(h); h.begin("Hit a pad: the steps show this drum"); h.wait(700); h.pad(1, 240, 900); h.pad(2, 240, 900); h.pad(4, 240, 700); h.say("Tap steps for it"); h.step(5); h.step(13); h.step(16); h.say("Press Play"); h.tap("play"); h.bars(1); h.say("Its knobs change only this drum"); h.turn(2, -45, 1200); h.turn(3, 60, 900); h.bars();
    },
    chord(h) {
        h.bass(); h.noClip(); h.setup(V.MODE, 3); h.begin("One pad plays one chord in the key"); h.wait(300);
        const long = (i) => { h.B.clips["3/0"].steps[i - 1].len = 400; }; for (const [p, i] of [[8, 1], [13, 5], [10, 9], [14, 13]]) { if (i === 5) h.say("Then tap a step to write it"); h.pad(p, 560, 200); h.step(i); long(i); }
        h.say("Press Play"); h.tap("play"); h.bars(1); h.say("Hold a step, play another chord"); h.hold(13); h.pad(17, 500); h.drop(13); long(13); h.bars(1);
    },
    build(h) {
        h.bass(); h.setup(V.MODE, 5); h.begin("Hold a chord on the lower rows"); h.wait(300); h.down(0); h.wait(800); for (const [t, p] of [["Add a 7th", 18], ["Add a 9th", 19], ["Turn it: INV+", 25], ["Add a bass note", 27]]) { h.say(t); h.pad(p, 260, 750); } h.up(0); h.wait(300);
        h.say("All other chords change with it"); for (const p of [5, 2, 6, 0]) h.pad(p, 620, 60); h.wait(400);
    },
    own(h) {
        h.bass(); h.setup(V.MODE, 6); h.B.own[0] = [45, 52, 57, 60]; h.B.own[1] = [41, 48, 57, 60]; h.B.own[2] = [48, 52, 55, 64]; h.begin("Press an empty pad"); h.wait(500); h.pad(3, 300, 400); h.say("Put notes into it on the keys above");
        for (const p of [17, 19, 21, 23]) h.pad(p, 280, 420); h.say("The pad now plays this chord"); h.wait(500); for (const p of [0, 1, 2, 3]) h.pad(p, 560, 60); h.wait(500);
    },
    mono(h) {
        h.bass(); h.setup(V.MODE, 7); const n = (notes, f = {}) => step(notes, {}, { vel: 90, ...f }); h.B.clips["3/0"].steps = { 0: n(45), 1: { ...n([]), tie: true }, 2: n(57), 4: n(45, { short: true }), 5: n(45, { short: true }), 7: n(64), 9: n(62), 10: n(60, { tie: true }), 12: n(48), 14: n(52) };
        h.begin("The figure plays the line"); h.tap("play"); h.bars(1); h.say("Hold step 8, tap ACCENT"); h.hold(8); h.pad(16, 260, 300); h.say("Tap ROLL twice"); h.pad(19, 220, 200); h.pad(19, 220, 300); h.drop(8); h.bars(); h.say("Hold step 13, tap +12"); h.hold(13); h.pad(27, 260, 300); h.drop(13); h.bars(); h.say("DICE: new notes, same rhythm"); h.pad(31, 260); h.bars(1);
    },
    write(h) {
        h.bass(); h.setup(V.MODE, 7); h.B.clips["3/0"].steps = {}; h.begin("Stopped: press Record"); h.wait(300); h.tap("rec"); h.wait(400); h.say("Each pad fills one step"); for (const p of [5, 2, 5]) h.pad(p, 260, 200); h.say("▶ leaves a step empty"); h.pad(23, 220, 250); h.say("Hold ACCENT for the next note"); h.down(16); h.wait(250); h.pad(6, 260, 150); h.up(16); h.wait(250);
        h.say("TIE holds the note"); h.pad(17, 220, 300); h.say("And on"); for (const p of [4, 2, 1, 2, 4, 0]) h.pad(p, 200, 130); h.say("Record ends it, Play plays it"); h.tap("rec"); h.tap("play"); h.bars(1);
    },
    trigger(h) {
        h.bass(); h.noClip(); h.setup(V.MODE, 4); h.begin("Tap steps: a rhythm of its own"); h.wait(500); for (const i of [1, 4, 7, 11, 13]) h.step(i); h.say("Hold pads: they play in this rhythm"); const a = [12, 7, 10]; for (const p of a) h.down(p); h.wait(BAR); a.forEach(h.up); h.say("Other pads, the same rhythm"); const b = [8, 14, 11]; for (const p of b) h.down(p); h.wait(BAR); b.forEach(h.up); h.wait(700);
    },
    arp(h) {
        h.bass(); h.noClip(); h.begin("Shift + step 11: the arpeggiator"); h.wait(300); h.shiftStep(11); h.say("Knob 1: the pattern"); h.turn(1, 10, 700); h.say("Hold pads"); const a = [12, 7, 10]; for (const p of a) h.down(p); h.wait(1500); h.say("Knob 3: over two octaves"); h.turn(3, 20, 500); h.wait(900); h.say("Knob 5: latch"); h.turn(5, 20, 500); h.say("Let go, and it plays on"); a.forEach(h.up); h.wait(2200);
    },
    tracks(h) {
        h.bass(); const { B } = h; B.tracks.unshift({ ...B.tracks[2], name: "Drums", rgb: [127, 40, 0], faders: [...B.tracks[2].faders] }); B.tree = [24, 1, 1, 1]; B.sel = 4; B.clips["4/0"] = B.clips["3/0"]; h.begin("Shift + Menu: all tracks on the pads"); h.wait(300); h.press("shift"); h.wait(200); h.tap("session"); h.release("shift"); h.wait(900);
        h.say("Press a pad: this track is chosen"); h.pad(24 + 6, 260, 800); h.pad(24 + 4, 260, 700); h.say("Turn the jog wheel to a group"); h.jog(-1, 4, 340); h.wait(200); h.say("Click: it folds, on Move and in Bitwig"); h.tap("click"); h.wait(1100); h.say("Click again: it opens"); h.tap("click"); h.wait(1000);
        h.say("Hold Mute, press a pad"); h.press("mute"); h.wait(300); h.pad(24 + 5, 260, 700); h.release("mute"); h.wait(500);
    },
    clips(h) {
        h.bass(); project(h); h.begin("Menu: the clips of four tracks"); h.tap("play"); h.wait(300); h.tap("session"); h.bars(); h.say("Press a pad: it starts with the next bar"); h.at(4); h.pad(24 + 1, 260); h.pad(16 + 2, 260); h.bars(); h.at(8); h.say("Tap a step: a pattern on all tracks"); h.at(12); h.step(4); h.bars(1);
    },
    patterns(h) {
        h.bass(); h.begin("Menu: patterns are on the steps"); h.tap("play"); h.wait(200); h.tap("session"); h.wait(500); h.say("Hold Copy, tap step 1, then step 2"); h.press("copy"); h.wait(200); h.step(1); h.wait(200); h.step(2); h.release("copy"); h.wait(300); h.say("Tap step 2: it comes with the next bar"); h.step(2); h.bars(); h.wait(500);
        h.say("Menu again: change the copy"); h.tap("session"); h.wait(200); h.step(3); h.step(11); h.step(9); h.bars(1);
    },
    pages(h) {
        const { B } = h; h.bass(); B.chain = ["Polysynth", "Delay+", "Reverb"].map(h.copyOf); B.chain[0].pages = B.chain[0].pages.slice(3, 6); B.chain[1].pages.length = 1; B.chain[2].pages.length = 1; B.page = 0; B.clips["3/0"].steps[3].locks = {}; B.clips["3/0"].steps[11].locks = {};
        h.begin("Turn the jog wheel: page after page"); h.wait(700); h.jog(1, 5, 900); h.wait(400); h.say("Click: the list of devices"); h.tap("click"); h.wait(700); h.say("Turn and click: go to one"); h.jog(-1, 3, 480); h.wait(200); h.tap("click"); h.wait(1100);
    },
    chain(h) {
        const { B } = h; h.bass(); B.chain = ["Polysynth", "Chorus+", "Reverb", "Filter+"].map(h.copyOf); B.chain[0].kind = 16; B.page = 0; h.begin("Click the jog wheel: the devices"); h.wait(300); h.tap("click"); h.wait(500); h.jog(1, 2, 450);
        h.say("Hold Shift and turn: carry it along"); h.press("shift"); h.wait(200); h.jog(1, 1, 700); h.say("Let go of Shift: it has moved"); h.release("shift"); h.wait(1300); h.say("Mute + click: off"); h.jog(-1, 1, 450); h.press("mute"); h.tap("click"); h.release("mute"); h.wait(1200); h.say("Copy + click: a second one"); h.jog(-2, 1, 450); h.press("copy"); h.tap("click"); h.release("copy"); h.wait(1300);
    },
    browser(h) {
        h.bass(); h.B.page = 0; h.begin("In the list of devices: ADD DEVICE"); h.wait(300); h.tap("click"); h.wait(300); h.jog(1, 1, 500); h.tap("click"); h.wait(900); h.say("Press Menu, and the pads are letters"); h.tap("session"); h.wait(400);
        for (const c of "REV") { const i = c.charCodeAt(0) - 65; h.pad((3 - (i >> 3)) * 8 + (i & 7), 220, 380); } h.wait(400); h.say("Click for the results, click to load"); h.tap("click"); h.wait(500); h.tap("click"); h.wait(1600);
    },
    clicked(h) {
        h.bass(); const { B } = h; B.page = h.pages().length - 1; const add = (k, name, value, shown) => { B.clicked = B.clicked.filter((q) => q && !q.loose); B.clicked[k] = { name, value, shown, first: shown, from: value, steps: 0, loose: true }; h.tellPage(); };
        h.begin("Click a knob in Bitwig with the mouse"); h.wait(900); add(0, "Drive", .4, "40.0 %"); h.wait(900); h.say("Turn it on Move: it stays on this page"); h.turn(1, 50); h.wait(200); h.say("Click the next one in Bitwig"); h.wait(500); add(1, "Reverb Mix", .25, "25.0 %"); h.wait(800); h.turn(2, 50); h.say("Hold a step: locks work here too"); h.hold(7); h.turn(2, 70); h.drop(7); h.wait(900);
    },
    newpage(h) {
        h.bass(); const { B } = h; B.chain = [h.copyOf("Filter+")]; B.page = 0; h.begin("Shift + click the jog wheel"); h.wait(300); h.press("shift"); h.wait(150); h.tap("click"); h.release("shift"); h.wait(300); h.say("Turn to KNOB PAGE and click"); h.jog(1, 2, 500); h.wait(200); h.tap("click"); h.wait(900); h.say("Now click knobs in Bitwig");
        const p = B.chain[0].pages.at(-1); [["Drive", .3, "30.0 %"], ["Skew", .5, "0.00 %"], ["Mix", .8, "80.0 %"]].forEach(([name, value, shown], k) => { h.wait(500); p.knobs[k] = { name, value, shown, first: shown, from: value, steps: 0 }; h.tellPage(); h.state(h.T.PAGE, 1, k + 1); h.wait(800); });
        h.say("Click the jog wheel: the page is saved"); h.tap("click"); h.wait(1600);
    },
    slices(h) {
        const { B } = h, N = 16; h.bass(); const q = (name, value, shown) => ({ name, value, shown, first: shown, from: value, steps: 0 }), at = (k) => ({ "0/0": (k - 1) / N + 3 / 128 }), names = [q("Slice", 0, "0.0"), q("Pitch", .5, "0.00 st"), q("Start", 0, "0.00 %"), q("Speed", .625, "100 %"), q("Attack", 0, "1.00 ms"), q("Release", .1, "24.0 ms"), q("Gain", .5, "0.0 dB"), q("Count", N / 64, "" + N)];
        B.chain = [{ name: "Sampler", pages: [{ page: "Slice", knobs: names, slices: true }] }]; B.page = 0; h.put(3, 0, clip(Object.fromEntries([[1, 1], [3, 5], [5, 3], [7, 3], [9, 1], [11, 11], [13, 3], [15, 14]].map(([x, k]) => [x, step(60, at(k))]))));
        h.begin("Each step plays its own slice"); h.wait(800); h.say("Hold step 7, press a pad: slice 7"); h.hold(7); h.pad(6, 300, 500); h.say("Or slice 16"); h.pad(15, 300, 600); h.drop(7); h.say("Press Play"); h.tap("play"); h.bars(2);
    },
    record(h) {
        h.bass(); h.B.clips["3/0"].steps = {}; h.begin("Press Record and Play"); h.tap("rec"); h.tap("play"); h.say("What you play becomes steps"); for (const [k, p] of [[4, 12], [7, 7], [10, 10], [13, 12]]) { h.at(k); h.pad(p, 150, 20); } for (const [k, p] of [[0, 12], [2, 19], [6, 17]]) { h.at(k); h.pad(p, 150, 20); }
        h.at(8); h.say("What you turn becomes locks"); h.touch(1); h.turn(1, 60, 1100); h.turn(1, -100, 1300); h.let(1); h.say("Record again: it is off"); h.tap("rec"); h.bars(1);
    },
    takes(h) {
        h.bass(); h.setup(V.TAKES, 1); h.begin("With TAKES on, press Record"); h.tap("play"); h.wait(300); h.tap("rec"); h.wait(200); h.say("You play into a copy of the clip"); for (const [k, p] of [[7, 19], [10, 17], [13, 24]]) { h.at(k); h.pad(p, 150, 20); } h.tap("rec"); h.bars(); h.say("Shift + step 14: all takes"); h.shiftStep(14); h.wait(400); h.say("Turn and click: back to the first"); h.jog(-1, 1, 500); h.tap("click"); h.bars(1);
    },
    loops(h) {
        const { B } = h; B.sel = 7; B.tracks[7].rgb = [127, 0, 70]; /* not the green of what plays */ B.chain = [h.copyOf("Reverb")]; B.audio = { loops: { 0: 8 }, next: {} }; B.pattern = 0; h.begin("Audio track: tap an empty step"); h.tap("play"); h.wait(300); h.step(2); h.bars(); h.say("It records from the next bar"); h.at(12); h.say("Tap it again: the loop is done"); h.step(2); h.bars(); h.say("And plays on at once"); h.at(10); h.say("Tap another one: it plays instead"); h.step(1); h.bars(1);
    },
    arranger(h) {
        h.bass(); h.begin("Shift + Record: into the arranger"); h.wait(400); h.press("shift"); h.wait(200); h.tap("rec"); h.release("shift"); h.say("Move counts in"); h.wait(4 * 4 * STEP_MS - 500); h.say("Bitwig writes what your clips play"); h.wait(BAR); h.say("Shift + Record again ends it"); h.press("shift"); h.wait(200); h.tap("rec"); h.release("shift"); h.wait(1500);
    },
    scenes(h) {
        h.bass(); h.B.clips["3/0"].steps[3].locks = {}; h.B.clips["3/0"].steps[11].locks = {}; h.begin("Hold Sample, turn knobs: scene A"); h.wait(300); h.press("sample"); h.wait(300); h.turn(1, -60, 800); h.turn(2, -40, 600); h.say("Press Right, turn them again: scene B"); h.tap("right"); h.turn(1, 110, 900); h.turn(2, 110, 900); h.release("sample"); h.wait(300); h.say("The volume knob fades between them"); h.turn(0, -200, 1500); h.turn(0, 200, 1700); h.turn(0, -110, 1000); h.wait(600);
    },
    generator(h) {
        h.bass(); h.B.clips["3/0"].steps = {}; h.begin("Shift + click: the generator"); h.wait(300); h.press("shift"); h.wait(150); h.tap("click"); h.release("shift"); h.wait(300); h.say("Knob 1: how many notes"); h.turn(1, 8, 1000); h.say("Knob 3: moves them"); h.turn(3, 4, 700); h.say("Knob 6: random locks on knob 1"); h.turn(6, 12, 700); h.wait(200); h.say("Click: they are in the clip"); h.tap("click"); h.wait(700); h.press("shift"); h.tap("click"); h.release("shift"); h.tap("play"); h.bars(2);
    },
    shapes(h) {
        h.bass(); h.B.clips["3/0"].steps = Object.fromEntries(Array.from({ length: 16 }, (_, i) => [i, step([45, 45, 57, 45, 48, 45, 52, 57][i % 8])])); h.begin("Touch the knob it is for"); h.wait(300); h.touch(1); h.wait(500); h.let(1); h.say("Shift + step 4: shapes"); h.shiftStep(4); h.wait(300); h.say("Knob 1: the shape"); h.turn(1, 20, 800); h.wait(300); h.turn(1, -20, 600); h.say("Knob 7: how far it goes"); h.turn(7, 14, 800); h.say("Click: a lock on every note"); h.tap("click"); h.wait(700); h.tap("back"); h.tap("play"); h.bars(2);
    },
    mixer(h) {
        h.bass(); h.begin("Shift + step 1: the mixer"); h.tap("play"); h.wait(200); h.shiftStep(1); h.wait(500); h.say("One knob for each track"); h.turn(4, -44, 700); h.turn(4, 50, 700); h.say("Pads: mute, solo, arm"); h.pad(16 + 2, 260, 700); h.pad(8 + 1, 260, 900); h.pad(8 + 1, 260, 300); h.say("Jog wheel: pan, sends, crossfader"); h.jog(1, 4, 750); h.say("Pads: the side of each track"); h.pad(16, 220, 300); h.pad(3, 220, 300); h.say("Volume knob: the crossfader"); h.turn(0, 80, 900); h.wait(500);
    },
    tempo(h) {
        h.bass(); h.begin("Shift + step 5: tempo"); h.wait(300); h.shiftStep(5); h.wait(200); h.say("Click in time: tap tempo"); h.B.taps = [1250, 1180, 1160, 1154]; for (let i = 0; i < 4; i++) h.tap("click", 360); h.wait(700); h.tap("back"); h.say("Shift + step 7: swing"); h.shiftStep(7); h.wait(200); h.turn(1, 6, 400); h.say("Knob 2: how much"); h.turn(2, 110, 1400); h.wait(700);
    },
    pictures(h) {
        const { B } = h, l = [["Polysynth", 3, 1, 50], ["v9 Kick", 0, 3, 90], ["Delay+", 0, 7, 100], ["Phase-4", 0, 1, -110], ["Reverb", 0, 8, 100]], poly = h.bass(); B.clips["3/0"].steps = {}; B.chain = l.map(([n, p]) => { const d = h.copyOf(n); d.pages = [d.pages[p]]; return d; }); B.page = 0;
        h.begin("Polysynth: its filter"); l.forEach(([n, , k, by], i) => { if (i) { h.jog(1, 1, 500); h.say({ "v9 Kick": "v9 Kick: the punch", "Delay+": "Delay+: the feedback", "Phase-4": "Phase-4: the shape", Reverb: "Reverb: the mix" }[n]); } h.wait(350); h.turn(k, by, 1100); h.wait(150); });
    },
    tuner(h) {
        const { state, T, B } = h; B.chain = [h.copyOf({ file: "Tuner", pages: [{ page: "Main", knobs: Array(8).fill(null) }] })]; B.page = 0; const heard = (note, cents, hz) => { const f = Math.round(hz * 10); state(T.TUNER, 0, 1, 120, ...h.s.w(Math.round((cents + 50) * 10)), f >> 14, f >> 7 & 127, f & 127, ...h.s.bytes(note)); };
        state(T.TUNER, 0, 1, 0, 3, 116, 0, 0, 0); h.begin("The page of Bitwig's Tuner"); h.wait(900); h.say("Play a note, and tune it"); for (let i = 0; i <= 26; i++) { const c = i > 24 ? 0 : -38 * Math.exp(-i / 7) * (1 + .12 * Math.sin(i * 1.7)); heard("A2", c, 110 * 2 ** (c / 1200)); h.wait(120); } h.wait(1200);
    },
};
/* the picture that stands for the whole, as a part of its time */
const STILL = { lock: .3, find: .3, length: .45, trig: .85, cycle: .7, patterns: .38, mono: .4, mixer: .4, newpage: .72, clip: .5, build: .55, own: .55, slices: .4, browser: .6, clicked: .55, scenes: .8, generator: .45, shapes: .5, tuner: .85, arranger: .17, loops: .5, tempo: .9, chain: .4 };

/* ---------- drawing */
const same = (f) => JSON.stringify([f.text, f.px.join(""), f.pads, f.steps, f.held, f.leds, f.angle, f.icons]);
const merged = (frames) => { const F = []; for (const f of frames) { const l = F.at(-1), key = same(f); if (l && l.key === key) l.ms += f.ms; else F.push({ ...f, key }); } return F; };
const SIZE = { w: 720, h: 68 + 24 + 320 + 24 + Math.round(696 * PANEL_H / PANEL_W) + 12, per: 8 };
const css = `*{box-sizing:border-box}body{margin:0;background:#000;font-family:Archivo,"Helvetica Neue",Arial,sans-serif}section{overflow:hidden;background:#000;width:${SIZE.w}px;height:${SIZE.h}px}b{display:flex;align-items:center;height:68px;padding:0 20px;background:#ffd92e;color:#161616;font-size:31px;line-height:1;font-weight:700;font-stretch:100%;white-space:nowrap}img.s{display:block;width:640px;height:320px;margin:24px auto;image-rendering:pixelated}svg{display:block;width:696px;height:auto;margin:0 auto}`;
const BULB = { 0: null, 118: "#8a8a8a" }; let shots = 0;
function device(f, tmp) {
    const file = join(tmp, `s${shots++}.png`); writeFileSync(file, png(Uint8Array.from(f.px))); let k = 0;
    const icons = f.icons.map((c, i) => c in BULB && !BULB[c] ? "" : `<rect x="${SPOT["step" + (i + 1)][0] - 6}" y="${SPOT["step" + (i + 1)][1] + 14}" width="12" height="4" rx="2" fill="${BULB[c] ?? "#fff"}"/>`).join("");
    /* the lines on the knobs show how far they were turned: knobs 1 to 8, the volume knob, the jog wheel */
    const svg = panel({ screen: file, title: "Move", held: f.held, leds: f.leds, pads: Object.fromEntries(f.pads.map((c, p) => [`${3 - (p >> 3)}_${p & 7}`, c])), steps: Object.fromEntries(f.steps.map((c, i) => [i + 1, c])) }).replace(/<line x1="([\d.]+)" y1="[\d.]+" [^>]*stroke="#aaa"/g, (t, cx) => { const i = k++, cy = SPOT[i < 8 ? "knob" + (i + 1) : i === 8 ? "volume" : "jog"][1]; return t.replace("<line", `<line transform="rotate(${f.angle[i]} ${cx} ${cy})"`); }).replace(/<\/g>\s*<\/svg>/, icons + "</g></svg>");
    return `<section><b>${f.text.replace(/&/g, "&amp;")}</b><img class="s" src="file://${file}">${svg}</section>`;
}
/** Chrome draws a tall sheet of some frames, and ffmpeg cuts it. */
async function sheet(html, at, tmp) {
    const page = join(tmp, `p${at}.html`), shot = join(tmp, `sheet-${at}.png`); writeFileSync(page, `<!DOCTYPE html><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@75..125,400..800&display=block"><style>${css}</style>${html.join("")}`);
    const c = spawn(CHROME, ["--headless=new", "--hide-scrollbars", "--no-first-run", "--allow-file-access-from-files", "--user-data-dir=" + join(tmp, "chrome" + at), `--window-size=${SIZE.w},${SIZE.h * html.length}`, "--virtual-time-budget=6000", "--screenshot=" + shot, "file://" + page], { stdio: "ignore" });
    /* Chrome writes the picture and then sometimes does not end by itself */
    const size = () => existsSync(shot) ? statSync(shot).size : 0; for (let i = 0, was = 0; ; i++) { await new Promise((r) => setTimeout(r, 200)); const now = size(); if (now && now === was) break; was = now; if (i > 200) { c.kill(); throw new Error("Chrome made no picture"); } }
    c.kill(); await new Promise((r) => c.exitCode !== null || c.signalCode ? r() : c.once("exit", r)); execFileSync("ffmpeg", ["-y", "-v", "error", "-i", shot, "-vf", `untile=1x${html.length}`, "-start_number", String(at), join(tmp, "f%04d.png")]); rmSync(join(tmp, "chrome" + at), { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
async function gif(name, F) {
    const tmp = mkdtempSync(join(tmpdir(), "gifs-")), jobs = Array.from({ length: Math.ceil(F.length / SIZE.per) }, (_, i) => i * SIZE.per), out = join(OUT, name + ".gif"), time = F.reduce((a, f) => a + f.ms, 0), file = (i) => join(tmp, `f${String(i).padStart(4, "0")}.png`);
    await Promise.all([0, 1, 2, 3, 4, 5].map(async () => { while (jobs.length) { const at = jobs.shift(); await sheet(F.slice(at, at + SIZE.per).map((f) => device(f, tmp)), at, tmp); } })); if (readdirSync(tmp).filter((f) => /^f\d+\.png$/.test(f)).length !== F.length) throw new Error(name + ": frames are missing");
    let left = (STILL[name] ?? .55) * time; const still = F.findIndex((f) => (left -= f.ms) <= 0); writeFileSync(join(tmp, "list.txt"), F.map((f, i) => `file '${file(i)}'\nduration ${f.ms / 1000}`).join("\n") + `\nfile '${file(F.length - 1)}'`);
    execFileSync("ffmpeg", ["-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", join(tmp, "list.txt"), "-vf", "split[a][b];[a]palettegen=max_colors=64:stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle", "-fps_mode", "vfr", "-loop", "0", out]); execFileSync("ffmpeg", ["-y", "-v", "error", "-i", file(still), "-vf", "split[a][b];[a]palettegen=max_colors=64[p];[b][p]paletteuse=dither=none", join(OUT, name + ".png")]);
    rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); console.log(`${name}: ${F.length} frames, ${time / 1000} s, ${Math.round(statSync(out).size / 1000)} KB`);
}

/* each animation is played in a process of its own, so none starts with what another left */
if (process.argv[2] === "--play") { const h = await hands(); SCRIPTS[process.argv[3]](h); h.wait(600); writeFileSync(process.argv[4], JSON.stringify(h.frames)); process.exit(0); }
const only = process.argv[2]?.split(","); mkdirSync(OUT, { recursive: true });
for (const name of only ?? Object.keys(SCRIPTS)) { const dir = mkdtempSync(join(tmpdir(), "play-")), file = join(dir, "frames.json"); execFileSync(process.execPath, [ME, "--play", name, file], { stdio: ["ignore", "ignore", "inherit"], maxBuffer: 1e9 }); const f = JSON.parse(readFileSync(file)); rmSync(dir, { recursive: true }); await gif(name, merged(f)); }
