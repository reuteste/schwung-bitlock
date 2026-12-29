/* Bitlock's screens in words, for Schwung's screen reader. main.mjs says what is on the screen (told), here is decided what of it is new, and how it is said.
   Schwung keeps only the newest text, and speaks it when nothing newer has come for 0.3 seconds. So a text is sent when the screen has come to rest,
   and what was sent a moment ago, and cannot have been heard yet, is said again together with what is new. */
import { announce } from "/data/UserData/schwung/shared/screen_reader.mjs";
const SETTLE = 120, HEARD = 350;
/* the page of knobs is still there below a screen that is opened over it, so these are remembered until they change */
const STAY = ["who", "drum", "device", "page", "knobs"], AGAIN = ["who", "drum", "device", "page"];

export class Voice {
    constructor(speak = announce) { this.speak = speak; this.forget(); }
    /* everything is new again */
    forget() { this.base = new Map(); this.over = new Map(); this.kept = new Map(); this.shown = [null, []]; this.key = ""; this.word = ""; this.waits = false; this.at = this.sentAt = 0; this.back = null; }
    /* something happened that the screen says only for a moment, or that only the lights show */
    event(now, text) { if (!text) return; this.fresh(now); this.word = text; }
    /* What the screen shows. Both are lists of [what it is about, words, quiet]; quiet: said along with something new, but not when only this changes.
       base: the page or the screen that is open, whose first line is "screen"; null: as it was. over: what is there only as long as something is held or touched.
       A line of over that starts with "~" is remembered from one time to the next, one with "+" is said last */
    see(now, base, over) { const key = JSON.stringify([base, over]); if (key === this.key) return; this.key = key; this.fresh(now); this.shown = [base, over]; }
    fresh(now) {
        if (this.back && now - this.sentAt < HEARD) { [this.base, this.over, this.kept, this.word] = this.back; } this.back = null;
        this.at = now; this.waits = true;
    }
    tick(now) {
        if (!this.waits || now - this.at < SETTLE) return;
        this.waits = false; const [base, over] = this.shown, was = [new Map(this.base), new Map(this.over), new Map(this.kept), this.word], parts = [], kept = (x) => x[0][0] === "~", last = (x) => x[0][0] === "+";
        const news = (map, list, all) => { for (const [k, t, quiet] of list) { if (all || (quiet ? !map.has(k) : map.get(k) !== t)) parts.push(t); map.set(k, t); } };
        const first = over[0], fresh = !!first && this.over.get(first[0]) !== first[1]; for (const k of [...this.over.keys()]) if (!over.some((x) => x[0] === k)) this.over.delete(k);
        news(this.over, over.filter((x) => !kept(x) && !last(x)), fresh); news(this.kept, over.filter(kept), false);
        if (base) {
            const screen = base.find((x) => x[0] === "screen")?.[1], before = this.base.get("screen"), other = screen !== before;
            for (const k of [...this.base.keys()]) if (!STAY.includes(k) && (other || !base.some((x) => x[0] === k))) this.base.delete(k);
            if (other && !screen) for (const k of AGAIN) this.base.delete(k);   /* a screen was closed: say where that leads */
            news(this.base, base, false);
        }
        news(this.over, over.filter(last), fresh);
        const text = join(this.word, parts); this.word = ""; if (!text) return;
        this.back = was; this.sentAt = now; this.speak(text);
    }
}
/* what the message says already is left out of the rest */
const wordsOf = (t) => t.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean), alike = (a, b) => a === b || a.length > 3 && b.length > 3 && (a.startsWith(b) || b.startsWith(a));
function join(event, parts) {
    const said = wordsOf(event), l = parts.filter((p) => !wordsOf(p).every((w) => said.some((s) => alike(s, w)))); if (event) l.unshift(event);
    return l.reduce((a, t) => a + (a ? a.endsWith(":") ? " " : ". " : "") + t, "");
}

/* ---------- words */
/* numbers of steps or clips: 1, 2, 3, 7 -> "1 to 3, 7" */
export function runsOf(l) {
    const out = []; for (let i = 0; i < l.length;) { let j = i; while (l[j + 1] === l[j] + 1) j++; if (j - i > 1) out.push(`${l[i]} to ${l[j]}`); else for (let k = i; k <= j; k++) out.push("" + l[k]); i = j + 1; }
    return out.join(", ");
}
/* a name from Bitwig; a letter that Move cannot show arrives as "?". Nothing is left of one without letters and numbers, as "..." */
export const nameOf = (t) => /[a-z0-9]/i.test(t) ? t.replace(/\?+/g, " ").replace(/ +/g, " ").trim() : "";
/* C#3 -> C sharp 3 */
export const noteOf = (t) => t.replace(/^([A-G])([#b]?)(-?)(\d*)$/, (_, n, s, minus, o) => [n, { "#": "sharp", b: "flat" }[s], minus && "minus", o].filter(Boolean).join(" "));
const CHORD = [[/6\/9/, " 6 9"], [/MAJ/, " major "], [/MIN/, " minor "], [/DIM/, " diminished "], [/AUG/, " augmented "], [/SUS\+4/, " suspended sharp 4"], [/SUS/g, " suspended "], [/ADD/, " add "], [/NO3/, " no third"], [/-(\d+)/g, " flat $1"], [/\+(\d+)/g, " sharp $1"]];
const isChord = /^[A-G]#? (MAJ|MIN|DIM|AUG|SUS|ADD|NO3|[-+]?\d)[A-Z0-9+\-/# ]*$/;
/* "A MIN7-5/E" -> "A minor 7 flat 5 over E" */
export function chordOf(t) {
    if (!isChord.test(t) && !/^[A-G]#?$/.test(t)) return own(t); const [, root, rest, low] = /^([A-G]#?) ?(.*?)(?:\/([A-G]#?))?$/.exec(t);
    return `${noteOf(root)} ${CHORD.reduce((a, [from, to]) => a.replace(from, to), rest)}${low ? " over " + noteOf(low) : ""}`.replace(/ +/g, " ").trim();
}
/* Bitlock's own short words, in capitals on the screen. Names of Bitwig's that are no words stay capitals, which are spelled */
const SPELL = new Set("EQ LFO FX BPM FM AM PM MIDI CC HW DC CV XY LP HP BP USB VCA OSC ADSR TR SFX DJ".split(" ")), WORD = { REC: "recording", INV: "inversion", "+": "", ">": "then", "-INF": "silent", BITWIG: "Bitwig", "BITWIG'S": "Bitwig's" };
/* whole phrases: tracks are numbers there, effect tracks F1 to F7 and the master M */
const PHRASE = [[/SHIFT\+PLAY/, "SHIFT AND PLAY"], [/^A (\d+) : (\d+) B$/, "A $1, B $2"], [/^(UNMUTE|MUTE|NO INPUT TO ARM|(?:SOLO|ARM) (?:ON|OFF)) (\d+)(?= |$)/, "$1 TRACK $2"], [/^(\d+)(?=: )/, "TRACK $1"], [/\bM( MASTER)?(?=$|: )/, "MASTER"], [/^((?:UNMUTE|MUTE|NO INPUT TO ARM|(?:SOLO|ARM) (?:ON|OFF)) |)F(\d)(?= |:|$)/, "$1EFFECT TRACK $2"],
    [/: ([AB])$/, ": SIDE $1"], [/: BOTH$/, ": BOTH SIDES"], [/ A (?=[A-Z])/g, " a "], [/(\d)DB$/, "$1 dB"], [/ FROM ([A-G]#?-?\d)$/, (x, n) => " FROM " + noteOf(n)]];
const own = (t) => PHRASE.reduce((a, [from, to]) => a.replace(from, to), t).split(" ").map((w) => WORD[w] ?? (w.length < 2 || SPELL.has(w.replace(/[^A-Z]/g, "")) || w !== w.toUpperCase() ? w : w.toLowerCase())).filter(Boolean).join(" ");
/* what Bitlock says for a moment at the bottom of the screen */
export const sayOf = (t) => /^[A-G]#?-?\d$/.test(t) ? noteOf(t) : isChord.test(t) ? chordOf(t) : own(t);

/* values of Bitlock's own settings */
const SET = { "1ST": "first pass", "!1ST": "not the first pass", PRE: "if the note before it played", "!PRE": "if the note before it did not play", KEY: "if the last note of this pitch played", "!KEY": "if the last note of this pitch did not play", FILL: "only in a fill", "!FILL": "only outside a fill", CYCLE: "own cycle",
    "UP-DN": "up down", "UP+DN": "up and down", "DN-UP": "down up", "DN+UP": "down and up", RAND: "random", "CONV U": "converge up", "CONV D": "converge down", "DIV U": "diverge up", "DIV D": "diverge down", "THMB U": "thumb up", "THMB D": "thumb down", "PNKY U": "pinky up", "PNKY D": "pinky down",
    "L/SYNC": "legato, else in sync", ARRANG: "arranger", TRI: "triangle", "1/4": "quarter notes", "1/8": "8th notes", "1/16": "16th notes", "1/32": "32nd notes", "1/2": "half a bar", "1/4T": "quarter triplets", "1/8T": "8th triplets", "1/16T": "16th triplets", "1/32T": "32nd triplets" };
export function settingOf(name, text) {
    if (!text) return ""; const t = "" + text; let x;
    if (name === "Plays On Pass" && /^[X-]{2,}$/.test(t)) return "pass " + runsOf([...t].flatMap((c, i) => c === "X" ? [i + 1] : []));
    if (/^(Loop|Play) Start$/.test(name) && (x = /^(\d+)\.(\d+)(?:\.(\d+))?$/.exec(t))) return `bar ${x[1]}, beat ${x[2]}` + (x[3] ? ", step " + x[3] : "");
    if (/^(Launch Quantize|Clip Start)$/.test(name) && /^\d$/.test(t)) return t + (t === "1" ? " bar" : " bars");
    if ((x = /^(\d):(\d)$/.exec(t))) return `pass ${x[1]} of ${x[2]}`; if ((x = /^x(\d)$/.exec(t))) return x[1] + " times"; if ((x = /^\+-(\d+)$/.exec(t))) return "up to " + x[1];
    return SET[t] ?? (t === "-" ? "off" : /^[A-G]#$/.test(t) ? noteOf(t) : t === t.toUpperCase() && /[A-Z]{2}/.test(t) ? own(t) : nameOf(t));
}
