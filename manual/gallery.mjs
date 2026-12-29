// Every device, module and modulator that has a picture of its own, drawn by Bitlock itself. For manual/pictures.html (build.mjs), checked by test/gallery.test.mjs.
import { createRequire } from "node:module"; import { mkdtempSync } from "node:fs"; import { tmpdir } from "node:os"; import { join } from "node:path"; import { fileURLToPath, pathToFileURL } from "node:url";
import { stage, DEVICES, MODULES, PATCHES, ascii } from "../test/stage.mjs";
const here = (f) => fileURLToPath(new URL(f, import.meta.url)), out = join(mkdtempSync(join(tmpdir(), "gallery-")), "faces.mjs");
await createRequire(here("../../schwung-movy/package.json"))("esbuild").build({ entryPoints: [here("../move/faces/index.mjs")], bundle: true, format: "esm", outfile: out, plugins: [{ name: "shared", setup(b) { b.onResolve({ filter: /^\/data\/UserData\/schwung\/shared\// }, (a) => ({ path: here("../../schwung/src/shared/" + a.path.slice(29)) })); } }] });
const { faceFor } = await import(pathToFileURL(out));

const page = (m) => ({ page: m.module, knobs: m.knobs }), names = (p) => Array.from({ length: 8 }, (_, k) => p.knobs[k] ? ascii(p.knobs[k].name, 24) : ""), nameOf = (d) => d.name ?? d.file, face = (on, p) => faceFor(ascii(on, 24), names(p), ascii(p.page, 24));
/* knobs as Bitwig sets them say little on some pages: an equaliser is a flat line. These are turned, null stays */
const n = null, TURNED = {
    "Arpeggiator/Transpose 1-8": [.5, .57, .65, .5, .73, .65, .57, .42], "Arpeggiator/Vel 1-8": [1, .5, .7, .4, .9, .5, .75, .35], "Arpeggiator/Gate 1-8": [.6, .3, .9, .3, .6, 1, .3, .8], "Arpeggiator/Settings": [n, .34, n, n, n, n, .5],
    "Bend/Page 1": [.2, .7, n, 0, 1, .3], "DC Offset/Page 1": [.72], "EQ+/Gains": [.62, .5, .38, .5, .58, .66, .5, .42], "EQ+/Freqs": [], "EQ-2/EQ": [n, .72, .25, n, n, .3, n, n],
    "EQ-5/Gain": [.7, .4, .62, .5, .3], "EQ-DJ/EQ-DJ": [.75, .3, .62], "Focus/Page 1": [.7, .5, .6, 0], "HW CV Out/Main": [.7, .4], "Ladder/LFO": [n, n, .8, .17], "MIDI CC/CC Value": [.6, .3, .85, .5, .1, .7, .4, .95], "Note Transpose/Shift": [.67, .56, .5],
    "Sculpt/Page 1": [n, .7, .3, n, n, .6, n, .4], "Tilt/Page 1": [n, .72, .4], "Step MOD/1-8": [.9, .3, .6, .75, .15, .5, .85, .4], "Delay-4/Filters": [.2, .8, .6, .35, .9, .5, .7, .1], "Delay-4/Out/Pan": [.7, .2, .5, .8, .6, .35, .4, .65],
    "Note Filter/Filter": [.3, .75, .25, .8], "Test Tone/Sine": [.4, .6], "MIDI Program Change/Main": [.32], "MIDI Song Select/Page 1": [.1], "Channel Filter/1-8": [1, 0, 1, 1, 0, 0, 1, 0], "Channel Map/1-8": [0, .2, .2, .4, .27, .6, .4, .47],
    "Transpose Map/1-8": [0, 0, .18, .18, .36, .45, .45, .64], "Transpose Map/Mode": [.62, .5, .4], "Velocity Curve/Page 1": [.1, .7, .4, .95], "Tool/Tool": [.6, .4, .7], "Peak Limiter/Limiter": [.75, .8], "Sampler/Filter": [.125, .6, n, .6], "Sampler/Playhead": [n, n, n, n, .2, .1, .5], "Sampler/Page 1": [n, n, .25],
    "Reverb/Tone": [n, n, n, n, .4, .1, .6, .05], "Phase-4/Main": [.6, .6, .6, .5, .75], "Phase-4/Filter": [.6, .6, n, n, 0], "Phase-4/Filter FM": [.8, .3, .6, .5], "Phase-4/Mix": [.9, .5, .7, .3], "Phase-4/SM - B": [.5, .5, .25, .6, .7], "Phase-4/SM - Y": [.7, .75, .12, .5, n, .5], "Phase-4/SM - M": [.3, 0, .37, .7, n, n, .6], "Dynamics/Dyn": [.6, .85, .3, .3, .3, .7, .2, .5], "Stepwise/Velocities": [.9, .4, .6, .3, 1, .5, .7, .45], "Stepwise/Row1 (Red)": [n, .8, .4, .66],
    "Mid-Side Split/M/S": [.6, .4], "Multiband FX-3/Main": [.6, .35, .5], "Multi-note/Velocity Spreads": [.1, .3, .5, .2, .4, .6, .3, .7], "Multi-note/Chance": [1, .8, .6, .9, .5, .7, .3, .4], "Pitch Shifter/Main": [n, .7], "Freq Split/Channels": [.6, .3, .4, .7, .5, .4, .7, .6], "Harmonic Split/Channels": [.6, .3, .4, .7, .5, n, n, n],
    "XY FX/XY": [.7, .65], "XY Instrument/XY": [.3, .35], "De-Esser/Main": [n, n, n, .8], "Randomize/Page 1": [1, .4], "Humanize/Page 1": [n, .5, .6], "Delay+/Details": [n, n, n, n, .7], "Compressor+/Bands": [.7, .4, .6, .8, .3, .5, .4, .6], "Loud Split/Channels": [.6, .3, .4, .7, .5, .6], "Resonator Bank/Gain": [.6, .4, .7, .5, .3, .6],
    /* modules and modulators, by what they are called */
    "Union": [.4, .3, .6, .3], "Triangle": [.35, .2], "Sine": [.5, .15], "Sawtooth": [.7, .2], "Pulse": [.3, .15], "Phase-1": [.6, .1, .2], "Swarm": [.5, .5], "Wavetable": [.55, n, n, n, .4, .25], "Low-pass LD": [.5, .6], "Sallen-Key": [.5, .6], "SVF": [.5, .7, n, n, n, n, .4], "Low-pass MG": [.5, .7, n, n, .7], "Comb": [.4, .7],
    "Vowels": [.5, .6, .5, .5, .25, 23 / 26, 0, .3462], "Vector-4": [.75, .7], "Vector-8": [.3, .75], "XY": [.7, .65], "Random": [.62, n, n, n, n], "Mixer": [.8, .6, .4, .7, .3, .6, .5, .7], "Vibrato": [n, n, n, n, n, n, n, .9], "4-Stage": [.9, .4, .7, .2],
};
/* first pages that change with what you choose in Bitwig */
const MORE = [["Polymer", "Main, with Wavetable and Rasp", ["Wavetable", "Rasp"], []], ["Polymer", "Main, with Bite and Vowels", ["Bite", "Vowels"], []], ["Filter+", "Filter+, with Saturator and Vowels", ["Saturator", "Vowels"], []], ["Sweep", "Sweep, one filter into the other", ["XP", "Fizz"], [n, n, 1]]];
/* [id, title, what its pictures show, the devices in it]. The first ones are modules, by kind */
export const MODULE_GROUPS = [
    ["oscillators", "Oscillators", "In Polymer, Poly Grid, FX Grid and Note Grid. You see the wave as the knobs bend it. A detuned second voice is dotted. Bitwig does not tell Move which wavetable is loaded, so that picture stands for all of them.", "Polymer", "oscillator"],
    ["filters", "Filters", "In Polymer, Filter+, Sweep and the Grids. Low notes are on the left, high ones on the right, and grey is what comes through. The arrow shows where modulation takes the cutoff.", "Polymer", "filter"],
    ["shapers", "Waveshapers", "In Filter+, Sweep and the Grids. On the left the curve, on the right what it makes of a wave. Except for Saturator they have no page in Bitwig, so <a href=\"index.html#newpage\">make one from Move</a>.", "Filter+", "shaper"],
    ["modulators", "Modulators", "They bring their page to any device you add them to. The picture shows the movement, not where it is right now. Bitwig gives the other modulators no page. <a href=\"index.html#newpage\">Make one from Move</a> to turn their knobs. That page shows dials.", "Polymer", "modulator"],
    ["grid", "More Grid modules", "The other modules of the Grids that have a knob page.", "Poly Grid", "other"],
];
export const DEVICE_GROUPS = [
    ["synths", "Synths and samplers", "The first page of Polymer shows the chosen oscillator and filter, the sub, and the levels of oscillator, sub and noise. Pages of a module, such as Union or Vibrato, stand further up.", "Polymer|Polysynth|Phase-4|FM-4|Organ|Sampler"],
    ["drums", "Drums", "The drum itself, its number, and the hit as its knobs shape it: tune, decay, click and noise.", "v0 Kick|v0 Zap Kick|v1 Kick|v8 Kick|v9 Kick|v0 Snare|v1 Snare|v8 Snare|v9 Snare|v0 Hat|v1 Hat|v8 Hat|v9 Hat Closed|v9 Hat Open|v0 Tom|v1 Tom|v8 Tom|v9 Tom|v1 Clap|v8 Clap|v9 Clap|v1 Cowbell|v8 Cowbell|v0 Cymbal|v8 Cymbal|v9 Crash|v9 Ride|v8 Rimshot|v9 Rimshot|v8 Maracas|v8 Claves"],
    ["filterfx", "Filter devices", "Filter+ and Sweep show the filters that are in them, and the LFO. Between the two filters of Sweep, a plus means side by side and an arrow one into the other.", "Filter+|Sweep|Filter|Ladder|Comb|Resonator Bank|Vocoder"],
    ["eq", "Equalisers", "All bands add up to one curve.", "EQ+|EQ-2|EQ-5|EQ-DJ|Focus|Sculpt|Tilt"],
    ["dynamics", "Dynamics", "What goes in against what comes out, and a hit as it is pushed down and let go.", "Compressor|Compressor+|Dynamics|Over|De-Esser|Peak Limiter|Gate|Transient Control|Replacer"],
    ["drive", "Distortion", "On the left the bend, on the right a clean wave in dots and what becomes of it.", "Amp|Bit-8|Distortion|Saturator"],
    ["echoes", "Delays and reverbs", "The hit stands on the left, then comes what returns. Up is left, down is right.", "Delay+|Delay-1|Delay-2|Delay-4|Reverb|Convolution|Blur"],
    ["motion", "Movement and pitch", "Voices that drift, notches that wander, and overtones that are moved.", "Chorus|Chorus+|Flanger|Flanger+|Phaser|Phaser+|Tremolo|Ring-Mod|Treemonster|Rotary|Freq Shifter|Freq Shifter+|Pitch Shifter|Audio MOD|LFO MOD|Step MOD"],
    ["notes", "Note devices", "Played notes are dotted, and what becomes of them is solid.", "Arpeggiator|Stepwise|Note Repeats|Echo|Ricochet|Dribble|Strum|Multi-note|Latch|Bend|Humanize|Randomize|Quantize|Note Delay|Note Length|Note Transpose|Note Filter|Velocity Curve|Key Filter|Key Filter+|Micro-pitch|Transpose Map|Channel Filter|Channel Map|Note Receiver"],
    ["containers", "Containers and splits", "Layers and pads carry the names of what is inside. Splits show how loud each part is and where it stands between left and right.", "Drum Machine|Instrument Layer|FX Layer|Chain|XY Instrument|XY FX|Freq Split|Harmonic Split|Loud Split|Mid-Side Split|Transient Split|Multiband FX-2|Multiband FX-3"],
    ["tools", "Tools, hardware and MIDI", "The Tuner has no knobs. It shows the note you play and how far it is off.", "Tool|Dual Pan|DC Offset|Test Tone|Oscilloscope|Tuner|Audio Receiver|HW Instrument|HW FX|HW CV Out|HW Clock Out|MIDI CC|MIDI Program Change|MIDI Song Select"],
];
/* the pages of a device that have a picture; pages that share one stand together, also steps 1-8 and 9-16, or one row like the other */
export function pagesOf(d) {
    const list = [], kind = (p) => [...new Set(names(p).filter(Boolean).map((x) => x.replace(/\d+/g, "")))].sort().join(); (d.pages ?? []).forEach((p, i) => { const f = face(nameOf(d), p); if (!f) return; const same = list.find((x) => x.face === f.id || /\d/.test(names(p)[0]) && x.kind === kind(p)); if (same) same.pages.push(p.page); else list.push({ face: f.id, kind: kind(p), i, pages: [p.page] }); });
    return list;
}
/* a page that is a module or modulator stands with those, not again with each device */
export const shown = (p) => MODULES.some((m) => m.module === p.page && names(page(m)).join() === names(p).join());
const said = (l) => l.length > 4 ? [l[0] + " to " + l.at(-1)] : l;
/* those with a picture that stand in no group, and devices without one */
export const missing = () => { const l = DEVICE_GROUPS.flatMap((g) => g[3].split("|")); return DEVICES.filter((d) => pagesOf(d).length && !l.includes(nameOf(d)) && !/Grid$/.test(nameOf(d))).map(nameOf); };
export const dialsOnly = () => DEVICES.filter((d) => !pagesOf(d).length && !/Grid$|^Tuner$/.test(nameOf(d))).map(nameOf);

/* groups of { id, title, text, items: [{ name, pages, px }] } */
export async function gallery() {
    const s = await stage(), T = s.T, shoot = (d, i, key) => { s.show(d, i, { values: (TURNED[key] ?? []).map((v) => v ?? undefined) }); s.run(300); return s.shot(); }, out = [], had = new Set();
    for (const [id, title, text, on, kind] of MODULE_GROUPS) {
        const items = []; for (const m of MODULES.filter((x) => x.kind === kind || kind === "shaper" && x.module === "Saturator")) {
            const p = page(m), f = face(on, p), k = m.module + "\n" + names(p).join(); if (!f || had.has(k)) continue; had.add(k); const same = items.filter((x) => x.name === m.module).length;
            items.push({ name: m.module, pages: same ? ["second page"] : [], px: shoot({ file: on, pages: [p] }, 0, same ? "" : m.module) });
        }
        if (kind === "oscillator") { const d = PATCHES.find((x) => x.file === "Polymer: Scrawl"); items.push({ name: "Scrawl", pages: ["no knobs, so only on Polymer's first page"], px: shoot(d, 0) }); }
        if (kind === "shaper") items.sort((a, b) => (b.name === "Saturator") - (a.name === "Saturator"));
        out.push({ id, title, text, items });
    }
    for (const [id, title, text, list] of DEVICE_GROUPS) {
        const items = []; for (const n of list.split("|")) {
            const d = DEVICES.find((x) => nameOf(x) === n); if (!d) throw new Error("no device called " + n);
            if (n === "Tuner") { const { state, bytes, w } = s; state(T.PAGE, 0, 0, 1, 0, 1, 5, ...bytes(n), ...bytes("Main")); for (let k = 0; k < 8; k++) { state(T.PARAM, k, 0); state(T.OPTIONS, k); } const h = 815; state(T.TUNER, 0, 1, 127, ...w(316), h >> 14, h >> 7 & 127, h & 127, ...bytes("E2")); state(T.SYNCED, 0); s.run(300); items.push({ name: n, pages: [], px: s.shot() }); state(T.TUNER, 0, 0); continue; }
            const pages = pagesOf(d).filter((p) => !shown(d.pages[p.i])); if (!pages.length) throw new Error("no picture for " + n);
            for (const p of pages) {
                const first = d.pages[p.i].page; let px = shoot(d, p.i, n + "/" + first);
                if (/Layer$/.test(n)) { s.state(T.INSIDE, 0, 3, ...s.bytes(n === "FX Layer" ? "Delay+\nReverb\nFilter+" : "Polysynth\nSampler\nFM-4")); s.run(300); px = s.shot(); s.state(T.INSIDE, 0, 0); }
                if (n === "Drum Machine") { s.state(T.DRUMS, 0, 1, 36, 38, 1, 1, 1, 1, 0, 1, ...Array(10).fill(0), ...s.bytes("Snare")); s.run(300); px = s.shot(); s.state(T.DRUMS, 0, 0, 36, 36, ...Array(16).fill(0)); s.run(); }
                items.push({ name: n, pages: pages.length === 1 ? [] : said(p.pages), px });
            }
            for (const [name, pages, l, values] of MORE.filter((x) => x[0] === n)) { s.show({ file: n, pages: [d.pages[0], ...l.map((x) => page(MODULES.find((m) => m.module === x)))] }, 0, { values: values.map((v) => v ?? undefined) }); s.run(300); items.push({ name, pages: [pages], px: s.shot() }); }
        }
        out.push({ id, title, text, items });
    }
    return out;
}
