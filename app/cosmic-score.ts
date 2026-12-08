// The site's music: a solo piano synthesised live with Web Audio. No audio
// files ship with the work, so the offline edition stays small and nothing
// needs licensing.
//
// Three short pieces, each written for this site in a Romantic idiom, follow
// the sphere's depth:
//   · the surface plays a nocturne in E-flat major, a singing line over
//     broken chords in 12/8, in the manner of Chopin's nocturnes;
//   · the middle layers play a prelude in E minor, a two-note sigh over slow
//     repeated chords, after the Op. 28 preludes;
//   · the deep layers play a sonata movement in C-sharp minor, triplet
//     arpeggios under octave basses, after Beethoven's slow movements.
// The melodies and progressions are original; only the textures are borrowed.
// A piece always finishes its eight-bar phrase before the next one begins, so
// moving through the layers changes the music without cutting it off.
//
// The AITI test plays its cues on the same piano, in the key that is sounding,
// so a lit star is a note in the piece rather than a sound effect over it.

import {
  ENTRANCE_IGNITION_SECONDS,
  ENTRANCE_SECONDS,
  layerIgnitionAt,
} from "./sphere-visuals";

// ---- Notation ---------------------------------------------------------------

const PITCH: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** "C#4" → 61. */
function midi(name: string) {
  const match = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!match) throw new Error("Bad note " + name);
  const accidental = match[2] === "#" ? 1 : match[2] === "b" ? -1 : 0;
  return 12 * (Number(match[3]) + 1) + PITCH[match[1]] + accidental;
}
const notes = (names: string) => names.trim().split(/\s+/).map(midi);

/** [pitch, start beat, length in beats] */
type Event = [number, number, number];
type Bar = { left: Event[]; right: Event[] };
type Piece = {
  /** Quarter or dotted-quarter beats per minute. */
  tempo: number;
  beats: number;
  /** The key, for the AITI cues: tonic near middle C and the mode. */
  tonic: number;
  minor: boolean;
  bars: Bar[];
  leftVelocity: number;
  rightVelocity: number;
  /** Lift the melody an octave every other time through, as a variation. */
  liftOnRepeat: boolean;
};

// Nocturne: per half bar, the bass and its fifth alternate under three chord
// tones, three notes to each dotted-quarter beat, held as if by the pedal.
function nocturneLeft(halves: Array<[bass: string, fifth: string, upper: string]>) {
  const events: Event[] = [];
  const third = 1 / 3;
  halves.forEach(([bass, fifth, upper], half) => {
    const [a, b, c] = notes(upper);
    const start = half * 2;
    const until = (at: number) => start + 2 - at + 0.08;
    const pattern: Array<[number, number]> = [
      [midi(bass), 0], [a, third], [b, 2 * third],
      [midi(fifth), 1], [c, 1 + third], [b, 1 + 2 * third],
    ];
    pattern.forEach(([pitch, at]) => events.push([pitch, start + at, until(at)]));
  });
  return events;
}
const sameHalves = (bass: string, fifth: string, upper: string) => nocturneLeft([[bass, fifth, upper], [bass, fifth, upper]]);

function melody(line: string): Event[] {
  // "G5:2 F5:1 Eb5:1" → consecutive notes; "-:1" is a rest.
  let at = 0;
  return line.trim().split(/\s+/).flatMap((token) => {
    const [name, length] = token.split(":");
    const beats = eval1(length);
    const start = at;
    at += beats;
    return name === "-" ? [] : [[midi(name), start, beats] as Event];
  });
}
// Lengths are written as integers or simple fractions ("1/3", "2/3").
function eval1(value: string) {
  const [top, bottom] = value.split("/").map(Number);
  return bottom ? top / bottom : top;
}

const NOCTURNE: Piece = {
  tempo: 56,
  beats: 4,
  tonic: midi("Eb4"),
  minor: false,
  leftVelocity: 0.2,
  rightVelocity: 0.44,
  liftOnRepeat: true,
  bars: [
    { left: sameHalves("Eb2", "Bb2", "G3 Bb3 Eb4"), right: melody("G5:2 F5:1 Eb5:1") },
    { left: sameHalves("C2", "G2", "Eb3 G3 C4"), right: melody("Eb5:3/2 D5:1/2 C5:1 G5:1") },
    { left: sameHalves("Ab2", "Eb3", "Ab3 C4 Eb4"), right: melody("C6:2 Bb5:1 Ab5:1") },
    { left: sameHalves("Bb1", "F2", "F3 Ab3 D4"), right: melody("G5:1 F5:1 Ab5:1 D5:1") },
    { left: sameHalves("Eb2", "Bb2", "G3 Bb3 Eb4"), right: melody("Eb5:2 G5:1 Bb5:1") },
    { left: sameHalves("F2", "C3", "A3 C4 Eb4"), right: melody("A5:3/2 C6:1/2 Eb6:1 A5:1") },
    {
      left: nocturneLeft([["F2", "C3", "Ab3 C4 Eb4"], ["Bb1", "F2", "Ab3 D4 F4"]]),
      right: melody("Ab5:1 C6:1 Bb5:1 Ab5:1"),
    },
    { left: sameHalves("Eb2", "Bb2", "G3 Bb3 Eb4"), right: melody("G5:3/2 F5:1/2 Eb5:2") },
  ],
};

// Prelude: a bass held per half bar under quiet chords on every eighth.
function preludeLeft(halves: Array<[bass: string, chord: string]>) {
  const events: Event[] = [];
  halves.forEach(([bass, chord], half) => {
    const start = half * 2;
    events.push([midi(bass), start, 2.05]);
    for (let step = 0; step < 4; step += 1) {
      notes(chord).forEach((pitch) => events.push([pitch, start + step * 0.5, 0.46]));
    }
  });
  return events;
}
const sameChord = (bass: string, chord: string) => preludeLeft([[bass, chord], [bass, chord]]);

const PRELUDE: Piece = {
  tempo: 50,
  beats: 4,
  tonic: midi("E4"),
  minor: true,
  leftVelocity: 0.13,
  rightVelocity: 0.4,
  liftOnRepeat: false,
  bars: [
    { left: sameChord("E2", "G3 B3 E4"), right: melody("B4:3 C5:1") },
    { left: sameChord("D2", "G3 B3 D4"), right: melody("B4:4") },
    { left: sameChord("C2", "E3 G3 B3"), right: melody("E5:2 D5:1 C5:1") },
    { left: sameChord("B1", "F#3 A3 D#4"), right: melody("B4:2 A4:2") },
    { left: sameChord("A1", "A3 C4 E4"), right: melody("C5:2 E5:2") },
    { left: sameChord("G1", "G3 B3 E4"), right: melody("B4:3 A4:1") },
    { left: preludeLeft([["F#2", "A3 C4 E4"], ["B1", "A3 B3 D#4"]]), right: melody("C5:2 B4:1 A4:1") },
    { left: sameChord("E2", "G3 B3 E4"), right: melody("G4:4") },
  ],
};

// Sonata: an octave bass for the bar under triplet arpeggios on every beat.
function sonataLeft(bass: string, beats: string[]) {
  const events: Event[] = [];
  const [low, high] = notes(bass);
  events.push([low, 0, 4.05], [high, 0, 4.05]);
  beats.forEach((chord, beat) => {
    notes(chord).forEach((pitch, index) => events.push([pitch, beat + index / 3, 1 - index / 3 + 0.05]));
  });
  return events;
}
const four = (chord: string) => [chord, chord, chord, chord];

const SONATA: Piece = {
  tempo: 50,
  beats: 4,
  tonic: midi("C#4"),
  minor: true,
  leftVelocity: 0.17,
  rightVelocity: 0.4,
  liftOnRepeat: false,
  bars: [
    { left: sonataLeft("C#2 C#3", four("G#3 C#4 E4")), right: [] },
    { left: sonataLeft("A1 A2", four("A3 C#4 E4")), right: [] },
    { left: sonataLeft("F#1 F#2", four("A3 C#4 F#4")), right: melody("C#5:4") },
    { left: sonataLeft("G#1 G#2", ["G#3 C4 F#4", "G#3 C4 F#4", "G#3 C4 F#4", "G#3 C4 D#4"]), right: melody("C5:4") },
    { left: sonataLeft("E2 E3", four("G#3 C#4 E4")), right: melody("E5:3 D#5:1") },
    { left: sonataLeft("F#1 F#2", four("A3 D4 F#4")), right: melody("D5:4") },
    { left: sonataLeft("G#1 G#2", ["G#3 C4 F#4", "G#3 C4 F#4", "G#3 C#4 E4", "G#3 C4 D#4"]), right: melody("D#5:2 C5:2") },
    { left: sonataLeft("C#2 C#3", four("G#3 C#4 E4")), right: melody("C#5:4") },
  ],
};

const PIECES = [NOCTURNE, PRELUDE, SONATA];
const pieceForDepth = (depth: number) => (depth < 2.5 ? 0 : depth < 5.5 ? 1 : 2);

const MAJOR_TRIAD = [0, 4, 7];
const MINOR_TRIAD = [0, 3, 7];
const MAJOR_PENTATONIC = [0, 2, 4, 7, 9];
const MINOR_PENTATONIC = [0, 3, 5, 7, 10];

// ---- The instrument ---------------------------------------------------------

function makeImpulse(context: BaseAudioContext, seconds: number) {
  const length = Math.floor(context.sampleRate * seconds);
  const impulse = context.createBuffer(2, length, context.sampleRate);
  for (let channel = 0; channel < 2; channel += 1) {
    const data = impulse.getChannelData(channel);
    for (let i = 0; i < length; i += 1) {
      // A concert hall: a quick early build, then a smooth exponential tail.
      const t = i / length;
      data[i] = (Math.random() * 2 - 1) * Math.min(1, t * 60) * Math.pow(1 - t, 2.6);
    }
  }
  return impulse;
}

export class CosmicScore {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private tone: BiquadFilterNode | null = null;
  private music: GainNode | null = null;
  private cues: GainNode | null = null;
  private reverbSend: GainNode | null = null;
  private hammer: AudioBuffer | null = null;
  private depth = 0;
  private running = false;
  private listeners = new Set<() => void>();

  // Sequencer state.
  private timer: number | null = null;
  private piece = 0;
  private bar = 0;
  private pass = 0;
  private nextBarAt = 0;

  get isRunning() {
    return this.running;
  }

  /** For useSyncExternalStore: every control showing sound state stays in step. */
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  private emit() {
    this.listeners.forEach((listener) => listener());
  }

  // Must be called from a user gesture: browsers block audio that starts on its own.
  // `withEntrance` plays a rising arpeggio in step with the sphere lighting up.
  async start(withEntrance = false) {
    if (this.running) return;
    const AudioContextClass = window.AudioContext
      ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;

    if (!this.context) this.build(new AudioContextClass());
    const context = this.context!;
    await context.resume();
    this.running = true;
    this.emit();

    const now = context.currentTime;
    const master = this.master!;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), now);
    master.gain.exponentialRampToValueAtTime(0.9, now + 1.2);
    this.applyDepth(0.1);

    this.piece = pieceForDepth(this.depth);
    this.bar = 0;
    this.pass = 0;
    if (withEntrance) {
      this.playEntrance(now);
      this.nextBarAt = now + ENTRANCE_SECONDS + 0.9;
    } else {
      this.nextBarAt = now + 0.35;
    }
    this.timer = window.setInterval(() => this.schedule(), 120);
    this.schedule();
  }

  stop() {
    if (!this.running || !this.context || !this.master) return;
    this.running = false;
    this.emit();
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
    const context = this.context;
    const now = context.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(this.master.gain.value, now);
    this.master.gain.linearRampToValueAtTime(0, now + 1.4);
    window.setTimeout(() => {
      if (!this.running) void context.suspend();
    }, 1600);
  }

  // depth runs from 0 (outside the sphere) to 8 (the unknown core).
  setDepth(depth: number) {
    const clamped = Math.min(8, Math.max(0, depth));
    if (Math.abs(clamped - this.depth) < 0.01) return;
    this.depth = clamped;
    if (this.running) this.applyDepth(1.6);
  }

  /** A soft note from the sounding chord when the reader opens a concept. */
  chime() {
    if (!this.running || !this.context) return;
    const { tonic, minor } = PIECES[this.piece];
    const triad = minor ? MINOR_TRIAD : MAJOR_TRIAD;
    const now = this.context.currentTime + 0.02;
    this.note(tonic + 12 + triad[Math.floor(Math.random() * 3)], now, 2.4, 0.3, this.cues!);
  }

  dispose() {
    this.stop();
    void this.context?.close();
    this.context = null;
  }

  // ---- AITI cues -------------------------------------------------------------

  /** Copying the signal: a quick rising arpeggio, like a message leaving. */
  transmit() {
    if (!this.running || !this.context) return;
    const { tonic, minor } = PIECES[this.piece];
    const third = minor ? 3 : 4;
    const now = this.context.currentTime + 0.02;
    [0, 7, 12, 12 + third, 19, 24].forEach((step, index) => {
      this.note(tonic + step, now + index * 0.07, 1.6, 0.34 + index * 0.02, this.cues!);
    });
  }

  /** A valid reply arrives: one high note and its echo, twice, fading. */
  echo() {
    if (!this.running || !this.context) return;
    const { tonic } = PIECES[this.piece];
    const now = this.context.currentTime + 0.02;
    [0.5, 0.24, 0.11].forEach((velocity, index) => {
      this.note(tonic + 24, now + index * 0.34, 1.8, velocity, this.cues!);
    });
  }

  /**
   * One star lights. The melody climbs the scale star by star; the register
   * follows depth, so surface stars ring high and deep ones low.
   */
  igniteStar(layer: number, index: number) {
    if (!this.running || !this.context) return;
    const { tonic, minor } = PIECES[this.piece];
    const scale = minor ? MINOR_PENTATONIC : MAJOR_PENTATONIC;
    const register = layer <= 2 ? 12 : layer <= 5 ? 0 : -12;
    const pitch = tonic + register + scale[index % 5] + 12 * Math.min(1, Math.floor(index / 5));
    const now = this.context.currentTime + 0.02;
    this.duck(2.2);
    this.note(pitch, now, 2.6, 0.5, this.cues!);
    if (layer >= 5) this.note(tonic - 24, now, 3, 0.26, this.cues!);
  }

  /** The type is forming: a rolled chord rising from the bass. */
  forming(seconds: number) {
    if (!this.running || !this.context) return;
    const { tonic, minor } = PIECES[this.piece];
    const third = minor ? 3 : 4;
    const steps = [-24, -17, -12, -12 + third, -5, 0, third, 7];
    const now = this.context.currentTime + 0.02;
    this.duck(seconds + 2);
    steps.forEach((step, index) => {
      const at = now + (index / steps.length) * seconds * 0.9;
      this.note(tonic + step, at, seconds + 2 - (at - now), 0.16 + index * 0.04, this.cues!);
    });
  }

  /** The type appears: a full cadence chord; rarer types get a higher shimmer. */
  reveal(rarity: "common" | "uncommon" | "rare") {
    if (!this.running || !this.context) return;
    const { tonic, minor } = PIECES[this.piece];
    const third = minor ? 3 : 4;
    const now = this.context.currentTime + 0.02;
    this.duck(4);
    [-24, -12, -5, 0, third, 7, 12, 12 + third].forEach((step, index) => {
      this.note(tonic + step, now + index * 0.035, 5, 0.42 + (index > 5 ? 0.08 : 0), this.cues!);
    });
    const scale = minor ? MINOR_PENTATONIC : MAJOR_PENTATONIC;
    const sparkle = rarity === "rare" ? 7 : rarity === "uncommon" ? 4 : 0;
    for (let index = 0; index < sparkle; index += 1) {
      this.note(tonic + 24 + scale[index % 5] + (index >= 5 ? 12 : 0), now + 0.7 + index * 0.12, 2.4, 0.2, this.cues!);
    }
  }

  /** Admiring the route on the sphere: a slow, open roll. */
  admire() {
    if (!this.running || !this.context) return;
    const { tonic, minor } = PIECES[this.piece];
    const third = minor ? 3 : 4;
    const now = this.context.currentTime + 0.02;
    [-12, -5, 0, third, 7, 14].forEach((step, index) => {
      this.note(tonic + step, now + index * 0.28, 6 - index * 0.28, 0.3, this.cues!);
    });
  }

  // ---- Internals -------------------------------------------------------------

  private build(context: AudioContext) {
    this.context = context;

    const compressor = context.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 12;
    compressor.ratio.value = 2.5;
    compressor.attack.value = 0.01;
    compressor.release.value = 0.3;
    compressor.connect(context.destination);

    const master = context.createGain();
    master.gain.value = 0.0001;
    master.connect(compressor);
    this.master = master;

    // Depth darkens the instrument a little, as if heard from further away.
    const tone = context.createBiquadFilter();
    tone.type = "lowpass";
    tone.frequency.value = 9000;
    tone.Q.value = 0.4;
    tone.connect(master);
    this.tone = tone;

    const reverb = context.createConvolver();
    reverb.buffer = makeImpulse(context, 3.6);
    const reverbReturn = context.createGain();
    reverbReturn.gain.value = 0.42;
    reverb.connect(reverbReturn).connect(tone);
    const reverbSend = context.createGain();
    reverbSend.gain.value = 1;
    reverbSend.connect(reverb);
    this.reverbSend = reverbSend;

    const music = context.createGain();
    music.gain.value = 0.6;
    music.connect(tone);
    music.connect(reverbSend);
    this.music = music;

    const cues = context.createGain();
    cues.gain.value = 0.7;
    cues.connect(tone);
    cues.connect(reverbSend);
    this.cues = cues;

    // A short burst of noise for the hammer's knock.
    const length = Math.floor(context.sampleRate * 0.05);
    this.hammer = context.createBuffer(1, length, context.sampleRate);
    const data = this.hammer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 4);
  }

  private applyDepth(glideSeconds: number) {
    if (!this.context || !this.tone) return;
    const now = this.context.currentTime;
    const inward = this.depth / 8;
    this.tone.frequency.cancelScheduledValues(now);
    this.tone.frequency.setValueAtTime(this.tone.frequency.value, now);
    this.tone.frequency.linearRampToValueAtTime(9000 * Math.pow(2600 / 9000, inward), now + glideSeconds);
    if (this.reverbSend) {
      this.reverbSend.gain.cancelScheduledValues(now);
      this.reverbSend.gain.setValueAtTime(this.reverbSend.gain.value, now);
      this.reverbSend.gain.linearRampToValueAtTime(0.9 + inward * 0.6, now + glideSeconds);
    }
  }

  // Lowers the music under a cue, then brings it back.
  private duck(seconds: number) {
    if (!this.context || !this.music) return;
    const now = this.context.currentTime;
    const gain = this.music.gain;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(gain.value, now);
    gain.linearRampToValueAtTime(0.24, now + 0.15);
    gain.setValueAtTime(0.24, now + seconds);
    gain.linearRampToValueAtTime(0.6, now + seconds + 1.4);
  }

  // The opening: one note per layer as it ignites, from the bass upward,
  // landing on the chord the nocturne begins with.
  private playEntrance(now: number) {
    const arpeggio = notes("Eb2 Bb2 Eb3 G3 Bb3 Eb4 G4 Bb4");
    for (let layer = 8; layer >= 1; layer -= 1) {
      const at = now + layerIgnitionAt(layer) + ENTRANCE_IGNITION_SECONDS * 0.2;
      const index = 8 - layer;
      this.note(arpeggio[index], at, ENTRANCE_SECONDS - (at - now) + 2.5, 0.2 + index * 0.025, this.music!);
    }
  }

  // Look-ahead scheduling: whole bars are queued a little before they are due.
  private schedule() {
    if (!this.running || !this.context) return;
    while (this.nextBarAt < this.context.currentTime + 0.6) {
      const piece = PIECES[this.piece];
      const bar = piece.bars[this.bar];
      const last = this.bar === piece.bars.length - 1;
      // A breath of rubato: the last bar of each phrase broadens.
      const beat = (60 / piece.tempo) * (last ? 1.14 : 1 + (Math.random() - 0.5) * 0.03);
      // Dynamics follow the phrase: rise to the middle, fall to the cadence.
      const arch = 0.86 + 0.22 * Math.sin((Math.PI * (this.bar + 0.5)) / piece.bars.length);
      const lift = piece.liftOnRepeat && this.pass % 2 === 1 ? 12 : 0;
      const jitter = () => (Math.random() - 0.5) * 0.016;
      bar.left.forEach(([pitch, start, length], index) => {
        // Downbeats a touch stronger, so the pulse reads without accents.
        const accent = index === 0 ? 1.25 : 1;
        this.note(pitch, this.nextBarAt + start * beat + jitter(), length * beat, piece.leftVelocity * arch * accent, this.music!);
      });
      bar.right.forEach(([pitch, start, length]) => {
        const lifted = pitch + lift > 100 ? pitch : pitch + lift;
        // The melody leads the accompaniment by a hair, as pianists play it.
        this.note(lifted, this.nextBarAt + start * beat - 0.012, length * beat, piece.rightVelocity * arch, this.music!);
      });
      this.nextBarAt += piece.beats * beat;

      this.bar += 1;
      if (this.bar >= piece.bars.length) {
        this.bar = 0;
        const next = pieceForDepth(this.depth);
        if (next !== this.piece) {
          this.piece = next;
          this.pass = 0;
          // A short silence between pieces.
          this.nextBarAt += 60 / PIECES[next].tempo;
        } else {
          this.pass += 1;
        }
      }
    }
  }

  // One piano note: a handful of slightly stretched partials, each decaying at
  // its own rate, a brightness that fades after the strike, a hammer knock, and
  // a damper that closes when the key is released.
  private note(pitch: number, at: number, length: number, velocity: number, bus: GainNode) {
    const context = this.context;
    if (!context || !this.hammer) return;
    const start = Math.max(at, context.currentTime);
    const end = start + Math.max(0.08, length);
    const frequency = 440 * Math.pow(2, (pitch - 69) / 12);
    const level = Math.min(0.9, velocity);

    const voice = context.createGain();
    voice.gain.value = 1;
    const brightness = context.createBiquadFilter();
    brightness.type = "lowpass";
    brightness.Q.value = 0.3;
    brightness.frequency.setValueAtTime(Math.min(16000, frequency * (3 + level * 14)), start);
    brightness.frequency.setTargetAtTime(Math.min(9000, frequency * 2.2), start + 0.03, 0.5 + 200 / frequency);
    const panner = context.createStereoPanner?.();
    if (panner) {
      panner.pan.value = Math.max(-0.55, Math.min(0.55, (pitch - 62) / 36));
      voice.connect(brightness).connect(panner).connect(bus);
    } else {
      voice.connect(brightness).connect(bus);
    }

    // Low strings ring longer than high ones.
    const ring = Math.max(0.7, Math.min(7, 3.4 * Math.pow(261.6 / frequency, 0.55)));
    const partials = frequency > 1400 ? 3 : frequency > 700 ? 5 : 7;
    const stopAt = end + 0.9;
    for (let n = 1; n <= partials; n += 1) {
      const stretched = frequency * n * Math.sqrt(1 + 0.00035 * n * n);
      if (stretched > 15000) break;
      const amplitude = level * (n === 1 ? 0.5 : 0.36 / Math.pow(n, 1.25));
      const envelope = context.createGain();
      envelope.gain.setValueAtTime(0, start);
      envelope.gain.linearRampToValueAtTime(amplitude, start + 0.004);
      // A fast first drop and a slower tail, the two-stage decay of a real string.
      envelope.gain.setTargetAtTime(amplitude * 0.38, start + 0.004, 0.09 + 0.12 / n);
      envelope.gain.setTargetAtTime(0.00001, start + 0.25, ring / Math.pow(n, 0.7));
      // The damper.
      envelope.gain.cancelScheduledValues(end);
      envelope.gain.setTargetAtTime(0, end, 0.09 + 0.05 * (261.6 / Math.max(130, frequency)));
      envelope.connect(voice);
      const unison = n === 1 && frequency < 1200 ? [-1.1, 1.1] : [0];
      unison.forEach((cents) => {
        const osc = context.createOscillator();
        osc.type = "sine";
        osc.frequency.value = stretched;
        osc.detune.value = cents;
        const share = context.createGain();
        share.gain.value = 1 / unison.length;
        osc.connect(share).connect(envelope);
        osc.start(start);
        osc.stop(stopAt);
      });
    }

    const knock = context.createBufferSource();
    knock.buffer = this.hammer;
    const knockBand = context.createBiquadFilter();
    knockBand.type = "bandpass";
    knockBand.frequency.value = Math.min(6000, frequency * 4);
    knockBand.Q.value = 0.9;
    const knockGain = context.createGain();
    knockGain.gain.value = level * 0.12;
    knock.connect(knockBand).connect(knockGain).connect(voice);
    knock.start(start);
  }
}

// One score per page: the header toggle, the AITI test and the route view all
// drive the same instrument.
let shared: CosmicScore | null = null;
export function sharedScore() {
  shared ??= new CosmicScore();
  return shared;
}
