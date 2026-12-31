// Writes manual/index.html from manual/page.html, and manual/pictures.html from manual/gallery.html and gallery.mjs. Screens, lights and the picture of Move are drawn by Bitlock's own code (shots.mjs). The animations are files, drawn by gifs.mjs.
//   {{gif NAME | what it shows}}   {{screen NAME | what it shows}}   {{pads NAME | caption}}   {{panel NAME | what it shows}}   {{steps NAME}}   {{do ... }}   {{controls}}
// Inside the text **bold** is a control and `X` is a word on the screen. A line in {{do}} is: control it belongs to | what to press | what happens.
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs"; import { tmpdir } from "node:os"; import { join } from "node:path";
import { panel } from "../../schwung-movy/scripts/site/panel.mjs"; import { shoot, png } from "./shots.mjs"; import { gallery, missing, dialsOnly } from "./gallery.mjs";
const here = (f) => new URL(f, import.meta.url), { screens, looks } = await shoot(), tmp = mkdtempSync(join(tmpdir(), "manual-")), used = new Set();
const esc = (t) => t.replace(/&(?!\w+;)/g, "&amp;").replace(/"/g, "&quot;"), rich = (t) => t.replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/`(.+?)`/g, "<samp>$1</samp>"), cut = (t) => t.split("|").map((x) => x.trim());
const need = (map, n) => { if (!map[n]) throw new Error("no picture called " + n); used.add(n); return map[n]; };
const screen = (n, alt) => `<img class="oled" src="data:image/png;base64,${png(need(screens, n)).toString("base64")}" width="384" height="192" alt="${esc(alt)}">`;
/* an animation, and the still picture for those who want none. The script of the page stops it with a click. */
function gif(n, alt) {
    const f = "images/gif/" + n; for (const x of [".gif", ".png"]) if (!existsSync(here(f + x))) throw new Error(`no ${f + x}: node manual/gifs.mjs ${n}`); if (used.has("gif " + n)) throw new Error("twice on the page: " + n); used.add("gif " + n);
    const head = readFileSync(here(f + ".gif")); return `<button type="button" class="gif"><picture><source media="(prefers-reduced-motion:reduce)" srcset="${f}.png"><img src="${f}.gif" width="${head.readUInt16LE(6)}" height="${head.readUInt16LE(8)}" loading="lazy" alt="${esc(alt)}"></picture></button>`;
}
/* what stands on the pads, rows from the top */
const NOTE = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"], rows = (f) => [3, 2, 1, 0].map((r) => Array.from({ length: 8 }, (_, c) => f(r, c))), num = (from) => Array.from({ length: 8 }, (_, i) => "" + (from + i)), A = ["A", "B", "C", "D", "E", "F", "G", "A"];
const LABELS = {
    keys: rows((r, c) => NOTE[(36 + r * 5 + c) % 12]), drum: rows((r, c) => c < 4 ? "" + (r * 4 + c + 1) : ""), chord: [A, A, A, A],
    build: [["INV&minus;", "INV+", "OPEN", "BASS", "SET 1", "SET 2", "SET 3", "SET 4"], ["3RD", "5TH", "7TH", "9TH", "11TH", "13TH", "SUS2", "SUS4"], A, A],
    own: [["", "C#", "D#", "", "F#", "G#", "A#", ""], ["C", "D", "E", "F", "G", "A", "B", "C"], num(9), num(1)],
    mono: [["&minus;12", "&minus;1", "+1", "+12", "", "", "<small>TURN</small>", "<small>DICE</small>"], ["ACC", "TIE", "<small>SHORT</small>", "<small>ROLL</small>", "", "", "&#9664;", "&#9654;"], ["", "C#", "D#", "", "F#", "G#", "A#", ""], ["C", "D", "E", "F", "G", "A", "B", "C"]],
    clips: [num(1), num(1), num(1), num(1)], tracks: [num(1), ["9", "10", "+", "", "", "", "", ""], Array(8).fill(""), Array(8).fill("")], mixer: [num(1), num(1), num(1), num(1)],
    search: [[..."ABCDEFGH"], [..."IJKLMNOP"], [..."QRSTUVWX"], ["Y", "Z", "space", "&minus;", ".", "&amp;", "&larr;", "all"]],
};
const SIDE = { chord: ["Sus4", "9th", "7th", "Triad"], clips: ["Track 1", "Track 2", "Track 3", "Track 4"], mixer: ["Select", "Mute", "Solo", "Arm"], build: ["Shape", "Notes", "Higher", "Chords"], own: ["Black keys", "White keys", "Chords", "Chords"], mono: ["Note, line", "How", "Black keys", "White keys"] };
const dark = (c) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); return r * .3 + g * .59 + b * .11 < 120; };
function pads(n, caption) {
    const l = need(looks, n).pads, t = LABELS[n], side = SIDE[n];
    return `<figure class="pads${side ? " side" : ""}"><div role="img" aria-label="${esc(caption.replace(/[*`]/g, ""))}">${t.map((row, r) => row.map((x, c) => { const k = l[(3 - r) * 8 + c]; return `<i style="background:${k};color:${dark(k) ? "#fff" : "#111"}">${x}</i>`; }).join("") + (side ? `<em>${side[r]}</em>` : "")).join("")}</div><figcaption>${rich(caption)}</figcaption></figure>`;
}
const LIT = { 85: "play", 86: "rec", 118: "sample", 52: "capture", 58: "loop", 88: "mute", 119: "delete", 60: "copy", 56: "undo", 49: "shift", 50: "session", 55: "up", 54: "down", 62: "left", 63: "right" }, HELD = { lock: ["step7", "knob1"] };
function move(n, alt) {
    const l = need(looks, n), file = join(tmp, n + ".png"); writeFileSync(file, png(screens[n]));
    const o = { screen: file, title: alt, held: HELD[n], leds: Object.fromEntries(l.rows.map((c, i) => ["track" + (i + 1), c])), pads: {}, steps: {} };
    l.pads.forEach((c, p) => o.pads[`${3 - (p >> 3)}_${p & 7}`] = c); l.steps.forEach((c, i) => o.steps[i + 1] = c); if (n === "lock") o.callouts = [{ n: 1, at: "step7", dx: 21, dy: -22 }, { n: 2, at: "knob1", dx: 27, dy: -22 }];
    return panel(o).replace(/ width="920" height="389"/, "").replace("<svg ", '<svg class="move" ');
}
const steps = (n) => `<div class="steps" role="img" aria-label="The sixteen step lights">${need(looks, n).steps.map((c) => `<i style="background:${c}"></i>`).join("")}</div>`;
/* every line of the chapters stands once more in the list of all controls */
const all = []; let chapter = null;
function table(body) {
    const l = body.trim().split("\n").map(cut).map(([g, press, does]) => { if (!does) throw new Error("three parts, please: " + press); all.push({ g, press: rich(press), does: rich(does), chapter }); return `<tr><td>${rich(press)}</td><td>${rich(does)}</td></tr>`; });
    return `<table class="do"><thead><tr><th>Press</th><th>What happens</th></tr></thead><tbody>${l.join("")}</tbody></table>`;
}
const ORDER = ["Steps", "Pads", "Knobs", "Volume knob", "Jog wheel", "Track buttons", "Menu", "Back", "Play", "Record", "Capture", "Sample", "Loop", "Mute", "Delete", "Copy", "Undo", "Arrows", "Shift"];
function controls() {
    for (const x of all) if (!ORDER.includes(x.g)) throw new Error("no control called " + x.g);
    return ORDER.map((g) => { const l = all.filter((x) => x.g === g); return l.length ? `<section class="ctl"><h3>${g}</h3><dl>${l.map((x) => `<div><dt>${x.press}</dt><dd>${x.does} <a href="#${x.chapter.id}">${x.chapter.name}</a></dd></div>`).join("")}</dl></section>` : ""; }).join("");
}
const make = (_, kind, rest) => {
    const [n, t = ""] = kind === "do" ? [] : cut(rest); if (kind === "do") return table(rest); if (kind === "gif") return gif(n, t); if (kind === "screen") return screen(n, t); if (kind === "pads") return pads(n, t); if (kind === "panel") return move(n, t); if (kind === "steps") return steps(n);
    if (kind === "controls") return controls(); throw new Error("what is " + kind);
};
/* the second page: every picture there is */
const groups = await gallery(), total = groups.reduce((a, g) => a + g.items.length, 0), devices = new Set(groups.slice(5).flatMap((g) => g.items.map((x) => x.name))).size; if (missing().length) throw new Error("in no group of gallery.mjs: " + missing().join(", "));
const small = (x) => `<figure><img class="oled" src="data:image/png;base64,${png(x.px).toString("base64")}" width="256" height="128" alt="${esc([x.name, ...x.pages].join(", "))}"><figcaption><b>${esc(x.name)}</b>${x.pages.length ? " " + esc(x.pages.join(", ")) : ""}</figcaption></figure>`;
const find = (id, name) => groups.find((g) => g.id === id)?.items.find((x) => x.name === name) ?? (() => { throw new Error("no picture of " + name); })();
const version = JSON.parse(readFileSync(here("../move/module.json"))).version, parts = readFileSync(here("page.html"), "utf8").replaceAll("{{version}}", version).replaceAll("{{total}}", total).replaceAll("{{devices}}", devices).replace("{{some}}", () => `<div class="shots">${[["oscillators", "Wavetable"], ["filters", "Vowels"], ["shapers", "Howl"], ["modulators", "4-Stage"], ["synths", "Phase-4"], ["drums", "v9 Snare"], ["motion", "Rotary"], ["notes", "Ricochet"]].map((x) => small(find(...x))).join("")}</div>`).split(/(?=<section id=)/);
const out = parts.map((p) => { const h = p.match(/^<section id="([\w-]+)"[\s\S]*?<h2>(.*?)<\/h2>/); if (h) chapter = { id: h[1], name: h[2] }; const [head, body] = p.startsWith("<section") ? ["", p] : [p, ""]; const f = (t) => t.replace(/\{\{(\w+)([\s\S]*?)\}\}/g, make); return f(head) + rich(f(body)); }).join("");
for (const [, id] of out.matchAll(/href="#([\w-]+)"/g)) if (!out.includes(`id="${id}"`)) throw new Error("no place called #" + id);
writeFileSync(here("index.html"), out); console.log(`manual/index.html: ${Math.round(out.length / 1024)} KB, ${used.size} pictures, ${all.length} controls`);
const style = out.match(/<link rel="preconnect"[\s\S]*?<\/style>/)[0], list = dialsOnly(), second = readFileSync(here("gallery.html"), "utf8").replaceAll("{{version}}", version).replaceAll("{{total}}", total).replaceAll("{{devices}}", devices).replace("{{style}}", () => style).replace("{{dials}}", list.slice(0, -1).join(", ") + " and " + list.at(-1))
    .replace("{{nav}}", groups.map((g) => `<a href="#${g.id}">${g.title}</a>`).join("")).replace("{{example}}", () => small({ ...find("filters", "Low-pass MG"), pages: [] }).replace(/<figcaption>.*?<\/figcaption>/, "")).replace("{{groups}}", () => groups.map((g) => `<section id="${g.id}"><div class="in"><h2>${g.title}</h2>\n<p>${g.text}</p>\n<div class="shots">${g.items.map(small).join("\n")}</div></div></section>`).join("\n"));
for (const [, id] of second.matchAll(/href="(?:index\.html)#([\w-]+)"/g)) if (!out.includes(`id="${id}"`)) throw new Error("no place in the manual called #" + id); for (const [, id] of out.matchAll(/href="pictures\.html#([\w-]+)"/g)) if (!second.includes(`id="${id}"`)) throw new Error("no group of pictures called #" + id); if (/\{\{/.test(second + out)) throw new Error("something in {{ }} is left");
writeFileSync(here("pictures.html"), second); console.log(`manual/pictures.html: ${Math.round(second.length / 1024)} KB, ${total} pictures, ${devices} devices`);
