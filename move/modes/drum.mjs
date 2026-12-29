/* The left 16 pads are drums; the picked one is what steps and knobs show. */
export const drumAt = (p) => (p & 7) < 4 ? (p >> 3) * 4 + (p & 7) : -1;
export const drum = {
    name: "DRUM",
    notes(e, p) { const d = drumAt(p), n = e.m.drum.base + d; return d < 0 || n > 127 ? [] : [n]; },
    light(e, p, s) {
        const { m, C } = e, d = drumAt(p), [n] = this.notes(e, p); if (n === undefined) return C.Black;
        const f = m.drum.pads[d], lit = e.holding() ? m.heldDrums.step === e.steps()[0] && m.heldDrums.on[d] : n === m.drum.lane;
        return lit ? C.White : s.down.includes(n) || m.sounding.includes(n) ? C.NeonGreen : f & 2 ? s.col : f & 1 ? C.DarkGrey : C.Black;
    },
    press(e, p, [n], v) {
        if (e.holding()) { e.ui.used = true; e.link.cmd(e.T.PITCH, [2, n, v, ...e.steps()]); }
        else if (n !== e.m.drum.lane) { e.flushKnobs(); e.link.cmd(e.T.LANE, [n]); }
    },
    arrows(e, d) { const b = e.m.drum.base + d * 16; if (b >= 0 && b <= 112) { e.releaseAll(); e.link.cmd(e.T.PAD_BASE, [b]); e.toast("PADS FROM " + e.noteName(b)); } },
};
