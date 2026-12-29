// The screens: every page of every Bitwig device, drawn by the real module. "node test/screens.test.mjs --update" after a wanted
// change writes the new pictures: screens.json (a hash per screen) and screens.png to look at.
import { existsSync, readFileSync, writeFileSync, mkdtempSync } from "node:fs"; import { createRequire } from "node:module"; import { tmpdir } from "node:os"; import { join } from "node:path"; import { fileURLToPath, pathToFileURL } from "node:url";
import { stage, DEVICES, PATCHES, ascii, hash, sheet } from "./stage.mjs"; import { own } from "./own.mjs";
const here = (f) => fileURLToPath(new URL(f, import.meta.url)), update = process.argv.includes("--update"); let bad = 0;
const ok = (c, t, why = "") => { console.log((c ? "ok  " : "FAIL ") + t + (c ? "" : ": " + why)); if (!c) bad++; };
const { build } = createRequire(here("../../schwung-movy/package.json"))("esbuild"), dir = mkdtempSync(join(tmpdir(), "bitlock-"));
/* the parts by themselves, once with today's Schwung and once with the copy Bitlock brings along */
const load = async (shared, name) => { const out = join(dir, name + ".mjs"); await build({ stdin: { contents: 'export * from "./faces/index.mjs"; export * from "./names.mjs"; export * from "./canvas.mjs"; export * from "./icons.mjs"; export * from "./faces/own.mjs"; export * from "./faces/slices.mjs"; export { fontWidth4x5 } from "/data/UserData/schwung/shared/param_pages/font4x5.mjs"', resolveDir: here("../move") }, bundle: true, format: "esm", outfile: out, plugins: [{ name: "s", setup(b) { b.onResolve({ filter: /^\/data\/UserData\/schwung\/shared\// }, (a) => ({ path: here(shared + a.path.slice(29)) })); } }] }); return import(pathToFileURL(out)); };
const { OWN, slicePicture, trackFace, inBar, ICONS, isBitwigs, iconOf, FACES, faceFor, smallFor, place, Canvas, noise, shortName, shortNames, shortOption, startOf, fontWidth4x5 } = await load("../../schwung/src/shared/", "now");
const names = (p) => Array.from({ length: 8 }, (_, k) => p?.knobs[k] ? ascii(p.knobs[k].name, 24) : ""), title = (d) => ascii(d.name ?? d.file, 24);

/* the rules against Bitwig's real names */
let miss = [];
/* the Grids and the devices made with them can hold every module */
const modular = /^(Polymer|(Poly|FX|Note) Grid|Filter\+|Sweep)$/, pagesOf = (on) => on === "*" ? [...DEVICES, ...PATCHES].flatMap((d) => d.pages.map(names)) : [...DEVICES.find((x) => title(x) === on)?.pages ?? [], ...modular.test(on) ? PATCHES.filter((d) => /: (all|shapers|modulators)$/.test(d.file) || /: (converted|from .*)$/.test(d.file) && (d.name === on || on.endsWith("Grid") && d.name.endsWith("Grid"))).flatMap((d) => d.pages) : []].map(names);
for (const f of FACES) for (const on of f.on.split("|")) {
    if (!pagesOf(on).some((n) => place(f.at, n))) { miss.push(on + " " + Object.values(f.at)); continue; }
    if (!f.when) for (const r in f.may) if (!f.on.split("|").some((o) => pagesOf(o).some((n) => place(f.at, n) && place({ r: f.may[r] }, n))) && !(f.on !== "*" && FACES.some((g) => g !== f && g.draw === f.draw && g.on === "*"))) miss.push(on + " may " + f.may[r]);
}
{   /* every module gets the picture made for it, whatever else has knobs of these names */
    for (const [on, group] of [["Poly Grid", "Poly Grid: all"], ["Delay+", "Delay+: modulators"], ["FX Grid", "Delay+: modulators"], ["Sweep", "Filter+: shapers"]]) { const all = PATCHES.find((d) => d.file === group).pages, got = all.map((p) => faceFor(on, names(p), ascii(p.page, 24))), plain = all.filter((p, i) => !got[i]).map((p) => p.page); ok(new Set(got.filter(Boolean).map((f) => f.id)).size === got.filter(Boolean).length && !plain.length, `${on}: ${all.length} pages of ${group.split(": ")[1]}, each with a picture of its own`, plain.join() + got.map((f, i) => all[i].page + " " + f?.id)); }
    const guest = (...n) => !!faceFor("Poly Grid", [...n, ...Array(8 - n.length).fill("")], "Perform"); ok(guest("Heat", "Shred") && guest("Cutoff", "Heat") && !guest("Cutoff", "Reso", "Heat") && !faceFor("Delay+", ["Heat", ...Array(7).fill("")], "Mine"), "a page of shapers shows them, one where they are guests keeps its dials");
    const mine = [["Pitch", "PW", "Cutoff", "Reso"], ["Cutoff", "Reso", "Drive"], ["Shape", "Sync", "Pitch"]].map((n) => [...n, ...Array(8 - n.length).fill("")]); ok(["Poly Grid", "FX Grid", "Note Grid"].every((d) => mine.every((n) => !faceFor(d, n, "Mine"))), "pages you mixed yourself in a Grid show dials");
}
ok(!miss.length, `all ${FACES.length} pictures find their knobs in the real devices`, miss.join("; "));
const wide = new Set(), twice = [], starts = [];
for (const d of [...DEVICES, ...PATCHES]) d.pages.forEach((p, i) => {
    const seen = {}; names(p).forEach((n, k) => {
        if (!n) return; const s = shortName(n), face = faceFor(title(d), names(p), ascii(p.page, 24)); if (!s || s.includes("?") || fontWidth4x5(s) > 31) wide.add(n + "=" + s); if (seen[s] && seen[s] !== n) twice.push(`${d.file} ${i} ${s}`); seen[s] = n;
        if (face && Math.abs(startOf(title(d), n, ascii(p.page, 24)) - p.knobs[k].origin) > .01 && !(p.page === "Sweep" && n === "Cutoff")) starts.push(d.file + " " + p.page + " " + n);
    });
});
ok(!wide.size, "short names fit and can be read", [...wide].join()); ok(!twice.length, "no two knobs of a page share a short name", twice.join()); ok(!starts.length, "value lines start where Bitwig's knobs rest", starts.join());
ok(["Low-pass (2-", "High-pass 4?", "Dotted quart", "8th note", "true", "Low-shelf", "16th", "lowpass24"].map(shortOption).join() === "LP 2,HP 4,1/4D,1/8,ON,Low-shelf,16th,LP 24", "short option names", ["Low-pass (2-", "High-pass 4?", "Dotted quart", "8th note", "true", "Low-shelf", "16th", "lowpass24"].map(shortOption).join());

/* every picture over the whole range of its knobs, alone and as the dotted normal sound */
const INFO = [undefined, { pads: null, inside: { count: 0, names: [] } }, ...[["Swarm", "Comb"], ["", "Ripple"], ["Wavetable", "Vowels"], ["New one", "Fizz"], ["Bite", "New one"], ["", "XP", "Fizz"], ["Saturator", "Comb", "Vowels"]].map((names) => ({ inside: { count: 0, names } })), { pads: { base: 36, lane: 41, pads: Array(16).fill(1), name: "A long drum name" }, inside: { count: 9, names: ["Polysynth", "x", "A layer with a long name"] } }];
let broken = [], most = 0, c = new Canvas();
for (const f of FACES) for (let t = 0; t < 60; t++) {
    const v = {}; Object.keys({ ...f.at, ...(t % 3 ? f.may : {}) }).forEach((r, i) => v[r] = t === 0 ? 0 : t === 1 ? 1 : t === 2 ? .5 : noise(t * 131 + i * 17 + f.id)); c.clear(); c.ghost = t % 4 === 3; const who = f.on + " " + Object.values(f.at)[0];
    try { f.draw(c, v, INFO[t % INFO.length]); const l = c.strokes(); most = Math.max(most, l.length / 5); if (l.some((x) => !Number.isInteger(x)) || !l.length && !c.ghost) broken.push(who + " at " + t); for (let i = 0; i < l.length; i += 5) if (l[i] < 0 || l[i + 1] < 9 || l[i] + l[i + 2] > 128 || l[i + 1] + l[i + 3] > 39) broken.push(who + " leaves its place"); } catch (e) { broken.push(who + ": " + e.message); }
}
ok(!broken.length, "pictures over the whole range of every knob", broken.slice(0, 5).join("; ")); ok(most < 700, `at most ${most} strokes in a picture`, "too many");

/* the pictures of Bitlock's own pages: every setting at its ends and between them */
const RANGE = { chance: [0, 100], len: [.25, 16], vel: [1, 127], micro: [-50, 50], rep: [1, 8], curve: [-100, 100], tr: [-24, 24], end: [-100, 100], fall: [-100, 100], cycle: [1, 8], pass: [1, 255], gain: [0, 100], release: [0, 127], timbre: [-100, 100], pressure: [0, 100], spread: [0, 100], pan: [-100, 100], bpm: [20, 666], volume: [0, 1], amount: [0, 1], accent: [0, 1], root: [0, 11], fixed: [0, 127], grid: [0, 5], lock: [0, 8], depth: [0, 100], pattern: [0, 17], octaves: [0, 4], gate: [5, 100], latch: [0, 2], human: [0, 100] };
const WORDS = { perBar: [4, 6, 8, 12, 16, 24, 32, 48], bars: [0, 1, 2, 4, 8, 16], count: [0, 1, 2, 4], then: ["PLAY", "REC NEXT", "ARR"], cond: ["ALWAYS", "1ST", "1:2", "3:4", "8:8", "CYCLE"], rate: ["", "4th", "8th", "16th", "1/8T"], accentRate: ["", "2nd", "4th", "16th"], notes: [[0], [0, 2, 4, 5, 7, 9, 11]], pads: [Array(32).fill(0), Array.from({ length: 32 }, (_, p) => p % 3)], on: [[true], Array(16).fill(true), Array.from({ length: 64 }, (_, k) => k % 3 === 0), Array(64).fill(false)], scale: ["OFF", "MINOR"], name: ["DRUM", "KEYS"] };
broken = []; for (const [name, f] of Object.entries(OWN)) for (let t = 0; t < 200; t++) {
    const pick = (k, i) => k in WORDS ? WORDS[k][Math.floor(noise(t * 17 + i) * WORDS[k].length)] : k in RANGE ? ((n) => n * 4 % 1 ? n : Math.round(n * 4) / 4)(k === "len" || k === "volume" || k === "amount" || k === "accent" || k === "bpm" ? RANGE[k][0] + (t < 2 ? t : noise(t * 31 + i)) * (RANGE[k][1] - RANGE[k][0]) : Math.round(RANGE[k][0] + (t < 2 ? t : noise(t * 31 + i)) * (RANGE[k][1] - RANGE[k][0]))) : t < 2 ? !!t : noise(t * 13 + i) > .5;
    const info = Object.fromEntries([...Object.keys(RANGE), ...Object.keys(WORDS), "click", "auto", "free", "erase", "takes", "stay", "only"].map((k, i) => [k, k === "on" && name === "swing" ? t % 2 === 0 : k === "amount" && name === "quantize" ? t % 101 : pick(k, i)]));
    if (name === "shape") { const n = info.on.length, l = (q) => Array.from({ length: n }, (_, x) => noise(t * 71 + x * 3 + q)); if (t % 50 === 49) info.none = "NOT IN TRIGGER MODE"; info.base = t < 2 ? t : noise(t); info.to = l(1).map((v) => t < 2 ? t : v); info.old = l(2).map((v) => v < .2); }
    c.clear(); try { f.draw(c, {}, info); const l = c.strokes(); most = Math.max(most, l.length / 5); if (l.some((x) => !Number.isInteger(x)) || !l.length) broken.push(name + " at " + t); for (let i = 0; i < l.length; i += 5) if (l[i] < 0 || l[i + 1] < 7 || l[i] + l[i + 2] > 128 || l[i + 1] + l[i + 3] > 41) broken.push(name + " leaves its place"); } catch (e) { broken.push(name + ": " + e.message); }
}
ok(!broken.length, `${Object.keys(OWN).length} pictures of Bitlock's own pages at every setting`, [...new Set(broken)].slice(0, 5).join("; ")); ok(most < 900, `at most ${most} strokes in one of them`, "too many");
broken = []; for (let n = 0; n <= 64; n++) for (let t = 0; t < 40; t++) {   /* the slices: every count, any steps */
    const at = Array.from({ length: 16 }, (_, i) => noise(n * 977 + t * 31 + i) < .3 ? 0 : t < 2 ? (t ? n : 1) : 1 + Math.floor(noise(n * 71 + t * 13 + i) * n)), info = n < 2 ? { n: 0 } : { n, at, plain: [t % 16, 3], held: t % 3 ? -1 : t % 17, slice: t % 5 ? 1 + t % n : "-", head: t % 18 - 1 };
    c.clear(); try { slicePicture.draw(c, {}, info); const l = c.strokes(); most = Math.max(most, l.length / 5); if (l.some((x) => !Number.isInteger(x)) || !l.length) broken.push(n + " at " + t); for (let i = 0; i < l.length; i += 5) if (l[i] < 0 || l[i + 1] < 9 || l[i] + l[i + 2] > 128 || l[i + 1] + l[i + 3] > 39) broken.push(`${n} at ${t}: ${l.slice(i, i + 5)}`); } catch (e) { broken.push(n + " " + e.message); }
}
ok(!broken.length, "the slices of every count from 2 to 64", [...new Set(broken)].slice(0, 5).join("; ")); ok(most < 900, `at most ${most} strokes in one of these`, "too many");
ok(["1/16", "16th", "8th", "1/8T", "2nd", "", "odd"].map((x) => inBar(x, 5)).join() === "16,16,8,12,2,5,5", "rates as Bitwig words them"); ok(trackFace(["Volume", "Pan", "", ""])?.at.k1 === 1 && !trackFace(["Volume", "", ""]), "the track's page needs volume and pan");

/* what the module shows */
const s = await stage(), now = {}, cost = [], shots = new Map(), at = (f) => DEVICES.find((d) => d.file === f), keep = (k) => { const p = s.shot(); now[k] = hash(p); shots.set(k, p); cost.push([s.dev.strokes, k]); return p; };
let quiet = [];
for (const d of [...DEVICES, ...PATCHES]) for (let i = 0; i < (d.file.startsWith("Polymer: ") ? 1 : Math.max(1, d.pages.length)); i++) {
    const k = d.file + "/" + i, p = d.pages[i]; s.show(d, i); const rest = keep(k); if (!p?.knobs[0] || !faceFor(title(d), names(p), ascii(p.page, 24)) && i) continue;
    s.touch(0); if (hash(s.shot()) === hash(rest)) quiet.push(k + " touched"); s.release(0); s.dev.page = i; const lock = {}; p.knobs.forEach((q, n) => { if (q && n % 3 === 0) lock[n] = q.value > .5 ? q.value - .4 : q.value + .4; }); s.hold(5, lock); if (hash(keep(k + "/lock")) === hash(rest)) quiet.push(k + " held"); s.hold(null);
    if (hash(s.shot()) !== hash(rest)) quiet.push(k + " does not come back");
}
ok(!quiet.length, "touching and holding show, and letting go brings the page back", quiet.slice(0, 5).join("; "));
cost.sort((a, b) => b[0] - a[0]); ok(cost[0][0] < 1500, `at most ${cost[0][0]} strokes on a screen (${cost[0][1]})`, "too many");
const same = (a, b, from = 0, to = 64) => { for (let i = from * 128; i < to * 128; i++) if (a[i] !== b[i]) return false; return true; };
const poly = at("Polysynth"), filter = poly.pages.find((p) => p.page === "FILTER"), dials = s.show(at("Tilt"), { page: "Mine", knobs: filter.knobs.map((q, i) => i === 1 ? { ...q, name: "Wobble" } : q) }, { name: "Polysynth" }) ?? s.shot();
s.show(poly, filter); const pic = s.shot(); ok(!same(dials, pic, 9, 38), "a page someone changed keeps its dials"); s.show(poly, filter, { name: "Fat bass" }); ok(same(pic, s.shot(), 9, 55), "a renamed device keeps its picture");
s.show(poly, 6); const env = s.shot(); s.show(poly, { page: "ENVELOPE", knobs: poly.pages[6].knobs.map((q, i) => ({ ...q, name: "Knob " + "ABCDEFGH"[i] })) }); ok(!same(env, s.shot(), 9, 23) && !same(env, s.shot(), 33, 47), "envelope rows show Schwung's envelope");
s.show(at("FM-4"), 0); s.touch(1); ok(hash(s.shot()) !== now["FM-4/0"], "a switch says ON"); s.release(1);

/* more than four pages: the jog wheel reaches every page of every device, then the track's mix, and no further */
const long = DEVICES.filter((d) => d.pages.length > 4), lost = [], jog = (d) => { s.sent(); s.dev.in(0xb0, 14, d); s.run(); return s.sent().filter((m) => m[4] === s.T.PAGE_CMD).map((m) => m[5]); };
for (const d of long) { s.show(d, 0); if (hash(s.shot()) !== now[d.file + "/0"]) lost.push(d.file + " 1"); for (let i = 1; i < d.pages.length; i++) { const c = jog(1); if (c.length !== 1 || c[0] !== i) lost.push(`${d.file} ${i + 1} asks for ${c}`); s.show(d, i); if (hash(s.shot()) !== now[d.file + "/" + i]) lost.push(`${d.file} ${i + 1} looks different`); } if (jog(1)[0] !== d.pages.length) lost.push(d.file + " mix"); s.run(600); }
ok(long.length === 13 && !lost.length, `all ${long.reduce((n, d) => n + d.pages.length, 0)} pages of ${long.length} long devices open with the jog wheel (Phase-4: ${at("Phase-4").pages.length})`, lost.slice(0, 5).join("; "));

/* the device list: every device with its own icon, and a word about those without knobs */
const flags = { instrument: 16, "note-effect": 32, "audio-effect": 0 }, CLICK = 3, JOG = 14, tap = (c) => { s.dev.in(0xb0, c, 127); s.dev.in(0xb0, c, 0); s.run(); }, entry = (d) => [0, (d.pages.length ? 8 : 0) | (d.layers || d.pads || d.slots?.length ? 1 : 0) | flags[d.type], ascii(title(d), 18)];
ok(Object.values(ICONS).every((r) => r.length === 11 && r.every((x) => /^[#.]{11}$/.test(x))), "icons are 11 by 11"); const plain = DEVICES.filter((d) => !isBitwigs(title(d))).map(title); ok(!plain.length, `an icon for each of the ${DEVICES.length} devices`, plain.join()); const unused = Object.keys(ICONS).filter((k) => !["add", "stay", "power", "door", "mix", "plugin", "effect", "knobs", "crown"].includes(k) && !DEVICES.some((d) => iconOf(title(d)) === k)); ok(!unused.length, "no icon without a device", unused.join());
const list = new Set(), blankOnes = DEVICES.filter((d) => !d.pages.length); s.show(poly, 0); s.rack([entry(poly), [6, 8, "Track"]]); tap(CLICK); for (const d of DEVICES) { s.rack([entry(d), [6, 8, "Track"]]); list.add(keep("list/" + d.file) && now["list/" + d.file]); }
ok(list.size === DEVICES.length, `the device list shows all ${DEVICES.length}, each one different`, list.size + " different"); ok(blankOnes.length === 11 && blankOnes.every((d) => now[d.file + "/0"] && now["list/" + d.file]), "also the 11 without pages");
const many = ["Arpeggiator", "Polysynth", "EQ+", "Delay+", "Reverb", "FX Layer"].map((f, i) => { const e = entry(at(f)); return [i, e[1] | (i === 4 ? 2 : 0), e[2]]; }); many.push([10, 8 | 64 | 16, "Diva"], [11, 8 | 32, "My notes"]); s.rack([...many, [6, 8, "Track"]]); for (let i = 0; i < 12; i++) { keep("chain/" + i); s.dev.in(0xb0, JOG, 1); s.run(); }
ok(new Set(Array.from({ length: 10 }, (_, i) => now["chain/" + i])).size === 10 && now["chain/9"] === now["chain/11"], "the wheel walks along the chain and stops at its end"); tap(51); ok(iconOf("Diva", "plugin") === "plugin" && iconOf("My notes", "note") === "note" && iconOf("Lead", "instrument") === "synth" && iconOf("Dirt") === "effect" && iconOf("Dirt", "") === "effect", "renamed devices and plug-ins get the icon of their kind");

/* containers name what is inside, and a drum machine shows its pads */
s.show(at("Instrument Layer"), 0); const none = s.shot(); s.state(s.T.INSIDE, 0, 4, ...s.bytes("Polysynth\nSampler\nFM-4")); s.run(); const named = keep("info/layers"); ok(!same(none, named, 9, 38), "layers are named"); s.state(s.T.INSIDE, 0, 0); s.run(); ok(hash(s.shot()) === hash(none), "and lose their names again");
s.show(at("Drum Machine"), 0); const bare = s.shot(); s.state(s.T.DRUMS, 0, 1, 36, 38, 1, 1, 1, 1, 0, 1, ...Array(10).fill(0), ...s.bytes("Snare")); s.run(); ok(!same(bare, keep("info/pads"), 9, 38), "the pads as they lie on Move"); s.state(s.T.DRUMS, 0, 0, 36, 36, ...Array(16).fill(0)); s.run();

/* plug-ins: only the names of their knobs are known */
const knobs = (...n) => ({ page: "Performance", knobs: n.map((name, i) => name && { name, value: .2 + i * .09, shown: "" + i, steps: 0 }) }), like = (...n) => { const q = knobs(...n).knobs.map((x) => x ? x.name : ""); while (q.length < 8) q.push(""); return [!!faceFor("Diva", q), smallFor(q).length]; };
const wrong = [[["Cutoff", "Resonance", "Drive"], [true, 0]], [["VCF Freq", "VCF Res"], [true, 0]], [["Volume", "", "", "Filter Cutoff", "Filter Reso"], [true, 0]], [["Attack", "Decay", "Sustain", "Release"], [false, 1]], [["Env 1 Attack", "Env 1 Decay", "Env 1 Sustain", "Env 1 Release", "Amp Att", "Amp Dec", "Amp Sus", "Amp Rel"], [false, 2]],
    [["Frequency", "Gain"], [false, 0]], [["Reso"], [false, 0]], [["Macro 1", "Macro 2", "Macro 3"], [false, 0]], [["Attack", "Release", "Ratio", "Mix"], [false, 0]]].filter(([n, w]) => like(...n).join() !== w.join()); ok(!wrong.length, "plug-ins borrow the filter and the envelope, and nothing else", JSON.stringify(wrong)); ok(!faceFor("Tilt", ["Cutoff", "Reso", "", "", "", "", "", ""]), "Bitwig's own devices borrow nothing");
for (const [k, n] of [["filter", ["Osc Mix", "Detune", "", "", "Cutoff", "Env", "Resonance", "Output"]], ["envelope", ["Attack", "Decay", "Sustain", "Release", "Volume"]], ["dials", ["Macro 1", "Macro 2", "Macro 3"]]]) { s.show({ pages: [] , file: "Diva" }, knobs(...n)); keep("plugin/" + k); }

/* playing: the picture follows Bitwig's live value, but a knob under the hand leads */
s.show(poly, filter); s.state(s.T.TRANSPORT, 0, 1, ...s.w(1240), 0); const live = (v) => { s.state(s.T.LIVE, 0, ...filter.knobs.flatMap((q, k) => s.w(s.to14(k ? q.value : v)))); s.run(); return s.shot(); }, f0 = filter.knobs[0].value;
const still = live(f0), moved = live(f0 - .3); ok(!same(still, moved, 9, 38), "a modulated knob moves the picture"); live(f0); s.dev.in(0x90, 0, 127); for (let i = 0; i < 30; i++) { s.dev.in(0xb0, 71, 127); s.run(20); } ok(!same(still, s.shot(), 9, 38), "a turned knob moves the picture before Bitwig answers"); s.release(0); s.run(2000);
live(f0); s.state(s.T.VALUE, 18, 0, 1); ok(same(live(f0), live(f0 - .3), 9, 38), "motion switched off: the picture stays"); s.state(s.T.VALUE, 18, 0, 0); ok(!same(live(f0), live(f0 - .3), 9, 38), "and on again"); live(f0); s.state(s.T.TRANSPORT, 0, 0, ...s.w(1240), 0);

/* levels in the mixer: beside volumes, not beside pans, and gone when switched off. Their highest point stays a second, then falls without a message */
{
    const key = (c, v) => { s.dev.in(0xb0, c, v); s.run(); }, mixer = () => { key(49, 127); s.dev.in(0x90, 16, 100); s.dev.in(0x80, 16, 0); key(49, 0); s.run(2200); }, loud = (v) => { s.state(s.T.METER, 0, ...Array(16).fill(v)); s.run(); return s.shot(); };
    const show = (kind) => { s.state(s.T.MIXER, 127, kind, 4, 0, ...s.bytes("X")); for (let i = 0; i < 16; i++) { s.state(s.T.TRACK, i, i ? 1 : 5, 0, 60, 90, ...s.bytes("T" + i)); s.state(s.T.MIXER, i, kind, 9, ...s.w(8192), ...s.bytes("0")); } s.run(); };
    mixer(); show(0); const none = s.shot(), some = loud(100), less = loud(40); s.run(1300); const rest = s.shot(); ok(!same(none, some) && !same(some, less) && !same(less, rest), "levels move, and their peaks fall");
    s.state(s.T.VALUE, 19, 0, 1); s.run(); ok(same(s.shot(), none), "levels switched off: the mixer as it was"); s.state(s.T.VALUE, 19, 0, 0); key(14, 1); show(1); ok(same(loud(20), loud(120)), "no levels beside pans"); key(14, 127); mixer(); s.state(s.T.METER, 0);
    /* a tuner */
    s.state(s.T.PAGE, 0, 0, 1, 0, 1, 5, ...s.bytes("Tuner"), ...s.bytes("Main")); for (let k = 0; k < 8; k++) s.state(s.T.PARAM, k, 0); const ear = (sure) => { s.state(s.T.TUNER, 0, 1, sure, 3, 116, 0, 17, 24, ...s.bytes("A3")); s.run(); return s.shot(); }, quiet = ear(0), a = ear(127), gone = ear(0); s.run(1700); ok(!same(quiet, a) && same(a, gone) && same(quiet, s.shot()), "a note stays for a moment when it has gone, then the page asks for one"); s.state(s.T.TUNER, 0, 0);
    s.state(s.T.MIXER, 127, 0, 2, 0); for (let i = 0; i < 16; i++) { s.state(s.T.MIXER, i, 0, 0, 0, 0); s.state(s.T.TRACK, i, 0, 0, 0, 0); } s.state(s.T.TRACK, 0, 5, 0, 60, 127, ...s.bytes("Bass")); s.state(s.T.TRACK, 1, 1, 0, 60, 127, ...s.bytes("Lead")); s.run(2200);   /* as before */
}

/* a held note: its large name follows the knob before Bitwig answers */
{
    const hold = () => { s.dev.in(0x90, 16, 100); s.state(s.T.HELD, 0, 0, 1, 60, 0, 0, 0, 100, 0, 100, 100, 0, 50, 1, 0, 100, 64, 0, 100, 50, 0, 100, 0, 100, 0, 1, 0, 1, 0, 100, 0, 100); s.run(300); }; hold(); s.dev.in(0xb0, 3, 127); s.dev.in(0xb0, 3, 0); s.run(300);
    const c3 = s.shot(); for (let i = 0; i < 30; i++) s.dev.in(0xb0, 78, 1); s.run(40); ok(!same(c3, s.shot(), 9, 38), "a held note's name follows the transpose at once"); s.dev.in(0xb0, 3, 127); s.dev.in(0xb0, 3, 0); s.run(300); for (let i = 0; i < 2; i++) { s.dev.in(0xb0, 3, 127); s.dev.in(0xb0, 3, 0); } s.dev.in(0x80, 16, 0); s.run(2200);
}

/* all screens that are no page of a device */
const before = new Set(shots.keys()), names2 = new Map(), twin = []; own(s, (k) => { const h = hash(keep(k)); if (names2.has(h)) twin.push(names2.get(h) + " = " + k); names2.set(h, k); }); ok(!twin.length, `${shots.size - before.size} screens of Bitlock itself, each one different`, twin.join("; ")); ok(Math.max(...cost.map((x) => x[0])) < 1500, "and none of them takes long to draw");

const file = here("screens.json"), was = existsSync(file) ? JSON.parse(readFileSync(file)) : {}, changed = Object.keys({ ...was, ...now }).filter((k) => was[k] !== now[k]);
if (update) {
    writeFileSync(file, JSON.stringify(now, null, 1) + "\n"); const big = []; for (const d of DEVICES) d.pages.forEach((p, i) => { const k = d.file + "/" + i; if (faceFor(title(d), names(p), ascii(p.page, 24)) || smallFor(names(p)).length) big.push(shots.get(k), shots.get(k + "/lock") ?? shots.get(k)); }); for (const k of shots.keys()) if (/^(Poly( Grid|mer)|Filter\+|Delay\+): .*\d$/.test(k)) big.push(shots.get(k), shots.get(k + "/lock") ?? shots.get(k)); for (const [k, p] of shots) if (/^(list|chain|info|plugin)\//.test(k)) big.push(p);
    sheet(here("screens.png"), big, 8, 2); sheet(here("own.png"), [...shots].filter(([k]) => !before.has(k)).map((x) => x[1]), 6, 2); console.log(`${changed.length} screens written, ${big.length} pictures in screens.png`);
} else ok(!changed.length, `${Object.keys(now).length} screens as saved`, changed.slice(0, 8).join(", ") + (changed.length > 8 ? ` and ${changed.length - 8} more` : ""));
ok(shortNames(["Freq", "Filt Freq", "Reso", ""]).join() === "FREQ,FILFRQ," + shortName("Reso") + "," && shortNames(["Freq", "Freq"]).join() === "FREQ,FREQ", "knobs of several devices on one page read differently");
const pinned = await load("../../schwung-movy/dist/schwung-js/shared/", "pinned"); ok(pinned.FACES.length === FACES.length && pinned.shortName("Attack") === shortName("Attack"), "the standalone copy of Schwung has all we need");
process.exit(bad ? 1 : 0);
