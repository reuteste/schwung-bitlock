import { Bitlock, DEMOS } from "./model.mjs";
const app = new Bitlock(); window.app = app;
const NS = "http://www.w3.org/2000/svg", svg = document.getElementById("panel");
const el = (t, a, p = svg) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); p.appendChild(e); return e; };
const PX = 222, PW = 556, CW = 63.4, CH = 42, G = 7, row = (r) => 135 + r * 49, col = (c) => PX + c * (CW + G) + CW / 2;
const S = {}; // name -> {g, lit(color)}
const LATCH = /^(step|shift|delete|copy|loop|mute)/;
el("rect", { x: 2, y: 2, width: 916, height: 385, rx: 10, fill: "#1b1b1b", stroke: "#3a3a3a", "stroke-width": 2 });
el("rect", { x: 22, y: 22, width: 142, height: 75, fill: "#000" });
function ctl(name, title) { const g = el("g", { class: "ctl", "data-n": name, tabindex: -1 }); el("title", {}, g).textContent = title || name; S[name] = { g, lit() {} }; return g; }
function round(name, x, y, r, text, title) {
    const g = ctl(name, title), c = el("circle", { cx: x, cy: y, r, fill: "#2b2b2b", stroke: "#3a3a3a", "stroke-width": 1.5 }, g);
    el("circle", { class: "ring", cx: x, cy: y, r: r + 3.5 }, g);
    const t = text && el("text", { x, y: y + 3.4, "text-anchor": "middle", "font-size": text.length > 5 ? 8.2 : text.length > 1 ? 9.5 : 13, fill: "#bbb" }, g); if (t) t.textContent = text;
    S[name].lit = (v) => { c.setAttribute("stroke", v && v !== "#777777" ? v : "#3a3a3a"); if (t) t.setAttribute("fill", v ? (v === "#777777" ? "#bbb" : v) : "#555"); };
}
function knob(name, x, y, r, title) {
    const g = ctl(name, title); el("circle", { cx: x, cy: y, r: r + 6, fill: "transparent" }, g);
    el("circle", { cx: x, cy: y, r, fill: "#2e2e2e", stroke: "#4a4a4a" }, g); el("circle", { class: "ring", cx: x, cy: y, r: r + 4 }, g);
    S[name].line = el("line", { x1: x, y1: y - r * .35, x2: x, y2: y - r * .85, stroke: "#aaa", "stroke-width": 2 }, g); S[name].c = [x, y]; S[name].a = 0;
}
for (let i = 0; i < 8; i++) knob("knob" + (i + 1), col(i), 60, 15, "Knob " + (i + 1) + ": drag up/down or scroll");
knob("volume", 874, 60, 19, "Volume"); knob("jog", 93, 159, 32, "Jog wheel: scroll to turn, click to press");
round("back", 71, 233, 17, "Back"); round("menu", 115, 233, 17, "Menu");
round("play", 71, 337, 16, "Play"); round("rec", 115, 337, 16, "Rec");
[["capture", "Capt"], ["sample", "Samp"], ["loop", "Loop"], ["mute", "Mute"], ["delete", "Delete"], ["copy", "Copy"], ["undo", "Undo"], ["shift", "Shift"]].forEach(([n, t], i) => round(n, i % 2 ? 874 : 818, row(i >> 1), 18, t));
[["up", 0, -1, "+"], ["down", 0, 1, "−"], ["left", -1, 0, "‹"], ["right", 1, 0, "›"]].forEach(([n, x, y, t]) => round(n, 846 + x * 26, 341 + y * 14, 11, t));
for (let r = 0; r < 4; r++) {
    const g = ctl("track" + (r + 1), "Track button " + (r + 1)); el("rect", { x: 185, y: row(r) - 21, width: 20, height: 42, rx: 8, fill: "#2b2b2b" }, g);
    const b = el("rect", { x: 192, y: row(r) - 14, width: 6, height: 28, rx: 3 }, g); el("rect", { class: "ring", x: 183, y: row(r) - 23, width: 24, height: 46, rx: 10 }, g);
    S["track" + (r + 1)].lit = (v) => b.setAttribute("fill", v);
    for (let c = 0; c < 8; c++) { const n = `pad${r}_${c}`, p = ctl(n, "Pad"), q = el("rect", { x: col(c) - CW / 2, y: row(r) - 21, width: CW, height: CH, rx: 3 }, p); el("rect", { class: "ring", x: col(c) - CW / 2 + 1, y: row(r) - 20, width: CW - 2, height: CH - 2, rx: 3 }, p); S[n].lit = (v) => q.setAttribute("fill", v); }
}
for (let i = 0; i < 16; i++) {
    const n = "step" + (i + 1), x = PX + (PW / 16) * (i + .5), g = ctl(n, "Step " + (i + 1)); el("rect", { x: x - 17, y: 318, width: 34, height: 44, fill: "transparent" }, g);
    const c = el("circle", { cx: x, cy: 337, r: 12, stroke: "#4a4a4a" }, g); el("circle", { class: "ring", cx: x, cy: 337, r: 15.5 }, g);
    el("text", { x, y: 364, "text-anchor": "middle", "font-size": 9, fill: i % 4 ? "#777" : "#ccc" }, g).textContent = i + 1; S[n].lit = (v) => c.setAttribute("fill", v);
}
/* ---- pointer: short click = tap, long press = keeps held until clicked again */
const latched = new Set(); let cur = null;
function let_go(n) { latched.delete(n); app.release(n); }
svg.addEventListener("pointerdown", (e) => {
    const g = e.target.closest(".ctl"); if (!g || demo) { if (demo) stopDemo(); return; }
    e.preventDefault(); const n = g.dataset.n;
    if (latched.has(n)) { app.long = true; let_go(n); app.long = false; return; }
    cur = { n, y: e.clientY, t: performance.now(), moved: false }; try { svg.setPointerCapture(e.pointerId); } catch {} app.press(n);
});
svg.addEventListener("pointermove", (e) => {
    if (!cur || !/^(knob|jog)/.test(cur.n)) return; const d = cur.y - e.clientY; if (cur.n === "jog") { if (Math.abs(d) > 14) { cur.y = e.clientY; spin("jog", Math.sign(d) * .05); app.turn("jog", d); } return; }
    if (d) { cur.y = e.clientY; spin(cur.n, d / 160); app.turn(cur.n, d / 160); }
});
const up = () => { if (!cur) return; const { n, t } = cur; cur = null; if (LATCH.test(n) && performance.now() - t > 280) latched.add(n); else app.release(n); };
svg.addEventListener("pointerup", up); svg.addEventListener("pointercancel", up);
let wheelT = {}, wacc = 0;
svg.addEventListener("wheel", (e) => {
    const g = e.target.closest(".ctl"); const n = g && g.dataset.n; if (!n || !/^(knob|jog)/.test(n)) return; e.preventDefault(); if (demo) return;
    if (n === "jog") { wacc += -e.deltaY; if (Math.abs(wacc) > 30) { app.turn("jog", wacc); spin("jog", Math.sign(wacc) * .05); wacc = 0; } return; }
    if (!wheelT[n]) app.press(n); clearTimeout(wheelT[n]); const d = Math.max(-.04, Math.min(.04, -e.deltaY / 900)); app.turn(n, d); spin(n, d);
    wheelT[n] = setTimeout(() => { wheelT[n] = 0; app.release(n); }, 700);
}, { passive: false });
function spin(n, d) { const s = S[n]; s.a += d * 270; s.line.setAttribute("transform", `rotate(${s.a} ${s.c[0]} ${s.c[1]})`); }
/* ---- computer keyboard: really held */
const KEY = { ShiftLeft: "shift", ShiftRight: "shift", Backspace: "delete", KeyC: "copy", KeyL: "loop", KeyM: "mute", KeyN: "menu", Space: "play", ArrowLeft: "left", ArrowRight: "right", KeyZ: "undo", Escape: "back" };
for (let i = 0; i < 8; i++) { KEY["Digit" + (i + 1)] = "step" + (i + 1); KEY["Key" + "QWERTYUI"[i]] = "step" + (i + 9); }
const down = {};
addEventListener("keydown", (e) => { const n = KEY[e.code]; if (!n || e.metaKey || e.ctrlKey || /INPUT|BUTTON/.test(e.target.tagName) && e.code === "Space") return; e.preventDefault(); if (e.repeat || demo) return; if (n === "back" && latched.size) { [...latched].forEach((x) => { app.long = true; let_go(x); app.long = false; }); return; } down[n] = performance.now(); app.press(n); });
addEventListener("keyup", (e) => { const n = KEY[e.code]; if (!n || !down[n]) return; app.long = performance.now() - down[n] > 280; delete down[n]; app.release(n); app.long = false; });
/* ---- demos */
let demo = null; const say = document.getElementById("say"), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function stopDemo() { demo = null; [...app.held].forEach((n) => app.release(n)); say.textContent = "Demonstration stopped. The panel is yours."; mark(); }
export async function play(d, speed = 1) {
    const my = demo = {}; latched.clear(); const opt = app.opt; app.reset(); app.opt = opt; mark(d.id);
    for (const [text, acts] of d.run) {
        if (text) say.textContent = text;
        await sleep(700 * speed);
        for (const a of acts) {
            if (demo !== my) return; const [v, n, x] = a.split(" ");
            if (v === "w") await sleep(+n * speed);
            if (v === "p") { app.press(n); await sleep(350 * speed); }
            if (v === "r") { app.long = true; app.release(n); app.long = false; await sleep(200 * speed); }
            if (v === "tap") { app.press(n); await sleep(220 * speed); if (demo !== my) return; app.release(n); await sleep(350 * speed); }
            if (v === "t") for (let i = 0; i < 25; i++) { if (demo !== my) return; app.turn(n, +x / 25); spin(n, +x / 25); await sleep(40 * speed); }
        }
        await sleep(1100 * speed); if (demo !== my) return;
    }
    demo = null; mark(); say.textContent = "Done. Carry on from here, or press Reset.";
}
window.play = play; window.DEMOS = DEMOS;
const list = document.getElementById("demos");
for (const d of DEMOS) { const b = document.createElement("button"); b.dataset.id = d.id; b.innerHTML = `<b></b><span></span>`; b.children[0].textContent = d.title; b.children[1].textContent = d.how; b.onclick = () => { b.blur(); play(d); }; list.appendChild(b); }
function mark(id) { for (const b of list.children) b.classList.toggle("on", b.dataset.id === id); }
document.querySelectorAll("input[type=radio]").forEach((r) => r.addEventListener("change", () => { app.opt[r.name] = r.value; r.blur(); }));
document.getElementById("reset").onclick = (e) => { e.target.blur(); demo = null; latched.clear(); const o = app.opt; app.reset(); app.opt = o; mark(); say.textContent = "Reset."; };
/* ---- draw */
const buf = new Uint8Array(128 * 64), cs = [...document.querySelectorAll("canvas")].map((c) => c.getContext("2d")), img = new ImageData(128, 64);
const ctx = { fillRect(x, y, w, h, c) { x |= 0; y |= 0; for (let j = Math.max(0, y); j < Math.min(64, y + h); j++) for (let i = Math.max(0, x); i < Math.min(128, x + w); i++) buf[j * 128 + i] = c ? 1 : 0; } };
let lastT = performance.now();
function frame(now) {
    app.tick(Math.min(100, now - lastT)); lastT = now;
    const l = app.leds(); for (const n in S) { S[n].lit(l[n]); S[n].g.classList.toggle("held", app.held.has(n)); }
    app.draw(ctx); for (let i = 0; i < buf.length; i++) { const v = buf[i] ? 240 : 6; img.data.set([v, v, v, 255], i * 4); } for (const c of cs) c.putImageData(img, 0, 0);
}
setInterval(() => frame(performance.now()), 33);
