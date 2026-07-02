import React, { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import AppShell from "@/components/AppShell";
import Piano from "@/components/Piano";
import { NOTES } from "@/lib/music";
import { playChord, playArpeggio } from "@/lib/audio";
import { Play, MusicNote } from "@phosphor-icons/react";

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

export default function Chords() {
  const [root, setRoot] = useState("C");
  const [data, setData] = useState(null);
  const [activeId, setActiveId] = useState("maj");

  useEffect(() => {
    api.get(`/music/chords?root=${encodeURIComponent(root)}`).then(({ data }) => setData(data));
  }, [root]);

  const active = useMemo(() => data?.chords.find((c) => c.id === activeId), [data, activeId]);
  const grouped = useMemo(() => {
    if (!data) return {};
    return data.chords.reduce((acc, c) => {
      acc[c.quality] = acc[c.quality] || [];
      acc[c.quality].push(c);
      return acc;
    }, {});
  }, [data]);

  const play = async () => active && playChord(pitchesFor(active.notes), "1n");
  const arp = async () => active && playArpeggio(pitchesFor(active.notes), 0.18);

  return (
    <AppShell>
      <div className="mb-8">
        <div className="uppercase text-xs tracking-[0.35em] text-emerald-400/80 mb-3">Library</div>
        <h1 className="font-serif text-5xl sm:text-6xl tracking-tighter">Chords</h1>
        <p className="text-white/50 mt-3 max-w-2xl">Triads, sevenths, extensions — the character of every voicing. Click any chord to hear it.</p>
      </div>

      <div className="flex flex-wrap items-center gap-4 mb-8">
        <label className="text-xs uppercase tracking-widest text-white/40">Root</label>
        <div className="flex flex-wrap gap-1">
          {NOTES.map((n) => (
            <button
              key={n}
              data-testid={`chord-root-btn-${n.replace('#','sharp')}`}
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
          {Object.entries(grouped).map(([q, items]) => (
            <div key={q}>
              <div className="uppercase text-xs tracking-[0.25em] text-white/40 mb-3">{q}</div>
              <div className="space-y-2">
                {items.map((c) => (
                  <button
                    key={c.id}
                    data-testid={`chord-item-${c.id}`}
                    onClick={() => setActiveId(c.id)}
                    className={`w-full text-left p-4 border transition-all ${c.id === activeId ? "border-emerald-500/70 chord-active" : "border-white/10 hover:border-white/25 bg-white/[0.02]"}`}
                  >
                    <div className="flex items-baseline justify-between gap-4">
                      <div>
                        <span className="font-serif text-2xl">{root}{c.symbol}</span>
                        <span className="ml-3 text-sm text-white/50">{c.name}</span>
                      </div>
                      <div className="text-xs font-mono text-emerald-300">{c.notes.join(" · ")}</div>
                    </div>
                    <div className="text-xs text-white/50 mt-1">{c.mood}</div>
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
              <div className="font-serif text-6xl tracking-tighter mb-2" data-testid="active-chord-title">
                {root}
                <span className="text-emerald-400">{active.symbol}</span>
              </div>
              <div className="text-white/60 mb-6">{active.name} · {active.mood}</div>
              <div className="flex flex-wrap gap-2 mb-6">
                {active.notes.map((n, i) => (
                  <span key={i} className={`px-3 py-1.5 text-sm font-mono border ${i === 0 ? "border-yellow-500 text-yellow-400" : "border-emerald-500/40 text-emerald-300"}`}>
                    {n}
                  </span>
                ))}
              </div>
              <div className="flex flex-wrap gap-2 mb-8">
                <button data-testid="chord-play-btn" onClick={play} className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-black font-semibold uppercase tracking-widest text-xs px-6 py-3">
                  <Play size={14} weight="fill" /> Play chord
                </button>
                <button data-testid="chord-arp-btn" onClick={arp} className="inline-flex items-center gap-2 border border-white/15 hover:border-emerald-500/60 uppercase tracking-widest text-xs px-6 py-3">
                  <MusicNote size={14} weight="fill" /> Arpeggiate
                </button>
              </div>
              {active.typical_scales?.length > 0 && (
                <div className="mb-6 border-l-2 border-emerald-500 pl-4 text-sm text-white/70">
                  <div className="uppercase text-[10px] tracking-[0.3em] text-emerald-400/80 mb-1">Scales that sound good over it</div>
                  <div className="flex flex-wrap gap-2 mt-1">
                    {active.typical_scales.map(s => (
                      <span key={s} className="font-mono text-xs px-2 py-1 border border-white/10 text-white/80">{s.replace('_',' ')}</span>
                    ))}
                  </div>
                </div>
              )}
              <div className="overflow-x-auto">
                <Piano
                  startOctave={3}
                  octaves={3}
                  rootNote={active.notes[0]}
                  highlightedNotes={active.notes}
                  size="md"
                  testIdPrefix="chord-piano-key"
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
