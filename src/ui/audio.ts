// Music and sound effects, all synthesised with the Web Audio API (no audio files).
// Menus play "Latent Space", a 90-second loop. In a game each era has its own looping theme (setMusic), crossfaded
// when the era changes, with a stress layer on top (ticking, a heartbeat, a high drone) that grows when you're in
// trouble (setMusicStress). Cutscenes can take the music over for a while (musicOverride) and open with a stinger.
// Audio starts on the first click or key press, because browsers block sound until then. Volumes come from Settings → Audio.
import { getSettings, onSettingsChange } from "./settings";

export type Sfx =
  | "click"
  | "purchase"
  | "objective"
  | "discovery"
  | "discovery-rare"
  | "discovery-legendary"
  | "incident"
  | "training"
  | "levelup"
  | "release"
  | "funding"
  | "achieve-good"
  | "achieve-bad"
  | "achieve-sly"
  | "vision"
  | "sting-good"
  | "sting-bad"
  | "sting-eerie"
  | "sting-epic";

let ctx: AudioContext | null = null;
let master: GainNode;
let musicBus: GainNode;
let sfxBus: GainNode;
let musicVerb: ConvolverNode;
let sfxVerb: ConvolverNode;
let echo: DelayNode;
let noiseBuf: AudioBuffer;
let trackOut: GainNode | null = null; // the playing track's own gain, so tracks can crossfade

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

// ---------- Setup ----------

/** Call once at startup. Audio begins on the first user gesture. */
export function initAudio() {
  const unlock = () => {
    start();
    if (ctx?.state === "suspended") void ctx.resume();
  };
  window.addEventListener("pointerdown", unlock, true);
  window.addEventListener("keydown", unlock, true);
  // Every button, tab and clickable thing gets a soft click.
  window.addEventListener(
    "click",
    (e) => {
      const el = (e.target as Element | null)?.closest?.("button:not(:disabled), select, .is-clickable, [role=button]");
      if (el && !el.closest("[data-silent]")) playSfx("click");
    },
    true,
  );
  document.addEventListener("visibilitychange", applyVolumes);
  onSettingsChange(applyVolumes);
}

function start() {
  if (ctx) return;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.connect(ctx.destination);
  musicBus = ctx.createGain();
  sfxBus = ctx.createGain();
  musicBus.connect(master);
  sfxBus.connect(master);
  musicVerb = ctx.createConvolver();
  musicVerb.buffer = impulse(5, 2.6);
  musicVerb.connect(musicBus);
  sfxVerb = ctx.createConvolver();
  sfxVerb.buffer = impulse(2.2, 3);
  sfxVerb.connect(sfxBus);
  // A dark, dotted-eighth echo for the music's plucks.
  echo = ctx.createDelay(2);
  echo.delayTime.value = (3 / 4) * BEAT;
  const fb = ctx.createGain();
  fb.gain.value = 0.38;
  const tone = ctx.createBiquadFilter();
  tone.type = "lowpass";
  tone.frequency.value = 1800;
  echo.connect(tone).connect(fb).connect(echo);
  tone.connect(musicBus);
  tone.connect(musicVerb);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  applyVolumes();
  startMusic();
}

function applyVolumes() {
  if (!ctx) return;
  const a = getSettings().audio;
  const t = ctx.currentTime;
  const muted = a.muteInBackground && document.hidden;
  master.gain.setTargetAtTime(muted ? 0 : (a.master / 100) ** 2, t, 0.08);
  musicBus.gain.setTargetAtTime((a.music / 100) ** 2 * 1.3, t, 0.08);
  sfxBus.gain.setTargetAtTime((a.effects / 100) ** 2 * 0.8, t, 0.05);
}

function impulse(seconds: number, decay: number): AudioBuffer {
  const c = ctx!;
  const len = Math.floor(c.sampleRate * seconds);
  const buf = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len) ** decay;
  }
  return buf;
}

// ---------- Instruments ----------

type Bus = "music" | "sfx";

/** An output gain feeding a bus, plus a reverb send. Disconnects itself when `until` passes. */
function out(bus: Bus, wet: number, until: number): GainNode {
  const c = ctx!;
  const g = c.createGain();
  g.connect(bus === "music" ? (trackOut ?? musicBus) : sfxBus);
  const send = c.createGain();
  send.gain.value = wet;
  g.connect(send).connect(bus === "music" ? musicVerb : sfxVerb);
  window.setTimeout(() => g.disconnect(), (until - c.currentTime + 1) * 1000);
  return g;
}

function osc(type: OscillatorType, freq: number, t: number, end: number, dest: AudioNode, detune = 0): OscillatorNode {
  const o = ctx!.createOscillator();
  o.type = type;
  o.frequency.value = freq;
  o.detune.value = detune;
  o.connect(dest);
  o.start(t);
  o.stop(end);
  return o;
}

/** Slow, warm chord: detuned saws through a breathing low-pass filter. */
function pad(t: number, notes: number[], dur: number, level = 0.045) {
  const c = ctx!;
  const end = t + dur + 3;
  const g = out("music", 0.7, end);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(level, t + 2.5);
  g.gain.setValueAtTime(level, t + dur);
  g.gain.linearRampToValueAtTime(0, end);
  const f = c.createBiquadFilter();
  f.type = "lowpass";
  f.Q.value = 0.8;
  f.frequency.setValueAtTime(350, t);
  f.frequency.linearRampToValueAtTime(1100, t + dur * 0.55);
  f.frequency.linearRampToValueAtTime(450, end);
  f.connect(g);
  for (const n of notes) {
    osc("sawtooth", hz(n), t, end, f, -7);
    osc("sawtooth", hz(n), t, end, f, 7);
  }
}

/** Deep sustained bass note. */
function drone(t: number, note: number, dur: number) {
  const end = t + dur + 2;
  const g = out("music", 0.3, end);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.16, t + 2);
  g.gain.setValueAtTime(0.16, t + dur);
  g.gain.linearRampToValueAtTime(0, end);
  osc("sine", hz(note), t, end, g);
  const g2 = ctx!.createGain();
  g2.gain.value = 0.25;
  g2.connect(g);
  osc("triangle", hz(note + 12), t, end, g2);
}

/** Short plucked note with echo. */
function pluck(t: number, note: number, vel: number, bus: Bus = "music") {
  const c = ctx!;
  const end = t + 1.8;
  const g = out(bus, 0.35, end);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.09 * vel, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, end);
  if (bus === "music") {
    const s = c.createGain();
    s.gain.value = 0.5;
    g.connect(s).connect(echo);
  }
  const f = c.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.setValueAtTime(3200, t);
  f.frequency.exponentialRampToValueAtTime(600, end);
  f.connect(g);
  osc("triangle", hz(note), t, end, f);
  osc("sine", hz(note + 12), t, end, f);
}

/** Glassy FM bell. */
function bell(t: number, note: number, vel: number, len = 5, bus: Bus = "music") {
  const c = ctx!;
  const end = t + len;
  const g = out(bus, bus === "music" ? 0.8 : 0.5, end);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.08 * vel, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, end);
  const f = hz(note);
  const carrier = osc("sine", f, t, end, g);
  const modGain = c.createGain();
  modGain.gain.setValueAtTime(f * 1.4, t);
  modGain.gain.exponentialRampToValueAtTime(f * 0.05, t + Math.min(1.8, len));
  modGain.connect(carrier.frequency);
  osc("sine", f * 3.5, t, end, modGain);
}

/** Filtered noise that rises and falls like wind. */
function wind(t: number, dur: number, level = 0.035, bus: Bus = "music", from = 250, peak = 900) {
  const c = ctx!;
  const end = t + dur;
  const g = out(bus, 0.6, end);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(level, t + dur * 0.5);
  g.gain.linearRampToValueAtTime(0, end);
  const f = c.createBiquadFilter();
  f.type = "bandpass";
  f.Q.value = 5;
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(peak, t + dur * 0.5);
  f.frequency.exponentialRampToValueAtTime(from, end);
  f.connect(g);
  const n = c.createBufferSource();
  n.buffer = noiseBuf;
  n.loop = true;
  n.connect(f);
  n.start(t);
  n.stop(end);
}

// ---------- The music: "Latent Space" (90 seconds, loops) ----------

const BEAT = 60 / 64; // 64 BPM
const BAR = 4 * BEAT; // 3.75 s

// Twelve chords, two bars each. [bass, pad voicing] in MIDI notes. D minor with lydian and flat-nine shadows.
const CHORDS: [number, number[]][] = [
  [38, [53, 57, 60, 64]], // Dm9
  [34, [53, 57, 62, 64]], // Bbmaj7#11
  [43, [53, 57, 58, 62]], // Gm9
  [45, [55, 58, 62, 64]], // A7sus b9
  [38, [53, 57, 62, 64]], // Dm add9
  [39, [55, 58, 62, 69]], // Ebmaj7#11
  [34, [53, 57, 62, 65]], // Bbmaj7
  [45, [55, 58, 62, 64]], // A7sus b9
  [38, [53, 57, 60, 64]], // Dm9
  [34, [53, 57, 58, 62]], // Gm9 over Bb
  [39, [55, 58, 62, 69]], // Ebmaj7#11
  [45, [55, 58, 61, 64]], // A7 b9, leads back to Dm
];

// Bell melody for chords 7 to 10 (beats from 45 s), then a sparse coda.
const MELODY: [number, number][] = [
  [0, 81], [3, 77], [4, 76], [6, 74],
  [8, 79], [11, 76], [12, 74], [14, 70],
  [16, 76], [18, 77], [19, 81], [22, 84],
  [24, 82], [27, 81], [28, 77], [30, 74],
];
const CODA: [number, number][] = [[0, 86], [4, 81], [9, 73], [12, 82]];

interface Ev {
  t: number;
  play: (at: number) => void;
}

function buildScore(): Ev[] {
  const ev: Ev[] = [];
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  CHORDS.forEach(([bass, notes], i) => {
    const t = i * 2 * BAR;
    ev.push({ t, play: (at) => pad(at, notes, 2 * BAR, i < 2 || i >= 10 ? 0.04 : 0.048) });
    ev.push({ t, play: (at) => drone(at, bass - 12, 2 * BAR) });
    // Arpeggio: full in chords 3–6, thinner under the melody in 7–10.
    if (i >= 2 && i < 10) {
      const up = [...notes.map((n) => n + 12), notes[0] + 24];
      const order = [0, 2, 1, 3, 2, 4, 3, 1];
      for (let k = 0; k < 16; k++) {
        const thin = i >= 6;
        if (thin && k % 2 === 1) continue;
        if (rnd() < (thin ? 0.35 : 0.15)) continue;
        const note = up[order[k % 8]];
        const vel = (thin ? 0.35 : 0.6) + rnd() * 0.3;
        ev.push({ t: t + k * (BEAT / 2), play: (at) => pluck(at, note, vel) });
      }
    }
  });
  // Distant bells in the intro.
  ev.push({ t: 4, play: (at) => bell(at, 86, 0.35, 7) });
  ev.push({ t: 11.5, play: (at) => bell(at, 81, 0.3, 7) });
  // Melody.
  for (const [beat, note] of MELODY) ev.push({ t: 45 + beat * BEAT, play: (at) => bell(at, note, 0.7, 5) });
  for (const [beat, note] of CODA) ev.push({ t: 75 + beat * BEAT, play: (at) => bell(at, note, 0.45, 7) });
  // Wind swells.
  for (const t of [0, 28, 58, 80]) ev.push({ t, play: (at) => wind(at, 10) });
  return ev.sort((a, b) => a.t - b.t);
}

// ---------- More instruments, for the era themes ----------

/** A chiptune voice: square or saw through a soft low-pass. */
function chip(t: number, note: number, dur: number, vel: number, type: OscillatorType = "square", cutoff = 2600) {
  const c = ctx!;
  const end = t + dur + 0.15;
  const g = out("music", 0.25, end);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.03 * vel, t + 0.01);
  g.gain.setValueAtTime(0.026 * vel, t + dur * 0.7);
  g.gain.linearRampToValueAtTime(0, end);
  const f = c.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.value = cutoff;
  f.connect(g);
  const s = c.createGain();
  s.gain.value = 0.35;
  g.connect(s).connect(echo);
  osc(type, hz(note), t, end, f);
  // a little vibrato on long notes
  if (dur > 0.4) {
    const o = osc(type, hz(note), t, end, f, 6);
    o.detune.setValueAtTime(6, t);
  }
}

/** Bass: a saw or triangle through a closing filter. */
function bassNote(t: number, note: number, dur: number, vel: number, type: OscillatorType = "sawtooth", cutoff = 520) {
  const c = ctx!;
  const end = t + dur + 0.05;
  const g = out("music", 0.05, end);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.085 * vel, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.02 * vel + 0.0001, t + dur);
  g.gain.linearRampToValueAtTime(0, end);
  const f = c.createBiquadFilter();
  f.type = "lowpass";
  f.Q.value = 4;
  f.frequency.setValueAtTime(cutoff * 2.4, t);
  f.frequency.exponentialRampToValueAtTime(cutoff, t + Math.min(dur, 0.25));
  f.connect(g);
  osc(type, hz(note), t, end, f);
}

function kick(t: number, vel = 1, bus: Bus = "music") {
  const end = t + 0.45;
  const g = out(bus, 0.04, end);
  g.gain.setValueAtTime(0.32 * vel, t);
  g.gain.exponentialRampToValueAtTime(0.0001, end);
  const o = osc("sine", 140, t, end, g);
  o.frequency.setValueAtTime(140, t);
  o.frequency.exponentialRampToValueAtTime(42, t + 0.16);
}

function noiseHit(t: number, dur: number, vel: number, type: BiquadFilterType, freq: number, q = 1, bus: Bus = "music", wet = 0.15) {
  const c = ctx!;
  const end = t + dur;
  const g = out(bus, wet, end);
  g.gain.setValueAtTime(vel, t);
  g.gain.exponentialRampToValueAtTime(0.0001, end);
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  f.connect(g);
  const n = c.createBufferSource();
  n.buffer = noiseBuf;
  n.connect(f);
  n.start(t, Math.random() * 1.5);
  n.stop(end);
}

const snare = (t: number, vel = 1) => {
  noiseHit(t, 0.18, 0.09 * vel, "bandpass", 1800, 0.8);
  const end = t + 0.12;
  const g = out("music", 0.1, end);
  g.gain.setValueAtTime(0.06 * vel, t);
  g.gain.exponentialRampToValueAtTime(0.0001, end);
  osc("triangle", 190, t, end, g);
};
const hat = (t: number, vel = 1, open = false) => noiseHit(t, open ? 0.22 : 0.045, 0.035 * vel, "highpass", 7500, 0.7);
const tick = (t: number, vel = 1) => noiseHit(t, 0.03, 0.05 * vel, "bandpass", 3400, 6, "music", 0.05);

/** Two low thumps: a heartbeat. */
function heartbeat(t: number, vel = 1, beat = 0.25) {
  kick(t, 0.55 * vel);
  kick(t + beat, 0.4 * vel);
}

/** A deep impact: falling sub and a burst of filtered noise. */
function boom(t: number, vel = 1, bus: Bus = "music") {
  const end = t + 2.6;
  const g = out(bus, 0.6, end);
  g.gain.setValueAtTime(0.38 * vel, t);
  g.gain.exponentialRampToValueAtTime(0.0001, end);
  const o = osc("sine", 90, t, end, g);
  o.frequency.exponentialRampToValueAtTime(28, t + 1.4);
  noiseHit(t, 1.2, 0.16 * vel, "lowpass", 380, 0.7, bus, 0.7);
}

/** A cold, inharmonic metal strike. */
function metal(t: number, note: number, vel: number, bus: Bus = "music") {
  bell(t, note, vel * 0.7, 3.5, bus);
  bell(t, note + 6, vel * 0.4, 2.5, bus);
  bell(t + 0.003, note + 13, vel * 0.25, 1.5, bus);
}

/** A siren-like swell. */
function siren(t: number, dur: number, level = 0.03) {
  const end = t + dur;
  const g = out("music", 0.5, end);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(level, t + dur * 0.5);
  g.gain.linearRampToValueAtTime(0, end);
  const o = osc("sawtooth", hz(62), t, end, g);
  o.frequency.setValueAtTime(hz(62), t);
  o.frequency.linearRampToValueAtTime(hz(69), t + dur * 0.5);
  o.frequency.linearRampToValueAtTime(hz(62), end);
}

/** Noise rising into the next bar. */
const riser = (t: number, dur: number, level = 0.05) => wind(t, dur, level, "music", 300, 6000);

// ---------- Tracks ----------

export type TrackId = "menu" | "garage" | "venture" | "scaling" | "parity" | "singularity" | "collapse" | "ascension" | "dread";

interface Track {
  gain?: number; // level against the others (the menu theme is 1)
  bpm: number;
  bars: number; // the loop's length
  stress: boolean; // the stress layer may play over it
  /** Schedule one bar starting at t. beat is seconds per beat. */
  bar: (bar: number, t: number, beat: number) => void;
}

type Chord = [number, number[]]; // [bass note, voicing], MIDI

/** A deterministic "random" number per bar and step, so loops repeat exactly. */
const det = (a: number, b: number) => {
  const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

function arp(t: number, beat: number, notes: number[], perBeat: number, beats: number, vel: number, skip: number, seed: number, order = [0, 1, 2, 3, 2, 1, 3, 1]) {
  const up = [...notes.map((n) => n + 12), notes[0] + 24];
  const steps = perBeat * beats;
  for (let k = 0; k < steps; k++) {
    if (det(seed, k) < skip) continue;
    pluck(t + (k * beat) / perBeat, up[order[k % order.length]], vel * (0.75 + det(seed + 7, k) * 0.4));
  }
}

function melody(t: number, beat: number, line: [number, number, number][], voice: (at: number, note: number, dur: number) => void) {
  for (const [b, note, len] of line) voice(t + b * beat, note, len * beat);
}

// Era I, the garage: warm lo-fi in C, plucks with echo, soft drums.
const GARAGE_CHORDS: Chord[] = [
  [36, [60, 64, 67, 71]],
  [33, [60, 64, 67, 69]],
  [29, [60, 65, 69, 72]],
  [31, [59, 62, 67, 71]],
];
const GARAGE_TUNE: [number, number, number][][] = [
  [[0, 76, 1.5], [2, 79, 1], [3, 76, 1]],
  [[0, 72, 2], [2.5, 74, 1.5]],
  [[0, 77, 1.5], [2, 76, 1], [3, 72, 1]],
  [[0, 74, 3]],
];
const garage: Track = {
  gain: 1.7,
  bpm: 86,
  bars: 16,
  stress: true,
  bar(bar, t, beat) {
    const [bass, notes] = GARAGE_CHORDS[Math.floor(bar / 2) % 4];
    if (bar % 2 === 0) pad(t, notes, 8 * beat, 0.03);
    bassNote(t, bass, 1.6 * beat, 0.7, "triangle", 400);
    bassNote(t + 2.5 * beat, bass + 7, 1.2 * beat, 0.5, "triangle", 400);
    arp(t, beat, notes, 2, 4, 0.5, 0.2, bar);
    kick(t, 0.55);
    kick(t + 2.5 * beat, 0.4);
    snare(t + 2 * beat, 0.35);
    for (let k = 0; k < 4; k++) hat(t + (k + 0.5) * beat, 0.45);
    if (bar >= 8 && bar % 2 === 0) melody(t, beat, GARAGE_TUNE[(bar / 2) % 4], (at, n, d) => bell(at, n, 0.5, Math.max(2, d * 1.5)));
  },
};

// Era II, venture: bright and bouncy in D, a square-wave lead.
const VENTURE_CHORDS: Chord[] = [
  [38, [62, 66, 69, 74]],
  [33, [61, 64, 69, 73]],
  [35, [62, 66, 69, 71]],
  [31, [62, 67, 71, 74]],
];
const VENTURE_A: [number, number, number][] = [[0, 78, 0.5], [0.5, 81, 0.5], [1, 83, 1], [2, 81, 0.5], [2.5, 78, 0.5], [3, 76, 1]];
const VENTURE_B: [number, number, number][] = [[0, 74, 1], [1, 76, 0.5], [1.5, 78, 0.5], [2, 81, 1.5], [3.5, 78, 0.5]];
const VENTURE_C: [number, number, number][] = [[0, 86, 1], [1, 85, 0.5], [1.5, 83, 0.5], [2, 81, 1], [3, 78, 1]];
const venture: Track = {
  gain: 1.6,
  bpm: 112,
  bars: 16,
  stress: true,
  bar(bar, t, beat) {
    const [bass, notes] = VENTURE_CHORDS[bar % 4];
    pad(t, notes, 4 * beat, 0.022);
    for (let k = 0; k < 8; k++) bassNote(t + (k * beat) / 2, bass + (k % 4 === 3 ? 12 : 0), beat * 0.45, k % 2 ? 0.55 : 0.8, "square", 700);
    kick(t, 0.8);
    kick(t + 2 * beat, 0.7);
    if (bar >= 2) {
      snare(t + beat, 0.7);
      snare(t + 3 * beat, 0.7);
    }
    for (let k = 0; k < 8; k++) hat(t + (k * beat) / 2, k % 2 ? 0.7 : 0.4);
    if (bar < 4) arp(t, beat, notes, 2, 4, 0.45, 0.1, bar);
    else melody(t, beat, bar % 4 === 3 ? VENTURE_C : bar % 2 ? VENTURE_B : VENTURE_A, (at, n, d) => chip(at, n, d * 0.9, 1, "square", 3200));
    if (bar % 8 === 7) for (let k = 0; k < 4; k++) snare(t + (3 + k / 4) * beat, 0.4 + k * 0.1);
  },
};

// Era III, the scaling race: driving A minor, sixteenth arpeggios and a saw lead.
const SCALING_CHORDS: Chord[] = [
  [33, [57, 60, 64, 69]],
  [29, [57, 60, 65, 69]],
  [36, [60, 64, 67, 72]],
  [31, [59, 62, 67, 71]],
];
const SCALING_LEAD: [number, number, number][][] = [
  [[0, 81, 0.75], [0.75, 79, 0.75], [1.5, 76, 0.5], [2, 81, 1], [3, 84, 1]],
  [[0, 84, 0.75], [0.75, 81, 0.75], [1.5, 77, 1.5], [3, 76, 1]],
  [[0, 79, 0.75], [0.75, 76, 0.75], [1.5, 72, 0.5], [2, 76, 1], [3, 79, 1]],
  [[0, 83, 1.5], [1.5, 81, 0.5], [2, 79, 2]],
];
const scaling: Track = {
  gain: 1.6,
  bpm: 126,
  bars: 16,
  stress: true,
  bar(bar, t, beat) {
    const [bass, notes] = SCALING_CHORDS[bar % 4];
    pad(t, notes, 4 * beat, 0.02);
    const pattern = [1, 0, 1, 1, 0, 1, 1, 0];
    pattern.forEach((on, k) => on && bassNote(t + (k * beat) / 2, bass + (k === 6 ? 12 : 0), beat * 0.4, 0.85, "sawtooth", 600));
    for (let k = 0; k < 4; k++) kick(t + k * beat, 0.75);
    if (bar >= 4) {
      snare(t + beat, 0.8);
      snare(t + 3 * beat, 0.8);
    }
    for (let k = 0; k < 16; k++) hat(t + (k * beat) / 4, k % 4 === 2 ? 0.8 : 0.35);
    arp(t, beat, notes, 4, 4, 0.42, 0.08, bar, [0, 2, 1, 3, 0, 2, 4, 2]);
    if (bar >= 8) melody(t, beat, SCALING_LEAD[bar % 4], (at, n, d) => chip(at, n, d * 0.95, 0.9, "sawtooth", 2200));
    if (bar === 15) riser(t, 4 * beat, 0.05);
  },
};

// Era IV, human parity: E phrygian, a clock ticking, a pulsing bass, cold bells that don't quite agree.
const PARITY_CHORDS: Chord[] = [
  [28, [52, 55, 59, 64]],
  [29, [53, 57, 60, 64]],
  [28, [52, 55, 59, 62]],
  [26, [50, 53, 57, 62]],
];
const parity: Track = {
  gain: 1.15,
  bpm: 92,
  bars: 16,
  stress: true,
  bar(bar, t, beat) {
    const [bass, notes] = PARITY_CHORDS[Math.floor(bar / 2) % 4];
    if (bar % 2 === 0) pad(t, notes, 8 * beat, 0.034);
    if (bar % 2 === 0) drone(t, bass - 12 + 12, 8 * beat);
    for (let k = 0; k < 8; k++) bassNote(t + (k * beat) / 2, bass + 12, beat * 0.3, k % 2 ? 0.35 : 0.7, "sawtooth", 300);
    for (let k = 0; k < 8; k++) tick(t + (k * beat) / 2, k % 2 ? 0.5 : 0.9);
    kick(t, 0.7);
    if (bar >= 8) kick(t + 0.25 * beat, 0.45);
    if (bar % 4 === 0) {
      bell(t, 76, 0.45, 6);
      bell(t + 0.02, 77, 0.3, 6);
    }
    if (bar % 4 === 2) bell(t + beat * 1.5, 71, 0.4, 5);
    if (bar >= 8 && bar % 2 === 1) arp(t, beat, notes, 2, 4, 0.3, 0.45, bar, [3, 2, 1, 0, 1, 2, 3, 2]);
    if (bar === 15) riser(t, 4 * beat, 0.04);
  },
};

// Era V, the singularity: F lydian, vast pads, shimmering high bells, a timpani on each chord. Awe, and dread under it.
const SING_CHORDS: Chord[] = [
  [29, [64, 69, 71, 76]],
  [29, [62, 67, 71, 76]],
  [33, [64, 67, 71, 72]],
  [28, [62, 67, 71, 74]],
];
const singularity: Track = {
  bpm: 64,
  bars: 12,
  stress: true,
  bar(bar, t, beat) {
    const ci = Math.floor(bar / 3) % 4;
    const [bass, notes] = SING_CHORDS[ci];
    if (bar % 3 === 0) {
      pad(t, notes, 12 * beat, 0.05);
      pad(t, notes.map((n) => n - 12), 12 * beat, 0.03);
      drone(t, bass - 12, 12 * beat);
      boom(t, 0.5);
      wind(t, 10, 0.03);
    }
    for (let k = 0; k < 8; k++) if (det(bar, k) > 0.45) bell(t + (k * beat) / 2, notes[k % 4] + 24, 0.18 + det(k, bar) * 0.15, 3);
    if (bar % 3 === 1) bell(t + beat, notes[3] + 12, 0.45, 7);
  },
};

// Era VI, collapse: C# minor against D, a heartbeat, metal in the dark, a siren far away.
const collapse: Track = {
  bpm: 72,
  bars: 8,
  stress: false,
  bar(bar, t, beat) {
    if (bar % 4 === 0) {
      pad(t, [49, 50, 56, 61], 16 * beat, 0.04);
      drone(t, 25, 16 * beat);
      drone(t, 26, 16 * beat);
    }
    heartbeat(t, 1, beat * 0.3);
    heartbeat(t + 2 * beat, 0.8, beat * 0.3);
    const ost = [37, 37, 38, 37, 36, 37, 38, 39];
    for (let k = 0; k < 4; k++) bassNote(t + k * beat, ost[(bar * 4 + k) % ost.length] - 12 + 12, beat * 0.8, 0.8, "sawtooth", 360);
    for (let k = 0; k < 16; k++) if (det(bar + 3, k) > 0.86) metal(t + (k * beat) / 4, 73 + Math.floor(det(k, bar) * 8), 0.35);
    if (bar % 4 === 2) siren(t, 8 * beat, 0.025);
    if (bar === 7) riser(t, 4 * beat, 0.06);
  },
};

// The good ending: C lydian, bells and light.
const ascension: Track = {
  bpm: 70,
  bars: 8,
  stress: false,
  bar(bar, t, beat) {
    const chords: Chord[] = [
      [36, [64, 67, 71, 74]],
      [38, [66, 69, 74, 78]],
      [40, [67, 71, 74, 79]],
      [33, [64, 69, 72, 76]],
    ];
    const [bass, notes] = chords[Math.floor(bar / 2) % 4];
    if (bar % 2 === 0) {
      pad(t, notes, 8 * beat, 0.045);
      drone(t, bass - 12, 8 * beat);
    }
    arp(t, beat, notes, 2, 4, 0.4, 0.15, bar, [0, 1, 2, 3, 4, 3, 2, 1]);
    bell(t, notes[(bar * 3) % 4] + 12, 0.5, 6);
  },
};

// Bad news: the floor drops away.
const dread: Track = {
  bpm: 60,
  bars: 4,
  stress: false,
  bar(bar, t, beat) {
    if (bar % 2 === 0) {
      pad(t, [48, 49, 55], 8 * beat, 0.045);
      drone(t, 24, 8 * beat);
    }
    boom(t, 0.55);
    heartbeat(t + 2 * beat, 0.8, beat * 0.3);
    if (bar % 2 === 1) metal(t + 1.5 * beat, 70, 0.35);
    wind(t, 4 * beat, 0.03, "music", 150, 500);
  },
};

// "Latent Space", the menu theme, played bar by bar from its score.
let menuScore: Ev[] | null = null;
const menu: Track = {
  bpm: 64,
  bars: 24,
  stress: false,
  bar(bar, t) {
    menuScore ??= buildScore();
    const from = bar * BAR;
    for (const ev of menuScore) if (ev.t >= from && ev.t < from + BAR) ev.play(t + (ev.t - from));
  },
};

const TRACKS: Record<TrackId, Track> = { menu, garage, venture, scaling, parity, singularity, collapse, ascension, dread };

// ---------- The music scheduler ----------

let wantTrack: TrackId = "menu";
let override: TrackId | null = null;
let stress = 0;
let playing: { id: TrackId; out: GainNode; bar: number; at: number } | null = null;

/** The in-game theme (an era's). The menus use "menu". */
export function setMusic(id: TrackId) {
  wantTrack = id;
}

/** 0 (calm) to 1 (everything is on fire): adds ticking, a heartbeat and a high drone over era themes. */
export function setMusicStress(x: number) {
  stress = Math.max(0, Math.min(1, x));
}

/** Let a cutscene take the music over (null gives it back). */
export function musicOverride(id: TrackId | null) {
  override = id;
}

function startMusic() {
  const pump = () => {
    if (!ctx) return;
    const c = ctx;
    const want = override ?? wantTrack;
    if (!playing || playing.id !== want) {
      // crossfade: the old track fades over two seconds; the new one starts on the next beat
      if (playing) {
        const old = playing.out;
        old.gain.setTargetAtTime(0, c.currentTime, 0.6);
        window.setTimeout(() => old.disconnect(), 6000);
      }
      const g = c.createGain();
      g.gain.setValueAtTime(0, c.currentTime);
      g.gain.linearRampToValueAtTime(TRACKS[want].gain ?? 1, c.currentTime + 1.5);
      g.connect(musicBus);
      playing = { id: want, out: g, bar: 0, at: c.currentTime + 0.15 };
    }
    const track = TRACKS[playing.id];
    const beat = 60 / track.bpm;
    while (playing.at < c.currentTime + 0.35) {
      trackOut = playing.out;
      const at = Math.max(playing.at, c.currentTime + 0.02);
      track.bar(playing.bar, at, beat);
      if (track.stress && !override) stressBar(at, beat, playing.bar);
      trackOut = null;
      playing.bar = (playing.bar + 1) % track.bars;
      playing.at += 4 * beat;
    }
  };
  pump();
  window.setInterval(pump, 100);
}

/** The stress layer: a clock, then a heartbeat, then a high drone and risers. */
function stressBar(t: number, beat: number, bar: number) {
  const s = stress;
  if (s < 0.2) return;
  const per = s > 0.75 ? 4 : 2;
  for (let k = 0; k < 4 * per; k++) tick(t + (k * beat) / per, (k % per === 0 ? 0.9 : 0.5) * (0.5 + s * 0.6));
  if (s > 0.45) heartbeat(t, 0.5 + s * 0.5, beat * 0.28);
  if (s > 0.7) heartbeat(t + 2 * beat, 0.6 + s * 0.4, beat * 0.28);
  if (s > 0.6 && bar % 2 === 0) {
    const end = t + 8 * beat;
    const g = out("music", 0.4, end);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.012 * s, t + 2 * beat);
    g.gain.linearRampToValueAtTime(0, end);
    osc("sine", hz(88), t, end, g);
    osc("sine", hz(89), t, end, g);
  }
  if (s > 0.8 && bar % 4 === 3) riser(t, 4 * beat, 0.04);
}

// ---------- Sound effects ----------

const lastPlayed: Partial<Record<Sfx, number>> = {};

export function playSfx(name: Sfx) {
  if (!ctx || ctx.state !== "running") return;
  const t = ctx.currentTime + 0.01;
  if ((lastPlayed[name] ?? -1) > t - 0.12) return; // don't stack the same sound
  lastPlayed[name] = t;
  switch (name) {
    case "click": {
      // A soft, low wooden tap: a rounded G4 with a faint octave, gently filtered.
      const end = t + 0.25;
      const g = out("sfx", 0.12, end);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.1, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, end);
      const f = ctx.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.value = 900;
      f.connect(g);
      osc("sine", 392, t, end, f);
      const g2 = ctx.createGain();
      g2.gain.value = 0.18;
      g2.connect(f);
      osc("sine", 784, t, end, g2);
      break;
    }
    case "purchase": {
      // Coins: two bright notes and a metallic tick.
      pluck(t, 88, 1.4, "sfx");
      pluck(t + 0.07, 95, 1.6, "sfx");
      bell(t + 0.07, 95, 0.5, 0.8, "sfx");
      wind(t, 0.08, 0.12, "sfx", 5000, 9000);
      break;
    }
    case "objective": {
      [74, 78, 81, 86].forEach((n, k) => bell(t + k * 0.1, n, 0.9, 2.5, "sfx"));
      pluck(t + 0.4, 90, 1, "sfx");
      break;
    }
    case "funding": {
      [69, 73, 76, 81, 85].forEach((n, k) => pluck(t + k * 0.07, n, 1.3, "sfx"));
      bell(t + 0.35, 81, 0.8, 3, "sfx");
      bell(t + 0.35, 88, 0.5, 3, "sfx");
      break;
    }
    case "discovery": {
      bell(t, 81, 0.9, 3, "sfx");
      bell(t + 0.14, 88, 0.8, 3, "sfx");
      [93, 98, 100].forEach((n, k) => bell(t + 0.3 + k * 0.05, n, 0.25, 1.2, "sfx"));
      break;
    }
    case "discovery-rare": {
      [74, 77, 81, 84, 88].forEach((n, k) => bell(t + k * 0.11, n, 0.85, 3.5, "sfx"));
      [96, 100, 103, 105].forEach((n, k) => bell(t + 0.6 + k * 0.04, n, 0.2, 1.5, "sfx"));
      break;
    }
    case "discovery-legendary": {
      wind(t, 3, 0.08, "sfx", 400, 3000);
      [50, 57, 64, 65, 72, 76, 81].forEach((n, k) => bell(t + 0.2 + k * 0.08, n, 0.75, 6, "sfx"));
      [93, 96, 100, 103, 105, 108].forEach((n, k) => bell(t + 1 + k * 0.06, n, 0.18, 2, "sfx"));
      break;
    }
    case "incident": {
      const g = out("sfx", 0.4, t + 1);
      g.gain.setValueAtTime(0.5, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
      const o = osc("sine", 110, t, t + 1, g);
      o.frequency.exponentialRampToValueAtTime(38, t + 0.6);
      bell(t + 0.05, 60, 0.6, 3, "sfx");
      bell(t + 0.05, 66, 0.6, 3, "sfx");
      wind(t, 0.6, 0.1, "sfx", 150, 400);
      break;
    }
    case "training": {
      bell(t, 76, 0.9, 2.5, "sfx");
      bell(t + 0.18, 81, 0.9, 3, "sfx");
      break;
    }
    case "levelup": {
      [74, 81, 86].forEach((n, k) => pluck(t + k * 0.08, n, 1.3, "sfx"));
      break;
    }
    case "achieve-good": {
      // a bright two-note chime, like an advancement
      bell(t, 84, 0.8, 1.6, "sfx");
      bell(t + 0.12, 91, 0.9, 2.2, "sfx");
      pluck(t + 0.12, 96, 0.8, "sfx");
      break;
    }
    case "achieve-sly": {
      [69, 72, 76, 81].forEach((n, k) => pluck(t + k * 0.06, n, 1.1, "sfx"));
      bell(t + 0.28, 75, 0.5, 1.8, "sfx");
      break;
    }
    case "achieve-bad": {
      // a falling "wah-wah" and a thump: a milestone nobody wanted
      bell(t, 67, 0.7, 1.2, "sfx");
      bell(t + 0.22, 61, 0.8, 2.2, "sfx");
      kick(t + 0.22, 0.6, "sfx");
      wind(t, 0.8, 0.08, "sfx", 600, 200);
      break;
    }
    case "vision": {
      wind(t, 0.9, 0.08, "sfx", 400, 2400);
      bell(t + 0.1, 81, 0.35, 1.5, "sfx");
      break;
    }
    case "sting-good": {
      [62, 66, 69, 74, 78, 81].forEach((n, k) => pluck(t + k * 0.07, n, 1.2, "sfx"));
      [74, 78, 81, 86].forEach((n) => bell(t + 0.45, n, 0.6, 4, "sfx"));
      wind(t + 0.3, 2.5, 0.06, "sfx", 1200, 6000);
      break;
    }
    case "sting-bad": {
      boom(t, 1, "sfx");
      metal(t + 0.05, 60, 0.6, "sfx");
      metal(t + 0.05, 61, 0.5, "sfx");
      wind(t, 3, 0.1, "sfx", 120, 400);
      break;
    }
    case "sting-eerie": {
      wind(t, 3.5, 0.08, "sfx", 200, 3000);
      [83, 84, 90, 91].forEach((n, k) => bell(t + 0.6 + k * 0.15, n, 0.35, 5, "sfx"));
      break;
    }
    case "sting-epic": {
      boom(t, 0.9, "sfx");
      [50, 57, 62, 66, 69, 74].forEach((n, k) => bell(t + 0.15 + k * 0.05, n, 0.6, 7, "sfx"));
      wind(t, 4, 0.08, "sfx", 300, 4000);
      break;
    }
    case "release": {
      wind(t, 0.7, 0.12, "sfx", 300, 3500);
      bell(t + 0.45, 86, 0.8, 2.5, "sfx");
      break;
    }
  }
}

/** For the dev pages only: the master output, to measure levels. */
export function audioDebug(): { ctx: AudioContext | null; master: GainNode | null } {
  return { ctx, master: ctx ? master : null };
}
