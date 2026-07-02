import * as Tone from "tone";

let piano = null;
let readyPromise = null;

const SALAMANDER_URLS = {
  A0: "A0.mp3", C1: "C1.mp3", "D#1": "Ds1.mp3", "F#1": "Fs1.mp3", A1: "A1.mp3",
  C2: "C2.mp3", "D#2": "Ds2.mp3", "F#2": "Fs2.mp3", A2: "A2.mp3",
  C3: "C3.mp3", "D#3": "Ds3.mp3", "F#3": "Fs3.mp3", A3: "A3.mp3",
  C4: "C4.mp3", "D#4": "Ds4.mp3", "F#4": "Fs4.mp3", A4: "A4.mp3",
  C5: "C5.mp3", "D#5": "Ds5.mp3", "F#5": "Fs5.mp3", A5: "A5.mp3",
  C6: "C6.mp3", "D#6": "Ds6.mp3", "F#6": "Fs6.mp3", A6: "A6.mp3",
  C7: "C7.mp3", "D#7": "Ds7.mp3", "F#7": "Fs7.mp3", A7: "A7.mp3",
  C8: "C8.mp3",
};

export async function initAudio() {
  if (piano && readyPromise) {
    await readyPromise;
    return;
  }
  if (!piano) {
    await Tone.start();
    // Salamander Grand Piano — real acoustic grand samples hosted by Tone.js
    piano = new Tone.Sampler({
      urls: SALAMANDER_URLS,
      release: 1.2,
      baseUrl: "https://tonejs.github.io/audio/salamander/",
      volume: -4,
    });
    // A little reverb for space, low wet so it stays "grand piano"
    const reverb = new Tone.Reverb({ decay: 3.5, wet: 0.16, preDelay: 0.02 });
    piano.chain(reverb, Tone.Destination);
    readyPromise = Tone.loaded();
  }
  await readyPromise;
}

export function isPianoReady() {
  return piano && piano.loaded;
}

export async function playNote(pitch, duration = "8n") {
  await initAudio();
  piano.triggerAttackRelease(pitch, duration, Tone.now());
}

export async function playChord(pitches, duration = "2n") {
  await initAudio();
  // Tiny natural roll (a few ms per note) so it feels human, not a stab
  const now = Tone.now();
  pitches.forEach((p, i) => {
    piano.triggerAttackRelease(p, duration, now + i * 0.008);
  });
}

export async function playSequence(pitches, gap = 0.35, duration = "8n") {
  await initAudio();
  const now = Tone.now() + 0.05;
  pitches.forEach((p, i) => {
    piano.triggerAttackRelease(p, duration, now + i * gap);
  });
}

export async function playArpeggio(pitches, gap = 0.18) {
  return playSequence(pitches, gap, "16n");
}

// Warm up in the background as soon as this module is imported — but only
// after a user gesture unlocks the AudioContext. We register a one-shot listener.
if (typeof window !== "undefined") {
  const warmup = () => {
    initAudio().catch(() => {});
    window.removeEventListener("pointerdown", warmup);
    window.removeEventListener("keydown", warmup);
  };
  window.addEventListener("pointerdown", warmup, { once: true });
  window.addEventListener("keydown", warmup, { once: true });
}
