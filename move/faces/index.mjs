/* Which picture a page gets. Knobs are found by name inside the page, so a page someone changed, or a new Bitwig version,
   simply keeps its dials. Names are written as they arrive on Move: "?" for a letter it cannot show, "Gain@2" for the second Gain. */
import synths from "./synths.mjs"; import filters, { borrowed } from "./filters.mjs"; import eq from "./eq.mjs"; import dynamics from "./dynamics.mjs"; import echoes from "./echoes.mjs"; import drive from "./drive.mjs"; import drums from "./drums.mjs"; import motion from "./motion.mjs"; import notes from "./notes.mjs"; import boxes from "./boxes.mjs"; import { isBitwigs } from "../icons.mjs";
/* on: devices; at: knobs the picture needs; may: knobs it can use; any: takes whatever knobs there are; wide: eight short names for eight columns; draw(canvas, values 0 to 1, info) */
export const FACES = [...synths, ...filters, ...eq, ...dynamics, ...echoes, ...drive, ...drums, ...motion, ...notes, ...boxes];
FACES.forEach((f, i) => f.id = i); borrowed.id = FACES.length;
const byDevice = new Map(); for (const f of FACES) for (const d of f.on.split("|")) byDevice.set(d, [...byDevice.get(d) ?? [], f]);

export function place(want, names) {
    const at = {};
    for (const role in want) { let [n, nth = 1] = want[role].split("@"), k = -1; do k = names.indexOf(n, k + 1); while (k >= 0 && --nth); if (k < 0) return null; at[role] = k; }
    return at;
}
/* Plug-ins: we only know what their knobs are called. Cutoff and resonance, or attack to release, borrow a picture */
const LOOSE = { freq: /^(vcf|filter|flt|lpf?|f)?[ .\d]*(cut ?-?off|cutoff freq\w*|freq\w*)( ?\d)?$/i, reso: /^(vcf|filter|flt|lpf?|f)?[ .\d]*(res|reso|resonance|emphasis|peak)( ?\d)?$/i };
const borrow = (names) => { const at = {}; for (const r in LOOSE) { const k = names.findIndex((n) => LOOSE[r].test(n)); if (k < 0) return null; at[r] = k; } return { ...borrowed, at }; };
let asked = "", answer = null;
export function faceFor(device, names) {
    const id = device + "\n" + names.join("\n"); if (id === asked) return answer;
    asked = id; answer = null; const own = byDevice.get(device);
    for (const f of own ?? FACES) {
        const at = place(f.at, names); if (!at) continue;
        if (f.any) { if (!own || smallFor(names).length) continue; names.forEach((n, k) => { if (n) at["k" + k] = k; }); }
        for (const r in f.may) { const k = place({ [r]: f.may[r] }, names); if (k) at[r] = k[r]; }
        if (!own && Object.keys(at).length < 4) continue;   /* a renamed device: four names must agree */
        answer = { ...f, at }; break;
    }
    if (!answer && !own && !isBitwigs(device)) answer = borrow(names);
    return answer;
}

/* Schwung's own small pictures, for rows of dials: names side by side in one row, and what they are */
const ENV = ["attack", "decay", "sustain", "release"];
const ROWS = [
    ...["Attack|Decay|Sustain|Release", "AEG A|AEG D|AEG S|AEG R", "FEG A|FEG D|FEG S|FEG R", "Flt. A|Flt. D|Flt. S|Flt. R", "Amp. A|Amp. D|Amp. S|Amp. R", "Env A|Env D|Env S|Env R"].map((n) => ["envelope", n, ENV]),
    ["envelope", "EF Atk|EF Rel", ["attack", "release"]], ["filter", "Filter Type|Cutoff|Reso", ["mode", "cutoff", "resonance"]],
    ["lfo", "Rate|LFO1 Shape|Depth", ["rate", "shape", "depth"]], ["lfo", "Rate|LFO2 Shape|Depth", ["rate", "shape", "depth"]], ["lfo", "Rate|Wave", ["rate", "shape"], "Depth"],
].map(([kind, n, roles, depth]) => ({ kind, names: n.split("|"), roles, depth }));
/* the same for any plug-in: "Env 1 Attack", "Amp Dec", "S", ... */
const ADSR = ["a|att|attack", "d|dec|decay", "s|sus|sustain", "r|rel|release"].map((x) => new RegExp(`^(.*[ ._-])?(${x})( ?\\d)?$`, "i"));
let askedRows = "", rows = [];
export function smallFor(names) {
    const id = names.join("\n"); if (id === askedRows) return rows;
    askedRows = id; rows = [];
    for (const start of [0, 4]) {
        const r = ROWS.find((x) => x.names.every((n, i) => names[start + i] === n) && (!x.depth || names.includes(x.depth))) ?? (ADSR.every((x, i) => x.test(names[start + i])) ? { kind: "envelope", names: names.slice(start, start + 4), roles: ENV } : null); if (!r) continue;
        const roles = {}; r.roles.forEach((x, i) => roles[x] = "p" + (start + i)); if (r.depth) roles.depth = "p" + names.indexOf(r.depth);
        rows.push({ kind: r.kind, group: r.names.join(), roles, keys: r.names.map((_, i) => "p" + (start + i)), slotStart: start, slotSpan: r.names.length, source: "bitlock" });
    }
    return rows;
}
