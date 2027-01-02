<p align="center">
  <img src="manual/images/banner.png" width="100%" alt="Bitlock on Ableton Move: step 7 is held, knob 1 is turned, and the screen shows the filter as only this step plays it">
</p>

# Bitlock

**Yet another Bitwig controller script, for Bitwig 6.2. This one is about parameter locks.**

Bitlock turns [Ableton Move](https://www.ableton.com/move/) into a step sequencer for [Bitwig Studio](https://www.bitwig.com), in the style of Elektron's machines. Every step is a real note in a Bitwig clip. Hold a step, turn a knob, and that step gets its own value. Bitwig plays everything, saves it in your project, and lets you edit it with the mouse as usual.

### [📖 Read the manual](https://reuteste.github.io/schwung-bitlock/manual/) &nbsp;·&nbsp; [🖼️ All pictures](https://reuteste.github.io/schwung-bitlock/manual/pictures.html) &nbsp;·&nbsp; [⬇️ Download](https://github.com/reuteste/schwung-bitlock/releases/latest) &nbsp;·&nbsp; [🚀 Install](#install) &nbsp;·&nbsp; [🎛️ First beat](#your-first-beat)

> [!WARNING]
> **This is vibe coded.** Claude Opus 5.6 on extra high goes brrrrrr. The code, the tests, the manual and this README were all written by the model, so don't assume that a human has read every line.
>
> It has hundreds of automated tests, and it runs on one real Move with a Mac, Bitwig 6.2 Beta 3 and Schwung 1.12.0. Windows and Linux are untested. Try it on a copy of a project before you trust it with one you love.

## Features

<p align="center">
  <img src="manual/images/demo.gif" width="600" alt="Animation of Bitlock: a step is held and a knob is turned, then trig settings, shapes, slices, sound scenes, the generator, chord pads, clips and patterns">
</p>

### Locks

- **Lock any knob you see on Move**: Bitwig devices, plug-ins with Remote Controls pages, volume, pan, sends, and the remotes of the track or the project.
- **Lock a knob that is on no page**: click it in Bitwig with the mouse, and it is on Move.
- **See them**: steps with locks light up yellow. Touch a knob to find the steps that lock it.
- **Lock several steps at once**: hold them all, turn one knob.
- **Record them**: turn knobs while recording, and they become locks on the steps that have notes.
- **Choose how they behave**: locks move along when you turn their knob later, or stay where they are, as on an Elektron.

### And everything around them

<table>
<tr>
<td width="50%" valign="top"><img src="manual/images/gif/trig.gif" width="100%" alt="Animation: step 7 is held and gets a chance of 50 percent, a condition and repeats"><br><b>Trig settings</b><br>Probability, fills, first pass, 1:2 to 1:8 cycles, microtiming, and repeats with a curve. For each step.</td>
<td width="50%" valign="top"><img src="manual/images/gif/shapes.gif" width="100%" alt="Animation: a sine wave is written across the clip, then the filter moves with it"><br><b>Shapes</b><br>Writes a wave, a ramp or random values across the whole clip, as locks of one knob.</td>
</tr>
<tr>
<td valign="top"><img src="manual/images/gif/scenes.gif" width="100%" alt="Animation: two knobs get values for scene A and B, and the volume knob fades between them"><br><b>Sound scenes</b><br>Two sets of knob values for each track, and the volume knob fades between them.</td>
<td valign="top"><img src="manual/images/gif/slices.gif" width="100%" alt="Animation: step 7 is held, and a pad gives it another slice of the sample"><br><b>Slices</b><br>Every step plays its own slice of a sliced Sampler. Pick them on the pads.</td>
</tr>
<tr>
<td valign="top"><img src="manual/images/gif/build.gif" width="100%" alt="Animation: A minor is held and gets a seventh, a ninth, a turn and a bass note"><br><b>Pads for notes, drums and chords</b><br>One-pad chords in key, a chord builder, 16 chords of your own per track, and a mode that plays held pads in a rhythm.</td>
<td valign="top"><img src="manual/images/gif/arp.gif" width="100%" alt="Animation: three pads are held, and the arpeggiator plays them up through two octaves"><br><b>Arpeggiator and latch</b><br>17 patterns, separate for each track. Bitwig can record the result as notes.</td>
</tr>
<tr>
<td valign="top"><img src="manual/images/gif/generator.gif" width="100%" alt="Animation: nine hits are spread over sixteen steps and written into the clip"><br><b>Generator</b><br>Euclidean or random rhythms, with random velocity and locks if you like.</td>
<td valign="top"><img src="manual/images/gif/clips.gif" width="100%" alt="Animation: clips of two tracks are started, then a pattern on all tracks"><br><b>Clips and patterns</b><br>Eight clips for each of four tracks on the pads, whole patterns on the steps. Up to 64 tracks, with groups that fold.</td>
</tr>
<tr>
<td valign="top"><img src="manual/images/gif/browser.gif" width="100%" alt="Animation: a reverb is found with three letters on the pads, and loaded"><br><b>Devices and browser</b><br>Add, swap, move, copy and switch off devices. Browse and search devices, plug-ins and presets.</td>
<td valign="top"><img src="manual/images/gif/mixer.gif" width="100%" alt="Animation: the mixer with faders and level meters, then pan, sends and the crossfader"><br><b>Mixer</b><br>Volume, pan, sends, mute, solo, arm, crossfader and stems, with level meters.</td>
</tr>
<tr>
<td valign="top"><img src="manual/images/gif/mono.gif" width="100%" alt="Animation: a small figure hops along a bassline, one step gets an accent and a roll, then all notes are thrown anew"><br><b>Basslines</b><br>One note for each step, with accents, ties, short notes and rolls. Write a line step by step, or throw the dice for new notes.</td>
<td valign="top"><img src="manual/images/gif/record.gif" width="100%" alt="Animation: pads played while recording become steps, and a turned knob becomes locks"><br><b>Recording</b><br>What you play becomes steps, and knobs you turn become locks. If you like, each take gets a pattern of its own.</td>
</tr>
</table>

**Also there:** audio loops, recording into the arranger, a clip editor for loops of up to 256 steps, swing, tap tempo, count-in, quantize, step mute, pad pressure, and undo. And you can hear Bitwig on Move's speaker and headphones.

The [manual](https://reuteste.github.io/schwung-bitlock/manual/) explains all of it with 38 animations like these, and has a searchable list of every button combination, and [all pictures](https://reuteste.github.io/schwung-bitlock/manual/pictures.html) shows what Move draws for each device.

## Install

You need:

- Ableton Move with [Schwung](https://github.com/charlesvestal/schwung) (tested with 1.12.0)
- Bitwig Studio 6.2 (tested with 6.2 Beta 3). **Older versions cannot load Bitlock**, because locks use a part of Bitwig's interface that is new in 6.2.
- A USB-C cable between the two

Bitlock has two halves. **Always install both from the same release.**

**1. In Bitwig**

1. Download [`Bitlock.bwextension`](https://github.com/reuteste/schwung-bitlock/releases/latest/download/Bitlock.bwextension) and put it into `Documents/Bitwig Studio/Extensions`.
2. Connect Move. Bitwig should find it by itself. If not, go to Settings → Controllers → Add Controller → Ableton → Move Bitlock, and set both ports to `Ableton Move Standalone Port` (on Windows: `MIDIIN4 (Ableton Move MIDI)` and `MIDIOUT4 (Ableton Move MIDI)`).
3. Switch off any other controller script for Move. Only one can use the connection.

**2. On Move**

1. Open [move.local:7700](http://move.local:7700) on the computer. This is Schwung Manager.
2. Go to Modules → Install Custom Module → From GitHub URL, and enter `reuteste/schwung-bitlock`.
3. Restart Move.

**3. Open it**

Hold **Shift**, touch the **volume knob** and click the **jog wheel**, then choose Bitlock Standalone. It runs instead of Move's own software, which comes back when you leave with **Shift** + **Back**. The combination from above also closes it, even if something is stuck.

Bitlock can also [start when Move powers on](https://reuteste.github.io/schwung-bitlock/manual/#install).

## Your first beat

1. Press a **track button** to choose an instrument track.
2. Play a note on the **pads**, tap a few **steps**, and press **Play**.
3. Turn the **jog wheel** until you see a page you like, such as the filter.
4. **Hold a step and turn a knob.** The step turns yellow: your first lock.
5. Keep holding it and click the **jog wheel** for probability, conditions and repeats.

## Good to know about locks

- **A lock needs a note.** If you lock an empty step, Bitlock puts a note there first.
- **A lock stays on its own track.** It cannot reach a device on another track. In a Drum Machine, a drum's lock reaches only the devices inside its own pad.
- **A lock ends with its note.** Then the knob goes back to its normal value, while an Elektron holds it until the next trig. Longer notes hold it longer.

The other limits are [at the end of the manual](https://reuteste.github.io/schwung-bitlock/manual/#limits).

## How it works

```mermaid
flowchart TB
    M["<b>Ableton Move</b><br>Schwung module<br>pads, knobs, screen"]
    B["<b>Bitwig Studio</b><br>controller extension"]
    C["<b>Your project</b><br>clips, notes, locks"]
    M <-->|"MIDI over USB-C"| B
    B <--> C
```

Bitwig owns everything, and Move only shows it and sends what you do. Notes are launcher clip notes, and locks are Bitwig 6.2's per-note modulations. Your patterns and locks stay in the project and keep playing without Move.

## Build it yourself

<details>
<summary>What you need, and how</summary>

<br>

The scripts are written for macOS. You need Bitwig 6.2 in `/Applications`, JDK 21, Node 20, and [Schwung](https://github.com/charlesvestal/schwung) and [Movy](https://github.com/DimaDake/schwung-movy) checked out beside this repository, with `npm install` done in Movy:

```
some-folder/
├── schwung/
├── schwung-movy/
└── schwung-bitlock/
```

| Command | What it does |
|---|---|
| `./test/run.sh` | Builds both halves and runs all tests that need neither Bitwig nor a Move |
| `./extension/build.sh install` | Builds the Bitwig half and installs it |
| `node move/build.mjs` | Builds the Move half into `move/dist/` |
| `node manual/build.mjs` | Builds the manual, with pictures drawn by Bitlock's own code |
| `node manual/gifs.mjs` | Draws the animations. Needs Chrome and ffmpeg. With names, such as `lock,mono`, only those. |
| `./tools/pack.sh` | Builds everything, packs a release into `dist/` and updates `release.json` |

The Move half also needs Movy's host. With an `aarch64-unknown-linux-gnu` compiler installed, run `SCHWUNG_PIN_TAG=v1.12.0 ./scripts/build-host.sh` and `SCHWUNG_PIN_TAG=v1.12.0 ./scripts/build-schwung-js.sh` in Movy, then `./move/standalone/build-host.sh` here.

| Folder | Content |
|---|---|
| `extension/` | The Bitwig half, in Java |
| `move/` | The Move half, in JavaScript |
| `manual/` | The manual and the pictures of this page |
| `test/` | Tests, with a stand-in for Bitwig |
| `mockup/` | The first playable sketch, in a browser |
| `spike/` | Small experiments that answered questions about Bitwig |

[PROTOCOL.md](PROTOCOL.md) describes the messages between the halves. [PLAN.md](PLAN.md) is the working diary: decisions, measurements, and what was tried where.

</details>

## Something broken?

[Open an issue](https://github.com/reuteste/schwung-bitlock/issues) with your versions of Bitlock, Bitwig and Schwung, and what you pressed. If Move shows a message, the manual [explains it](https://reuteste.github.io/schwung-bitlock/manual/#messages).

## Thanks

- [Schwung](https://github.com/charlesvestal/schwung) by Charles Vestal, which makes all this possible on Move
- [Movy](https://github.com/DimaDake/schwung-movy) by megadake, for the look of the knob pages and the host that runs Bitlock on Move
- [Move Bitwig](https://github.com/pi43r/move-bitwig) by pi43r, the other Bitwig controller for Move. Take a look if you mostly launch clips.

## License

[MIT](LICENSE). The package for Move contains parts of Movy and Schwung, also under MIT, with their licenses inside.

Bitlock is not made or supported by Ableton, Bitwig or Elektron. Their names belong to them.
