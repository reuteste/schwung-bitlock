/* Movement: voices that drift, notches that wander, lines that are shifted, and the modulators */
import { TOP, BOT, MID, TAU, clamp, frac, noise } from "../canvas.mjs";
import { filterCurve } from "./filters.mjs"; import { vibrato } from "./synths.mjs";
const R = Math.round, pick = (v, n) => Math.round(v * (n - 1)), step = (i) => noise(i + 5) * 2 - 1;
/* sine, triangle, square, up, down, random, smooth random; p counts whole cycles */
const SEVEN = [(p) => Math.sin(p * TAU), (p) => { const q = frac(p); return q < .25 ? q * 4 : q < .75 ? 2 - q * 4 : q * 4 - 4; }, (p) => frac(p) < .5 ? 1 : -1, (p) => 2 * frac(p) - 1, (p) => 1 - 2 * frac(p), (p) => step(Math.floor(p)),
    (p) => { const i = Math.floor(p), q = p - i; return step(i) + (step(i + 1) - step(i)) * (1 - Math.cos(q * Math.PI)) / 2; }];

/* the dry sound is the dotted line, the voices drift around it */
const voices = (s, v) => { const n = [1, 3, 5, 2][pick(v.mode, 4)], f = 1 + v.speed * 5; for (let i = 0; i < n; i++) s.curve(0, 127, (u) => MID + (n > 1 ? (i / (n - 1) - .5) * (4 + v.width * 16) : 0) + Math.sin(u * TAU * f + i * 1.9) * (1 + v.depth * 5)); if (!s.ghost) s.dots(0, 23, 128, 3); };
const chorus = (s, v) => { const f = 1 + v.rate * 5, y = (d) => (u) => 14 + v.delay * 14 - Math.sin(u * TAU * f + d) * (.5 + v.depth * 8); s.curve(0, 127, y(0)); if (s.ghost) return; s.dotted(0, 127, y(v.phase * TAU)); s.rect(0, 11, 128, 1); };
/* notches standing close: a comb. The dotted line shows how far the sweep carries it */
const comb = (s, v) => {
    const fb = v.fb * .85, n = 2 + (1 - (v.color ?? .5)) * 7, y = (o) => (u) => { const c = Math.cos((u * n + o) * TAU + (v.neg > .5 ? Math.PI : 0)); return BOT - 25 * ((1 + c) / 2) ** (.5 + fb * 3) * (.55 + .45 * (v.mix ?? 1)) - 1; };
    s.curve(0, 127, y(0), BOT); if (!s.ghost && v.depth > .04) s.dotted(0, 127, y(v.depth * .5));
};
const notches = (count) => (s, v) => {
    const n = count(v), y = (o) => (u) => { let q = 1; for (let i = 0; i < n; i++) { const d = (u - (i + .3 + v.freq + o) / (n + .3)) * n * (3 + v.fb * 6); q *= 1 - (.4 + v.mix * .6) * Math.exp(-d * d); } return BOT - q * 25; };
    s.curve(0, 127, y(0), BOT); if (s.ghost) return; const l = v.left === undefined ? -v.depth * .5 : (v.left - .5) * 2; if (Math.abs(l) > .03) s.dotted(0, 127, y(l));
};
/* loud and quiet: everything between the two outlines sounds */
function wobble(s, amp, fast) {
    s.curve(0, 127, (u) => MID - 13 * amp(u)); s.curve(0, 127, (u) => MID + 13 * amp(u)); if (s.ghost) return;
    for (let x = 0; x < 128; x++) { const h = 13 * amp(x / 127) * (fast ? Math.abs(Math.sin(x / 127 * TAU * fast)) : 1); s.grey(x, MID - h, MID + h, !!fast); }
}
const tremolo = (s, v) => { const w = SEVEN[pick(v.wave, 7)], f = 1 + v.rate * 9; wobble(s, (u) => 1 - v.depth * (1 - w(u * f)) / 2); };
const audioMod = (s, v) => { const k = 2 ** ((v.curve - .5) * 4); wobble(s, (u) => clamp(.25 + v.gain, .2, 1) * (1 - v.depth * (1 - ((1 + Math.sin(u * TAU * 3)) / 2) ** k)), 22); };
const follower = (s, v) => {
    filterCurve(s, 0, 72, ["L2", "L4", "B2", "B2", "H2", "H4"][pick(v.type, 6)], v.freq, v.reso); const a = .03 + v.a * .35, r = .05 + v.r * .5;
    s.curve(80, 127, (u) => BOT - 25 * (v.on < .5 ? 0 : u < .1 ? 0 : u < .1 + a ? (u - .1) / a : Math.exp(-(u - .1 - a) / r)), BOT); if (!s.ghost) s.vdots(76);
};
/* the horn from above, and what turning does to a note: nearer is louder and higher */
function rotary(s, v) {
    const f = 1 + v.speed * 5, y = (u) => MID - Math.sin((u * 14 + Math.sin(u * TAU * f) * v.time * .8) * TAU) * 12 * (1 - v.amp * (1 - Math.cos(u * TAU * f)) / 2); s.curve(48, 127, y); if (s.ghost) return;
    s.ring(22, 23.5, 13.5, 2); for (const k of [1, -1]) { const a = -.6, X = (r, d) => 22 + k * r * Math.cos(a + d), Y = (r, d) => 23.5 + k * r * Math.sin(a + d); s.line(X(2, 0), Y(2, 0), X(12, -.35), Y(12, -.35)); s.line(X(2, 0), Y(2, 0), X(12, .35), Y(12, .35)); s.line(X(12, -.35), Y(12, -.35), X(12, .35), Y(12, .35)); }
    s.disc(22, 23.5, 2); const n = R(2 + v.speed * 14); for (const k of [0, Math.PI]) for (let i = 0; i < n; i++) s.px(22 + 10 * Math.cos(k + i * .09), 23.5 + 10 * Math.sin(k + i * .09)); s.vdots(42);
}
/* two waves multiplied; the dots are the sound that comes in */
function ring(s, v) {
    const f = 3 + v.freq * 22, m = v.mix ?? 1, a = 13 * (v.gain === undefined ? 1 : clamp(.4 + v.gain * .6, 0, 1)), on = (u) => v.thr === undefined || Math.abs(Math.cos(u * TAU)) > v.thr * .9;
    s.curve(0, 127, (u) => { const x = Math.sin(u * TAU * 2); return MID - (x * (1 - m) + (on(u) ? x * Math.sin(u * TAU * f) : 0) * m * a / 13) * 12; }, v.thr === undefined ? null : MID); if (!s.ghost) s.dotted(0, 127, (u) => MID - Math.sin(u * TAU * 2) * 12);
}
/* the overtones of a note: dotted where they were, solid where they go. Shifting keeps their distance, changing the pitch does not */
function lines(s, to, mix = 1, again = 0) {
    for (let i = 1; i <= 8; i++) {
        const h = 26 - i * 2.4, x = i * 13; if (!s.ghost) s.vdots(x, BOT - h, h, 2);
        for (let k = 0, X = x, g = 1; k < 4 && g > .12; k++, g *= again) { X = to(X); const l = R(h * g * (.3 + mix * .7)); if (X < 1 || X > 126) break; if (s.ghost) s.dots(X - 1, BOT - l, 3); else { s.rect(X, BOT - l, 1, l + 1); if (!k) s.rect(X - 1, BOT - l, 3, 2); } }
    }
    if (!s.ghost) s.dots(0, BOT, 128, 2);
}
const shift = (s, v) => { const d = (v.shift - .5) * 2 * (8 + v.range * 40); lines(s, (x) => x + d, v.mix, v.fb === undefined ? 0 : v.fb * .9); };
const pitch = (s, v) => { const k = 2 ** ((v.pitch - .5) * 2); lines(s, (x) => x * k, v.mix); };
const between = (s, v) => { const lo = v.lo * .8, hi = .2 + v.hi * .8; s.curve(0, 127, (u) => BOT - 25 / (1 + Math.exp((lo - u) * 30)) / (1 + Math.exp((u - hi) * 30)), BOT); };

/* how many cycles fit a bar for 32/1 ... 1/64; dotted and triplets after that */
const cycles = (sync, rate, tempo) => { const k = pick(sync, 4); return k ? clamp(2 ** (pick(tempo, 12) - 5) * [1, 1, 2 / 3, 1.5][k], .25, 40) : 1 + rate * 9; };
const lfo = (s, v) => {
    const w = SEVEN[pick(v.shape, 7)], one = v.bi < .5, n = cycles(v.sync, v.rate, v.tempo), base = one ? BOT : MID; s.curve(0, 127, (u) => base - (one ? (w(u * n + v.phase + 9) + 1) * 13 : w(u * n + v.phase + 9) * 13) * v.depth, base);
    if (!s.ghost) { for (let i = 1; i < 4; i++) s.vdots(i * 32, TOP, 28, 4); s.dots(0, base, 128); }
};
/* the steps themselves are on their own pages: here only how many there are, and how sharply they change */
const stairs = (s, v) => { const n = 1 + pick(v.steps, 16), soft = 1 - v.speed; s.curve(0, 127, (u) => { const p = u * n, i = Math.min(n - 1, Math.floor(p)), q = p - i, a = (i ? step(i - 1) : step(n - 1)), b = step(i), k = Math.min(1, q / (.02 + soft)); return MID - (a + (b - a) * k) * 11 * (v.mix * .7 + .3); }, MID); if (!s.ghost) for (let i = 1; i < n; i++) s.vdots(i * 128 / n, TOP, 28, 4); };
const LFO = (n) => ({ on: "LFO MOD", at: { shape: `LFO${n} Shape`, bi: `LFO${n} Bipolar`, phase: "Phase", depth: "Depth", sync: `LFO${n} Sync Option`, rate: "Rate", tempo: `LFO${n} Temposync` }, draw: lfo });
export default [
    { on: "Chorus+", at: { width: "Bal/Width", speed: "Speed", depth: "Depth", mode: "Mode" }, draw: voices }, { on: "Chorus", at: { delay: "Delay", rate: "LFO Rate", depth: "LFO %", phase: "LFO Phase" }, draw: chorus },
    { on: "Flanger+", at: { color: "Color", fb: "Feedback", depth: "Depth", mix: "Mix" }, draw: comb }, { on: "Flanger", at: { color: "Delay", neg: "Neg FB", fb: "FB", depth: "LFO %" }, draw: (s, v) => comb(s, { ...v, color: 1 - v.color }) },
    { on: "Phaser+", at: { freq: "Freq", fb: "Feedback", depth: "Depth", mode: "Mode", mix: "Mix" }, draw: notches((v) => 2 + pick(v.mode, 4)) }, { on: "Phaser", at: { freq: "Freq", poles: "Poles", fb: "Feedback", left: "Left ?", mix: "Mix" }, draw: notches((v) => 1 + R(v.poles * 9)) },
    { on: "Phaser", at: { rate: "Rate", shape: "Tilt", delay: "Delay", fade: "Fade-in", amount: "Amount" }, draw: vibrato }, { on: "Tremolo", at: { rate: "Rate", wave: "Wave", depth: "Depth" }, draw: tremolo },
    { on: "Rotary", at: { speed: "Speed", time: "Time Mod", amp: "Amp Mod" }, draw: rotary }, { on: "Ring-Mod", at: { freq: "Frequency", gain: "RM Gain", mix: "Mix" }, draw: ring }, { on: "Treemonster", at: { freq: "Pitch", thr: "Threshold", mix: "Mix" }, draw: ring },
    { on: "Freq Shifter+", at: { shift: "Shift", range: "Range", fb: "Feedback", mix: "Mix" }, draw: shift }, { on: "Freq Shifter", at: { shift: "Shift", range: "Range", mix: "Mix" }, draw: shift }, { on: "Freq Shifter+", at: { lo: "Lo Cut", hi: "Hi Cut" }, draw: between }, { on: "Pitch Shifter", at: { pitch: "Pitch", mix: "Mix" }, draw: pitch },
    { on: "Audio MOD", at: { gain: "Gain", depth: "Depth", curve: "Curve" }, draw: audioMod }, { on: "Audio MOD", at: { type: "Filter Type", freq: "Cutoff", reso: "Reso", on: "Env Follow", a: "Attack", r: "Rel." }, draw: follower },
    LFO(1), LFO(2), { on: "Step MOD", at: { steps: "Steps", speed: "Speed", mix: "Mix" }, draw: stairs },
];
