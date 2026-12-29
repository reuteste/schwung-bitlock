// node move/build.mjs  ->  move/dist/bitlock-standalone/. Needs what standalone/build-host.sh compiles.
import { createRequire } from "node:module"; import { chmodSync, copyFileSync, existsSync, mkdirSync } from "node:fs"; import { fileURLToPath } from "node:url";
const here = (f) => fileURLToPath(new URL(f, import.meta.url)), SHARED = "/data/UserData/schwung/shared/", MOVY = "../../schwung-movy/";
const { build } = createRequire(here(MOVY + "package.json"))("esbuild");
const base = { entryPoints: [here("main.mjs")], bundle: true, format: "esm", target: "es2020" }, put = (a, b, mode) => { copyFileSync(here(a), here(b)); if (mode) chmodSync(here(b), mode); };
if (!existsSync(here("standalone/build/movy-host")) || !existsSync(here("standalone/build/dsp.so"))) { console.log("Move half not built: run move/standalone/build-host.sh first"); process.exit(); }
const to = "dist/bitlock-standalone/"; mkdirSync(here(to), { recursive: true });
/* everything in one file: a Schwung update cannot change what starts at power-on */
await build({ ...base, external: ["std", "os"], outfile: here(to + "ui.js"), plugins: [{ name: "shared", setup(b) { b.onResolve({ filter: /^\/data\/UserData\/schwung\/shared\// }, (a) => ({ path: here(MOVY + "dist/schwung-js/shared/" + a.path.slice(SHARED.length)) })); } }] });
put("module.json", to + "module.json"); put("help.json", to + "help.json"); put("standalone/launch.sh", to + "standalone", 0o755); put("standalone/boot-entry.sh", to + "boot-entry.sh", 0o755);
for (const f of ["movy-host", "movy-heal", "dsp.so"]) put("standalone/build/" + f, to + f, 0o755);
