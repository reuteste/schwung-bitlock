/* The steps are a rhythm of their own, which is in no clip. The held pads play in this rhythm, and without a held pad nothing plays.
   Bitwig plays the notes (Triggers.java); from here go only the steps and what is held. The pads are drums or keys, as in AUTO. */
import { drum } from "./drum.mjs"; import { melodic } from "./melodic.mjs";
const pads = (e) => e.m.drum.on ? drum : melodic;
export const trigger = {
    name: "TRIGGER", about: ["PLAY IT", "HELD PADS", "A RHYTHM,", "STEPS SET"],
    rhythm: true,
    notes: (e, p) => pads(e).notes(e, p),
    light: (e, p, x) => pads(e).light(e, p, x),
    arrows: (e, d) => pads(e).arrows(e, d),
    press: (e, p, notes, v) => pads(e).press(e, p, notes, v),
};
