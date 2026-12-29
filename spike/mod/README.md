# Modulation test

A small Bitwig test, separate from Bitlock: how far can a controller extension use Bitwig's modulators? Run on 2026-12-28 in
Bitwig 6.2 Beta 3 (API 26). It only edits the project `LOCKTEST scratch`, and there only its own track, `LOCKTEST MOD`.

## Results

| Question | Answer |
|---|---|
| Add a modulator | **Yes.** `Device.modulatorInsertionPoint().insertFile(...)` with a file from `Library/modulators`. All 43 went in |
| On the track itself | **Yes**, into the device `Track Controls` (`setShouldIncludeTrackControlsDevices`). Reach not tried |
| List the sources, with their live output | **Yes.** `createModulationSourceBank`. The output also moves while the transport stands |
| Switch mapping mode on and off | **Yes.** `toggleIsMapping`, and `isMapping` follows |
| **Connect a source to a knob, or set its depth** | **No.** In mapping mode everything still moves the knob itself: `set`, `setImmediately`, `inc`, `incRaw`, direct parameters, and knobs bound through MIDI (absolute and relative). `inc` was also tried with the device on screen, `inc` and the relative MIDI knob also on a connection that existed: the depth stayed the same |
| Connect with the mouse while the extension holds mapping mode on | **Yes.** Then `isMapped` turns true |
| Read the depth | **Not directly.** With one single-voice source on a knob: (played - base) / output. Measured 0.424 and 0.425 |
| See the movement | **Yes.** `modulatedValue` follows, so Bitlock's LIVE message would carry it |
| The modulator's own knobs | **14 of 43** bring their own Remote Controls page, by themselves, at the end of the device's pages |
| `Amount` on such a page | Scales all connections of this source: at 50 % the knob moved exactly half as far, at 0 % not at all |
| Lock `Amount` or `Rate` on a step | Written and read back. **Not played** |

Pages with `Amount`: 4-Stage (two pages), ADSR, AHDSR (two), Beat LFO, Classic LFO, Curves, LFO, Ramp, Random, Segments, Vibrato.
Pages with X and Y instead: Vector-4, Vector-8, XY.
No page: the other 29, among them Steps, Macro, Macro-4, Envelope Follower, Expressions, ParSeq-8, MIDI, Wavetable LFO.

Sources per modulator: one, except Buttons 2, XY 2, Globals 3, Expressions, Macro-4, Select-4 and Vector-4 4, ParSeq-8 and Vector-8 8,
Pitch-12 12, Channel-16 and Voice Control 16.

Not tried: a lock and a modulator on the same knob while playing, sources with a value per voice, removing a modulator (no method
was found), plug-ins, the modulator browser, and Undo.

`set()` obeys Bitwig's takeover setting: with "pick up" it does nothing until it passes the current value.

## Run it again

1. `./build.sh install`. The knobs need a MIDI port named `Bitlock Mod Test`: `tools/fake-move.swift` with that name. When the port
   is there, Bitwig adds the controller by itself; otherwise add Generic > Modulation Test under Settings > Controllers.
2. Open `LOCKTEST scratch`, then send commands, one per line: `printf 'newtrack LOCKTEST MOD\nwait 1200\nstate\n' | ./send.sh`.
   They are in `run()` in `src/bitlock/mod/ModTest.java`.
3. Afterwards `deltrack`, then `choose` the track that was selected before. Remove the controller in Bitwig, then `./build.sh remove`.
