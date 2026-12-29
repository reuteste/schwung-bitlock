/* Move's end of the link. No Schwung calls in here: the caller supplies send(packets) -> bool. */
export const VERSION = 12;
export const T = { HELLO: 1, PING: 2, RESYNC: 3, BYE: 4, SELECT: 0x10, PLAY: 0x11, HOLD: 0x12, TRIG: 0x13, FIELD: 0x14, LOCK: 0x15, KNOB: 0x16, PAGE_CMD: 0x17,
    LENGTH: 0x18, PITCH: 0x19, CLEAR_LOCKS: 0x1a, COPY: 0x1b, PASTE: 0x1c, UNDO: 0x1d, MUTE: 0x1e, FILL: 0x1f, LAUNCH: 0x20, COPY_PATTERN: 0x21, CLEAR_PATTERN: 0x22, LANE: 0x23, PAD_BASE: 0x24,
    REC: 0x25, PLAYED: 0x26, KNOB_REC: 0x27, KNOB_FREE: 0x28, MORPH: 0x29, SCENE_SET: 0x2a, SCENE_CLEAR: 0x2b, GENERATE: 0x2c, SETTING: 0x2d,
    ENTER: 0x2e, LEAVE: 0x2f, DEVICE: 0x30, BROWSE: 0x31, BROWSER_CMD: 0x32, NEW_TRACK: 0x33, MIX_SHOW: 0x34, MIX_SET: 0x35, MIX_SWITCH: 0x36, QUANTIZE: 0x37, DOUBLE: 0x38, TAKE: 0x39, CHORD: 0x3a, RHYTHM: 0x3b, HAND: 0x3c, OWN_CHORD: 0x3d, STEP_MUTE: 0x3e, TAP: 0x3f, FREE_KNOB: 0x70, SEARCH: 0x71, LOOP: 0x72, LET_GO: 0x73, FOLD: 0x74, CLIP_ROWS: 0x75, CLIP_CMD: 0x76, WINDOW: 0x77, TRANSPOSE: 0x78, ARRANGE: 0x79, LEARN: 0x7a, LINE: 0x7b,
    WELCOME: 0x40, PONG: 0x41, WHO: 0x42, CLOSED: 0x43, TRACK: 0x50, TRANSPORT: 0x51, NOTES: 0x52,
    CLIP: 0x53, STEPS: 0x54, HEAD: 0x55, PAGE: 0x56, PARAM: 0x57, OPTIONS: 0x58, LOCKED_AT: 0x59, HELD: 0x5a, HELD_LOCKS: 0x5b, LIVE: 0x5c, LOOPS: 0x5d, PATTERNS: 0x5e, DRUMS: 0x5f, HELD_DRUMS: 0x60, MODE: 0x61, SCENES: 0x62, RACK: 0x63, BROWSER: 0x64, MIXER: 0x65, VALUE: 0x66, INSIDE: 0x67, METER: 0x68, TUNER: 0x69, SLICES: 0x6a, TRIGGERS: 0x6b, CHORDS: 0x6c, STEMS: 0x6d, CLIPS: 0x6e, SYNCED: 0x6f };
/* numbers of the settings, as in Setup.java */
export const V = { ABSOLUTE: 0, FREE: 1, REPLACE: 2, TAKES: 3, SWING: 4, SWING_AMOUNT: 5, SWING_RATE: 6, ACCENT: 7, ACCENT_RATE: 8, FIXED: 9, TEMPO: 10, CLICK: 11, CLICK_VOLUME: 12, ROOT: 13, SCALE: 14, IN_KEY: 15, LAUNCH: 16, MODE: 17, STILL: 18, NO_LEVELS: 19, SWITCHES: 20, SETS: 21, SCALE_NOTES: 25, SCALE_COUNT: 26, PLAY_FROM: 27, LAUNCH_ALL: 28,
    ARP: 29, ARP_RATE: 30, ARP_OCT: 31, ARP_GATE: 32, LATCH: 33, ARP_HUMAN: 34, ARP_PRESS: 35, NO_PRESSURE: 36, LOOP_LENGTH: 37, LOOP_AFTER: 38, COUNT_IN: 39, FADER: 40, CLIP_START: 41, CLIP_LENGTH: 42, CLIP_PLAY: 43, CLIP_LOOP: 44, CLIP_GRID: 45 };
const HEAD = [0x7d, 0x42, 0x4c], MAX = 400, QUEUE = 128;   /* a shape over 64 steps is up to 64 messages */

/* flat 4-byte USB-MIDI packets, as move_midi_external_send takes them */
export function packetize(b) {
    const out = [];
    for (let i = 0; i < b.length; i += 3) {
        const n = Math.min(3, b.length - i), last = i + 3 >= b.length;
        out.push(last ? 4 + n : 4, b[i], n > 1 ? b[i + 1] : 0, n > 2 ? b[i + 2] : 0);
    }
    return out;
}

export class Link {
    constructor(send, onState, onStatus) {
        Object.assign(this, { send, onState, onStatus, status: "waiting", queue: [], offs: [], asm: null, now: 0, seq: 127,
            helloAt: -1e9, pingAt: 0, pongAt: 0, resyncAt: -1e9, rtt: -1, resyncs: 0,
            session: 1 + Math.floor(Math.random() * 16000) });
    }
    set(s) { if (s !== this.status) { this.status = s; this.onStatus(s); } }
    get up() { return this.status === "syncing" || this.status === "ready"; }
    put(type, data = []) { if (this.queue.length < QUEUE) this.queue.push(packetize([0xf0, ...HEAD, type, ...data, 0xf7])); }
    /* user actions are dropped while disconnected, so nothing old fires after a reconnect */
    cmd(type, data) { if (!this.up) return false; this.put(type, data); return true; }
    /* a refused note-off is kept and retried, and always goes out before the next note-on */
    note(on, n, v) {
        if (!on) { this.offs.push(n); this.flushOffs(); return true; }
        return this.up && this.flushOffs() && this.send([0x29, 0x90, n, v]);
    }
    /* how hard a pad is pressed: what is lost is made good by the next one */
    press(n, v) { return this.up && this.send([0x2a, 0xa0, n, v]); }
    flushOffs() { while (this.offs.length) { if (!this.send([0x28, 0x80, this.offs[0], 0])) return false; this.offs.shift(); } return true; }
    hello() { this.queue.length = 0; this.helloAt = this.now; this.put(T.HELLO, [VERSION, this.session >> 7, this.session & 127]); }
    resync() { if (this.now - this.resyncAt < 300) return; this.resyncAt = this.now; this.resyncs++; this.put(T.RESYNC); }
    close() { this.queue.length = 0; if (this.up) { this.put(T.BYE); this.flush(); } this.set("waiting"); }
    flush() { this.flushOffs(); while (this.queue.length && this.send(this.queue[0])) this.queue.shift(); }
    tick(now) {
        this.now = now;
        if (this.up && now - this.pongAt > 4000) this.set("waiting");
        if (this.up) { if (now - this.pingAt >= 1000) { this.pingAt = now; this.put(T.PING); } }
        else if (now - this.helloAt >= 1000) this.hello();
        this.flush();
    }
    /* three bytes at a time, packet type already stripped by the host */
    feed(bytes) {
        for (const b of bytes) {
            if (b === 0xf0) this.asm = [];
            else if (this.asm === null || b >= 0xf8) continue;
            else if (b === 0xf7) { const m = this.asm; this.asm = null; this.message(m); return; }
            else if (b >= 0x80 || this.asm.length >= MAX) this.asm = null;
            else this.asm.push(b);
        }
    }
    message(m) {
        if (m.length < 4 || HEAD.some((h, i) => m[i] !== h)) return;
        const type = m[3], d = m.slice(4);
        if (type === T.WELCOME) {
            if (((d[1] << 7) | d[2]) !== this.session) return;
            if (d[0] !== VERSION) { this.set("version"); return; }
            this.seq = 127; this.pongAt = this.now; this.pingAt = this.now; this.set("syncing");
        } else if (type === T.WHO) { this.set("waiting"); this.hello(); }
        else if (type === T.CLOSED) this.set("waiting");
        else if (!this.up) return;
        else if (type === T.PONG) { this.pongAt = this.now; this.rtt = this.now - this.pingAt; if (d[0] !== this.seq) { this.seq = d[0]; this.resync(); } }
        else if (type >= 0x50 && type <= 0x6f && d.length >= 2) {
            const gap = d[0] !== ((this.seq + 1) & 127); this.seq = d[0];
            if (gap) this.resync();
            if (type === T.SYNCED) { if (!gap) this.set("ready"); }
            else this.onState(type, d[1], d.slice(2));
        }
    }
}
