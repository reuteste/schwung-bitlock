/* Checks devices.json and writes DEVICES.md. Usage: node report.mjs [file] */
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
const at = (f) => new URL(f, import.meta.url), file = process.argv[2] ?? "devices.json", all = JSON.parse(readFileSync(at(file), "utf8"));
const lib = "/Applications/Bitwig Studio.app/Contents/Resources/Library/devices", want = readdirSync(lib).filter((f) => f.endsWith(".bwdevice")).map((f) => f.slice(0, -9));
const got = new Set(all.map((d) => d.file)), used = (p) => p.knobs.filter(Boolean), n = (l, w) => `${l.length} ${w}${l.length === 1 ? "" : "s"}`;
const pages = all.flatMap((d) => d.pages.map((p, i) => ({ d, p, i }))), knobs = pages.flatMap((x) => used(x.p)), more = all.filter((d) => d.pages.length > 4), late = pages.filter((x) => x.i >= 4);
const say = (t, l) => console.log(`${t}: ${l.length}${l.length ? "  " + l.join(", ") : ""}`);
say("missing", want.filter((f) => !got.has(f))); say("read twice", all.map((d) => d.file).filter((f, i, a) => a.indexOf(f) !== i));
say("name differs from file", all.filter((d) => d.name !== d.file).map((d) => `${d.file} > ${d.name}`));
say("no page at all", all.filter((d) => !d.pages.length).map((d) => d.file)); say("pages but no knob", all.filter((d) => d.pages.length && !d.pages.some((p) => used(p).length)).map((d) => d.file));
say("knobs without a name", pages.filter((x) => used(x.p).some((k) => !k.name.trim())).map((x) => `${x.d.file}/${x.p.page}`));
/* a page that equals the first page of the device read just before would mean the test looked too early */
say("same knobs as the device before", all.filter((d, i) => i && d.pages[0] && all[i - 1].pages[0] && used(d.pages[0]).length > 1 && JSON.stringify(used(d.pages[0])) === JSON.stringify(used(all[i - 1].pages[0]))).map((d) => d.file));
say("two pages of one device alike", all.filter((d) => new Set(d.pages.map((p) => JSON.stringify(p.knobs))).size < d.pages.length).map((d) => d.file));
say("more than 4 pages", more.map((d) => `${d.file} ${d.pages.length}`));
console.log(`${n(all, "device")}, ${n(pages, "page")}, ${n(knobs, "knob")}; ${late.length} pages come after the fourth. Longest names: page ${Math.max(...pages.map((x) => x.p.page.length))}, knob ${Math.max(...knobs.map((k) => k.name.length))}`);
const cell = (k) => k ? `${k.name} (${k.options ? k.options.length > 6 ? k.steps + " options" : k.options.join(" / ") : k.shown}${Math.abs(k.origin - .5) < .001 && !k.options ? ", centre" : ""})` : "-", kinds = [...new Set(all.map((d) => d.type))];
writeFileSync(at(file === "devices.json" ? "DEVICES.md" : "run/test.md"), `# Bitwig devices: remote pages and knobs\n\nRead from Bitwig 6.2 Beta 3 on 2026-12-28 by \`spike/names\` (${n(all, "device")}, ${n(pages, "page")}, ${n(knobs, "knob")}). In brackets: the value a new device
starts with, or its options. "centre" means the knob has a middle. "-" is an empty knob. The full data is in \`devices.json\`.\n\n` + kinds.map((t) => `## ${t}\n\n` + all.filter((d) => d.type === t).map((d) => `### ${d.file}\n\n` + (d.slots.length || d.layers || d.pads ? `Holds devices: ${[d.pads && "drum pads", d.layers && "layers", ...d.slots].filter(Boolean).join(", ")}\n\n` : "") + d.pages.map((p, i) => `${i + 1}. **${p.page}**: ${used(p).length ? p.knobs.map(cell).join(", ") : "no knobs"}\n`).join("")).join("\n")).join("\n"));
