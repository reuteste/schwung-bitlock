# Bitlock: an Elektron-style sequencer for Bitwig on Ableton Move

The working diary: decisions, measurements and what was tried where, in the order it happened. Start with [README.md](README.md).

Status 2026-12-29: version 0.16.0, see "Mono". The one before it is under "Polymer, the Grids and modulators". Only the standalone variant is left, see "One variant". 0.12.0 was the first public release, 0.13.0 had a screen reader and both variants, and worked on a real Move with Bitwig 6.2 Beta 3. 0.14.0 runs there too, sound and knob included. `tools/pack.sh` packs a release into `dist/`. Next: feedback from real use.

## Idea

Move becomes the front panel and Bitwig is the machine. Trigs are notes in Bitwig launcher
clips, and parameter locks are Bitwig 6.2 per-note modulations. Bitwig plays the sequence, so
timing is Bitwig's own, everything is saved in the project, and every trig and lock stays
editable with the mouse.

Focus, in order: step sequencing, then parameter locks shown on Movy-style knob pages.

## Why this is possible now

Bitwig 6.2 (controller API 26) adds what was missing. These methods were checked in the
installed 6.2 Beta 3. The lock method has been run (see M0 results); the other rows come from
the docs.

| Elektron | Bitwig API | Fit |
|---|---|---|
| Trig | `Clip.setStep`, `clearStep`, `addNoteStepObserver` | Full |
| **Parameter lock** | **`NoteStep.setModulation(Parameter, -1..1)`** (new) | Good, see limits |
| Microtiming | `NoteStep.setOffset`, -0.5 to 0.5 step (new) | Full |
| Probability | `setChance` | Full |
| A:B condition | `setRecurrence(length, mask)`, length up to 8 | More flexible: any set of cycles |
| FILL, PRE, 1ST and inverses | `setOccurrence` | Full |
| NEI (neighbour track) | none; `PREV_CHANNEL`, `PREV_KEY` are the nearest | Missing |
| Retrig with velocity curve | `setRepeatCount`, `setRepeatCurve`, `setRepeatVelocityEnd` | Full |
| Fill button | `Transport.isFillModeActive` | Full |
| Track length | Loop length per clip | Full, polymeter included |
| Pattern / pattern chain | Scene / next actions | Good |
| Sound lock | none | Missing |

## Limits of locks

Documented by Bitwig:

1. **A lock needs a note.** An empty step ignores it, and a muted note does not play its lock.
   A **velocity-0 note does**, on mono targets such as effects: usable as a trigless lock, but
   it still triggers the synth's voice.
2. **Own track only**, and not the Track Remotes. On a Drum Machine, a pad's note can only
   lock parameters inside that pad. This matches Elektron, where locks belong to the track.
3. **Locks are offsets, not absolute values.** A lock stores "base + amount". Turn the base
   knob later and all its locks move along; on an Elektron they stay put.
4. **Mono targets follow the latest note**, including its release, like an Elektron voice.
   Bitwig's poly synths apply the lock per voice.

For (3) the screen always shows the resulting value (`base + amount`, clamped), so it reads
like an Elektron. Proposal: accept Bitwig's behaviour at first, and later offer an "absolute"
option that rewrites the locks when the base knob is released.

## Architecture

```
 Move (Schwung overtake module, JS)            Bitwig (Java extension, API 26)
 ─────────────────────────────────            ───────────────────────────────
 input → gestures → intents      ── SysEx ──▶  edits clip / NoteStep / Parameter
 mirror → knob pages, LEDs       ◀─ SysEx ──   observers → state diffs
 pads → notes                    ── notes ──▶  NoteInput → selected track
```

- **Bitwig owns all state.** Move holds only a mirror, so there is no second copy to go stale.
- **Send meaning, not pixels.** Bitwig sends "track 3, step 5 has a trig and 2 locks", and
  Move draws it. Holding a step or changing page then reacts at once on the device.
- **Connection:** USB-C, "Ableton Move (Standalone Port)". `move-bitwig` already works this way.
- **Speed limits**, measured in Schwung's `docs/SYSEX.md`: messages to Move must be paced.
  158-byte messages at about 11.7 kB/s arrived intact; an unpaced burst was cut at 381 bytes.
  So: messages up to 158 bytes, diffs only, visible page first, resync after a lost message.
- **Module type:** overtake until 0.13.0, now a standalone tool (see "One variant"). Schwung keeps running and Shift + Volume touch + Jog click always
  exits. No DSP and no audio code are needed.
- **Knob pages:** reuse Schwung's `param_pages` with its Movy layout. It already takes a
  per-knob `{ value, locked }`, meant for sequencers showing locks.
- **Extension in Java:** compile-time checks against a large, changing beta API.

### What crosses the wire

| Direction | Messages |
|---|---|
| Bitwig → Move | hello/version, tracks (name, colour, mute, playing), clip (length, page, grid), 16 step summaries, held-step detail, page (8 names, values, display texts), 8 locks for the held step, playhead, transport |
| Move → Bitwig | hello, select track/page/device/pattern, toggle trig, set step field, set or clear lock, turn knob, transport, copy/paste/clear, resync |

## Controls (decided 2026-12-27)

Playable mockup: `mockup/index.html`. It uses Schwung's own knob page renderer. Source: `model.mjs`
(gestures and screens), `view.mjs` (panel). `node build.mjs` rebuilds it, `node test.mjs` checks the gestures.

| Control | Action |
|---|---|
| Step, tap | Trig on/off, decided on release, so holding never deletes |
| **Hold step(s) + knob** | **Lock that parameter on every held step** |
| Hold step + Delete, touch knob | Remove that lock |
| Delete, touch knob (no step) | Clear that parameter's locks in the whole clip |
| Touch knob (no step) | Step lights show which steps lock it |
| Hold step + jog click | Sound page, trig, repeat, expression, and round again; the next step opens on the same one |
| Trig settings | Velocity, length, chance, condition, microtiming, retrig, retrig curve, transpose |
| Hold step + pad | First pad replaces the note, more pads build a chord |
| Hold step + drum pad | Add or remove that drum on the step |
| Knobs 1-8 | Remote Controls pages of the track's devices, then the track's mix, its remotes, the project's remotes, clicked knobs |
| Jog turn / click | Next page, on through all devices / list of devices |
| Mute + jog click | The device on the screen off or on |
| Left / Right | The 16 steps before or after, up to 256 |
| Up / Down | Octave |
| Track buttons | 4 tracks; with Shift, the group; with Mute, mute |
| Menu | Clips: a row of pads for each of four tracks, the steps are whole patterns (scenes); with Mute, mute; with Copy or Delete, the clip or the pattern |
| Shift + Menu | Tracks: list and 32 pads, groups fold there |
| Shift + step 2 | Clip editor |
| Shift + Record / Shift + Play | Record into the arranger / the arranger plays again |
| Loop + step / jog | Last step of the clip / to the next whole bar; with Shift one step at a time |
| Copy, step, step | Copy a trig with its locks, paste as often as wanted |
| Delete + step | Clear the trig |
| Undo / Shift + Undo | Undo / redo; one hold or one knob turn is meant to be one undo |

Drum tracks: the picked pad decides which drum the steps and knobs show.

Step lights: track colour = trig, yellow = trig with locks, dark yellow = lock without a note,
white = playhead, dark = outside the clip. Track colours avoid yellow and orange.

Locked cells: the pointer keeps the normal value, the mark and the percentage show the lock (Bitwig
gives no text for a locked value).

### Decided

1. Holding a step opens the current sound page; jog click goes to the trig settings, which then stay for the next steps until clicked away (changed 2026-12-27 on request).
2. A knob turned on an empty step makes a normal trig with the lock.
3. Pads are all keys (drum tracks: left 16). Tracks are reached by track buttons and Menu.

The mockup still has the other options, for comparison.

Added with M4 and M5:

| Control | Action |
|---|---|
| Capture held / Shift + Capture | Fill while held / fill stays on |
| Up / Down on a drum track | The 16 drum pads move by 16 |
| Menu tapped / held | Clips or tracks stay open / close on letting go after use |
| Back | Closes what is open, else leaves Bitlock in the background |
| Record | Live recording on/off: pads become trigs, turned knobs become locks |
| Sample + knob | Set that knob in scene A or B, whichever side the fade is on |
| Volume knob | Fade between A and B; Sample + Left/Right jumps to A or B |
| Sample + Delete, touch knob | Take the knob out of the scene |
| Shift + jog click | Generator (jog click writes it); jog turn: options |

Shift + step: see the pages of version 0.7.0 below.

## Milestones

**M0: test the risks. Done**, see the results below.

**M1: connection.** Handshake, paced messages, resync, pads playing notes, exit and reconnect.
*Built, not finished.* `extension/` (Bitwig), `move/` (module), wire format in `PROTOCOL.md`.
Tests: `test/link.test.mjs` (real Java and JS ends over a lossy wire), `test/module.test.mjs` (the
Move module), `test/e2e.mjs` with `tools/fake-move.swift` (the Move module on the Mac against real
Bitwig, through virtual ports with the Move's name).
- Seen in real Bitwig with the stand-in: connect, 16 tracks, select, play/stop, goodbye, reconnect
  after stalls. Round trip 40 ms median, up to 6 s, on a badly overloaded Mac: measure again.
- Not seen yet: pad notes arriving in Bitwig; version 0.1.1 (no FX/Master in the track list, sounding
  notes on the pads), because Bitwig kept running 0.1.
- On the real Move (2026-12-27): module installed in `modules/overtake/bitlock`, opened remotely
  (POST `/api/open-in-tool` on port 7700), and its hello reached the Mac over USB-C, 22 of 22 intact.
  No answer from Bitwig yet: its controller was not checked against the real port. A minute later the
  Move vanished from USB and Wi-Fi while the Mac was being docked; cause unknown.
- The disappearance was the user unplugging it. Bitwig had not answered because its Bitlock controller
  was off with ports "None"; with the stand-in it switches itself on when the port appears.
- Stand-in again on a calm Mac: synced in 0.36 s, play/stop answered in about 50 ms.
- `extension/build.sh install` reloads the extension in a running Bitwig (0.2.0 was picked up within seconds).
- On macOS the real port is "Ableton Move Standalone Port" (no brackets); extension 0.1.2 looks for
  both names (built and installed, not yet seen auto-connecting).
- The older "Ableton Move" controller grabs the port at Bitwig's start; switched off for Bitlock.
- **Real Move and real Bitwig (2026-12-27), presses simulated on the Move:** connect, track names, select,
  play, stop, pads (Bitwig reported the played notes back), exit with goodbye, reopen: all work.
  Round trip median 13 ms, max 26 ms (first 150 pings). 200 selects, 419 messages back, none lost.
  Simulated presses share the buffer that carries Bitwig's messages; runs with them showed about 1 %
  loss (repaired), so never measure loss that way. One such run also missed 3 of 120 note-offs, cause
  not proven; the module now retries a refused note-off, and the next run had 120 of 120.
  Still open: real fingers and lights seen by a person; 0.1.2 finding the port by itself.
- When the Move's port appears, Bitwig may switch on the older "Ableton Move" script by itself.
  Only one of the two may be on.

**M2: one-track sequencer.** Trigs, step pages, clip length, playhead, Step page, copy/clear.

**M3: parameter locks.** Knob pages, hold + turn, lock display, clearing, multi-step.
*From here it is a usable Elektron-style instrument.*

*M2 and M3 built 2026-12-27* (`Sequencer.java`, `move/main.mjs`, `move/mirror.mjs`). All tests: `test/run.sh`.
Checked on the real Move and Bitwig with a Poly Grid patch, presses simulated: first trig makes a clip, trigs,
locks on one, several and empty steps, trig settings, copy/paste with locks, new pitch and chords, clip
length, pages, undo/redo, playhead, and the knob following its locks during playback. Limits:
- Knob pages: the first 4 pages of the first 6 devices, plus volume, pan and 6 sends. Only locks on these
  are shown and copied. Devices inside layers are left out.
- 64 steps of 1/16. (Since 0.12.0: 256 steps, six step lengths.)
- Clearing a knob's locks in the whole clip, or locking several steps, is one undo per step.
- A lock is written when the knob rests, so it is not heard while turning.
- Not checked: real fingers, lights seen by a person, knob speed, retrig counts by ear.

**M4: 16 tracks and patterns.** Track groups, mutes, drum machine pads with own locks,
pattern launching, fill button.

**M5: extras.** Live recording, absolute locks, Octatrack-style scenes (morph between two
sets of values with the volume knob), generators.

*M4 and M5 built 2026-12-27* (`Performance.java` holds M5). Checked on the real Move and Bitwig, presses simulated,
in the LOCKTEST scratch project: drum pads with their own trigs, locks and knob pages, patterns (choose, make, start,
copy, clear, new scenes), mutes, fill, live notes and knob locks, absolute locks, scenes, generator. Notes:
- Choosing an empty slot leaves Bitwig's cursor clip on the clip before. The extension compares the scene index
  and treats the slot as empty; without that, edits land in the wrong pattern.
- Back only reaches the module with `suspend_self_managed`. A parked module keeps its old capabilities and code:
  Shift + Back ends it, then a new version loads.
- While stopped a pattern is only chosen, Play starts it. While playing it changes at Bitwig's launch quantisation.
- A held trig shorter than 0.6 s counts as a tap and toggles it, also in test scripts.
- Recorded knobs lock the step after the playhead, so they are heard at once. Steps without a trig get nothing.
- Absolute locks cover knobs turned on Move, in the clip shown. Other patterns of the track still move along.
- Scenes belong to one track and are stored in the Bitwig project by track and device position: moving a track or
  device breaks the match. The fade acts on the selected track only.
- The generator, a fade and absolute locks take several undo steps.
- Drum pads: 3 devices with 4 pages each. Pads cannot be muted from Move. Patterns: the first 16. Tracks: the first 64, and in the mixer also seven effect tracks and the master.
- Schwung's shared LED cache survives closing a module, so `init` must forget it or the lights stay dark on reopening.
  `/dev/shm/schwung-surface-live` holds the value last sent to each light (notes at byte 24, buttons at 280).
- **Never call `/api/open-in-tool` while an overtake module is already open.** Schwung 1.12.0 then switches its LED queue
  on twice (`activateLedQueue` wraps itself) and every overtake module stays dark until the Move restarts. Leave the module
  first (Shift + Back). Seen 2026-12-27 and reproduced with Schwung's own code.
- Not checked: real fingers, recording feel and timing by ear.

## Devices, containers, browser, new tracks (agreed and built 2026-12-27, version 0.5.0)

| Where | Control | Action |
|---|---|---|
| Anywhere | Jog click | Device list |
| Device list | Jog turn / click | Choose / open its knobs |
| | Right / Left | Into the container (its layers, chosen pad, FX slots) / back out |
| | Click on "+ ADD" | Browser, new device at the end of this chain |
| | Shift + click | Browser, replace this device |
| | Shift + Left | Browser, new device before this one, such as a MIDI effect before the instrument (built 2026-12-28, after 0.9.0, tried in Bitwig: at the start and in the middle of a chain, locks stay) |
| | Mute + click, Delete + click | Device on/off, remove device (Undo brings it back) |
| Browser | Jog turn / click / Back | Choose (Shift: 10 at a time) / load / cancel |
| | Touch or turn knobs 1-7 | Filters: category, creator, tag, location, device, file type, collection; "-" = not for this kind |
| | Delete + touch | Filter back to all |
| | Left / Right | Devices, plug-ins, presets, samples, ... |
| Menu | First free track pad | New instrument, audio or effect track; an instrument track opens the browser |

**M6, test (done).** Locks are written, read back and played for devices in an Instrument Layer and in an FX slot.
`selectFirstInLayer / InSlot / InKeyPad` and `selectParent` work and the siblings bank follows. An empty FX slot and an
empty FX Selector give the cursor nothing to stand on and no insertion point, so their first device must come from Bitwig.

**M7-M9 (done).** `Rack.java`. Two pinned cursor devices: the container whose chains are listed, and a device in the open chain.
Run on the real Move and Bitwig in a scratch project: Drum Machine pad, Instrument Layer, FX slots and an empty FX Selector,
locks in a pad and in a layer, on/off, remove, undo, replace, filters, loading a device and a preset, all three kinds of track.

Limits:
- No text search (no keyboard; there is one since link version 10, with letters on the pads) and no new group tracks (not in the API).
- Effect tracks can be made and have faders in the mixer, but cannot be chosen: the 16 pads show main tracks.
- Locks inside a container light the steps, and are copied with a step, only while that container is open on Move.
- Scenes and live-recorded values: scenes hold knobs on the track's own level only.
- Six devices per chain, 16 layers per container.
- Sound scenes and the number of slices are kept by device number. A device added before others, removed, or moved in Bitwig shifts the numbers behind it, and they stay where they were.
- Bitwig 6.2 Beta 3 keeps the old results when a filter goes back to "all"; `nudge()` changes the kind of content and back.
- Not checked: plug-in windows, samples and multisamples from the browser, empty layers and pads on the real device,
  containers more than one level deep.

## Standalone (built 2026-12-28, version 0.6.0)

Bitlock runs without Move's own software and starts when the Move powers on. Until 0.13.0 the same `main.mjs` also ran inside Schwung, and `alone()` told the two apart.

- **Host:** `movy-host` from the schwung-movy checkout, unchanged. Build once with
  `move/standalone/build-host.sh`, then `node move/build.mjs` writes `move/dist/bitlock-standalone/`, installed in
  `/data/UserData/schwung/modules/tools/bitlock-standalone/`. The shared Schwung code is inside `ui.js`.
- **USB-C:** the MIDI ports belong to the Move's hardware chip, not to Move's software, so the link to Bitwig keeps working.
- **Start:** Schwung's boot selector, `/data/UserData/boot-targets/bitlock/boot.json`, and `bitlock` in `boot-targets/default`
  (it was `movy` before). Back during "Loading ..." at power-on opens the choice, and what is chosen there becomes the default.
- **Back** closes lists and never leaves. **Shift + Back or the power button** asks: stay, power off, leave to Schwung.
  Shift + volume touch + jog click is movy-host's own way out.
- **No sound from the Move itself**: all sound is Bitwig's. Since 0.14.0 Move can play it, see "Computer sound".
- Logs: `/data/UserData/schwung/bitlock-host.log`. "NO pinned schwung js" in it is expected.

Checked on the real Move: opened as a tool, two restarts (running 12 s after power-on, linked to Bitwig), Back, the question,
leaving to Schwung after a power-on. Not checked: the real power button, Power off, and leaving to Schwung when opened
as a tool with Bitlock as the default (only the scripts for it are tested on the Mac).

## Mixer, clip settings, operators, modes (built 2026-12-28, version 0.7.0)

Shift + step opens a page; the same again or Back closes it. While Shift is held the icons under the steps light up. The numbers
follow Move's own Shift functions where there is one.

| Shift + step | Page |
|---|---|
| 1 | Mixer: knobs = 8 tracks, Left/Right = 1-8 / 9-16, jog = volume, pan, sends. Pad rows from the top: select, mute, solo, arm. Stays open |
| 3 | Recording: quantize 1/16 or off, old notes keep (overdub) or erase (replace), new take off/on |
| 4 | Shape: a wave, a ramp or random values as locks of one knob, see below (built 2026-12-28, after 0.9.0) |
| 5 / 6 | Tempo, click, click volume, launch quantize of the project; jog click = tap tempo / metronome on or off at once |
| 7 | Swing: this clip on/off (switches the project's groove on too); amount, rate, accent, accent rate for the whole project |
| 8 | Pad mode of this track: auto, drum, keys, chord, trigger, build, own |
| 9 | Key and scale of the Bitwig project, pads all notes or only those in the key |
| 10 | Fixed velocity, 0 = off |
| 13 | Fill on or off at once (Capture held stays) |
| 14 | Takes: this track's patterns; click plays, Delete + click deletes (not the one shown) |
| 15 | Double the clip with its locks (up to 32 steps) |
| 16 | Quantize: grid, strength, jog click applies; launch quantize of the clip, and from where it plays |

- **Hold step + jog click** goes round four pages: sound, trig, repeat, expression. Repeat: length of the cycle, on which passes the trig
  plays (also with the top pads), end velocity and velocity curve of the retrigs. Expression: velocity spread, release velocity,
  gain, pan, timbre, pressure. One value per note; curves inside a note are not in the API.
- **Takes are patterns.** With takes on, Record copies the clip to this track's next free pattern and goes on there. With "erase", the old notes
  go during one loop from the first note played; on a drum track only those of the drums played. Bitwig's own takes and
  comp regions are not in the API; only four menu commands are (names seen, not tried).
- **Modes:** one file each in `move/modes/`, the interface is described in `index.mjs`. New ones go at the END of the list, because
  projects store the number. Chord, Trigger, Build, Own and Mono are built, see below.
- **Note gain** (measured, 6.2 Beta 3): `setGain` takes 0-1 with .5 = 0 dB, `gain()` returns twice that, and 0 when it was never set.
  The level is the cube of the value, so 1 is +18.1 dB.
- Own settings are kept in the Bitwig project.

Checked on the real Move against a scratch project, with simulated presses: all pages above, values compared with Bitwig's display,
copying a step with its expressions, recording with erase into a new take, playing and deleting takes. Only tested automatically:
overdub without takes, the in-key pads, replace per drum, quantize moving notes (on the Move they were on the grid already). Not checked: real fingers, sound and swing by ear, and a project with more than 8 tracks.

## Screens: one look and pictures (built and running on the Move since 2026-12-28, version 0.8.0)

Steps 1 and 2 of the screen plan. For these two steps only the Move module changed; the messages and the Bitwig extension stayed the same.

- **Header:** a filled tab (track number, or what is held: "STEP 5", "3 STEPS", "SCENE A"), then the device, on the right the page.
  On a drum track the tab also names the drum. A touched knob still takes the whole header with its full name and value.
- **`move/look.mjs`** draws the header and a picture page: one picture (rows 10 to 37), eight short names, a thin line per value.
  A locked knob's name stands inverted; the normal sound stays in the picture as dots.
- **`move/faces/`** has one file per family. `index.mjs` finds a page's picture by device name and knob names, so a page someone
  changed simply keeps its dials. A renamed device keeps its picture when at least four names agree. Names are in the wire's spelling ("?").
- **Schwung's own small pictures** (envelope, filter, LFO) go to rows of dials whose names say so; we name the knobs, nothing is guessed.
- **`move/canvas.mjs`** collects a picture and hands the display a short list of rectangles, kept until a value moves by 1/250.
- **`move/names.mjs`**: short names, short option names (LP 2, 1/8, ON), and where each value line starts.
- **Tests:** `test/screens.test.mjs` draws all 321 pages of all 152 devices (names from `spike/names/devices.json`) and compares them
  with `test/screens.json`. After a wanted change: `node test/screens.test.mjs --update`, then look at `test/screens.png`.
- **Speed** (measured on the Move's processor, 16 pages, time per redraw; the screen redraws at most every 33 ms): dials before 5.0 to
  6.2 ms; a picture standing still 2.5 to 3.4 ms, moving 3.2 to 6.9 ms; pages with Schwung's envelope or LFO picture 6.4 to 7.5 ms.
- Pictures follow Bitwig's live values while it plays; a knob being turned leads its picture. They show the idea of the sound, not a measurement.

### All pages of a device (built and installed 2026-12-28, link version 7)

- The extension reads up to 16 pages of each device (4 before). Bitwig's own devices have 15 at most (Phase-4); 13 devices gain 43 pages.
- PAGE now carries a pair per device (number, how many pages). The link version went from 6 to 7: **extension and module belong together**.
- A list holds at most 126 pages, the track's mix always included.
- **Far pages are quiet.** From page 5 on a page reports names, values and texts only while it is shown, at most two pages away, left less
  than 2 s ago, or one of its knobs is held. Bitwig throws when a value that does not report is read. Which knobs exist is always known,
  so locks on any page count, copy and clear; setting a value works too.
- Measured in Bitwig 6.2 Beta 3, two tracks with three devices each (up to 29 pages), until all knobs of the new track stand:

| | 4 pages (0.7.0) | 16 pages, all reporting | 16 pages, far ones quiet |
|---|---|---|---|
| change of track, median / most | 74 / 97 ms | 97 / 145 ms | 74 / 98 ms |
| change of page, median / most | 20 / 25 ms | 24 / 26 ms | 19 / 25 ms (35 when turned very fast) |

- A jump to a far page takes about 22 ms. A clip of 64 steps with 256 locked notes costs up to 5 ms per 10 ms tick while its locks
  are read again (2.5 ms with four pages).
- All 15 Phase-4 pages seen on the real Move. Tested without Bitwig too: `RunSequencer` (15 pages, far locks, a held knob) and the jog
  wheel through all 95 pages of the 13 long devices.

### The other families and the device list (built and installed 2026-12-28)

- **Pictures** for drums, movement, notes, containers, splits, the Grid and tools: `faces/drums.mjs`, `motion.mjs`, `notes.mjs`, `boxes.mjs`.
  Small leftover pages (second pages of the drums, matrices, switches) keep dials, and so does Spectrum.
- **Device list** (`chainPage` in `look.mjs`, `icons.mjs`): the devices as a chain of 11 x 11 icons in the order the sound runs. A device that is
  off is striped, an arrow marks one with devices inside, only the chosen one shows its name, below it its pages. 52 icons for the 152 devices;
  renamed devices and plug-ins get the icon of their kind. The chains inside a container are a list beside its icon.
- **Devices without pages** (11 of Bitwig's): icon, name and "NO KNOBS, ADD IN BITWIG" in the list. A page without knobs (Tuner) shows a large icon.
- **Plug-ins** keep dials. A page whose knobs are called cutoff and resonance borrows the filter picture, attack to release in a row the envelope.
- **Containers** name what is inside: a drum machine its pads, Instrument Layer and FX Layer their layers (three fit). New message INSIDE (0x67) and
  three flags in RACK (instrument, note effect, plug-in). The link version stays 7: an older side ignores both.
- The layers' names come from the cursor that also opens containers; while the list shows the track it stands on the container whose knobs are shown.
  Measured in Bitwig 6.2 Beta 3: change of track 71 ms median, 98 most (as before); names together with the knobs, 121 ms after the first change.
- **XY FX / XY Instrument:** C and D are on top, A and B at the bottom, Y grows upwards (looked up in Bitwig).
- **Speed** on the Move's processor, heaviest new pages: 2.2 to 3.5 ms standing still, 3.7 to 7.7 ms moving; the device list 2.8 ms.
- `test/screens.test.mjs` shows a screen for each of the 152 devices, the 11 without pages included.

### The remaining screens (built and installed 2026-12-28)

- Only the Move module changed: no new messages, the same commands, lights and hints.
- **Pages with knobs** (`faces/own.mjs`, drawn by `picturePage`): trig, repeat and expression of a held step, all pages on Shift + step, the generator,
  the options and the track's own page (fader, pan, sends). These pictures get the real values (`info`), named in `main.mjs` (`PICTURES`, `drawTools`).
  A page with up to four knobs shows what they are set to below their names; the others show it when a knob is touched.
- **Repeats** are drawn as Bitwig plays them: a curve above 0 crowds them at the end, the velocity end is a share of the way to the top or to nothing.
- **Whole screens** (`screens.mjs`): mixer, patterns, clip length, browser and its filters, the list for chains and for leaving, waiting for Bitwig.
  Takes and a new track use `chainPage`.
- **Mixer:** eight faders with their numbers. The chosen track's number is solid and its name stands at the top right; a touched track shows its name and value.
  Hollow is muted, S is solo, a dot is record. Pan is a left and a right bar. The names of all eight at once are gone.
- **Patterns** lie as on the pads. A box has clips, a filled corner means this track has one, a line below the number plays, a double box waits. Tracks below.
- **Sound scenes:** the header shows where the fade stands between A and B; the other scene stands behind the picture as dots.
- **Speed** on the Move's processor: 1.1 ms at most to draw one again, 8.0 ms for the slowest step while it changes (limit 33 ms).
- `test/own.mjs` walks through all 113 states; `test/screens.test.mjs` compares them with `screens.json`. To look at them: `test/own.png`.
- Checked on the Move with Bitwig connected and no project open; not yet with a project.

### Motion, meters and tuner (built and installed 2026-12-28)

- **Two new options** (Shift + jog click, then turn the jog): MOTION, whether pictures and knob lines follow Bitwig's live values while it plays, and LEVELS.
  Both are on until switched off, and are kept in the project (settings 18 and 19, stored the other way round). Off means Bitwig does not send them either.
- **Levels** (`Meters.java`, message 68): left and right of the eight tracks shown, beside the faders in the mixer and on the track's own page. The highest point stays a second.
  Not beside pans, which are bars too. Only sent while such a screen is shown.
- **Tuner** (message 69): note, cents, Hz and a needle; a frame when it is within 3 cents. Without a note it says PLAY A NOTE. Flats are written as sharps.
  Bitwig does offer this (API 26, `createTunerOutput`); the earlier note that it does not was wrong. The Tuner's id was read from Bitwig's own device index.
- All three are sent at most 25 times a second. Together at most about 2 of the 10 kB a second the link may use (calculated).
- **Speed** on the Move's processor: mixer with levels 0.3 ms, tuner 0.7 ms (limit 33 ms). 128 own screens saved.
- Seen on the Move with real sound: the tuner (G2, 196.0 Hz). Levels with real sound: seen in the mixer. **Not checked:** whether playing stays smooth with all of it on.

### Pitch on the trig page (built and installed 2026-12-28)

- **One note** has a large name, as it sounds: transpose is added, with "+2 FROM C3" below. It follows the knob at once.
- **Several notes** each have their name and a bar of their own, high ones on top. Bitwig's side sends four of them at most; the rest is counted ("+2 MORE").
- **Drums and several held steps** show only the transpose, as there is no single note to name. An empty step says NO NOTE.
- **Header** on all pages of a held step: "3 NOTES" in place of "C3+2"; one note by the name it sounds with.
- Chance and condition are small now, at the right, and only there when they are not 100 % and ALWAYS. The four boxes of a condition are gone.

Not built: long option lists.

### Slice page (built 2026-12-28)

Hold a step, pick a slice of a sliced Sampler. Look A, the map. Sketches: `mockup/slice-page-looks.png`, `mockup/slice-page-in-use.png`; the real screens: end of `test/own.png`.

**Set up once per Sampler, in Bitwig:** Sliced, then "Use" to "Select", then COUNT on Move. Bitwig tells neither how many slices there are, nor where the cuts are,
nor whether the Sampler is sliced and set to "Select". Hence COUNT, and a hint until it is set. For "Onsets" the slices have to be counted in Bitwig, and changing the
sensitivity there changes the number.

- **Where:** one more page, SLICE, after the Sampler's own five. Their order stays. Every Sampler has it, also inside drum pads and containers.
- **Knobs:** SLICE, PITCH, START, SPEED / ATTACK, RELEASE, GAIN, COUNT. The first seven are Bitwig's and can be locked. COUNT is Bitlock's own: 2 to 64, the same for all
  steps, kept in the project by track, drum and device number. It moves with none of them: after reordering tracks it has to be set again, as the pad mode.
- **Hold a step + knob 1** goes from slice to slice. **Hold a step + pad** picks one, 1 at the bottom left. White: this step's; bright: used by other steps; dim: free;
  off: beyond COUNT. Up and Down for slices 33 to 64. Only on this page and once COUNT is set; elsewhere pads set the step's notes as before.
- **A step keeps its slice** even when knob 1 is on the same one: the lock is then as small as possible (.004), never 0, which would be none.
- **Nothing held:** a bar for each of the 16 steps, as high as its slice stands in the sample, with its number. Dotted: no lock, so it plays what knob 1 is set to.
  Turning knob 1 moves the locked steps along by whole slices (above 58 slices it can be one off), unless LOCKS is set to STAY.
- **Generator:** on this page LOCK on knob 1 draws from all slices alike, whatever DEPTH says (above 0). On other pages it still spreads around the knob.

**How Bitwig reads `SELECT`** (heard in 6.2 Beta 3 with 8 equal pieces and 41 transient cuts, 34 values): value x 128, rounded down, x number of slices / 128, rounded down.
Not (k - 1) / (n - 1), as first thought: that is right at the edge of a slice and sometimes plays the one before. Bitlock aims inside the slice (`valueOf`), checked for
every slice of every count from 2 to 64 (`test/slices.test.mjs`). Transient cuts lie as evenly on `SELECT` as equal pieces, and more than 32 work.

**Tried for real:** eight of 41 slices nearest to an edge, twice, the second time with knob 1 one slice on: all right. On the Move, with presses sent in the way its own
keys take: pad, Up and pad, knob 1, knob 8. Changing tracks takes as long as before (69 and 72 ms). A Sampler in a Drum Machine pad: slices picked with
the pads, and while playing `SELECT` stood on the right one at each step (read, not heard). Not tried: by hand.

### Chord mode and the Organ's envelope (built, installed and tried in Bitwig 2026-12-28)

- **Chord** is the fourth choice on Shift + step 8 (`move/modes/chord.mjs`). One pad plays one chord. Columns: the notes of the scale set on Shift + step 9, the eighth is the
  octave. Rows from the bottom: triad, 7th, 9th, sus4. All notes stay in the key. Which notes the chords use with other scales: see "The quick set" below.
- **At most four notes**, as that is what the trig page can show: the 9th leaves out the fifth.
- **The last chord played** goes on the next trig, on an empty step that gets a lock or a setting, and into the generator. Its pad is a little brighter than the others.
- **Hold a step + pad** gives the step exactly this chord. In KEYS each further pad adds a note; here it changes the chord. Notes are moved, so locks and settings stay.
- **Names** are in capitals, as the screen has no small letters: A MIN7, B MIN7-5, C MAJ9. Up and Down go by octaves, together with KEYS.
- Undo takes one note at a time: every note is a write of its own, and the API cannot group them.
- **Organ:** Bitwig's own page "Envelope" repeats the eight drawbars (6.2 Beta 3), and its attack and release are on no page at all. Bitlock shows these two there, with a picture
  (`Organ.java`). If someone put other knobs on that page in Bitwig, it stays as it is. Locks made on the repeated drawbars still count and stand on the page Bars.
  The names ATTACK and RELEASE come from Bitwig's preset files. The Organ has no decay or sustain. Other devices with such a page (Arpeggiator, EQ-5, Step MOD ...) have no envelope.
- Bitwig counts `subscribe` and `unsubscribe`, and throws when a value is unsubscribed once too often; the extension then does not start at all. So no two
  knobs of our pages may share a parameter. The stand-in in the tests now throws too.
- Tried in Bitwig 6.2 Beta 3 with the real Move: the Organ's two knobs, a lock on each, chords on empty steps, three changes of a chord whose lock, probability and velocity stayed on
  every note, a longer chord. The generator with a chord: four notes on all 12 hits, one velocity per chord. Not tried there: how the attack and release sound.

### Trigger mode (built, installed and tried in Bitwig 2026-12-28)

The fifth choice on Shift + step 8 (`move/modes/trigger.mjs`, `Triggers.java`). The steps are a rhythm that is in no clip. The pads that are held play their notes in this rhythm;
with no pad held nothing plays. It replaces a first version that rewrote the notes of the clip: the user wants to play live, and to record it when it is good.

- **Steps:** a tap sets or clears a step, orange. Loop + step or the wheel is the length, 1 to 64, Delete + step clears, the generator makes a rhythm. The clip's own trigs are not shown
  in this mode, so there is no holding of steps for locks or trig settings; another pad mode shows them again. One rhythm per track, kept in the Bitwig project.
- **Pads:** those of KEYS, or the drums on a drum track. Several pads play together, each as hard as it was pressed. As long as no step is set, the pads just play and the screen says
  SET STEPS FIRST. The first step set takes over the pads that are held.
- **While Bitwig plays** the rhythm runs with the transport, not with the clip. While it stands, the rhythm starts with the first pad.
- **Record** writes what sounds into the clip, exactly on its steps, one step long, with the pads' velocity. "Erase old notes" and new takes apply here too, both tried in Bitwig: erasing leaves only
  the rhythm, a take leaves the old pattern as it was.
- **Exact timing:** Bitlock does not time the notes itself. The arpeggiator of our own note input repeats held notes on Bitwig's grid, and Bitlock gives it the notes only for steps that
  are set, in the middle between the trigger before and 52 ms before the next one. That moment follows tempo and swing. Notes given too late or too early sound on a wrong step.
- **Where a recorded note goes** is counted from the transport, not from the playhead Bitwig reports: that comes late now and then or skips a step, and notes got lost in a first try.
- **Measured in Bitwig 6.2 Beta 3:** rhythms at 110, 174 and 200 BPM, without swing and at 110 and 174 also with 100 % swing: no step wrong or missing. Recorded with the real pads at 110 BPM and with sent
  notes at 110 and 174 BPM, with and without swing: every note exactly on its step. Changing the track with a pad held leaves no note hanging.
- **Limits:** while the transport stands, the timing is Bitlock's own and a trigger can be up to about 25 ms off.
- **On a drum track**, tried in Bitwig: two drums held together sound on the steps of the rhythm, letting go of one leaves the other, and both are recorded exactly on their steps.

### Build and Own: chords of one's own (built, installed and tried in Bitwig 2026-12-28, version 0.9.0)

The mode Chord stays as it is. Two more choices stand at the end of the list on Shift + step 8, layouts A and C of the sketch page. Both work with up to eight notes, and in both a held
chord changes while it sounds: only the notes that are new start, only those that are gone stop.

**Build** (`move/modes/build.mjs`). Rows from the bottom:

- Rows 1 and 2 play a chord on each note of the scale, from C2 and an octave higher. Up and Down move them.
- Row 3 switches 3rd, 5th, 7th, 9th, 11th, 13th, sus2 and sus4 for all of them. 3rd, sus2 and sus4 take turns. A tap stays. Held for more than 0.3 s while a chord is played, a switch counts
  only until it is let go; that does not change a held step back.
- Row 4: turn the chord down or up, open it (every second note an octave higher), a bass note, and four stored sets of switches. They start as triad, 7th, 9th and sus4; Copy + pad stores one.
- Bitwig keeps the switches per track and the four sets for the project (settings 20 to 24). The chords are made on Move.

**Own** (`move/modes/own.mjs`, `Chords.java`). Rows 1 and 2 are 16 places for any notes. Rows 3 and 4 are a small keyboard, white keys below and black keys above, from C2: a key puts its note
into the chord played last, or takes it out. Up and Down move the keyboard, not the chords. A key alone sounds the whole chord while it is held, and that is not recorded. 16 chords per track, kept
in the project in a setting of their own (4000 characters, enough for 14 tracks full of chords with eight notes; what has no room is not taken).

- **Steps.** An empty step gets the last chord. Hold a step and play a pad, and it gets that chord; then switches or keys change the step along with it. A step that already has one of the chords
  leads to it by itself, any other says PLAY A CHORD FIRST. In Own that changes the chord on its pad too, but no other step.
- **Screen.** The chord with its name, keys and notes shows while an upper pad is touched and for a second after. When only playing, the knobs keep their page and the name stands in the bottom line.
- **A note that two held pads share** now goes on until the last one is let go, in every mode. Before, the first pad to be let go cut it off.
- Tried in Bitwig 6.2 Beta 3 with the real Move, on an Organ: chords and eight notes on steps, held steps that follow, live recording while notes come and go, undo of a chord, another track,
  and that switches and chords survive a reload of the extension. Switches, stored sets, own chords and rhythm are also still there after saving, closing and opening the project. The generator with chords of
  five notes from both modes: all notes there, the same lock on all notes of a chord. Not tried: how the two hands feel.
- Left out: strum, these chords in Trigger, copying a chord to another pad. As with the pad mode, chords and switches go by the track's place: after reordering tracks they belong to another one.

### Mono: a line of single notes (built and tried in Bitwig 2026-12-29, version 0.16.0)

Pad mode 7 (`move/modes/mono.mjs`, `Line.java`). Rows from the bottom: two rows of notes (eight notes of the scale and an octave higher, or a small piano), then ACCENT, TIE, SHORT, ROLL, step back
and on, then -12, -1, +1, +12, TURN, DICE. The upper pads are about the held steps, else the step that plays while recording, else the one just written, else the one touched last.

Bitwig does all the work, Move only says what is wanted and draws. What was measured in 6.2 Beta 3, with a test extension on Polymer, and what follows from it:

- **There are no ties in Bitwig.** A note that is longer than its step (1.1 steps) overlaps the next one, and a mono instrument plays it on. Exactly 1 step is no tie. Polymer glides then only with Retrigger on "Never".
- **Equal notes must not overlap**, not even for a moment: Bitwig cuts or moves one of them. So two tied steps of one pitch are one long note, and a note is made shorter before its neighbour gets its pitch.
- **Settings of a note that is not there yet are lost.** `Line` has a queue: each job waits until Bitwig has reported the one before, half a second at most.
- **TURN** uses `moveStep`, which keeps locks: the notes at the end are parked behind the 256 steps, the others go one by one from the last, then the parked ones come in at the front. No Undo needs one step per note, so
  Shift + TURN turns back and Shift + DICE brings the notes back. DICE keeps what was there in memory only.
- **No tie goes over the end of the loop**, Bitwig cuts the note there.
- **A change of only the velocity or the repeats is not reported** to the note observer. So `Line.look` reads the steps again for 0.3 s after each change of ours, and twice a second for changes by hand.
- **`setRepeatCount(n)` plays n + 1 hits**, below 0 it is a rate. Bitlock showed and wrote one too few since there are retrigs; now `Sequencer.hits` is the only place that knows it.
- What other modes have written (chords) stays whole under the switches; only a note pad makes it one note.
- Tried in Bitwig 6.2 Beta 3 with the Move half running on the Mac, beside the installed Bitlock: writing step by step, all switches, equal neighbours, 16 fast turns, dice and back, live recording, painting with a held
  pad. After each gesture the line on Move was compared with what a second extension read in Bitwig. The MIDI that came out had the ties, the accents and the right number of hits.
  Then 0.16.0 was installed on the real Move and tried there by hand: it works well.

### Shapes as locks (built 2026-12-28, tried on the Move with Bitwig 6.2 Beta 3)

Shift + step 4 (`move/shapes.mjs`, the page in `main.mjs`, the picture in `faces/own.mjs`). A shape runs over the clip, and a jog click writes it as locks of one knob, one value per note.
Nothing is written while turning, because every lock is an undo step of its own in Bitwig.

| Knob | What it sets |
|---|---|
| 1 SHAPE | Sine, triangle, rise, fall, square, random. They begin at their lowest point, fall at its highest; ramps reach their end on the last step |
| 2 LEN | Steps until it begins again; CLIP is the whole clip |
| 3 SHIFT | Steps to the right; of random another throw |
| 4 CURVE | Bends it down or up; of a square how much of it is high |
| 5 OLD | Locks already there: keep or replace |
| 6 KNOB | A knob of the page one came from. It is the one touched last, so: touch the knob, Shift + step 4, click |
| 7 DEPTH | -100 to 100 % |
| 8 SIDES | Both sides of the knob, or one: then the shape begins at the knob and goes up, or down with a negative depth |

- **Only notes get locks**, no note is made; on a drum track only those of the chosen drum, and only up to the end of the clip.
- **Locks made by hand stay** as a rule. Move remembers which steps the last shape wrote, so a second click writes those anew. It forgets that when a step is locked by hand or pasted, after
  recording a knob, after the generator, for another knob, pattern or track, and when Bitlock starts again: then OLD has to say REPLACE.
- **No new message.** Steps with the same amount go into one `LOCK`; 64 different ones are 64 messages. The extension did not change. A step that lies on the knob gets .001, as 0 would be no lock.
- **Picture:** the whole clip. The long dotted line is the knob, bars are notes with their lock, short dots the shape where there is no note, upright dots a note that keeps its lock.
  It stops at the ends of the knob, the locks do not: they keep their full amount and fit again when the knob is moved. The step lights show in yellow which notes have a lock of this knob.
- **Slice page:** a shape on Slice goes by whole slices. Rise, one side, 100 % goes from the first slice to the last; with fewer notes than slices it leaves some out.
- **Delete + click** clears all locks of the knob, those made by hand too. Not in Trigger mode, whose steps are no notes.
- Checked automatically: `test/shapes.test.mjs`, 24 screens in `test/own.mjs`, and in `RunSequencer` several locks at once on notes that are there.
- **Tried by presses sent to the Move, locks read back in Bitwig:** sine, rise and fall as calculated (.0001 at most beside it); a second click rewrites its own; KEEP leaves the lock made by hand,
  REPLACE writes over it; Delete + click clears all. 64 notes with 64 different amounts: all there, received within 30 ms, and playing, the knob stood where the shape says on all 64 steps.
  On the slice page, 4 and 23 slices: all 16 steps on the slice that Move shows (worked out by the rule found on the slice page, not by ear).
- **Undo** takes back one lock per press, so 64 presses for 64 notes. Delete + click is the quick way.
- **Speed** on the Move's processor: 0.8 ms at most to draw one again, 5.2 ms for the slowest step while it changes (limit 33 ms).
- **On a drum track**, tried in Bitwig: a sine on the kick and a rise on the hat, written while it played. Each drum has its own locks, the third drum none, and the kick's knob stood where the shape says.
- Not tried: how it sounds and how the knobs feel by hand.
- Bitwig's own modulators were tried first (`spike/mod/README.md`): they can be added and turned from an extension, but not connected.

### 64 tracks (built, installed and tried in Bitwig 2026-12-28, link version 8)

- Mixer: Left and Right go through the tracks by eight. Menu: Left and Right go through them by sixteen, and the last page has
  the free pad for a new track. The four track buttons belong to the sixteen of the menu; Shift + track button picks four of them.
- Only the faders and levels of the eight tracks shown are sent, so the levels take less of the link than they did with 16 tracks.
  The mixer's title now has index 127 and names the group; before it arrives Move draws no faders and turns none.
- **Both halves must be updated together.** With only one of them new, Move shows that both need the same version.
- Kept per track place and unchanged: pad modes, rhythms and own chords. The room for own chords (4000 characters) is the same,
  so about 14 tracks can be full of them.
- `CLEAR_PATTERN` now reaches the clips of all 64 tracks. Before, it left those from the 17th on, although copying took them along.
- **Cost, measured in Bitwig 6.2 Beta 3** with 64 tracks in the project, 57 of them playing a Polysynth, once with 16 and once with
  64 tracks watched: the thread Bitwig runs its extensions on takes 1.29 and 1.36 % of a core, with the mixer open on Move 1.38 and
  1.43 %. Starting takes 50 and 51 to 54 ms. Memory is the same. To Move go about 430 and 415 bytes a second with the mixer open.
- Tried on the Move: all mixer pages, volume, selecting, mute and solo up to track 64, the menu's pages, track buttons, Shift + track
  button, the free pad as 64th. Later, with 20 tracks: pan and sends of tracks 17 to 20, copying a pattern to and clearing it on all of them; one Undo brings it back.

### Effect tracks and the master in the mixer (built, installed and tried in Bitwig 2026-12-28, link version 9)

- One more page at the end of the mixer, right after the last page with tracks: effect tracks F1 to F7 on knobs 1 to 7, the master M always on knob 8.
  Volume, pan, sends (effect tracks only, the master has none), levels, mute and solo as on the other pages.
- **They cannot be selected.** Pad modes, rhythms and own chords are kept by the track's place and would mix with those of main tracks. The top row of pads is dark there and says FADERS ONLY.
- **Arming:** Bitwig arms only tracks that have an input. The first effect track of a new project and the master have none, one made later had one. The API does not tell in advance, so Move
  waits for Bitwig's answer (0.7 s) and then says ARM ON or NO INPUT TO ARM. This holds for main tracks too.
- In the messages they are tracks 64 to 70 and 71. **Both halves must be updated together.**
- An eighth effect track and more are not shown.
- Tried with the real Move: volume, pan, both sends between two effect tracks, mute, solo, arming with and without an input, levels with sound.

### The pattern after another project is opened (built, installed and tried in Bitwig 2026-12-28, Bitwig half only)

- Before, Bitlock kept the number of the pattern chosen in the project before. Without a clip there the steps were empty, and Play could start that number in the new project.
- Now it chooses anew, in this order: the clip the selected track plays or would go on with, the clip chosen in Bitwig, the track's first clip,
  the pattern other tracks play, their first one, else pattern 1. This also goes for changing between open projects, so a pattern that was only chosen, not played, is not kept there.
- What still waited for the project before (a pattern to come, a pattern chosen for Play, an edit waiting for its clip) is dropped.
- **How it is noticed:** Bitwig reports the new project's name and its clips at the same moment, but after "Save as" only the name. So a pattern without clips stays chosen there.
  Two projects with the same name (or without a difference in clips, scenes and track) are not told apart, then the number stays as before.
- Tried with copies of the scratch project: changing tabs, opening from disk, closing, a new empty project, "Save as", changing while playing and with a pattern waiting, and the real Move's pattern page before and after.

### The quick set: step mute, Bitwig's key and scale, tap tempo, launch timing (built 2026-12-28, tried in Bitwig 6.2 Beta 3, after 0.10.0, link version 10)

**State:** built, the automatic tests pass, and tried in real Bitwig with the real Move module running on the Mac behind a virtual MIDI port. Later also on the real Move, see "Seven more". Part of 0.11.0.

- **Step mute:** hold Mute + step. It mutes all notes of the step, on a drum track only those of the chosen drum. Notes, locks and settings stay, and a copy is muted too. The light is a dim orange;
  grey would look like a trig of a grey track. A step counts as muted when all its notes are. Not in Trigger mode, whose rhythm is in no clip.
- **Key and scale** are Bitwig's own, from the transport. All 23 of Bitwig's scales are there; Chromatic and Custom are not among them. The scale comes as twelve bits, so Move needs no table of its own any more, and there is no OFF: PADS on ALL takes its place.
  - **The key an older project kept in Bitlock is not taken over.** Setting Bitwig's key when a project is opened could change how it sounds. It has to be set once by hand.
  - Chord and Build count in notes of the scale. With fewer than seven notes they use major or minor if at most one note of the scale is not in there, else the scale itself. With more than seven, among them all of major, they use major.
- **Tap tempo:** the jog click on the tempo page. It used to close the page; now Back or Shift + step 5 does.
- **Launch timing:** LAUNCH on the tempo page is the project's launch quantize. FROM on the quantize page is where the clip plays from, beside START, which was there before.
- **Both halves must be updated together.**
- **Tried in Bitwig:**
  - Muted steps are silent and keep their locks. A mute made in Bitwig reaches the step lights, Undo takes one back, and on a drum track only the chosen drum is muted.
  - Key and all 23 scales, set from both sides. Bitwig takes no scale outside its list.
  - Tap tempo with six taps at 90, 128 and 174 BPM: within 0.13 BPM. The stand-in for the Move worked in steps of 10 ms; on a real Move it is not measured.
  - LAUNCH, START and FROM: all values, FROM and LAUNCH from both sides.
- **Found and fixed there:** a mute took 0.5 s to show, so a quick second tap muted again; now 7 to 22 ms. "Double Harmonic Major" and "Minor" were cut off.
- **Also fixed, 0.10.0 has it:** after another drum was chosen, its steps took 0.54 s to arrive, and a step tapped before that acted on what the drum before had there.
  - Bitwig ticks every 24 ms, so reading 64 steps took 190 ms, but a new round of reading began every 100 ms and STEPS is only sent after a whole round. None was finished until all had settled.
  - Now a round is always read to its end, steps without notes cost nothing, and a last round begins when all has settled. After a change of drum the notes are sent at once and the locks follow.
  - Measured in Bitwig: the notes are right after 9 to 29 ms, the locks after 0.1 s, or 0.22 s with 64 notes. So a step with locks shows as a plain note for that moment. Changing tracks went from 0.59 to about 0.13 s.
- To try on the Move: the light of a muted step beside the others, and tapping by hand.

### Seven more: arpeggiator, pressure, clicked knobs, audio loops, crossfader, moving devices, stems and search (built 2026-12-29, tried in Bitwig 6.2 Beta 3, after 0.10.0, link version 10)

**State:** built, the automatic tests pass, and tried in real Bitwig, first with the Move module running on the Mac behind a virtual MIDI port, then on the real Move over USB (2026-12-29). Part of 0.11.0: both packages were installed over 0.10.0 and tried, the standalone one and the one over Move's own software. Pad pressure leaves Move over USB in both.

**What the real Move showed**, pressed by injected button, pad, knob and pressure messages, its screen and lights read back:
- All seven features work there, and so do step mute, key and scale, tap tempo and launch timing. Drawing all 286 screens on its processor: 9.4 ms at most (0.10.0: 10.7 ms).
- **A device could not be moved twice, nor doubled after a move.** Bitwig's cursor device goes on telling the place its device had before, and Bitlock waited for the new one. Now the order of the names tells when it is done (48 to 75 ms); two of the same name count as done after 400 ms. The simulated Bitwig did not have this.
- **The middle was not the middle.** 8192 / 16383 is 0.50003: mixer pan, stems and every bipolar knob came back as 0.01 %. `Sequencer.share` makes it exactly 0.5, everywhere.
- `PRESS` and `QUANT` turned against the line under them. Right is now on, as the line shows. (`QUANT` was the other way round up to 0.10.0.)
- Ending a loop by hand said `IS FULL`, now `ENDS`. The metronome's `-12.0 dB` was cut to `-12.0 D`.
- `NEXT` stops at the project's last scene: Bitwig makes no new one.
- Not tried: a finger's real pressure, and typing by hand.

- **Arpeggiator and latch** (Shift + step 11, per track): both belong to our note input, so they run in time with Bitwig also while it stands. Not in Trigger mode.
  - An arpeggio is recorded by Bitwig's own launcher overdub, not by us. It is on only while Rec is on, the clip plays and the arpeggiator runs, and stays as it was if the user had it on.
  - First try, thrown away: reading the arpeggio from Bitwig's playing notes. They are told only every 48 ms or so, and shorter notes not at all.
- **Pad pressure:** polyphonic, to the note input. Recorded as one value per step. PRESS on the velocity page switches it off.
- **Clicked knobs:** the last page of every track, eight followers of Bitwig's last clicked knob. Turning or locking one keeps it.
  - Two followers of the same knob cannot be told from each other by the API (`createEqualsValue` is false even then). They are taken for the same if name and value go together.
- **Audio loops:** on an audio track the steps are its clips. Shift + step 12: length, what comes after, count-in.
- **Crossfader and stems:** two more pages in the mixer after the sends. The volume knob is the crossfader there.
- **Devices:** Shift + jog carries one along the chain, sent once when Shift is let go. Copy + click doubles it.
- **Text search** in the browser, letters on the pads. It is the only thing here that needs Bitwig's beta API, one line in `BitlockDefinition.java`.
  **Risk:** Bitwig warns that an extension with this flag may stop working after an update. Without the line only the search is gone, and Move says so.
- **Both halves must be updated together.**

**Measured in Bitwig, good to know:**

| What | Answer |
|---|---|
| Arpeggio recorded by overdub | Exact at 60 to 174 BPM, 1/8 to 1/32, triplets, random, over several loops; pressure too |
| Playhead of a clip | Now and then -1 for about 150 ms where the loop begins again, though the clip plays. The slot's own flag is right |
| `record()` on a clip while the transport stands | Then `play()`: forgotten if the play marker is inside a bar. `play()` first and `record()` 60 ms later works, from the next bar |
| The same with the marker on a bar | Begins one bar late, and with count-in one bar after the count. With launch timing off it begins at once. So it is off until the recording runs, then as before |
| Launching the clip that records | Ends it at the next bar and plays it |
| Track without an input | Bitwig does not arm it, and a recording waits for ever |
| Moving, copying a device | About 180 and 70 ms, Undo works |
| Search | Each letter answered in 20 to 45 ms. Only beginnings of words are found: "rev", not "verb" |
| API objects made after `init()` | Stop the whole extension |

- **Tried in Bitwig from the stand-in Move:** all of the above, with audio recorded from another track, never from a microphone: by hand, one bar, record the next, count-in of two bars, delete, no input.
- **Found and fixed there:** the recorded arpeggio had gaps at the loop's start; a kept clicked knob showed twice; a loop started from standstill began a bar late or never; the first "no input" of a session was not shown; the crossfader's middle was not quite the middle.
- **Fixed, but not tried again in Bitwig:** the clicked knob that showed twice (it needs a click with the mouse), the first "no input", and the crossfader's middle. For the first two there are automatic tests, and they pass.
- To try on the Move: whether the pads' pressure arrives and feels right, tapping letters, and the lights of loops and crossfader sides.

### Tracks, clips, groups, clip editor, arranger and remotes (built 2026-12-29, tried in Bitwig 6.2 Beta 3, after 0.11.0, link version 11)

**State:** version 0.12.0. Built, the automatic tests pass, and tried in real Bitwig with the Move module running on the Mac behind a virtual MIDI port. Then installed over 0.11.0 and tried on the real Move over USB, the standalone variant and the one over Move's own software. The questions about Bitwig were answered first with a small separate extension, see `spike/arrange/README.md`.

- **Tracks and clips are two screens.** Shift + Menu: list and 32 pads. Menu: four tracks with eight clips each, so every track can play its own clip; the steps are the whole patterns.
- **Groups** fold on Move and in Bitwig together. Tracks of a folded group are left out on pads, track buttons, clips and mixer. The track numbers on the link do not change with it.
- **Clip editor** (Shift + step 2): loop start, length, play start, loop, transpose, step length. Clips have up to 256 steps; Bitlock looks at 64 of them at a time, and generator and shapes work on those.
- **Devices off and on** with Mute + jog click on their page; in containers a layer or a drum pad.
- **Arranger:** Shift + Record records, Shift + Play gives the tracks back to the arranger. Bitwig writes everything. The launcher's overdub is on meanwhile, as live notes over a playing clip are lost without it.
- **Remotes** of the track and the project are pages like those of a device, eight each. They are in the list only if Bitwig has a page for them.
- **Kept per track now:** pad mode, chords, rhythms, arpeggiator, step length go by Bitwig's `channelId()`. Up to 0.11.0 they went by `position()`, which counts inside a group, so tracks in different groups shared them.
- **Both halves must be updated together.**

**Measured in Bitwig, good to know:**

| What | Answer |
|---|---|
| Change of track | Names and knobs after about 0.1 s, steps after 0.16 to 0.21 s. 0.11.0 needed 0.42 s for the steps between most tracks. 16 more remote pages cost nothing |
| Parents of a group after a track was dragged | Old until the track bank is scrolled by one and back |
| Moving the loop start | Bitwig moves a play start that is outside the loop |
| Starting a clip with arranger record on, Bitwig stopped | Counted in during the first test, not in four later tries. `transport.play()` always does, and the position runs from before the marker. So Bitlock presses play and starts the clip when the count ends |
| Recording with two bars of count-in | The clip begins exactly on the marker's bar, after eight counted beats; live notes are in it |
| Shift + Record with Rec on | Notes are there once, not twice |
| Turned knob while the arranger records | Becomes automation |
| Recording where the arranger has a clip | The new one replaces it, the rest of the old one stays |
| Track and project remotes | No page until someone makes one in Bitwig. Locks work and move the sound |
| Lock of a project remote whose device is on another track | Is stored, but does nothing: a note only modulates knobs on its own track |

- **Limits of the API:** clips in the arranger cannot be selected or made, so Move does not edit them.
- **Not tried in Bitwig:** sound scenes with remotes (there is an automatic test), and copying clips to an audio track.

**What the real Move showed**, pressed by injected button, pad, knob and step messages, its screen and lights read back:
- Tracks and folding, clips with copies, two tracks playing different clips, clip editor, a 28-step clip at 1/8, devices off and on, both remotes with locks, count-in, recording with pads and a knob, Shift + Play: all as in the first try.
- `56 STEPS` was cut to `56 STE` over the touched knob. A value too long for the cell now shows its short form.
- The variant over Move's own software said `BOTH NEED THE SAME BITLOCK VERSION` after the update: Schwung's background program had kept 0.11.0, and `/etc/init.d/move stop` and `start` do not end it. `restart-move.sh` or switching Move off and on does.
- To try by hand: the lights of the four clip rows, the list with many tracks, Mute + click.

## Polymer, the Grids and modulators (2026-12-29, version 0.15.0)

- **Pictures for modules:** `move/faces/modules.mjs`, for Polymer, the three Grids, Filter+ and Sweep. Bitwig gives each oscillator and filter its own knob page, named after it. Knobs measured in Bitwig 6.2 Beta 3: `spike/names/modules.json`.
- **Found by knob names**, not by the page's title, because in a Grid a module can be renamed. Only Sine and Triangle have the same knobs; there the title decides (`title` of a face), and a renamed Triangle looks like a Sine.
- **Waves** follow what Bitwig draws. For filters it draws nothing, so Fizz, Rasp, Ripple and Vowels show the idea. The wavetable itself and the wave of Scrawl cannot be read. Scrawl has no page at all.
- **Polymer's first page:** the extension takes oscillator and filter from the page titles (`Modules.java`) and sends them in INSIDE. The link version stays 11: an older half shows the picture as before.
- **The Grid's wires were a fixed list** and could not be right: Bitwig does not tell an extension how a patch is wired.
- **Modulators cannot be reached by address.** Presets name their knobs `MODULATORS/4/CONTENTS/VALUE`, but `createParameter` knows none of 376 spellings, neither for Polymer nor for Poly Grid. Only `OUTPUT` answered. So there are no pages for modulators.
- **What works for them:** a macro knob clicked in Bitwig turns, locks and plays from the page Clicked. It arrives with the name someone gave it in Bitwig, otherwise without one; then Bitlock calls it "Knob 1" to "Knob 8". Buttons do not count as clicked.
- **Knob pages made from Move** (`Learn.java`, message LEARN, tool `KNOB PAGE`): `createPresetPage`, then `isBeingMapped` on one knob after the other, and a click in Bitwig for each. It waits until the new page is empty, because the knobs of the page that stood there before would count as clicked. **Tried in Bitwig 6.2 Beta 3** with a test copy of the extension and the Move module on the Mac: a macro, a button and knobs of Poly Grid and Filter+. In a Grid without a page of its own the new page comes first and is called "Perform", otherwise it is "Page 2" and so on.
- **Bitwig cannot delete a knob page for an extension:** neither `deleteObject` nor `host.deleteObjects` does anything, and there is no error. So a page left empty stays, Move says `THE PAGE STAYS EMPTY`, and the tool started on it goes on there.
- **32 pages per device** (`PAGES`, `MOST`), 16 before: of 27 Grid patches read, five have more than 16 pages, one 43. Measured with the 43 and a 26 page patch on one track, 16 against 32 pages: change of track 126 to 136 ms against 125 to 128 ms (median), change of page 37 to 41 ms against 41 to 45 ms.
- **Pictures for modulators:** `move/faces/modulators.mjs`. All 43 modulators were added to a device and read: 14 bring a page of their own, and each of these has its picture. `ANYWHERE` are those that count in every device (`on: "*"`). The big ADSR is `shy`: plug-ins with these four knobs keep the small curve. The other 29 have no page, only `KNOB PAGE` brings their knobs, as dials.
- **Waveshapers** (`move/faces/shapers.mjs`): 14 in the Grid, Filter+ and Sweep. Only Saturator has pages. Nothing tells an extension which other one is chosen, neither page titles nor direct parameters. But a shaper's knob on a page made by clicking arrives with the module's name ("Heat", "Shred"), so the picture is found by that. Diode and Rectifier are known by their own knob names; Transfer's knob is only called "Drive" and keeps its dial. The curves are read off Bitwig's own drawings at several settings (drive 0 to 1 is 0 to 40 dB).
- **Convert to Sweep:** the new Sweep keeps the page "Filter+" with its knobs (seen on a real Move, 0.15.0), without Cutoff, Flip and Routing. So its picture shows both filters and the LFO, but not how the filters are connected. Fixed in 0.15.1 and seen on the real Move: XP, the Low-pass MG that was in the Filter+, and the LFO. Converted on to an FX Grid the page stays the same (seen there with dials), so the Grids have both pages' pictures too: one filter as in Filter+, two as in Sweep, with a sign between them only if the page has Routing. Limits: a Grid can be patched freely, and the picture knows only its first two filter pages. Seen on the real Move in an FX Grid made from a Filter+ and in one made from a Sweep: Wave and Routing change the picture. Note Grid and Poly Grid are tested on the computer only. Still open: the first page of a Polymer has no picture in a Poly Grid.
- **0.15.0 checked on the real Move** (AbletonOS 4.3, Schwung 1.12.0): `KNOB PAGE` with Heat of a Filter+, also going on with an empty page, the pages of Curves, 4-Stage and LFO, Sweep with its Routing, a lock on a filter. Not checked there: sound from the computer with this firmware.
- **All pictures on one page:** `manual/pictures.html`, built by `manual/build.mjs` from `gallery.html` and `gallery.mjs`. A new device or module has to be put into a group there, else the build and `test/gallery.test.mjs` fail. `TURNED` holds knob values for pictures that say little at rest. Pages that differ only in a number, such as steps 1-8 and 9-16, share one picture.
- **Grid modules without a page** (seen in Bitwig): Curves, Segments, Wavetable LFO, Freq Shift+, Pitch Shift and all shapers but Saturator. With one: S/H LFO, Follower RF and those in `modules.json`.
- **Checked in Bitwig 6.2 Beta 3 with the Move module on the Mac:** ten factory presets of Polymer and Poly Grid, Scrawl and Ripple chosen while Move showed the first page, two macros clicked and turned, one locked. For this a copy of the extension with its own name, id and MIDI port ran beside the installed Bitlock.
- **Then installed over 0.14.0 and tried on the real Move over USB**, pressed by injected button, pad, knob and step messages, its screen read back: Polymer with Bite, Union, Scrawl, Wavetable, MG, Ripple, Rasp, Fizz and Vowels, changed in Bitwig while Move showed the page; Filter+; a Poly Grid converted from that Polymer; a macro without a name. Knobs turned on Envelope, Fizz, Wavetable, Vowels and the macro; locked on Envelope, Vowels and the macro. Not tried there: starting at power-on (its script did not change) and playing the locks.

## One variant (2026-12-29, version 0.14.0)

The variant inside Schwung (`overtake/bitlock`, Move's own software behind it) is removed: one version to install, explain and test. What went with it: `alone()`, Back into the background, `onResume`, Schwung's switch for Move's own volume, and the screen reader, which only worked there. All of it is in tag `v0.13.0`.

- The id stays `bitlock-standalone`, so installed copies and the choice at power-on keep working.
- **Speech could come back:** Schwung documents how a standalone tool speaks (`docs/MODULES.md`, "Shared memory a standalone tool may rely on"): create `/dev/shm/schwung-tts`, start Schwung's `schwung-tts` as a child, and mix its sound, which `dsp.so` could do. Melodee is a working example. `move/speech.mjs` and `told()` of `v0.13.0` have the words.

## Screen reader (version 0.13.0 only, listened to on a real Move 2026-12-29, removed in 0.14.0)

Schwung asks new modules to speak through `shared/screen_reader.mjs`. Nothing else was changed: drawing, lights and messages to Bitwig are the same.

- **How Schwung speaks:** only the newest text counts, and it is spoken once nothing newer has come for 0.3 s. So one whole text is sent after the screen has rested for
  0.12 s, and what was sent less than 0.35 s ago is sent again together with what is new.
- **`move/speech.mjs`** decides what is new of a screen (`Voice`) and turns Bitlock's short capitals into words (`sayOf`, `settingOf`, `chordOf`). **`told()` in `main.mjs`** puts the
  screen into words, in the order of `draw()`. A new screen needs a branch in both. Messages (`toast`) are read by themselves.
- **Said although only lights show it:** a step tapped on or off, Left and Right, Shift + track button, letters typed in the search.
- **Not said:** names of pads while Bitwig plays, which steps have notes, what plays.
- **Standalone is silent.** `host_send_screenreader` does nothing in movy-host, so nothing is worked out there either.
- **Cost:** 1 to 2 % more time per frame (interpreter without compiling, on the Mac).
- **Tests:** `test/speech.test.mjs`. The simulated Move has the screen reader on in all tests, so the saved screens prove that it draws nothing.

## Computer sound (built and measured on a real Move 2026-12-29, version 0.14.0)

- **Why it was silent:** sound sent to `Ableton Move Audio` reaches Move's software as its input, and only Move's own software passed it on. movy-host without an engine writes silence and never reads the input.
- **Now:** `move/usbsound.mjs` sends the chip `37 12 01` (input from USB-C, see Schwung's `docs/SPI_PROTOCOL.md`), and half a second later switches on `dsp.so` (`move/standalone/usb-sound.c`), which movy-host loads by itself. movy-host is unchanged. Leaving sends `37 12 00`; Move's own software sets the chip anew at its start anyway.
- **Order matters:** without the message the input is the microphone, and playing that on the speaker would howl. So `dsp.so` starts silent, and stays so if the message did not go out.
- **Loudness:** knob 5, SOUND, on the tempo page, 0 to -59 dB and off (the volume knob is taken by the sound scenes). Kept in `/data/UserData/schwung/bitlock-sound.json`, a second after the last turn. Before the first turn: `globalVolume` from Move's `Settings.json`, at least -40 dB, -20 dB if there is none.
- **Measured:** a tone of -40 and -20 dBFS from the Mac arrives as 328 and 3277 of 32768, exactly. Nothing sent is exactly 0, so it is not the microphone. The Mac's volume control for Move stood at -24 dB and changed nothing. 31 us per block of 2902, no late block.
- **Checked on the real Move with 0.14.0:** after a start at power-on the sound comes on by itself at Move's own volume (0.06886), a tone of -30 dBFS arrives as 1036, and sound and knob work by ear. Two blocks were about 0.2 ms late while measuring, none in 45 s after.
- **Not touched:** what the computer records from Move (`37 14`, the microphone unless Move's own software says otherwise).

## M0 results (Bitwig 6.2 Beta 3, 2026-12-27)

Run with the extension in `spike/` on scratch tracks. "Played" means the parameter's
modulated value was followed during playback; nobody listened to the sound.

| Question | Answer |
|---|---|
| Remote Controls lockable? | **Yes, directly.** It is the same lock as on the device's own parameter, whichever page is showing |
| Amount relative to what? | The full 0..1 range, added to the base and clamped. Played: 0.5 + 0.25 = 0.75, 0.5 + 0.9 = 1.0 |
| Base moved later? | The locks move with it, as expected. Played: base 0.3 + 0.25 = 0.55 |
| Lists and switches? | Yes, rounded to the nearest option (played on a 4-option list) |
| Bitwig devices / VST3? | Both work (Polysynth, Filter+, Diva) |
| CLAP? | **Not tested.** The one tried (CandyVerb) has no Remote Controls page |
| Drum Machine? | Yes: a pad's note locks its own pad and is refused for another pad |
| Track volume? | Yes on the own track, refused for another track |
| Changes reported? | Yes, the note observer fires on lock changes, including undo and redo. Mouse edits not tried |
| Removing? | Amount 0 reads back as no lock. Not checked: whether an empty lane stays in the editor |
| Speed? | 128 locks written and read back in 1 to 6 ms |
| Copy, double, save + reload? | Locks survive all three |

What this changes in the design:

1. **Every write is its own undo step.** 20 small changes to one lock gave 20 undo steps. So
   Move shows the value at once, and the extension writes to Bitwig only when the knob rests.
2. **No text for a locked value.** Bitwig keeps reporting the base's text ("555 Hz") while the
   lock plays. Locked cells therefore show a dial position or percentage, not Hz or dB. For
   lists, `discreteValueNames` should give the name (not tried).
3. **A lock ends with its note's voice**, then the base value returns. On an Elektron it holds
   until the next trig. Longer notes hold it longer.
4. **Devices without a Remote Controls page** need one before they can be locked this way.

## Risks

- **6.2 is a beta.** Bitwig may still change these methods. The beta notes do not mention
  `setModulation`. Beta projects do not open in older Bitwig versions, so test on copies.
- **True trigless locks** on synth voices would need automation clips. API 26 lists automation lanes and their
  slots, but no method for writing points was found there.
- **Port conflict.** Only one Bitwig script should use Move's port, so the installed
  `move-bitwig` script must be switched off while this one runs.

## Relation to existing work

- **move-bitwig** (pi43r) covers launching, mixing, browsing and a 16-step editor with note
  expressions, but no parameter locks. Its repository has no named licence, only an informal
  "use and modify it however you wish". Learn from its connection, write our own code.
- **Movy XD** gives the look and gestures. Its engine is not used, because Bitwig plays.
