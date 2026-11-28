// A generative score synthesised live with Web Audio. No audio files ship with
// the work, so the offline edition stays small and there is nothing to license.
//
// The music follows the sphere's metaphor. At the surface it is open and bright:
// a wide chord with high, scattered bell tones. Moving inward, the filter closes,
// the upper voices thin out and a sub-bass rises, until near the unknown core
// almost only low frequencies and silence remain.

import {
  ENTRANCE_IGNITION_SECONDS,
  ENTRANCE_SECONDS,
  layerIgnitionAt,
} from "./sphere-visuals";

type Voice = { osc: OscillatorNode; gain: GainNode; ratio: number; upper: boolean };

const ROOT_HZ = 110; // A2
// Root, fifth, octave, octave + fifth, two octaves + major second.
const VOICE_RATIOS: Array<[ratio: number, upper: boolean]> = [
  [1, false],
  [1.5, false],
  [2, false],
  [3, true],
  [4.5, true],
];
// A minor pentatonic across two high octaves, for the bell tones.
const BELL_SEMITONES = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22];

function makeImpulse(context: AudioContext, seconds: number) {
  const length = Math.floor(context.sampleRate * seconds);
  const impulse = context.createBuffer(2, length, context.sampleRate);
  for (let channel = 0; channel < 2; channel += 1) {
    const data = impulse.getChannelData(channel);
    for (let i = 0; i < length; i += 1) {
      // Exponentially decaying noise reads as a large, dark hall.
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 3.2);
    }
  }
  return impulse;
}

export class CosmicScore {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private reverbSend: GainNode | null = null;
  private sub: { osc: OscillatorNode; gain: GainNode } | null = null;
  private voices: Voice[] = [];
  private bellTimer: number | null = null;
  private depth = 0;
  private running = false;

  get isRunning() {
    return this.running;
  }

  // Must be called from a user gesture: browsers block audio that starts on its own.
  // `withEntrance` plays the opening build-up in step with the sphere lighting up.
  async start(withEntrance = false) {
    if (this.running) return;
    const AudioContextClass = window.AudioContext
      ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;

    if (!this.context) this.build(new AudioContextClass());
    const context = this.context!;
    await context.resume();
    this.running = true;

    const now = context.currentTime;
    this.master!.gain.cancelScheduledValues(now);
    this.master!.gain.setValueAtTime(this.master!.gain.value, now);
    if (withEntrance) {
      this.playEntrance(now);
    } else {
      this.master!.gain.linearRampToValueAtTime(0.2, now + 3.5);
      this.applyDepth(0.1);
      this.scheduleBell();
    }
  }

  stop() {
    if (!this.running || !this.context || !this.master) return;
    this.running = false;
    if (this.bellTimer !== null) window.clearTimeout(this.bellTimer);
    this.bellTimer = null;
    const context = this.context;
    const now = context.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(this.master.gain.value, now);
    this.master.gain.linearRampToValueAtTime(0, now + 1.2);
    window.setTimeout(() => {
      if (!this.running) void context.suspend();
    }, 1400);
  }

  // depth runs from 0 (outside the sphere) to 8 (the unknown core).
  setDepth(depth: number) {
    const clamped = Math.min(8, Math.max(0, depth));
    if (Math.abs(clamped - this.depth) < 0.01) return;
    this.depth = clamped;
    if (this.running) this.applyDepth(1.4);
  }

  // A soft, single tone when the reader selects a concept.
  chime() {
    if (!this.running || !this.context) return;
    const inward = this.depth / 8;
    const semitone = BELL_SEMITONES[Math.floor(Math.random() * 5)];
    this.bell(ROOT_HZ * 4 * Math.pow(2, semitone / 12) * (1 - inward * 0.5), 0.07, 3.2);
  }

  dispose() {
    this.stop();
    void this.context?.close();
    this.context = null;
  }

  private build(context: AudioContext) {
    this.context = context;

    const compressor = context.createDynamicsCompressor();
    compressor.threshold.value = -18;
    compressor.ratio.value = 3;
    compressor.connect(context.destination);

    const master = context.createGain();
    master.gain.value = 0;
    master.connect(compressor);
    this.master = master;

    const reverb = context.createConvolver();
    reverb.buffer = makeImpulse(context, 6.5);
    const reverbReturn = context.createGain();
    reverbReturn.gain.value = 0.85;
    reverb.connect(reverbReturn).connect(master);
    const reverbSend = context.createGain();
    reverbSend.gain.value = 1;
    reverbSend.connect(reverb);
    this.reverbSend = reverbSend;

    const filter = context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 1600;
    filter.Q.value = 0.6;
    const dry = context.createGain();
    dry.gain.value = 0.55;
    filter.connect(dry).connect(master);
    filter.connect(reverbSend);
    this.filter = filter;

    // A slow sweep on the cutoff keeps the pad breathing instead of sitting still.
    const breath = context.createOscillator();
    breath.frequency.value = 0.045;
    const breathDepth = context.createGain();
    breathDepth.gain.value = 260;
    breath.connect(breathDepth).connect(filter.frequency);
    breath.start();

    VOICE_RATIOS.forEach(([ratio, upper], index) => {
      // Two slightly detuned oscillators per voice give the chord its shimmer.
      [-1, 1].forEach((side) => {
        const osc = context.createOscillator();
        osc.type = index === 0 ? "triangle" : "sawtooth";
        osc.frequency.value = ROOT_HZ * ratio;
        osc.detune.value = side * (4 + index * 1.5);
        const gain = context.createGain();
        gain.gain.value = 0;
        osc.connect(gain).connect(filter);
        osc.start();
        this.voices.push({ osc, gain, ratio, upper });
      });
    });

    const subOsc = context.createOscillator();
    subOsc.type = "sine";
    subOsc.frequency.value = ROOT_HZ / 2;
    const subGain = context.createGain();
    subGain.gain.value = 0;
    subOsc.connect(subGain).connect(master);
    subOsc.start();
    this.sub = { osc: subOsc, gain: subGain };
  }

  // The opening: a low drone alone, then one tone per layer as it ignites, from
  // the core outward, resolving into the full chord as the title appears.
  private playEntrance(now: number) {
    const context = this.context;
    if (!context || !this.filter || !this.sub) return;
    const settle = now + ENTRANCE_SECONDS;

    // Start from near-silence and swell across the whole sequence.
    this.master!.gain.setValueAtTime(0.0001, now);
    this.master!.gain.exponentialRampToValueAtTime(0.14, now + 1.4);
    this.master!.gain.linearRampToValueAtTime(0.2, settle + 0.6);

    // The sub-bass carries the first two seconds on its own.
    this.sub.osc.frequency.setValueAtTime(ROOT_HZ / 2, now);
    this.sub.gain.gain.setValueAtTime(0, now);
    this.sub.gain.gain.linearRampToValueAtTime(0.2, now + 1.8);
    this.sub.gain.gain.linearRampToValueAtTime(0.04, settle + 1.2);

    // The filter opens as the outer layers arrive, so the music widens with the view.
    this.filter.frequency.setValueAtTime(220, now);
    this.filter.frequency.linearRampToValueAtTime(1800, settle);

    // Chord voices enter in the order the layers light up.
    this.voices.forEach((voice) => {
      voice.osc.frequency.setValueAtTime(ROOT_HZ * voice.ratio, now);
      voice.gain.gain.setValueAtTime(0, now);
    });
    const voicesByEntry = [...this.voices].sort((a, b) => a.ratio - b.ratio);
    voicesByEntry.forEach((voice, index) => {
      const level = voice.upper ? 0.05 : 0.07;
      // Voices span layers 8 down to 4; the top ones arrive with the outer shells.
      const at = now + layerIgnitionAt(8 - index) + ENTRANCE_IGNITION_SECONDS * 0.5;
      voice.gain.gain.setValueAtTime(0, at);
      voice.gain.gain.linearRampToValueAtTime(level, at + 1.1);
    });

    // One bell per layer, tuned up the pentatonic as the sphere grows outward.
    for (let layer = 8; layer >= 1; layer -= 1) {
      const at = layerIgnitionAt(layer);
      const semitone = BELL_SEMITONES[8 - layer];
      window.setTimeout(() => {
        if (!this.running) return;
        this.bell(ROOT_HZ * 2 * Math.pow(2, semitone / 12), 0.055, 4.5);
      }, at * 1000);
    }

    // Hand over to the ambient behaviour once the opening resolves.
    window.setTimeout(() => {
      if (!this.running) return;
      this.applyDepth(2);
      this.scheduleBell();
    }, (ENTRANCE_SECONDS + 1.2) * 1000);
  }

  private applyDepth(glideSeconds: number) {
    const context = this.context;
    if (!context || !this.filter || !this.sub) return;
    const now = context.currentTime;
    const inward = this.depth / 8;
    const glide = (param: AudioParam, value: number) => {
      param.cancelScheduledValues(now);
      param.setValueAtTime(param.value, now);
      param.linearRampToValueAtTime(value, now + glideSeconds);
    };

    // The whole chord sinks five semitones on the way to the core.
    const root = ROOT_HZ * Math.pow(2, (-5 * inward) / 12);
    // The filter closes from an open 1.8 kHz to a muffled 240 Hz.
    glide(this.filter.frequency, 1800 * Math.pow(240 / 1800, inward));

    this.voices.forEach((voice) => {
      glide(voice.osc.frequency, root * voice.ratio);
      const level = voice.upper ? 0.05 * Math.pow(1 - inward, 1.6) : 0.07 * (1 - inward * 0.45);
      glide(voice.gain.gain, level);
    });

    glide(this.sub.osc.frequency, root / 2);
    glide(this.sub.gain.gain, 0.04 + 0.2 * Math.pow(inward, 1.4));
  }

  private scheduleBell() {
    if (!this.running) return;
    const inward = this.depth / 8;
    // Bells grow sparse with depth and stop entirely at the core.
    if (inward < 0.92 && Math.random() < 1 - inward) {
      const semitone = BELL_SEMITONES[Math.floor(Math.random() * BELL_SEMITONES.length)];
      const octaveDrop = inward > 0.5 ? 0.5 : 1;
      this.bell(ROOT_HZ * 4 * Math.pow(2, semitone / 12) * octaveDrop, 0.05 * (1 - inward), 5.5);
    }
    const wait = 2600 + Math.random() * 4200 + inward * 4000;
    this.bellTimer = window.setTimeout(() => this.scheduleBell(), wait);
  }

  private bell(frequency: number, peak: number, decaySeconds: number) {
    const context = this.context;
    if (!context || !this.reverbSend || !this.master) return;
    const now = context.currentTime;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + decaySeconds);
    // Bells sit mostly in the reverb so they read as distant points of light.
    const dry = context.createGain();
    dry.gain.value = 0.25;
    gain.connect(this.reverbSend);
    gain.connect(dry).connect(this.master);

    // A sine fundamental plus an inharmonic partial makes the tone bell-like.
    [1, 2.76].forEach((partial, index) => {
      const osc = context.createOscillator();
      osc.type = "sine";
      osc.frequency.value = frequency * partial;
      const partialGain = context.createGain();
      partialGain.gain.value = index === 0 ? 1 : 0.22;
      osc.connect(partialGain).connect(gain);
      osc.start(now);
      osc.stop(now + decaySeconds + 0.1);
    });
  }
}
