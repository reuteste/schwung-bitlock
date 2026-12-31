// A stand-in for Bitwig, for the animations of the manual (gifs.mjs). The real Move module sends it what it would send to Bitwig, and it answers as the extension does:
// clips with steps and locks, a playhead, pages, clips and patterns, the mixer, the browser and so on. Only as much as the animations need, and no sound.
import { stage, DEVICES, MODULES, PATCHES, ascii, parts } from "../test/stage.mjs"; import { SCALES, bitsOf } from "../test/scales.mjs"; import { V } from "../move/link.mjs";
export { DEVICES, MODULES, PATCHES, V };
export const STEP_MS = 120;   /* a sixteenth at 125 BPM */
const NONE = 127, MIX = 6, CLICKED = 7, SLOTS = 16;
export const device = (n) => DEVICES.find((d) => d.file === n || d.name === n) ?? PATCHES.find((d) => d.file === n);
const RGB = [[127, 20, 10], [127, 60, 0], [127, 110, 0], [0, 80, 127], [90, 0, 127], [0, 127, 90], [127, 0, 70], [40, 127, 0]], NAMES = ["Kick", "Snare", "Hats", "Bass", "Keys", "Pad", "Lead", "Vox", "FX", "Perc"];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), three = (v) => v >= 99.95 ? v.toFixed(0) : v >= 9.995 ? v.toFixed(1) : v.toFixed(2);
/* a knob's value in words, as far as Bitwig's way to say it is known: shares in percent, filters that go ten octaves, and times, which grow with the third power */
function said(q, v) {
    if (q.steps > 1 && q.options) return q.options[Math.round(v * (q.options.length - 1))]; const hz = /^([\d.]+) (k?)Hz$/.exec(q.first);
    if (hz) { const f = hz[1] * (hz[2] ? 1000 : 1) * 2 ** ((v - q.from) * 10); return f >= 1000 ? (f / 1000).toFixed(f >= 1e4 ? 1 : 2) + " kHz" : f.toFixed(f >= 100 ? 0 : 1) + " Hz"; }
    const ms = /^([\d.]+) ms$/.exec(q.first); if (ms && q.from) return three(ms[1] * (v / q.from) ** 3).replace(/^(\d{3})\.\d$/, "$1") + " ms";
    if (/%$/.test(q.first)) return (Math.abs(q.from * 100 - parseFloat(q.first)) < 1.5 ? three(v * 100) : q.origin === .5 ? (v < .5 ? "-" : "") + three(Math.abs(v - .5) * 200) : three(v * parseFloat(q.first) / q.from)) + " %"; return q.first;
}
const loud = (v) => v < .01 ? "-Inf dB" : ((d) => (d > 0 ? "+" : "") + d.toFixed(1) + " dB")(60 * Math.log10(v / .7937));
const FIELD = { 0: "vel", 1: "len", 2: "chance", 3: "cond", 4: "micro", 5: "rep", 6: "curve", 7: "tr", 8: "cycle", 9: "pass", 10: "end", 11: "fall", 16: "spread", 17: "release", 18: "gain", 19: "pan", 20: "timbre", 21: "pressure" }, LESS = { micro: 50, curve: 100, tr: 64, end: 100, fall: 100, pan: 100, timbre: 100 };
const PLAIN = { vel: 100, len: 100, chance: 100, cond: 0, micro: 0, rep: 1, curve: 0, tr: 0, spread: 0, release: 100, gain: 50, pan: 0, timbre: 0, pressure: 0, cycle: 1, pass: 1, end: 0, fall: 0 };
export const step = (notes, locks = {}, f = {}) => ({ notes: [notes].flat(), locks: { ...locks }, ...PLAIN, ...f });
export const clip = (steps = {}, more = {}) => ({ len: 16, start: 0, play: 0, loop: 1, grid: 2, since: 0, steps: Object.fromEntries(Object.entries(steps).map(([n, q]) => [n - 1, q.notes ? q : step(q)])), ...more });   /* steps are counted from 1 here */

export async function studio() {
    const s = await stage(), { dev, state, T, w, bytes, to14, amount } = s, B = {
        tracks: NAMES.map((name, i) => ({ name, rgb: RGB[i % 8], mute: false, solo: false, arm: i === 3, level: 0, faders: [[.79, .7, .52, .74, .6, .66, .72, .7, .5, .6][i], [.5, .4, .7, .5, .42, .6, .3, .55, .5, .7][i], [.1, .4, .3, 0, .5, .7, .3, .6, .2, 0][i], [0, .2, .1, 0, .35, .4, .6, .5, 0, .1][i]], side: .5 })), tree: null,
        sel: 3, pattern: 0, queued: NONE, playing: false, rec: false, fill: 0, pos: -1, wait: 0, clips: {}, plays: {}, next: {}, held: -1, page: 0, chain: [], clicked: [], scenes: { a: {}, b: {}, morph: 0 },
        values: { [V.MODE]: [2], [V.ROOT]: [9], [V.TEMPO]: [1250], [V.CLICK]: [0], [V.CLICK_VOLUME]: [11468, "-12.0 dB"], [V.LAUNCH_ALL]: [4], [V.SWING]: [0], [V.SWING_AMOUNT]: [0, "0.00 %"], [V.SWING_RATE]: [16383, "16th"], [V.ACCENT]: [8192, "50.0 %"], [V.ACCENT_RATE]: [8192, "4th"], [V.ARP_RATE]: [4], [V.ARP_GATE]: [50], [V.CLIP_LOOP]: [1], [V.CLIP_GRID]: [2] },
        own: Array.from({ length: 16 }, () => []), rhythm: { len: 16, on: {} }, hand: [], keys: new Map(), drums: null, audio: null, mixer: null, arranger: { rec: 0, clips: 0, left: 0 }, late: [], chord: null, copied: null, turned: {},
    };
    const value = (id) => B.values[id]?.[0] ?? 0, mode = () => value(V.MODE), clipOf = (t = B.sel, p = B.pattern) => B.clips[`${t}/${p}`], cur = () => clipOf(), later = (ms, f) => B.late.push({ ms, f });
    /* ---------- pages: those of the devices, then the track, then the clicked knobs */
    const copyOf = (name) => { const d = typeof name === "string" ? device(name) : name; if (!d) throw new Error("no device " + name); return { name: d.name ?? d.file, off: false, pages: d.pages.map((p) => ({ page: p.page, knobs: p.knobs.map((k) => k && { ...k, first: k.shown, from: k.value }) })) }; };
    const percent = (name, v, shown) => ({ name, value: v, shown, first: shown, from: v, origin: name === "Pan" ? .5 : 0, steps: 0 }), mixPage = () => { const f = B.tracks[B.sel].faders; return { page: "Mix", knobs: [percent("Volume", f[0], loud(f[0])), percent("Pan", f[1], three(Math.abs(f[1] - .5) * 200) + " %"), percent("Reverb", f[2], loud(f[2])), percent("Delay", f[3], loud(f[3]))] }; };
    const pages = () => [...B.chain.flatMap((d, n) => d.pages.map((p) => ({ ...p, n, device: d }))), { ...mixPage(), n: MIX, device: { name: B.tracks[B.sel].name } }, { page: "Clicked", knobs: B.clicked, n: CLICKED, device: { name: "Clicked" } }];
    const pageNow = () => pages()[B.page];
    /* where a knob stands: the fade between the sound scenes moves those that are in both */
    const scened = (page, k, v) => { const { a, b, morph } = B.scenes, id = page + "/" + k, x = a[id], y = b[id]; return x === undefined && y === undefined ? v : (x ?? v) + ((y ?? v) - (x ?? v)) * morph; };
    function tellKnob(k) {
        const p = pageNow(), q = p.knobs[k]; if (!q) { state(T.PARAM, k, 0); return state(T.OPTIONS, k); } const v = scened(B.page, k, q.value);
        s.param(k, { ...q, value: v, shown: said(q, v) }); if (q.loose) { const t = said(q, v); state(T.PARAM, k, 3, 0, ...w(to14(v)), t.length, ...bytes(t), ...bytes(q.name)); }
    }
    function tellPage() {
        const all = pages(), p = all[B.page], groups = [...new Set(all.map((x) => x.n))].flatMap((n) => [n, all.filter((x) => x.n === n).length]), title = bytes(ascii(p.device.name, 24));
        state(T.PAGE, 0, B.page, groups.length / 2, ...groups, title.length | (p.device.off ? 64 : 0), ...title, ...bytes(ascii(p.page, 24))); for (let k = 0; k < 8; k++) tellKnob(k);
        state(T.INSIDE, 0, 0, ...bytes(parts(p.device.pages ?? []).join("\n"))); tellLocked(); tellScenes(); if (p.slices) tellSlices(); else for (let q = 0; q < 4; q++) state(T.SLICES, q); state(T.SYNCED, 0);
    }
    const tellRack = () => { const l = [...B.chain.map((d, i) => [i, 8 | (d.kind ?? 0) | (d.off ? 2 : 0), d.name]), [MIX, 8, "Track"], [CLICKED, 8, "Clicked"]]; state(T.RACK, 0, 0, 0, l.length, 0); for (let i = 0; i < 9; i++) l[i] ? state(T.RACK, i + 1, l[i][0], l[i][1], ...bytes(l[i][2])) : state(T.RACK, i + 1); };
    /* ---------- the clip */
    const mine = (q) => !!q && (B.drums ? q.notes.includes(B.drums.lane) : q.notes.length > 0), lockId = (k, page = B.page) => page + "/" + k, locksOf = (q) => mine(q) ? q.locks : {};
    function tellSteps() {
        const c = cur(), from = (c?.window ?? 0) * 64; let last = 0;
        for (let q = 0; q < 4; q++) {
            const l = Array.from({ length: 16 }, (_, i) => c?.steps[from + q * 16 + i]), f = l.map((x) => x ? (mine(x) ? 1 | (Object.keys(x.locks).length ? 2 : 0) | (x.mute ? 4 : 0) : 0) | (mode() === 7 ? (mine(x) && x.vel > 119 ? 8 : 0) | (x.tie ? 16 : 0) | (x.short ? 32 : 0) : 0) : 0);
            state(T.STEPS, q, ...f, ...mode() === 7 ? [...l.map((x) => mine(x) ? last = x.notes[0] : x?.tie ? last : 0), ...l.map((x) => x?.rep ?? 1)] : []);
        }
    }
    function tellLocked() { const c = cur(), b = Array(80).fill(0), from = (c?.window ?? 0) * 64; for (const x in c?.steps ?? {}) for (let k = 0; k < 8; k++) if (x >= from && x < from + 64 && lockId(k) in locksOf(c.steps[x])) { const at = x - from; b[k * 10 + Math.floor(at / 7)] |= 1 << at % 7; } state(T.LOCKED_AT, 0, ...b); }
    function tellSlices() { const c = cur(); for (let q = 0; q < 4; q++) state(T.SLICES, q, ...Array.from({ length: 16 }, (_, i) => w(amount(locksOf(c?.steps[q * 16 + i])[lockId(0)] ?? 0))).flat()); }
    function tellClip() {
        const c = cur(); state(T.CLIP, 0, c ? 1 : 0, (c ? c.start + c.len : 16) & 127, B.audio ? 2 : 1, (c ? c.start + c.len : 16) >> 7, ...w(c?.start ?? 0), c?.window ?? 0, c?.grid ?? 2, c?.loop ?? 1, ...w(c?.play ?? 0));
        for (const [id, v] of [[V.CLIP_START, c?.start ?? 0], [V.CLIP_LENGTH, c?.len ?? 16], [V.CLIP_PLAY, c?.play ?? 0], [V.CLIP_LOOP, c?.loop ?? 1]]) set(id, v); tellSteps(); tellLocked(); if (pageNow()?.slices) tellSlices(); tellHeld();
    }
    function tellHeld() {
        if (B.held < 0) return state(T.HELD, 0, NONE, 0); const x = B.held, q = cur()?.steps[x], n = mine(q) ? q.notes : [], f = n.length ? q : PLAIN, l = locksOf(q), mask = [0, 0]; for (let k = 0; k < 8; k++) if (lockId(k) in l) mask[Math.floor(k / 7)] |= 1 << k % 7;
        state(T.HELD, 0, x, n.length, ...[0, 1, 2, 3].map((i) => n[i] ?? 0), Math.round(f.vel), ...w(f.len), f.chance, f.cond, f.micro + 50, f.rep, ...w(f.curve + 100), f.tr + 64, f.spread, f.release, f.gain, ...w(f.pan + 100), ...w(f.timbre + 100), f.pressure, f.cycle, ...w(f.pass), ...w(f.end + 100), ...w(f.fall + 100));
        state(T.HELD_LOCKS, 0, x, B.page, ...mask, ...Array.from({ length: 8 }, (_, k) => w(amount(l[lockId(k)] ?? 0))).flat()); if (B.drums) { const b = [0, 0, 0]; for (const m of q?.notes ?? []) { const d = m - 36; b[Math.floor(d / 7)] |= 1 << d % 7; } state(T.HELD_DRUMS, 0, x, ...b); }
    }
    const make = () => B.clips[`${B.sel}/${B.pattern}`] ??= (B.plays[B.sel] = B.pattern, clip()), at = (x, note) => { const c = make(), q = c.steps[x]; if (mine(q)) return q; const n = B.chord ?? [note]; B.chord = null; return c.steps[x] = q?.notes.length ? { ...q, notes: [...q.notes, ...n] } : step(n); };
    /* ---------- everything else */
    const tellTracks = () => { B.tracks.forEach((t, i) => state(T.TRACK, i, 1 | (t.mute ? 2 : 0) | (i === B.sel ? 4 : 0), ...t.rgb, ...bytes(t.name))); if (B.tree) state(T.TRACK, 72, ...Array.from({ length: 64 }, (_, i) => B.tree[i] ?? 0)); };
    const tellTransport = () => state(T.TRANSPORT, 0, B.playing ? 1 : 0, ...w(value(V.TEMPO)), B.fill, B.arranger.rec | B.arranger.clips << 1, B.arranger.left), tellMode = () => state(T.MODE, 0, B.rec ? 1 : 0, 0, 0);
    function set(id, v, text = "") {
        B.values[id] = [v, text]; if (id === V.SCALE) { const x = SCALES[v]; state(T.VALUE, id, ...w(v), ...bytes(x[0])); state(T.VALUE, V.SCALE_NOTES, ...w(bitsOf(x[1]))); return state(T.VALUE, V.SCALE_COUNT, ...w(23)); }
        if (id === V.SWING_AMOUNT || id === V.ACCENT) text = three(v / 163.83) + " %"; if (id === V.CLICK_VOLUME) text = B.values[id][1] || "-12.0 dB"; if (id === V.SWING_RATE) text ||= "16th"; if (id === V.ACCENT_RATE) text ||= "4th"; state(T.VALUE, id, ...w(v), ...bytes(text));
    }
    function tellPatterns() {
        const f = Array.from({ length: SLOTS }, (_, p) => B.audio ? B.audio.loops[p] ?? 0 : (B.tracks.some((_, t) => clipOf(t, p)) ? 5 : 0) | (clipOf(B.sel, p) ? 8 : 0) | (B.playing && B.plays[B.sel] === p ? 16 : 0) | (B.playing && Object.values(B.plays).filter((x) => x === p).length > 1 ? 2 : 0)); state(T.PATTERNS, 0, B.pattern, B.queued, ...f);
    }
    function tellRows() { (B.rows ?? []).forEach((t, r) => state(T.CLIPS, r, t, ...Array.from({ length: SLOTS }, (_, p) => t === NONE ? 0 : (clipOf(t, p) ? 1 : 0) | (B.playing && B.plays[t] === p ? 2 : 0) | (B.next[t] === p ? 4 : 0) | (B.playing && B.plays[t] === p && (B.next[t] ?? p) !== p ? 32 : 0)))); }
    const tellDrums = () => { const d = B.drums; if (!d) return state(T.DRUMS, 0, 0, 36, 36, ...Array(16).fill(0)); const c = cur(); state(T.DRUMS, 0, 1, 36, d.lane, ...Array.from({ length: 16 }, (_, i) => (d.kit[i] ? 1 : 0) | (Object.values(c?.steps ?? {}).some((q) => q.notes.includes(36 + i)) ? 2 : 0)), ...bytes(d.kit[d.lane - 36]?.name ?? "")); };
    const mask7 = (l) => { const f = [0, 0]; for (const k of l) f[Math.floor(k / 7)] |= 1 << k % 7; return f; };
    const tellScenes = () => { const { a, b, morph } = B.scenes, here = (x) => [0, 1, 2, 3, 4, 5, 6, 7].filter((k) => lockId(k) in x), all = (x) => Array.from({ length: 8 }, (_, k) => w(to14(x[lockId(k)] ?? 0))).flat(); state(T.SCENES, 0, Object.keys({ ...a, ...b }).length, ...w(to14(morph)), ...mask7(here(a)), ...mask7(here(b)), ...all(a), ...all(b)); };
    const tellOwn = () => { for (let q = 0; q < 4; q++) state(T.CHORDS, q, ...[0, 1, 2, 3].flatMap((i) => [B.own[q * 4 + i].length, ...B.own[q * 4 + i]])); }, tellRhythm = () => { const b = Array(10).fill(0); for (const x in B.rhythm.on) if (B.rhythm.on[x]) b[Math.floor(x / 7)] |= 1 << x % 7; state(T.TRIGGERS, 0, B.rhythm.len, ...b); };
    const FADERS = ["Volume", "Pan", "Reverb", "Delay"];
    function tellMixer() {
        const { kind, bank } = B.mixer; B.tracks.forEach((t, i) => { const v = kind === 8 ? t.side : t.faders[kind] ?? 0; state(T.MIXER, i, kind, 9 | (t.solo ? 2 : 0) | (t.arm ? 4 : 0), ...w(to14(v)), ...bytes(kind === 1 ? (Math.abs(v - .5) < .004 ? "0.00" : (v < .5 ? "-" : "") + three(Math.abs(v - .5) * 200)) + " %" : loud(v))); }); state(T.MIXER, 127, kind, 4, bank, ...bytes(FADERS[kind] ?? "Crossfade"));
    }
    const FOUND = ["Amp", "Arpeggiator", "Bit-8", "Blur", "Chorus+", "Compressor+", "Delay+", "Delay-2", "EQ+", "Filter+", "Flanger+", "Phaser+", "Polymer", "Polysynth", "Replacer", "Resonator Bank", "Reverb", "Ring-Mod", "Rotary", "Sampler", "Tremolo"];
    function tellBrowser() {
        const b = B.browser; if (!b) return state(T.BROWSER, 0, 0, 0, 0, 0, 0, 0, 0, 0); const l = FOUND.filter((n) => n.toLowerCase().startsWith(b.text)), big = (v) => [v >> 14, v >> 7 & 127, v & 127]; b.at = clamp(b.at, 0, l.length); const top = b.at ? Math.min(b.at - 1 & ~3, l.length) : 0; b.found = l[b.at - 1];
        state(T.BROWSER, 0, 1, ...big(l.length), ...big(b.at), ...bytes("Devices")); for (let i = 0; i < 4; i++) { const n = l[top + i]; state(T.BROWSER, 1 + i, n ? 1 | (b.at === top + i + 1 ? 2 : 0) : 0, ...bytes(n ?? "")); } for (let k = 0; k < 7; k++) state(T.BROWSER, 5 + k, 1); state(T.BROWSER, 12, 1, ...bytes(b.text));
    }

    /* ---------- time: every sixteenth a step, clips change on the bar */
    const place = (c, pos) => { const x = c.play + pos - c.since, end = c.start + c.len; return x < end ? x : c.start + (x - c.start) % c.len; };
    let sounding = "", live = "";
    const sound = (l) => { const n = [...new Set(l)].sort((a, b) => a - b).slice(0, 16); if (n.join() !== sounding) { sounding = n.join(); state(T.NOTES, 0, ...n); } };
    function headOf() { const c = cur(); return !B.playing || !c || B.plays[B.sel] !== B.pattern || B.audio ? null : place(c, B.pos); }
    /* where the knobs of the page stand while it plays: with the locks of the step that sounds */
    function tellLive(l) { const p = pageNow(), v = Array.from({ length: 8 }, (_, k) => p.knobs[k] ? clamp(scened(B.page, k, p.knobs[k].value) + (l[lockId(k)] ?? 0), 0, 1) : 0).flatMap((q) => w(to14(q))); if (v.join() !== live) { live = v.join(); state(T.LIVE, 0, ...v); } }
    function playStep() {
        const x = headOf(), c = cur(); if (x === null) { state(T.HEAD, 0, NONE, NONE); if (!B.arping) sound([]); return tellLive({}); } const win = x >> 6; state(T.HEAD, 0, win === (c.window ?? 0) ? x & 63 : NONE, win);
        const on = Object.entries(c.steps).filter(([y, q]) => q.notes.length && !q.mute && (B.fill || q.cond !== 7) && x >= +y && x < +y + Math.max(1, q.len / 100) + (() => { let n = 0; while (c.steps[+y + 1 + n]?.tie && !c.steps[+y + 1 + n].notes.length) n++; return n; })()); if (!B.arping) sound(on.flatMap(([, q]) => q.notes));
        tellLive(locksOf(on.at(-1)?.[1]));
        if (B.rec) for (const [id, v] of Object.entries(B.turned)) if (mine(c.steps[x])) { const [pg, k] = id.split("/"); c.steps[x].locks[id] = v - pages()[pg].knobs[k].value; tellSteps(); tellLocked(); }
    }
    function bar() {
        for (const t in B.next) { const p = B.next[t]; if (p === null) delete B.plays[t]; else { B.plays[t] = p; const c = clipOf(t, p); if (c) c.since = B.pos; } if (+t === B.sel && p !== null && !B.audio) { B.pattern = p; B.queued = NONE; tellClip(); tellDrums(); } } const was = Object.keys(B.next).length; B.next = {}; if (was) { tellPatterns(); tellRows(); }
        if (B.audio) { const l = B.audio.loops; let any = false; for (const i in l) { const f = l[i], q = B.audio.next[i]; if (!q) continue; any = true; if (q === "play") for (const j in l) if (l[j] & 16) l[j] = 8; l[i] = q === "rec" ? 32 : q === "play" ? 24 : 8; } if (any) { B.audio.next = {}; tellPatterns(); } }
    }
    const hits = [[0, 4, 8, 12], [4, 12], [2, 6, 10, 14], [0, 3, 6, 8, 11, 14], [0, 6, 10], [0], [0, 3, 6, 10, 12], [2, 7, 13], [15], [1, 5, 9, 13]];
    function meters() { const x = Math.floor(B.pos) % 16; B.tracks.forEach((t, i) => { if (B.playing && !t.mute && B.wait < 60 && hits[i].includes(x)) t.level = 118 * Math.min(1, t.faders[0] / .79); else t.level *= i === 5 ? .97 : .8; }); state(T.METER, B.mixer?.bank ?? 0, ...B.tracks.slice(0, 8).flatMap((t) => [t.level, t.level * .86]).map(Math.round)); }
    /** Time goes on by 10 ms. */
    function tick(n) {
        s.run(10); for (const m of s.sent()) answer(m); for (const l of [...B.late]) if ((l.ms -= 10) <= 0) { B.late.splice(B.late.indexOf(l), 1); l.f(); }
        if (B.playing) { if (B.wait <= 0) { B.pos++; B.wait = STEP_MS; if (B.pos % 16 === 0) bar(); playStep(); } B.wait -= 10; }
        if (B.mixer && n % 6 === 0) meters();
        if (mode() === 4) { const r = B.rhythm; if (!B.hand.length) { if (r.at !== undefined) { r.at = undefined; state(T.TRIGGERS, 1, NONE); sound([]); } } else { if (r.at === undefined) { r.at = -1; r.wait = 0; } if (r.wait <= 0) { r.at = (r.at + 1) % r.len; r.wait = STEP_MS; state(T.TRIGGERS, 1, r.at); sound(r.on[r.at] ? B.hand : []); } r.wait -= 10; } }
        const arp = value(V.ARP); B.arping = arp > 0 && B.keys.size > 0; if (B.arping) { const l = [...B.keys.keys()].sort((a, b) => a - b), all = Array.from({ length: value(V.ARP_OCT) + 1 }, (_, o) => l.map((k) => k + o * 12)).flat(), up = arp === 3 ? [...all, ...all.slice(1, -1).reverse()] : arp === 5 ? [...all].reverse() : all, one = [480, 320, 240, 160, 120, 80, 60, 40][value(V.ARP_RATE)]; if ((B.arpAt ??= 0) % one === 0) sound([up[B.arpAt / one % up.length]]); else if (B.arpAt % one >= one * value(V.ARP_GATE) / 100) sound([]); B.arpAt += 10; } else if (B.arpAt) { B.arpAt = 0; sound([]); }
    }
    const start = () => { B.playing = true; B.pos = -1; B.wait = 0; for (const c of Object.values(B.clips)) c.since = 0; tellTransport(); tellPatterns(); tellRows(); }, stop = () => { B.playing = false; B.next = {}; B.queued = NONE; if (B.audio) B.audio.next = {}; tellTransport(); state(T.HEAD, 0, NONE, NONE); sound([]); tellPatterns(); tellRows(); };
    const launch = (t, p) => { if (B.playing) { B.next[t] = p; if (t === B.sel && p !== null && p !== B.pattern) B.queued = p; } else { B.plays[t] = p; if (t === B.sel && p !== null) { B.pattern = p; tellClip(); } } };
    const select = (i) => { B.sel = i; B.held = -1; tellTracks(); if (B.perTrack) { B.chain = B.perTrack(i).map(copyOf); B.page = 0; } const p = B.next[i] ?? B.plays[i]; if (p !== undefined && p !== null) B.pattern = p; tellPage(); tellRack(); tellClip(); tellPatterns(); };
    const quantized = () => { const c = cur(); if (!c) return null; const x = headOf(); if (x === null) return null; const late = B.wait < STEP_MS / 2 ? 1 : 0; return place(c, B.pos + late); };

    /* ---------- what Move asks for */
    function answer(m) {
        if (m[0] === 0x90 || m[0] === 0x80) { const on = m[0] === 0x90; if (on) { if (value(V.LATCH) && ![...B.keys.values()].some(Boolean)) B.keys.clear(); B.keys.set(m[1], true); } else if (value(V.LATCH)) { if (B.keys.has(m[1])) B.keys.set(m[1], false); } else B.keys.delete(m[1]); return; }
        if (m[0] !== 0xf0 || m[4] < 0x10) return; const t = m[4], d = m.slice(5, -1), c = cur(), two = (i) => d[i] << 7 | d[i + 1], from = (c?.window ?? 0) * 64;
        const each = (i, f) => { for (const x of d.slice(i)) f(from + x); }, done = () => { tellClip(); tellPatterns(); tellDrums(); };
        switch (t) {
            case T.HOLD: B.held = d[0] === NONE ? -1 : from + d[0]; tellHeld(); break;
            case T.PLAY: d[0] ? start() : stop(); break;
            case T.TRIG: { const x = from + d[0], q = c?.steps[x]; if (d[1]) { B.drums ? at(x, B.drums.lane) : at(x, d[2]); } else if (q) { if (B.drums) { q.notes = q.notes.filter((n) => n !== B.drums.lane); if (!q.notes.length) delete c.steps[x]; } else delete c.steps[x]; } B.chord = null; done(); break; }
            case T.FIELD: { const f = FIELD[d[0]], v = two(1) - (LESS[f] ?? 0); each(4, (x) => { at(x, d[3])[f] = v; }); done(); break; }
            case T.LOCK: { const v = (two(2) - 8192) / 8191, id = lockId(d[1], d[0]); each(5, (x) => { const q = at(x, d[4]); if (two(2) === 8192) delete q.locks[id]; else q.locks[id] = v; }); done(); break; }
            case T.CLEAR_LOCKS: for (const q of Object.values(c.steps)) delete q.locks[lockId(d[1], d[0])]; done(); break;
            case T.KNOB: { const p = pages()[d[0]], q = p.knobs[d[1]]; q.value = two(2) / 16383; if (q.loose) q.loose = false; if (p.n === MIX) B.tracks[B.sel].faders[d[1]] = q.value; if (d[0] === B.page) tellKnob(d[1]); playStepLive(); break; }
            case T.KNOB_REC: B.turned[lockId(d[1], d[0])] = two(2) / 16383; break;
            case T.KNOB_FREE: delete B.turned[lockId(d[1], d[0])]; break;
            case T.PAGE_CMD: B.page = clamp(d[0], 0, pages().length - 1); tellPage(); tellHeld(); break;
            case T.LENGTH: make().len = (d[0] | (d[1] ?? 0) << 7) - make().start; done(); break;
            case T.WINDOW: c.window = d[0]; tellClip(); break;
            case T.CHORD: B.chord = d; break;
            case T.PITCH: each(3, (x) => { const q = at(x, d[1]); if (d[0] === 0) q.notes = [d[1]]; else if (d[0] === 3) { q.notes = B.chord ?? q.notes; } else q.notes = q.notes.includes(d[1]) && q.notes.length > 1 ? q.notes.filter((n) => n !== d[1]) : [...new Set([...q.notes, d[1]])].sort((a, b) => a - b); }); B.chord = null; done(); break;
            case T.COPY: B.copied = structuredClone(c.steps[from + d[0]]); break;
            case T.PASTE: c.steps[from + d[0]] = structuredClone(B.copied); done(); break;
            case T.STEP_MUTE: each(1, (x) => { if (c.steps[x]) c.steps[x].mute = !!d[0]; }); done(); break;
            case T.DOUBLE: for (const x of Object.keys(c.steps)) c.steps[+x + c.len] = structuredClone(c.steps[x]); c.len *= 2; done(); break;
            case T.FILL: B.fill = d[0]; tellTransport(); break;
            case T.MUTE: B.tracks[d[0]].mute = !B.tracks[d[0]].mute; tellTracks(); break;
            case T.SELECT: select(d[0]); break;
            case T.FOLD: { const open = !!(B.tree[d[0]] & 16); B.tree[d[0]] ^= 16; for (let i = d[0] + 1; (B.tree[i] & 7) > (B.tree[d[0]] & 7); i++) B.tree[i] = open ? B.tree[i] | 32 : B.tree[i] & ~32; tellTracks(); break; }
            case T.REC: B.rec = !!d[0]; if (B.rec && value(V.TAKES)) { const p = B.pattern + 1; B.clips[`${B.sel}/${p}`] = { ...structuredClone(c), since: c.since }; B.plays[B.sel] = B.pattern = p; done(); } tellMode(); break;
            case T.PLAYED: if (d[0] & 1 && mode() !== 7) { const x = quantized(); if (x === null) break; const q = c.steps[x]; c.steps[x] = q && B.wroteAt === x ? { ...q, notes: [...new Set([...q.notes, d[1]])].sort((a, b) => a - b) } : B.drums && q ? { ...q, notes: [...new Set([...q.notes, d[1]])] } : step(d[1], {}, { vel: d[2] }); B.wroteAt = x; done(); } break;
            case T.LANE: B.drums.lane = d[0]; B.chain = [copyOf(B.drums.kit[d[0] - 36].device)]; B.page = 0; tellDrums(); tellPage(); tellRack(); tellClip(); break;
            case T.CLIP_ROWS: B.rows = d; tellRows(); break;
            case T.CLIP_CMD: if (d[0] === 0) { if (clipOf(d[1], d[2])) launch(d[1], B.playing && B.plays[d[1]] === d[2] ? null : d[2]); if (d[1] !== B.sel) select(d[1]); } else if (d[0] === 1) delete B.clips[`${d[1]}/${d[2]}`]; else B.clips[`${d[1]}/${d[2]}`] = structuredClone(clipOf(d[3], d[4])); tellRows(); tellPatterns(); break;
            case T.LAUNCH: B.tracks.forEach((_, i) => { if (clipOf(i, d[0])) launch(i, d[0]); else if (B.playing && B.plays[i] !== undefined && i !== B.sel) launch(i, null); }); tellRows(); tellPatterns(); break;
            case T.COPY_PATTERN: B.tracks.forEach((_, i) => { const x = clipOf(i, d[0]); if (x) B.clips[`${i}/${d[1]}`] = structuredClone(x); }); tellRows(); tellPatterns(); break;
            case T.TAKE: if (d[0]) delete B.clips[`${B.sel}/${d[1]}`]; else launch(B.sel, d[1]); tellPatterns(); break;
            case T.LOOP: { const l = B.audio.loops, n = B.audio.next, i = d[1], f = l[i] ?? 0; if (f & 32) { n[i] = "play"; l[i] = 32 | 64; } else if (f & 8) { n[i] = f & 16 ? "stop" : "play"; l[i] = f | 64; } else { n[i] = "rec"; l[i] = 64; for (const j in l) if (l[j] & 16) n[j] = "stop"; } B.pattern = i; if (!B.playing) start(); tellPatterns(); break; }
            case T.SETTING: { const id = d[0], v = two(1); if (id === V.CLIP_START) c.start = v; else if (id === V.CLIP_LENGTH) c.len = v; else if (id === V.CLIP_PLAY) c.play = v; else if (id === V.CLIP_LOOP) c.loop = v; if (id >= V.CLIP_START && id <= V.CLIP_LOOP) { if (id === V.CLIP_START && c.play < v) c.play = v; tellClip(); break; }
                set(id, v); if (id === V.TEMPO) tellTransport(); if (id === V.MODE) { tellSteps(); if (v === 4) tellRhythm(); } if (id === V.LATCH && !v || id === V.ARP && !v) for (const [k, on] of B.keys) if (!on) B.keys.delete(k); break; }
            case T.LET_GO: B.keys.clear(); break;
            case T.TAP: if (B.taps) { set(V.TEMPO, B.taps.shift() ?? value(V.TEMPO)); tellTransport(); } break;
            case T.SCENE_SET: (d[0] ? B.scenes.b : B.scenes.a)[lockId(d[2], d[1])] = two(3) / 16383; B.scenes.morph = d[0]; tellScenes(); tellKnob(d[2]); break;
            case T.MORPH: B.scenes.morph = two(0) / 16383; tellScenes(); for (let k = 0; k < 8; k++) tellKnob(k); playStepLive(); break;
            case T.GENERATE: { const k = make(), old = k.steps, p = pageNow(); k.steps = {}; for (let x = 0; x < k.len; x++) if (d[6 + Math.floor(x / 7)] >> x % 7 & 1) { const r = Math.sin((x + 1) * 78.233) * 43758.5453, u = (r - Math.floor(r)) * 2 - 1; k.steps[x] = old[x] ?? step(d[0], d[2] < 8 ? { [lockId(d[2])]: clamp(u * d[3] / 100, -p.knobs[d[2]].value, 1 - p.knobs[d[2]].value) } : {}, { vel: 100 }); } done(); break; }
            case T.DEVICE: { const [op, n, to] = d; if (op === 0) B.chain[n].off = !B.chain[n].off; else if (op === 1) B.chain.splice(n, 1); else if (op === 2) B.chain.splice(to, 0, ...B.chain.splice(n, 1)); else if (op === 3) B.chain.splice(n + 1, 0, structuredClone(B.chain[n])); else { const x = pageNow().device; x.off = !x.off; } tellRack(); tellPage(); break; }
            case T.BROWSE: B.browser = { at: 1, text: "", into: d }; tellBrowser(); break;
            case T.SEARCH: B.browser.text = String.fromCharCode(...d.slice(1)); B.browser.at = 1; tellBrowser(); break;
            case T.BROWSER_CMD: if (d[0] === 2) { B.browser.at = Math.max(1, B.browser.at + d[1] - 64); tellBrowser(); } else if (d[0] === 1 || !d[0]) { if (d[0]) { B.chain.push(copyOf(B.browser.found)); B.page = B.chain.slice(0, -1).reduce((a, x) => a + x.pages.length, 0); } B.browser = null; tellRack(); tellPage(); tellBrowser(); } break;
            case T.MIX_SHOW: if (d[0] === NONE) { B.mixer = null; state(T.METER, 0); } else { B.mixer = { kind: d[0], bank: d[1] }; tellMixer(); } break;
            case T.MIX_SET: if (d[1] === 8) B.tracks[d[0]].side = two(2) / 16383; else B.tracks[d[0]].faders[d[1]] = two(2) / 16383; tellMixer(); break;
            case T.MIX_SWITCH: { const x = B.tracks[d[1]]; if (d[0]) x.arm = !x.arm; else x.solo = !x.solo; tellMixer(); break; }
            case T.OWN_CHORD: B.own[d[0]] = d.slice(1); tellOwn(); break;
            case T.RHYTHM: if (d[0] === 0) B.rhythm.on[d[1]] = !!d[2]; else if (d[0] === 1) B.rhythm.len = d[1]; tellRhythm(); break;
            case T.HAND: B.hand = d.slice(1).filter((_, i) => i % 2 === 0); break;
            case T.LEARN: if (d[0]) { const n = B.chain[d[1]]; B.learnAt = 0; n.pages.push({ page: "Page " + (n.pages.length + 1), knobs: Array(8).fill(null) }); B.page = n.pages.length - 1; tellPage(); state(T.PAGE, 1, 0); } else { B.learnAt = -1; state(T.PAGE, 1, NONE); } break;
            case T.ARRANGE: if (d[0]) { B.arranger = { rec: 0, clips: 0, left: 0 }; tellTransport(); } else if (B.arranger.rec) { B.arranger.rec = 0; tellTransport(); } else { const count = (n) => { B.arranger = { rec: 1, clips: 1, left: n }; tellTransport(); if (n) later(4 * STEP_MS, () => count(n - 1)); else start(); }; count(4); } break;
            case T.LINE: line(d, from); done(); break;
        }
    }
    const playStepLive = () => { if (B.playing) { const w0 = B.rec; B.rec = false; playStep(); B.rec = w0; } };
    /* the pad mode MONO: what Line.java does, for a line in A minor */
    function line([op, ...d], from) {
        const c = make(), l = c.steps, key = SCALES[value(V.SCALE)][1].map((n) => (n + value(V.ROOT)) % 12), many = (i, f) => { for (const x of d.slice(i)) f(from + x); };
        if (op === 0) many(4, (x) => { const old = l[x]; l[x] = d[2] & 4 && mine(old) ? { ...old, notes: [d[0]] } : { ...step(d[0], {}, { vel: d[1], rep: d[3] }), tie: !!(d[2] & 1), short: !!(d[2] & 2) }; });
        else if (op === 1) many(1, (x) => { l[x].vel = d[0]; }); else if (op === 2) many(1, (x) => { if (d[0] === 2 || d[0] && !l[x]) l[x] = { ...step([]), tie: true }; else if (d[0]) l[x].tie = true; else if (l[x]?.notes.length) l[x].tie = false; else delete l[x]; }); else if (op === 3) many(1, (x) => { l[x].short = !!d[0]; }); else if (op === 4) many(1, (x) => { l[x].rep = d[0]; });
        else if (op === 5) many(1, (x) => { l[x].notes = l[x].notes.map((n) => n + d[0] - 64); });
        else if (op === 6) c.steps = Object.fromEntries(Object.entries(l).map(([x, q]) => [(+x + d[0] - 64 + c.len) % c.len, q]));
        else if (op === 7) { let k = (B.dice = (B.dice ?? 3) + 1) * 7; const scale = Array.from({ length: 25 }, (_, i) => d[0] + i).filter((n) => key.includes(n % 12)); for (const x of Object.keys(l)) if (l[x].notes.length) l[x].notes = [scale[(k = (k * 37 + 11) % 101) % 10]]; }
    }
    /** Everything is told once; call it after the project has been set up. */
    function open() {
        tellTracks(); for (const [id, [v, t]] of Object.entries(B.values)) set(+id, v, t); if (!B.values[V.SCALE]) set(V.SCALE, 1); tellTransport(); tellMode(); tellRhythm(); tellOwn(); tellDrums(); tellPage(); tellRack(); tellClip(); tellPatterns(); state(T.HEAD, 0, NONE, NONE); for (let i = 0; i < 300; i++) tick(i);
    }
    const put = (track, pattern, c) => { B.clips[`${track}/${pattern}`] = c; B.plays[track] ??= pattern; };
    return { s, B, dev, open, tick, put, copyOf, tellPage, tellKnob, tellClip, tellTracks, tellPatterns, tellTransport, state, T, V, set, value, pages, stop, start };
}
