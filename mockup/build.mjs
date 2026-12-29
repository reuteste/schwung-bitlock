// node build.mjs  ->  index.html (one self-contained file)
import { createRequire } from "node:module"; import { readFileSync, writeFileSync } from "node:fs"; import { fileURLToPath } from "node:url";
const here = (f) => fileURLToPath(new URL(f, import.meta.url));
const { buildSync } = createRequire(here("../../schwung-movy/package.json"))("esbuild");
const r = buildSync({ entryPoints: [here("view.mjs")], bundle: true, format: "iife", minify: true, write: false, target: "es2022" });
writeFileSync(here("index.html"), readFileSync(here("page.html"), "utf8").replace("/*JS*/", () => r.outputFiles[0].text.replaceAll("</script", "<\\/script")));
