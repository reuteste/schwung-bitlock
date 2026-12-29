/* Bitlock control mockup: state and gestures, no browser code.
 * press(name) / release(name) / turn(name, delta) are the only inputs.
 * Screens go through Schwung's own Movy-style knob page renderer. */
import { renderPageMovy, drawFooter, drawHeader } from "../../schwung/src/shared/param_pages/render_page_movy.mjs";
import { buildMetaIndex } from "../../schwung/src/shared/param_pages/param_meta.mjs";
import { fontPrint as tz, fontWidth as tzw } from "../../schwung/src/shared/param_pages/font_tamzen6x12.mjs";

export const COL = { off: "#262626", out: "#101010", grid: "#3c3c3c", white: "#ffffff", lock: "#ffc21a", lockOnly: "#7a5600", red: "#ff3f32", green: "#44e04a", dim: "#777777" };
const TCOL = ["#ff4d3d", "#23b8ff", "#3fd45a", "#c65cff", "#6a6dff", "#ff52b0", "#25d8c0", "#a9c4ff"];
const NN = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
export const noteName = (n) => NN[n % 12] + (Math.floor(n / 12) - 2);
const DRUMS = ["KICK", "SNARE", "CLAP", "RIM", "CH", "OH", "TOM L", "TOM H", "PERC 1", "PERC 2", "SHAKE", "CRASH", "RIDE", "COW", "FX 1", "FX 2"];
export const CONDS = ["ALWAYS", "1ST", "!1ST", "PRE", "!PRE", "KEY", "!KEY", "FILL", "!FILL", "1:2", "2:2", "1:3", "1:4", "2:4", "3:4", "4:4", "1:8"];

const pct = (v) => Math.round(v * 100) + "%";
const hz = (v) => { const f = 20 * Math.pow(1000, v); return f >= 1000 ? (f / 1000).toFixed(1) + "K" : Math.round(f) + "HZ"; };
const ms = (v) => { const t = Math.pow(v, 3) * 8000; return t >= 1000 ? (t / 1000).toFixed(1) + "S" : Math.round(t) + "MS"; };
const bi = (v) => { const n = Math.round(v * 200 - 100); return (n > 0 ? "+" : "") + n; };
const db = (v) => v <= 0 ? "-INF" : (20 * Math.log10(v * 2)).toFixed(1);
const P = (label, name, def, fmt = pct) => ({ label, name, def, fmt });
const E = (label, name, def, options) => ({ label, name, def: def / (options.length - 1), options });
const FX = () => ({ name: "DELAY+", pages: [{ name: "DELAY", params: [P("TIME", "Delay Time", .4, ms), P("FDBK", "Feedback", .35), P("LOCUT", "Low Cut", .1, hz), P("HICUT", "High Cut", .8, hz), P("BLUR", "Blur", .2), P("DUCK", "Ducking", 0), P("WIDTH", "Width", .7), P("MIX", "Mix", .25)] }] });
const MIX = () => ({ name: "TRACK", pages: [{ name: "MIX", params: [P("VOL", "Volume", .5, db), P("PAN", "Pan", .5, bi), P("SND A", "Send A", .2), P("SND B", "Send B", 0)] }] });
const SYNTH = () => ({ name: "POLYMER", pages: [
    { name: "FILTER", params: [P("CUTOF", "Cutoff", .5, hz), P("RESO", "Resonance", .3), E("TYPE", "Filter Type", 0, ["LP", "HP", "BP", "NT"]), P("DRIVE", "Drive", .1), P("ENV", "Env Amount", .7, bi), P("KEYTR", "Key Track", .5), P("LFO", "LFO Amount", .5, bi), P("RATE", "LFO Rate", .3)] },
    { name: "AMP", params: [P("ATTCK", "Attack", .05, ms), P("DECAY", "Decay", .35, ms), P("SUSTN", "Sustain", .6), P("RELSE", "Release", .3, ms), P("VEL", "Velocity Amt", .5), P("GLIDE", "Glide", 0, ms), P("DETUN", "Detune", .15), P("SPRED", "Spread", .4)] }] });
const DRUM = () => ({ name: "SAMPLER", pages: [
    { name: "SOUND", params: [P("PITCH", "Pitch", .5, bi), P("START", "Sample Start", 0), P("LEN", "Length", 1), E("PLAY", "Play Mode", 0, ["FWD", "REV", "LOOP"]), P("CUTOF", "Cutoff", .85, hz), P("RESO", "Resonance", .1), P("ATTCK", "Attack", 0, ms), P("DECAY", "Decay", .4, ms)] }] });

const TRACKS = ["DRUMS", "BASS", "LEAD", "PAD", "PERC", "ACID", "ARP", "KEYS", "VOX", "STAB", "TEXTR", "SUB", "FX 1", "FX 2", "RISER", "NOISE"];
const isDrumName = (n) => n === "DRUMS" || n === "PERC";
const newStep = (notes, o = {}) => ({ notes: [...notes], vel: 100, len: 1, chance: 100, cond: 0, micro: 0, retrig: 1, curve: 0, trans: 0, only: false, locks: {}, ...o });

function initial() {
    const tracks = TRACKS.map((name, i) => {
        const drum = isDrumName(name);
        const devs = [drum ? DRUM() : SYNTH(), FX(), MIX()];
        devs.forEach((d, di) => d.pages.forEach((p, pi) => p.params.forEach((q, qi) => { q.key = `d${di}p${pi}k${qi}`; })));
        return { name, drum, col: TCOL[i % 8], devs, page: 0, lane: 0, last: drum ? 36 : 36 + (i % 3) * 7, oct: 0, mute: false, base: {}, clips: {} };
    });
    const put = (t, pat, lane, len, list) => {
        const c = tracks[t].clips[pat] ??= { len, lanes: {} };
        c.lanes[lane] = {};
        for (const [i, note, o] of list) c.lanes[lane][i] = newStep([note], o);
    };
    put(0, 0, 0, 16, [[0, 36], [4, 36], [8, 36], [12, 36]]);
    put(0, 0, 1, 16, [[4, 37], [12, 37], [15, 37, { chance: 50 }]]);
    put(0, 0, 4, 16, [0, 2, 4, 6, 8, 10, 12, 14].map((i) => [i, 40, i === 6 ? { locks: { d0p0k7: .3 } } : {}]));
    put(0, 1, 0, 16, [[0, 36], [6, 36], [10, 36]]);
    put(1, 0, 0, 16, [[0, 36], [3, 36, { locks: { d0p0k0: .25 } }], [6, 39], [8, 36], [11, 43, { locks: { d0p0k0: -.2, d0p0k1: .4 } }], [14, 34]]);
    put(2, 0, 0, 32, [[0, 60], [7, 63], [16, 67], [22, 65]]);
    put(5, 0, 0, 12, [[0, 48], [2, 48], [5, 60], [9, 51]]);
    return { tracks, sel: 1, group: 0, pat: 0, queued: -1, spage: 0, view: "play" };
}

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/* Trig settings on the Step page: field, range, whole numbers?, text */
const SP = [
    { label: "VEL", name: "Velocity", f: "vel", min: 1, max: 127, int: 1, fmt: (v) => "" + v },
    { label: "LEN", name: "Length", f: "len", min: .25, max: 16, q: .25, fmt: (v) => v.toFixed(2).replace(/\.?0+$/, "") },
    { label: "PROB", name: "Chance", f: "chance", min: 0, max: 100, int: 1, fmt: (v) => v + "%" },
    { label: "COND", name: "Condition", f: "cond", min: 0, max: CONDS.length - 1, int: 1, options: CONDS },
    { label: "MICRO", name: "Microtiming", f: "micro", min: -50, max: 50, int: 1, fmt: (v) => (v > 0 ? "+" : "") + v },
    { label: "RETRG", name: "Retrig", f: "retrig", min: 1, max: 8, int: 1, fmt: (v) => v === 1 ? "OFF" : "x" + v },
    { label: "CURVE", name: "Retrig Curve", f: "curve", min: -100, max: 100, int: 1, fmt: (v) => (v > 0 ? "+" : "") + v },
    { label: "TRANS", name: "Transpose", f: "trans", min: -24, max: 24, int: 1, fmt: (v) => (v > 0 ? "+" : "") + v },
];

export class Bitlock {
    constructor() { this.opt = { hold: "sound", empty: "trig", pads: "full" }; this.reset(); }
    reset() {
        this.s = initial(); this.held = new Set(); this.steps = []; this.used = false; this.touch = -1; this.touchTurned = false;
        this.playing = false; this.rec = false; this.pos = 0; this.undo = []; this.redo = []; this.toastText = ""; this.toastLeft = 0;
        this.holdPage = 0; this.holdSound = 0; this.picker = -1; this.copySrc = null; this.acc = null; this.padHeld = null;
    }
    /* ---------- lookups */
    get tr() { return this.s.tracks[this.s.sel]; }
    clip(t = this.tr, pat = this.s.pat) { return t.clips[pat] ??= { len: 16, lanes: {} }; }
    lane(t = this.tr) { return this.clip(t).lanes[t.drum ? t.lane : 0] ??= {}; }
    pages(t = this.tr) { return t.devs.flatMap((d, di) => d.pages.map((p) => ({ ...p, dev: di, devName: d.name }))); }
    bkey(q) { const t = this.tr; return `${t.drum && !q.key.startsWith("d2") ? t.lane : 0}|${q.key}`; }
    base(q) { return this.tr.base[this.bkey(q)] ?? q.def; }
    get holding() { return this.steps.length > 0; }
    get onStepPage() { return this.holding && this.holdPage === 0; }
    curPage() { return this.pages()[this.holding ? Math.max(0, this.holdPage - 1) : this.tr.page]; }
    heldStep() { return this.lane()[this.steps[0]] || null; }
    lockOf(q, i) { const st = this.lane()[i]; return st && st.locks[q.key] !== undefined ? st.locks[q.key] : null; }
    toast(t) { this.toastText = t; this.toastLeft = 1400; }
    snap() {
        this.undo.push(JSON.stringify({ c: this.s.tracks.map((t) => [t.clips, t.base, t.mute]) }));
        if (this.undo.length > 50) this.undo.shift(); this.redo.length = 0;
    }
    restore(from, to, word) {
        if (!from.length) { this.toast("NOTHING TO " + word); return; }
        to.push(JSON.stringify({ c: this.s.tracks.map((t) => [t.clips, t.base, t.mute]) }));
        JSON.parse(from.pop()).c.forEach(([c, b, m], i) => Object.assign(this.s.tracks[i], { clips: c, base: b, mute: m }));
        this.toast(word);
    }
    ensure(i, viaKnob) {
        const L = this.lane();
        return L[i] ??= newStep([this.tr.drum ? 36 + this.tr.lane : this.tr.last], viaKnob && this.opt.empty === "lock" ? { only: true, vel: 0 } : {});
    }
    /* ---------- input */
    press(n) {
        this.held.add(n);
        let m;
        if ((m = /^step(\d+)$/.exec(n))) return this.stepDown(this.s.spage * 16 + +m[1] - 1);
        if ((m = /^knob(\d)$/.exec(n))) return this.knobDown(+m[1] - 1);
        if ((m = /^pad(\d)_(\d)$/.exec(n))) return this.padDown(+m[1], +m[2]);
        if ((m = /^track(\d)$/.exec(n))) return this.trackDown(+m[1] - 1);
        const sh = this.held.has("shift");
        switch (n) {
            case "menu": this.s.view = this.s.view === "grid" ? "play" : "grid"; break;
            case "back": if (this.picker >= 0) this.picker = -1; else if (this.s.view === "grid") this.s.view = "play"; break;
            case "play": this.playing = !this.playing; if (this.playing) this.pos = 0; break;
            case "rec": this.rec = !this.rec; this.toast(this.rec ? "REC ON" : "REC OFF"); break;
            case "undo": sh ? this.restore(this.redo, this.undo, "REDO") : this.restore(this.undo, this.redo, "UNDO"); break;
            case "left": this.s.spage = Math.max(0, this.s.spage - 1); break;
            case "right": this.s.spage = Math.min(3, this.s.spage + 1); break;
            case "up": case "down": if (!this.tr.drum) { this.tr.oct = clamp(this.tr.oct + (n === "up" ? 1 : -1), -2, 4); this.toast("OCTAVE " + this.tr.oct); } break;
            case "jog": this.jogClick(); break;
            case "copy": this.copySrc = null; break;
        }
    }
    release(n) {
        this.held.delete(n);
        let m;
        if ((m = /^step(\d+)$/.exec(n))) this.stepUp(this.s.spage * 16 + +m[1] - 1);
        else if (/^knob/.test(n)) { this.touch = -1; this.acc = null; }
        else if (n === "copy") this.copySrc = null;
        else if (/^pad/.test(n)) this.padHeld = null;
    }
    stepDown(i) {
        const L = this.lane(), H = this.held;
        if (H.has("loop")) { this.snap(); this.clip().len = i + 1; this.toast("LENGTH " + (i + 1)); return; }
        if (H.has("delete")) { if (L[i]) { this.snap(); delete L[i]; this.toast("STEP " + (i + 1) + " CLEARED"); } return; }
        if (H.has("copy")) {
            if (this.copySrc === null) { if (L[i]) { this.copySrc = JSON.stringify(L[i]); this.toast("STEP " + (i + 1) + " COPIED"); } else this.toast("EMPTY STEP"); }
            else { this.snap(); L[i] = JSON.parse(this.copySrc); this.toast("PASTED TO " + (i + 1)); }
            return;
        }
        if (!this.steps.length) {
            this.used = false; this.snapped = false; this.holdSound = this.tr.page + 1;
            this.holdPage = this.opt.hold === "step" ? 0 : this.holdSound;
        } else this.used = true;
        this.steps.push(i);
    }
    stepUp(i) {
        const at = this.steps.indexOf(i);
        if (at < 0) return;
        const L = this.lane();
        if (!this.used && !this.long) {
            this.snap();
            if (L[i]) delete L[i]; else this.ensure(i, false);
        }
        this.steps.splice(at, 1);
        if (!this.steps.length && this.holdPage > 0) this.tr.page = this.holdPage - 1;
    }
    /* once per hold: everything done while holding steps is one undo */
    edit() { this.used = true; if (!this.snapped) { this.snap(); this.snapped = true; } }
    knobDown(k) {
        this.touch = k; this.touchTurned = false; this.acc = null;
        if (!this.held.has("delete") || this.onStepPage) return;
        const q = this.curPage().params[k]; if (!q) return;
        const L = this.lane();
        const at = (this.holding ? this.steps : Object.keys(L)).filter((i) => L[i] && L[i].locks[q.key] !== undefined);
        this.used = true;
        if (!at.length) { this.toast("NO LOCK HERE"); return; }
        this.holding ? this.edit() : this.snap();
        for (const i of at) { delete L[i].locks[q.key]; if (L[i].only && !Object.keys(L[i].locks).length) delete L[i]; }
        this.toast(this.holding ? q.label + " LOCK REMOVED" : `${at.length} ${q.label} LOCKS CLEARED`);
    }
    turn(n, d) {
        if (n === "jog") return this.jogTurn(Math.sign(d));
        const k = +n.slice(4) - 1;
        if (this.held.has("delete") || this.s.view === "grid") return;
        if (this.onStepPage) {
            const f = SP[k], cur = this.heldStep()?.[f.f] ?? newStep([0])[f.f];
            this.edit(); this.acc ??= cur;
            this.acc = clamp(this.acc + d * (f.max - f.min), f.min, f.max);
            const v = f.int ? Math.round(this.acc) : Math.round(this.acc / f.q) * f.q;
            for (const i of this.steps) this.ensure(i, false)[f.f] = v;
            return;
        }
        const q = this.curPage().params[k]; if (!q) return;
        if (this.holding) {
            this.edit();
            const b = this.base(q); this.acc ??= clamp(b + (this.lockOf(q, this.steps[0]) ?? 0));
            this.acc = clamp(this.acc + d);
            for (const i of this.steps) {
                const st = this.ensure(i, true), amt = this.acc - b;
                if (Math.abs(amt) < .004) delete st.locks[q.key]; else st.locks[q.key] = amt;
            }
            return;
        }
        if (!this.touchTurned) { this.snap(); this.touchTurned = true; }
        this.tr.base[this.bkey(q)] = clamp(this.base(q) + d);
    }
    jogTurn(d) {
        if (this.picker >= 0) { this.picker = clamp(this.picker + d, 0, this.tr.devs.length - 1); return; }
        if (this.held.has("loop")) { this.snap(); const c = this.clip(); c.len = clamp(c.len + d * 16, 1, 64); this.toast("LENGTH " + c.len); return; }
        const n = this.pages().length;
        if (this.holding) { this.used = true; this.holdPage = clamp(this.holdPage + d, 0, n); if (this.holdPage) this.holdSound = this.holdPage; }
        else this.tr.page = clamp(this.tr.page + d, 0, n - 1);
    }
    jogClick() {
        if (this.holding) { this.used = true; this.holdPage = this.holdPage ? 0 : this.holdSound; return; }
        if (this.picker >= 0) { this.tr.page = this.pages().findIndex((p) => p.dev === this.picker); this.picker = -1; }
        else this.picker = this.pages()[this.tr.page].dev;
    }
    select(i) { this.s.sel = i; this.s.group = i >> 2; this.picker = -1; this.s.spage = Math.min(this.s.spage, (this.clip().len - 1) >> 4); }
    muteToggle(i) { this.snap(); const t = this.s.tracks[i]; t.mute = !t.mute; this.toast(t.name + (t.mute ? " MUTED" : " ON")); }
    trackDown(r) {
        if (this.holding) return;
        if (this.held.has("shift")) { this.s.group = r; this.toast(`TRACKS ${r * 4 + 1}-${r * 4 + 4}`); return; }
        const i = this.s.group * 4 + r;
        this.held.has("mute") ? this.muteToggle(i) : this.select(i);
    }
    launch(p) { if (this.playing) this.s.queued = p; else this.s.pat = p; }
    /* what a pad is right now */
    padRole(r, c) {
        if (this.s.view === "grid") return r < 2 ? { pat: r * 8 + c } : { track: (r - 2) * 8 + c };
        const split = this.opt.pads === "split", up = 3 - r;
        if (split && c > 3) return { track: r * 4 + c - 4 };
        if (this.tr.drum) return c < 4 ? { drum: up * 4 + c } : {};
        const b = 36 + this.tr.oct * 12;
        return { note: split ? b + up * 4 + c : b + up * 5 + c };
    }
    padDown(r, c) {
        const role = this.padRole(r, c), t = this.tr, L = this.lane();
        if (role.pat !== undefined) {
            const p = role.pat;
            if (this.held.has("copy")) {
                if (this.copySrc === null) { this.copySrc = p; this.toast("PATTERN " + (p + 1) + " COPIED"); }
                else { this.snap(); for (const x of this.s.tracks) if (x.clips[this.copySrc]) x.clips[p] = JSON.parse(JSON.stringify(x.clips[this.copySrc])); this.toast("PASTED TO " + (p + 1)); }
            } else if (this.held.has("delete")) { this.snap(); for (const x of this.s.tracks) delete x.clips[p]; this.toast("PATTERN " + (p + 1) + " CLEARED"); }
            else this.launch(p);
        } else if (role.track !== undefined) { if (!this.holding) this.held.has("mute") ? this.muteToggle(role.track) : this.select(role.track); }
        else if (role.drum !== undefined) {
            if (this.holding) { this.edit(); for (const i of this.steps) { const X = this.clip().lanes[role.drum] ??= {}; if (X[i]) delete X[i]; else X[i] = newStep([36 + role.drum]); } this.toast(DRUMS[role.drum] + " ON STEP"); }
            else { t.lane = role.drum; this.padHeld = role.drum; }
        } else if (role.note !== undefined) {
            if (this.holding) {
                this.edit();
                for (const i of this.steps) {
                    const st = L[i];
                    if (!st) { L[i] = newStep([role.note]); continue; }
                    if (st.only) { st.only = false; st.vel = 100; st.notes = [role.note]; continue; }
                    /* first pad replaces the note, further pads build a chord */
                    if (!this.chord) st.notes = [role.note];
                    else st.notes = st.notes.includes(role.note) && st.notes.length > 1 ? st.notes.filter((x) => x !== role.note) : [...new Set([...st.notes, role.note])];
                }
                this.chord = true;
            }
            t.last = role.note; this.padHeld = role.note; this.toast(noteName(role.note));
        }
    }
    tick(ms) {
        if (!this.holding) this.chord = false;
        if (this.toastLeft > 0) this.toastLeft -= ms;
        if (!this.playing) return;
        const was = Math.floor(this.pos); this.pos += ms / 125;
        if (Math.floor(this.pos / 16) !== Math.floor(was / 16) && this.s.queued >= 0) { this.s.pat = this.s.queued; this.s.queued = -1; this.pos = 0; }
    }
    head(t = this.tr) { return this.playing ? Math.floor(this.pos) % this.clip(t).len : -1; }
    /* ---------- lights */
    leds() {
        const o = {}, L = this.lane(), len = this.clip().len, t = this.tr, H = this.held, head = this.head();
        const q = this.touch >= 0 && !this.onStepPage ? this.curPage().params[this.touch] : null;
        for (let k = 0; k < 16; k++) {
            const i = this.s.spage * 16 + k, st = L[i];
            let c = i < len ? COL.grid : COL.out;
            if (H.has("loop")) c = i === len - 1 ? COL.white : i < len ? t.col : COL.out;
            else {
                if (st && i < len) c = st.only ? COL.lockOnly : Object.keys(st.locks).length ? COL.lock : t.col;
                if (q && !this.holding) c = this.lockOf(q, i) !== null ? COL.lock : st && i < len ? COL.dim : c;
                if (i === head) c = COL.white;
            }
            o["step" + (k + 1)] = c;
        }
        for (let r = 0; r < 4; r++) { const i = this.s.group * 4 + r, x = this.s.tracks[i]; o["track" + (r + 1)] = i === this.s.sel ? COL.white : x.mute ? "#222" : x.col; }
        for (let r = 0; r < 4; r++) for (let c = 0; c < 8; c++) {
            const p = this.padRole(r, c); let v = COL.off;
            if (p.pat !== undefined) v = p.pat === this.s.pat ? COL.white : p.pat === this.s.queued ? COL.green : this.s.tracks.some((x) => x.clips[p.pat] && Object.values(x.clips[p.pat].lanes).some((l) => Object.keys(l).length)) ? "#4b7fd1" : COL.off;
            else if (p.track !== undefined) { const x = this.s.tracks[p.track]; v = p.track === this.s.sel ? COL.white : x.mute ? "#3a2020" : x.col; }
            else if (p.drum !== undefined) {
                const X = this.clip().lanes[p.drum]; v = p.drum === t.lane ? COL.white : X && Object.keys(X).length ? t.col : "#5a5a5a";
                if (this.holding) v = X && X[this.steps[0]] ? COL.lock : v === COL.white ? "#aaa" : v;
                if (this.playing && X && X[head] && head < len) v = COL.green;
            } else if (p.note !== undefined) {
                v = p.note % 12 === 0 ? t.col : [1, 3, 6, 8, 10].includes(p.note % 12) ? COL.off : "#8c8c8c";
                const st = this.holding ? this.heldStep() : L[head];
                if (st && !st.only && st.notes.includes(p.note)) v = this.holding ? COL.white : COL.green;
                if (this.padHeld === p.note) v = COL.white;
            }
            o[`pad${r}_${c}`] = v;
        }
        o.play = this.playing ? COL.green : COL.dim; o.rec = this.rec ? COL.red : COL.dim;
        for (const b of ["loop", "mute", "delete", "copy", "shift", "undo", "back"]) o[b] = H.has(b) ? COL.white : COL.dim;
        o.menu = this.s.view === "grid" ? COL.white : COL.dim; o.capture = o.sample = null;
        o.left = this.s.spage > 0 ? COL.white : COL.dim; o.right = this.s.spage < 3 ? COL.white : COL.dim;
        o.up = o.down = t.drum ? null : COL.dim;
        return o;
    }
    /* ---------- screen */
    draw(ctx) {
        ctx.fillRect(0, 0, 128, 64, 0);
        const t = this.tr, H = this.held, foot = (h) => this.toastLeft > 0 ? this.drawToast(ctx) : drawFooter(ctx, h);
        const who = t.drum ? DRUMS[t.lane] : t.name;
        if (this.picker >= 0) {
            drawHeader(ctx, `${this.s.sel + 1} ${t.name}`, "DEVICES");
            t.devs.forEach((d, i) => { const y = 10 + i * 11; if (i === this.picker) ctx.fillRect(0, y - 1, 128, 10, 1); tz(ctx, 4, y, d.name, i === this.picker ? 0 : 1); });
            return foot([["JOG", "PICK"], ["CLK", "OPEN"], ["BACK", "EXIT"]]);
        }
        if (H.has("loop") && !this.holding) {
            const len = this.clip().len; drawHeader(ctx, `${this.s.sel + 1} ${t.name}`, "CLIP LENGTH");
            const s = `${len} STEPS`; tz(ctx, (128 - tzw(s)) >> 1, 14, s, 1);
            for (let p = 0; p < 4; p++) for (let k = 0; k < 16; k++) { const i = p * 16 + k, x = 1 + k * 8, y = 26 + p * 6; if (i < len) ctx.fillRect(x, y, 6, 4, 1); else ctx.fillRect(x + 2, y + 2, 2, 1, 1); }
            return foot([["STEP", "END"], ["JOG", "BAR"]]);
        }
        if (this.s.view === "grid") {
            drawHeader(ctx, "PATTERNS", `${this.s.sel + 1} ${t.name}`);
            const s = this.s.queued >= 0 ? `P${this.s.pat + 1} > P${this.s.queued + 1}` : `PATTERN ${this.s.pat + 1}`;
            tz(ctx, 4, 13, s, 1);
            for (let i = 0; i < 16; i++) { const x = 4 + (i % 8) * 15, y = 25 + (i >> 3) * 13, tt = this.s.tracks[i], n = "" + (i + 1); if (!tt.mute) ctx.fillRect(x, y, 13, 11, 1); else { ctx.fillRect(x, y, 13, 11, 1); ctx.fillRect(x + 1, y + 1, 11, 9, 0); } tz(ctx, x + ((14 - tzw(n)) >> 1), y + 2, n, tt.mute ? 1 : 0); }
            return foot(H.has("mute") ? [["PAD", "MUTE ON/OFF"]] : [["MUTE", "+PAD"], ["COPY", "+PAD"], ["BACK", "EXIT"]]);
        }
        const flat = this.pages(), holding = this.holding, st = holding ? this.heldStep() : null, step = holding ? this.steps[0] + 1 : 0;
        const ttl = !holding ? `${this.s.sel + 1} ${who}` : this.steps.length > 1 ? `${this.steps.length} STEPS` : `STEP ${step}` + (st && !st.only && !t.drum ? " " + noteName(st.notes[0]) + (st.notes.length > 1 ? "+" + (st.notes.length - 1) : "") : "");
        let page, chain, values = {}, dec = null, mod = {}, show;
        if (this.onStepPage) {
            const v = st || newStep([0]);
            chain = SP.map((f) => ({ key: f.f, name: f.name, short_name: f.label, type: f.options ? "enum" : "float", min: f.min, max: f.max, step: f.q || 1, options: f.options }));
            for (const f of SP) values[f.f] = v[f.f];
            page = { name: "TRIG", keys: SP.map((f) => f.f) };
            show = (key, raw) => { const f = SP.find((x) => x.f === key); return raw == null ? null : f.options ? f.options[Math.round(raw)] : f.fmt(raw); };
        } else {
            const p = this.curPage();
            const real = (q, n) => q.options ? Math.round(n * (q.options.length - 1)) : n;
            chain = p.params.map((q) => ({ key: q.key, name: q.name, short_name: q.label, type: q.options ? "enum" : "float", min: 0, max: q.options ? q.options.length - 1 : 1, step: .01, options: q.options }));
            const L = this.lane(), head = this.head();
            p.params.forEach((q, i) => {
                const b = this.base(q); values[q.key] = real(q, b);
                if (holding) { const a = this.lockOf(q, this.steps[0]); if (a !== null) (dec ??= {})[i] = { value: real(q, clamp(b + a)), locked: true }; }
                else if (head >= 0 && L[head] && L[head].locks[q.key] !== undefined) mod[q.key] = real(q, clamp(b + L[head].locks[q.key]));
            });
            page = { name: p.name, keys: Array.from({ length: 8 }, (_, i) => p.params[i]?.key ?? null) };
            /* Bitwig gives text for the base value only, so a lock reads as a percentage */
            show = (key, raw) => {
                const i = p.params.findIndex((x) => x.key === key), q = p.params[i]; if (!q) return null;
                const d = dec && dec[i]; const v = d ? d.value : raw;
                if (q.options) return q.options[Math.round(v)] ?? null;
                return d ? pct(v) : q.fmt(v);
            };
        }
        const L = this.lane();
        const hints = holding ? (this.onStepPage ? [["KNB", "SET"], ["CLK", "SOUND"]] : H.has("delete") ? [["KNB", "REMOVE LOCK"]] : [["KNB", "LOCK"], ["CLK", "TRIG"], ["PAD", "NOTE"]])
            : H.has("delete") ? [["STEP", "CLEAR"], ["KNB", "LOCKS"]] : H.has("copy") ? [["STEP", this.copySrc === null ? "COPY" : "PASTE"]] : H.has("mute") ? [["TRK", "MUTE ON/OFF"]]
                : [["JOG", "PAGE"], ["CLK", "DEVICE"]];
        renderPageMovy(ctx, {
            page, metaIndex: buildMetaIndex({ chainParams: chain }), values, modValues: mod, decorations: dec,
            title: ttl, pageLabel: this.onStepPage ? "TRIG" : page.name,
            pageIndex: holding ? this.holdPage : t.page, pageCount: flat.length + (holding ? 1 : 0),
            pageGroups: [...(holding ? [-1] : []), ...flat.map((p) => p.dev)],
            touched: this.touch, displayFor: show, modulated: (k) => mod[k] !== undefined,
            automated: (k) => !holding && Object.values(L).some((x) => x.locks[k] !== undefined),
        });
        foot(hints);
    }
    drawToast(ctx) { const s = this.toastText; ctx.fillRect(0, 55, 128, 9, 1); tz(ctx, (128 - tzw(s)) >> 1, 56, s, 0); }
}

/* Demonstrations: [what to say, [actions]]. p press, r release, t turn (name, total) */
export const DEMOS = [
    { id: "trig", title: "Place and remove trigs", how: "Tap a step", run: [["Tap step 5 to place a trig", ["tap step5"]], ["Tap step 10 as well", ["tap step10"]], ["Tap step 5 again to remove it", ["tap step5"]]] },
    { id: "lock", title: "Lock a parameter", how: "Hold a step, turn a knob", run: [["Hold step 1", ["p step1"]], ["Turn knob 1: the pointer stays on the normal value, the mark moves to the lock", ["p knob1", "t knob1 0.35", "r knob1"]], ["Turn knob 2 as well", ["p knob2", "t knob2 0.4", "r knob2"]], ["Let go. The step light turns yellow: it has locks", ["r step1"]]] },
    { id: "find", title: "See where a parameter is locked", how: "Touch a knob", run: [["Touch knob 1: steps that lock Cutoff stay yellow, the others go grey", ["p knob1"]], ["", ["w 1800", "r knob1"]]] },
    { id: "multi", title: "Lock several steps at once", how: "Hold several steps, turn a knob", run: [["Hold steps 1, 7 and 9", ["p step1", "p step7", "p step9"]], ["Turn knob 4: all three get the same Drive lock", ["p knob4", "t knob4 0.5", "r knob4"]], ["Let go", ["r step1", "r step7", "r step9"]]] },
    { id: "unlock", title: "Remove a lock", how: "Hold step + Delete, touch the knob", run: [["Hold step 12. Cutoff and Resonance are locked", ["p step12"]], ["Hold Delete and touch knob 1", ["p delete", "p knob1", "w 900", "r knob1", "r delete"]], ["Let go. Resonance is still locked", ["r step12"]]] },
    { id: "trigpage", title: "Trig settings", how: "Hold a step, click the jog wheel", run: [["Hold step 7", ["p step7"]], ["Click the jog wheel for the trig page", ["tap jog"]], ["Knob 3: chance", ["p knob3", "t knob3 -0.4", "r knob3"]], ["Knob 6: retrig", ["p knob6", "t knob6 0.45", "r knob6"]], ["Let go", ["r step7"]]] },
    { id: "note", title: "Change a step's note or chord", how: "Hold a step, press pads", run: [["Hold step 9", ["p step9"]], ["Press a pad: the note changes", ["tap pad2_3"]], ["Press another: it becomes a chord", ["tap pad1_1"]], ["Let go", ["r step9"]]] },
    { id: "copy", title: "Copy a step with its locks", how: "Hold Copy, tap source, tap targets", run: [["Hold Copy and tap step 12", ["p copy", "tap step12"]], ["Tap steps 13 and 16 to paste", ["tap step13", "w 500", "tap step16"]], ["Let go of Copy", ["r copy"]]] },
    { id: "length", title: "Clip length", how: "Hold Loop, tap the last step", run: [["Hold Loop: lit steps show the length", ["p loop"]], ["Tap step 12: this track now loops 12 steps", ["tap step12"]], ["Let go", ["w 500", "r loop"]]] },
    { id: "pattern", title: "Patterns, tracks and mutes", how: "Press Menu", run: [["Press Play, then Menu. Top pads are patterns, bottom pads are tracks", ["tap play", "tap menu"]], ["Hold Mute and tap track 3", ["p mute", "tap pad2_2", "r mute"]], ["Tap pattern 2: it waits (green) and starts on the next bar", ["tap pad0_1", "w 2200"]], ["Menu again to leave", ["tap menu", "tap play"]]] },
    { id: "drum", title: "Drum track", how: "Pick a pad, its steps appear", run: [["Track button 1: the drum track", ["tap track1"]], ["Tap the closed hat pad: the steps now show the hat", ["tap pad2_0"]], ["Hold step 3 and lock its Decay. Only this drum changes", ["p step3", "p knob8", "t knob8 0.35", "r knob8", "r step3"]]] },
];
