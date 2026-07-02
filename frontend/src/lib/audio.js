import * as Tone from "tone";

let synth = null;
let ready = false;

export async function initAudio() {
  if (ready) return;
  await Tone.start();
  if (!synth) {
    synth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: "amtriangle", harmonicity: 0.5, modulationType: "sine" },
      envelope: { attack: 0.005, decay: 0.3, sustain: 0.4, release: 1.2 },
      volume: -8,
    });
    const reverb = new Tone.Reverb({ decay: 3.5, wet: 0.28 });
    const chorus = new Tone.Chorus(2.4, 3.5, 0.3).start();
    synth.chain(chorus, reverb, Tone.Destination);
  }
  ready = true;
}

export async function playNote(pitch, duration = "8n") {
  await initAudio();
  synth.triggerAttackRelease(pitch, duration, Tone.now());
}

export async function playChord(pitches, duration = "2n") {
  await initAudio();
  synth.triggerAttackRelease(pitches, duration, Tone.now());
}

export async function playSequence(pitches, gap = 0.35, duration = "8n") {
  await initAudio();
  const now = Tone.now() + 0.05;
  pitches.forEach((p, i) => {
    synth.triggerAttackRelease(p, duration, now + i * gap);
  });
}

export async function playArpeggio(pitches, gap = 0.18) {
  return playSequence(pitches, gap, "16n");
}
