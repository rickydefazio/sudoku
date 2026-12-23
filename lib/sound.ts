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

    // Let both notes of a reward ring through a quick jump to the next cell.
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

  function tone(hz: number, level: number, length: number, delay = 0, attack = 0.003) {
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

  // A soft fundamental with shorter, quieter upper partials, like a struck tine.
  function chime(hz: number, delay: number, level: number, length: number) {
    tone(hz, level * 0.84, length, delay, 0.014);
    tone(hz * 2, level * 0.13, length * 0.65, delay, 0.008);
    tone(hz * 3.01, level * 0.04, length * 0.38, delay, 0.005);
  }

  // Vary frequent gestures slightly, while keeping the melodies in tune.
  const pitch = 0.95 + Math.random() * 0.1;
  switch (sound) {
    case "select":
      tone(365 * pitch, 0.072, 0.058, 0, 0.004);
      grain(940 * pitch, 0.15, 0.052);
      break;
    case "correct":
      tone(518 * pitch, 0.14, 0.098);
      tone(1245 * pitch, 0.056, 0.053);
      tone(775 * pitch, 0.042, 0.06);
      grain(1450 * pitch, 0.18, 0.044);
      break;
    case "incorrect":
      tone(196 * pitch, 0.145, 0.24, 0, 0.012);
      tone(392 * pitch, 0.053, 0.14, 0, 0.008);
      break;
    case "toggle":
      grain(1880 * pitch, 0.2, 0.086, 0.006);
      tone(880 * pitch, 0.046, 0.056);
      break;
    case "note":
      grain(2150 * pitch, 0.112, 0.056, 0.004);
      tone(1130 * pitch, 0.032, 0.038);
      break;
    case "brush":
      grain(1000 * pitch, 0.21, 0.18, 0.032);
      break;
    case "preview":
      chime(523.25, 0, 0.135, 0.38);
      break;
    case "hint":
      chime(659.25, 0, 0.135, 0.55);
      break;
    case "group":
      chime(523.25, 0, 0.115, 0.42);
      chime(783.99, 0.105, 0.09, 0.52);
      break;
    case "win":
    case "record":
      chime(392, 0, 0.14, 0.62);
      chime(523.25, 0.15, 0.125, 0.66);
      chime(659.25, 0.31, 0.115, 0.8);
      if (sound === "record") {
        chime(783.99, 0.49, 0.09, 0.85);
        chime(261.63, 0.49, 0.12, 0.92);
      }
      break;
    case "loss":
      chime(392, 0, 0.115, 0.55);
      chime(329.63, 0.19, 0.105, 0.58);
      chime(261.63, 0.39, 0.115, 0.75);
      break;
  }
}
