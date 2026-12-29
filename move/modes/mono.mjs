/* A line of single notes, as a mono synth plays it. The two lower rows play and write notes. The third row is how a step is played: accent, tied to
   the one before, short, struck several times; and one step back or on. The top row moves the note, turns the whole line and throws new notes.
   Bitwig does the work (Line.java), as equal notes and ties need care there. Here is which step is meant, and what goes on when a pad is held. */
import { V } from "../link.mjs"; import { key } from "./chord.mjs"; import { melodic, scaleOf } from "./melodic.mjs"; import { WHITE, BLACK } from "./own.mjs";
/* as in Line.java: what to do, and what comes with a new note (PITCH: only the note, if the step has one) */
const WRITE = 0, ACCENT = 1, TIE = 2, SHORT = 3, ROLL = 4, MOVE = 5, TURN = 6, DICE = 7, BACK = 8, TIED = 1, CUT = 2, PITCH = 4;
/* pads from the left of the third row, and of the top row */
const HOW = ["ACCENT", "TIE", "SHORT", "ROLL"], BY = [-12, -1, 1, 12], TAP = 600, LOUD = 127, PLAIN = 90, ROLLS = 4;
const AT = { back: 22, on: 23, turn: 30, dice: 31 };
/* what Bitwig says about a step */
export const NOTE = 1, ACC = 8, HELD = 16, CUTS = 32, MORE = 64;
/* a colour of Move's palette, darker */
const dark = (c, C) => c > 0 && c < 27 ? 63 + 2 * c : C.DarkGrey3;

const send = (e, ...d) => e.link.cmd(e.T.LINE, d), line = (e) => e.ui.line;
/* small: the notes of the scale from the key up, and an octave higher above. Otherwise white keys and the black ones above them */
function noteAt(e, p) {
    if (p > 15) return null; const s = scaleOf(e.m), k = key(e), c = p & 7, l = s.notes.length, up = 36 + e.ui.oct * 12;
    const n = s.only && l < 9 ? up + k.root + (p >> 3) * 12 + Math.floor(c / l) * 12 + s.notes[c % l] : up + ((p < 8 ? WHITE : BLACK)[c] ?? NaN); return n >= 0 && n < 128 ? n : null;
}
/* as Line.moved: one note of the key, or half steps */
function moved(e, n, d) { const s = scaleOf(e.m); let to = n + d; if (Math.abs(d) === 1 && s.only) while (to >= 0 && to < 128 && !s.notes.includes((to - s.root + 120) % 12)) to += d; return to < 0 || to > 127 ? n : to; }

/* the part of the clip that is played, in steps of the 64 that Move has */
const from = (e) => e.start() - e.first(), to = (e) => e.end() - e.first(), has = (e, x, bit = NOTE) => !!(e.m.flags[x] & bit);
/* the note that sounds on a step, also a held one */
export const sounds = (e, x) => has(e, x) || has(e, x, HELD) ? e.m.line[x] : null;
/* while Move stands still and Record is on, the pads write one step after another */
const writing = (e) => e.m.rec && !e.m.playing && e.m.clip.notes, live = (e) => e.m.rec && e.m.playing && e.runs();
/* the steps the upper pads are about: the held ones, while recording the one that plays, while writing the one just written, else the one touched last */
function target(e) { const l = line(e); return e.holding() ? e.steps() : live(e) ? e.m.head < 64 ? [e.m.head] : [] : [writing(e) && l.last >= 0 ? l.last : l.cur]; }
const plain = (e) => Math.min(110, e.fixed(PLAIN)), name = (e, l) => l.length > 1 ? l.length + " STEPS" : "STEP " + (e.first() + l[0] + 1);
/* the pads of the third row that are held now, as Bitwig counts them; use: they have done something, so letting go changes nothing */
const lent = (e, i) => e.ui.lent.has(16 + i), flags = (e) => (lent(e, 1) ? TIED : 0) | (lent(e, 2) ? CUT : 0), hits = (e) => lent(e, 3) ? 3 : 1, use = (e) => { for (const l of e.ui.lent.values()) l.used = true; };

function before(e, x) {
    if (x <= from(e)) { e.toast("NOTHING BEFORE STEP 1"); return false; }
    for (let y = x - 1; y >= Math.max(0, from(e)); y--) if (has(e, y)) return true;
    if (from(e) < 0) return true;   /* Bitwig knows the steps before these */
    e.toast("NO NOTE BEFORE"); return false;
}
/* one of the four switches, for all of these steps as for the first */
function change(e, i, l) {
    if (!l.length) return e.toast("NOT ON THIS PAGE");
    const { m } = e, x = l[0], notes = l.filter((q) => has(e, q)); let on;
    if (i === 1) { on = !has(e, x, HELD); if (on && !before(e, x)) return; send(e, TIE, on ? 1 : 0, ...l); }
    else {
        if (!notes.length) return e.toast("EMPTY STEP"); const q = notes[0];
        /* shown at once, so that the next tap goes on from there; Bitwig says the same a moment later */
        const bit = (b) => { for (const y of notes) m.flags[y] = on ? m.flags[y] | b : m.flags[y] & ~b; };
        if (i === 0) { on = !has(e, q, ACC); send(e, ACCENT, on ? LOUD : plain(e), ...notes); bit(ACC); }
        else if (i === 2) { on = !has(e, q, CUTS); send(e, SHORT, on ? 1 : 0, ...notes); bit(CUTS); }
        else { const n = m.hits[q] >= ROLLS ? 1 : m.hits[q] + 1; on = n > 1 && "X" + n; send(e, ROLL, n, ...notes); for (const y of notes) m.hits[y] = n; }
    }
    e.toast(`${name(e, l)} ${HOW[i]} ${on === true ? "ON" : on || "OFF"}`);
}
function shift(e, d, l) {
    const notes = l.filter((x) => has(e, x)); if (!l.length) return e.toast("NOT ON THIS PAGE"); if (!notes.length) return e.toast("EMPTY STEP");
    send(e, MOVE, 64 + d, ...notes); const n = moved(e, e.m.line[notes[0]], d);
    e.toast(`${name(e, notes)} ${d > 0 ? "+" : ""}${d}${has(e, notes[0], MORE) ? "" : "  " + e.noteName(n)}`); if (!has(e, notes[0], MORE)) e.pluck(n);
}
/* to a step of the clip, wherever Move looks */
function goTo(e, at) { if (at >> 4 !== e.pageAt()) e.page(at >> 4); line(e).cur = Math.max(0, Math.min(63, at - e.first())); }
function go(e, d) {
    const a = e.start(), b = e.end(); let at = e.first() + line(e).cur + d; if (at >= b) { at = a; if (writing(e)) e.toast("FROM THE START"); } else if (at < a) at = b - 1;
    goTo(e, at);
}
/* the line has moved under the chosen step, which goes along */
function along(e, x, d) { const a = e.start(), n = e.end() - a, at = e.first() + x; return at < a || at >= a + n ? x : a + ((at - a + d) % n + n) % n - e.first(); }

/* where the little figure is while the line plays: it stands on what sounds, walks along what is held and hops to the next note. p: the playhead with its fraction.
   a, b: the steps of the note it is on and of the next, x: where it is, k: how far the hop has gone, null while it stands */
export function walk(e, p) {
    const s = from(e), end = to(e), n = end - s, whole = s >= 0 && end <= 64, lo = Math.max(0, s), hi = Math.min(64, end), real = (x) => whole ? s + ((x - s) % n + n) % n : x, on = (x) => { const r = real(x); return r >= lo && r < hi && has(e, r); };
    let a = Math.floor(p); const least = whole ? a - n : lo; while (a > least && !on(a)) a--; if (!on(a)) return null;
    let last = a; while (real(last + 1) > s && last + 1 < p + n && real(last + 1) < hi && !on(last + 1) && has(e, real(last + 1), HELD)) last++;
    let b = last + 1; const most = whole ? a + n : hi - 1; while (b < most && !on(b)) b++; const held = last > a && p >= a + 1, stay = { a: real(a), b: null, x: Math.max(a, Math.min(p, last)), k: null, held, low: p - a < .18 };
    if (b > most || !on(b)) return stay;
    const joined = b === last + 1 && real(b) > s && has(e, real(b), HELD), start = joined ? b - .3 : last + .45; if (p < start) return stay;
    const k = (p - start) / (b - start), x0 = Math.min(start, last); return { a: real(a), b: real(b), x: x0 + (b - x0) * k, k, held: last > a, jump: joined ? 0 : Math.min(10, 4 + 2 * (b - last)) + (has(e, real(b), ACC) ? 3 : 0) };
}

export const mono = {
    name: "MONO", rows: ["NOTES", "NOTES", "ACC, TIE", "+ -, TURN"],
    kind: (e, p) => { const n = noteAt(e, p), c = p & 7; return p < 16 ? n === null ? 0 : (n - scaleOf(e.m).root) % 12 ? 1 : 2 : c === 4 || c === 5 ? 0 : p < 20 || p > 29 ? 2 : 1; },
    notes: (e, p) => { const n = noteAt(e, p); return n === null ? [] : [n]; },
    /* what is heard is what is written: a line knows two, and an accent is one of them */
    velocity: (e) => lent(e, 0) ? LOUD : plain(e),
    /* goes with a note that is recorded */
    extras: (e) => [flags(e), hits(e)],
    light(e, p, x) {
        const { C, m } = e, c = p & 7, l = target(e), q = l[0];
        if (p < 16) {
            const [n] = this.notes(e, p); if (n === undefined) return C.Black; const s = scaleOf(m), k = (n - s.root + 12) % 12, at = q === undefined || !e.holding() && (m.playing || writing(e)) ? null : sounds(e, q);
            return x.on || x.held.includes(n) ? C.White : m.sounding.includes(n) ? C.NeonGreen : n === at ? C.OffWhite : k === 0 ? x.col : s.notes.includes(k) ? C.DarkGrey3 : C.DarkGrey;
        }
        if (c === 4 || c === 5) return C.Black; if (x.on && !(p < 20)) return C.White;
        if (p < 20) { const on = lent(e, c) || q !== undefined && (c === 3 ? has(e, q) && m.hits[q] > 1 : has(e, q, [ACC, HELD, CUTS][c])); return [[C.BrightOrange, C.BurntSienna], [C.PaleCyan, C.DarkAzure], [C.VividYellow, C.Olive], [C.LightMagenta, C.DarkLightMagenta]][c][on ? 0 : 1]; }
        if (p < 24) return C.LightGrey; if (p > 29) return p === AT.dice && line(e).dice > e.now() && e.now() % 200 < 100 ? C.White : C.BrightLime;
        return q === undefined || !has(e, q) ? C.DarkPurple : c === 1 || c === 2 ? C.NeonPink : C.Purple;
    },
    /* a step of the clip: c is its colour as in the other modes */
    stepLight(e, x, c, { trig }) {
        const { C, m } = e, l = line(e), on = has(e, x); if (c === C.White) return c;
        if (writing(e) && x === l.cur) return e.now() % 400 < 200 ? C.BrightRed : C.VeryDarkRed;
        if (!m.rec && x === l.cur) return on ? C.OffWhite : C.LightGrey; return !on && has(e, x, HELD) ? dark(trig, C) : c;
    },
    press(e, p, notes, v) {
        const { ui, m } = e, l = line(e), n = notes[0]; ui.note = l.note = n; use(e);
        if (e.holding() && m.clip.notes) { ui.used = true; send(e, WRITE, n, v, PITCH | flags(e), hits(e), ...e.steps()); }
        else if (writing(e)) { ui.toast = ""; send(e, WRITE, n, v, flags(e) | (e.others(p) ? TIED : 0), hits(e), l.cur); l.last = l.cur; go(e, 1); }
        else if (m.rec && !m.clip.notes) e.toast("NOT A NOTE TRACK");
    },
    /* the third row counts when it is let go, as it may be held for what comes: then it is for all that is played or passes meanwhile */
    tap(e, p) {
        const { ui, m } = e, c = p & 7, l = line(e); if (p < 16 || c === 4 || c === 5) return false;
        if (!m.clip.notes) { e.toast("NOT A NOTE TRACK"); return true; } if (e.holding()) ui.used = true;
        if (p < 20) { if (e.holding()) change(e, c, e.steps()); else ui.lent.set(p, { at: e.now(), used: false }); return true; }
        if (p === AT.back || p === AT.on) { if (e.holding()) return true; go(e, p === AT.on ? 1 : -1); if (!writing(e)) { const n = sounds(e, l.cur); if (n !== null) e.pluck(n); } return true; }
        if (p < 28) { shift(e, BY[c], target(e)); return true; }
        if (!m.flags.some((f) => f & NOTE) && e.first() === 0 && e.end() <= 64) { e.toast("NO NOTES YET"); return true; }
        if (p === AT.turn) { const d = e.shift() ? -1 : 1; send(e, TURN, 64 + d); l.cur = Math.max(0, Math.min(63, along(e, l.cur, d))); if (l.last >= 0) l.last = Math.max(0, Math.min(63, along(e, l.last, d))); e.toast(d > 0 ? "TURNED BY ONE STEP" : "TURNED BACK"); }
        else { if (e.shift()) send(e, BACK, 0); else { const s = scaleOf(m); send(e, DICE, Math.max(0, 36 + key(e).root + e.ui.oct * 12), Math.floor(Math.random() * 128), Math.floor(Math.random() * 128)); } l.dice = e.now() + 380; e.toast(e.shift() ? "THE NOTES BEFORE" : "NEW NOTES"); }
        return true;
    },
    up(e, p, x) {
        if (x.used || e.now() - x.at >= TAP) return; const l = line(e);
        if (p !== 17 || !writing(e)) return change(e, p - 16, target(e));
        if (!before(e, l.cur)) return; send(e, TIE, 2, l.cur); e.toast(`STEP ${e.first() + l.cur + 1} HELD`); l.last = l.cur; go(e, 1);
    },
    /* a step was pressed; other steps are shown */
    step(e, x) { line(e).cur = x; },
    paged(e) { const l = line(e); l.cur = e.ui.spage * 16 + l.cur % 16; l.last = -1; },
    arrows: melodic.arrows,
    tick(e) {
        const l = line(e), { m, ui } = e, at = `${m.sel}/${m.pattern}`, w = writing(e);
        if (l.at !== at) { l.at = at; l.cur = Math.max(0, Math.min(63, from(e))); l.last = -1; l.note = null; }
        /* writing begins with the first step, and leaves the last one chosen */
        if (w !== l.writes) { l.writes = w; if (w) { l.last = -1; goTo(e, e.start()); } else if (l.last >= 0) { l.cur = l.last; l.last = -1; } }
        if (m.head !== l.head) {
            l.head = m.head; l.headAt = e.now();
            /* held while it plays and records: every step that passes gets it */
            if (live(e) && m.head < 64) for (const [p, q] of ui.lent) {
                const x = m.head, i = p - 16;
                if (i === 1) { if (!has(e, x, HELD) && x > from(e)) { send(e, TIE, 1, x); q.used = true; } }
                else if (has(e, x)) { if (i === 0 && !has(e, x, ACC)) send(e, ACCENT, LOUD, x); else if (i === 2 && !has(e, x, CUTS)) send(e, SHORT, 1, x); else if (i === 3 && m.hits[x] < 3) send(e, ROLL, 3, x); q.used = true; }
            }
        }
    },
    /* for the screen: sixteen steps, what is chosen, and the hints below */
    page(e) {
        const { m, ui } = e, l = line(e), h = e.holding(), w = writing(e), t = target(e), q = t[0] ?? l.cur, s = scaleOf(m), off = ui.spage * 16, still = !!m.values[V.STILL].v, now = e.now();
        const steps = Array.from({ length: 16 }, (_, i) => { const x = off + i, on = has(e, x); return x < from(e) || x >= to(e) ? null : { n: sounds(e, x), on, acc: has(e, x, ACC), tie: has(e, x, HELD), short: has(e, x, CUTS), hits: on ? m.hits[x] : 1 }; });
        const p = m.playing && e.runs() && m.head < 64 ? m.head + (still ? 0 : Math.min(.999, (now - l.headAt) / e.stepMs())) : null, f = p === null ? null : walk(e, p), played = e.lastPad(), n = !h && played !== null ? played : sounds(e, q);
        const stands = h ? t[0] : w && l.last >= 0 ? l.last : l.cur;
        return {
            tab: h ? name(e, t) : w ? "WRITE" : null, name: h ? "" : m.playing && m.rec ? "RECORDING" : "STEP " + (e.first() + l.cur + 1), right: s.only ? `${e.noteName(s.root + 60).replace(/-?\d+$/, "")} ${s.name}` : "ALL NOTES",
            steps, prev: off && steps[0]?.tie ? sounds(e, off - 1) : null, cur: l.cur - off, writes: w, blink: now % 400 < 200, wild: l.dice > now ? Math.floor(now / 60) : 0, line: m.line, bits: m.flags, off, loop: to(e) - from(e),
            figure: f ? { ...f, still } : { stands, still }, note: n === null ? "-" : e.noteName(n) + (played === null && has(e, q, MORE) ? "+" : ""), how: HOW.map((t, i) => ({ t: i ? t : "ACC", on: lent(e, i) || (i === 3 ? has(e, q) && m.hits[q] > 1 : has(e, q, [ACC, HELD, CUTS][i])) })), now,
            hints: h ? [["PAD", "NOTE"], ["KNB", "LOCK"]] : e.shift() ? [["TURN", "BACK"], ["DICE", "BACK"]] : w ? [["PAD", "NEXT STEP"], ["REC", "DONE"]] : m.rec ? [["HOLD", "ACC TIE SHORT"]] : [["PAD", "SHAPE"], ["REC", m.playing ? "PLAY IT" : "WRITE"]],
        };
    },
};
