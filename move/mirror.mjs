/* What Bitwig last told us. No gestures, no drawing. */
import { T } from "./link.mjs";
export const NONE = 127, KNOBS = 8, STEPS = 64, LONG = 256, TRACKS = 64;
/* what has a fader: the main tracks, seven effect tracks and the master */
export const STRIPS = 72, MASTER = 71;
const GROUPS = STRIPS, NOTHING = { exists: false, mute: false, led: 0, name: "" };   /* GROUPS: the place of the message that says how the tracks are grouped */
export const wide = (d, i) => d[i] * 128 + d[i + 1];
export const hiLo = (v) => [v >> 7, v & 127];
export const to14 = (x) => Math.round(Math.max(0, Math.min(1, x)) * 16383);
export const amount14 = (a) => 8192 + Math.round(Math.max(-1, Math.min(1, a)) * 8191);
const text = (d) => String.fromCharCode(...d), lines = (d) => d.length ? text(d).split("\n") : [];
const noParam = () => ({ exists: false, count: 0, value: 0, text: "", name: "" });
const noHeld = () => ({ step: NONE, count: 0, notes: [], fields: null }), noLocks = () => ({ step: NONE, page: 0, amounts: Array(KNOBS).fill(null) });

export class Mirror {
    constructor(ledFor) {
        this.ledFor = ledFor; this.group = 0; this.sel = -1; this.playing = false; this.arranger = { rec: false, clips: false, left: 0 };   /* clips: they play instead of it. left: beats of the count-in */
        this.fill = false; this.bpm = 0; this.sounding = []; this.chords = Array.from({ length: 16 }, () => []);   /* the own chords of this track */
        const none = () => ({ exists: false, mute: false, led: 0, name: "" }); this.tracks = Array.from({ length: TRACKS }, none); this.others = Array.from({ length: STRIPS - TRACKS }, none);
        this.tree = Array(TRACKS).fill(0); this.shown = [];   /* shown: the places of the tracks that are in no folded group. What Move counts in rows and pages are these */
        this.clips = Array.from({ length: 4 }, () => ({ track: -1, flags: [] }));   /* of the four tracks on the clip screen */
        this.clip = { exists: false, len: 16, notes: false, audio: false, start: 0, window: 0, grid: 2, loop: true, play: 0 };   /* in steps. window: which 64 of them all that follows is about, head too; headIn: in which 64 the playhead is */
        this.headIn = NONE; this.flags = Array(STEPS).fill(0); this.head = NONE;
        this.line = Array(STEPS).fill(0); this.hits = Array(STEPS).fill(1);   /* only in the mode MONO: the note that sounds on each step, and how often it is struck */
        this.page = { index: 0, count: 1, groups: [0], device: "", name: "" };
        this.params = Array.from({ length: KNOBS }, noParam); this.options = Array.from({ length: KNOBS }, () => []);
        this.lockedAt = Array.from({ length: KNOBS }, () => Array(STEPS).fill(false));
        this.held = noHeld(); this.locks = noLocks(); this.live = Array(KNOBS).fill(0);
        this.rec = false; this.absolute = false; this.free = false; this.scenes = { count: 0, morph: 0, side: [Array(KNOBS).fill(null), Array(KNOBS).fill(null)] };
        this.pattern = NONE; this.queued = NONE; this.patterns = Array(16).fill(0);
        this.rhythm = { len: 16, on: Array(STEPS).fill(false), head: NONE };   /* of Trigger mode */
        this.slices = null;   /* on the slice page: the lock on the first knob of each step, 0 for none */
        this.learning = NONE;   /* the place on a new knob page that waits for a click in Bitwig */
        this.levels = null; this.tuner = null;   /* all faders, left and right each, 0 to 127, up to date for the eight that are shown; the note a Tuner hears */
        this.inside = { count: 0, names: [] };   /* layers of the container shown */
        this.rack = { view: 0, depth: 0, count: 0, failed: 0, title: "", items: [] };   /* view: 0 the track, 1 chains of a container, 2 devices in a chain */
        this.browser = { open: false, type: "", total: 0, at: 0, rows: [], filters: [], search: { can: false, text: "" } };
        this.stems = Array.from({ length: 8 }, () => ({ exists: false, mute: false, name: "" })); this.refused = -1;   /* how often a track without an input could not record; -1 before Bitwig has told */
        this.values = Array.from({ length: 46 }, () => ({ v: 0, text: "" }));   /* settings, by V */
        this.mixer = { kind: 0, kinds: 2, bank: 0, name: "", tracks: Array.from({ length: STRIPS }, () => ({ exists: false })) };
        this.drum = { on: false, base: 36, lane: 36, pads: Array(16).fill(0), name: "" }; this.heldDrums = { step: NONE, on: Array(16).fill(false) };
    }
    get track() { return this.tracks[this.sel]; }
    strip(i) { return i < 0 ? NOTHING : i < TRACKS ? this.tracks[i] : this.others[i - TRACKS]; }
    /* the group a track is, if it is one, and how deep it stands in others */
    isGroup(i) { return !!(this.tree[i] & 8); }
    isOpen(i) { return !!(this.tree[i] & 16); }
    depth(i) { return this.tree[i] & 7; }
    /* where a track stands among those that are shown; one in a folded group counts as that group */
    placeOf(i) { let at = 0; this.shown.forEach((t, k) => { if (t <= i) at = k; }); return at; }
    arrange() {
        const l = this.tracks.flatMap((t, i) => t.exists && !(this.tree[i] & 32) ? [i] : []); if (l.join() === this.shown.join()) return;
        this.shown = l; this.group = this.sel < 0 ? Math.min(this.group, Math.max(0, l.length - 1) >> 2) : this.placeOf(this.sel) >> 2;
    }
    /* true when the selected track changed */
    apply(type, i, d) {
        switch (type) {
            case T.TRACK: {
                if (i === GROUPS) { this.tree = Array.from({ length: TRACKS }, (_, k) => d[k] || 0); this.arrange(); return false; }
                if (i >= STRIPS) return false;
                const t = { exists: !!(d[0] & 1), mute: !!(d[0] & 2), led: this.ledFor(d[1], d[2], d[3]), name: text(d.slice(4)) };
                if (i >= TRACKS) { this.others[i - TRACKS] = t; return false; }
                this.tracks[i] = t; this.arrange();
                if (!(d[0] & 4)) { if (this.sel === i) this.sel = -1; return false; }
                if (this.sel === i) return false;
                this.sel = i; this.group = this.placeOf(i) >> 2; return true;
            }
            case T.TRANSPORT: this.playing = !!d[0]; this.bpm = wide(d, 1) / 10; this.fill = !!d[3]; this.arranger = { rec: !!(d[4] & 1), clips: !!(d[4] & 2), left: d[5] || 0 }; break;
            case T.NOTES: this.sounding = d; break;
            case T.CHORDS: for (let k = 0, at = 0; k < 4 && i < 4; k++) { const n = d[at++] || 0; this.chords[i * 4 + k] = d.slice(at, at += n); } break;
            case T.CLIP: this.clip = { exists: !!d[0], len: d[1] | (d[3] || 0) << 7, notes: !!(d[2] & 1), audio: !!(d[2] & 2), start: d.length > 5 ? d[4] << 7 | d[5] : 0, window: d[6] || 0, grid: d[7] ?? 2, loop: d[8] !== 0, play: d.length > 10 ? d[9] << 7 | d[10] : 0 }; break;
            case T.STEPS: if (i < 4) for (let k = 0; k < 16; k++) { const x = i * 16 + k; this.flags[x] = d[k] || 0; this.line[x] = d[16 + k] || 0; this.hits[x] = d[32 + k] || 1; } break;
            case T.HEAD: this.head = d[0]; this.headIn = d.length > 1 ? d[1] : d[0] === NONE ? NONE : 0; break;
            case T.TRIGGERS: if (i) this.rhythm.head = d[0]; else Object.assign(this.rhythm, { len: d[0], on: Array.from({ length: STEPS }, (_, x) => !!(d[1 + Math.floor(x / 7)] >> x % 7 & 1)) }); break;
            case T.PAGE: {   /* groups: the device of each page */
                if (i) { this.learning = d[0]; break; }
                const at = 3 + d[1] * 2, end = at + (d[at - 1] & 63), groups = []; for (let k = 2; k < at - 1; k += 2) for (let p = 0; p < d[k + 1]; p++) groups.push(d[k]);
                this.page = { index: d[0], count: groups.length, groups, device: text(d.slice(at, end)), name: text(d.slice(end)), off: !!(d[at - 1] & 64) }; break;
            }
            case T.RACK:
                if (i) { this.rack.items[i - 1] = d.length ? { number: d[0], inside: !!(d[1] & 1), off: !!(d[1] & 2), empty: !!(d[1] & 4), knobs: !!(d[1] & 8), kind: d[1] & 64 ? "plugin" : d[1] & 16 ? "instrument" : d[1] & 32 ? "note" : "", name: text(d.slice(2)) } : undefined; break; }
                Object.assign(this.rack, { view: d[0], depth: d[1], count: d[2], failed: d[3], title: text(d.slice(4)) }); break;
            case T.METER: if (d.length !== 16) this.levels = null; else { this.levels ??= Array(STRIPS * 2).fill(0); d.forEach((v, k) => { this.levels[i * 16 + k] = v; }); } break;
            case T.TUNER: this.tuner = d[0] ? { sure: d[1], cents: wide(d, 2) / 10 - 50, hz: (d[4] << 14 | d[5] << 7 | d[6]) / 10, note: text(d.slice(7)) } : null; break;
            case T.INSIDE: this.inside = { count: d[0] || 0, names: lines(d.slice(1)) }; break;
            case T.BROWSER: {
                const b = this.browser, three = (k) => d[k] << 14 | d[k + 1] << 7 | d[k + 2];
                if (i === 12) { b.search = { can: !!d[0], text: text(d.slice(1)) }; break; }
                if (i) { (i < 5 ? b.rows : b.filters)[i < 5 ? i - 1 : i - 5] = { on: !!(d[0] & 1), chosen: !!(d[0] & 2), name: text(d.slice(1)) }; break; }
                if (d[0]) Object.assign(b, { open: true, total: three(1), at: three(4), type: text(d.slice(7)) }); else b.open = false; break;
            }
            case T.PARAM: if (i < KNOBS) this.params[i] = d[0] ? { exists: true, loose: d[0] === 3, count: d[1], value: wide(d, 2) / 16383, text: text(d.slice(5, 5 + d[4])), name: text(d.slice(5 + d[4])) || "Knob " + (i + 1) } : noParam(); break;
            case T.OPTIONS: if (i < KNOBS) this.options[i] = lines(d); break;
            case T.LOCKED_AT: for (let k = 0; k < KNOBS; k++) for (let x = 0; x < STEPS; x++) this.lockedAt[k][x] = !!(d[k * 10 + Math.floor(x / 7)] >> x % 7 & 1); break;
            case T.SLICES: if (i > 3) break; if (!d.length) { this.slices = null; break; } this.slices ??= Array(STEPS).fill(0); for (let k = 0; k < 16; k++) this.slices[i * 16 + k] = (wide(d, k * 2) - 8192) / 8191; break;
            case T.HELD: this.held = { step: d[0], count: d[1], notes: d.slice(2, 2 + Math.min(4, d[1])),
                fields: d[1] ? [d[6], wide(d, 7) / 100, d[9], d[10], d[11] - 50, d[12], wide(d, 13) - 100, d[15] - 64,
                    d[24], wide(d, 25), wide(d, 27) - 100, wide(d, 29) - 100, 0, 0, 0, 0, d[16], d[17], d[18], wide(d, 19) - 100, wide(d, 21) - 100, d[23]] : null };   /* 8 per page: trig, repeat, expression */ break;
            case T.HELD_LOCKS: this.locks = { step: d[0], page: d[1], amounts: Array.from({ length: KNOBS }, (_, k) => d[2 + Math.floor(k / 7)] >> k % 7 & 1 ? (wide(d, 4 + k * 2) - 8192) / 8191 : null) }; break;
            case T.PATTERNS: this.pattern = d[0]; this.queued = d[1]; this.patterns = Array.from({ length: 16 }, (_, k) => d[2 + k] || 0); break;
            case T.DRUMS: this.drum = { on: !!d[0], base: d[1], lane: d[2], pads: Array.from({ length: 16 }, (_, k) => d[3 + k] || 0), name: text(d.slice(19)) }; break;
            case T.HELD_DRUMS: this.heldDrums = { step: d[0], on: Array.from({ length: 16 }, (_, k) => !!(d[1 + Math.floor(k / 7)] >> k % 7 & 1)) }; break;
            case T.MODE: this.rec = !!d[0]; this.absolute = !!d[1]; this.free = !!d[2]; break;
            case T.VALUE: if (i < this.values.length) this.values[i] = { v: wide(d, 0), text: text(d.slice(2)) }; break;
            case T.MIXER:
                if (i >= STRIPS) Object.assign(this.mixer, { kind: d[0], kinds: d[1], bank: d[2], name: text(d.slice(3)) });
                else this.mixer.tracks[i] = { kind: d[0], exists: !!(d[1] & 1), solo: !!(d[1] & 2), arm: !!(d[1] & 4), has: !!(d[1] & 8), v: wide(d, 2) / 16383, text: text(d.slice(4)) }; break;
            case T.STEMS: if (i < 8) this.stems[i] = { exists: !!(d[0] & 1), mute: !!(d[0] & 2), name: text(d.slice(1)) }; break;
            case T.CLIPS: if (i < 4) this.clips[i] = { track: d[0] === NONE ? -1 : d[0], flags: d.slice(1) }; break;   /* of each clip: 1 there, 2 plays, 4 will play, 8 records, 16 will record, 32 will stop */
            case T.LOOPS: this.refused = d[0]; break;
            case T.SCENES: this.scenes = { count: d[0], morph: wide(d, 1) / 16383, side: [0, 1].map((s) => Array.from({ length: KNOBS }, (_, k) => d[3 + s * 2 + Math.floor(k / 7)] >> k % 7 & 1 ? wide(d, 7 + (s * KNOBS + k) * 2) / 16383 : null)) }; break;
            case T.LIVE: this.live = Array.from({ length: KNOBS }, (_, k) => wide(d, k * 2) / 16383); break;
        }
        return false;
    }
}
