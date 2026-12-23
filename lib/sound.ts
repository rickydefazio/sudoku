import type { Sound, soundDefaults } from "./feedback";

let context: AudioContext | undefined;
let output: GainNode | undefined;
let request = 0;
let tapsAfter = 0;

export function silence() {
  request++;
  try {
    output?.disconnect();
  } catch {
    // A browser interruption may already have torn down the graph.
  }
  output = undefined;
  tapsAfter = 0;
}

// Called synchronously from a click, key, or slider gesture. Safari may also
// report "interrupted" after returning from the lock screen or another app.
export async function playSound(sound: Sound | undefined, preferences: typeof soundDefaults) {
  if (!sound || !preferences.sound || !preferences.volume) return;
  try {
    if (document.hidden) return;
    const now = performance.now();
    const tap = sound === "select" || sound === "note";
    if (tap && now < tapsAfter) return;

    const id = ++request;
    if (!context || context.state === "closed") {
      context = new AudioContext();
      context.onstatechange = () => {
        if (context?.state !== "running") silence();
      };
    }
    const audio = context;
    if (audio.state !== "running") await audio.resume();
    // Never replay a backlog after an interruption, a mute, or a newer move.
    if (id !== request || document.hidden || audio.state !== "running" || performance.now() - now > 250) return;

    // Let the reward notes ring through a quick jump to the next cell.
    if (tap) tapsAfter = now + 65;
    if (sound === "group" || sound === "hint") tapsAfter = now + 260;
    const start = audio.currentTime;
    // Give a previous cue a short release instead of stacking sounds.
    output?.gain.setTargetAtTime(0, start, 0.006);
    output = audio.createGain();
    output.gain.value = preferences.volume / 100;
    output.connect(audio.destination);
    synthesize(audio, output, sound, start);
  } catch {
    // Audio is optional, including when the OS denies access or resume fails.
  }
}

function synthesize(audio: AudioContext, out: GainNode, sound: Sound, start: number) {
  function envelope(at: number, level: number, length: number, attack: number) {
    const gain = audio.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(level, at + attack);
    gain.gain.exponentialRampToValueAtTime(level * 0.015, at + length * 0.86);
    gain.gain.linearRampToValueAtTime(0, at + length);
    gain.connect(out);
    return gain;
  }

  function tone(hz: number, level: number, length: number, delay: number, attack: number) {
    const at = start + delay;
    const voice = audio.createOscillator();
    voice.frequency.value = hz;
    voice.connect(envelope(at, level, length, attack));
    voice.start(at);
    voice.stop(at + length);
  }

  function grain(hz: number, level: number, length: number, attack = 0.002) {
    const buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * length), audio.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    const noise = audio.createBufferSource();
    noise.buffer = buffer;
    const filter = audio.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = hz;
    noise.connect(filter).connect(envelope(start, level, length, attack));
    noise.start(start);
  }

  // Two closely spaced tones shimmer beneath a short, higher glass resonance.
  function glass(hz: number, delay: number, level: number, length: number) {
    tone(hz, level * 0.78, length, delay, 0.009);
    tone(hz * 1.006, level * 0.21, length * 0.85, delay, 0.012);
    tone(hz * 2.71, level * 0.09, length * 0.52, delay, 0.006);
  }

  function melody(notes: number[], step: number, level: number, length: number) {
    notes.forEach((hz, i) => glass(hz, step * i, level * (1 - 0.071 * i), length));
  }

  // Vary frequent gestures slightly, while keeping the melodies in tune.
  const pitch = 0.95 + Math.random() * 0.1;
  switch (sound) {
    case "select":
      glass(740 * pitch, 0, 0.055, 0.132);
      break;
    case "correct":
      glass(660 * pitch, 0, 0.109, 0.221);
      grain(1540, 0.089, 0.035);
      break;
    case "incorrect":
      glass(392, 0, 0.073, 0.175);
      glass(293.66, 0.082, 0.097, 0.252);
      break;
    case "toggle":
      glass(987 * pitch, 0, 0.063, 0.152);
      break;
    case "note":
      glass(1174 * pitch, 0, 0.033, 0.08);
      break;
    case "brush":
      grain(2040, 0.121, 0.223, 0.037);
      grain(950, 0.098, 0.28, 0.091);
      break;
    case "preview":
      glass(659.25, 0, 0.118, 0.43);
      break;
    case "hint":
      melody([523.25, 783.99], 0.044, 0.095, 0.52);
      break;
    case "group":
      melody([659.25, 783.99, 987.77], 0.09, 0.079, 0.62);
      break;
    case "win":
      melody([523.25, 659.25, 783.99, 1046.5], 0.143, 0.11, 0.76);
      break;
    case "record":
      melody([523.25, 659.25, 783.99, 1046.5, 1318.51], 0.163, 0.105, 0.92);
      glass(261.625, 4 * 0.163, 0.088, 0.92);
      break;
    case "loss":
      melody([587.33, 440, 392], 0.186, 0.097, 0.72);
      break;
  }
}
