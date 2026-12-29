# Bitwig devices: remote pages and knobs

Read from Bitwig 6.2 Beta 3 on 2026-12-28 by `spike/names` (152 devices, 321 pages, 1971 knobs). In brackets: the value a new device
starts with, or its options. "centre" means the knob has a middle. "-" is an empty knob. The full data is in `devices.json`.

## audio-effect

### Amp

Holds devices: Pre FX, Post FX

1. **Main**: Drive (+25.4 dB), Mode (8 options), Bias (29.5 %), Sag (15.1 %), Stereo (false / true), Mix (52.0 %), Wet Gain (0.0 dB), Mix (100 %)
2. **Pre / Post**: Lo (91.4 Hz), Hi (10.4 kHz), Lo (92.4 Hz), Hi (9.52 kHz), Mid (-2.7 dB), InMidFreq (613 Hz), Mid (+0.5 dB), OutMidFreq (780 Hz)
3. **Cabinet**: Width (82.3 cm), Height (58.7 cm), Depth (14.2 cm), Reflect (22.1 %), Color (73.5 %), Hue (8 options), Phase (false / true), Mix (52.0 %)

### Audio MOD

Holds devices: FX

1. **Global**: Gain (0.0 dB), Depth (1.00), Curve (0.00 %), -, -, -, -, Wet Mix (100 %)
2. **Filter/EF**: Filter Type (lowpass12 / lowpass24 / bandpass / bandpass12 / highpass12 / highpass24), Cutoff (19.9 kHz), Reso (0.00 %), -, Env Follow (false / true), Attack (4.57 ms), Rel. (20.9 ms), -

### Audio Receiver

Holds devices: Source FX

1. **Mix**: Src Gain (0.0 dB, centre), Mix (100 %), -, -, -, -, -, -

### Bit-8

Holds devices: Wet FX

1. **Bit**: Q Amt (-39.1 dB), Gate Thr. (-58.2 dB), Freq (12.9 kHz), Jitter (25.5 %), -, -, St. Width (100 %), Mix (100 %)

### Blur

1. **Blur**: Time 1L (2.88 ms), Time 2L (4.34 ms), FB 1L (50.0 %), FB 2L (50.0 %), Time 1R (8.51 ms), Time 2R (5.19 ms), FB 1R (50.0 %), FB 2R (50.0 %)
2. **Common**: Time 1L (2.88 ms), Time 2L (4.34 ms), Time 1R (8.51 ms), Time 2R (5.19 ms), -, -, -, Mix (100 %)
3. **Envelope**: FB 1L (50.0 %), FB 2L (50.0 %), FB 1R (50.0 %), FB 2R (50.0 %), -, -, -, -

### Chain

Holds devices: CHAIN

1. **Chain**: Wet Gain (0.0 dB, centre), Mix (100 %), -, -, -, -, -, -

### Chorus+

1. **Main**: Tone/FB (50.0 %), Bal/Width (50.0 %), Speed (33.3 %), Depth (50.0 %), Mode (CE / DD / 8v / x2), -, -, Mix (50.0 %)

### Chorus

Holds devices: Wet FX

1. **Chorus**: Delay (14.5 ms), LFO Rate (0.31 Hz), LFO % (16.0 %), LFO Phase (25.0 %), High Cut (6.70 kHz), Width (100 %), Wide (false / true), Mix (30.8 %)
2. **Common**: Delay (14.5 ms), LFO Rate (0.31 Hz), LFO % (16.0 %), LFO Phase (25.0 %), High Cut (6.70 kHz), Width (100 %), Wide (false / true), Mix (30.8 %)

### Comb

1. **Comb**: Frequency (267 Hz), Feedback (69.5 %, centre), -, -, -, -, -, Mix (100 %)
2. **Common**: Frequency (267 Hz), Feedback (69.5 %, centre), -, -, -, -, -, Mix (100 %)

### Compressor+

Holds devices: Sidechain FX

1. **Primary**: Threshold (-12.0 dB), Ratio (1:2.00), Attack (24.4 ms), Release (125 ms), Mode (Vanilla / Smooth / Over / Glue / Resist / Smash), Auto (0.00 %), VCA Color (Clear / Prism / Transistor / Saturate), Make-up (0.0 dB, centre)
2. **GR**: Threshold (-12.0 dB), Ratio (1:2.00), Knee (0.00 %), Relax (0.00 %), GR Mode (Standard / Beyond / Dual), Ratio+ (1:2.00), Low Lift (0.00 %, centre), Auto (0.00 %)
3. **Color**: Threshold (-12.0 dB), Ratio (1:2.00), St. Indy (50.0 %), St. Mode (Flat / Low / Air / Max), Input (0.0 dB, centre), VCA Color (Clear / Prism / Transistor / Saturate), Mix (100 %), Make-up (0.0 dB, centre)
4. **Bands**: Lo % (100 %, centre), Lo Mid % (100 %, centre), Hi Mid % (100 %, centre), Hi % (100 %, centre), Low Time (0.00 %, centre), Lo Mid T (0.00 %, centre), Hi Mid T (0.00 %, centre), Hi Time (0.00 %, centre)

### Compressor

1. **Comp**: Input (0.0 dB, centre), Threshold (-20.0 dB), -, Attack (1.00 ms), Release (104 ms), -, Ratio (2.00:1), Output (0.0 dB, centre)

### Convolution

Holds devices: Wet FX

1. **Page 1**: Tune (0.00 st, centre), Tone (0.0 dB, centre), St. Width (100 %), Wet Gain (-20.0 dB), Pre-delay (0.00 ms), -, -, Mix (35.0 %)

### DC Offset

1. **Page 1**: DC (0.00, centre), -, -, -, -, -, -, -

### De-Esser

1. **Main**: Freq (4.98 kHz), Filter Type (High-pass (2-pole) / High-pass (4-pole)), Monitor (false / true), Amount (100 %), -, -, -, -

### Delay+

Holds devices: FB FX

1. **Tone**: Blur (0.00 %), BlurMode (No Blur / Soft / Wide / Still / Space / Reverse), Forever (false / true), Ducking (0.00 %), Lo Cut (69.7 Hz), Hi Cut (3.08 kHz), FB (35.0 %), Mix (33.3 %)
2. **Time**: Unit (Seconds / 16th / 8th / 4th), Time (333 ms), Beats (8 options), Unit % (0.00 %, centre), Detune (0.00 ms, centre), StDetune (false / true), FB (35.0 %), Mix (33.3 %)
3. **Details**: Up.Rate (10.0 Hz), Model (Repitch / Fade), ClipLvl (0.0 dB), ClipMode (Soft Clip / Hard Clip / Comp.), Pattern (Mono / Stereo / Ping L / Ping R), St. Width (100 %), Width+FB (false / true), Crossfeed (false / true)

### Delay-1

Holds devices: FB FX

1. **Delay**: Use 16ths (false / true), Delay (1.00 s), Beats (16 options), Offset (0.00 %, centre), Low (69.7 Hz), High (3.08 kHz), Feedback (-7.0 dB), Mix (47.0 %)

### Delay-2

Holds devices: FB FX

1. **Time**: Beats L (16 options), Use 16s L (false / true), Delay L (1.00 s), Offset L (0.00 %, centre), Beats R (16 options), Use 16s R (false / true), Delay R (1.00 s), Offset R (0.00 %, centre)
2. **Sound**: Cross R→L (-8.0 dB), FB L (-35.6 dB), Cross L→R (-4.7 dB), FB R (-8.4 dB), Detune (+9 cents), Rate (0.11 Hz), High (7.21 kHz), Low (111 Hz)
3. **Global**: Input L (Left In / Mono / Right In), Input R (Left In / Mono / Right In), -, -, -, -, St. Width (100 %), Mix (33.0 %)
4. **Common**: Beats L (16 options), Beats R (16 options), FB L (-35.6 dB), FB R (-8.4 dB), Low (111 Hz), High (7.21 kHz), St. Width (100 %), Mix (33.0 %)

### Delay-4

Holds devices: Pre 1, Pre 2, Pre 4, Pre 3, FB 1, FB 2, FB 3, FB 4, FX

1. **Filters**: Low 1 (20.0 Hz), High 1 (20.0 kHz), High 2 (20.0 kHz), Low 2 (20.0 Hz), High 3 (20.0 kHz), Low 3 (20.0 Hz), High 4 (20.0 kHz), Low 4 (20.0 Hz)
2. **Delays**: Beats 1 (16 options), Offset (0.00 %, centre), Beats 2 (16 options), Offset (0.00 %, centre), Beats 3 (16 options), Offset (0.00 %, centre), Beats 4 (16 options), Offset (0.00 %, centre)
3. **Out/Pan**: Output 1 (-6.0 dB, centre), Pan 1 (0.00, centre), Output 2 (-6.0 dB, centre), Pan 2 (0.00, centre), Output 3 (-6.0 dB, centre), Pan 3 (0.00, centre), Output 4 (-6.0 dB, centre), Pan 4 (0.00, centre)
4. **Send 1/2**: FB 1 (-Inf dB), 1→2 (-Inf dB), 1→3 (-Inf dB), 1→4 (-Inf dB), 2→1 (-Inf dB), FB 2 (-Inf dB), 2→3 (-Inf dB), 2→4 (-Inf dB)
5. **Send 3/4**: 3→1 (-Inf dB), 3→2 (-Inf dB), FB 3 (-Inf dB), 3→4 (-Inf dB), 4→1 (-Inf dB), 4→2 (-Inf dB), 4→3 (-Inf dB), FB 4 (-Inf dB)
6. **Common**: Gain 1 (-12.0 dB), Gain 2 (-Inf dB), Gain 3 (-Inf dB), Gain 4 (-Inf dB), -, -, Gain % (0.0 dB), Mix (50.0 %)

### Distortion

Holds devices: Wet FX

1. **DIST**: Drive (+26.5 dB), Slew (+62.2 dB), DC Bias (-Inf dB), Wet Gain (-0.6 dB, centre), Freq (932 Hz), Gain (+16.7 dB), Lo Cut (233 Hz), Hi Cut (5.34 kHz)

### Dual Pan

1. **Page 1**: Pan L (-1.00, centre), Pan R (1.00, centre), Pan Law (Equal Gain / Hybrid), -, -, -, -, -

### Dynamics

Holds devices: Sc FX

1. **Dyn**: Hi Thresh (-10.0 dB), Hi Ratio (1:1, centre), Hi Knee (+6.0 dB), Attack (2.24 ms), Lo Thresh (-30.0 dB), Lo Ratio (1:1, centre), Lo Knee (+6.0 dB), Release (191 ms)
2. **Gain**: In Gain (0.0 dB, centre), Mode (Peak / RMS), -, -, -, -, -, Output (0.0 dB, centre)
3. **Common**: Hi Thresh (-10.0 dB), Hi Ratio (1:1, centre), Lo Thresh (-30.0 dB), Lo Ratio (1:1, centre), Attack (2.24 ms), Release (191 ms), Mode (Peak / RMS), Output (0.0 dB, centre)

### EQ+

1. **Gains**: 1 Gain (0.0 dB, centre), 2 Gain (0.0 dB, centre), 3 Gain (0.0 dB, centre), 4 Gain (0.0 dB, centre), 5 Gain (0.0 dB, centre), 6 Gain (0.0 dB, centre), 7 Gain (0.0 dB, centre), 8 Gain (0.0 dB, centre)
2. **Freqs**: 1 Freq (80.0 Hz), 2 Freq (160 Hz), 3 Freq (320 Hz), 4 Freq (640 Hz), 5 Freq (1.28 kHz), 6 Freq (2.50 kHz), 7 Freq (5.00 kHz), 8 Freq (10.0 kHz)
3. **Qs**: 1 Q (1.00), 2 Q (1.00), 3 Q (1.00), 4 Q (1.00), 5 Q (1.00), 6 Q (1.00), 7 Q (1.00), 8 Q (1.00)

### EQ-2

1. **EQ**: Lo Type (High-pass (2-pole) / High-pass (4-pole) / Bell / Low-shelf), Lo Gain (0.0 dB, centre), Lo Freq (80.0 Hz), Lo Q (0.71), Hi Type (Low-pass (2-pole) / Low-pass (4-pole) / Bell / High-shelf), Hi Gain (0.0 dB, centre), Hi Freq (3.60 kHz), Hi Q (0.71)
2. **Common**: Lo Type (High-pass (2-pole) / High-pass (4-pole) / Bell / Low-shelf), Lo Gain (0.0 dB, centre), Lo Freq (80.0 Hz), Lo Q (0.71), Hi Type (Low-pass (2-pole) / Low-pass (4-pole) / Bell / High-shelf), Hi Gain (0.0 dB, centre), Hi Freq (3.60 kHz), Hi Q (0.71)

### EQ-5

1. **Gain**: 1 Gain (0.0 dB, centre), 2 Gain (0.0 dB, centre), 3 Gain (0.0 dB, centre), 4 Gain (0.0 dB, centre), 5 Gain (0.0 dB, centre), Amount (100 %), Shift (0.00 st, centre), Output (0.0 dB, centre)
2. **Freq**: 1 Freq (80.0 Hz), 2 Freq (400 Hz), 3 Freq (1.31 kHz), 4 Freq (3.60 kHz), 5 Freq (12.0 kHz), Amount (100 %), Shift (0.00 st, centre), Output (0.0 dB, centre)
3. **Q**: 1 Q (0.71), 2 Q (0.71), 3 Q (0.71), 4 Q (0.71), 5 Q (0.71), Amount (100 %), Shift (0.00 st, centre), Output (0.0 dB, centre)
4. **Type**: 1 Mode (High-pass (2-pole) / High-pass (4-pole) / Bell / Low-shelf), 2 Mode (Bell / Notch), 3 Mode (Bell / Notch), 4 Mode (Bell / Notch), 5 Mode (Low-pass (2-pole) / Low-pass (4-pole) / Bell / High-shelf), Amount (100 %), Shift (0.00 st, centre), Output (0.0 dB, centre)
5. **On/Off**: 1 On (false / true), 2 On (false / true), 3 On (false / true), 4 On (false / true), 5 On (false / true), Amount (100 %), Shift (0.00 st, centre), Output (0.0 dB, centre)
6. **Common**: 1 Freq (80.0 Hz), 2 Freq (400 Hz), 3 Freq (1.31 kHz), 4 Freq (3.60 kHz), 5 Freq (12.0 kHz), -, -, Shift (0.00 st, centre)
7. **Envelope**: 1 Gain (0.0 dB, centre), 2 Gain (0.0 dB, centre), 3 Gain (0.0 dB, centre), 4 Gain (0.0 dB, centre), 5 Gain (0.0 dB, centre), -, -, Output (0.0 dB, centre)

### EQ-DJ

1. **EQ-DJ**: Lo Gain (0.0 dB, centre), Mid Gain (0.0 dB, centre), Hi Gain (0.0 dB, centre), Hi Freq (3.89 kHz), Lo On (false / true), Mid On (false / true), Hi On (false / true), Lo Freq (339 Hz)
2. **Common**: Lo Freq (339 Hz), Hi Freq (3.89 kHz), -, -, Lo Gain (0.0 dB, centre), Mid Gain (0.0 dB, centre), Hi Gain (0.0 dB, centre), -
3. **Envelope**: Lo Gain (0.0 dB, centre), Mid Gain (0.0 dB, centre), Hi Gain (0.0 dB, centre), -, -, -, -, -
4. **Mixer**: Hi Gain (0.0 dB, centre), Mid Gain (0.0 dB, centre), Lo Gain (0.0 dB, centre), -, -, -, -, -

### FX Grid

Holds devices: Post FX, Pre FX


### FX Layer

Holds devices: layers

1. **Page 1**: Wet Gain (0.0 dB, centre), Mix (100 %), -, -, -, -, -, -

### FX Selector

Holds devices: layers


### Filter+

Holds devices: Post FX, Pre FX

1. **Filter+**: LFO Skew (50.0 %, centre), Timebase (19 options), Wave (Triangle / Pulse / Sine / Teeth), LFO Ster. (90 °, centre), St. Width (100 %), Pan (0.00 %, centre), Wet Gain (0.0 dB, centre), Mix (100 %)
2. **Low-pass MG**: Cutoff (1.05 kHz), Reso (60.0 %), Drive (0.0 dB), Keytrack (0.00 %), Ctf Mod (120.00 st, centre), -, -, -
3. **LFO**: Wave (Triangle / Pulse / Sine / Teeth), Skew (50.0 %, centre), PhaseMod (0.00 %), RateMod (0.00, centre), Rate (1.00), Timebase (19 options), Phase (0 °, centre), Bipolar (false / true)

### Filter

1. **Filter**: Freq (262 Hz), Reso (50.0 %), Mode (8 options), -, Pre (0.0 dB, centre), Post (0.0 dB, centre), -, -
2. **Common**: Freq (262 Hz), Reso (50.0 %), Mode (8 options), -, Pre (0.0 dB, centre), Post (0.0 dB, centre), -, -

### Flanger+

1. **Main**: Color (50.0 %), Feedback (50.0 %), Speed (0.50 Hz), Depth (50.0 %), Mode (DP / MX / TFX / WA), Alt Mode (false / true), Stereo (false / true), Mix (50.0 %)

### Flanger

Holds devices: Wet FX

1. **Flanger**: Delay (0.73 ms), Neg FB (false / true), FB (82.2 %), LFO Rate (0.44 Hz), LFO % (18.5 %), LFO Wave (Sine / Triangle / Square / Ramp / Saw / Random), Wide (false / true), St. Width (66.0 %)

### Focus

1. **Page 1**: Lo Boost (0.00 %), Cut Gain (0.00 %), Hi Boost (0.00 %), Color (Clean / Tube / Transistor), Lo Freq (200 Hz / 300 Hz / 500 Hz / 700 Hz / 1 kHz), Cut Freq (11 options), Hi Freq (1.5 kHz / 2 kHz / 3 kHz / 4 kHz / 5 kHz), -

### Freq Shifter+

Holds devices: Wet FX

1. **Page 1**: Shift (0.00 %, centre), Range (0.10), Unit (19 options), Feedback (0.00 %, centre), FB ↕ (100 %, centre), Delay? (false / true), Delay (125 ms), Mix (100 %)
2. **Page 2**: Mode (Rough / Normal / Better / Excellent), One-way? (false / true), Lo Cut (8.66 Hz), Hi Cut (26.6 kHz), All-pass? (false / true), Phase (0 °, centre), Right Ø (0 °, centre), Mix (100 %)

### Freq Shifter

1. **Shift**: Shift (30.1 %), Range (5.68 Hz), Left ± (0.00 %, centre), -, -, -, -, Mix (59.0 %)
2. **Common**: Shift (30.1 %), Range (5.68 Hz), Left ± (0.00 %, centre), -, -, -, -, Mix (59.0 %)

### Freq Split

Holds devices: 3, 2, 1, 4, Post FX, Pre FX

1. **Split Controls**: Splits (16.00), Direction (← / ↔ / →), -, Fade (0.00 %), Nudge (0.00, centre), Spin (0.00 %, centre), Bend (0.00 %, centre), Pinch (0.00 %, centre)
2. **Channels**: 1 Gain (0.0 dB), 1 Pan (0.00 %, centre), 2 Gain (0.0 dB), 2 Pan (0.00 %, centre), 3 Gain (0.0 dB), 3 Pan (0.00 %, centre), 4 Gain (0.0 dB), 4 Pan (0.00 %, centre)
3. **Master**: 1 On (false / true), 2 On (false / true), 3 On (false / true), 4 On (false / true), Limiter (false / true), Max Lvl (0.0 dB), Display (Pre / Post), Mix (100 %)

### Gate

Holds devices: Sidechain FX

1. **Gate**: Threshold (-40.1 dB), Depth (+120 dB), Attack (0.91 ms), Release (5.82 ms), -, -, -, -

### HW CV Out

1. **Main**: Value (0.00 %, centre), Smooth (1.00 ms), -, -, -, -, -, -

### HW Clock Out

1. **Main**: U1 Mode (CLOCK / during PLAY / on PLAY / on STOP / on NOTE / OFF), U1 Count (1), U1 Unit (16 options), U1 Pulse (0.5 ms / 1 ms / 5 ms / 10 ms / 50%), U2 Mode (CLOCK / during PLAY / on PLAY / on STOP / on NOTE / OFF), U2 Count (2), U2 Unit (16 options), U2 Pulse (0.5 ms / 1 ms / 5 ms / 10 ms / 50%)

### HW FX

1. **Gain**: Output (0.0 dB), Input (0.0 dB), -, -, -, -, -, Mix (100 %)
2. **Common**: Output (0.0 dB), Input (0.0 dB), -, -, -, -, -, Mix (100 %)

### Harmonic Split

Holds devices: Nons, Harmonics B, Harmonics A, Post FX, Pre FX

1. **Split Controls**: Lo Freq (80.0 Hz), Hi Freq (1.50 kHz), Tilt (0.0 dB, centre), Thresh. (-120 dB), Pattern (2), Harmonics (0), -, Sens. (50.0 %)
2. **Channels**: A Gain (0.0 dB), A Pan (0.00, centre), B Gain (0.0 dB), B Pan (0.00, centre), Non Gain (0.0 dB), Non Pan (0.00, centre), -, -
3. **Master**: A On (false / true), B On (false / true), Non On (false / true), -, -, Display (Pre / Post), -, Mix (100 %)

### LFO MOD

Holds devices: FX

1. **LFO1**: LFO1 Shape (7 options), LFO1 Bipolar (false / true), LFO1 Retrigger (false / true), Phase (0.00 %), Depth (100 %), LFO1 Sync Option (time_seconds / time_beat / time_dotted / time_triplets), Rate (1.00 Hz), LFO1 Temposync (12 options)
2. **LFO2**: LFO2 Shape (7 options), LFO2 Bipolar (false / true), LFO2 Retrigger (false / true), Phase (0.00 %), Depth (100 %), LFO2 Sync Option (time_seconds / time_beat / time_dotted / time_triplets), Rate (1.00 Hz), LFO2 Temposync (12 options)
3. **Mix**: -, -, -, -, -, -, -, Wet Mix (100 %)
4. **Common**: Rate (1.00 Hz), LFO1 Shape (7 options), Depth (100 %), -, Rate (1.00 Hz), LFO2 Shape (7 options), Depth (100 %), Wet Mix (100 %)

### Ladder

1. **Filter**: Freq (236 Hz), Reso (77.0 %), Pre (0.0 dB, centre), Post (0.0 dB, centre), Env % (+45.00 st, centre), LFO % (0.00 st, centre), EF % (+50.40 st, centre), Mode (15 options)
2. **ADSR**: Env A (0.00 %), Env D (72.5 %), Env S (0.00 %), Env R (0.00 %), Vel (100 %), Env % (+45.00 st, centre), -, -
3. **LFO**: Rate (0.50 Hz), Phase (0 °, centre), LFO % (0.00 st, centre), Wave (7 options), Retrig (false / true), -, -, -
4. **EF**: EF Atk (15.0 ms), EF Rel (34.7 ms), EF % (+50.40 st, centre), -, -, -, -, -

### Loud Split

Holds devices: Quiet, Mid, Loud, Pre FX, Post FX

1. **Absolute Splits**: Relative (false / true), Hi Thresh (-30.0 dB), Hi Knee (+6.0 dB), Rise Time (2.00), Tilt (0.0 dB, centre), Lo Thresh (-85.0 dB), Lo Knee (+6.0 dB), Fall Time (8.00)
2. **Relative Splits**: Relative (false / true), Rel Hi Thr. (-6.0 dB), Hi Knee (+6.0 dB), Rise Time (2.00), Tilt (0.0 dB, centre), Rel Lo Thr. (-35.0 dB), Lo Knee (+6.0 dB), Fall Time (8.00)
3. **Channels**: Loud Gain (0.0 dB), Loud Pan (0.00 %, centre), Mid Gain (0.0 dB), Mid Pan (0.00 %, centre), Quiet Gain (0.0 dB), Quiet Pan (0.00 %, centre), -, -
4. **Master**: Loud On (false / true), Mid On (false / true), Quiet On (false / true), -, -, Display (Pre / Post), -, Mix (100 %)

### Mid-Side Split

Holds devices: Mid, Side

1. **M/S**: M Gain (0.0 dB, centre), S Gain (0.0 dB, centre), -, -, -, -, -, -

### Multiband FX-2

Holds devices: Low, High

1. **F-Split**: Freq (647 Hz), -, -, -, -, -, -, -

### Multiband FX-3

Holds devices: Low, High, Mid

1. **Main**: Lo Gain (0.0 dB, centre), Mid Gain (0.0 dB, centre), Hi Gain (0.0 dB, centre), Mix (100 %), Lo Freq (284 Hz), Hi Freq (2.84 kHz), -, -

### Note MOD

Holds devices: FX, Note FX


### Oscilloscope

1. **Common**: A Gain (0.0 dB), B Gain (0.0 dB), A Channel (L / R / M / S), B Channel (Off / L / R / M / S / Ext), Mode (A / B / Note / Free / on Play), Trig Lvl (0.05, centre), Hold (0.00 ms), Slope (↑ / ↓)

### Over

Holds devices: Wet FX

1. **Page 1**: Threshold (0.0 dB), Knee (0.00 %), Tilt (0.00 %, centre), MB Blend (50.0 %), Make-up (false / true), Wet Gain (0.0 dB, centre), Delta (false / true), Mix (100 %)

### Peak Limiter

1. **Limiter**: Gain (0.0 dB, centre), Ceiling (-0.3 dB), Release (1.35 s), Release Bias (0.00 %), -, -, -, -

### Phaser+

1. **Main**: Freq (35.0 %), Feedback (50.0 %), Speed (3.16 Hz), Depth (50.0 %), Mode (GS / EHx / MX / MF), Alt Mode (false / true), Stereo (false / true), Mix (50.0 %)

### Phaser

1. **Main**: Freq (1.26 kHz), Poles (16), Feedback (87.9 %, centre), Low Cut (294 Hz), Left ± (0.00 st, centre), Right ± (0.00 st, centre), -, Mix (100 %)
2. **LFO**: Rate (8.00), Timebase (22 options), Tilt (0.00 %, centre), Curve (100 %, centre), Delay (0.00 ms), Fade-in (0.00 ms), Mode (Free / Note / Sync / Grv / Rand), Amount (100 %)

### Pitch Shifter

1. **Main**: Grain (10.0 Hz), Pitch (0.00 st, centre), Mix (100 %), -, -, -, -, -

### Replacer

Holds devices: Generator

1. **Main**: Thresh (-12.2 dB), Hold (63.1 ms), Tolerance (+6.0 dB), Freq (1.35 kHz), Note (60), Velo (100 %), Q (0.71), Mix (59.2 %)

### Resonator Bank

1. **Freq**: Freq 1 (200 Hz), Freq 2 (358 Hz), Freq 3 (980 Hz), Freq 4 (2.08 kHz), Freq 5 (4.29 kHz), Freq 6 (6.76 kHz), -, Freq (0.00 st, centre)
2. **Q**: Q 1 (108.57), Q 2 (166.21), Q 3 (180.99), Q 4 (277.08), Q 5 (166.21), Q 6 (77.22), -, Q (1.00, centre)
3. **Gain**: Gain 1 (-7.4 dB, centre), Gain 2 (+2.7 dB, centre), Gain 3 (+4.7 dB, centre), Gain 4 (-1.5 dB, centre), Gain 5 (-8.4 dB, centre), Gain 6 (+0.6 dB, centre), -, Gain (+0.7 dB, centre)
4. **Global**: Freq (0.00 st, centre), Q (1.00, centre), Gain (+0.7 dB, centre), -, Keytrack (0.00 %), Glide (2.00 ms), -, Mix (100 %)
5. **Common**: Freq 1 (200 Hz), Freq 2 (358 Hz), Freq 3 (980 Hz), Freq 4 (2.08 kHz), Freq 5 (4.29 kHz), Freq 6 (6.76 kHz), -, -
6. **Envelope**: Gain 1 (-7.4 dB, centre), Gain 2 (+2.7 dB, centre), Gain 3 (+4.7 dB, centre), Gain 4 (-1.5 dB, centre), Gain 5 (-8.4 dB, centre), Gain 6 (+0.6 dB, centre), -, Gain (+0.7 dB, centre)

### Reverb

Holds devices: Wet FX, Tank FX

1. **Main**: Size (99.3 %), Pre-delay (4.00 ms), Diffusion (80.0 %), R. Time (1.26 s), Early/Late (39.0 %), Buildup (64.0 %), St. Width (84.7 %), Mix (31.0 %)
2. **Tone**: Mode (Room / Hall), -, -, -, Lo Freq (298 Hz), Lo Time (0.73, centre), Hi Freq (4.00 kHz), Hi Time (0.72, centre)
3. **Common**: R. Time (1.26 s), Early/Late (39.0 %), Diffusion (80.0 %), Buildup (64.0 %), Lo Time (0.73, centre), Hi Time (0.72, centre), St. Width (84.7 %), Mix (31.0 %)

### Ring-Mod

Holds devices: Pre FX, Post FX, Source FX

1. **Ring**: Frequency (1.00 kHz), RM Gain (0.0 dB, centre), -, -, -, -, -, Mix (50.0 %)

### Rotary

1. **RS**: Speed (2.75 Hz), Time Mod (0.49 ms), Amp Mod (29.0 %), -, -, -, -, -

### Saturator

1. **Main / Hi**: Hi Thresh (-10.6 dB), Hi Knee (-6.0 dB), Hi Ratio (-71.7 %), Cutoff (1.69 kHz), Thresh ± (+3.7 dB, centre), Knee ± (0.00 %, centre), Ratio ± (0.00 %, centre), Drive (+9.5 dB)
2. **Lo**: Lo Thresh (-30.0 dB), Lo Knee (+6.0 dB), Lo Ratio (0.00 %), Cutoff (1.69 kHz), -, -, -, Slope (13 options)

### Sculpt

1. **Page 1**: Lo Freq (20 Hz / 30 Hz / 60 Hz / 100 Hz), Lo Boost (0.00 %), Lo Cut (0.00 %), Hi Freq (5 kHz / 10 kHz / 20 kHz), Peak Freq (7 options), PeakBoost (0.00 %), Peak BW (50.0 %), Hi Cut (0.00 %)

### Spectrum

1. **Main**: A Channel (L / R / M / S), B Channel (L / R / M / S), -, -, -, -, -, -

### Step MOD

Holds devices: FX

1. **Conf**: Step Rate Mode (time_seconds / time_beat / time_dotted / time_triplets), Rate (12 options), Shuffle (false / true), Rate (1.00 Hz), Steps (8), Speed (10.0 kHz), -, Mix (100 %)
2. **1-8**: Step 1 (0.00 %, centre), Step 2 (0.00 %, centre), Step 3 (0.00 %, centre), Step 4 (0.00 %, centre), Step 5 (0.00 %, centre), Step 6 (0.00 %, centre), Step 7 (0.00 %, centre), Step 8 (0.00 %, centre)
3. **9-16**: Step 9 (0.00 %, centre), Step 10 (0.00 %, centre), Step 11 (0.00 %, centre), Step 12 (0.00 %, centre), Step 13 (0.00 %, centre), Step 14 (0.00 %, centre), Step 15 (0.00 %, centre), Step 16 (0.00 %, centre)
4. **Envelope**: Step 1 (0.00 %, centre), Step 2 (0.00 %, centre), Step 3 (0.00 %, centre), Step 4 (0.00 %, centre), Step 5 (0.00 %, centre), Step 6 (0.00 %, centre), Step 7 (0.00 %, centre), Step 8 (0.00 %, centre)

### Stereo Split

Holds devices: Left, Right


### Sweep

Holds devices: Post FX, Pre FX

1. **Sweep**: Cutoff (0.00 st, centre), Flip Cutoff (false / true), Routing (50.0 %), Stereo Pan (0.00 %, centre), LFO Skew (50.0 %, centre), LFO Ster. (90 °, centre), St. Width (100 %), Mix (100 %)
2. **XP**: Cutoff (1.28 kHz), Reso (54.3 %), Drive (+3.6 dB), Keytrack (0.00 %), Freq Mod (120.00 st, centre), -, -, Mode (15 options)
3. **LFO**: Wave (Triangle / Pulse / Sine / Teeth), Skew (50.0 %, centre), PhaseMod (0.00 %), RateMod (0.00, centre), Rate (1.00), Timebase (19 options), Phase (0 °, centre), Bipolar (false / true)
4. **Fizz**: Cutoff (1.61 kHz), FB Gain (54.5 %), Drive (0.0 dB), Keytrack % (0.00 %), Freq Mod (120.00 st, centre), FB Cutoff (4.19 kHz), Color (45.3 %, centre), Alt Mode (false / true)

### Test Tone

1. **Sine**: Freq (1.00 kHz), Gain (-30.4 dB), -, -, -, -, -, Mix (82.5 %)

### Tilt

1. **Page 1**: Freq (1.00 kHz), Gain (0.0 dB, centre), Slope (0.00 %), -, -, -, -, -

### Time Shift


### Tool

1. **Tool**: Gain (0.0 dB, centre), Pan (0.00 %, centre), St. Width (100 %, centre), -, L- (false / true), R- (false / true), Swap L/R (false / true), Vol (0.0 dB)

### Transient Control

Holds devices: FX

1. **Main**: Gain (0.00 %, centre), Time (50.0 ms), Gain (0.00 %, centre), Time (140 ms), Envelope Mode (Peak / RMS), -, -, Mix (100 %)

### Transient Split

Holds devices: Tones, Transients, Post FX, Pre FX

1. **Split Controls**: Bias (0.00 %, centre), Decay (8.00), Tilt % (0.00 %, centre), Model (Percussive / Noise), -, Smoothing (1.50), Tilt Type (Standard / Contour), Blend (50.0 %, centre)
2. **Channels**: Trans Gain (0.0 dB), Trans Pan (0.00 %, centre), Trans On (false / true), -, TonesGain (0.0 dB), Tones Pan (0.00 %, centre), Tones On (false / true), -
3. **Master**: Trans On (false / true), Tones On (false / true), -, Model (Percussive / Noise), -, Display (Waveform / Sonogram), -, Mix (100 %)

### Treemonster

Holds devices: Wet FX

1. **Main**: Pitch (0.00 st, centre), Threshold (-31.6 dB), Speed (0.13 %), Ring (48.0 %), Hi Freq (4.18 kHz), Low Freq (103 Hz), -, Mix (100 %)

### Tremolo

1. **Ampmod**: Rate (3.16 Hz), Wave (7 options), Retrig (false / true), Depth (51.5 %), -, -, -, -
2. **Common**: Rate (3.16 Hz), Wave (7 options), Retrig (false / true), -, -, -, -, Depth (51.5 %)

### Tuner

1. **Main**: no knobs

### Vocoder

Holds devices: Carrier, Modulator, Wet FX

1. **Vocoder**: Formant (0.00 st, centre), Bright (0.0 dB, centre), Attack (10.0 ms), Release (200 ms), Mod Gain (0.0 dB, centre), Car. Gain (0.0 dB, centre), Bandwidth (100 %), Mix (100 %)
2. **Ranges**: Floor (-70.0 dB), Ceiling (0.0 dB), Lo Freq (120 Hz), Hi Freq (12.0 kHz), Bands (6), Filter Shape (Broader / Steeper), Stereo (Mono / Stereo), Mix (100 %)

### XY FX

Holds devices: A, B, Post FX, C, D

1. **XY**: X (50.0 %, centre), Y (50.0 %, centre), -, -, Wet Gain (0.0 dB, centre), -, -, Mix (100 %)
2. **Common**: X (50.0 %, centre), Y (50.0 %, centre), -, -, Wet Gain (0.0 dB, centre), -, -, Mix (100 %)

## note-effect

### Arpeggiator

1. **Settings**: Shape (17 options), Octaves (1), Note Rate (7 options), Time Rate (100 ms), Steps (8), Retrig (false / true), Gates % (100 %), Velo % (80.0 %)
2. **Transpose 1-8**: Pitch 1 (0, centre), Pitch 2 (0, centre), Pitch 3 (0, centre), Pitch 4 (0, centre), Pitch 5 (0, centre), Pitch 6 (0, centre), Pitch 7 (0, centre), Pitch 8 (0, centre)
3. **Vel 1-8**: Velo 1 (100 %), Velo 2 (100 %), Velo 3 (100 %), Velo 4 (100 %), Velo 5 (100 %), Velo 6 (100 %), Velo 7 (100 %), Velo 8 (100 %)
4. **Gate 1-8**: Gate 1 (100 %), Gate 2 (100 %), Gate 3 (100 %), Gate 4 (100 %), Gate 5 (100 %), Gate 6 (100 %), Gate 7 (100 %), Gate 8 (100 %)
5. **Transpose 9-16**: Pitch 9 (0, centre), Pitch 10 (0, centre), Pitch 11 (0, centre), Pitch 12 (0, centre), Pitch 13 (0, centre), Pitch 14 (0, centre), Pitch 15 (0, centre), Pitch 16 (0, centre)
6. **Vel 9-16**: Velo 9 (100 %), Velo 10 (100 %), Velo 11 (100 %), Velo 12 (100 %), Velo 13 (100 %), Velo 14 (100 %), Velo 15 (100 %), Velo 16 (100 %)
7. **Gate 9-16**: Gate 9 (100 %), Gate 10 (100 %), Gate 11 (100 %), Gate 12 (100 %), Gate 13 (100 %), Gate 14 (100 %), Gate 15 (100 %), Gate 16 (100 %)
8. **Common**: Gate 1 (100 %), Gate 2 (100 %), Gate 3 (100 %), Gate 4 (100 %), Gate 5 (100 %), Gate 6 (100 %), Gate 7 (100 %), Gate 8 (100 %)
9. **Envelope**: Velo 1 (100 %), Velo 2 (100 %), Velo 3 (100 %), Velo 4 (100 %), Velo 5 (100 %), Velo 6 (100 %), Velo 7 (100 %), Velo 8 (100 %)

### Bend

1. **Page 1**: Pitch (-2.00 st, centre), Curve (0.32, centre), -, Pre-delay (false / true), Use 16ths (false / true), Beats (3), Offset (0.00 %, centre), Time (250 ms)
2. **Pre-delay**: Pre-delay (false / true), Del 16ths (false / true), Del Beats (2), Del Bias (0.00 %, centre), Del Time (350 ms), -, -, -

### Channel Filter

1. **1-8**: Ch 1 (false / true), Ch 2 (false / true), Ch 3 (false / true), Ch 4 (false / true), Ch 5 (false / true), Ch 6 (false / true), Ch 7 (false / true), Ch 8 (false / true)
2. **9-16**: Ch 9 (false / true), Ch 10 (false / true), Ch 11 (false / true), Ch 12 (false / true), Ch 13 (false / true), Ch 14 (false / true), Ch 15 (false / true), Ch 16 (false / true)

### Channel Map

1. **1-8**: Ch 1 to (1), Ch 2 to (2), Ch 3 to (3), Ch 4 to (4), Ch 5 to (5), Ch 6 to (6), Ch 7 to (7), Ch 8 to (8)
2. **9-16**: Ch 9 to (9), Ch 10 to (10), Ch 11 to (11), Ch 12 to (12), Ch 13 to (13), Ch 14 to (14), Ch 15 to (15), Ch 16 to (16)

### Dribble

1. **Page 1**: Damping (30.0 %), -, Shortest (70.0 ms), Hold Last (false / true), Use 16ths (false / true), Beats (4), Offset (0.00 %, centre), Time (400 ms)

### Echo

1. **Page 1**: Use 16ths (false / true), Beats (3), Offset (0.00 %, centre), Time (500 ms), Echo Velo (100 %), Echo # (3), ∞ (false / true), Skip First (false / true)
2. **Page 2**: FB Time (0.00 %), FB Rand (0.00 %), FB Gate (0.00 %, centre), FB Mode (x / +), Voices (3), Mono (false / true), -, Auto-stop (false / true)
3. **Page 3**: FB Velo (-15, centre), FB Pitch (0, centre), FB P Min (0), FB P Max (127), Use Key (false / true), -, P Mode (Cycle / Reflect), -

### Harmonize


### Humanize

1. **Page 1**: Chance (100 %), Time (12.00 ms), Velocity (10.0 %), -, -, DelayComp (false / true), -, -

### Key Filter+

1. **Page 1**: Key (12 options), Scale (23 options), -, Use Key (false / true), Offset (0, centre), -, Out Notes (Filter / Keep / Constrain / Solo), Quantize (Quantize Up / Smart Constrain / Quantize Down)

### Key Filter

1. **Default**: Scale (9 options), Key (12 options), Offset (0), Out Notes (Filter / Keep / Constrain), -, -, -, -
2. **Common**: Scale (9 options), Key (12 options), Offset (0), Out Notes (Filter / Keep / Constrain), -, -, -, -

### Latch

1. **Page 1**: Mode (by Chord / as Toggle / of Velocity), -, Velo % (64), -, Mono (false / true), -, Auto-stop (false / true), -

### MIDI CC

1. **CC Value**: K1 Value (0.00), K2 Value (0.00), K3 Value (0.00), K4 Value (0.00), K5 Value (0.00), K6 Value (0.00), K7 Value (0.00), K8 Value (0.00)
2. **CC Index**: K1 CC (1), K2 CC (2), K3 CC (11), K4 CC (-1), K5 CC (-1), K6 CC (-1), K7 CC (-1), K8 CC (-1)

### MIDI Program Change

Holds devices: CHAIN

1. **Main**: Program (1), Bank MSB (1), Bank LSB (1), Channel (1), Auto Send (false / true), To Chain (false / true), Anti-click (false / true), Decay (120 ms)

### MIDI Song Select

1. **Page 1**: Song (1), -, -, -, Auto Send (false / true), -, -, -

### Micro-pitch

1. **TET 1**: Mode (12 Notes / EDO), Root (60), Tune (A3) (440 Hz, centre), Amount (100 %), Note 1 (+1.00 st), Note 2 (+2.00 st), Note 3 (+3.00 st), Note 4 (+4.00 st)
2. **TET 2**: Note 5 (+5.00 st), Note 6 (+6.00 st), Note 7 (+7.00 st), Note 8 (+8.00 st), Note 9 (+9.00 st), Note 10 (+10.00 st), Note 11 (+11.00 st), Interval (+12.00 st)
3. **EDO**: Mode (12 Notes / EDO), Steps (12), Root (60), Interval (+12.00 st), Tune (A3) (440 Hz, centre), Amount (100 %), -, -

### Multi-note

1. **Pitch**: Pitch 1 (0, centre), Pitch 2 (12, centre), Pitch 3 (7, centre), Pitch 4 (4, centre), Pitch 5 (-12, centre), Pitch 6 (-24, centre), Pitch 7 (-17, centre), Pitch 8 (3, centre)
2. **On/Off**: Enable 1 (false / true), Enable 2 (false / true), Enable 3 (false / true), Enable 4 (false / true), Enable 5 (false / true), Enable 6 (false / true), Enable 7 (false / true), Enable 8 (false / true)
3. **Velocity Offsets**: Velo 1 (0, centre), Velo 2 (-23, centre), Velo 3 (-6, centre), Velo 4 (-15, centre), Velo 5 (-21, centre), Velo 6 (-35, centre), Velo 7 (-28, centre), Velo 8 (-8, centre)
4. **Velocity Spreads**: Spread 1 (0.00 %), Spread 2 (10.0 %), Spread 3 (10.0 %), Spread 4 (10.0 %), Spread 5 (10.0 %), Spread 6 (10.0 %), Spread 7 (10.0 %), Spread 8 (10.0 %)
5. **Chance**: Chance 1 (100 %), Chance 2 (100 %), Chance 3 (100 %), Chance 4 (100 %), Chance 5 (100 %), Chance 6 (100 %), Chance 7 (100 %), Chance 8 (100 %)

### Note Delay

1. **Page 1**: Use 16ths (false / true), Beats (4), Offset (0.00 %, centre), Time (1.00 s), Del Offs? (false / true), -, -, -

### Note FX Layer

Holds devices: layers


### Note FX Selector

Holds devices: layers


### Note Filter

1. **Filter**: Lo Key (0), Hi Key (127), Lo Vel (0), Hi Vel (127), Mode (Keep / Remove), -, -, -
2. **Common**: Lo Key (0), Hi Key (127), Lo Vel (0), Hi Vel (127), Mode (Keep / Remove), -, -, -

### Note Grid

Holds devices: Post FX, Pre FX


### Note Length

1. **Page 1**: Use 16ths (false / true), Beats (2), Offset (-0.20 %, centre), Time (249 ms), Mode (on Press / on Release), Set Velo (false / true), Velo (50.0 %), Rel Mode (On / Off)

### Note Receiver

Holds devices: Source FX

1. **Page 1**: Mute In (false / true), Mute Src (false / true), -, -, -, -, -, -

### Note Repeats

1. **Page 1**: Timebase (19 options), Rate (1.00), Gate (80.0 %), Chance (100 %), Disable (false / true), Decay (100 %), Clamp (false / true), Mode (No Pattern / Burst / Euclid)
2. **Page 2**: Steps (16), Density (33.3 %), Rotate (0.00 %, centre), -, Accents (36.0 %), Lo Vel. (65.5 %), Flip Acc. (false / true), Keep Acc. (false / true)

### Note Transpose

1. **Shift**: Octave (7 options), Semis (0, centre), Fine (0.00 %, centre), -, Use Key (false / true), Steps (0, centre), -, -
2. **Common**: Octave (7 options), Semis (0, centre), Fine (0.00 %, centre), -, Use Key (false / true), Steps (0, centre), -, -

### Quantize

1. **Page 1**: Timing (16 options), Groove (false / true), Amount (100 %), -, Forgive (0.00 %), Del Offs? (false / true), -, -

### Randomize

1. **Page 1**: Pitch? (false / true), Pitch % (+3.00 st), ± Pitch? (false / true), Q Pitch? (false / true), Velo? (false / true), Velo % (20.0 %), -, Use Key (false / true)
2. **Page 2**: Timbre? (false / true), Timbre % (20.0 %), Press? (false / true), Press % (20.0 %), Pan? (false / true), Pan % (20.0 %), Gain? (false / true), Gain % (20.0 %)

### Ricochet

1. **Page 1**: Sides (5.00), Rotate (0 °, centre), Spatial % (50.0 %), Mode (Random / Bar Sync / Manual), Damping (20.0 %), Radius (0.07), Speed (800 %), Angle (180 °, centre)

### Stepwise

1. **Velocities**: Velo 5 (60.0 %), Velo 6 (60.0 %), Velo 7 (60.0 %), Velo 8 (60.0 %), Velo 1 (60.0 %), Velo 2 (60.0 %), Velo 3 (60.0 %), Velo 4 (60.0 %)
2. **Row1 (Red)**: Note 1 (36), Velo 1 (60.0 %), Rate 1 (16 options), Length 1 (16), Groove 1 (false / true), Time± 1 (0.00 %, centre), -, Mute 1 (false / true)
3. **Row2 (Blue)**: Note 2 (37), Velo 2 (60.0 %), Rate 2 (16 options), Length 2 (16), Groove 2 (false / true), Time± 2 (0.00 %, centre), -, Mute 2 (false / true)
4. **Row3 (Orange)**: Note 3 (38), Velo 3 (60.0 %), Rate 3 (16 options), Length 3 (16), Groove 3 (false / true), Time± 3 (0.00 %, centre), -, Mute 3 (false / true)
5. **Row4 (Mint)**: Note 4 (39), Velo 4 (60.0 %), Rate 4 (16 options), Length 4 (16), Groove 4 (false / true), Time± 4 (0.00 %, centre), -, Mute 4 (false / true)
6. **Row5 (Yellow)**: Note 5 (40), Velo 5 (60.0 %), Rate 5 (16 options), Length 5 (16), Groove 5 (false / true), Time± 5 (0.00 %, centre), -, Mute 5 (false / true)
7. **Row6 (Green)**: Note 6 (41), Velo 6 (60.0 %), Rate 6 (16 options), Length 6 (16), Groove 6 (false / true), Time± 6 (0.00 %, centre), -, Mute 6 (false / true)
8. **Row7 (Purple)**: Note 7 (42), Velo 7 (60.0 %), Rate 7 (16 options), Length 7 (16), Groove 7 (false / true), Time± 7 (0.00 %, centre), -, Mute 7 (false / true)
9. **Row8 (Turquoise)**: Note 8 (43), Velo 8 (60.0 %), Rate 8 (16 options), Length 8 (16), Groove 8 (false / true), Time± 8 (0.00 %, centre), -, Mute 8 (false / true)
10. **Globals**: Mode (Pulse / Gate), Accent (30.0 %), -, Use MIDI? (false / true), -, -, -, -

### Strum

1. **Page 1**: Timebase (18 options), Rate (1.00), Stride (1), Steps (1), Step1 Up (false / true), Step2 Up (false / true), Step3 Up (false / true), Step4 Up (false / true)
2. **Page 2**: Stride (1), Grace (45.0 ms), -, -, -, -, -, -

### Transpose Map

1. **Mode**: Transp. (0, centre), Octave (Auto / Up / Down), Root (12 options), -, -, -, -, -
2. **1-8**: Output Pitch Class 00 (12 options), Output Pitch Class 01 (12 options), Output Pitch Class 02 (12 options), Output Pitch Class 03 (12 options), Output Pitch Class 04 (12 options), Output Pitch Class 05 (12 options), Output Pitch Class 06 (12 options), Output Pitch Class 07 (12 options)
3. **9-12**: Output Pitch Class 08 (12 options), Output Pitch Class 09 (12 options), Output Pitch Class 10 (12 options), Output Pitch Class 11 (12 options), -, -, -, -
4. **Common**: Output Pitch Class 08 (12 options), Output Pitch Class 09 (12 options), Output Pitch Class 10 (12 options), Output Pitch Class 11 (12 options), -, -, -, -
5. **Envelope**: Output Pitch Class 00 (12 options), Output Pitch Class 01 (12 options), Output Pitch Class 02 (12 options), Output Pitch Class 03 (12 options), Output Pitch Class 04 (12 options), Output Pitch Class 05 (12 options), Output Pitch Class 06 (12 options), Output Pitch Class 07 (12 options)

### Velocity Curve

1. **Page 1**: Min Out (0.00 %), Mid Out (50.0 %), Mid In (50.0 %), Max Out (100 %), Random (0.00 %), -, -, -

## instrument

### Drum Machine

Holds devices: drum pads, layers, FX

1. **Default**: Output (0.0 dB), -, -, -, -, -, -, -

### FM-4

Holds devices: FX, Note FX

1. **Operators**: OP1 Mod (96.0 %), OP1 On (false / true), OP2 Mod (100 %), OP2 On (false / true), OP3 Mod (100 %), OP3 On (false / true), OP4 Mod (100 %), OP4 On (false / true)
2. **Mix/Global**: 1 Level (0.0 dB), 2 Level (-Inf dB), 3 Level (-Inf dB), 4 Level (-Inf dB), Pitch (0.00, centre), -, Gain (0.0 dB, centre), Output (0.0 dB)
3. **Noise**: N Cutoff (165 Hz), N Reso (19.39), N Drive (0.0 dB), N Mod% (70.5 %), Noise On (false / true), -, -, N Level (-Inf dB)
4. **Common**: 1 Mod% (96.0 %), 2 Mod% (100 %), 3 Mod% (100 %), 4 Mod% (100 %), N Mod% (70.5 %), -, -, -
5. **Envelope**: AEG A (0.00 %), AEG D (68.5 %), AEG S (0.00 %), AEG R (0.00 %), -, -, -, -
6. **Vibrato**: Rate (4.80 Hz), Waveshape (80.0 %, centre), Delay (233 ms), Fade-in (475 ms), Retrig (false / true), -, Mode (Modwheel / Pressure / Manual), Amount (100 %)

### HW CV Instrument

Holds devices: FX, for CV Outs


### HW Instrument

Holds devices: Note FX, FX

1. **Gain**: -, -, -, -, -, -, -, Gain (0.0 dB)
2. **Common**: -, -, -, -, -, -, -, Gain (0.0 dB)

### Instrument Layer

Holds devices: layers, FX

1. **Gain**: -, -, -, -, -, -, -, Gain (0.0 dB, centre)
2. **Common**: -, -, -, -, -, -, -, Gain (0.0 dB, centre)

### Instrument Selector

Holds devices: layers, FX


### Organ

Holds devices: FX, Note FX

1. **Bars**: 1 (Sub) (-2.0 dB), 2 (5th) (-12.9 dB), 3 (Fund.) (-9.1 dB), 4 (8th) (-15.3 dB), 5 (12th) (-24.9 dB), 6 (15th) (-18.7 dB), 7 (17th) (-16.4 dB), 8 (19th) (-28.9 dB)
2. **...**: 9 (22nd) (-36.9 dB), -, -, -, -, -, -, Output (+1.9 dB)
3. **Common**: 9 (22nd) (-36.9 dB), Output (+1.9 dB), -, -, -, -, -, -
4. **Envelope**: 1 (Sub) (-2.0 dB), 2 (5th) (-12.9 dB), 3 (Fund.) (-9.1 dB), 4 (8th) (-15.3 dB), 5 (12th) (-24.9 dB), 6 (15th) (-18.7 dB), 7 (17th) (-16.4 dB), 8 (19th) (-28.9 dB)
5. **Vibrato**: Rate (4.80 Hz), Waveshape (80.0 %, centre), Delay (233 ms), Fade-in (475 ms), Retrig (false / true), -, Mode (Modwheel / Pressure / Manual), Amount (100 %)

### Phase-4

Holds devices: FX, Note FX

1. **Main**: Shape (100 %), Mod. (100 %), Filt Freq (19.9 kHz), Filt Reso (0.00 %), F. Env (0.00, centre), Gain (-10.0 dB), Pan (0.00 %, centre), Output (-6.0 dB)
2. **Filter**: Filt Freq (19.9 kHz), Filt Reso (0.00 %), F. Drive (0.0 dB), Filt FB (0.00 %), F. Type (8 options), Filt KBT (0.00 %), F. Env (0.00, centre), Vel. (0.00 %)
3. **Filter FM**: R→Filt% (0.00 Hz, centre), B→Filt% (0.00 Hz, centre), Y→Filt (0.00 Hz, centre), M→Filt% (0.00 Hz, centre), -, -, -, -
4. **Mix**: R Mix (0.0 dB), B Mix (-Inf dB), Y Mix (-Inf dB), M Mix (-Inf dB), F. Drive (0.0 dB), Gain (-10.0 dB), Pan (0.00 %, centre), Output (-6.0 dB)
5. **Tune - R**: Nom. (1), Denom. (1), Pitch (0.00 st, centre), Frq. Off. (0.00 Hz, centre), Keytrack (false / true), Freq (13.0 Hz), -, Stereo (false / true)
6. **Tune - B**: Nom. (1), Denom. (2), Pitch (0.00 st, centre), Frq. Off. (0.00 Hz, centre), Keytrack (false / true), Freq (4.00 Hz), -, Stereo (false / true)
7. **Tune - Y**: Nom. (2), Denom. (1), Pitch (0.00 st, centre), Frq. Off. (0.00 Hz, centre), Keytrack (false / true), Y Freq (13.0 Hz), -, Stereo (false / true)
8. **Tune - M**: Nom. (4), Denom. (1), Pitch (0.00 st, centre), Frq. Off. (0.00 Hz, centre), Keytrack (false / true), Freq (13.0 Hz), -, Stereo (false / true)
9. **SM - R**: Shape (38.4 %), Alg. (SAW / PW / HALF / DBL / SIN), Formant (1), Mod. (445 %), R FB (0.00 %), B→R % (1.76 %), Y→R % (0.00 %), M→R % (0.00 %)
10. **SM - B**: Shape (0.00 %), Alg. (SAW / PW / HALF / DBL / SIN), Formant (1), Mod. (100 %), R→B % (0.00 %), B FB (0.00 %), Y→B % (0.00 %), M→B % (0.00 %)
11. **SM - Y**: Shape (0.00 %), Alg. (SAW / PW / HALF / DBL / SIN), Formant (1), Mod. (100 %), R→Y % (0.00 %), B→Y % (0.00 %), Y FB (0.00 %), M→Y % (0.00 %)
12. **SM - M**: Shape (0.00 %), Alg. (SAW / PW / HALF / DBL / SIN), Formant (1), Mod. (100 %), R→M % (0.00 %), B→M % (0.00 %), Y→M % (0.00 %), M FB (0.00 %)
13. **ADSR**: Flt. A (1.73 ms), Flt. D (1.00 s), Flt. S (0.00 %), Flt. R (8.00 ms), Amp. A (0.00 ms), Amp. D (2.72 s), Amp. S (65.3 %), Amp. R (51.1 ms)
14. **XY**: Shape % (100 %), Mod % (100 %), -, -, -, -, -, -
15. **Vibrato**: Rate (4.80 Hz), Waveshape (80.0 %, centre), Delay (233 ms), Fade-in (475 ms), Retrig (false / true), -, Mode (Modwheel / Pressure / Manual), Amount (100 %)

### Poly Grid

Holds devices: FX, Note FX

1. **Union**: Pulse % (0.00 %), PW (50.0 %, centre), Saw % (100 %), Tri % (0.00 %), Num (1), Den (1), Pitch (0.00 st, centre), Detune (0.00 Hz, centre)
2. **ADSR**: Attack (10.9 ms), Decay (841 ms), Sustain (53.5 %), Release (244 ms), -, -, -, -
3. **Vibrato**: Rate (4.80 Hz), Waveshape (80.0 %, centre), Delay (233 ms), Fade-in (475 ms), Retrig (false / true), -, Mode (Modwheel / Pressure / Manual), Amount (100 %)

### Polymer

Holds devices: FX, Note FX

1. **Main**: Osc/Sub (38.5 %), Octave (0 / -1 / -2), Waveform (Sine / Half-sine / Triangle / Pulse 50% / Pulse 25% / Sawtooth), Oscs/Noise (0.00 %), High-pass (43.7 Hz), Glide time (0.00 ms), Vel Sens. (50.0 %), Output (0.0 dB)
2. **Envelope**: Attack (4.10 ms), Decay (896 ms), Sustain (34.0 %), Release (215 ms), Attack (19.0 ms), Decay (184 ms), Sustain (75.8 %), Release (389 ms)
3. **Union**: Pulse % (100 %), PW (43.0 %, centre), Saw % (0.00 %), Tri % (0.00 %), Num (1), Den (1), Pitch (0.00 st, centre), Detune (0.00 Hz, centre)
4. **Low-pass MG**: Cutoff (294 Hz), Reso (23.4 %), Drive (0.0 dB), Keytrack (83.0 %), Ctf Mod (39.60 st, centre), -, -, -
5. **ADSR**: Attack (19.0 ms), Decay (184 ms), Sustain (75.8 %), Release (389 ms), -, -, -, -
6. **Filter EG**: Attack (4.10 ms), Decay (896 ms), Sustain (34.0 %), Release (215 ms), -, -, -, -
7. **Vibrato**: Rate (4.80 Hz), Waveshape (80.0 %, centre), Delay (233 ms), Fade-in (475 ms), Retrig (false / true), -, Mode (Modwheel / Pressure / Manual), Amount (100 %)

### Polysynth

Holds devices: FX, Note FX

1. **OSC1**: Osc1Pitch (0.00 st, centre), Sync1 (0.00), Uni1 (+11 cents), Osc1 Pan (0.00 %, centre), Shape1 (0.00 %, centre), PW1 (50.0 %, centre), Sub1 (0.00 %), Sub PW1 (50.0 %, centre)
2. **OSC2**: Osc2Pitch (0.00 st, centre), Sync2 (0.00), Uni2 (+6 cents), Osc2Pan (0.00 %, centre), Shape2 (-100 %, centre), PW2 (48.0 %, centre), Sub2 (0.00 %), Sub PW2 (50.0 %, centre)
3. **MIX**: 1/2 Mix (0.00 %, centre), Noise (0.00 %), Pitch (0.00 st, centre), Glide time (0.00 ms), HPF Freq (50.0 Hz), HPF Reso (0.00 %), Drive (0.0 dB), FB (0.00 %)
4. **FILTER**: Filt Freq (2.59 kHz), Reso (39.5 %), Shaper% (0.00 %), Filt FM (0.00 st, centre), Keytrack (50.0 %), FEG D (82.5 %), FEG Curve (0.00, centre), FEG Amount (0.00 st, centre)
5. **FILTER/EG**: Filt Freq (2.59 kHz), Reso (39.5 %), FEG Amt (0.00 st, centre), FEG Curve (0.00, centre), FEG A (0.00 %), FEG D (82.5 %), FEG S (0.00 %), FEG R (0.00 %)
6. **AMP**: Gain (0.0 dB), Vel Sens. (+15.0 dB), Pan (0.00 %, centre), Output (-3.9 dB), AEG A (6.50 %), AEG D (50.0 %), AEG S (95.0 %), AEG R (30.0 %)
7. **Envelope**: FEG A (0.00 %), FEG D (82.5 %), FEG S (0.00 %), FEG R (0.00 %), AEG A (6.50 %), AEG D (50.0 %), AEG S (95.0 %), AEG R (30.0 %)
8. **Common**: Filt Freq (2.59 kHz), Reso (39.5 %), FEG Amt (0.00 st, centre), Filt FM (0.00 st, centre), 1/2 Mix (0.00 %, centre), Noise (0.00 %), Drive (0.0 dB), Output (-3.9 dB)
9. **Vibrato**: Rate (4.80 Hz), Waveshape (80.0 %, centre), Delay (233 ms), Fade-in (475 ms), Retrig (false / true), -, Mode (Modwheel / Pressure / Manual), Amount (100 %)

### Sampler

Holds devices: FX, Note, Release

1. **Page 1**: Speed (100 %, centre), Pitch (0.00 st, centre), Start (0.00 %), Glide time (0.00 ms), Pan (0.00 %, centre), Vel Sens. (+30.0 dB), Gain (0.0 dB), Output (0.0 dB)
2. **Playhead**: Speed (100 %, centre), Pitch (0.00 st, centre), -, -, Start (0.00 %), ↔ Offset (0.00 %), ↔ Len (100 %), -
3. **Filter**: Filt Mode (9 options), Filt Freq (2.64 kHz), Filt KBT (0.00 %), Filt Reso (0.00 %), Gain (0.0 dB), -, -, Bell Gain (+6.0 dB, centre)
4. **Amp EG**: Attack (1.00 ms), Decay (97.7 ms), Sustain (100 %), Release (10.0 ms), A Curve (0.00 %), D Curve (0.00 %), Hold (1.00 ms), R Curve (0.00 %)
5. **Vibrato**: Rate (4.80 Hz), Waveshape (80.0 %, centre), Delay (233 ms), Fade-in (475 ms), Retrig (false / true), -, Mode (Modwheel / Pressure / Manual), Amount (100 %)

### XY Instrument

Holds devices: A, B, Post FX, C, D, Pre FX

1. **XY**: X (50.0 %, centre), Y (50.0 %, centre), -, -, -, -, -, Output (0.0 dB)
2. **Common**: X (50.0 %, centre), Y (50.0 %, centre), -, -, -, -, -, Output (0.0 dB)

### v0 Cymbal

Holds devices: FX

1. **Main**: Tune (0.00 st, centre), Decay (665 ms), Carrier± (50.0 %), Mod ± (50.0 %), Tone (50.0 %, centre), Range (+12.00 st), Phaser (50.0 %), Output (0.0 dB)
2. **Page 2**: Freq. (50.0 %), Vel Sens. (50.0 %), Keytrack (false / true), -, -, -, -, -

### v0 Hat

Holds devices: FX

1. **Main**: Tune (0.00 st, centre), Decay (249 ms), Carrier± (50.0 %), Mod ± (50.0 %), Tone (50.0 %, centre), Range (+12.00 st), Phaser (50.0 %), Output (0.0 dB)
2. **Page 2**: Freq. (50.0 %), Vel Sens. (50.0 %), Keytrack (false / true), -, -, -, -, Keytrack (false / true)

### v0 Kick

Holds devices: FX

1. **Main**: Tune (0.00 st, centre), Decay (440 ms), Punch (50.0 %), Click (20.0 %), Shape (0.00 %), Body (0.00 %), Noise (0.00 %), Output (0.0 dB)
2. **Page 2**: St. Noise (false / true), Vel Sens. (50.0 %), Keytrack (false / true), -, -, -, -, -

### v0 Snare

Holds devices: FX

1. **Main**: Tune (0.00 st, centre), Decay (175 ms), Noise (70.7 %), Click (50.0 %), Shell (100 %), Ringing (525 ms), Size (0.00 st, centre), Spread (50.0 %)
2. **Page 2**: Width (50.0 %), Vel Sens. (50.0 %), -, -, -, -, Keytrack (false / true), Output (0.0 dB)

### v0 Tom

Holds devices: FX

1. **Main**: Tune (0.00 st, centre), Decay (420 ms), Punch (60.0 %), Click (20.0 %), Rumble (0.00 %), Air (35.0 %), Shape (50.0 %), Width (50.0 %)
2. **Page 2**: Vel Sens. (50.0 %), Keytrack (false / true), -, -, -, -, -, Output (0.0 dB)

### v0 Zap Kick

Holds devices: FX

1. **Main**: Tune (41.7 Hz), Tuned (false / true), Decay (275 ms), Gated (false / true), Zap (8.00), Zap Decay (31.0 ms), Vel Sens. (20.0 %), Output (0.0 dB)
2. **Page 2**: Pitch Mod (0.00 st, centre), Freq Mod (0.00 Hz, centre), PhaseMod (0.00 %, centre), -, -, -, -, -

### v1 Clap

Holds devices: FX

1. **Clap**: Decay (304 ms), Repeat (10.3 ms), Duration (105 ms), Width (48.0 %), Freq (1.07 kHz), Q (0.74), Vel Sens. (+20.0 dB), Output (0.0 dB)

### v1 Cowbell

Holds devices: FX

1. **Common**: Osc1 Pitch (821 Hz), Osc2 Offset (+4.80 st, centre), Shape (-100 %), Osc Mix (47.5 %, centre), BP Freq (875 Hz), BP Reso (33.5 %), Ring Freq (708 Hz), Ring Mix (0.00 %)
2. **Envelope**: Attack (1.00 ms), Decay (392 ms), Vel Sens. (+30.0 dB), Output (0.0 dB), -, -, -, -

### v1 Hat

Holds devices: FX

1. **TONE**: Attack (0.10 ms), Decay (149 ms), Lowcut Q (0.83), Lowcut (4.23 kHz), Comb Freq (1.80 kHz), Comb FB (-50.7 %, centre), Comb Mix (64.9 %), -
2. **FM HIT**: FM C Freq (9.47 kHz), FM Decay (15.1 ms), FM M Freq (404 Hz), FM Index (41.9 %), -, -, -, FM Mix (61.2 %)
3. **Global**: Vel Sens. (+25.0 dB), N Width (0.25 %), -, -, -, -, -, Output (+1.3 dB)

### v1 Kick

Holds devices: FX

1. **Kick**: Osc Decay (223 ms), Tuning (48.3 Hz), Tone (8.28 kHz), Amount (+16.80 st), Decay (61.9 ms), Shape (0.00 %), Vel Sens. (+20.0 dB), Output (+3.5 dB)

### v1 Snare

Holds devices: FX

1. **1/2/N**: Tune (158 Hz), T Offset (+9.19 st), Decay (232 ms), Decay X (70.3 %), N Decay (202 ms), N Slope (0.00 %), Noise (53.0 %), Osc Mix (37.5 %)
2. **FILTER**: High Cut (1.31 kHz), N Lo-Cut (482 Hz), Filter Q (0.70), -, N Width (82.7 %), -, Vel Sens. (+25.0 dB), Output (-2.9 dB)

### v1 Tom

Holds devices: FX

1. **Tom**: Tuning (65.4 Hz), Osc Decay (513 ms), Click (false / true), Vel Sens. (+25.0 dB), Shape (-0.00 %), Decay (135 ms), Mod % (0.00 st), Output (+2.1 dB)

### v8 Clap

Holds devices: FX

1. **Main**: Tune (0.00 st, centre), Decay (700 ms), Flam (50.0 %), -, Width (50.0 %), Vel Sens. (50.0 %), Keytrack (false / true), Output (0.0 dB)

### v8 Claves

Holds devices: FX

1. **Main**: Tune (0.00 st, centre), Decay (60.0 ms), -, -, -, Vel Sens. (50.0 %), Keytrack (false / true), Output (0.0 dB)

### v8 Cowbell

Holds devices: FX

1. **Main**: Tune (0.00 st, centre), Decay (200 ms), Color (0.00 %), -, Retrig? (false / true), Vel Sens. (50.0 %), Keytrack (false / true), Output (0.0 dB)

### v8 Cymbal

Holds devices: FX

1. **Main**: Tune (0.00 st, centre), Decay (1.40 s), Color (0.00 %), Noise (0.00 %), Tilt (50.0 %, centre), Retrig? (false / true), Vel Sens. (50.0 %), Output (0.0 dB)
2. **Page 2**: Keytrack (false / true), -, -, -, -, -, -, -

### v8 Hat

Holds devices: FX

1. **Main**: Tune (0.00 st, centre), Decay (225 ms), Color (0.00 %), Noise (0.00 %), Dirt (0.00 %), Retrig? (false / true), Vel Sens. (50.0 %), Output (0.0 dB)
2. **Page 2**: Keytrack (false / true), -, -, -, -, -, -, -

### v8 Kick

Holds devices: FX

1. **Main**: Tune (0.00 st, centre), Decay (1.00 s), Punch (50.0 %), Shape (0.00 %), Drive (0.00 %), Click (50.0 %), Vel Sens. (50.0 %), Output (0.0 dB)
2. **Page 2**: Retrig? (false / true), Keytrack (false / true), -, -, -, -, -, -

### v8 Maracas

Holds devices: FX

1. **Main**: Tune (0.00 st, centre), Attack (14.5 ms), Decay (89.9 ms), -, -, Vel Sens. (50.0 %), Keytrack (false / true), Output (0.0 dB)

### v8 Rimshot

Holds devices: FX

1. **Main**: Tune (0.00 st, centre), Tone (50.0 %, centre), Noise (0.00 %), Bite (0.00 %), -, Vel Sens. (50.0 %), Keytrack (false / true), Output (0.0 dB)

### v8 Snare

Holds devices: FX

1. **Main**: Tune (0.00 st, centre), Decay (150 ms), Tone (50.0 %), Snappy (100 %), Width (50.0 %), Click (30.0 %), Alt. Tune (false / true), Output (0.0 dB)
2. **Page 2**: Vel Sens. (50.0 %), Keytrack (false / true), -, -, -, -, -, -

### v8 Tom

Holds devices: FX

1. **Main**: Tune (0.00 st, centre), Decay (400 ms), Punch (50.0 %), Click (50.0 %), Noise (50.0 %), Tail (50.0 %), Width (50.0 %), Output (0.0 dB)
2. **Page 2**: Retrig? (false / true), Vel Sens. (50.0 %), Keytrack (false / true), -, -, -, -, -

### v9 Clap

Holds devices: FX

1. **Main**: Tune (0.00 st, centre), Decay (450 ms), Flam (39.0 %), Width (50.0 %), Variety (20.0 %), Vel Sens. (50.0 %), Keytrack (false / true), Output (0.0 dB)

### v9 Crash

Holds devices: FX

1. **Main**: Tune (0.00 st, centre), Decay (871 ms), Impact (50.0 %), Density (50.0 %), Width (50.0 %), Variety (25.0 %), Vel Sens. (20.0 %), Output (0.0 dB)
2. **Page 2**: Keytrack (false / true), -, -, -, -, -, -, -

### v9 Hat Closed

Holds devices: FX

1. **Main**: Tune (0.00 st, centre), Decay (249 ms), Impact (50.0 %), Density (50.0 %), Width (50.0 %), Variety (25.0 %), Vel Sens. (20.0 %), Output (0.0 dB)
2. **Page 2**: Keytrack (false / true), -, -, -, -, -, -, -

### v9 Hat Open

Holds devices: FX

1. **Main**: Tune (0.00 st, centre), Decay (871 ms), Impact (50.0 %), Density (50.0 %), Width (50.0 %), Variety (25.0 %), Vel Sens. (20.0 %), Output (0.0 dB)
2. **Page 2**: Keytrack (false / true), -, -, -, -, -, -, -

### v9 Kick

Holds devices: FX

1. **Main**: Tune (0.00 st, centre), Decay (520 ms), Punch (50.0 %), Shape (0.00 %), Buzz (0.00 %), Click (30.0 %), Comp. (0.00 %), Output (0.0 dB)
2. **Page 2**: Retrig? (false / true), Vel Sens. (50.0 %), Keytrack (false / true), -, -, -, -, -

### v9 Ride

Holds devices: FX

1. **Main**: Tune (0.00 st, centre), Decay (871 ms), Impact (50.0 %), Density (50.0 %), Width (50.0 %), Variety (25.0 %), Vel Sens. (20.0 %), Output (0.0 dB)
2. **Page 2**: Keytrack (false / true), -, -, -, -, -, -, -

### v9 Rimshot

Holds devices: FX

1. **Main**: Tune (0.00 st, centre), Tone (50.0 %), -, -, -, Vel Sens. (50.0 %), Keytrack (false / true), Output (0.0 dB)

### v9 Snare

Holds devices: FX

1. **Main**: Tune (0.00 st, centre), Decay (220 ms), Snappy (40.0 %), Drive (0.00 %), Tone (0.00 %), Click (12.5 %), Vel Sens. (50.0 %), Output (0.0 dB)
2. **Page 2**: Keytrack (false / true), -, -, -, -, -, -, -

### v9 Tom

Holds devices: FX

1. **Main**: Tune (0.00 st, centre), Decay (310 ms), Punch (50.0 %), Shape (50.0 %), Tone (0.00 %), Snap (50.0 %), Vel Sens. (50.0 %), Output (0.0 dB)
2. **Page 2**: Retrig? (false / true), Keytrack (false / true), -, -, -, -, -, -
