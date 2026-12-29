# Changelog

## 0.14.0

- **One version for Move**: Bitlock Standalone, which runs instead of Move's own software. The other one, which ran inside Schwung with Move's software behind it, is gone. If you have it, install `bitlock-standalone` and remove `bitlock` in Schwung Manager.
- **Hear Bitwig on Move**: choose `Ableton Move Audio` as Bitwig's output, and it plays on Move's speaker and headphones. How loud is knob 5, `SOUND`, on the tempo page (Shift + step 5). Before, Move stayed silent, as only Move's own software passed that sound on.
- The tempo page now has five knobs, so their values show only when touched, as on other pages with more than four.
- Fixed: Back while you carry a device with Shift asked whether to leave Bitlock. Now it gives up the move, as the screen says.
- **No screen reader for now**: it spoke only in the version that is gone. 0.13.0 still has it.

## 0.13.0

- **Screen reader**: Bitlock speaks through Schwung's screen reader, on every screen. It names tracks, pages, knobs with their values and locks, steps, lists and messages. Only the version that runs in Schwung speaks, not the standalone one.

## 0.12.0

The first public release.

- **Parameter locks** for every knob Move shows, and for any knob you click in Bitwig
- **Step sequencer**: probability, conditions, fills, microtiming, repeats, step mute, up to 256 steps per clip
- **Shapes, generator, sound scenes and slices**
- **Pads** for notes, drums, chords, a chord builder, own chords and held rhythms, with arpeggiator and latch
- **Tracks and clips**: up to 64 tracks, folding groups, eight clips for each of four tracks, patterns
- **Devices, browser and search**, track and project remotes
- **Recording** of steps, takes, audio loops and into the arranger
- **Mixer** with crossfader and stems
- Two versions for Move: over Move's own software, or standalone
- Help on Move, in Schwung's help viewer

Tested with Bitwig Studio 6.2 Beta 3 and Schwung 1.12.0, on one Move and a Mac.

Not tried yet: sound scenes with track or project remotes, and copying clips to an audio track.
