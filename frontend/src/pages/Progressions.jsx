import React, { useEffect, useState } from "react";
import { api } from "@/lib/api";
import AppShell from "@/components/AppShell";
import { Play } from "@phosphor-icons/react";
import { playChord } from "@/lib/audio";
import { NOTES } from "@/lib/music";

// Parse a chord name like "Am7", "Bm7♭5", "G7", "F#maj7", "C°" into note letters.
function chordNameToNotes(name) {
  if (!name) return [];
  const rootMatch = name.match(/^([A-G])(#|b)?/);
  if (!rootMatch) return [];
  let root = rootMatch[1] + (rootMatch[2] || "");
  const ALIASES = { Db: "C#", Eb: "D#", Gb: "F#", Ab: "G#", Bb: "A#" };
  root = ALIASES[root] || root;
  const rootIdx = NOTES.indexOf(root);
  if (rootIdx < 0) return [];
  const suffix = name.slice(rootMatch[0].length);

  let intervals;
  if (suffix === "" ) intervals = [0, 4, 7];
  else if (suffix === "m") intervals = [0, 3, 7];
  else if (suffix === "°") intervals = [0, 3, 6];
  else if (suffix === "+") intervals = [0, 4, 8];
  else if (suffix === "maj7") intervals = [0, 4, 7, 11];
  else if (suffix === "m7") intervals = [0, 3, 7, 10];
  else if (suffix === "7") intervals = [0, 4, 7, 10];
  else if (suffix === "m7♭5" || suffix === "m7b5") intervals = [0, 3, 6, 10];
  else if (suffix === "°7") intervals = [0, 3, 6, 9];
  else if (suffix === "sus2") intervals = [0, 2, 7];
  else if (suffix === "sus4") intervals = [0, 5, 7];
  else intervals = [0, 4, 7]; // default major

  return intervals.map(i => NOTES[(rootIdx + i) % 12]);
}

function pitchesFor(notes) {
  const out = [];
  let lastIdx = -1;
  let oct = 4;
  notes.forEach((n) => {
    const idx = NOTES.indexOf(n);
    if (idx <= lastIdx) oct += 1;
    out.push(`${n}${oct}`);
    lastIdx = idx;
  });
  return out;
}

export default function Progressions() {
  const [items, setItems] = useState([]);
  const [playingId, setPlayingId] = useState(null);

  useEffect(() => {
    api.get("/music/progressions").then(({ data }) => setItems(data.progressions));
  }, []);

  const playFull = async (item) => {
    setPlayingId(item.id);
    for (const c of item.chords) {
      const notes = chordNameToNotes(c.chord_name);
      if (notes.length) {
        // eslint-disable-next-line no-await-in-loop
        await playChord(pitchesFor(notes), "1n");
      }
      // eslint-disable-next-line no-await-in-loop
      await new Promise((r) => setTimeout(r, 1200));
    }
    setPlayingId(null);
  };

  return (
    <AppShell>
      <div className="mb-10">
        <div className="uppercase text-xs tracking-[0.35em] text-emerald-400/80 mb-3">Reference</div>
        <h1 className="font-serif text-5xl sm:text-6xl tracking-tighter">Iconic Progressions</h1>
        <p className="text-white/50 mt-3 max-w-2xl">
          The patterns behind pop, jazz, blues, and classical. Roman numerals describe the function — swap the key and the same progression fits any song.
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        {items.map((p) => (
          <div key={p.id} data-testid={`prog-card-${p.id}`} className="border border-white/[0.08] bg-white/[0.02] backdrop-blur-xl p-6 hover:border-emerald-500/30 transition-colors">
            <div className="flex items-baseline justify-between mb-2 gap-3">
              <div className="font-serif text-3xl tracking-tight">{p.name}</div>
              <div className="text-xs uppercase tracking-widest text-emerald-400">{p.genre}</div>
            </div>
            <div className="text-white/60 text-sm mb-3">{p.description}</div>
            <div className="text-[10px] uppercase tracking-[0.25em] text-white/40 mb-3">
              In the key of <span className="text-emerald-400/90 font-mono">{p.key}</span>
            </div>

            {/* Chord chips: roman on top, actual chord name underneath */}
            <div className="flex flex-wrap gap-2 mb-5">
              {p.chords.map((c, i) => (
                <div
                  key={i}
                  data-testid={`prog-${p.id}-chord-${i}`}
                  className="border border-emerald-500/40 bg-emerald-500/5 px-3 py-2 min-w-[64px] text-center"
                >
                  <div className="text-[10px] uppercase tracking-widest text-emerald-500/70 font-mono">{c.roman}</div>
                  <div className="text-lg font-serif text-emerald-200 leading-tight" data-testid={`prog-${p.id}-name-${i}`}>{c.chord_name}</div>
                </div>
              ))}
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              <button
                data-testid={`prog-play-${p.id}`}
                onClick={() => playFull(p)}
                disabled={playingId === p.id}
                className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-black font-semibold uppercase tracking-widest text-xs px-4 py-2 transition-colors"
              >
                <Play size={12} weight="fill" /> {playingId === p.id ? "Playing…" : "Play"}
              </button>
              <div className="text-xs text-white/40 uppercase tracking-widest">Sounds like</div>
              <div className="text-sm text-white/70 italic flex-1">{p.example_songs}</div>
            </div>
          </div>
        ))}
      </div>
    </AppShell>
  );
}
