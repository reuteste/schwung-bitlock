/* Bitlock on Move: gestures, lights and screen. Bitwig owns the data, see mirror.mjs. */
import { setLED, setButtonLED, invalidateLedCache } from "/data/UserData/schwung/shared/input_filter.mjs";
import { drawFooter, movyHeaderFor, renderPageMovy } from "/data/UserData/schwung/shared/param_pages/render_page_movy.mjs";
import { buildMetaIndex } from "/data/UserData/schwung/shared/param_pages/param_meta.mjs";
import { fontPrint, fontWidth } from "/data/UserData/schwung/shared/param_pages/font_tamzen6x12.mjs";
import * as C from "/data/UserData/schwung/shared/constants.mjs";
import { Link, T, V } from "./link.mjs";
import { Mirror, NONE, KNOBS, STEPS, LONG, TRACKS, STRIPS, MASTER, hiLo, to14, amount14 } from "./mirror.mjs";
import { MODES, modeOf } from "./modes/index.mjs";
import { scaleOf } from "./modes/melodic.mjs";
import { header, touchHeader, picturePage, emptyPage, chainPage } from "./look.mjs"; import { iconOf, fullName } from "./icons.mjs"; import { OWN, trackFace } from "./faces/own.mjs";
import { mixerPage, crossPage, typePage, levelBars, tunerPage, clipsPage, tracksPage, lengthPage, countPage, chordPage, listPage, filterLine, filterPage, connectPage, fadeHeader } from "./screens.mjs";
import { shortName, shortNames, shortOption, startOf } from "./names.mjs";
import { Voice, sayOf, nameOf, noteOf, chordOf, settingOf, runsOf } from "./speech.mjs";
import { faceFor, smallFor } from "./faces/index.mjs"; import { slicePicture } from "./faces/slices.mjs"; import { SLICE, COUNT, LEAST, sliceAt, valueOf, lockTo, countOf } from "./slices.mjs"; import { SHAPES, height, away } from "./shapes.mjs";

const PAD0 = 68, PADS = 32, STEP0 = 16, LEDS_PER_TICK = 12;
const REST = 200, ECHO = 700, TAP = 600, FACE = 1000, DRAW_EVERY = 33, KNOB_EVERY = 20, TURN = .005;
const NN = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"], noteName = (n) => NN[n % 12] + (Math.floor(n / 12) - 2);
/* Move's palette by hue, for track colours that come from Bitwig as RGB */
const HUES = [[0, C.BrightRed], [25, C.BrightOrange], [52, C.VividYellow], [80, C.BrightLime], [120, C.NeonGreen], [155, C.TealGreen],
    [178, C.CyanTeal], [205, C.AzureBlue], [228, C.RoyalBlue], [262, C.BlueViolet], [282, C.ElectricViolet], [305, C.HotMagenta], [330, C.NeonPink], [360, C.BrightRed]];
export function ledFor(r, g, b) {
    const mx = Math.max(r, g, b), d = mx - Math.min(r, g, b);
    if (d < 20) return mx > 90 ? C.OffWhite : C.LightGrey;
    let h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60;
    return HUES.reduce((a, x) => Math.abs(x[0] - h) < Math.abs(a[0] - h) ? x : a)[1];
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), signed = (v) => (v > 0 ? "+" : "") + v;
const CONDS = ["ALWAYS", "1ST", "!1ST", "PRE", "!PRE", "KEY", "!KEY", "FILL", "!FILL", "1:2", "2:2", "1:3", "1:4", "2:4", "3:4", "4:4", "1:8", "CYCLE"];
/* Trig settings, in wire order. wire: value as sent to Bitwig */
const FIELDS = [
    { label: "VEL", name: "Velocity", def: 100, min: 1, max: 127, q: 1, wire: (v) => v, fmt: (v) => "" + v },
    { label: "LEN", name: "Length", def: 1, min: .25, max: 16, q: .25, wire: (v) => Math.round(v * 100), fmt: (v) => v.toFixed(2).replace(/\.?0+$/, "") },
    { label: "PROB", name: "Chance", def: 100, min: 0, max: 100, q: 1, wire: (v) => v, fmt: (v) => v + "%" },
    { label: "COND", name: "Condition", def: 0, min: 0, max: CONDS.length - 1, q: 1, options: CONDS, wire: (v) => v },
    { label: "MICRO", name: "Microtiming", def: 0, min: -50, max: 50, q: 1, wire: (v) => v + 50, fmt: signed },
    { label: "RETRG", name: "Retrig", def: 1, min: 1, max: 8, q: 1, wire: (v) => v, fmt: (v) => v <= 1 ? "OFF" : "x" + v },
    { label: "CURVE", name: "Retrig Curve", def: 0, min: -100, max: 100, q: 1, wire: (v) => v + 100, fmt: signed },
    { label: "TRANS", name: "Transpose", def: 0, min: -24, max: 24, q: 1, wire: (v) => v + 64, fmt: signed },
];

const both = (v) => v + 100;
const REPEAT = [
    { label: "CYCLE", name: "Cycle Length", def: 1, min: 1, max: 8, q: 1, wire: (v) => v, fmt: (v) => v < 2 ? "OFF" : "" + v },
    { label: "PASS", name: "Plays On Pass", def: 1, min: 1, get max() { return Math.max(1, (1 << cycleLen()) - 1); }, q: 1, wire: (v) => v, fmt: (v) => cycleLen() < 2 ? "-" : Array.from({ length: cycleLen() }, (_, i) => v >> i & 1 ? "X" : "-").join(""), below: (v) => cycleLen() < 2 ? "-" : Array.from({ length: cycleLen() }, (_, i) => v >> i & 1).reduce((a, b) => a + b) + "/" + cycleLen() },
    { label: "R.VEL", name: "Retrig Velocity End", def: 0, min: -100, max: 100, q: 1, wire: both, fmt: signed },
    { label: "R.CRV", name: "Retrig Velocity Curve", def: 0, min: -100, max: 100, q: 1, wire: both, fmt: signed },
];
const EXPRESSION = [
    { label: "SPRD", name: "Velocity Spread", def: 0, min: 0, max: 100, q: 1, wire: (v) => v, fmt: (v) => v + "%" },
    { label: "REL", name: "Release Velocity", def: 100, min: 0, max: 127, q: 1, wire: (v) => v, fmt: (v) => "" + v },
    { label: "GAIN", name: "Gain", def: 50, min: 0, max: 100, q: 1, wire: (v) => v, fmt: (v) => { const d = 60 * Math.log10(v / 50); return v < 2 ? "-INF" : (d > 0 ? "+" : "") + d.toFixed(Math.abs(d) < 10 ? 1 : 0) + "DB"; } },   /* 50 is 0 dB; the level is the cube */
    { label: "PAN", name: "Pan", def: 0, min: -100, max: 100, q: 1, wire: both, fmt: (v) => v ? (v < 0 ? "L" : "R") + Math.abs(v) : "C" },
    { label: "TIMB", name: "Timbre", def: 0, min: -100, max: 100, q: 1, wire: both, fmt: signed },
    { label: "PRESS", name: "Pressure", def: 0, min: 0, max: 100, q: 1, wire: (v) => v, fmt: (v) => v + "%" },
];
/* pages of a held step besides the sound: ui.trigPage 1-3, 8 field numbers each on the wire */
const HELD = [null, ["TRIG", FIELDS], ["REPEAT", REPEAT], ["EXPRESSION", EXPRESSION]];

/* Shift + step, by step 0-15. id: the setting in V; local: kept in ui.local; text: Bitwig words it */
const ONOFF = ["OFF", "ON"], part = (id, label, name) => ({ id, label, name, min: 0, max: 16383, q: 1, text: true }), pickOne = (id, label, name, options) => ({ id, label, name, min: 0, max: options.length - 1, q: 1, options });
/* when a clip starts, for the project; AUTO of a clip is this one */
const STARTS = ["OFF", "8", "4", "2", "1", "1/2", "1/4", "1/8", "1/16"];
const S_MIXER = 0, S_SHAPE = 3, S_TEMPO = 4, S_TAKES = 13, S_QUANT = 15, S_CLICK = 5, S_FILL = 12, S_DOUBLE = 14, S_ARP = 10, S_LOOP = 11, S_CLIP = 1;
/* in the order of Sequencer.GRIDS */
const STEP_LENGTHS = ["1/4", "1/8", "1/16", "1/32", "1/8T", "1/16T"];
/* as Bitwig has them, in the order of Setup.java */
const PATTERNS = ["OFF", "ALL", "UP", "UP-DN", "UP+DN", "DOWN", "DN-UP", "DN+UP", "FLOW", "RAND", "CONV U", "CONV D", "DIV U", "DIV D", "THMB U", "THMB D", "PNKY U", "PNKY D"], RATES = ["1/4", "1/4T", "1/8", "1/8T", "1/16", "1/16T", "1/32", "1/32T"], percent = (v) => v + "%";
/* how long a recorded loop gets, what comes then, and the bars before it */
const LOOPS = [0, 1, 2, 4, 8, 16], THEN = ["PLAY", "REC NEXT", "STOP", "LAST CLIP", "ANY CLIP", "ARR"], COUNTS = [0, 1, 2, 4];
const bars = (id, label, name, list, none) => ({ ...pickOne(id, label, name, list.map((n) => n ? n + (n > 1 ? " BARS" : " BAR") : none)), below: (v) => list[v] ? list[v] + " BAR" : none.split(" ").pop() });
/* a place or length in the clip: whole beats, with Shift single steps */
const inClip = (id, label, name, min, fmt, below) => ({ id, label, name, min, max: LONG - 1 + min, q: 1, snap: true, fmt, below });
const PANELS = {
    1: ["CLIP", [inClip(V.CLIP_START, "START", "Loop Start", 0, (v) => placeOf(v)), inClip(V.CLIP_LENGTH, "LEN", "Loop Length", 1, (v) => inBars(v), (v) => inBars(v).replace(/ STEPS$|S$/, "")), inClip(V.CLIP_PLAY, "PLAY", "Play Start", 0, (v) => placeOf(v)), pickOne(V.CLIP_LOOP, "LOOP", "Loop", ONOFF),
        { local: 10, id: -1, label: "PITCH", name: "Transpose The Clip", min: -48, max: 48, q: 1, fmt: signed, turn: transposeBy }, pickOne(V.CLIP_GRID, "STEP", "Step Length", STEP_LENGTHS)]],
    2: ["RECORDING", [{ ...pickOne(V.FREE, "QUANT", "Record Quantize", ["1/16", "OFF"]), flip: true }, pickOne(V.REPLACE, "OLD", "Old Notes", ["KEEP", "ERASE"]), pickOne(V.TAKES, "TAKES", "New Take", ONOFF)]],
    3: ["SHAPE", [{ local: 2, ...pickOne(-1, "SHAPE", "Shape", SHAPES), telling: true }, { local: 3, id: -1, label: "LEN", name: "Length In Steps", min: 1, max: STEPS, q: 1, fmt: (v) => v < 2 ? "CLIP" : "" + v }, { local: 4, id: -1, label: "SHIFT", name: "Shift", min: 0, max: STEPS - 1, q: 1, fmt: (v) => "" + v }, { local: 5, id: -1, label: "CURVE", name: "Curve", min: -100, max: 100, q: 1, fmt: signed },
        { local: 6, ...pickOne(-1, "OLD", "Locks Already There", ["KEEP", "REPLACE"]) }, { local: 7, id: -1, label: "KNOB", name: "Knob", min: 1, get max() { return m.params.reduce((a, p, k) => canAim(p, k) ? k + 1 : a, 1); }, q: 1, telling: true, fmt: () => aim() < 0 ? "NONE" : shortName(m.params[aim()].name) }, { local: 8, id: -1, label: "DEPTH", name: "Depth", min: -100, max: 100, q: 1, fmt: (v) => signed(v) + "%" }, { local: 9, ...pickOne(-1, "SIDES", "Sides Of The Knob", ["BOTH", "ONE"]) }]],
    4: ["TEMPO", [{ id: V.TEMPO, label: "BPM", name: "Tempo", min: 200, max: 6660, q: 1, step: 2, fmt: (v) => (v / 10).toFixed(1) }, pickOne(V.CLICK, "CLICK", "Metronome", ONOFF), { ...part(V.CLICK_VOLUME, "VOL", "Metronome Volume"), below: () => m.values[V.CLICK_VOLUME].text.replace(/ dB$/, "") }, pickOne(V.LAUNCH_ALL, "LAUNCH", "Launch Quantize", STARTS)]],
    6: ["SWING", [pickOne(V.SWING, "SWING", "Swing This Clip", ONOFF), part(V.SWING_AMOUNT, "AMT", "Swing Amount"), part(V.SWING_RATE, "RATE", "Swing Rate"), part(V.ACCENT, "ACC", "Accent Amount"), part(V.ACCENT_RATE, "A.RATE", "Accent Rate")]],
    7: ["PAD MODE", [pickOne(V.MODE, "MODE", "Mode", MODES.map((x) => x.name))]],
    8: ["KEY AND SCALE", [pickOne(V.ROOT, "KEY", "Key", NN), { id: V.SCALE, label: "SCALE", name: "Scale", min: 0, get max() { return Math.max(1, m.values[V.SCALE_COUNT].v - 1); }, q: 1, text: true }, pickOne(V.IN_KEY, "PADS", "Pads", ["ALL", "IN KEY"])]],
    9: ["VELOCITY", [{ id: V.FIXED, label: "FIXED", name: "Fixed Velocity", min: 0, max: 127, q: 1, fmt: (v) => v ? "" + v : "OFF" }, { ...pickOne(V.NO_PRESSURE, "PRESS", "Pad Pressure", ["ON", "OFF"]), flip: true }]],
    10: ["ARPEGGIO", [{ ...pickOne(V.ARP, "ARP", "Arpeggiator", PATTERNS), telling: true }, { ...pickOne(V.ARP_RATE, "RATE", "Rate", RATES), telling: true }, pickOne(V.ARP_OCT, "OCT", "Octaves", ["1", "2", "3", "4", "5"]), { id: V.ARP_GATE, label: "GATE", name: "Gate", min: 5, max: 100, q: 1, fmt: percent },
        { ...pickOne(V.LATCH, "LATCH", "Latch", ["OFF", "CHORD", "TOGGLE"]), telling: true }, { id: V.ARP_HUMAN, label: "HUMAN", name: "Humanize", min: 0, max: 100, q: 1, fmt: percent }, pickOne(V.ARP_PRESS, "PR>VEL", "Pressure Is Velocity", ONOFF)]],
    11: ["LOOP", [bars(V.LOOP_LENGTH, "LEN", "Loop Length", LOOPS, "BY HAND"), pickOne(V.LOOP_AFTER, "THEN", "After The Loop", ["PLAY", "NEXT", "STOP", "BACK", "RANDOM", "ARRANG"]), bars(V.COUNT_IN, "COUNT", "Count-In", COUNTS, "OFF")]],
    15: ["QUANTIZE", [{ local: 0, ...pickOne(-1, "GRID", "Grid", STEP_LENGTHS) }, { local: 1, id: -1, label: "AMT", name: "Amount", min: 0, max: 100, q: 1, fmt: (v) => v + "%" },
        pickOne(V.LAUNCH, "START", "Clip Start", ["AUTO", ...STARTS]), pickOne(V.PLAY_FROM, "FROM", "Clip Plays From", ["AUTO", "START", "LEGATO", "L/SYNC", "SYNC"])]],
};
/* Shift + jog click: the generator, and options kept in the Bitwig project */
const GEN = [
    { label: "HITS", name: "Hits", def: 4, min: 0, max: 64, q: 1, fmt: (v) => "" + v },
    { label: "STEPS", name: "Steps", def: 16, min: 1, max: 64, q: 1, fmt: (v) => "" + v },
    { label: "SHIFT", name: "Shift", def: 0, min: 0, max: 63, q: 1, fmt: (v) => "" + v },
    { label: "MODE", name: "Mode", def: 0, min: 0, max: 1, q: 1, options: ["EUCLID", "RANDOM"], telling: true },
    { label: "VEL", name: "Velocity Spread", def: 0, min: 0, max: 100, q: 1, fmt: (v) => v ? "+-" + v : "OFF" },
    { label: "LOCK", name: "Lock Knob", def: 0, min: 0, max: 8, q: 1, fmt: (v) => v ? "KNOB " + v : "OFF", telling: true },
    { label: "DEPTH", name: "Lock Spread", def: 30, min: 0, max: 100, q: 1, fmt: (v) => v + "%" },
];
const OPTS = [
    { id: V.ABSOLUTE, label: "LOCKS", name: "Locks", def: 0, min: 0, max: 1, q: 1, options: ["MOVE", "STAY"] },
    { id: V.FREE, label: "REC", name: "Recording", def: 0, min: 0, max: 1, q: 1, options: ["GRID", "FREE"] },
    { id: V.STILL, not: true, label: "MOTION", name: "Moving Pictures", def: 1, min: 0, max: 1, q: 1, options: ONOFF },
    { id: V.NO_LEVELS, not: true, label: "LEVELS", name: "Level Meters", def: 1, min: 0, max: 1, q: 1, options: ONOFF },
];
const FILTERS = ["CATEGORY", "CREATOR", "TAG", "LOCATION", "DEVICE", "FILE TYPE", "COLLECTION"], MIX = 6, CLICKED = 7, REMOTES = 8, GLOBAL = 9, SLOT = 64, FILTER_TURN = 12, PITCH_TURN = 8, DEVICES = 6;
/* pages of the mixer after the sends: the side of the crossfader each track is on, and the stems of the project in place of tracks */
const SIDES = 8, STEMS = 9;
/* the keyboard on the pads, from the top left; numbers are on the steps */
const KEYS = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ", " ", "-", ".", "&", "DEL", "ALL"];
/* Standalone: movy-host runs this file instead of Schwung and Move's own software is not there. Back never leaves;
   the power button or Shift + Back asks. */
const alone = () => !!globalThis.movy_host, LEAVE = ["STAY IN BITLOCK", "POWER OFF", "LEAVE TO SCHWUNG"];
/* which steps the generator would fill */
export function plan(hits, n, shift, random, len) {
    let on = Array.from({ length: n }, (_, i) => ((i + n - shift % n) % n) * Math.min(hits, n) % n < Math.min(hits, n));
    if (random) { let s = shift * 7919 + 17; const next = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648, order = on.map((_, i) => [next(), i]).sort((a, b) => a[0] - b[0]); on = Array(n).fill(false); order.slice(0, hits).forEach(([, i]) => on[i] = true); }
    return Array.from({ length: STEPS }, (_, i) => i < len && on[i % n]);
}

const M_CLIPS = 1, M_TRACKS = 2, NO_ROWS = Array(4).fill(NONE).join();   /* the screens behind Menu and Shift + Menu */
const m = new Mirror(ledFor);
const ui = { spage: 0, oct: 0, note: 48, touch: -1, trigPage: 0, panel: -1, local: [2, 100, 0, 1, 0, 0, 0, 1, 30, 0, 0], shaped: null, bank: 0, fader: 0, take: 0, picker: -1, copied: false, chord: false, used: false, downAt: 0, toast: "", toastTo: 0, wantPage: -1, wantTo: 0, wantLen: 0, lenTo: 0,
    arming: null, arranging: false, menu: 0, menuUsed: false, menuAt: 0, from: -1, clip: null, scenes: 0, rows: NO_ROWS, cursor: 0, named: "",   /* menu: which screen is open. clip: the one being copied, scenes: the first or second eight, rows: the tracks Bitwig was told, cursor: the line in the list of tracks, named: as rows, for the mixer */
    root: 0, slot: 0, force: 100, onStep: null, lent: new Map(), faceTo: 0,   /* of BUILD and OWN: the chord played last in each, how hard, the one on the held steps, the upper pads held now, and until when the screen shows the chord */
    newTrack: -1, leave: -1, slicesUp: 0, loading: false, listed: 0, onAdd: false, failed: 0, places: [], filterTurn: 0, carry: null, typing: false, words: "", refused: -1,
    tools: -1, gen: GEN.map((F) => F.def) };   /* from: the pattern being copied */
const btn = new Set();        /* buttons held now, by CC */
const pads = new Map();       /* pad -> notes it started, so its note-offs always match */
const hit = new Map();        /* pad -> how hard it was hit last */
const force = new Map();      /* pad -> { v, sent, at }: how hard it is pressed while it is held */
const drafts = new Map();     /* own chords just changed here, until Bitwig has told them back: place -> { notes, at } */
const taken = new Set();      /* pads whose note is being recorded */
const hand = new Map();       /* pads that play in the rhythm of Trigger mode, and how hard */
const guess = new Map();      /* step -> { on, to }: shown until Bitwig answers */
const edits = new Map();      /* knob -> { acc, base, at, sent }: lock or trig setting being turned on the held steps */
const knobs = new Map();      /* knob -> { v, at, sentAt, dirty }: normal value being turned */
const sets = new Map();        /* setting -> { v, at, sentAt, dirty }: being turned */
const faders = new Map();      /* track -> the same, in the mixer */
let morph = null;               /* { v, at, sentAt, dirty }: the volume knob, fading between scenes */
const tops = Array.from({ length: STRIPS * 2 }, () => ({ v: 0, at: 0 }));   /* the highest point of each level, held for a second */
let ear = null, heardAt = 0;     /* the last note a Tuner heard, which stays for a moment */
let steps = [], lane = -1, now = 0, redraw = true, drawnAt = 0;
/* Schwung's screen reader. seen: what draw() worked out about the knobs. hush: nothing is said, as it would talk into the music. Without Schwung there is none */
const voice = new Voice(), speaks = () => !alone() && typeof globalThis.host_send_screenreader === "function", hear = (t) => { if (speaks()) voice.event(now, t); };
let seen = null, hush = false, tuned = { note: "", off: 0 };

const link = new Link((p) => move_midi_external_send(p), (type, i, d) => {
    if (m.apply(type, i, d)) { ui.cursor = m.placeOf(m.sel); dropHold(); guess.clear(); knobs.clear(); sets.clear(); drafts.clear(); ui.picker = -1; ui.newTrack = -1; ui.wantPage = -1; ui.lenTo = 0; ui.spage = 0; }
    if (type === T.STEPS && !rhythmic()) for (const [x, g] of guess) if (x >> 4 === i && !!(m.flags[x] & 1) === g.on) guess.delete(x);
    if (type === T.TRIGGERS && !i && rhythmic()) for (const [x, g] of guess) if (m.rhythm.on[x] === g.on) guess.delete(x);
    if (type === T.PAGE && m.page.index === ui.wantPage) ui.wantPage = -1;
    if (type === T.RACK) rackMoved();
    if (type === T.TRACK && ui.panel === S_MIXER && named().join() !== ui.named) showMixer();   /* a group was folded */
    if (type === T.MIXER && i === ui.arming?.i && m.mixer.tracks[i].arm) { ui.arming = null; toast("ARM ON " + stripName(i)); }
    if (type === T.METER && m.levels) for (let n = i * 16; n < i * 16 + 16; n++) if (m.levels[n] >= tops[n].v) tops[n] = { v: m.levels[n], at: now };
    if (type === T.LOOPS) { if (ui.refused >= 0 && m.refused !== ui.refused) toast("TRACK HAS NO INPUT"); ui.refused = m.refused; }
    if (type === T.TUNER) { if (m.tuner?.sure) { ear = m.tuner; heardAt = now; } else if (heardAt) heardAt = m.tuner ? now : 0; }
    if (type === T.BROWSER && !i) { if (m.browser.open) { ui.menu = 0; ui.newTrack = -1; ui.tools = -1; } else { ui.typing = false; if (ui.loading) { ui.loading = false; ui.picker = -1; } } }
    if (type === T.DRUMS && m.drum.on && m.drum.lane !== lane) { lane = m.drum.lane; guess.clear(); }
    redraw = true;
}, () => { ui.rows = NO_ROWS; pads.clear(); force.clear(); hand.clear(); ui.typing = false; ui.carry = null; ui.refused = link?.up ? m.refused : -1; ui.lent.clear(); dropHold(); guess.clear(); knobs.clear(); m.sounding = []; m.head = m.headIn = NONE; m.held.step = NONE; ui.panel = -1; sets.clear(); drafts.clear(); faders.clear(); redraw = true; });

const holding = () => steps.length > 0, toast = (t) => { ui.toast = t; ui.toastTo = now + 1200; redraw = true; if (!hush) hear(sayOf(t)); };
/* the device list: what Bitwig sent, and a last line to add one */
const noDevice = (n) => n >= MIX && n <= GLOBAL, own = (x) => noDevice(x.number);
function listed() {
    const l = m.rack.items.slice(0, m.rack.count).filter(Boolean); if (m.rack.view === 1) return l;
    const d = l.filter((x) => !own(x)), c = ui.carry; if (c && d[c.from]) d.splice(c.to, 0, ...d.splice(c.from, 1));
    return [...d, { add: true, name: "+ ADD" }, ...l.filter(own)];
}
/* a device is carried along the chain while Shift is held; Bitwig hears of it once, when Shift is let go, and until it has moved it the list shows it there already */
function carry(d) {
    const x = inFront(), n = listed().findIndex((y) => y.add); if (ui.carry?.sent || !x) return; if (n < 2) return toast("ONLY ONE DEVICE");
    ui.carry ??= { number: x.number, name: x.name, from: ui.picker, to: ui.picker }; ui.picker = ui.carry.to = clamp(ui.carry.to + d, 0, n - 1);
}
function putDown() {
    const c = ui.carry; if (!c || c.sent) return; if (c.from === c.to || ui.picker < 0) { ui.carry = null; return; }
    flushKnobs(); link.cmd(T.DEVICE, [2, c.number, c.to]); c.sent = now; toast(c.name.toUpperCase().slice(0, 14) + " MOVED");
}
const nested = () => (m.page.groups[m.page.index] ?? 0) >= 20, clickedPage = () => m.page.groups[m.page.index] === CLICKED;
/* going in starts at the top, coming out lands where it went in */
function rackMoved() {
    const r = m.rack;
    if (r.depth !== ui.listed) { ui.onAdd = false; if (r.depth > ui.listed) { ui.places[ui.listed] = Math.max(0, ui.picker); if (ui.picker >= 0) ui.picker = 0; } else if (ui.picker >= 0) ui.picker = ui.places[r.depth] ?? 0; ui.listed = r.depth; }
    if (ui.onAdd && ui.picker >= 0) ui.picker = Math.max(0, listed().findIndex((x) => x.add));   /* a previewed device comes and goes above it */
    if (ui.carry?.sent && r.items[ui.carry.to]?.name === ui.carry.name) ui.carry = null;
    if (r.failed !== ui.failed) { ui.failed = r.failed; if (ui.picker >= 0) toast("EMPTY: FILL IN BITWIG"); }
}
const roomForTrack = () => m.tracks.some((t) => !t.exists);
/* the mixer shows eight tracks at a time, and on its last page the effect tracks and the master. */
const OTHERS = TRACKS / 8, banks = () => [...Array(Math.max(1, Math.ceil(m.shown.length / 8))).keys(), ...m.others.some((t) => t.exists) ? [OTHERS] : []];
/* the track in a column of the mixer, and beside a track button; -1 for none */
const column = (k) => ui.fader !== STEMS && ui.bank < OTHERS ? m.shown[ui.bank * 8 + k] ?? -1 : ui.bank * 8 + k, rowTrack = (r) => m.shown[m.group * 4 + r] ?? -1, rowGroups = () => Math.max(1, Math.ceil(m.shown.length / 4)), toRows = (n) => { m.group = clamp(n, 0, rowGroups() - 1); };
/* without folded groups these are eight in a row, which needs no names */
const named = () => { const l = Array.from({ length: 8 }, (_, k) => column(k)); return l.every((t, k) => t < 0 || t === ui.bank * 8 + k) ? [] : l.map((t) => t < 0 ? NONE : t); }, showMixer = () => { const l = named(); ui.named = l.join(); link.cmd(T.MIX_SHOW, [ui.fader, ui.bank, ...l]); };
/* where the shown eight are among those; when their tracks have gone, the next ones count */
const bankAt = () => { const b = banks(), i = b.findIndex((n) => n >= ui.bank); return i < 0 ? b.length : i; };
const turnBank = (d) => { const b = banks(), n = b[clamp(bankAt() + d, 0, b.length - 1)]; if (n !== ui.bank) { ui.bank = n; showMixer(); } };
const audio = () => !!m.track && m.clip.audio && !m.clip.notes;   /* its steps are its clips */
const isOn = (x) => guess.has(x) ? guess.get(x).on : rhythmic() ? m.rhythm.on[x] : !!(m.flags[x] & 1);
const silent = (x) => !rhythmic() && !!(m.flags[x] & 4);   /* a step with notes that are all muted */
const env = { m, ui, C, T, link, toast, noteName, holding, steps: () => steps, flushKnobs, releaseAll, renote, now: () => now, copying: () => btn.has(C.MoveCopy), get: (id) => Math.round(setting(id)), put: (id, v) => { sets.set(id, { v, at: now, sentAt: now, dirty: false }); setNow(id, v); },
    chord: (i) => { const d = drafts.get(i); return d && now - d.at < ECHO ? d.notes : m.chords[i]; }, store: (i, notes) => { drafts.set(i, { notes, at: now }); link.cmd(T.OWN_CHORD, [i, ...notes]); }, pressed: (p) => pads.has(p), show: () => { ui.faceTo = now + FACE; redraw = true; } };   /* what a mode may use */
const mode = () => modeOf(m, m.values[V.MODE].v), rhythmic = () => !!mode().rhythm;   /* the steps are not the clip but the rhythm of Trigger mode */
const anyTrigger = () => m.rhythm.on.some((_, x) => isOn(x));
const seqLen = () => rhythmic() ? m.rhythm.len : m.clip.exists ? m.clip.len : 16;
/* Move has 64 steps of a clip at a time: the first of them, counted from the start of the clip, and how many of them belong to it */
const first = () => rhythmic() ? 0 : m.clip.window * STEPS, lenHere = () => clamp(seqLen() - first(), 0, STEPS), runs = () => m.head !== NONE || m.headIn !== NONE;
/* a page has sixteen steps. Four are always there, more only as far as the clip goes */
const pageAt = () => (first() >> 4) + ui.spage, lastPage = () => rhythmic() ? 3 : Math.max(3, Math.ceil(seqLen() / 16) - 1);
function stepPage(n) {
    n = clamp(n, 0, lastPage()); const w = n >> 2; if (!rhythmic() && w !== m.clip.window) {
        if (holding()) return toast("LET GO FIRST");
        link.cmd(T.WINDOW, [w]); m.clip.window = w; m.flags.fill(0); m.lockedAt.forEach((l) => l.fill(false)); m.head = NONE; guess.clear();   /* Bitwig sends them at once */
    }
    ui.spage = n & 3; hear(`Steps ${n * 16 + 1} to ${n * 16 + 16}`);
}
/* steps of a beat and of a bar, by the length of a step as in STEP_LENGTHS */
const beatLen = () => rhythmic() ? 4 : [1, 2, 4, 8, 3, 6][m.clip.grid] ?? 4, barLen = () => beatLen() * 4;
/* a place in the clip as Bitwig writes it: bar, beat and what is left in steps */
const placeOf = (v) => { const b = beatLen(), rest = v % b; return `${Math.floor(v / b / 4) + 1}.${Math.floor(v / b) % 4 + 1}${rest ? "." + (rest + 1) : ""}`; }, inBars = (v) => v % barLen() ? v + " STEPS" : v / barLen() + (v === barLen() ? " BAR" : " BARS");
const padNotes = (p) => mode().notes(env, p);
/* the note an empty step gets. Of a chord it is the lowest, and Bitwig hears about the others just before */
const stepNote = () => { const c = mode().tones?.(env); if (!c) return ui.note; link.cmd(T.CHORD, c); return c[0]; };
/* pads as they are read: from the top left */
const fromTop = (p) => (3 - (p >> 3)) * 8 + (p & 7);
const pageNow = () => ui.wantPage >= 0 ? ui.wantPage : m.page.index;
const heldLock = (k) => m.locks.step === steps[0] && m.locks.page === m.page.index ? m.locks.amounts[k] : null;
const heldField = (f, at = ui.trigPage) => m.held.step === steps[0] && m.held.fields ? m.held.fields[(at - 1) * 8 + f] : HELD[at][1][f].def;
const cycleLen = () => { const e = ui.trigPage === 2 && edits.get(0); return e ? clamp(Math.round(e.acc), 1, 8) : heldField(0, 2); };
/* the page of a Sampler's slices, and how many there are: 0 on another page or before it is set */
const slicePage = () => !!m.slices && m.page.name === "Slice", slices = () => slicePage() ? countOf(knobs.get(COUNT)?.v ?? m.params[COUNT].value) : 0;
/* what is sent for a knob's value: on SLICE the slice it is in, not a place between two */
const landed = (k, v) => k === SLICE && slices() ? valueOf(sliceAt(v, slices()), slices()) : v;
/* the notes of the held pads, each with a pad that plays it; mine: only those that are being recorded; not: without this pad */
const heldNotes = (mine, not) => new Map([...pads].filter(([p]) => p !== not && !hand.has(p) && (!mine || taken.has(p))).flatMap(([p, l]) => l.map((n) => [n, p])));
/* the chords of the held pads have changed: only what is new starts, and only what is gone stops */
function renote() {
    const was = heldNotes(), wrote = heldNotes(true), live = m.rec && m.playing && runs(); for (const p of [...pads.keys()]) if (!hand.has(p)) pads.set(p, padNotes(p));
    const is = heldNotes(), writes = heldNotes(true);
    for (const n of was.keys()) if (!is.has(n)) link.note(false, n, 0); for (const [n, p] of is) if (!was.has(n)) link.note(true, n, hit.get(p) ?? 100);
    for (const n of wrote.keys()) if (!writes.has(n)) link.cmd(T.PLAYED, [0, n, 0]); if (live) for (const [n, p] of writes) if (!wrote.has(n)) link.cmd(T.PLAYED, [1, n, hit.get(p) ?? 100]);
}
function releaseAll() { for (const [p, notes] of pads) if (!hand.has(p)) for (const n of notes) link.note(false, n, 0); pads.clear(); taken.clear(); ui.lent.clear(); if (hand.size) { hand.clear(); sendHand(); } }
/* what is held, for Bitwig to play in the rhythm */
function sendHand() { const l = []; for (const [p, v] of hand) for (const n of pads.get(p)) l.push(n, v); link.cmd(T.HAND, [l.length / 2, ...l]); }
function dropHold() { steps = []; edits.clear(); ui.chord = false; ui.onStep = null; }   /* ui.trigPage stays: the next step opens on the same page */

/* ---------- edits on held steps: shown at once, sent when the knob rests (each write is an undo step in Bitwig) */
function sendEdit(k, e) {
    if (e.sent) return;
    e.sent = true; e.at = now;
    if (e.field) { const list = HELD[e.field][1]; link.cmd(T.FIELD, [(e.field - 1) * 8 + k, ...hiLo(list[k].wire(quant(k, e.acc, list))), stepNote(), ...steps]); return; }
    const n = k === SLICE && e.page === m.page.index ? slices() : 0, a = n ? lockTo(sliceAt(e.acc, n), n, e.base) : e.acc - e.base;
    if (m.page.groups[e.page] === GLOBAL && !ui.told) { ui.told = true; toast("ONLY ON THIS TRACK"); }   /* a note only moves knobs of its own track, whatever the page */
    if (e.page === m.page.index) byHand(k, steps); link.cmd(T.LOCK, [e.page, k, ...hiLo(Math.abs(a) < .004 ? 8192 : amount14(a)), stepNote(), ...steps]);
}
const flushEdits = () => { for (const [k, e] of edits) sendEdit(k, e); };
const side = () => (morph ? morph.v : m.scenes.morph) < .5 ? 0 : 1, sceneEdit = () => btn.has(C.MoveSample) && !holding();
function quant(f, v, list = FIELDS) { const F = list[f]; return clamp(Math.round(v / F.q) * F.q, F.min, F.max); }
function setPage(i) { flushEdits(); edits.clear(); i = clamp(i, 0, m.page.count - 1); if (i === pageNow()) return; ui.wantPage = i; ui.wantTo = now + 500; link.cmd(T.PAGE_CMD, [i]); }

/* clip length: what was just asked for counts until Bitwig has caught up, so a quick jog turn loses nothing */
const lenNow = () => now < ui.lenTo ? ui.wantLen : seqLen();
function setLen(n) { ui.wantLen = n; ui.lenTo = now + 500; rhythmic() ? link.cmd(T.RHYTHM, [1, n]) : link.cmd(T.LENGTH, n > 127 ? [n & 127, n >> 7] : [n]); toast("LENGTH " + n); }
/* jog: to the next whole bar, never below one; with Shift one step */
function lenBy(d) {
    const l = lenNow(), bar = barLen(), most = rhythmic() ? STEPS : LONG, n = btn.has(C.MoveShift) ? clamp(l + d, 1, most) : d > 0 ? Math.min(most, (Math.floor(l / bar) + 1) * bar) : l > bar ? (Math.ceil(l / bar) - 1) * bar : l;
    if (n !== l) setLen(n); else toast("LENGTH " + n);
}

/* ---------- Shift + step: pages with their own knobs. They stay open while steps are held, which show their locks as always */
const panel = () => holding() ? -1 : ui.panel;
function openPanel(n) {
    flushKnobs(); flushSets();
    const was = ui.panel; ui.panel = was === n ? -1 : n;
    if (was === S_MIXER) link.cmd(T.MIX_SHOW, [NONE]);
    if (ui.panel < 0) return;
    ui.tools = -1; ui.picker = -1; ui.menu = 0; ui.newTrack = -1; faders.clear();
    if (n === S_MIXER) { ui.bank = m.sel < 0 ? 0 : m.placeOf(m.sel) >> 3; showMixer(); }
    if (n === S_CLIP) ui.local[10] = 0;
    if (n === S_TAKES) ui.take = Math.max(0, takes().indexOf(m.pattern));
}
/* Bitwig has sent the faders that the mixer shows now */
const kinds = () => [...Array(m.mixer.kinds).keys(), SIDES, STEMS];
const mixed = () => m.mixer.kind === ui.fader && m.mixer.bank === ui.bank;
const closePanel = () => { if (ui.panel >= 0) openPanel(ui.panel); };
const setting = (id) => sets.get(id)?.v ?? (id === V.ABSOLUTE ? +m.absolute : id === V.FREE ? +m.free : m.values[id].v);
/* not: Bitwig keeps it the other way round, so that it is on without being set */
const option = (F) => F.not ? 1 - setting(F.id) : setting(F.id);
const setNow = (id, v) => link.cmd(T.SETTING, [id, ...hiLo(v)]);
const fixed = (v) => setting(V.FIXED) ? Math.round(setting(V.FIXED)) : v;
const takes = () => m.patterns.flatMap((f, i) => f & 8 ? [i] : []);
function shiftStep(i) {
    if (m.browser.open) return;
    if (i === S_CLICK) { const on = m.values[V.CLICK].v ? 0 : 1; setNow(V.CLICK, on); toast("METRONOME " + ONOFF[on]); }
    else if (i === S_FILL) { link.cmd(T.FILL, [m.fill ? 0 : 1]); toast("FILL " + ONOFF[m.fill ? 0 : 1]); }
    else if (i === S_DOUBLE) { if (!m.clip.exists) toast("NO CLIP"); else if (m.clip.len - m.clip.start > LONG / 2) toast(`${LONG} STEPS AT MOST`); else { link.cmd(T.DOUBLE, [0]); toast("CLIP DOUBLED"); } }
    else if (i === S_MIXER || i === S_TAKES || PANELS[i]) openPanel(i);
}
const fieldsOf = (n) => PANELS[n] ? PANELS[n][1] : [];
const fieldNow = (F) => F.local !== undefined ? ui.local[F.local] : setting(F.id);
function panelTurn(k, d, fine) {
    if (ui.panel === S_MIXER) {
        const i = column(k), t = m.mixer.tracks[i]; if (!t?.has || !mixed()) return;
        const f = faders.get(i) ?? { v: t.v, sentAt: 0 }; f.v = clamp(f.v + d * TURN * (ui.fader === SIDES ? 4 : fine), 0, 1); f.at = now; f.dirty = true; faders.set(i, f); return;
    }
    const F = fieldsOf(ui.panel)[k]; if (!F) return;
    if (ui.panel === S_CLIP && F.id !== V.CLIP_GRID && !m.clip.exists) return toast("NO CLIP"); if (F.id === V.CLIP_GRID && rhythmic()) return toast("NOT IN TRIGGER MODE"); if (F.turn) return F.turn(d, fine);
    if (F.flip) d = -d;                                   /* its line is full at the first option: right fills it */
    const range = F.max - F.min, step = F.step ?? Math.max(TURN * (range > 1000 ? 1 : 2) * range, range < 12 ? .05 : .2);
    const next = (v) => range === 1 ? (d > 0 ? F.max : F.min) : clamp(v + d * fine * step, F.min, F.max);
    if (F.local !== undefined) { ui.local[F.local] = next(ui.local[F.local]); return; }
    const was = setting(F.id), s = sets.get(F.id); let v = next(was), raw;
    if (F.snap) { const b = fine < 1 ? 1 : beatLen(); raw = clamp((s?.raw ?? was) + d * b / 4, F.min, F.max); v = clamp(Math.round(raw / b) * b, F.min, F.max); }
    sets.set(F.id, { v, raw, at: now, sentAt: s ? s.sentAt : 0, dirty: s?.dirty || Math.round(v) !== Math.round(was) });
}
/* the whole clip up or down, a half step at a time or with Shift an octave. The knob shows how far since the page was opened */
function transposeBy(d, fine) {
    if (m.drum.on) return toast("NOT FOR DRUMS"); ui.pitchTurn = (Math.sign(ui.pitchTurn) === Math.sign(d) ? ui.pitchTurn : 0) + d; if (Math.abs(ui.pitchTurn) < PITCH_TURN) return;
    const n = Math.sign(ui.pitchTurn) * (fine < 1 ? 12 : 1); ui.pitchTurn = 0; if (Math.abs(ui.local[10] + n) > 48) return; ui.local[10] += n; link.cmd(T.TRANSPOSE, [64 + n]);
}
/* the crossfader, on the volume knob while its page is open */
function fadeSides(d) { const s = sets.get(V.FADER); sets.set(V.FADER, { v: clamp(setting(V.FADER) + d * TURN * 16383 * (btn.has(C.MoveShift) ? .2 : 1), 0, 16383), at: now, sentAt: s ? s.sentAt : 0, dirty: true }); }
const sendSet = (id, s) => { s.dirty = false; s.sentAt = now; setNow(id, Math.round(s.v)); };
const sendFader = (i, f) => { f.dirty = false; f.sentAt = now; link.cmd(T.MIX_SET, [ui.fader === STEMS ? i & 7 : i, ui.fader, ...hiLo(to14(f.v))]); };
function flushSets() { for (const [id, s] of sets) if (s.dirty) sendSet(id, s); for (const [i, f] of faders) if (f.dirty) sendFader(i, f); }
function panelJog(d) {
    if (ui.panel === S_MIXER) { const l = kinds(), n = l[clamp(l.indexOf(ui.fader) + d, 0, l.length - 1)]; if (n !== ui.fader) { flushSets(); faders.clear(); ui.fader = n; showMixer(); } }
    else if (ui.panel === S_TAKES) ui.take = clamp(ui.take + d, 0, Math.max(0, takes().length - 1));
}
/* ---------- shapes: written across the steps that have notes, as locks of one knob of the page */
/* the knob it is for: the one touched last or chosen on the page, else the nearest there is. How many slices is no sound */
const canAim = (p, k) => p.exists && !(k === COUNT && slicePage()), aim = () => { const far = (k) => Math.abs(k + 1 - Math.round(ui.local[7])); return m.params.reduce((a, p, k) => canAim(p, k) && (a < 0 || far(k) < far(a)) ? k : a, -1); };
const shapeAt = (k) => [m.sel, m.pattern, m.drum.on ? m.drum.lane : -1, m.page.index, m.page.device, m.page.name, k, first()].join();
/* for every step of the clip: the lock, where the knob then stands, whether there is a note, and whether that note keeps the lock it has. Locks of the last shape are no old ones */
function shape() {
    const k = aim(); if (k < 0 || rhythmic()) return { none: rhythmic() ? "NOT IN TRIGGER MODE" : "NO KNOBS ON THIS PAGE" };
    const [kind, len, shift, curve, replace, , depth, one] = ui.local.slice(2).map(Math.round), base = m.params[k].value, n = k === SLICE ? slices() : 0, mine = ui.shaped?.at === shapeAt(k) ? ui.shaped.steps : new Set();
    const steps = Array.from({ length: lenHere() }, (_, x) => {
        const a = away(height(kind, first() + x, len < 2 ? seqLen() : len, shift, curve), depth, one), to = clamp(base + a, 0, 1), slice = n && sliceAt(to, n);
        return { lock: n ? lockTo(slice, n, base) : Math.abs(a) < LEAST ? .001 : a, to: n ? valueOf(slice, n) : to, on: isOn(x), old: !replace && m.lockedAt[k][x] && !mine.has(x) };   /* 0 would be no lock */
    });
    return { k, base, steps };
}
function writeShape() {
    const s = shape(); if (!m.clip.notes) return toast("NOT A NOTE TRACK"); if (s.none) return toast(s.none);
    const alike = new Map(), on = s.steps.flatMap((q, x) => q.on ? [x] : []), mine = on.filter((x) => !s.steps[x].old), at = shapeAt(s.k); if (!on.length) return toast("NO NOTES IN THIS CLIP");
    for (const x of mine) { const a = amount14(s.steps[x].lock); alike.set(a, [...alike.get(a) ?? [], x]); }
    for (const [a, l] of alike) link.cmd(T.LOCK, [m.page.index, s.k, ...hiLo(a), ui.note, ...l]);
    ui.shaped = { at, steps: new Set([...ui.shaped?.at === at ? ui.shaped.steps : [], ...mine]) }; toast(mine.length + " WRITTEN" + (mine.length < on.length ? `, ${on.length - mine.length} KEPT` : ""));
}
/* a lock made by hand is not the shape's any more */
const byHand = (k, l) => { if (ui.shaped?.at === shapeAt(k)) for (const x of l) ui.shaped.steps.delete(x); };
function clearLocks(k) {
    const n = m.lockedAt[k]?.filter(Boolean).length ?? 0;
    const more = !rhythmic() && seqLen() > STEPS; if (n || more) link.cmd(T.CLEAR_LOCKS, [m.page.index, k]);   /* in the whole clip, also where Move does not look */
    toast(more ? "LOCKS CLEARED" : n ? `${n} LOCK${n > 1 ? "S" : ""} CLEARED` : "NO LOCKS");
}
function panelClick() {
    if (ui.panel === S_QUANT) { if (!m.clip.exists) return toast("NO CLIP"); const [g, a] = ui.local.map(Math.round); link.cmd(T.QUANTIZE, [g, a]); toast(`QUANTIZED ${fieldsOf(S_QUANT)[0].options[g]}`); }
    else if (ui.panel === S_TEMPO) { link.cmd(T.TAP, [0]); toast("TAP"); }
    else if (ui.panel === S_TAKES) {
        const p = takes()[ui.take]; if (p === undefined) return;
        if (!btn.has(C.MoveDelete)) link.cmd(T.TAKE, [0, p]);
        else if (p === m.pattern) toast("PICK ANOTHER FIRST");
        else { link.cmd(T.TAKE, [1, p]); toast(`TAKE ${p + 1} DELETED`); ui.take = Math.max(0, ui.take - 1); }
    } else if (ui.panel === S_SHAPE) btn.has(C.MoveDelete) ? clearLocks(aim()) : writeShape();
    else if (ui.panel === S_ARP) { link.cmd(T.LET_GO, [0]); toast("NOTES ENDED"); }
    else if (ui.panel !== S_MIXER) closePanel();
}
/* rows from the top: select, mute, solo, record arm; one column per knob */
function mixPad(p) {
    const i = column(p & 7), t = m.strip(i), r = 3 - (p >> 3);
    if (ui.fader === STEMS) {   /* only mute and solo, in their usual rows */
        const s = m.stems[p & 7]; if (!mixed() || !s.exists || r < 1 || r > 2) return;
        link.cmd(T.MIX_SWITCH, [r === 1 ? 3 : 2, p & 7]); return toast(`${r === 1 ? s.mute ? "UNMUTE" : "MUTE" : "SOLO " + ONOFF[m.mixer.tracks[i].solo ? 0 : 1]} ${s.name.toUpperCase()}`.slice(0, 21));
    }
    if (!t.exists) return;
    if (ui.fader === SIDES && r) { if (i === MASTER) return; faders.delete(i); link.cmd(T.MIX_SET, [i, SIDES, ...hiLo(to14((r - 1) / 2))]); return toast(`${stripName(i)}: ${["A", "BOTH", "B"][r - 1]}`); }   /* below select: A, both, B */
    if (r === 0) i < TRACKS ? link.cmd(T.SELECT, [i]) : toast("FADERS ONLY"); else if (r === 1) mute(i);
    else {
        const x = m.mixer.tracks[i]; link.cmd(T.MIX_SWITCH, [r - 2, i]);
        /* Bitwig arms no track without an input, as most effect tracks and the master are, and only its answer tells */
        if (r === 3 && !x.arm) ui.arming = { i, to: now + 700 }; else toast(`${r === 2 ? "SOLO" : "ARM"} ${ONOFF[(r === 2 ? x.solo : x.arm) ? 0 : 1]} ${stripName(i)}`);
    }
}

/* the notes stay as they are, but Bitwig plays neither them nor their locks */
function muteStep(x) {
    if (m.browser.open) return; if (rhythmic()) return toast("NOT IN TRIGGER MODE"); if (!isOn(x)) return toast("EMPTY STEP");
    const on = !silent(x); link.cmd(T.STEP_MUTE, [on ? 1 : 0, x]); toast(`STEP ${first() + x + 1} ${on ? "MUTED" : "PLAYS AGAIN"}`);
}
/* an audio track: an empty step gets recorded, a recorded one is played or stopped, all on the next bar */
function loopStep(i) {
    if (m.browser.open) return; const f = m.patterns[i], full = f & 8, n = "LOOP " + (i + 1);
    if (btn.has(C.MoveDelete)) { if (!full) return toast("EMPTY STEP"); link.cmd(T.LOOP, [1, i]); return toast(n + " DELETED"); }
    link.cmd(T.LOOP, [0, i]); toast(n + (f & 32 ? " ENDS" : full ? f & 16 && m.playing ? " STOPS" : " PLAYS" : f & 64 ? " CANCELLED" : " RECORDS"));
}
/* Record there: end the loop being recorded, else into the chosen pattern, or the first one that is free */
function loopRec() {
    const at = (bit) => m.patterns.findIndex((f) => f & bit), l = [at(32), m.patterns.findIndex((f) => f & 64 && !(f & 8)), m.pattern < 16 && !(m.patterns[m.pattern] & 8) ? m.pattern : -1, m.patterns.findIndex((f) => !(f & 8))].find((i) => i >= 0);
    l === undefined ? toast("NO FREE PATTERN") : loopStep(l);
}
function stepDown(x) {
    if (m.browser.open && ui.typing) { if (x % 16 < 10) type("" + (x + 1) % 16 % 10); return; }
    if (btn.has(C.MoveLoop)) return setLen(first() + x + 1);
    if (btn.has(C.MoveShift) && !holding() && !btn.has(C.MoveDelete) && !btn.has(C.MoveCopy)) return shiftStep(x % 16);
    if (ui.menu === M_CLIPS && !holding()) return patternStep(x % 16);
    if (audio()) return loopStep(x % 16);
    if (btn.has(C.MoveMute) && !holding()) return muteStep(x);
    if (rhythmic()) {
        if (m.browser.open || btn.has(C.MoveCopy)) return;
        const on = !isOn(x); if (!m.clip.notes) return toast("NOT A NOTE TRACK"); if (btn.has(C.MoveDelete) && on) return; if (on && x >= m.rhythm.len) return toast("RHYTHM ENDS AT " + m.rhythm.len);
        ui.tools = -1; ui.newTrack = -1; ui.picker = -1; if (on && !anyTrigger() && pads.size) {   /* the first step: from now on the held pads play in the rhythm */
            for (const [p, notes] of pads) { for (const n of notes) link.note(false, n, 0); hand.set(p, fixed(100)); } sendHand();
        }
        link.cmd(T.RHYTHM, [0, x, on ? 1 : 0]); guess.set(x, { on, to: now + ECHO }); hear(`Step ${x + 1} ${on ? "on" : "off"}`); return;
    }
    if (btn.has(C.MoveDelete) && !holding()) { if (isOn(x)) { link.cmd(T.TRIG, [x, 0, 0, 0]); guess.set(x, { on: false, to: now + ECHO }); toast(`STEP ${first() + x + 1} CLEARED`); } return; }
    if (btn.has(C.MoveCopy)) {
        if (ui.copied) { ui.shaped?.steps.delete(x); link.cmd(T.PASTE, [x]); toast("PASTED TO " + (first() + x + 1)); }
        else if (isOn(x)) { link.cmd(T.COPY, [x]); ui.copied = true; toast(`STEP ${first() + x + 1} COPIED`); } else toast("EMPTY STEP");
        return;
    }
    if (m.browser.open) return;
    ui.tools = -1; ui.newTrack = -1;
    if (!holding()) { ui.used = false; ui.downAt = now; ui.picker = -1; link.cmd(T.HOLD, [x]); knobs.clear(); } else ui.used = true;
    steps.push(x);
}
function stepUp(x) {
    const at = steps.indexOf(x);
    if (at < 0) return;
    flushEdits();
    if (!ui.used && now - ui.downAt < TAP) {
        const on = !isOn(x);
        if (!m.clip.notes) toast("NOT A NOTE TRACK");
        else if (on && first() + x >= m.clip.len && m.clip.exists) toast("CLIP ENDS AT " + m.clip.len);
        else { link.cmd(T.TRIG, [x, on ? 1 : 0, on ? stepNote() : ui.note, fixed(100)]); guess.set(x, { on, to: now + ECHO }); hear(`Step ${first() + x + 1} ${on ? "on" : "off"}`); }
    }
    steps.splice(at, 1);
    edits.clear();
    if (holding()) link.cmd(T.HOLD, [steps[0]]); else { dropHold(); link.cmd(T.HOLD, [NONE]); }
}
function knobTouch(k) {
    ui.touch = k; ui.filterTurn = 0; ui.faceTo = 0;
    if (!m.browser.open && ui.picker < 0 && ui.tools < 0 && ui.panel < 0 && !(holding() && ui.trigPage) && m.params[k].exists) ui.local[7] = k + 1;
    if (m.browser.open && btn.has(C.MoveDelete) && k < FILTERS.length) link.cmd(T.BROWSER_CMD, [5, k]);
    if (!btn.has(C.MoveDelete) || m.browser.open || ui.picker >= 0 && !holding() || holding() && ui.trigPage || ui.tools >= 0 || panel() >= 0) return;
    const p = m.params[k]; if (!p.exists) return;
    if (sceneEdit()) { const s = side(), has = m.scenes.side[s][k] !== null; if (has) link.cmd(T.SCENE_CLEAR, [s, m.page.index, k]); knobs.delete(k); toast(has ? `OUT OF SCENE ${"AB"[s]}` : `NOT IN SCENE ${"AB"[s]}`); return; }
    ui.used = true;
    if (holding()) {
        const at = steps.filter((x) => m.lockedAt[k][x]);
        if (!at.length && !edits.has(k)) { toast("NO LOCK HERE"); return; }
        edits.delete(k);
        link.cmd(T.LOCK, [m.page.index, k, ...hiLo(8192), ui.note, ...(at.length ? at : steps.filter(isOn))]); toast("LOCK REMOVED");
    } else if (clickedPage() && !m.lockedAt[k].some(Boolean) && !p.loose) { flushKnobs(); link.cmd(T.FREE_KNOB, [k]); toast("KNOB LET GO"); }
    else clearLocks(k);
}
function knobTurn(k, d) {
    if (m.browser.open) {
        if (k >= FILTERS.length) return;
        ui.touch = k; ui.filterTurn += d;
        const n = Math.trunc(ui.filterTurn / FILTER_TURN); if (n) { ui.filterTurn -= n * FILTER_TURN; link.cmd(T.BROWSER_CMD, [4, k, 64 + clamp(n, -20, 20)]); }
        return;
    }
    if (btn.has(C.MoveDelete) || ui.picker >= 0) return;
    const fine = btn.has(C.MoveShift) ? .2 : 1;
    if (holding()) {
        ui.used = true;
        if (!m.clip.notes) return;
        let e = edits.get(k);
        if (ui.trigPage) {
            const F = HELD[ui.trigPage][1][k]; if (!F) return;
            if (F === REPEAT[1] && cycleLen() < 2) return toast("SET CYCLE FIRST");
            if (!e) edits.set(k, e = { field: ui.trigPage, acc: heldField(k) });
            e.acc = clamp(e.acc + d * fine * Math.max(TURN * (F.max - F.min), F === REPEAT[0] ? .05 : 0), F.min, F.max);
        } else {
            const p = m.params[k]; if (!p.exists) return;
            if (k === COUNT && slicePage()) return toast("SAME FOR ALL STEPS");
            if (!e) edits.set(k, e = { page: m.page.index, base: p.value, acc: clamp(p.value + (heldLock(k) ?? 0), 0, 1) });
            e.acc = clamp(e.acc + d * TURN * fine, 0, 1);
        }
        e.at = now; e.sent = false; return;
    }
    if (ui.panel >= 0) return panelTurn(k, d, fine);
    if (ui.tools >= 0) {
        const list = ui.tools ? OPTS : GEN, F = list[k]; if (!F) return;
        if (ui.tools) { const v = d > 0 ? 1 : 0; if (option(F) !== v) setNow(F.id, F.not ? 1 - v : v); }
        else ui.gen[k] = clamp(ui.gen[k] + d * fine * Math.max(TURN * 2 * (F.max - F.min), F.max < 10 ? .05 : .2), F.min, F.max);
        return;
    }
    const p = m.params[k]; if (!p.exists) return;
    const kind = k === COUNT && slicePage() ? "knob" : sceneEdit() ? "scene" : m.rec && m.playing ? "rec" : "knob";   /* the count is no sound: not for scenes or recording */
    let t = knobs.get(k);
    if (t && t.kind !== kind) { endTurn(k, t); t = null; }
    if (!t) knobs.set(k, t = { kind, side: side(), v: kind === "scene" ? m.scenes.side[side()][k] ?? p.value : p.value, sentAt: 0 });
    t.v = clamp(t.v + d * TURN * fine, 0, 1); t.at = now; t.dirty = true;
}
function sendTurn(k, t) {
    if (t.kind === "scene" && (nested() || clickedPage())) { t.dirty = false; t.sentAt = now; toast(nested() ? "SCENES: TRACK LEVEL" : "NOT FOR SCENES"); return; }   /* a scene only knows places on the track */
    t.dirty = false; t.sentAt = now;
    if (t.kind === "scene") { if (morph) morph = null; link.cmd(T.SCENE_SET, [t.side, m.page.index, k, ...hiLo(to14(landed(k, t.v)))]); }
    else { if (t.kind === "rec") ui.shaped = null; link.cmd(t.kind === "rec" ? T.KNOB_REC : T.KNOB, [m.page.index, k, ...hiLo(to14(landed(k, t.v)))]); }
}
function endTurn(k, t) { if (t.dirty) sendTurn(k, t); if (t.kind === "rec") link.cmd(T.KNOB_FREE, [m.page.index, k]); knobs.delete(k); }
function morphTo(v) { if (!m.scenes.count) { toast("HOLD SAMPLE, TURN KNOB"); return; } morph = { v: clamp(v, 0, 1), at: now, sentAt: morph ? morph.sentAt : 0, dirty: true }; toast(morph.v === 0 ? "SCENE A" : morph.v === 1 ? "SCENE B" : `A ${Math.round(100 - morph.v * 100)} : ${Math.round(morph.v * 100)} B`); }
const genPlan = () => { const g = ui.gen.map((v, f) => quant(f, v, GEN)); return plan(g[0], g[1], g[2], g[3] === 1, lenHere()); };
function generate() {
    const g = ui.gen.map((v, f) => quant(f, v, GEN)), on = genPlan(), bits = Array(10).fill(0);
    on.forEach((v, i) => { if (v) bits[Math.floor(i / 7)] |= 1 << i % 7; });
    if (!m.clip.notes) return toast("NOT A NOTE TRACK");
    if (rhythmic()) { link.cmd(T.RHYTHM, [2, ...bits]); return toast(on.filter(Boolean).length + " TRIGGERS SET"); }
    ui.shaped = null; link.cmd(T.GENERATE, [stepNote(), g[4], g[5] ? g[5] - 1 : NONE, g[6], ...hiLo(Math.floor(Math.random() * 16384)), ...bits]); toast(on.filter(Boolean).length + " TRIGS WRITTEN");
}
function jogTurn(d) {
    if (m.browser.open) { ui.typing = false; link.cmd(T.BROWSER_CMD, [2, 64 + d * (btn.has(C.MoveShift) ? 10 : 1)]); return; }
    if (ui.newTrack >= 0) { ui.newTrack = clamp(ui.newTrack + d, 0, 2); return; }
    if (ui.menu && !holding() && ui.picker < 0) { ui.menuUsed = true; return ui.menu === M_CLIPS ? toRows(m.group + d) : toLine(ui.cursor + d); }
    if (ui.tools >= 0 && !holding()) { ui.tools = clamp(ui.tools + d, 0, 1); return; }
    if (ui.picker >= 0 && btn.has(C.MoveShift) && (ui.carry || inFront())) return carry(d);
    if (ui.picker >= 0) { ui.picker = clamp(ui.picker + d, 0, Math.max(0, listed().length - 1)); ui.onAdd = !!listed()[ui.picker]?.add; return; }
    if (btn.has(C.MoveLoop)) return lenBy(d);
    if (panel() >= 0) return panelJog(d);
    if (!holding()) return setPage(pageNow() + d);
    ui.used = true;
    if (ui.trigPage || d < 0 && pageNow() === 0) { flushEdits(); edits.clear(); ui.trigPage = clamp(ui.trigPage - d, 0, HELD.length - 1); } else setPage(pageNow() + d);
}
/* a click in the device list; what is held changes what it does */
function pick() {
    const x = listed()[ui.picker]; if (!x) return;
    if (ui.carry) return putDown();
    if (x.add) { link.cmd(T.BROWSE, [0, 0]); return; }
    if (m.rack.view === 1) {
        if (!btn.has(C.MoveMute)) return link.cmd(T.ENTER, [x.number]); if (x.number >= SLOT) return toast("A SLOT HAS NO MUTE");
        link.cmd(T.DEVICE, [0, x.number]); return toast(`${x.name.toUpperCase().slice(0, 14)} ${x.off ? "ON" : "MUTED"}`);
    }
    const op = btn.has(C.MoveDelete) ? 1 : btn.has(C.MoveMute) ? 0 : btn.has(C.MoveShift) ? 2 : btn.has(C.MoveCopy) ? 3 : -1;
    if (op >= 0) {
        if (own(x)) return;
        flushKnobs();
        if (op === 3) { if (listed().findIndex((y) => y.add) >= DEVICES) return toast(`${DEVICES} DEVICES AT MOST`); link.cmd(T.DEVICE, [3, x.number]); return toast(x.name.toUpperCase().slice(0, 14) + " DOUBLED"); }
        if (op === 2) link.cmd(T.BROWSE, [1, x.number]); else { link.cmd(T.DEVICE, [op, x.number]); toast(`${x.name.toUpperCase().slice(0, 14)} ${op ? "REMOVED" : x.off ? "ON" : "OFF"}`); }
        return;
    }
    const i = m.page.groups.indexOf(x.number);
    if (i < 0) { toast("NO KNOB PAGES"); return; }
    ui.picker = -1; setPage(i);
}
/* a device of the list, which something can go in front of: not + ADD, the track itself or a chain */
const inFront = () => { const x = listed()[ui.picker]; return x && !x.add && !own(x) && m.rack.view !== 1 ? x : null; };
function jogClick() {
    if (m.browser.open && ui.typing) return typing(false);
    if (m.browser.open) { if (!m.browser.at) { toast("TURN TO CHOOSE"); return; } ui.loading = true; link.cmd(T.BROWSER_CMD, [1]); return; }
    if (ui.newTrack >= 0) { link.cmd(T.NEW_TRACK, [ui.newTrack]); toast(NEW_TRACKS[ui.newTrack].name + " TRACK"); ui.newTrack = -1; ui.menu = 0; return; }
    if (ui.menu === M_TRACKS && !holding() && !btn.has(C.MoveShift)) return pickLine();
    if (!holding() && ui.picker >= 0) return pick();
    if (!holding() && btn.has(C.MoveShift)) { closePanel(); ui.tools = ui.tools < 0 ? 0 : -1; ui.picker = -1; ui.menu = 0; flushKnobs(); return; }
    if (!holding() && ui.tools >= 0) { if (ui.tools === 0) generate(); return; }
    if (panel() >= 0) return panelClick();
    if (!holding() && btn.has(C.MoveMute)) return turnDevice();
    if (holding()) { ui.used = true; flushEdits(); edits.clear(); ui.trigPage = (ui.trigPage + 1) % HELD.length; return; }
    ui.menu = 0; flushKnobs(); ui.onAdd = false; ui.picker = Math.max(0, listed().findIndex((x) => x.number === m.page.groups[m.page.index]));
}
/* the device whose knobs are shown, on or off */
function turnDevice() {
    const n = m.page.groups[m.page.index]; if (!m.track || n === undefined || noDevice(n)) return toast("NO DEVICE HERE");
    flushKnobs(); link.cmd(T.DEVICE, [4, 0]); toast(`${m.page.device.toUpperCase().slice(0, 14)} ${m.page.off ? "ON" : "OFF"}`);
}
/* what stands below a fader: 1 to 64, F1 to F7 for effect tracks, M for the master */
const stripName = (i) => i < TRACKS ? i + 1 : i === MASTER ? "M" : "F" + (i - TRACKS + 1);
function mute(i) { const t = m.strip(i); if (!t.exists) return; link.cmd(T.MUTE, [i]); toast(`${t.mute ? "UNMUTE" : "MUTE"} ${stripName(i)} ${t.name.toUpperCase()}`); }
/* ---------- the two screens behind Menu. Clips: a row of pads for each of the four tracks beside it, and the steps are whole patterns. Tracks: a pad for each, and a list of their names */
function openMenu(which) { closePanel(); ui.menu = which; ui.menuUsed = false; ui.menuAt = now; ui.picker = -1; ui.tools = -1; ui.scenes = m.pattern < 16 ? m.pattern >> 3 : 0; if (m.sel >= 0) { ui.cursor = m.placeOf(m.sel); m.group = ui.cursor >> 2; } releaseAll(); }
/* Bitwig tells about the clips of the four tracks only while they are on the pads */
function sendRows() { const l = ui.menu === M_CLIPS ? [0, 1, 2, 3].map((r) => { const t = rowTrack(r); return t < 0 ? NONE : t; }) : Array(4).fill(NONE); if (l.join() !== ui.rows) { ui.rows = l.join(); link.cmd(T.CLIP_ROWS, l); } }
const clipAt = (r, s) => { const c = m.clips[r], t = rowTrack(r); return t >= 0 && c.track === t ? c.flags[s] ?? 0 : 0; };
function clipPad(p) {
    const r = 3 - (p >> 3), s = ui.scenes * 8 + (p & 7), t = rowTrack(r), f = clipAt(r, s), name = `${m.strip(t).name.toUpperCase().slice(0, 11)} ${s + 1}`; ui.menuUsed = true; if (t < 0) return;
    if (btn.has(C.MoveMute)) return mute(t);
    if (btn.has(C.MoveCopy)) {
        if (!ui.clip) { if (!(f & 1)) return toast("EMPTY CLIP"); ui.clip = { t, s }; return toast(name + " COPIED"); }
        if (ui.clip.t !== t && (m.isGroup(t) || m.isGroup(ui.clip.t))) return toast("NOT WITH A GROUP");   /* its clips are those of its tracks */
        if (ui.clip.t !== t || ui.clip.s !== s) { link.cmd(T.CLIP_CMD, [2, t, s, ui.clip.t, ui.clip.s]); toast("PASTED TO " + name); } return;
    }
    if (btn.has(C.MoveDelete)) { if (!(f & 1)) return toast("EMPTY CLIP"); link.cmd(T.CLIP_CMD, [1, t, s]); return toast(name + " DELETED"); }
    link.cmd(T.CLIP_CMD, [0, t, s]); toast(name + (f & 1 ? f & 2 && m.playing ? " STOPS" : " PLAYS" : " IS EMPTY"));
}
/* the list of tracks ends with a line to make a new one */
const lines = () => m.shown.length + (roomForTrack() ? 1 : 0), toLine = (n) => { ui.cursor = clamp(n, 0, Math.max(0, lines() - 1)); };
function fold(t) { link.cmd(T.FOLD, [t]); toast(`${m.tracks[t].name.toUpperCase().slice(0, 13)} ${m.isOpen(t) ? "FOLDED" : "OPEN"}`); }
function trackPad(p) {
    const at = (ui.cursor >> 5) * 32 + fromTop(p), t = m.shown[at], muting = btn.has(C.MoveMute); ui.menuUsed = true; if (at >= lines()) return; if (t === undefined) { if (!muting) ui.newTrack = 0; return; }
    if (muting) return mute(t); ui.cursor = at; if (t === m.sel && m.isGroup(t)) fold(t); else link.cmd(T.SELECT, [t]);
}
/* a click in the list: a group is folded or opened, a track is chosen */
function pickLine() { const t = m.shown[ui.cursor]; ui.menuUsed = true; if (t === undefined) ui.newTrack = 0; else if (btn.has(C.MoveMute)) mute(t); else if (m.isGroup(t)) fold(t); else { link.cmd(T.SELECT, [t]); ui.menu = 0; } }
function patternStep(i) {
    const full = m.patterns[i] & 1; ui.menuUsed = true;
    if (btn.has(C.MoveCopy)) {
        if (ui.from < 0) { if (full) { ui.from = i; toast(`PATTERN ${i + 1} COPIED`); } else toast("EMPTY PATTERN"); }
        else if (i !== ui.from) { link.cmd(T.COPY_PATTERN, [ui.from, i]); toast("PASTED TO " + (i + 1)); }
    } else if (btn.has(C.MoveDelete)) { if (full) { link.cmd(T.CLEAR_PATTERN, [i]); toast(`PATTERN ${i + 1} CLEARED`); } }
    else link.cmd(T.LAUNCH, [i]);
}
function padDown(p, v) {
    if (m.browser.open && ui.typing) return type(KEYS[(3 - (p >> 3)) * 8 + (p & 7)]);
    if (ui.menu && link.up && !holding()) return ui.menu === M_CLIPS ? clipPad(p) : trackPad(p);
    if (panel() === S_MIXER && link.up) return mixPad(p);
    if (passPad(p)) return togglePass(p & 7);
    if (slicePads()) return pickSlice(sliceOn(p));
    v = fixed(v); hit.set(p, v); if (p > 15 && mode().tap) ui.toast = "";   /* the name of the chord as it was */
    if (link.up && mode().tap?.(env, p)) { pads.set(p, []); renote(); return env.show(); }
    const notes = padNotes(p), fills = link.up && mode().fills?.(env, p); if (!notes.length && !fills) return;
    if (link.up && rhythmic() && anyTrigger()) {
        pads.set(p, notes); hand.set(p, v); sendHand(); hush = true; mode().press(env, p, notes, v); hush = false;
        if (m.rec && m.playing && !runs() && !m.arranger.rec) toast("CLIP NOT PLAYING"); return;
    }
    const shared = heldNotes(false, p), wrote = heldNotes(true, p); for (const n of notes) if (shared.has(n)) link.note(false, n, 0);   /* struck again, so that one start always has one end */
    const sent = notes.filter((n) => link.note(true, n, v)); if (sent.length || fills) pads.set(p, sent);
    if (m.rec && m.playing && !holding() && m.clip.notes) { if (!runs()) { if (!m.arranger.rec) toast("CLIP NOT PLAYING"); } else { for (const n of notes) { if (wrote.has(n)) link.cmd(T.PLAYED, [0, n, 0]); link.cmd(T.PLAYED, [1, n, v]); } taken.add(p); } }
    hush = m.playing && !holding(); mode().press(env, p, notes, v); hush = false; if (link.up && rhythmic()) toast("SET STEPS FIRST");   /* until then the pads just play */
}
/* on the repeat page of a held step the top pads are the passes of its cycle */
const passPad = (p) => holding() && ui.trigPage === 2 && p >= 24 && (p & 7) < cycleLen() && cycleLen() > 1;
const passes = () => { const e = edits.get(1); return e && ui.trigPage === 2 ? quant(1, e.acc, REPEAT) : heldField(1, 2); };
function togglePass(i) {
    const v = passes() ^ 1 << i; ui.used = true; if (!v) return toast("AT LEAST ONE PASS");
    const e = { field: 2, acc: v, at: now, sent: false }; edits.set(1, e); const l = edits.get(0); if (l) sendEdit(0, l); sendEdit(1, e);
}
/* on the slice page the pads pick the slice of the held steps, from the bottom left; Up and Down for those after 32 */
const slicePads = () => holding() && !ui.trigPage && slices() > 0, sliceOn = (p) => { const k = p + 1 + (slices() > PADS ? ui.slicesUp * PADS : 0); return k > slices() ? 0 : k; };
function pickSlice(k) {
    if (!k || !m.clip.notes) return;
    ui.used = true; const e = { page: m.page.index, base: m.params[SLICE].value, acc: valueOf(k, slices()), at: now, sent: false }; edits.set(SLICE, e); sendEdit(SLICE, e); redraw = true;
}
/* the value that sounds on a step: its lock, or what the knob is set to */
const sliceOf = (x, base) => { const e = edits.get(SLICE); return sliceAt(e && !e.field && steps.includes(x) ? e.acc : clamp(base + m.slices[x], 0, 1), slices()); };
function sliceInfo(base, shown) {
    const n = slices(), from = ui.spage * 16, on = (i) => isOn(from + i), all = [...Array(16).keys()], held = steps[0] - from; if (!n) return { n };
    return { n, at: all.map((i) => on(i) ? sliceOf(from + i, base) : 0), plain: all.filter((i) => on(i) && !m.slices[from + i] && !(edits.has(SLICE) && steps.includes(from + i))),
        held: !holding() ? -1 : held >= 0 && held < 16 ? held : 16, slice: isOn(steps[0]) || edits.has(SLICE) ? sliceAt(shown, n) : "-", head: m.playing && m.head >= from && m.head < from + 16 ? m.head - from : -1 };
}
function button(c) {
    const sh = btn.has(C.MoveShift);
    if (c >= C.MoveRow4 && c <= C.MoveRow1) {
        const r = C.MoveRow1 - c; if (btn.has(C.MoveMute)) return mute(rowTrack(r));
        if (holding()) return;
        if (sh) { toRows((m.group & ~3) + r); hear("Track buttons: " + besides().join(", ")); } else if (rowTrack(r) >= 0) link.cmd(T.SELECT, [rowTrack(r)]);
    }
    else if (c === C.MovePlay && sh) { link.cmd(T.ARRANGE, [1]); toast("ARRANGER PLAYS"); }
    else if (c === C.MovePlay) link.cmd(T.PLAY, [m.playing ? 0 : 1]);
    else if (c === C.MoveMenu) { if (m.browser.open) return typing(!ui.typing); if (holding()) return; ui.newTrack = -1; const want = sh ? M_TRACKS : M_CLIPS; if (ui.menu === want) ui.menu = 0; else openMenu(want); }
    else if (c === C.MoveCapture) link.cmd(T.FILL, [sh && m.fill ? 0 : 1]);   /* held: fill; with Shift it stays on */
    else if ((c === C.MoveUp || c === C.MoveDown) && slicePads()) { if (slices() > PADS) { ui.slicesUp = c === C.MoveUp ? 1 : 0; toast(ui.slicesUp ? `SLICES 33-${slices()}` : "SLICES 1-32"); } }
    else if ((c === C.MoveUp || c === C.MoveDown) && ui.menu && !holding()) { const d = c === C.MoveUp ? -1 : 1; ui.menuUsed = true; ui.menu === M_CLIPS ? toRows(m.group + d) : toLine(ui.cursor + d * 8); }
    else if (c === C.MoveUp || c === C.MoveDown) mode().arrows(env, c === C.MoveUp ? 1 : -1);
    else if (c === C.MoveRec && sh) link.cmd(T.ARRANGE, [0]);
    else if (c === C.MoveRec && audio()) loopRec();
    else if (c === C.MoveRec) { link.cmd(T.REC, [m.rec ? 0 : 1]); toast(m.rec ? "RECORDING OFF" : setting(V.TAKES) && m.patterns.every((f) => f & 8) ? "NO FREE PATTERN" : "RECORDING ON"); }
    else if (c === C.MoveSample) { if (!holding()) { flushKnobs(); closePanel(); ui.tools = -1; ui.picker = -1; ui.menu = 0; } }
    else if (sceneEdit() && (c === C.MoveLeft || c === C.MoveRight)) morphTo(c === C.MoveRight ? 1 : 0);
    else if (m.browser.open && (c === C.MoveLeft || c === C.MoveRight)) link.cmd(T.BROWSER_CMD, [3, c === C.MoveRight ? 65 : 63]);
    else if (ui.picker >= 0 && !holding() && c === C.MoveLeft) { if (sh && inFront()) { flushKnobs(); link.cmd(T.BROWSE, [2, inFront().number]); } else link.cmd(T.LEAVE, [0]); }
    else if (ui.picker >= 0 && !holding() && c === C.MoveRight) { const x = listed()[ui.picker]; if (x && x.inside) { flushKnobs(); link.cmd(T.ENTER, [x.number]); } else if (x && !x.add) toast("NOTHING INSIDE"); }
    else if (panel() === S_MIXER && (c === C.MoveLeft || c === C.MoveRight)) turnBank(c === C.MoveRight ? 1 : -1);
    else if (ui.menu && !holding() && (c === C.MoveLeft || c === C.MoveRight)) { const d = c === C.MoveRight ? 1 : -1; ui.menuUsed = true; if (ui.menu === M_CLIPS) ui.scenes = clamp(ui.scenes + d, 0, 1); else if (d < 0 ? ui.cursor > 31 : lines() - 1 >> 5 > ui.cursor >> 5) toLine(ui.cursor + d * 32); }
    else if (c === C.MoveLeft || c === C.MoveRight) stepPage(pageAt() + (c === C.MoveRight ? 1 : -1));
    else if (c === C.MoveUndo) { link.cmd(T.UNDO, [sh ? 1 : 0]); toast(sh ? "REDO" : "UNDO"); }
    else if (c === C.MoveMainButton) jogClick();
    else if (c === C.MoveBack) { if (ui.carry && !ui.carry.sent) { ui.picker = ui.carry.from; ui.carry = null; } else if (m.browser.open && ui.typing) typing(false); else if (m.browser.open) link.cmd(T.BROWSER_CMD, [0]); else if (ui.newTrack >= 0) ui.newTrack = -1; else if (ui.picker >= 0 || ui.menu || ui.tools >= 0 || ui.panel >= 0) { closePanel(); ui.picker = -1; ui.menu = 0; ui.tools = -1; } else park(); }
    else if (c === C.MoveCopy) { ui.copied = false; ui.from = -1; ui.clip = null; }
    else if (c === C.MoveDelete && m.browser.open && ui.typing) type(sh ? "ALL" : "DEL");
}
/* text search in the browser: the pads are letters while it is open, and every letter is sent at once */
function typing(on) {
    if (on && !m.browser.search.can) return toast("NOT IN THIS BITWIG");
    ui.typing = on; if (on) { ui.words = m.browser.search.text; releaseAll(); } ui.touch = -1;
}
function type(key) {
    const was = ui.words; ui.words = key === "ALL" ? "" : key === "DEL" ? was.slice(0, -1) : was.length < 24 ? was + key.toLowerCase() : was;
    if (ui.words !== was) hear({ ALL: "all deleted", DEL: "deleted", " ": "space", "-": "dash", ".": "dot", "&": "and" }[key] ?? key);
    if (ui.words !== was) link.cmd(T.SEARCH, [ui.words.length, ...[...ui.words].map((c) => c.charCodeAt(0))]); redraw = true;
}
/* Back with nothing open: into the background, as in other Schwung tools */
function park() { if (alone()) return; rest(); link.flush(); btn.clear(); ownVolume(0); globalThis.host_suspend_overtake?.(); }
/* nothing stays held or unsent */
function rest() { flushEdits(); releaseAll(); if (btn.has(C.MoveCapture) && m.fill) link.cmd(T.FILL, [0]); if (holding()) link.cmd(T.HOLD, [NONE]); dropHold(); flushKnobs(); closePanel(); }
function askLeave() { if (ui.leave < 0) { rest(); ui.leave = 0; } redraw = true; }
function leaveKey(d1, v) {
    if (d1 === C.MoveMainKnob) ui.leave = clamp(ui.leave + Math.sign(v < 64 ? v : v - 128), 0, LEAVE.length - 1);
    else if (d1 === C.MoveBack && v) ui.leave = -1;
    else if (d1 === C.MoveMainButton && v) { const n = ui.leave; ui.leave = -1; if (n === 1) globalThis.host_power_off(); else if (n === 2) globalThis.host_exit_module(); }
}
const ownVolume = (on) => globalThis.shadow_set_overtake_suppress_master_volume?.(on);   /* else Move changes its own volume too */
function buttonUp(c) {
    if (c === C.MoveSample) flushKnobs(); if (c === C.MoveShift) putDown();
    if (c === C.MoveCopy) { ui.copied = false; ui.from = -1; ui.clip = null; }
    else if (c === C.MoveMenu && ui.menu && (ui.menuUsed || now - ui.menuAt >= TAP)) ui.menu = 0;   /* held like a shift key; a tap leaves it open */
    else if (c === C.MoveCapture && !btn.has(C.MoveShift)) link.cmd(T.FILL, [0]);
}
/* a value still waiting to be sent belongs to the old drum */
function flushKnobs() { for (const [k, t] of [...knobs]) endTurn(k, t); }
function padUp(p) {
    force.delete(p);
    if (hand.delete(p)) { pads.delete(p); return sendHand(); }
    const was = taken.delete(p), still = heldNotes(false, p), writes = heldNotes(true, p), l = ui.lent.get(p);
    for (const n of pads.get(p)) { if (!still.has(n)) link.note(false, n, 0); if (was && !writes.has(n)) link.cmd(T.PLAYED, [0, n, 0]); } pads.delete(p);
    if (l) { ui.lent.delete(p); mode().up?.(env, p, l); renote(); env.show(); }
}
/* the pads' pressure, for every note a pad plays. Not more often than a knob */
function sendForce() {
    for (const [p, f] of force) { if (f.v === f.sent || now - f.at < KNOB_EVERY || !pads.has(p) || hand.has(p)) continue; let sent = true; for (const n of pads.get(p)) sent = link.press(n, f.v) && sent; if (sent) f.sent = f.v; f.at = now; }
}
function timers() {
    sendForce(); sendRows(); if (ui.carry && (ui.picker < 0 || ui.carry.sent && now - ui.carry.sent > 1500)) { ui.carry = null; redraw = true; }
    for (const [k, e] of edits) { if (!e.sent && now - e.at >= REST) sendEdit(k, e); else if (e.sent && ui.touch !== k && now - e.at > ECHO) { edits.delete(k); redraw = true; } }
    for (const [k, t] of knobs) {
        if (t.dirty && now - t.sentAt >= KNOB_EVERY) sendTurn(k, t);
        else if (!t.dirty && now - t.at > ECHO && !(t.kind === "rec" && ui.touch === k)) { endTurn(k, t); redraw = true; }
    }
    for (const [map, send] of [[sets, sendSet], [faders, sendFader]]) for (const [k, t] of map) { if (t.dirty && now - t.sentAt >= KNOB_EVERY) send(k, t); else if (!t.dirty && now - t.at > ECHO) { map.delete(k); redraw = true; } }
    if (morph) { if (morph.dirty && now - morph.sentAt >= KNOB_EVERY) { morph.dirty = false; morph.sentAt = now; link.cmd(T.MORPH, hiLo(to14(morph.v))); } else if (!morph.dirty && now - morph.at > ECHO) { morph = null; redraw = true; } }
    for (const [x, g] of guess) if (now > g.to) { guess.delete(x); redraw = true; }
    if (m.levels) for (let n = 0; n < tops.length; n++) if (tops[n].v > m.levels[n] && now - tops[n].at > 1000) { tops[n] = { v: m.levels[n], at: now }; redraw = true; }
    if (heardAt && !m.tuner?.sure && now - heardAt > 1500) { heardAt = 0; redraw = true; }
    if (ui.faceTo && now > ui.faceTo && !ui.lent.size) { ui.faceTo = 0; redraw = true; }
    if (ui.arming && now > ui.arming.to) { if (ui.panel === S_MIXER && [...Array(8).keys()].some((k) => column(k) === ui.arming.i)) toast("NO INPUT TO ARM " + stripName(ui.arming.i)); ui.arming = null; }
    /* also when Bitwig switches it. What it recorded is not heard as long as the clips play in its place */
    if (link.up && m.arranger.rec !== ui.arranging) { ui.arranging = m.arranger.rec; toast(ui.arranging ? "RECORDS TO ARRANGER" : m.arranger.clips ? "SHIFT+PLAY TO HEAR IT" : "ARRANGER REC OFF"); }
    if (ui.toast && now > ui.toastTo) { ui.toast = ""; redraw = true; }
    if (ui.wantPage >= 0 && now > ui.wantTo) { ui.wantPage = -1; redraw = true; }
}

/* ---------- lights. Sent a few per tick: Move's LED buffer holds about 64 */
function lights() {
    const l = new Map(), cc = new Map(), on = link.up, tr = m.track, col = tr ? tr.led : C.LightGrey;
    const trig = col === C.VividYellow || col === C.BrightOrange ? C.BrightLime : col;   /* yellow means locked */
    const show = !holding() && ui.touch >= 0 && ui.picker < 0 && ui.tools < 0 && ui.panel < 0 && !rhythmic() && m.params[ui.touch].exists ? m.lockedAt[ui.touch] : panel() === S_SHAPE && !rhythmic() ? m.lockedAt[aim()] : null;
    const planned = ui.tools === 0 && !holding() ? genPlan() : null, blink = now % 400 < 200, patternLed = (i) => { const f = m.patterns[i]; return i === ui.from ? C.VividYellow : i === m.queued ? (blink ? C.White : C.Black) : f & 2 && m.playing ? C.NeonGreen : i === m.pattern ? C.White : f & 1 ? C.AzureBlue : C.DarkGrey; };
    for (let i = 0; i < 16; i++) {
        const x = ui.spage * 16 + i, has = planned ? planned[x] : isOn(x), len = lenHere(), early = !rhythmic() && first() + x < Math.min(m.clip.start, m.clip.play), inside = x < len && !early;
        let c = !inside ? C.Black : C.DarkGrey;
        if (early && has) c = C.BurntSienna;
        if (btn.has(C.MoveLoop)) c = x === len - 1 && first() + x === seqLen() - 1 ? C.White : inside ? trig : C.Black;
        else if (inside) {
            if (has) c = show ? (show[x] ? C.VividYellow : C.LightGrey) : rhythmic() ? C.BrightOrange : planned ? trig : silent(x) ? C.BurntSienna : m.flags[x] & 2 ? C.VividYellow : trig;
            if (steps.includes(x)) c = C.White;
            if (rhythmic() ? x === m.rhythm.head : m.playing && x === m.head) c = C.White;
        }
        if (audio()) { const f = m.patterns[i]; c = f & 32 ? C.BrightRed : f & 64 ? (now % 400 < 200 ? f & 8 ? C.NeonGreen : C.BrightRed : C.Black) : f & 8 ? (f & 16 && m.playing ? C.NeonGreen : col) : i === m.pattern ? C.LightGrey : C.DarkGrey; }
        if (ui.menu === M_CLIPS && !holding()) c = patternLed(i);
        if (m.browser.open && ui.typing) c = i < 10 ? C.White : C.Black;
        l.set(STEP0 + i, on && (m.clip.notes || audio() || ui.menu === M_CLIPS && !holding() || m.browser.open && ui.typing) ? c : C.Black);
    }
    const playing = [...pads.values()].flat(), step = holding() && m.held.step === steps[0] ? m.held.notes : [];
    const muting = btn.has(C.MoveMute), trackLed = (i) => { const t = m.strip(i); return !on || !t.exists ? C.Black : muting ? (t.mute ? C.BrightRed : t.led) : i === m.sel ? C.White : t.mute ? C.DarkGrey : t.led; };
    const pick = on && slicePads(), mine = pick && (isOn(steps[0]) || edits.has(SLICE)) ? sliceOf(steps[0], m.params[SLICE].value) : 0, used = new Set(pick ? m.flags.flatMap((f, x) => f & 1 ? [sliceOf(x, m.params[SLICE].value)] : []) : []);
    for (let p = 0; p < PADS; p++) {
        if (on && m.browser.open && ui.typing) { const k = KEYS[(3 - (p >> 3)) * 8 + (p & 7)]; l.set(PAD0 + p, k.length > 1 ? C.BrightRed : /[A-Z]/.test(k) ? "AEIOU".includes(k) ? C.White : col : C.LightGrey); continue; }
        if (on && ui.menu && !holding()) {
            if (ui.menu === M_TRACKS) { const at = (ui.cursor >> 5) * 32 + fromTop(p), t = m.shown[at]; l.set(PAD0 + p, t !== undefined ? trackLed(t) : at < lines() && !muting ? C.LightGrey : C.Black); continue; }
            const r = 3 - (p >> 3), s = ui.scenes * 8 + (p & 7), t = rowTrack(r), f = clipAt(r, s), mine = t === m.sel && s === m.pattern;
            l.set(PAD0 + p, t < 0 ? C.Black : ui.clip?.t === t && ui.clip.s === s ? C.VividYellow : f & 24 ? (f & 8 || blink ? C.BrightRed : C.Black) : f & 36 && m.playing ? (blink ? f & 4 ? C.White : C.NeonGreen : C.Black) : f & 2 && m.playing ? C.NeonGreen : mine ? f & 1 ? C.White : C.LightGrey : f & 1 ? m.tracks[t].led : C.DarkGrey);
            continue;
        }
        if (on && panel() === S_MIXER) {
            const i = column(p & 7), r = 3 - (p >> 3), t = m.strip(i), x = m.mixer.tracks[i] ?? { exists: false };
            if (ui.fader === STEMS) { const s = m.stems[p & 7]; l.set(PAD0 + p, !mixed() || !s.exists || r < 1 || r > 2 ? C.Black : r === 1 ? (s.mute ? C.BrightOrange : C.DarkGrey) : x.solo ? C.VividYellow : C.DarkGrey); continue; }
            if (ui.fader === SIDES && r) { l.set(PAD0 + p, !t.exists || !x.has || !mixed() ? C.Black : Math.round(x.v * 2) === r - 1 ? [C.AzureBlue, C.White, C.BrightOrange][r - 1] : C.DarkGrey); continue; }
            l.set(PAD0 + p, !t.exists ? C.Black : r === 0 ? (i >= TRACKS ? C.Black : i === m.sel ? C.White : t.led) : r === 1 ? (t.mute ? C.BrightOrange : C.DarkGrey) : r === 2 ? (x.solo ? C.VividYellow : C.DarkGrey) : x.arm ? C.BrightRed : C.DarkGrey);
            continue;
        }
        if (on && passPad(p)) { l.set(PAD0 + p, passes() >> (p & 7) & 1 ? C.VividYellow : C.DarkGrey); continue; }
        if (pick) { const k = sliceOn(p); l.set(PAD0 + p, !k ? C.Black : k === mine ? C.White : used.has(k) ? col : C.DarkGrey); continue; }
        l.set(PAD0 + p, on ? mode().light(env, p, { col, down: playing, held: step, on: pads.has(p) }) : C.Black);
    }
    for (let r = 0; r < 4; r++) cc.set(C.MoveRow1 - r, trackLed(rowTrack(r)));
    cc.set(C.MovePlay, on ? (m.playing ? C.NeonGreen : C.DarkGrey) : C.Black);
    for (const b of [C.MoveShift, C.MoveUp, C.MoveDown, C.MoveLoop, C.MoveCopy, C.MoveDelete, C.MoveUndo, C.MoveMute]) cc.set(b, !on ? 0 : btn.has(b) ? 127 : 32);
    const looped = audio() ? m.patterns.some((f) => f & 32) ? 2 : m.patterns.some((f) => f & 64 && !(f & 8)) ? 1 : 0 : 0;
    cc.set(C.MoveRec, on && m.arranger.rec ? blink ? C.White : C.BrightRed : on && audio() ? looped > 1 || looped && blink ? C.BrightRed : looped ? C.Black : C.DarkGrey : on && m.rec ? (m.playing || blink ? C.BrightRed : C.Black) : on ? C.DarkGrey : C.Black); cc.set(C.MoveSample, !on ? C.Black : btn.has(C.MoveSample) ? C.White : m.scenes.count ? C.ElectricViolet : C.DarkGrey);
    cc.set(C.MoveMenu, !on ? 0 : ui.menu || ui.typing ? 127 : 32); cc.set(C.MoveCapture, !on ? 0 : m.fill ? 127 : 32);
    /* the icons below the steps: all that can be opened while Shift is held, else what is switched on */
    const lit = { [S_CLICK]: V.CLICK, 6: V.SWING, 9: V.FIXED };
    for (let i = 0; i < 16; i++) cc.set(STEP0 + i, on && (ui.panel === i || (i === S_FILL ? m.fill : i === S_ARP ? m.values[V.ARP].v || m.values[V.LATCH].v : i in lit && m.values[lit[i]].v)) ? C.White : on && btn.has(C.MoveShift) && !holding() && (PANELS[i] || [S_MIXER, S_TAKES, S_CLICK, S_FILL, S_DOUBLE].includes(i)) ? C.LightGrey : C.Black);
    const list = ui.picker >= 0 && !holding(), mix = panel() === S_MIXER, pages = ui.menu && !holding(), x = list ? listed()[ui.picker] : null;
    cc.set(C.MoveLeft, !on ? 0 : m.browser.open || (list ? m.rack.view > 0 || btn.has(C.MoveShift) && inFront() : mix ? bankAt() > 0 : pages ? (ui.menu === M_CLIPS ? ui.scenes > 0 : ui.cursor > 31) : pageAt() > 0) ? 127 : 16); cc.set(C.MoveRight, !on ? 0 : m.browser.open || (list ? !!(x && x.inside) : mix ? bankAt() < banks().length - 1 : pages ? (ui.menu === M_CLIPS ? ui.scenes < 1 : lines() - 1 >> 5 > ui.cursor >> 5) : pageAt() < lastPage()) ? 127 : 16); cc.set(C.MoveBack, on && (m.browser.open || ui.newTrack >= 0 || ui.picker >= 0 || ui.menu || ui.tools >= 0 || ui.panel >= 0) ? 127 : 0);
    return [l, cc];
}
const shown = [new Map(), new Map()];
function paint() {
    let n = 0; const want = lights();
    want.forEach((w, k) => { for (const [a, c] of w) { if (n >= LEDS_PER_TICK) return; if (shown[k].get(a) === c) continue; (k ? setButtonLED : setLED)(a, c); shown[k].set(a, c); n++; } });
}

/* ---------- screen */
const ctx = { fillRect: (x, y, w, h, c) => fill_rect(x, y, w, h, c), print: (x, y, t, c) => print(x, y, t, c), textWidth: (t) => text_width(t) };
const foot = (h) => { if (!ui.toast) return drawFooter(ctx, h); ctx.fillRect(0, 55, 128, 9, 1); fontPrint(ctx, Math.max(0, (128 - fontWidth(ui.toast)) >> 1), 56, ui.toast, 0); };
/* the kinds of a new track, in Bitlock's order */
const NEW_TRACKS = [{ icon: "synth", name: "INSTRUMENT", note: "PLAYS NOTES" }, { icon: "sampler", name: "AUDIO", note: "PLAYS RECORDED SOUND" }, { icon: "effect", name: "EFFECT", note: "FOR SENDS, IN THE MIXER" }];
/* Bitwig names the kinds of content in its own language */
const contentIcon = (type, name) => /device|ger/i.test(type) ? iconOf(name) : /preset/i.test(type) ? "tool" : /clip/i.test(type) ? "note" : "sampler";
/* what the device list says about its lines; the last word gives way */
const fit = (words) => { while (words.length > 1 && words.join(", ").length > 25) words.pop(); return words.join(", "); };
function chainItem(x) {
    if (x.add) return { icon: "add", name: "ADD DEVICE", note: "FROM BITWIG'S BROWSER", add: true }; if (x.number === MIX) return { icon: "mix", name: "TRACK", note: "VOLUME, PAN AND SENDS" }; if (x.number === CLICKED) return { icon: "tool", name: "CLICKED", note: "KNOBS CLICKED IN BITWIG" }; if (x.number === REMOTES) return { icon: "knobs", name: "TRACK REMOTES", note: "THIS TRACK'S OWN KNOBS" }; if (x.number === GLOBAL) return { icon: "crown", name: "PROJECT REMOTES", note: "THE SAME ON EVERY TRACK" };
    const n = m.page.groups.filter((g) => g === x.number).length, about = [x.off ? "OFF" : "", !x.knobs ? "NO KNOBS, ADD IN BITWIG" : n ? n + (n > 1 ? " PAGES" : " PAGE") : "", x.inside && x.knobs ? "MORE INSIDE" : ""];
    return { icon: iconOf(x.name, x.kind), name: fullName(x.name), note: fit(about.filter(Boolean)), off: x.off, inside: x.inside };
}
const laneName = () => (m.drum.name || noteName(m.drum.lane)).toUpperCase();
const number = () => m.track ? "" + (m.sel + 1) : "NO TRACK", whose = () => !m.track ? "" : m.drum.on ? laneName() : m.track.name;
/* a page of settings: a picture above their names. cells: eight of { label, name, min, max, q, options, from, flip (its line is full at the first option), telling (its value is its label), below (shorter words for the row below) } or null; value: the real one;
   show: in words; face and info: the picture and what it shows */
function settings({ tab, name = "", right, cells, value, show, face, info, index = 0, count = 1, groups, footer }) {
    seen = { cells, value, show, info };
    const from = (F) => F.from ?? (F.min < 0 ? F.min / (F.min - F.max) : 0), touched = cells[ui.touch];
    if (touched) touchHeader(ctx, touched.name, show(touched, value(touched, ui.touch)) ?? ""); else header(ctx, tab, name, right);
    picturePage(ctx, { face, info, values: cells.length <= 4, touched: ui.touch, index, count, groups: groups ?? Array.from({ length: count }, (_, i) => i), knobs: Array.from({ length: KNOBS }, (_, k) => { const F = cells[k]; if (!F) return null; const v = value(F, k), to = F.max > F.min ? (v - F.min) / (F.max - F.min) : 0, at = F.flip ? 1 - to : to; return { label: F.telling && v ? show(F, v) : F.label, value: show(F, v) ?? "", below: F.below?.(v), now: at, base: at, locked: false, from: from(F), live: false, marked: false }; }) });
    foot(footer);
}
const words = (F, v) => v == null ? null : F.text ? m.values[F.id].text : F.options ? F.options[Math.round(v)] : F.fmt(v);
const level = (id) => setting(id) / 16383, heldNow = (at, f) => { const e = at === ui.trigPage && edits.get(f); return e ? quant(f, e.acc, HELD[at][1]) : heldField(f, at); };
/* what the pictures of these pages show, by the step behind Shift */
const PICTURES = {
    1: ["clip", () => { const start = Math.round(setting(V.CLIP_START)), len = Math.round(setting(V.CLIP_LENGTH)); return { none: !m.clip.exists, start, end: start + len, play: Math.round(setting(V.CLIP_PLAY)), loop: setting(V.CLIP_LOOP) >= .5, bar: barLen(), from: first(), on: m.flags.flatMap((f, x) => f & 1 ? [x] : []), head: m.playing && m.head !== NONE ? first() + m.head : -1 }; }],
    2: ["record", () => ({ free: setting(V.FREE) >= .5, erase: setting(V.REPLACE) >= .5, takes: setting(V.TAKES) >= .5 })],
    4: ["tempo", () => ({ bpm: setting(V.TEMPO) / 10, click: setting(V.CLICK) >= .5, volume: Math.round(level(V.CLICK_VOLUME) * 20) / 20 })],
    6: ["swing", () => ({ on: setting(V.SWING) >= .5, amount: Math.round(level(V.SWING_AMOUNT) * 50) / 50, rate: m.values[V.SWING_RATE].text, accent: Math.round(level(V.ACCENT) * 25) / 25, accentRate: m.values[V.ACCENT_RATE].text })],
    7: ["pads", () => { const at = Math.round(setting(V.MODE)), now = modeOf(m, at), drum = at ? at === 1 : m.drum.on, use = at === 1 ? MODES[1] : at === 2 ? MODES[2] : now; return { name: drum ? "DRUM" : use.name, auto: !at, rows: use.rows ?? use.about, pads: Array.from({ length: PADS }, (_, p) => use.kind ? use.kind(env, p) : use.rows ? (p & 7) % 7 ? 1 : 2 : padKind(p, drum)) }; }],
    8: ["keys", () => { const { notes, name } = scaleOf(m); return { root: Math.round(setting(V.ROOT)), scale: name, notes, only: setting(V.IN_KEY) >= .5 }; }],
    9: ["velocity", () => ({ fixed: Math.round(setting(V.FIXED)) })],
    10: ["arp", () => rhythmic() ? { none: "NOT IN TRIGGER MODE" } : { pattern: Math.round(setting(V.ARP)), perBar: [4, 6, 8, 12, 16, 24, 32, 48][Math.round(setting(V.ARP_RATE))], octaves: Math.round(setting(V.ARP_OCT)), gate: Math.round(setting(V.ARP_GATE)), latch: Math.round(setting(V.LATCH)), human: Math.round(setting(V.ARP_HUMAN)) }],
    11: ["loop", () => ({ bars: LOOPS[Math.round(setting(V.LOOP_LENGTH))], then: THEN[Math.round(setting(V.LOOP_AFTER))], count: COUNTS[Math.round(setting(V.COUNT_IN))] })],
    3: ["shape", () => { const s = shape(); return s.none ? s : { base: Math.round(s.base * 100) / 100, to: s.steps.map((q) => Math.round(q.to * 100) / 100), on: s.steps.map((q) => +q.on), old: s.steps.map((q) => +q.old) }; }],
    15: ["quantize", () => ({ grid: Math.round(ui.local[0]), amount: Math.round(ui.local[1]) })],
};
/* drums stand on the left four columns; keys go a fourth up from row to row */
const padKind = (p, drum) => { if (drum) return (p & 7) < 4 ? 2 : 0; const { root, notes: l, only } = scaleOf(m), k = ((p >> 3) * 5 + (p & 7) - root + 12) % 12; if (only) return ((p >> 3) * 3 + (p & 7)) % l.length ? 1 : 2; return k === 0 ? 2 : l.includes(k) ? 1 : 0; };
/* left and right of a track and their highest points, or null when they are switched off */
const levelOf = (i) => m.levels && !m.values[V.NO_LEVELS].v && i >= 0 ? [m.levels[i * 2], m.levels[i * 2 + 1], tops[i * 2].v, tops[i * 2 + 1].v].map((v) => v / 127) : null;
function drawMixer() {
    const x = m.mixer, at = column, ready = mixed(), k = ui.touch, value = (f) => faders.get(at(f))?.v ?? x.tracks[at(f)]?.v, stems = ui.fader === STEMS, all = kinds(), index = all.indexOf(ui.fader), name = (i) => stems ? m.stems[i & 7].name : m.strip(i).name || (i < TRACKS ? "TRACK " : "") + stripName(i);
    const shown = Array.from({ length: 8 }, (_, f) => { const i = at(f), t = x.tracks[i]; return ready && t && t.kind === x.kind && t.has ? { n: stems ? name(i).slice(0, 2) || f + 1 : stripName(i), v: value(f), chosen: !stems && i === m.sel, mute: stems ? m.stems[f].mute : m.strip(i).mute, solo: t.solo, arm: t.arm, touched: f === k, level: stems ? null : levelOf(i) } : null; });
    const turned = sets.has(V.FADER);
    if (shown[k]) touchHeader(ctx, name(at(k)), ui.fader === SIDES ? ["A", "A AND B", "B"][Math.round(value(k) * 2)] : x.tracks[at(k)].text); else if (turned && ui.fader === SIDES) touchHeader(ctx, "Crossfader", m.values[V.FADER].text); else header(ctx, ready && x.name || "MIXER", "", stems ? "" : m.track ? `${m.sel + 1} ${name(m.sel)}` : "");
    if (ui.fader === SIDES) { crossPage(ctx, { tracks: shown, at: setting(V.FADER) / 16383, index, count: all.length }); return foot([["VOL", "FADE"], ["PAD", "A AB B"], ...banks().length > 1 ? [["< >", `${Math.min(bankAt() + 1, banks().length)}/${banks().length}`]] : []]); }
    mixerPage(ctx, { tracks: shown, pan: ui.fader === 1, index, count: all.length }); if (stems) return foot([["KNB", "STEM"], ["PAD", "MUTE SOLO"]]); foot([["JOG", "VOL PAN SEND"], ...banks().length > 1 ? [["< >", `${Math.min(bankAt() + 1, banks().length)}/${banks().length}`]] : []]);
}
function drawPanel() {
    if (ui.panel === S_MIXER) return drawMixer();
    if (ui.panel === S_TAKES) {
        const all = takes(); header(ctx, number(), whose(), "TAKES"); if (!all.length) emptyPage(ctx, { icon: "note", index: 0, count: 1, note: "NO CLIP ON THIS TRACK" });
        else chainPage(ctx, all.map((p) => ({ mark: "" + (p + 1), name: "PATTERN " + (p + 1), note: p === m.pattern ? "IS PLAYED NOW" : "" })), ui.take, true);
        return foot(btn.has(C.MoveDelete) ? [["CLK", "DELETE"]] : [["CLK", "PLAY"], ["DEL", "DELETE"]]);
    }
    const [name, cells] = PANELS[ui.panel], [face, info] = PICTURES[ui.panel];
    settings({ tab: name, right: ui.panel === 6 ? "THIS CLIP " + ONOFF[+(setting(V.SWING) >= .5)] : ui.panel === S_SHAPE ? m.params[aim()]?.name ?? "" : "", cells, value: (F) => { const v = fieldNow(F); return F.q === 1 ? Math.round(v) : v; }, show: words, face: OWN[face], info: info(), footer: ui.panel === S_SHAPE ? btn.has(C.MoveDelete) ? [["CLK", "CLEAR ITS LOCKS"]] : [["CLK", "WRITE"], ["DEL", "CLEAR"]] : [["KNB", "SET"], ["CLK", { [S_QUANT]: "QUANTIZE", [S_TEMPO]: "TAP TEMPO", [S_ARP]: "END NOTES" }[ui.panel] ?? "CLOSE"]] });
}
/* the tracks by name, those in a group further in */
function drawTracks() {
    const n = lines(), top = clamp(ui.cursor - 2, 0, Math.max(0, n - 4)), on = m.shown[ui.cursor];
    header(ctx, "TRACKS", m.track ? `${m.sel + 1} ${m.track.name}` : "", "" + m.shown.length);
    tracksPage(ctx, { rows: Array.from({ length: Math.min(4, n - top) }, (_, k) => { const t = m.shown[top + k], x = m.tracks[t], chosen = top + k === ui.cursor; return t === undefined ? { name: "NEW TRACK", add: true, chosen } : { name: x.name || "TRACK " + (t + 1), right: x.mute ? "MUTE" : "" + (t + 1), depth: m.depth(t), group: m.isGroup(t), open: m.isOpen(t), now: t === m.sel, chosen }; }), share: n > 4 ? ui.cursor / (n - 1) : null });
    foot(btn.has(C.MoveMute) ? [["PAD", "MUTE"], ["CLK", "MUTE"]] : [["PAD", "CHOOSE"], ["CLK", on === undefined ? "CREATE" : m.isGroup(on) ? m.isOpen(on) ? "FOLD" : "OPEN" : "CHOOSE"]]);
}
/* the generator and the options */
function drawTools() {
    const list = ui.tools ? OPTS : GEN, value = (F, f) => ui.tools ? option(F) : quant(f, ui.gen[f], GEN), [hits, n, shift, random, spread, lock, depth] = ui.gen.map((v, f) => quant(f, v, GEN));
    settings({ tab: number(), name: whose(), right: ui.tools ? "OPTIONS" : "GENERATE", cells: list, value, show: words, face: ui.tools ? OWN.options : OWN.generate,
        info: ui.tools ? { stay: m.absolute, free: m.free, motion: !m.values[V.STILL].v, levels: !m.values[V.NO_LEVELS].v } : { on: plan(hits, n, shift, random, STEPS).slice(0, n), spread, lock, depth }, index: ui.tools, count: 2, footer: ui.tools ? [["KNB", "SET"], ["BACK", "CLOSE"]] : [["KNB", "SET"], ["CLK", "WRITE"]] });
}

function draw() {
    clear_screen();
    if (ui.leave >= 0) { header(ctx, "BITLOCK", "", "POWER"); listPage(ctx, { icon: ["stay", "power", "door"][ui.leave], rows: LEAVE.map((name, i) => ({ name, chosen: i === ui.leave })) }); return foot([["CLK", "OK"], ["BACK", "CANCEL"]]); }
    if (!link.up) { connectPage(ctx, { old: link.status === "version" }); if (alone()) foot([["SHIFT+BACK", "LEAVE"]]); return; }
    if (m.browser.open) {
        const b = m.browser, k = ui.touch, type = b.type || "BROWSER", filters = FILTERS.map((f, i) => { const x = b.filters[i]; return [f, !x || !x.on ? "" : x.chosen ? x.name : "ALL"]; });
        if (ui.typing) { header(ctx, "SEARCH", type, b.total + " FOUND"); typePage(ctx, { text: ui.words, keys: KEYS.map((x) => ({ " ": "SPC", DEL: "<-" })[x] ?? x), note: ["0-9", "ON", "STEP"] }); return foot([["JOG", "RESULTS"], ["MENU", "OK"]]); }
        if (k >= 0 && k < FILTERS.length) { header(ctx, "FILTER", type, b.total + " FOUND"); filterPage(ctx, filters, k); return foot([["KNB", "CHOOSE"], ["DEL", "ALL"]]); }
        header(ctx, type, "", b.at ? `${b.at}/${b.total}` : b.total + " FOUND"); filterLine(ctx, filters.map((f) => f[1]));
        if (!b.total) emptyPage(ctx, { icon: "sieve", index: 0, count: 1, note: "NOTHING FOUND" });
        else { const rows = [0, 1, 2, 3].map((i) => b.rows[i]).filter((x) => x && x.on), one = rows.find((x) => x.chosen); listPage(ctx, { rows, icon: one ? contentIcon(type, one.name) : "add", share: b.total > 4 ? Math.max(0, b.at - 1) / (b.total - 1) : null }); }
        return foot([["CLK", "LOAD"], ["KNB", "FIND"], b.search.can ? ["MENU", "ABC"] : ["< >", "TYPE"]]);
    }
    if (m.arranger.left) { header(ctx, "ARRANGER", "", "COUNT-IN"); countPage(ctx, m.arranger.left); return foot([["PLAY", "STOP"]]); }
    if (ui.newTrack >= 0) {
        header(ctx, "NEW TRACK"); chainPage(ctx, NEW_TRACKS, ui.newTrack, true);
        return foot([["CLK", "CREATE"], ["BACK", "CANCEL"]]);
    }
    if (ui.picker >= 0) {
        const all = listed(), top = clamp(ui.picker - 2, 0, Math.max(0, all.length - 4)), chains = m.rack.view === 1, at = Math.min(ui.picker, all.length - 1);
        header(ctx, number(), m.rack.view ? m.rack.title : whose(), chains ? "INSIDE" : "DEVICES");
        if (!all.length) emptyPage(ctx, { icon: iconOf(m.rack.title), index: 0, count: 1, note: "EMPTY: FILL IN BITWIG" });
        else if (!chains) chainPage(ctx, all.map(chainItem), at);
        else listPage(ctx, { icon: iconOf(m.rack.title), rows: all.slice(top, top + 4).map((x, i) => ({ name: x.name, chosen: top + i === at, right: (x.off ? "MUTE " : "") + (x.empty ? "EMPTY" : x.inside ? ">" : "") })), share: all.length > 4 ? at / (all.length - 1) : null });
        return foot(btn.has(C.MoveDelete) ? [["CLK", "REMOVE"]] : btn.has(C.MoveMute) ? [["CLK", chains ? "MUTE" : "ON/OFF"]] : btn.has(C.MoveShift) ? ui.carry ? [["JOG", "MOVE"], ["BACK", "CANCEL"]] : inFront() ? [["CLK", "SWAP"], ["JOG", "MOVE"], ["<", "ADD"]] : [["CLK", "OPEN"]] : btn.has(C.MoveCopy) ? [["CLK", "DOUBLE"]]
            : m.rack.view ? [["CLK", "OPEN"], ["< >", "OUT IN"]] : [["CLK", "OPEN"], [">", "INSIDE"], ["BACK", "EXIT"]]);
    }
    if (ui.menu && !holding()) {
        if (ui.menu === M_TRACKS) return drawTracks();
        const first = ui.scenes * 8, rows = [0, 1, 2, 3].map((r) => { const t = rowTrack(r), x = m.strip(t); return t < 0 ? null : { name: x.name || "TRACK " + (t + 1), chosen: t === m.sel, mute: x.mute, group: m.isGroup(t), open: m.isOpen(t), clips: Array.from({ length: 8 }, (_, k) => { const f = clipAt(r, first + k); return { there: !!(f & 1), playing: !!(f & 2) && m.playing, next: !!(f & 20), stops: !!(f & 32) && m.playing, rec: !!(f & 8), now: t === m.sel && first + k === m.pattern, from: ui.clip?.t === t && ui.clip.s === first + k }; }) }; });
        header(ctx, `CLIPS ${first + 1}-${first + 8}`, m.pattern === NONE ? "" : m.queued === NONE ? "PATTERN " + (m.pattern + 1) : `PAT ${m.pattern + 1} > ${m.queued + 1}`, rowGroups() > 1 ? `${m.group + 1}/${rowGroups()}` : ""); clipsPage(ctx, { rows });
        return foot(btn.has(C.MoveMute) ? [["PAD", "MUTE TRACK"]] : btn.has(C.MoveCopy) ? [["PAD", ui.clip ? "PASTE" : "COPY"], ["STEP", ui.from < 0 ? "ALL TRACKS" : "PASTE"]] : btn.has(C.MoveDelete) ? [["PAD", "DELETE"], ["STEP", "ALL TRACKS"]] : [["PAD", "CLIP"], ...rowGroups() > 1 ? [["STEP", "ALL"], ["JOG", "MORE"]] : [["STEP", "PATTERN"]]]);
    }
    if (btn.has(C.MoveLoop) && !holding()) {
        header(ctx, number(), whose(), rhythmic() ? "RHYTHM LENGTH" : "CLIP LENGTH"); lengthPage(ctx, { len: seqLen(), bar: barLen(), from: first(), none: !rhythmic() && !m.clip.exists, on: Array.from({ length: STEPS }, (_, i) => isOn(i)) });
        return foot([["STEP", "END"], ["JOG", btn.has(C.MoveShift) ? "1 STEP" : "BAR"]]);
    }
    if (panel() >= 0) return drawPanel();
    if (ui.tools >= 0 && !holding()) return drawTools();
    if (ui.faceTo && mode().picture) { const c = mode().picture(env); header(ctx, holding() ? steps.length > 1 ? steps.length + " STEPS" : "STEP " + (first() + steps[0] + 1) : number(), c.title, c.key); chordPage(ctx, c); return ui.toast ? foot([]) : undefined; }
    const h = holding(), H = m.held.step === steps[0] ? m.held : { count: 0, notes: [] };
    let page, chain, show, short, face = null, viz = null, values = {}, mod = {}, dec = null;
    const scene = sceneEdit(), flat = m.page.groups, before = HELD.length - 1, at = !h ? pageNow() : ui.trigPage ? before - ui.trigPage : before + pageNow(), groups = [...(h ? Array(before).fill(-1) : []), ...flat];
    /* the tab says what you hold, or which track; beside it stand its note and the device; on the right the page */
    const tab = scene ? `SCENE ${"AB"[side()]}` : !h ? number() + (m.track && m.drum.on ? " " + laneName() : "") : steps.length > 1 ? `${steps.length} STEPS` : `STEP ${first() + steps[0] + 1}${silent(steps[0]) ? " MUTED" : ""}`;
    const tr = h ? heldNow(1, 7) : 0, sounds = (n) => noteName(clamp(n + tr, 0, 127));   /* the note as it is heard */
    const middle = h ? steps.length > 1 ? "" : m.drum.on ? laneName() : H.count > 1 ? H.count + " NOTES" : H.count ? sounds(H.notes[0]) : "" : !m.track ? "" : m.page.device === "Track" ? m.track.name : m.page.device;
    if (h && ui.trigPage) {
        const [name, cells] = HELD[ui.trigPage], n = (p, f) => heldNow(p, f), rep = { rep: n(1, 5), vel: n(1, 0), end: n(2, 2), fall: n(2, 3) };
        const notes = H.notes.slice(0, H.count);
        const info = ui.trigPage === 1 ? { ...rep, names: m.drum.on || steps.length > 1 ? null : notes.map(sounds), from: notes.length ? noteName(notes[0]) : "", more: notes.length ? H.count - notes.length : 0, none: steps.length === 1 && !H.count && !isOn(steps[0]), len: n(1, 1), chance: n(1, 2), cond: CONDS[n(1, 3)] ?? "", micro: n(1, 4), curve: n(1, 6), tr } : ui.trigPage === 2 ? { ...rep, cycle: cycleLen(), pass: n(2, 1) } : { spread: n(3, 0), release: n(3, 1), gain: n(3, 2), pan: n(3, 3), timbre: n(3, 4), pressure: n(3, 5) };
        return settings({ tab, name: middle, right: name, cells, value: (F, f) => n(ui.trigPage, f), show: words, face: OWN[name.toLowerCase()], info, index: at, count: groups.length, groups, footer: [["KNB", "SET"], ...(ui.trigPage === 2 && cycleLen() > 1 ? [["PAD", "PASS"]] : []), ["CLK", ui.trigPage < 3 ? HELD[ui.trigPage + 1][0].slice(0, 6) : "SOUND"]] });
    }
    {
        const list = m.params.map((p, k) => p.exists && p.count > 1 && m.options[k].length === p.count ? m.options[k].map(shortOption) : null), real = (k, v) => list[k] ? Math.round(v * (list[k].length - 1)) : v;
        const keys = m.params.map((p, k) => p.exists ? "p" + k : null);
        const names = m.params.map((p) => p.exists ? p.name : ""); short = noDevice(flat[m.page.index]) ? shortNames(names) : names.map((n) => n && shortName(n));
        chain = m.params.flatMap((p, k) => p.exists ? [{ key: "p" + k, name: p.name, short_name: short[k], type: list[k] ? "enum" : "float", min: 0, max: list[k] ? list[k].length - 1 : 1, step: .01, options: list[k] || undefined }] : []);
        m.params.forEach((p, k) => {
            if (!p.exists) return;
            const key = "p" + k; values[key] = real(k, knobs.has(k) && !scene ? knobs.get(k).v : p.value);
            if (h) { const e = edits.get(k), a = e ? e.acc - e.base : heldLock(k); if (a !== null && Math.abs(a) >= .004) (dec ??= {})[k] = { value: real(k, clamp(p.value + a, 0, 1)), locked: true }; }
            else if (scene) { const t = knobs.get(k), v = t ? t.v : m.scenes.side[side()][k]; if (v !== null) (dec ??= {})[k] = { value: real(k, v), locked: true }; }
            else if (m.playing && !m.values[V.STILL].v && !(k === COUNT && slicePage()) && Math.abs(m.live[k] - p.value) > .004) mod[key] = real(k, m.live[k]);
        });
        page = { name: m.page.name, keys };
        face = slicePage() ? slicePicture : flat[m.page.index] === MIX ? trackFace(names) : faceFor(m.page.device, names); if (!face) viz = smallFor(names);
        /* Bitwig gives text for the base value only, so a lock reads as a percentage */
        const n = slices();
        show = (key, raw, where) => { const k = +key.slice(1), d = dec && dec[k], v = d ? d.value : raw; if (slicePage() && (k === COUNT || k === SLICE && n)) return k === COUNT ? "" + (n || "OFF") : sliceAt(v, n) + (where === "header" ? " OF " + n : ""); return list[k] ? (where === "header" && !d && Math.round(v) === real(k, m.params[k].value) && !/^(true|false)$/.test(m.params[k].text) && m.params[k].text) || (list[k][Math.round(v)] ?? null) : d ? Math.round(v * 100) + "%" : m.params[k].text; };
        seen = { dec, values, show, list };
    }
    const label = m.page.name || m.page.device, right = m.page.off && !h && !scene ? "OFF" : label === middle ? "" : label;
    const o = { page, metaIndex: buildMetaIndex({ chainParams: chain }), values, modValues: mod, decorations: dec, viz, pageIndex: at, pageCount: groups.length, pageGroups: groups, touched: ui.touch, displayFor: show,
        modulated: (k) => mod[k] !== undefined, automated: (k) => !h && k[0] === "p" && m.lockedAt[+k.slice(1)].some(Boolean) };
    const top = () => { const t = movyHeaderFor(o); if (t.inverted) touchHeader(ctx, t.left, t.right); else if (scene) fadeHeader(ctx, tab, morph ? morph.v : m.scenes.morph, label); else header(ctx, tab, middle, right); };
    if (!chain.length && m.tuner && heardAt && !h) { top(); tunerPage(ctx, { ...ear, index: at, count: o.pageCount, groups }); }
    else if (!chain.length && m.tuner) { top(); emptyPage(ctx, { icon: iconOf("Tuner"), index: at, count: o.pageCount, groups, note: "PLAY A NOTE" }); }
    else if (!chain.length && clickedPage()) { top(); emptyPage(ctx, { icon: "tool", index: at, count: o.pageCount, groups, note: "CLICK A KNOB IN BITWIG" }); }
    else if (!chain.length && (flat[m.page.index] === REMOTES || flat[m.page.index] === GLOBAL)) { top(); emptyPage(ctx, { icon: flat[m.page.index] === REMOTES ? "knobs" : "crown", index: at, count: o.pageCount, groups, note: "ADD KNOBS IN BITWIG" }); }
    else if (!chain.length) { top(); emptyPage(ctx, m.track ? { icon: iconOf(m.page.device, m.rack.items.find((x) => x?.name === m.page.device)?.kind), index: at, count: o.pageCount, groups } : { icon: "mix", index: 0, count: 1, note: "NO TRACK CHOSEN" }); }
    else if (!face) { top(); renderPageMovy(ctx, { ...o, bands: { header: false } }); }
    else {
        top();
        /* the picture shows what sounds; a knob that turns leads it, as Bitwig's live value comes later */
        const part = (k, v) => chain.find((c) => c.key === "p" + k).options ? v / (m.options[k].length - 1) : v, other = scene ? m.scenes.side[1 - side()] : [];   /* the other scene stands behind this one as dots */
        picturePage(ctx, { face, touched: ui.touch, index: at, count: o.pageCount, groups: o.pageGroups, ghost: scene ? m.scenes.side.some((x) => x.some((v) => v !== null)) : undefined, info: slicePage() ? sliceInfo(scene && dec?.[SLICE] ? dec[SLICE].value : knobs.has(SLICE) ? landed(SLICE, values.p0) : values.p0, dec?.[SLICE]?.value ?? values.p0) : { pads: m.drum.on ? m.drum : null, inside: m.inside }, knobs: m.params.map((p, k) => { if (!p.exists) return null; const key = "p" + k, d = dec && dec[k], base = other[k] ?? part(k, values[key]); return { label: face.labels?.[k] ?? short[k], value: show(key, values[key]) ?? "", base, now: d ? part(k, d.value) : mod[key] !== undefined && !knobs.has(k) ? part(k, mod[key]) : part(k, values[key]), locked: !!d, from: startOf(m.page.device, p.name), live: o.modulated(key), marked: o.automated(key) }; }) });
        const l = face.id === "own-track" && levelOf(m.sel); if (l) levelBars(ctx, 24, 10, 38, l);
    }
    foot(h ? (btn.has(C.MoveDelete) ? [["KNB", "REMOVE LOCK"]] : [["KNB", "LOCK"], ["CLK", "TRIG"], ["PAD", slices() ? "SLICE" : m.drum.on ? "DRUM" : "NOTE"]])
        : scene ? (btn.has(C.MoveDelete) ? [["KNB", "TAKE OUT"]] : [["KNB", "SET"], ["VOL", "FADE"], ["< >", "A B"]]) : btn.has(C.MoveMute) ? m.page.device && !noDevice(flat[m.page.index]) ? [["STEP TRACK", "MUTE"], ["CLK", m.page.off ? "ON" : "OFF"]] : [["STEP", "MUTE"], ["TRACK", "MUTE"]] : btn.has(C.MoveDelete) ? [["STEP", "CLEAR"], ["KNB", "LOCKS"]] : btn.has(C.MoveCopy) ? [["STEP", ui.copied ? "PASTE" : "COPY"], ...(mode().stores && !ui.copied ? [["PAD", "STORE SET"]] : [])] : clickedPage() && chain.length ? [["KNB", "KEEP"], ["DEL", "LET GO"]] : audio() ? [["STEP", "LOOP"], ["JOG", "PAGE"], ["CLK", "DEV"]] : [["JOG", "PAGE"], ["CLK", "DEVICE"]]);
}

/* ---------- the screen in words, in the order of draw(): what is open, and what is held or touched on it. See Voice.see for the lines */
const trackName = (t) => t < TRACKS && !m.strip(t).name ? `track ${t + 1}` : nameOf(m.strip(t).name), besides = () => [0, 1, 2, 3].map(rowTrack).filter((t) => t >= 0).map(trackName), placeIn = (i, n) => n > 1 ? `, ${i + 1} of ${n}` : "";
/* the names of a page of knobs; behind a gap the number tells which knob comes next */
const knobNames = (l) => l.map((n, k) => { const t = n && nameOf(n); return !n ? "" : !t ? `knob ${k + 1}` : (k && !l[k - 1] ? `knob ${k + 1} ` : "") + t; }).filter(Boolean).join(", "), laneSaid = () => m.drum.name ? nameOf(m.drum.name) : noteOf(noteName(m.drum.lane));
function told() {
    const base = [], over = [], line = (l) => (key, text, quiet) => { if (text) l.push([key, "" + text, !!quiet]); }, put = line(base), add = line(over), k = ui.touch, all = [base, over], above = [null, over];
    const who = () => put("who", m.track ? `Track ${m.sel + 1}, ${trackName(m.sel)}` : "No track chosen"), touch = (name, value) => { if (name) { add("touch" + k, name + ":"); add("value" + k, value); } else add("touch" + k, `knob ${k + 1}: nothing`); };
    const touchCell = () => { const F = seen.cells[k]; if (k >= 0) touch(F?.name, F && (F.name === "Knob" ? aim() < 0 ? "none" : nameOf(m.params[aim()].name) : settingOf(F.name, seen.show(F, seen.value(F, k))))); };
    if (!link.up) { put("screen", "Bitlock"); put("line", link.status === "version" ? "Move and Bitwig need the same version of Bitlock" : "waiting for Bitwig on the USB-C cable"); return all; }
    if (m.browser.open) {
        const b = m.browser, found = b.total ? b.total + " found" : "nothing found", x = b.filters[k], one = b.rows.find((r) => r?.on && r.chosen);
        if (ui.typing) { put("screen", "Search"); put("words", ui.words, true); put("found", found); return all; }
        put("screen", "Browser"); put("type", nameOf(b.type)); if (k >= 0 && k < FILTERS.length) { touch(FILTERS[k].toLowerCase(), !x?.on ? "not here" : x.chosen ? nameOf(x.name) : "all"); add("found", found); return all; }
        put("line", one ? nameOf(one.name) + placeIn(b.at - 1, b.total) : found); return all;
    }
    if (m.arranger.left) { put("screen", "Count-in"); put("line", m.arranger.left); return all; }
    if (ui.newTrack >= 0) { const x = NEW_TRACKS[ui.newTrack]; put("screen", "New track"); put("line", sayOf(x.name) + placeIn(ui.newTrack, NEW_TRACKS.length)); put("about" + ui.newTrack, sayOf(x.note)); return all; }
    if (ui.picker >= 0) {
        const list = listed(), at = Math.min(ui.picker, list.length - 1), x = list[at]; put("screen", m.rack.view ? "Inside " + nameOf(m.rack.title) : "Devices"); who(); if (!x) { put("line", "empty, fill it in Bitwig"); return all; }
        const c = m.rack.view === 1 ? null : chainItem(x), named = !c || !x.add && !own(x); put("line", (named ? nameOf(c ? c.name : x.name) : sayOf(c.name)) + placeIn(at, list.length)); put("off" + at, x.off && (c ? "off" : "muted"));
        put("about" + at, c ? sayOf(c.note.replace(/^OFF(, )?/, "")) : x.empty ? "empty" : x.inside ? "more inside" : ""); return all;
    }
    if (ui.menu && !holding()) {
        const t = m.shown[ui.cursor], from = ui.scenes * 8; if (ui.menu === M_TRACKS) {
            put("screen", "Tracks"); put("line", (t === undefined ? "new track" : trackName(t)) + placeIn(ui.cursor, lines())); if (t === undefined) return all;
            put("group" + t, m.isGroup(t) && "group"); put("open" + t, m.isGroup(t) && (m.isOpen(t) ? "open" : "folded")); put("in" + t, m.depth(t) > 0 && "in a group"); put("mute" + t, m.tracks[t].mute && "muted"); put("now" + t, t === m.sel && "chosen"); return all;
        }
        put("screen", "Clips"); put("from", `${from + 1} to ${from + 8}`); put("pattern", m.pattern === NONE ? "" : `pattern ${m.pattern + 1}` + (m.queued === NONE ? "" : `, then ${m.queued + 1}`));
        for (let r = 0; r < 4; r++) { const i = rowTrack(r), l = Array.from({ length: 8 }, (_, s) => from + s).filter((s) => clipAt(r, s) & 1).map((s) => s + 1); if (i >= 0) put("row" + r, `${trackName(i)}${m.strip(i).mute ? ", muted" : ""}, ${l.length ? (l.length > 1 ? "clips " : "clip ") + runsOf(l) : "no clips"}`); }
        return all;
    }
    if (btn.has(C.MoveLoop) && !holding()) { add("loop", rhythmic() ? "Rhythm length" : "Clip length"); add("length", !rhythmic() && !m.clip.exists ? "no clip" : "length " + seqLen()); return above; }
    if (panel() === S_MIXER) {
        const x = m.mixer, i = column(k), t = x.tracks[i], stems = ui.fader === STEMS, s = stems ? m.stems[i & 7] : m.strip(i), l = [0, 1, 2, 3, 4, 5, 6, 7].map(column).filter((n) => m.strip(n).exists);
        put("screen", "Mixer"); if (!mixed()) return all; put("kind", nameOf(x.name)); if (!stems) { who(); put("bank", !l.length ? "" : ui.bank < OTHERS ? "faders of tracks " + runsOf(l.map((n) => n + 1)) : "faders of effect tracks and master"); }
        if (k < 0) { if (ui.fader === SIDES && sets.has(V.FADER)) { add("touch", "Crossfader:"); add("value", nameOf(m.values[V.FADER].text)); } return all; }
        const there = t && t.kind === x.kind && t.has; touch(there && (stems ? nameOf(s.name) || `stem ${k + 1}` : trackName(i)), there && (ui.fader === SIDES ? ["side A", "both sides", "side B"][Math.round((faders.get(i)?.v ?? t.v) * 2)] : nameOf(t.text)));
        if (there) { add("mute" + k, s.mute && "muted"); add("solo" + k, t.solo && "solo"); add("arm" + k, t.arm && "armed"); } return all;
    }
    if (panel() === S_TAKES) { const l = takes(), p = l[ui.take]; put("screen", "Takes"); who(); put("line", p === undefined ? "no clip on this track" : `pattern ${p + 1}` + placeIn(ui.take, l.length)); put("now" + p, p !== undefined && p === m.pattern && "is played now"); put("click", p !== undefined && "click to play", true); return all; }
    const open = panel() >= 0, tools = ui.tools >= 0 && !holding();
    if (open || tools) {
        const none = seen.info.none; put("screen", open ? sayOf(PANELS[ui.panel][0]) : ui.tools ? "Options" : "Generator"); if (none) put("none", none === true ? "no clip" : sayOf(none));
        if (ui.panel === S_SHAPE && aim() >= 0) put("aim", "for " + nameOf(m.params[aim()].name)); put("cells", knobNames(seen.cells.map((F) => F?.name)));
        put("click", open ? { [S_QUANT]: "click to quantize", [S_TEMPO]: "click to tap the tempo", [S_ARP]: "click to end the notes", [S_SHAPE]: "click to write" }[ui.panel] : !ui.tools && "click to write", true); touchCell(); return all;
    }
    const h = holding(), scene = sceneEdit(), H = m.held.step === steps[0] ? m.held : { count: 0, notes: [] }, below = ui.panel >= 0 || ui.menu > 0;
    if (h) {
        const x = steps[0], tr = heldNow(1, 7); add("step", steps.length > 1 ? steps.length + " steps" : `Step ${first() + x + 1}`);
        if (steps.length < 2) { add("silent", silent(x) && "muted"); add("note", !H.count ? isOn(x) ? "" : "empty" : m.drum.on ? laneSaid() : H.notes.slice(0, H.count).map((n) => noteOf(noteName(clamp(n + tr, 0, 127)))).join(", ") + (H.count > 4 ? ` and ${H.count - 4} more` : "")); }
    }
    if (ui.faceTo && mode().picture) { const c = mode().picture(env); if (c.line === undefined) { add("chord", chordOf(c.name)); add("shape", sayOf(c.shape.replace(/ {2}/g, ", "))); } else { add("place", sayOf(c.key)); add("chord", chordOf(c.name)); add("notes", c.notes.map((n) => noteOf(noteName(n))).join(", ")); } return above; }
    if (h && ui.trigPage) { add("trig", sayOf(HELD[ui.trigPage][0]) + " page"); add("~cells", knobNames(seen.cells.map((F) => F?.name))); touchCell(); return above; }
    const flat = m.page.groups, group = flat[m.page.index], mine = flat.flatMap((g, i) => g === group ? [i] : []), names = m.params.map((p) => p.exists ? p.name : ""), any = names.some(Boolean), at = mine.indexOf(m.page.index), { dec, values, show, list } = seen;
    if (scene) add("scene", "Scene " + "AB"[side()]);
    if (!h) { who(); put("drum", m.track && m.drum.on && laneSaid(), m.rec && m.playing); }
    if (m.track) {
        const device = nameOf(fullName(m.page.device)), name = nameOf(m.page.name); put("device", device); put("off", m.page.off && "off"); put("page", [name !== device && name, mine.length > 1 && `page ${at + 1} of ${mine.length}`].filter(Boolean).join(", "));
        put("knobs", any ? knobNames(names) : m.tuner ? "play a note" : clickedPage() ? "click a knob in Bitwig" : group === REMOTES || group === GLOBAL ? "add knobs in Bitwig" : "no knobs on this page");
        if (!any && m.tuner && heardAt && !h) {   /* a note that wavers a little is not said over and over */
            const c = Math.round(ear.cents), off = Math.abs(c) <= 3 ? 0 : c; if (ear.note !== tuned.note || !off !== !tuned.off || Math.abs(off - tuned.off) > 4) tuned = { note: ear.note, off };
            add("tune", `${noteOf(tuned.note)}, ${tuned.off ? `${Math.abs(tuned.off)} cents ${tuned.off < 0 ? "flat" : "sharp"}` : "in tune"}`);
        }
    }
    const locked = names.filter((n, i) => n && dec?.[i]); add("+locked" + m.page.index, locked.length && (h ? "locked: " : "holds ") + locked.map(nameOf).filter(Boolean).join(", "), true);
    if (k >= 0) {
        const p = m.params[k], d = dec?.[k], t = p.exists ? show("p" + k, values["p" + k], "header") ?? "" : "", i = list[k] ? list[k].indexOf(t) : -1, on = !h && !scene && !rhythmic() ? m.lockedAt[k].flatMap((v, x) => v ? [first() + x + 1] : []) : [];
        touch(p.exists && (nameOf(p.name) || `knob ${k + 1}`), /^(ON|OFF|\d+ OF \d+)$/.test(t) ? sayOf(t) : nameOf(i >= 0 ? m.options[k][i] : t)); if (d) add("lock" + k, h ? "locked" : "in the scene"); if (on.length) add("locks" + k, `locked on step${on.length > 1 ? "s" : ""} ${runsOf(on)}`, true);
    }
    return h && below ? above : all;
}

/* the shared LED cache outlives a module, while Schwung clears the lights before init */
const repaint = () => { invalidateLedCache(); shown.forEach((x) => x.clear()); redraw = true; };
globalThis.init = () => { voice.forget(); repaint(); ownVolume(1); };
globalThis.onResume = () => { voice.forget(); if (m.fill && btn.has(C.MoveCapture)) link.cmd(T.FILL, [0]); repaint(); btn.clear(); ui.menu = 0; ui.from = -1; ui.clip = null; ui.tools = -1; ui.newTrack = -1; closePanel(); ownVolume(1); ui.touch = -1; dropHold(); redraw = true; };
globalThis.onUnload = () => { flushEdits(); if (btn.has(C.MoveCapture) && m.fill) link.cmd(T.FILL, [0]); releaseAll(); link.close(); ownVolume(0); };
globalThis.tick = () => { now = Date.now(); link.tick(now); if (link.up) timers(); paint(); if (redraw && now - drawnAt >= DRAW_EVERY) { redraw = false; drawnAt = now; draw(); if (speaks()) voice.see(now, ...told()); } voice.tick(now); };
globalThis.onPowerButton = askLeave;   /* movy-host calls it */
globalThis.onMidiMessageExternal = (d) => link.feed(d);
globalThis.onMidiMessageInternal = (msg) => {
    now = Date.now();
    const st = msg[0] & 0xf0, d1 = msg[1], v = msg[2], down = st === 0x90 && ui.leave < 0 && (d1 < KNOBS ? v > 63 : v > 0);   /* a knob let go sends 0-63 */
    if (st === 0x90 || st === 0x80) {
        if (d1 < KNOBS) { if (down) { if (link.up) knobTouch(d1); } else { const e = edits.get(d1); if (e) sendEdit(d1, e); const t = knobs.get(d1); if (t && t.kind === "rec") endTurn(d1, t); if (ui.touch === d1) ui.touch = -1; } }
        else if (d1 >= STEP0 && d1 < STEP0 + 16) { if (!link.up) return; down ? stepDown(ui.spage * 16 + d1 - STEP0) : steps.filter((x) => x % 16 === d1 - STEP0).forEach(stepUp); }
        else if (d1 >= PAD0 && d1 < PAD0 + PADS) { const p = d1 - PAD0; if (down) padDown(p, v); else if (pads.has(p)) padUp(p); }
        else return;
        redraw = true;
    } else if (st === 0xa0) {
        const p = d1 - PAD0; if (!pads.get(p)?.length || hand.has(p) || setting(V.NO_PRESSURE) >= .5) return;
        const f = force.get(p); if (f) f.v = v; else force.set(p, { v, sent: -1, at: 0 });
    } else if (st === 0xb0) {
        redraw = true;
        if (ui.leave >= 0) { if (v === 0) btn.delete(d1); else if (d1 === C.MoveShift) btn.add(d1); leaveKey(d1, v); return; }
        if (alone() && d1 === C.MoveBack && v && btn.has(C.MoveShift)) { askLeave(); return; }
        const turn = v < 64 ? v : v - 128;
        if (d1 >= C.MoveKnob1 && d1 <= C.MoveKnob8) { if (link.up && turn) knobTurn(d1 - C.MoveKnob1, turn); }
        else if (d1 === C.MoveMaster) { if (link.up && turn && panel() === S_MIXER && ui.fader === SIDES) fadeSides(turn); else if (link.up && turn) morphTo((morph ? morph.v : m.scenes.morph) + turn * TURN * (btn.has(C.MoveShift) ? .2 : 1)); }
        else if (d1 === C.MoveMainKnob) { if (link.up && turn) jogTurn(Math.sign(turn)); }
        else if (v === 0) { btn.delete(d1); if (link.up) buttonUp(d1); }
        else { btn.add(d1); if (link.up) button(d1); else if (d1 === C.MoveBack) park(); }
        redraw = true;
    }
};
