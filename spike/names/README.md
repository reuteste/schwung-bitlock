# Device names

A small Bitwig test, separate from Bitlock. It loads each of Bitwig's own devices on a scratch track, reads all remote pages
and knobs, and deletes the device again. It only works in a project called `LOCKTEST scratch`, on its own track.

- [DEVICES.md](DEVICES.md): the list to read
- [devices.json](devices.json): the same with start value, centre, step count and option names

Read on 2026-12-28 from Bitwig 6.2 Beta 3: 152 devices, 321 pages, 1971 knobs, none failed. The 29 devices with no page or
with a repeated page were read again with long waits: same result.

## Run it again

1. `./build.sh install`, then add Generic > Device Names under Settings > Controllers.
2. Open `LOCKTEST scratch` and write a command to `run/cmd.txt`: `go` (all), `go Polysynth, Tuner`, `slow Tuner` (long
   waits), `state` or `stop`. All devices take about three minutes. Leave Bitwig alone meanwhile.
3. Copy `run/devices.json` here, then `node report.mjs` checks it and writes DEVICES.md. Change the date and version in
   `report.mjs` first.
4. Remove the controller, `./build.sh remove`, close the project without saving.

## What it showed

- 13 devices have more than four pages, Phase-4 has 15. Bitlock shows the first four, so 43 pages cannot be reached.
- 11 devices have no page at all: FX Grid, FX Selector, Harmonize, HW CV Instrument, Instrument Selector, Note FX Layer,
  Note FX Selector, Note Grid, Note MOD, Stereo Split, Time Shift. Tuner has a page without knobs.
- 18 devices repeat one of their pages as "Common" or "Envelope".
- 8 pages use the same knob name twice, so a knob is known by page and position, not by name alone.
- Pages and knobs together tell 135 of the 141 devices with pages apart. The rest are look-alikes: HW Instrument and
  Instrument Layer, and v9 Crash, Hat Closed, Hat Open and Ride.
- On/off knobs name their options "false" and "true".
- Not tested: which name Bitwig reports for a renamed device.
