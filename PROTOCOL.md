# Wire format, version 12

Every message: `F0 7D 42 4C <type> <data...> F7`, all data bytes below 80. At most 158 bytes.

**Bitwig to Move, state** (types 50-6F). Data starts with a counter (0-127, +1 per state message),
then an index, then the content. Each type + index is a slot: only its newest content is ever
sent, so a slow link skips intermediate values and never falls behind.

| Type | Content |
|---|---|
| 50 TRACK | index 0-63 the main tracks, 64-70 the effect tracks, 71 the master; flags (1 exists, 2 mute, 4 selected: main tracks only), r, g, b (0-127), name. 72: the groups, a byte for each main track: how deep it is in groups (0-7), 8 it is a group, 16 it is open, 32 a group around it is folded |
| 51 TRANSPORT | 0, playing, tempo x10 (hi, lo), fill, arranger (1 it is being recorded, 2 clips play in place of it on some track), beats left of the count-in |
| 52 NOTES | 0, up to 16 notes sounding on the selected track |
| 53 CLIP | 0, exists, end of the loop (its low 7 bits), what the track can hold: 1 notes, 2 audio, end (high bits), start of the loop (hi, lo), which 64 steps are on Move (0-3), length of a step (0 1/4, 1 1/8, 2 1/16, 3 1/32, 4 1/8 triplet, 5 1/16 triplet), loop on, play start (hi, lo). All in steps, at most 256 |
| 54 STEPS | step page 0-3, 16 bytes: 1 trig, 2 locked, 4 all its notes are muted. In pad mode 7 also 8 accent, 16 tied to the note before (without a trig: that note sounds on here), 32 shorter than half a step, 64 several notes; then 16 notes, the one that sounds on each step, and 16 times how often it is struck |
| 55 HEAD | 0, step being played among the 64 on Move, 127 for none; which 64 it is in, 127 for none |
| 56 PAGE | 0, page, device count, per device its number and how many pages (up to 16), length of device name (+64: the device is off), device name, page name. 1: a new page is being filled by clicks in Bitwig, the knob it waits for (0-7, 127 none) |
| 57 PARAM | knob 0-7, exists (3: a clicked knob that is not kept yet, so it goes when another one is clicked), option count (0 = continuous), value (hi, lo), text length, text, name |
| 58 OPTIONS | knob 0-7, option names split by 0A (empty when too long) |
| 59 LOCKED AT | 0, 8 knobs x 10 bytes: which of the 64 steps lock this page's knob, 7 per byte |
| 5A HELD | 0, step (127 none), note count, 4 notes, velocity, length x100 (hi, lo), chance, condition, microtiming +50, retrig, curve +100 (hi, lo), transpose +64, velocity spread, release velocity, gain (50 = 0 dB), pan +100 (hi, lo), timbre +100 (hi, lo), pressure, cycle length, passes (8-bit mask: hi, lo), retrig end velocity +100 (hi, lo), retrig velocity curve +100 (hi, lo) |
| 5B HELD LOCKS | 0, step, page, lock mask (2), 8 amounts (hi, lo), 8192 = 0 |
| 5C LIVE | 0, 8 played values (hi, lo) of the current page |
| 5D LOOPS | 0, how often a track without an input could not record (0-127, then from 0 again): a change is the message |
| 5E PATTERNS | 0, pattern shown, pattern waiting (127 none), 16 flags: 1 has clips, 2 playing, 4 scene exists, 8 this track has a clip, 16 that clip plays, 32 it is being recorded, 64 it waits to be recorded or played |
| 5F DRUMS | 0, 1 on a drum track, note of the first pad, chosen drum's note, 16 flags: 1 pad has a sound, 2 has trigs, chosen drum's name |
| 60 HELD DRUMS | 0, step, which of the 16 drums are on it (3 x 7 bits) |
| 61 MODE | 0, recording, absolute locks, record off the grid |
| 62 SCENES | 0, knobs in the track's scenes, morph (14 bit, 0 = A), shown knobs in A (2 x 7 bits), in B, 8 values of A, 8 of B |
| 63 RACK | 0: view (0 track, 1 chains of a container, 2 devices in a chain), depth, count, failed entries, title. 1 and up: number, flags (1 container, 2 off, 4 empty, 8 has knobs, 16 instrument, 32 note effect, 64 plug-in), name |
| 64 BROWSER | 0: open, total (3 x 7 bits), position from 1 (3 x 7 bits, 0 none), kind of content. 1-4 results, 5-11 filters: flags (1 there, 2 chosen), name. 12: 1 if there is a text search, its text |
| 65 MIXER | track 0-71, as in TRACK: kind of fader (0 volume, 1 pan, 2-7 sends, 8 side of the crossfader: 0 A, middle both, 1 B, 9 stems: the eight places of the group are the stems, not tracks), flags (1 exists, 2 solo, 4 arm, 8 has this fader), value (hi, lo), text. 127: kind, number of kinds without 8 and 9, group of eight (0-8), name; it comes after the faders of that group. Only while the mixer is shown, and only the eight tracks MIX_SHOW asked for |
| 66 VALUE | setting number, value (hi, lo), text |
| 67 INSIDE | 0: how many layers the shown container has, the names of the first three, one per line. For a Polymer: 0, then its oscillator and its filter; the oscillator is empty if it has no page (Scrawl). For Filter+ and Sweep: 0, then "Saturator" or nothing (no other shaper has a page), then the filter, for Sweep both |
| 68 METER | group of eight tracks (0-8, the last one effect tracks and master), their levels, left and right each (0-127). Only the group that is shown: the mixer's, or on the track's own page the one the track is in |
| 69 TUNER | 0, 1 when the shown device is a Tuner, how sure it is (0-127, 0 hears nothing), cents x10 + 500 (hi, lo), Hz x10 (3 x 7 bits), note. Only 0 for other devices |
| 6A SLICES | step page 0-3, on the slice page the lock on its first knob for each of the 16 steps (hi, lo), 8192 = 0. Empty on every other page |
| 6B TRIGGERS | 0, length of the rhythm, its 64 steps as in RHYTHM / 1, the step it is at, 127 when it does not run |
| 6C CHORDS | 0-3 | the own chords of this track, four places each: how many notes, then the notes, low to high |
| 6D STEMS | stem 0-7: flags (1 exists, 2 mute), name. Its volume and solo come as MIXER |
| 6E CLIPS | row 0-3 of the pads: its track, then for 16 patterns 1 there is a clip, 2 it plays, 4 it will play, 8 it is recorded, 16 it will be recorded, 32 it will stop. Only the four tracks CLIP_ROWS asked for |
| 6F SYNCED | 0; everything has been sent once |

**Bitwig to Move, control**

| Type | Content |
|---|---|
| 40 WELCOME | version, session (hi, lo); the counter restarts at 0 |
| 41 PONG | counter of the last state message (127 before the first) |
| 42 HELLO? | Bitwig has just started or does not know this Move: please send HELLO |
| 43 BYE | Bitwig side closed |

**Move to Bitwig**

| Type | Content |
|---|---|
| 01 HELLO | version, session (hi, lo); repeated every second until WELCOME |
| 02 PING | nothing, every second |
| 03 RESYNC | nothing: a message was lost, send everything again |
| 04 BYE | nothing |
| 10 SELECT | track index |
| 11 PLAY | 1 or 0 |
| 12 HOLD | step, 127 for none |
| 13 TRIG | step, 1 on / 0 clear, note, velocity |
| 14 FIELD | field 0-11 or 16-21 (order as on the held-step pages), value (hi, lo), note for empty steps, steps... |
| 15 LOCK | page, knob, amount (hi, lo; 8192 removes), note for empty steps, steps... |
| 16 KNOB | page, knob, value (hi, lo) |
| 17 PAGE | page |
| 18 LENGTH | end of the loop in steps, 1-256: the low 7 bits, and the high ones if there are any |
| 19 PITCH | 0 replace / 1 add or remove / 2 that drum on or off / 3 exactly the notes of CHORD, note, velocity, steps... |
| 1A CLEAR LOCKS | page, knob: in the whole clip |
| 1B COPY | step |
| 1C PASTE | step |
| 1D UNDO | 0 undo, 1 redo |
| 1E MUTE | track 0-71: on/off |
| 1F FILL | 1 or 0 |
| 20 LAUNCH | pattern |
| 21 COPY PATTERN | from, to |
| 22 CLEAR PATTERN | pattern |
| 23 LANE | note of the drum the steps show |
| 24 PAD BASE | note of the first pad |
| 25 REC | 1 or 0 |
| 26 PLAYED | 1 down / 0 up, note, velocity: only while recording. In pad mode 7 also 1 tied + 2 short, and how often it is struck |
| 27 KNOB REC | page, knob, value (14 bit): locks each coming trig until KNOB FREE |
| 28 KNOB FREE | page, knob |
| 29 MORPH | 14 bit |
| 2A SCENE SET | 0 A / 1 B, page, knob, value (14 bit) |
| 2B SCENE CLEAR | 0 A / 1 B, page, knob |
| 2C GENERATE | note, velocity spread, knob to lock (127 none), its spread in %, seed (14 bit), 64 steps (10 x 7 bits) |
| 2D SETTING | setting number, value (hi, lo) |
| 2E ENTER | device number, or in view 1 the chain: 0-15 layer, 63 the chosen pad, 64 and up FX slot |
| 2F LEAVE | 0 |
| 30 DEVICE | 0 on/off (in view 1: mutes this layer, or 63 the chosen pad), 1 remove or 3 copy it right behind itself, device number / 2 move, device number, its new place in the chain / 4, 0: the device whose page is shown on/off |
| 31 BROWSE | 0 add at the end, 1 replace or 2 add before, device number |
| 32 BROWSER_CMD | 0 cancel; 1 load; 2 move, 64 + steps; 3 kind of content, 64 + steps; 4 filter, column, 64 + steps; 5 filter to all, column |
| 33 NEW_TRACK | 0 instrument, 1 audio, 2 effect |
| 34 MIX_SHOW | kind of fader as in MIXER, group of eight tracks (0-8, the last one effect tracks and master) / 127 closes the mixer. When groups are folded, 8 more bytes: the tracks that stand there, 127 none |
| 35 MIX_SET | track 0-71, kind, value (hi, lo). The master has no sends and no side. For kind 9 the stem 0-7 stands in place of the track |
| 36 MIX_SWITCH | 0 solo or 1 arm, track 0-71 / 2 solo or 3 mute, stem 0-7. Bitwig does not arm a track without an input: only MIXER tells whether it did |
| 37 QUANTIZE | grid (0 1/4, 1 1/8, 2 1/16, 3 1/32, 4 1/8 triplet, 5 1/16 triplet), strength in % |
| 38 DOUBLE | nothing |
| 39 TAKE | 0 play or 1 delete, pattern |
| 3A CHORD | up to 8 notes: the chord of a new trig, in pad mode 3 and up. Sent just before TRIG, FIELD, LOCK, GENERATE or PITCH, which then name its lowest note |
| 3B RHYTHM | of Trigger mode, for this track: 0, step, on or off / 1, length 1-64 / 2, all 64 steps in 10 bytes, 7 each, the lowest bit first |
| 3C HAND | how many, then note and velocity of each: all pads that are held in Trigger mode. 0 when the last one is let go |
| 3D OWN_CHORD | place 0-15, then its notes, up to 8; none empties it. Of pad mode 6, for this track |
| 3E STEP_MUTE | 1 mute / 0 play again, steps...: all notes of these steps, on a drum track those of the chosen drum |
| 3F TAP | 0: one tap of the tempo |
| 70 FREE_KNOB | knob 0-7 of the page of clicked knobs: it is not kept any longer |
| 71 SEARCH | how many letters, the whole text of the browser's search, up to 24 |
| 72 LOOP | on an audio track. 0, clip 0-15: its step was pressed, so it is recorded, ended, cancelled, played or stopped / 1, clip: delete it |
| 73 LET_GO | 0: end the notes that latch and the arpeggiator hold |
| 74 FOLD | track 0-63: a group is folded or opened, in Bitwig too |
| 75 CLIP_ROWS | the tracks of the four pad rows, 127 none. Four times 127 when the clips are not shown |
| 76 CLIP_CMD | 0 play, stop or choose, or 1 delete, track, pattern / 2 copy, to track, to pattern, from track, from pattern. On a group: all clips in it |
| 77 WINDOW | which 64 steps of the clip Move shows, 0-3 |
| 78 TRANSPOSE | 64 + half steps: the whole clip |
| 79 ARRANGE | 0 record into the arranger, or end it / 1 the arranger plays again on all tracks |
| 7A LEARN | 1, device number as in PAGE: make a new Remote Controls page there (or use the page shown, if it has no knob) and wait for clicks on knobs in Bitwig / 0 end it |
| 7B LINE | what, value, ...: only in pad mode 7. 0 a note: note, velocity, 1 tied + 2 short + 4 only the pitch if there is a note, how often it is struck, steps 0-63. 1 accent: velocity, steps. 2 tie: 0 off / 1 on / 2 hold in place of what is there, steps. 3 short: 0 / 1, steps. 4 roll: 1-8, steps. 5 move: 64 + half steps, steps; one step up or down stays in the key if the pads do. 6 turn the loop: 63 back / 65 on. 7 new notes: the lowest root, two bytes of chance. 8 the notes before that: 0 |

Settings: 0 absolute locks, 1 record off the grid, 2 erase old notes, 3 new take, 4 swing, 5 its amount, 6 its rate, 7 accent, 8 its rate,
9 fixed velocity, 10 tempo x10, 11 click, 12 its volume, 13 key, 14 scale, 15 pads in key, 16 launch quantize of the clip (0 as the project), 17 pad mode of the track (0 auto, 1 drum, 2 keys, 3 chord, 4 trigger, 5 build, 6 own),
18 1 = LIVE is not sent, 19 1 = METER is not sent,
20 the switches of pad mode 5, for this track: bits 0-7 3rd, 5th, 7th, 9th, 11th, 13th, sus2, sus4, 8 open, 9 bass, 10-12 how often turned, 13 it was ever set (0 = 3rd and 5th),
21-24 its four stored sets: bits 0-7 as before, 8 it was ever set (0 = triad, 7th, 9th, sus4),
25 the notes of the scale: bits 0-11, half steps above the key (0 = Bitwig has not told yet), 26 how many scales Bitwig has. Both are only sent to Move.
27 how the clip starts: 0 as the project, 1 from its start, 2 legato, 3 legato or in sync, 4 in sync, 28 launch quantize of the project (0 off, 1-8 as 2-9 in setting 16),
29-35 the arpeggiator of the pads, for this track: 29 pattern (0 off, 1-17 in Bitwig's order), 30 rate (0-7: 1/4, 1/4T, 1/8 and so on to 1/32T), 31 octaves (0-4), 32 gate in %, 33 latch (0 off, 1 chord, 2 toggle), 34 humanize in %, 35 1 = pressure is the velocity,
36 1 = the pads send no pressure, 37 how long a loop is recorded (0 by hand, 1-5: 1, 2, 4, 8, 16 bars), 38 what comes after it (0 play it, 1 record the next free clip, 2 stop, 3 the clip before, 4 any clip, 5 the arranger), 39 count-in (0 none, 1, 2, 3: 1, 2, 4 bars), 40 the crossfader,
41-45 the clip that is shown: 41 loop start, 42 its length, 43 play start, all in steps, 44 loop on, 45 length of a step as in CLIP, kept for the track.
Key and scale are Bitwig's own. The scale is a place in Bitwig's list, its name is the text of setting 14.

The slice page is the last page of every Sampler, named "Slice". Its knob 7 is how many slices there are, in 64ths (0 not set). It arrives as PARAM
and is set with KNOB like the others, but no lock, scene or generator reaches it. It is kept in the project by track, drum and device number.
Bitwig's "Select" takes the value down to one of 128 steps and shares these evenly among the slices: `Slices.java` and `move/slices.mjs` do the same sums.

Device numbers in PAGE: 0-5 on the track, 6 the mix, 7 the knobs clicked in Bitwig, 8 the remotes of the track, 9 those of the project, 10 and up inside the chosen drum pad, 20 and up in the open container.

14-bit values are (hi, lo) with 7 bits each; 0..1 is 0..16383, amounts are 8192 + amount x 8191.

Loss shows as a jump in the counter, or as a PONG counter that does not match. Either way Move asks
for RESYNC. No PONG for 4 s: Move says HELLO again. No PING for 5 s: Bitwig stops sending.

Pads are plain MIDI on channel 1, not SysEx: notes, and polyphonic pressure (A0, note, value), at most one every 20 ms for each pad.
