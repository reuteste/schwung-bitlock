/* Sequencer modes: what the pads play and show. Steps, knobs, locks, copy and undo are the same in every mode.
   A mode is an object:
     name                    shown on the MODE page
     notes(e, p)             the notes pad p (0-31, from the bottom left) plays; several make a chord, [] is a dead pad
     light(e, p, s)          its colour; s: { col: track colour, down: notes played now, held: notes of the held step, on: this pad is pressed }
     press(e, p, notes, v)   a pad was pressed, after its notes have been sent; v is the velocity
     arrows(e, d)            Up (1) or Down (-1)
     tones(e)                if it has it: the notes an empty step gets, low to high; without it the last key, ui.note
     rhythm                  true: the steps are a rhythm that only the held pads play, not the clip
     about                   if it has it: four short lines beside its pads on the MODE page, from the bottom
     rows                    if it has them: what its four rows of pads are, from the bottom, for the MODE page
     kind(e, p)              if it has it: how pad p looks on the MODE page, 2 filled, 1 a frame, 0 a dot
     tap(e, p), up(e, p, l)  for pads that play nothing themselves: tap is asked first, true means it was one. What it puts in ui.lent under p is given to up when the pad is let go
     fills(e, p)             if it has it: true for a pad that can be held without notes, as it may get some while it is held
     picture(e)              if it has it: the chord for the screen, shown while such a pad is touched
     stores                  true: Copy and a pad stores something
     velocity(e), extras(e)  if it has them: how loud its notes are, in place of how hard the pad is hit, and what else goes with a recorded one
     step(e, x), paged(e), tick(e), stepLight(e, x, c, s)   if it has them: step x was pressed, other steps are shown, once in every tick, and the colour of a step that is c otherwise
     page(e)                 if it has it: what linePage draws, in place of the knob page while no knob is touched
   e: { m, ui, C, T, link, toast, noteName, holding(), steps(), flushKnobs(), releaseAll(), now(), copying(), get(id) and put(id, v) for a setting,
        renote() after the chords of held pads have changed (not needed after tap and up), chord(i) and store(i, notes) for the 16 own chords, pressed(p), show() the picture,
        shift(), fixed(v), runs(), first() of the 64 steps, start() and end() of the loop, pageAt(), page(n) to turn to one, others(p): another pad sounds, lastPad() that sounds, pluck(n) to hear a note, stepMs() }
   To add one: a new file, and its place at the END of the list, because Bitwig projects remember the number.
   In mode 1 the steps show one drum at a time; in every other mode they show all notes. */
import { drum } from "./drum.mjs";
import { melodic } from "./melodic.mjs";
import { chord } from "./chord.mjs";
import { trigger } from "./trigger.mjs";
import { build } from "./build.mjs";
import { own } from "./own.mjs";
import { mono } from "./mono.mjs";
export const MODES = [{ name: "AUTO" }, drum, melodic, chord, trigger, build, own, mono];
/* AUTO, DRUM and MELODIC are settled in Bitwig, which knows whether there is a Drum Machine */
export const modeOf = (m, n) => n > 2 && MODES[n] ? MODES[n] : m.drum.on ? drum : melodic;
