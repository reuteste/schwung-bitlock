// Without Move's own software: Back stays, leaving is asked, and every start script ends in something that runs.
import assert from "node:assert"; import { execFileSync } from "node:child_process"; import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs"; import { tmpdir } from "node:os"; import { join } from "node:path"; import { fileURLToPath } from "node:url";
import { boot, unpack } from "./device.mjs"; import { T, VERSION } from "../move/link.mjs";
const ok = (n, f) => { f(); console.log("ok  " + n); }, BACK = 51, SHIFT = 49, JOG = 14, CLICK = 3, calls = [];
Object.assign(globalThis, { movy_host: {}, host_suspend_overtake: () => calls.push("suspend"), host_exit_module: () => calls.push("exit"), host_power_off: () => calls.push("off") });
let sent = []; const dev = await boot((p) => { sent.push(unpack(p)); return true; });
const tick = () => { for (let i = 0; i < 40; i++) dev.tick(); }, press = (c) => dev.in(0xb0, c, 127), rel = (c) => dev.in(0xb0, c, 0), tap = (c) => { press(c); rel(c); }, jog = (n) => dev.in(0xb0, JOG, n > 0 ? 1 : 127);
const took = () => calls.splice(0), ask = () => { press(SHIFT); tap(BACK); rel(SHIFT); };
tick();
for (const when of ["not connected", "connected"]) {
    if (when === "connected") { const h = sent.find((m) => m[4] === T.HELLO), sx = (...d) => dev.feed([0xf0, 0x7d, 0x42, 0x4c, ...d, 0xf7]); sx(T.WELCOME, VERSION, h[6], h[7]); sx(T.TRACK, 0, 0, 1, 0, 60, 127, ...Buffer.from("Bass")); sx(T.CLIP, 1, 0, 1, 16, 1); sx(T.SYNCED, 2, 0); tick(); }
    ok(when + ": Back does not leave", () => { tap(BACK); tap(BACK); assert.deepEqual(took(), []); });
    ok(when + ": Shift + Back asks, staying is first", () => { ask(); tap(CLICK); assert.deepEqual(took(), []); });
    ok(when + ": power off", () => { globalThis.onPowerButton(); jog(1); tap(CLICK); assert.deepEqual(took(), ["off"]); });
    ok(when + ": leave", () => { ask(); jog(1); jog(1); jog(1); tap(CLICK); assert.deepEqual(took(), ["exit"]); });
    ok(when + ": Back closes the question", () => { ask(); jog(1); tap(BACK); tap(CLICK); assert.deepEqual(took(), []); tap(BACK); });
}
ok("nothing plays while it asks", () => { globalThis.onPowerButton(); sent = []; dev.in(0x90, 70, 99); dev.in(0x90, 16, 127); assert(!sent.some((x) => x[0] === 0x90)); tap(BACK); dev.in(0x90, 70, 99); dev.in(0x80, 70, 0); assert(sent.some((x) => x[0] === 0x90)); });
ok("says nothing to a screen reader: movy-host has no speech", () => assert.deepEqual(dev.said, []));

const dir = mkdtempSync(join(tmpdir(), "bitlock-sa-")), mod = join(dir, "mod"), S = join(dir, "schwung"), out = join(dir, "out"), src = fileURLToPath(new URL("../move/standalone/", import.meta.url));
mkdirSync(mod); mkdirSync(S); const script = (p, t) => { writeFileSync(p, `#!/bin/sh\n${t}\n`); chmodSync(p, 0o755); };
cpSync(src + "launch.sh", join(mod, "standalone")); cpSync(src + "boot-entry.sh", join(mod, "boot-entry.sh")); writeFileSync(join(mod, "movy-heal"), "x");
script(join(mod, "movy-host"), `echo "host $*" >> "${out}"`); script(join(S, "entry"), `echo schwung >> "${out}"`); script(join(dir, "stock"), `echo stock >> "${out}"`);
const env = { ...process.env, BITLOCK_SHM: dir, SCHWUNG_DIR: S, SCHWUNG_ENTRY: join(S, "entry"), MOVE_ORIGINAL: join(dir, "stock") };
const run = (f) => { writeFileSync(out, ""); execFileSync(join(mod, f), { env }); return readFileSync(out, "utf8").trim(); };
ok("power-on starts Bitlock", () => assert.equal(run("boot-entry.sh"), "host --boot"));
ok("leaving a Tools session goes to Schwung, once", () => { assert.equal(run("standalone"), "host"); assert(existsSync(join(dir, ".bitlock-return"))); assert.equal(run("boot-entry.sh"), "schwung"); assert.equal(run("boot-entry.sh"), "host --boot"); });
ok("a broken install still starts something", () => { chmodSync(join(mod, "movy-host"), 0o644); assert.equal(run("boot-entry.sh"), "schwung"); chmodSync(join(S, "entry"), 0o644); assert.equal(run("boot-entry.sh"), "stock"); });
