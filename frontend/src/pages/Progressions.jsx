import React, { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import AppShell from "@/components/AppShell";
import { Play, Pause, Repeat, MetronomeIcon } from "@phosphor-icons/react";
import { playChord } from "@/lib/audio";
import { NOTES, chordNameToNotes } from "@/lib/music";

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
  const [bpm, setBpm] = useState(90);
  const [beatsPerChord, setBeatsPerChord] = useState(2);
  const [loop, setLoop] = useState(false);
  const stopRef = useRef(false);
  const loopRef = useRef(loop);
  const bpmRef = useRef(bpm);
  const beatsRef = useRef(beatsPerChord);
  useEffect(() => { loopRef.current = loop; }, [loop]);
  useEffect(() => { bpmRef.current = bpm; }, [bpm]);
  useEffect(() => { beatsRef.current = beatsPerChord; }, [beatsPerChord]);

  useEffect(() => {
    api.get("/music/progressions").then(({ data }) => setItems(data.progressions));
  }, []);

  const stop = () => {
    stopRef.current = true;
    setPlayingId(null);
  };

  const playFull = async (item) => {
    if (playingId) { stop(); await new Promise(r => setTimeout(r, 60)); }
    stopRef.current = false;
    setPlayingId(item.id);
    try {
      do {
        for (const c of item.chords) {
          if (stopRef.current) break;
          const notes = chordNameToNotes(c.chord_name);
          if (notes.length) {
            // eslint-disable-next-line no-await-in-loop
            await playChord(pitchesFor(notes), "1n");
          }
          const dur = (60000 / bpmRef.current) * beatsRef.current;
          // eslint-disable-next-line no-await-in-loop
          await new Promise((r) => setTimeout(r, dur));
        }
      } while (loopRef.current && !stopRef.current);
    } finally {
      setPlayingId(null);
    }
  };

  return (
    <AppShell>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-6">
        <div>
          <div className="uppercase text-xs tracking-[0.35em] text-emerald-400/80 mb-3">Reference</div>
          <h1 className="font-serif text-5xl sm:text-6xl tracking-tighter">Iconic Progressions</h1>
          <p className="text-white/50 mt-3 max-w-2xl">
            The patterns behind pop, jazz, blues, and classical. Roman numerals describe the function — swap the key and the same progression fits any song.
          </p>
        </div>
      </div>

      {/* Tempo / loop controls (sticky) */}
      <div className="sticky top-16 z-30 mb-8 border border-white/[0.08] bg-black/70 backdrop-blur-xl px-5 py-4 flex flex-wrap items-center gap-6" data-testid="playback-controls">
        <div className="flex items-center gap-3">
          <MetronomeIcon size={18} className="text-emerald-400" weight="duotone" />
          <label className="text-xs uppercase tracking-widest text-white/50">Tempo</label>
          <input
            data-testid="tempo-slider"
            type="range" min="40" max="200" value={bpm}
            onChange={(e) => setBpm(parseInt(e.target.value))}
            className="accent-emerald-500 w-40"
          />
          <div className="font-mono text-lg text-emerald-400 min-w-[60px] tabular-nums" data-testid="tempo-value">{bpm} <span className="text-xs text-white/40">bpm</span></div>
        </div>
        <div className="flex items-center gap-2 border border-white/10">
          {[1,2,4].map(b => (
            <button
              key={b}
              data-testid={`beats-per-chord-${b}`}
              onClick={() => setBeatsPerChord(b)}
              className={`px-3 py-2 text-xs uppercase tracking-widest transition-colors ${beatsPerChord === b ? "bg-emerald-600 text-black" : "text-white/60 hover:text-white"}`}
            >
              {b} {b === 1 ? "beat" : "beats"}/chord
            </button>
          ))}
        </div>
        <button
          data-testid="loop-toggle"
          onClick={() => setLoop(!loop)}
          className={`inline-flex items-center gap-2 border px-4 py-2 text-xs uppercase tracking-widest transition-colors ${
            loop ? "border-emerald-500 text-emerald-400 bg-emerald-500/10" : "border-white/15 text-white/60 hover:border-emerald-500/60"
          }`}
        >
          <Repeat size={14} weight={loop ? "fill" : "regular"} /> Loop {loop ? "on" : "off"}
        </button>
        {playingId && (
          <button onClick={stop} data-testid="stop-btn" className="ml-auto inline-flex items-center gap-2 border border-red-500/40 text-red-300 px-4 py-2 text-xs uppercase tracking-widest hover:bg-red-500/10">
            <Pause size={14} weight="fill" /> Stop
          </button>
        )}
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        {items.map((p) => (
          <div key={p.id} data-testid={`prog-card-${p.id}`} className={`border p-6 backdrop-blur-xl transition-colors ${playingId === p.id ? "border-emerald-500/70 chord-active bg-emerald-500/[0.03]" : "border-white/[0.08] bg-white/[0.02] hover:border-emerald-500/30"}`}>
            <div className="flex items-baseline justify-between mb-2 gap-3">
              <div className="font-serif text-3xl tracking-tight">{p.name}</div>
              <div className="text-xs uppercase tracking-widest text-emerald-400">{p.genre}</div>
            </div>
            <div className="text-white/60 text-sm mb-3">{p.description}</div>
            <div className="text-[10px] uppercase tracking-[0.25em] text-white/40 mb-3">
              In the key of <span className="text-emerald-400/90 font-mono">{p.key}</span>
            </div>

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
                onClick={() => (playingId === p.id ? stop() : playFull(p))}
                className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-black font-semibold uppercase tracking-widest text-xs px-4 py-2 transition-colors"
              >
                {playingId === p.id
                  ? <><Pause size={12} weight="fill" /> Stop</>
                  : <><Play size={12} weight="fill" /> {loop ? "Loop" : "Play"}</>}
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
