// The real Java Link against the real Move Link, over a wire that can lose messages.
import assert from "node:assert"; import { spawn } from "node:child_process"; import { createInterface } from "node:readline";
import { Link, T, packetize } from "../move/link.mjs";
const J = spawn("java", ["-cp", process.argv[2], "Harness"], { stdio: ["pipe", "pipe", "inherit"] });
const lines = createInterface({ input: J.stdout })[Symbol.asyncIterator]();
const hex = (b) => Buffer.from(b).toString("hex");
let now, link, got, cmds, lose, cut, jam, rx, statuses, seed = 7;
const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
async function java(s) { J.stdin.write(s + "\n"); for (;;) { const { value: l } = await lines.next(); if (l === ".") return; const [k, v] = l.split(" ");
    if (k === "m") { const b = [...Buffer.from(v, "hex")]; rx.push([now, b.length]); if (cut || rnd() < lose) continue; for (let i = 0; i < b.length; i += 3) link.feed([b[i], b[i + 1] ?? 0, b[i + 2] ?? 0]); }
    if (k === "c") cmds.push(l.slice(2)); } }
let out = [];
const unpack = (p) => { const b = []; for (let i = 0; i < p.length; i += 4) b.push(...p.slice(i + 1, i + 1 + (p[i] === 4 ? 3 : p[i] - 4))); return b; };
async function run(ms) { for (const end = now + ms; now < end;) { now += 10; link.tick(now); for (const p of out.splice(0)) if (!cut) await java("m " + hex(unpack(p))); await java("t " + now); } }
async function start(o = {}) { now = 0; got = {}; cmds = []; rx = []; statuses = []; out = []; lose = o.lose || 0; cut = false; jam = false;
    link = new Link((p) => { if (jam) return false; out.push(p); return true; }, (t, i, d) => { got[t + ":" + i] = hex(d); }, (s) => statuses.push(s));
    await java("restart"); for (let i = 0; i < 16; i++) await set(T.TRACK, i, [1, 2, 3, 4, ...Buffer.from("TRACK " + i)]); }
const want = {}; const set = async (t, i, d) => { want[t + ":" + i] = hex(d); await java(`s ${t} ${i} ${hex(d)}`); };
const ok = async (n, f) => { await f(); console.log("ok  " + n); };
await ok("packets have the right types", () => { assert.deepEqual(packetize([0xf0, 1, 0xf7]), [7, 0xf0, 1, 0xf7]); assert.deepEqual(packetize([0xf0, 1, 2, 0xf7]), [4, 0xf0, 1, 2, 5, 0xf7, 0, 0]); assert.deepEqual(packetize([0xf0, 1, 2, 3, 0xf7]), [4, 0xf0, 1, 2, 6, 3, 0xf7, 0]); });
await ok("connects and mirrors everything", async () => { await start(); await run(1500); assert.equal(link.status, "ready"); assert.deepEqual(got, want); });
await ok("small change arrives within 20 ms", async () => { await set(T.TRACK, 3, [9]); await run(20); assert.equal(got["80:3"], "09"); });
await ok("commands arrive once, in order", async () => { link.cmd(T.SELECT, [5]); link.cmd(T.PLAY, [1]); await run(30); assert.deepEqual(cmds, ["16 [5]", "17 [1]"]); });
await ok("rate stays under 11.7 bytes/ms", async () => { rx.length = 0; for (let k = 0; k < 60; k++) { for (let i = 0; i < 16; i++) await set(T.TRACK, i, Array(140).fill((k + i) % 100)); await run(10); } await run(400); for (let a = 0; a < rx.length; a++) { let n = 0; for (let b = a; b < rx.length && rx[b][0] < rx[a][0] + 100; b++) n += rx[b][1]; assert(n <= 100 * 11.7 + 158, `${n} bytes in 100 ms`); } assert.deepEqual(got, want); });
await ok("recovers with 20% of messages lost", async () => { await start({ lose: .2 }); for (let k = 0; k < 200; k++) { await set(T.TRACK, k % 16, [k % 100, 1]); await run(25); } lose = 0; await run(2500); assert.equal(link.status, "ready"); assert.deepEqual(got, want); assert(link.resyncs > 0); });
await ok("last message lost is noticed", async () => { await start(); await run(1500); lose = 1; await set(T.TRACK, 0, [77]); await run(20); lose = 0; await run(1600); assert.equal(got["80:0"], "4d"); });
await ok("cable pulled and replugged", async () => { cut = true; await run(6000); assert.equal(link.status, "waiting"); assert.equal(link.cmd(T.PLAY, [1]), false); await set(T.TRACK, 1, [55]); cut = false; await run(1500); assert.equal(link.status, "ready"); assert.deepEqual(got, want); assert.equal(cmds.length, 0); });
await ok("Bitwig restarted", async () => { for (const k in want) delete want[k]; await java("restart"); await set(T.TRACK, 2, [42]); got = {}; await run(1500); assert.equal(link.status, "ready"); assert.deepEqual(got, want); });
await ok("Bitwig closed", async () => { await java("close"); assert.equal(link.status, "waiting"); });
await ok("full buffer on Move loses nothing", async () => { await start(); await run(1500); jam = true; link.cmd(T.SELECT, [1]); link.cmd(T.SELECT, [2]); await run(100); jam = false; await run(30); assert.deepEqual(cmds, ["16 [1]", "16 [2]"]); });
await ok("other SysEx and broken messages ignored", () => { const g = JSON.stringify(got); for (const b of [[0xf0, 0, 0x21, 0x1d, 1, 0xf7], [0xf0, 0x7d, 0x42, 0x90, 1, 2], [0xf7], [0xf0, 0x7d, 0xf7]]) link.feed(b); assert.equal(JSON.stringify(got), g); assert.equal(link.status, "ready"); });
J.stdin.end();
