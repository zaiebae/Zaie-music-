import React, { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import AppShell from "@/components/AppShell";
import Piano from "@/components/Piano";
import { NOTES } from "@/lib/music";
import { playSequence } from "@/lib/audio";
import { Play } from "@phosphor-icons/react";

export default function Scales() {
  const [root, setRoot] = useState("C");
  const [data, setData] = useState(null);
  const [activeId, setActiveId] = useState("major");

  useEffect(() => {
    api.get(`/music/scales?root=${encodeURIComponent(root)}`).then(({ data }) => setData(data));
  }, [root]);

  const active = useMemo(() => data?.scales.find((s) => s.id === activeId), [data, activeId]);
  const categories = useMemo(() => {
    if (!data) return {};
    return data.scales.reduce((acc, s) => {
      acc[s.category] = acc[s.category] || [];
      acc[s.category].push(s);
      return acc;
    }, {});
  }, [data]);

  const playScale = async () => {
    if (!active) return;
    const pitches = active.notes.map((n, i) => `${n}${i === 0 ? 4 : n === "C" || NOTES.indexOf(n) < NOTES.indexOf(active.notes[0]) ? 5 : 4}`);
    // add octave root at end
    pitches.push(`${active.notes[0]}5`);
    await playSequence(pitches, 0.28, "8n");
  };

  return (
    <AppShell>
      <div className="mb-8">
        <div className="uppercase text-xs tracking-[0.35em] text-emerald-400/80 mb-3">Library</div>
        <h1 className="font-serif text-5xl sm:text-6xl tracking-tighter">Scales</h1>
        <p className="text-white/50 mt-3 max-w-2xl">Every scale, in every key. Click any scale to hear it and see it lit up on the piano.</p>
      </div>

      <div className="flex flex-wrap items-center gap-4 mb-8">
        <label className="text-xs uppercase tracking-widest text-white/40">Root</label>
        <div className="flex flex-wrap gap-1" data-testid="root-selector">
          {NOTES.map((n) => (
            <button
              key={n}
              data-testid={`root-btn-${n.replace('#','sharp')}`}
              onClick={() => setRoot(n)}
              className={`px-3 py-2 text-sm font-mono border transition-all ${root === n ? "bg-emerald-600 text-black border-emerald-500" : "border-white/10 hover:border-emerald-500/60 text-white/70"}`}
            >
              {n}
            </button>
          ))}
        </div>
      </div>

      <div className="grid md:grid-cols-12 gap-8">
        <div className="md:col-span-5 space-y-6 max-h-[70vh] overflow-y-auto pr-2">
          {Object.entries(categories).map(([cat, items]) => (
            <div key={cat}>
              <div className="uppercase text-xs tracking-[0.25em] text-white/40 mb-3">{cat}</div>
              <div className="space-y-2">
                {items.map((s) => (
                  <button
                    key={s.id}
                    data-testid={`scale-item-${s.id}`}
                    onClick={() => setActiveId(s.id)}
                    className={`w-full text-left p-4 border transition-all ${s.id === activeId ? "border-emerald-500/70 chord-active" : "border-white/10 hover:border-white/25 bg-white/[0.02]"}`}
                  >
                    <div className="flex items-baseline justify-between gap-4">
                      <div className="font-serif text-2xl">{s.name}</div>
                      <div className="text-xs font-mono text-emerald-300">{s.notes.join(" · ")}</div>
                    </div>
                    <div className="text-xs text-white/50 mt-1">{s.mood}</div>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="md:col-span-7">
          {active && (
            <div className="sticky top-24">
              <div className="uppercase text-xs tracking-[0.3em] text-emerald-400/80 mb-2">Now viewing</div>
              <div className="font-serif text-5xl tracking-tighter mb-2" data-testid="active-scale-name">{root} {active.name}</div>
              <p className="text-white/60 mb-6">{active.mood}</p>
              <div className="flex flex-wrap gap-2 mb-6">
                {active.notes.map((n, i) => (
                  <span key={i} className={`px-3 py-1.5 text-sm font-mono border ${i === 0 ? "border-yellow-500 text-yellow-400" : "border-emerald-500/40 text-emerald-300"}`}>
                    {n}
                  </span>
                ))}
              </div>
              <button data-testid="play-scale-btn" onClick={playScale} className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-black font-semibold uppercase tracking-widest text-xs px-6 py-3 mb-8">
                <Play size={14} weight="fill" /> Play scale
              </button>
              {active.theory?.tip && (
                <div className="mb-6 border-l-2 border-emerald-500 pl-4 text-sm text-white/70 leading-relaxed">
                  <div className="uppercase text-[10px] tracking-[0.3em] text-emerald-400/80 mb-1">Theory</div>
                  {active.theory.tip}
                  {active.theory.characteristic_chord && (
                    <div className="mt-2 text-xs text-white/50">Characteristic chord: <span className="text-emerald-400 font-mono">{active.theory.characteristic_chord}</span></div>
                  )}
                </div>
              )}
              <div className="overflow-x-auto">
                <Piano
                  startOctave={3}
                  octaves={3}
                  rootNote={active.notes[0]}
                  highlightedNotes={active.notes}
                  size="md"
                  testIdPrefix="scale-piano-key"
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
