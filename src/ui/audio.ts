// Music and sound effects, all synthesised with the Web Audio API (no audio files).
// The music is one 90-second piece, "Latent Space", that loops. Audio starts on the first click or key press,
// because browsers block sound until then. Volumes come from Settings → Audio.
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
  | "funding";

let ctx: AudioContext | null = null;
let master: GainNode;
let musicBus: GainNode;
let sfxBus: GainNode;
let musicVerb: ConvolverNode;
let sfxVerb: ConvolverNode;
let echo: DelayNode;
let noiseBuf: AudioBuffer;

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
  g.connect(bus === "music" ? musicBus : sfxBus);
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
const LOOP = 24 * BAR; // 90 s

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

function startMusic() {
  const c = ctx!;
  const score = buildScore();
  let loopStart = c.currentTime + 0.2;
  let i = 0;
  const pump = () => {
    const horizon = c.currentTime + 1.5;
    for (;;) {
      if (i >= score.length) {
        loopStart += LOOP;
        i = 0;
      }
      const at = loopStart + score[i].t;
      if (at > horizon) break;
      if (at >= c.currentTime - 0.05) score[i].play(Math.max(at, c.currentTime));
      i++;
    }
  };
  pump();
  window.setInterval(pump, 250);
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
    case "release": {
      wind(t, 0.7, 0.12, "sfx", 300, 3500);
      bell(t + 0.45, 86, 0.8, 2.5, "sfx");
      break;
    }
  }
}
