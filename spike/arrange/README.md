# Arrange test

A small Bitwig test, separate from Bitlock: groups, clip grid, and recording into the arranger. Run on 2026-12-29 in Bitwig 6.2 Beta 3
(API 26), in a new project that was thrown away afterwards. It changes only the project it was given with `adopt`, which must be new and empty.

## Results

| Question | Answer |
|---|---|
| Do track numbers stay the same when a group is folded? | **Depends on the number**, see below |
| Does starting a group's slot play the clips in it? | **Yes**, all of that scene, nested groups too. Tracks without a clip there stop; an empty group slot stops the whole group |
| Are locks kept when launcher clips are recorded into the arranger? | **Yes**, same steps and values, and the arranger plays them |
| Do steps and locks changed during the recording arrive? | **Yes.** Bitwig starts a new arranger clip at each change, holding the state from then on |
| Do live notes land in the arranger? | **Yes**, on every armed track on which no launcher clip is playing |
| ... and while a launcher clip is playing? | **Only with launcher overdub on**: into the launcher clip, and from there into the arranger. With it off they are lost |
| Do notes and locks read correctly with another grid or a scrolled clip? | **Yes** |

### Track numbers

Tracks: A, X, G1 (B, B2), C, D, G2 (E, G3 (H)), F.

| Number | When a group is folded | Unique |
|---|---|---|
| Place in the default `createMainTrackBank` (the track buttons) | **Shifts**: F goes from 11 to 6. Same as `ALL_VISIBLE_CHANNELS` | Yes |
| `position()` of the cursor track (Bitlock's saved settings) | Stays | **No.** It counts inside the group: A and B are both 0 |
| Place in a bank with `ALL_CHANNELS` | Stays | Yes |
| `channelIndex()` | Stays | Yes, but it also counts layers and drum pads |
| `channelId()` | Stays, also when tracks are grouped or added before it, and after closing and opening the project | Yes |

`Sequencer.trackChanged` returns at once when the number is the same, so in Bitlock 0.11.0 going from A to B is not seen as a change of
track. This follows from the code and the numbers above. Later seen in Bitlock itself: only between such tracks did the steps come fast,
as nothing was read anew. Since 0.12.0 Bitlock goes by `channelId()`.

`isGroupExpandedInArranger().set(...)` folds and opens a group; `createParentTrack` gives the group of a track.

### Grid and scrolling

- Step numbers count from the start of the window: after `scrollToStep(16)`, step 17 is number 1. Writing works the same way.
- After `setStepSize` and `scrollToStep` Bitwig sends all notes again by itself.
- A note between two steps is reported on the nearest one, with an offset in steps (1/32 note on a 1/16 grid: -0.5).

### Recording into the arranger

- Stopped at a later bar, starting a clip with arranger record on counts in: here two bars, and only then the recording starts.
  From bar 1 it also began at least 1.7 s late; that was not measured exactly. The clip already reports "playing" during the count-in.
- Switching arranger record on also switched "write automation" on. A knob that was turned was then automated in the arranger. It was turned
  during the count-in, so a movement as a curve was not seen.
- Armed tracks without a launcher clip get an arranger clip too, even when nothing is played.
- After stopping the clips a track stays with the launcher and is silent in the arranger until `returnToArrangement()`.
- The arranger cursor clip follows only the clip selected in Bitwig.
- Recording over an arranger clip replaces it for as long as the recording lasts.
- Count-in, measured again later: starting a clip while stopped began at once in four tries out of four, unlike above; why is not known.
  `transport.play()` counted in each time. Bitlock uses that, and starts the clip when the count ends.

### Found later, while building 0.12.0

- After a track was dragged into or out of a group, `createParentTrack` still tells the old group until the bank is scrolled by one and back.
- Moving the loop start also moves a play start that would be outside the loop.
- A project remote locked on track B for a device on track A is stored, but not heard.

Not tried: audio tracks, drum pads and layers, MPE.

## Run it again

1. `mkdir -p run; swiftc -O port.swift -o run/port`, then `./build.sh install`, and only then start `run/port` (it needs an open stdin, for example a
   fifo): Bitwig adds the controller by itself when the port appears after the extension. Lines like `903c64` on its stdin are live notes.
2. `printf 'newproject\nwait 3000\nadopt\n' | ./send.sh`. The other commands are in `run()` in `src/bitlock/arrange/ArrangeTest.java`.
3. Afterwards close the project without saving, switch the audio engine of the earlier project on again, `./build.sh remove`, stop the port.
