# Changelog

## 0.16.0

- **New pad mode Mono**, for basslines and leads: Shift + step 8, turn to `MONO`. Two rows of pads play notes. The upper pads set accent, tie, short and roll for a step, move its note by a half step or an octave, turn the whole line and throw new notes. A little figure on the screen plays the line.
- **Write step by step**: in Mono, press Record while Bitwig stands still. Each pad you play fills one step and goes on to the next.
- Fixed: a step was struck once more than `RETRG` said. Now 3 are 3. Steps you have already made sound as before, but their number is one higher: a step set to 4 now reads 5, which is what you hear.
- Both halves changed. Update Bitlock on Move and in Bitwig together.

## 0.15.1

- Fixed: a Sweep made with Bitwig's `Convert to` from a Filter+ showed dials on its first page. Now it shows its two filters and the LFO.
- Fixed: the same page showed dials in an FX Grid, Note Grid or Poly Grid converted from a Filter+ or Sweep. Now it shows the filter in the patch, or the first two, and the LFO.

## 0.15.0

- **Polymer**: each of its ten oscillators and ten filters has its own picture. The first page shows the oscillator, the sub, the filter and the three levels. Before, every filter looked like the same low-pass, and only Union had a wave.
- **Poly Grid, FX Grid and Note Grid**: the wires are gone, as Bitwig does not say how a patch is wired. Oscillators and filters have the same pictures as in Polymer, pages you mixed yourself show dials.
- **Filter+ and Sweep**: the first page shows the filters that are in them and the LFO. Sweep also shows how its two filters are connected: side by side, one into the other, or only the first.
- **Waveshapers have pictures**, each with its own curve and what it does to a wave: Distortion, Hard Clip, Wavefolder, Push, Heat, Howl, Shred, Soar, Quantizer, Chebyshev, Diode, Rectifier and Saturator. Bitwig gives only Saturator a page. For the others, put the knob on a page of your own, see below.
- **Modulators have pictures of their own**, on every device: 4-Stage, ADSR, AHDSR, Beat LFO, Classic LFO, Curves, LFO, Ramp, Random, Segments, Vector-4, Vector-8, Vibrato and XY. In the Grids also AD, AR, Pluck, S/H LFO, Follower RF, Mixer and Saturator. Before, most of them showed dials or the same small curve.
- **Knob pages made from Move**: Shift + click the jog wheel, turn to `KNOB PAGE` and click. Then click knobs or buttons in Bitwig, and they go on the page one after the other. This brings the modulators and Grid modules to Move that Bitwig gives no page. A page left empty can be filled later the same way.
- **Up to 32 pages of a device**, before 16. Large Grid patches have more than 16, and their last modules were missing.
- **Macros without a name** are now called `KNOB 1` to `KNOB 8`. Before, nothing stood below them. Macros you named keep their name.
- The vowels of the filter Vowels can be read on Move.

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
