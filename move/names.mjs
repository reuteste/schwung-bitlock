/* Short knob names, at most 30 pixels wide. On the left Bitwig's name as it arrives here: a letter Move cannot show is a "?".
   # stands for a number. A name that is not listed is shown in full when it fits, else as Schwung shortens it. */
import { fontWidth4x5 } from "/data/UserData/schwung/shared/param_pages/font4x5.mjs";
import { labelForCell } from "/data/UserData/schwung/shared/param_pages/render_page_movy.mjs";
const SHORT = new Map(`
? Pitch?=BIPOL|Lo Type=LO TYP|Hi Type=HI TYP|Time #L=TIM #L|Time #R=TIM #R|Up.Rate=RATE|R. Time=TIME|# Mod%=MOD #|A Channel=CHAN A|B Channel=CHAN B|A Curve=A CRV|D Curve=D CRV|R Curve=R CRV|Accents=ACCNT|All-pass?=ALLPS|Alt Mode=ALT|Alt. Tune=ALT.T|Amp Mod=AMP M|Time Mod=TIM M|Anti-click=ACLIK|Auto Send=AUTO
Auto-stop=ASTOP|BP Freq=BP FR|BP Reso=BP RES|Bal/Width=WIDTH|Bandwidth=WIDTH|Bank LSB=LSB|Bank MSB=MSB|Beats #=BEAT#|Beats L=BEAT L|Beats R=BEAT R|Bell Gain=BELL|Bipolar=BIPOL|BlurMode=MODE|Buildup=BUILD
Car. Gain=CARR G|Mod Gain=MOD G|Carrier?=CARR|Mod ?=MOD|Ch # to=CH #|Chance #=CHN #|Channel=CHAN|ClipLvl=CLIP|ClipMode=C.MODE|Comb FB=C.FB|Comb Freq=C.FREQ|Comb Mix=C.MIX|Cross L?R=L>R|Cross R?L=R>L
Crossfeed=CROSS|Ctf Mod=MOD|Cut Freq=CUT FR|Cut Gain=CUT|Damping=DAMP|Decay X=DEC X|Del 16ths=16THS|Del Beats=BEATS|Del Bias=BIAS|Del Offs?=OFFS|Del Time=TIME|Delay L=DLY L|Delay R=DLY R|Delay?=DLY+-
DelayComp=COMP|Diffusion=DIFF|Direction=DIR|Disable=OFF|Ducking=DUCK|Duration=DURAT|Early/Late=E/L|Echo Velo=VELO|Echo #=ECHO|Enable #=ON #|Env Follow=FOLLW|Envelope Mode=MODE|F. Drive=DRIVE|F. Env=ENV
F. Type=TYPE|FB Cutoff=FB CUT|FB Gain=FB|FB Gate=GATE|FB Mode=MODE|FB P Max=P MAX|FB P Min=P MIN|FB Pitch=PITCH|FB Rand=RAND|FB Time=TIME|FB Velo=VELO|FEG Amount=AMT|FEG Amt=AMT|FEG Curve=CURVE|FEG A=F.ATT
FEG D=F.DEC|FEG S=F.SUS|FEG R=F.REL|AEG A=A.ATT|AEG D=A.DEC|AEG S=A.SUS|AEG R=A.REL|FM C Freq=CARR|FM M Freq=MOD|FM Decay=DECAY|FM Index=INDEX|FM Mix=MIX|Fall Time=FALL|Rise Time=RISE|Feedback=FB|Filt FM=FM
Filt FB=FB|Filt Freq=FREQ|Filt KBT=KEYTR|Filt Mode=MODE|Filt Reso=RESO|Filter Q=Q|Filter Shape=SHAPE|Filter Type=TYPE|Flip Acc.=FLIP|Keep Acc.=KEEP|Flip Cutoff=FLIP|Forever=FOREV|Forgive=FORGV|Formant=FORM
Freq Mod=MOD|Frequency=FREQ|Frq. Off.=OFFS|GR Mode=MODE|Gate Thr.=GATE|Gates %=GATES|Glide time=GLIDE|Groove #=GRV #|HPF Freq=HP FR|HPF Reso=HP RES|Harmonics=HARM|Hi Boost=HI BST|Lo Boost=LO BST|Hi Thresh=HI THR
Lo Thresh=LO THR|Hi Ratio=HI RAT|Lo Ratio=LO RAT|Hi Knee=HI KNE|Lo Knee=LO KNE|High Cut=HI CUT|Low Cut=LO CUT|High-pass=HIPAS|Hold Last=HOLD|InMidFreq=IN FR|OutMidFreq=OUT FR|Interval=INTVL|K# Value=K#
Keytrack=KEYTR|Keytrack %=KEYTR|LFO Phase=PHASE|LFO Rate=RATE|LFO Skew=SKEW|LFO Ster.=STER|LFO Wave=WAVE|LFO %=LFO|LFO# Bipolar=BIPOL|LFO# Retrigger=RETRG|LFO# Shape=SHP #|LFO# Sync Option=SYNC
LFO# Temposync=TEMPO|Length #=LEN #|Lo Freq=LO FR|Hi Freq=HI FR|Low Freq=LO FR|Lo Mid %=LOMID|Hi Mid %=HIMID|Lo Mid T=LM T|Hi Mid T=HM T|Low Time=LO T|Hi Time=HI T|Lo Time=LO T|Lo %=LOW|Hi %=HIGH|Low Lift=LIFT
Lowcut=LOCUT|Lowcut Q=LC Q|Loud Gain=LOUD|Loud On=LOUD|Loud Pan=LD PAN|Quiet Gain=QUIET|Quiet On=QUIET|Quiet Pan=QT PAN|Mid Pan=MD PAN|Mid Gain=MID|MB Blend=BLEND|Make-up=MAKE|Max Lvl=MAX|Max Out=MAX|Min Out=MIN
Mid Out=MID|Mid In=MID IN|Monitor=MONIT|Mute In=IN|Mute Src=SRC|Mute #=MUTE #|N Cutoff=CUTOF|N Decay=N DEC|N Drive=DRIVE|N Level=LEVEL|N Lo-Cut=N CUT|N Reso=RESO|N Slope=SLOPE|N Width=WIDTH|N Mod%=MOD
Noise On=ON|Note 10=N 10|Note 11=N 11|Non Gain=NONS|Non On=NONS|Non Pan=N PAN|Note Rate=RATE|Time Rate=TIME|OP# Mod=MOD #|OP# On=ON #|Octaves=OCT|Offset L=OFFS L|Offset R=OFFS R|One-way?=1-WAY|Osc Decay=O.DEC|Osc/Sub=SUB|Oscs/Noise=NOISE
Osc Mix=MIX|Osc1 Pan=PAN|Osc1 Pitch=PITCH|Osc1Pitch=PITCH|Osc2 Offset=OFFS|Osc2Pan=PAN|Osc2Pitch=PITCH|Sync1=SYNC|Sync2=SYNC|Uni1=UNI|Uni2=UNI|Shape1=SHAPE|Shape2=SHAPE|PW1=PW|PW2=PW|Sub1=SUB|Sub2=SUB
Sub PW1=SUBPW|Sub PW2=SUBPW|Shaper%=SHAPE|1/2 Mix=1/2|Out Notes=OUT|Output=OUT|Output #=OUT #|Output Pitch Class #=PC #|Pan Law=LAW|Pattern=PATRN|Peak BW=PK BW|Peak Freq=PK FR|PeakBoost=PEAK|PhaseMod=PH MOD
Pitch #=PIT #|Pitch Mod=PIT M|Pitch?=PITCH|Pitch %=PIT %|Pre-delay=PREDL|Press %=PRS %|Press?=PRESS|Program=PROG|Pulse %=PULSE|Saw %=SAW|Tri %=TRI|Q Pitch?=QUANT|Quantize=QUANT|Rate #=RATE #|RateMod=RT MOD
Reflect=REFL|Rel Hi Thr.=HI THR|Rel Lo Thr.=LO THR|Rel Mode=REL|Relative=RELAT|Release=REL|Release Bias=BIAS|Retrig?=RETRG|Ring Freq=R.FREQ|Ring Mix=R.MIX|Ringing=RING|Set Velo=SET V|Shape %=SHAPE|Mod %=MOD
Shortest=SHORT|Shuffle=SHUFF|Skip First=SKIP|Smoothing=SMTH|Spatial %=SPAT|Spread #=SPR #|Src Gain=SRC|St. Mode=MODE|St. Noise=STER|St. Width=WIDTH|St. Indy=INDY|StDetune=STDET|Step Rate Mode=MODE|Step# Up=UP #
Stereo Pan=PAN|Swap L/R=SWAP|T Offset=T OFS|Thresh ?=THR+-|Knee ?=KNE+-|Ratio ?=RAT+-|Left ?=LEFT|Right ?=RIGHT|Threshold=THRES|Thresh=THRES|Tilt Type=TYPE|Tilt %=TILT|Timbre %=TMB %|Timbre?=TIMBR|Time? #=TIM #
Timebase=BASE|To Chain=CHAIN|Tolerance=TOLER|Tone/FB=TONE|Tones On=TN ON|Tones Pan=T PAN|TonesGain=TONES|Trans Gain=TRANS|Trans On=TR ON|Trans Pan=TRPAN|Trig Lvl=TRIG|Tune (A3)=TUNE|U# Count=CNT #|U# Mode=MODE #
U# Pulse=PLS #|U# Unit=UNIT #|Use 16s L=16S L|Use 16s R=16S R|Use 16ths=16THS|Use Key=USE|Use MIDI?=MIDI|VCA Color=COLOR|Vel Sens.=VEL|Velo #=VEL #|Velo?=VELO|Pan?=PAN|Gain?=GAIN|Velocity=VELO|Waveform=WAVE
Waveshape=WAVE|Wet Gain=WET|Wet Mix=MIX|Width+FB=W+FB|Zap Decay=Z.DEC|? Offset=OFFS|? Len=LEN|?=INF|FB ?=FB+-|Accent=ACCNT|Phaser=PHASR|Density=DENSE|Variety=VARY|Rumble=RUMBL|Sustain=SUST|R?Filt%=R>F
B?Filt%=B>F|Y?Filt=Y>F|M?Filt%=M>F|B?R %=B>R|Y?R %=Y>R|M?R %=M>R|R?B %=R>B|Y?B %=Y>B|M?B %=M>B|R?Y %=R>Y|B?Y %=B>Y|M?Y %=M>Y|R?M %=R>M|B?M %=B>M|Y?M %=Y>M|1 (Sub)=SUB|2 (5th)=5TH|3 (Fund.)=1ST|4 (8th)=8TH
5 (12th)=12TH|6 (15th)=15TH|7 (17th)=17TH|8 (19th)=19TH|9 (22nd)=22ND|Splits=SPLIT|Transp.=TRANS|# Level=LEV #
A PWM %=A PWM|B ExpFM %=B EXP|B Pitch?=B PIT|A Level=A LEV|B Level=B LEV|Ring Level=RING|IndexMod=IN MOD|PitchMod=PIT M|U.Detune=U.DET|FB (PM)=FB|Topology=TYPE|Vowel #=VOW #|Note Gate=GATE|Note Trig=TRIG
P# Value=LEV #|Time?#=TIME #|Use 1/4s=1/4S|Lag Time=LAG|SingleTrig=SINGL|Looping=LOOP|Distortion=DIST|Hard Clip=CLIP|Wavefolder=FOLD|Chebyshev=CHEBY|Quantizer=QUANT|Negative %=NEG|Positive %=POS`.trim().split(/[|\n]/).map((x) => x.split("="))), known = new Map();

export function shortName(name) {
    let s = known.get(name); if (s !== undefined) return s;
    const n = name.match(/\d+/)?.[0];
    s = SHORT.get(name) ?? (n && SHORT.get(name.replace(n, "#"))?.replace("#", +n)) ?? name.replace(/^(\d)\?(\d)$/, "$1>$2").replace(/\.$/, "").toUpperCase();
    if (fontWidth4x5(s) > 31) s = labelForCell(name, 32);
    if (known.size > 500) known.clear();   /* plug-ins bring their own names */
    known.set(name, s); return s;
}
/* where knobs of several devices stand together: two that would read the same show more of their own name */
export const shortNames = (names) => { const l = names.map((n) => n && shortName(n)); return names.map((n, k) => n && l.some((x, i) => x === l[k] && names[i] !== n && x !== n.toUpperCase()) ? labelForCell(n, 32) : l[k]); };

/* Option names in at most five letters where Bitwig's are long; "Low-pass (2-" is what is left of "Low-pass (2-pole)" on the way here */
const NOTES = { half: "1/2", quarter: "1/4", quarte: "1/4", quart: "1/4", quar: "1/4", "8th": "1/8", "16th": "1/16", "32nd": "1/32" };
const OPTION = { false: "OFF", true: "ON", Hertz: "HZ", Kilohertz: "KHZ", Seconds: "SEC", Milliseconds: "MS", "Smooth Rando": "SMTH", "Smoothed Ran": "SMTH", "Ramp Down": "DOWN", "Ramp Up": "UP" };
export function shortOption(name) {
    if (OPTION[name]) return OPTION[name];
    let x = name.match(/^(low|high|band)-?pass ?\(?(\d+)/i); if (x) return x[1][0].toUpperCase() + "P " + x[2];
    x = name.match(/^(Dotted |Triplet )?(half|quart\w*|quar|8th|16th|32nd)( n\w*)?$/i); if (x && (x[1] || x[3])) return NOTES[x[2].toLowerCase()] + (x[1] ? x[1][0].toUpperCase() : "");
    return name;
}

/* Where a knob's line starts: at the left, in the middle or at the right. Bitwig's own resting places, which are not sent here. Before the slash stands the device, the page (in Polymer and the Grids that is the module) or both */
const START = [[0, "Beat LFO/Offset|XY/X|XY/Y|Pulse/PW|Comb/FB ?|Chorus+/Speed|Flanger+/Speed|Phaser+/Speed|Ricochet/Speed|Rotary/Speed|Step MOD/Speed|Treemonster/Speed|Chorus/LFO %|Flanger/LFO %|Freq Shifter/Shift|Freq Split/# Gain|HW FX/Input|Key Filter/Offset|Loud Split/Mid Gain|Cutoff|v0 Zap Kick/Tune|v1 Snare/Tune|v1 Kick/Tone|v8 Snare/Tone|v9 Rimshot/Tone|v9 Snare/Tone|v9 Tom/Tone"],
    [.095, "Oscilloscope/Hold"], [.4286, "FB Time"], [.6667, "Note Repeats/Decay"], [1, "Comb/Damping|Voices|FB P Min|Freq Shifter+/Lo Cut|Harmonic Split/Lo Freq|Rel Hi Thr.|Low Cut|Treemonster/Threshold|N Lo-Cut|Low|Low #|Hi Thresh|Ceiling|High-pass|HPF Freq|Compressor+/Threshold|Compressor/Threshold|Over/Threshold|Delay+/Lo Cut|Saturator/Hi Ratio|Saturator/Hi Knee|Saturator/Knee ?|Saturator/Ratio ?|Vocoder/Lo Freq"], [.8, "Saturator/Lo Ratio"], [.624, "Bandwidth"],
    [.5, "Pitch #|Transp.|Src Gain|Bend/Curve|Phaser/Curve|Del Bias|Chain/Wet Gain|FX Layer/Wet Gain|XY FX/Wet Gain|DC|Pan L|Pan R|FB Gate|FB Velo|FB Pitch|Freq Shifter+/Feedback|Phaser/Feedback|FB ?|Freq Shifter+/Phase|Right ?|Left ?|Nudge|Spin|Bend|Pinch|# Pan|Value|A Pan|B Pan|Non Pan|Instrument Layer/Gain|Tool/Gain|Loud Pan|Mid Pan|Quiet Pan|M Gain|S Gain|Multi-note/Velo #|Rotate|Semis|Fine|Note Transpose/Steps|Trig Lvl|Poly Grid/Detune|Angle|RM Gain|Step #|Time? #|Tool/St. Width|Transient Split/Bias|Tilt %|Blend|Trans Pan|Tones Pan|X|Y|v0 Snare/Size|Osc# Offset|v1 Cowbell/Osc Mix|Comb FB|Tune (A#)|Latch/Velo %"
        + "|Low Lift|Input|Lo %|Lo Mid %|Hi Mid %|Hi %|Low Time|Lo Mid T|Hi Mid T|Hi Time|Tune|Tone|Unit %|Offset|Offset L|Offset R|Output #|Pan|Pan #|# Gain|Gain #|Lo Gain|Mid Gain|Hi Gain|Shift|Pitch|Waveshape|LFO Skew|LFO Ster.|Ctf Mod|Skew|RateMod|Pre|Post|Env %|LFO %|EF %|Tilt|F. Env"
        + "|R?Filt%|B?Filt%|Y?Filt|M?Filt%|PW|Osc#Pitch|Osc# Pan|Osc#Pan|Shape#|PW#|Sub PW#|1/2 Mix|Filt FM|FEG Curve|FEG Amount|FEG Amt|Lo Time|Speed|Bell Gain|Thresh ?|Knee ?|Ratio ?|Stereo Pan|Freq Mod|Bright|Mod Gain|Car. Gain|Distortion/Wet Gain|Filter+/Wet Gain|Over/Wet Gain|Filter+/Phase|Ladder/Phase|Sweep/Phase|Sweep/Color"
        + "|Resonator Bank/Freq|Resonator Bank/Q|Comb/Feedback|Compressor+/Make-up|Compressor/Output|Dynamics/Output|EQ-5/Output|Delay+/Detune|Polymer/Detune|FX Grid/Detune|Note Grid/Detune|IndexMod|PitchMod|B Pitch?|Sawtooth/Shape|Vowels/Cutoff|Vowels/Reso|Ripple/FB Gain|Fizz/Color|Bite/A PW|Bite/B PW|LFO/Phase|Dynamics/Hi Ratio|Dynamics/Lo Ratio|FM-4/Gain|Peak Limiter/Gain|Resonator Bank/Gain|Tilt/Gain|Transient Control/Gain|Vocoder/Formant|AHDSR/Amount|LFO/Curve|S/H LFO/FB|Random/FB|Classic LFO/Phase|Classic LFO/Curve|4-Stage/Amount|ADSR/Amount|Beat LFO/Rate|Beat LFO/Curve|Curves/Phase|Ramp/Curve|Random Source/FB|XY FX/XY/X|XY FX/XY/Y|XY Instrument/XY/X|XY Instrument/XY/Y|Poly Grid/Bias|FX Grid/Bias|Note Grid/Bias|Filter+/Bias|Sweep/Bias|Negative %|Positive %|Knee Skew|Ratio Skew|Main / Hi/Knee ?|Main / Hi/Ratio ?"]];
const starts = new Map(START.flatMap(([at, l]) => l.split("|").map((n) => [n, at])));
const startAt = (n) => starts.get(n) ?? starts.get(n.replace(/\d+/, "#"));
export const startOf = (device, name, page) => startAt(device + "/" + page + "/" + name) ?? startAt(page + "/" + name) ?? starts.get(device + "/" + name) ?? starts.get(device + "/" + name.replace(/\d+/, "#")) ?? startAt(name) ?? 0;
