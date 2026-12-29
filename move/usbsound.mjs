/* The computer's sound on Move's speaker and headphones. Move's own software does this otherwise (Sample, USB-C, monitoring), and it is closed here.
   First Move's chip is told to take its input from USB-C (the message is described in Schwung's docs/SPI_PROTOCOL.md), then dsp.so (standalone/usb-sound.c) plays that input.
   It starts as loud as Move was last set in its own software. Once turned on the tempo page, that is kept (in a file outside the module, which an update replaces).
   A Mac's volume control for Move changes nothing here: measured at -24 dB, a tone arrives at full level. */
const MOVE = "/data/UserData/settings/Settings.json", KEPT = "/data/UserData/schwung/bitlock-sound.json", WAIT = 500, SAVE = 1000;
export const OFF = -60, USUAL = -20, LEAST = -40;   /* dB */
/* 23 bytes in 8 packets, as Move's software sends them. The first bit of the value: the input is USB-C, not microphone or line */
export function route(usb) {
    const b = [0xf0, 0x00, 0x21, 0x1d, 0x01, 0x01, 0x37, 0x12, usb ? 1 : 0, ...Array(13).fill(0), 0xf7], p = [];
    for (let i = 0; i < b.length; i += 3) p.push(i + 3 < b.length ? 4 : 4 + b.length - i, b[i], b[i + 1] ?? 0, b[i + 2] ?? 0);
    return p;
}
const read = (file, key) => { try { const v = JSON.parse(globalThis.host_read_file(file))[key]; return Number.isFinite(v) ? v : null; } catch { return null; } };
const within = (v, least) => Math.max(least, Math.min(0, v));
export const factor = (db) => Math.round(db) <= OFF ? 0 : 10 ** (db / 20);
export class UsbSound {
    constructor() { this.at = this.turned = 0; this.sent = this.db = null; }
    /* gives the loudness in dB. Move's own volume may be all the way down, and then it would look as if nothing worked: so there is a least for it */
    start() { const own = read(KEPT, "loudness"); this.db = own === null ? within(read(MOVE, "globalVolume") ?? USUAL, LEAST) : within(own, OFF); return this.db; }
    /* db: where the knob stands. Before the chip has been told, and has had time to switch, nothing may be heard */
    tick(now, db) {
        if (db !== this.db) { this.db = db; this.turned = now; }
        if (!this.at) { if (globalThis.move_midi_internal_send(route(true))) this.at = now + WAIT; }
        else if (now >= this.at && this.sent !== db) { this.sent = db; globalThis.host_module_set_param?.("usb", factor(db).toFixed(5)); }
        if (this.turned && now - this.turned >= SAVE) this.save();
    }
    save() { this.turned = 0; globalThis.host_write_file?.(KEPT, JSON.stringify({ loudness: Math.round(this.db * 10) / 10 })); }
    stop() { if (this.turned) this.save(); globalThis.host_module_set_param?.("usb", "0"); globalThis.move_midi_internal_send(route(false)); }
}
