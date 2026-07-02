import React, { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import AppShell from "@/components/AppShell";
import Piano from "@/components/Piano";
import { NOTES } from "@/lib/music";
import { playChord } from "@/lib/audio";
import { Play } from "@phosphor-icons/react";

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

export default function KeyExplorer() {
  const [root, setRoot] = useState("C");
  const [quality, setQuality] = useState("major");
  const [data, setData] = useState(null);
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    api.get(`/music/key/${encodeURIComponent(root)}/${quality}`).then(({ data }) => {
      setData(data);
      setActiveIdx(0);
    });
  }, [root, quality]);

  const activeChord = data?.chords[activeIdx];
  const soundGood = useMemo(() => {
    if (!activeChord) return [];
    return activeChord.sound_good_notes.filter(n => !activeChord.notes.includes(n));
  }, [activeChord]);

  const play = async () => activeChord && playChord(pitchesFor(activeChord.notes), "1n");

  return (
    <AppShell>
      <div className="mb-8">
        <div className="uppercase text-xs tracking-[0.35em] text-emerald-400/80 mb-3">Explorer</div>
        <h1 className="font-serif text-5xl sm:text-6xl tracking-tighter">Notes that sound good in a key</h1>
        <p className="text-white/50 mt-3 max-w-2xl">
          Pick a key. See the seven diatonic chords that live inside it, and — for each — the notes
          from the parent scale that sound good when you improvise over that chord.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-6 mb-8">
        <div className="flex items-center gap-3">
          <label className="text-xs uppercase tracking-widest text-white/40">Root</label>
          <div className="flex flex-wrap gap-1">
            {NOTES.map((n) => (
              <button
                key={n}
                data-testid={`key-root-${n.replace('#','sharp')}`}
                onClick={() => setRoot(n)}
                className={`px-3 py-2 text-sm font-mono border transition-all ${root === n ? "bg-emerald-600 text-black border-emerald-500" : "border-white/10 hover:border-emerald-500/60 text-white/70"}`}
              >
                {n}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2 border border-white/10">
          {["major","minor"].map(q => (
            <button
              key={q}
              data-testid={`key-quality-${q}`}
              onClick={() => setQuality(q)}
              className={`px-5 py-2 text-xs uppercase tracking-widest transition-colors ${quality === q ? "bg-emerald-600 text-black" : "text-white/60 hover:text-white"}`}
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      {data && (
        <>
          <div className="mb-8 border-l-2 border-emerald-500 pl-6">
            <div className="uppercase text-xs tracking-[0.3em] text-emerald-400/80 mb-1">Key</div>
            <div className="font-serif text-4xl tracking-tighter" data-testid="key-title">{data.key}</div>
            <div className="mt-2 text-white/60 flex flex-wrap gap-2">
              {data.scale_notes.map(n => (
                <span key={n} className="font-mono text-sm px-2 py-1 border border-white/10 text-white/80">{n}</span>
              ))}
            </div>
          </div>

          <div className="grid md:grid-cols-7 gap-2 mb-10">
            {data.chords.map((c, i) => (
              <button
                key={i}
                data-testid={`key-chord-${c.roman}`}
                onClick={() => setActiveIdx(i)}
                className={`text-left p-4 border transition-all ${i === activeIdx ? "border-emerald-500/70 chord-active" : "border-white/10 hover:border-white/30 bg-white/[0.02]"}`}
              >
                <div className="uppercase text-[10px] tracking-[0.25em] text-white/40 mb-1">{c.roman}</div>
                <div className="font-serif text-2xl">{c.chord_name}</div>
              </button>
            ))}
          </div>

          {activeChord && (
            <div className="grid md:grid-cols-12 gap-8 items-start">
              <div className="md:col-span-5">
                <div className="uppercase text-xs tracking-[0.3em] text-emerald-400/80 mb-2">Now viewing</div>
                <div className="font-serif text-6xl tracking-tighter mb-4">{activeChord.chord_name}</div>

                <div className="uppercase text-xs tracking-[0.25em] text-white/40 mb-2">Chord tones</div>
                <div className="flex flex-wrap gap-2 mb-6">
                  {activeChord.notes.map((n) => (
                    <span key={n} className="text-sm font-mono px-3 py-1.5 bg-emerald-500/15 border border-emerald-500/40 text-emerald-300">{n}</span>
                  ))}
                </div>

                <div className="uppercase text-xs tracking-[0.25em] text-white/40 mb-2">Notes that sound good over it</div>
                <div className="flex flex-wrap gap-2 mb-6">
                  {soundGood.map((n) => (
                    <span key={n} className="text-sm font-mono px-3 py-1.5 bg-white/5 border border-white/15 text-white/80">{n}</span>
                  ))}
                </div>

                {activeChord.avoid.length > 0 && (
                  <>
                    <div className="uppercase text-xs tracking-[0.25em] text-red-400/60 mb-2">Use carefully (m9 clash)</div>
                    <div className="flex flex-wrap gap-2 mb-6">
                      {activeChord.avoid.map((n) => (
                        <span key={n} className="text-sm font-mono px-3 py-1.5 border border-red-500/30 text-red-400/80">{n}</span>
                      ))}
                    </div>
                  </>
                )}

                <button data-testid="key-play-btn" onClick={play} className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-black font-semibold uppercase tracking-widest text-xs px-6 py-3">
                  <Play size={14} weight="fill" /> Play chord
                </button>
              </div>

              <div className="md:col-span-7 overflow-x-auto">
                <Piano
                  startOctave={3}
                  octaves={3}
                  rootNote={activeChord.root}
                  highlightedNotes={activeChord.notes}
                  freestyleNotes={soundGood}
                  size="lg"
                  testIdPrefix="key-piano-key"
                />
                <div className="flex gap-6 mt-6 text-xs uppercase tracking-widest text-white/50 flex-wrap">
                  <div className="flex items-center gap-2"><span className="w-3 h-3 bg-yellow-500 inline-block"/> Root</div>
                  <div className="flex items-center gap-2"><span className="w-3 h-3 bg-emerald-500 inline-block"/> Chord tone</div>
                  <div className="flex items-center gap-2"><span className="w-3 h-3 bg-emerald-300/50 inline-block"/> Sounds good over</div>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </AppShell>
  );
}
