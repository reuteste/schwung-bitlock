// node test/e2e.mjs FAKE_MOVE_BINARY [seconds]
// The real Move module, on the Mac, against real Bitwig through virtual ports named like the Move's.
// Extra commands on stdin while it runs, one per line: "cc N", "pad N", "shot", "quit".
import { spawn } from "node:child_process"; import { createInterface } from "node:readline"; import { boot, unpack } from "./device.mjs";
const io = spawn(process.argv[2], { stdio: ["pipe", "pipe", "inherit"] }), t0 = Date.now(), log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(2), ...a);
const out = [], names = { 0x40: "WELCOME", 0x41: "PONG", 0x42: "WHO", 0x43: "CLOSED", 0x50: "TRACK", 0x51: "TRANSPORT", 0x52: "NOTES", 0x6f: "SYNCED" };
let part = [], pingAt = 0, rtt = [], count = {}, bytes = 0;
const dev = await boot((p) => { const b = unpack(p); if (b[0] === 0xf0 && b[4] === 2) pingAt = performance.now(); out.push(Buffer.from(b).toString("hex")); return true; });
createInterface({ input: io.stdout }).on("line", (l) => {
    for (const b of Buffer.from(l, "hex")) {
        part.push(b); if (b !== 0xf7) continue;
        const m = part; part = []; const n = names[m[4]] || m[4]; count[n] = (count[n] || 0) + 1; bytes += m.length;
        if (m[1] === 0x7d && m[4] === 0x41) rtt.push(performance.now() - pingAt);
        else if (m[4] === 0x50) { if (m[7] & 1) log("track", m[6] + 1, "flags", m[7], String.fromCharCode(...m.slice(11, -1))); }
        else log(n, m.slice(5, -1).join(" "));
        dev.feed(m);
    }
});
setInterval(() => { dev.tick(); while (out.length) io.stdin.write(out.shift() + "\n"); }, 16);
function end() { globalThis.onUnload(); while (out.length) io.stdin.write(out.shift() + "\n"); rtt.sort((a, b) => a - b);
    log("counts", JSON.stringify(count), "bytes", bytes, "round trip ms: median", rtt[rtt.length >> 1]?.toFixed(1), "max", rtt.at(-1)?.toFixed(1), "of", rtt.length);
    console.log(dev.shot()); setTimeout(() => { io.kill(); process.exit(); }, 300); }
createInterface({ input: process.stdin }).on("line", (l) => {
    const [c, n] = l.split(" ");
    if (c === "cc") { dev.in(0xb0, +n, 127); dev.in(0xb0, +n, 0); log("pressed cc", n); }
    if (c === "pad") { dev.in(0x90, +n, 100); setTimeout(() => dev.in(0x80, +n, 0), 200); log("pad", n); }
    if (c === "shot") console.log(dev.shot());
    if (c === "quit") end();
});
setTimeout(end, 1000 * (process.argv[3] || 40));
