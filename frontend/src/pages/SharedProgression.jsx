import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { api } from "@/lib/api";
import Piano from "@/components/Piano";
import { NOTES } from "@/lib/music";
import { playChord } from "@/lib/audio";
import { Play, MusicNotes } from "@phosphor-icons/react";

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

export default function SharedProgression() {
  const { slug } = useParams();
  const [share, setShare] = useState(null);
  const [error, setError] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    api.get(`/share/${slug}`)
      .then(({ data }) => setShare(data))
      .catch(() => setError("This progression can't be found or was removed."));
  }, [slug]);

  const playFull = async () => {
    if (!share) return;
    for (let i = 0; i < share.payload.chords.length; i++) {
      setActiveIdx(i);
      // eslint-disable-next-line no-await-in-loop
      await playChord(pitchesFor(share.payload.chords[i].notes), "1n");
      // eslint-disable-next-line no-await-in-loop
      await new Promise((r) => setTimeout(r, 1300));
    }
  };

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center px-6 text-center">
        <div>
          <div className="font-serif text-4xl text-emerald-400 mb-3">Nocturne</div>
          <div className="text-white/50">{error}</div>
          <Link to="/" className="mt-6 inline-block text-emerald-400 border-b border-emerald-500/40">Back home</Link>
        </div>
      </div>
    );
  }

  if (!share) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="font-serif text-3xl text-white/40 animate-pulse">Nocturne</div>
      </div>
    );
  }

  const p = share.payload;
  const active = p.chords[activeIdx];

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 backdrop-blur-2xl bg-black/60 border-b border-white/[0.06]">
        <div className="max-w-7xl mx-auto px-6 md:px-10 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3">
            <MusicNotes size={22} weight="duotone" className="text-emerald-400" />
            <span className="font-serif text-2xl tracking-tight">Nocturne</span>
          </Link>
          <Link to="/register" data-testid="share-cta" className="text-sm uppercase tracking-widest bg-emerald-600 hover:bg-emerald-500 text-black font-semibold px-5 py-2 transition-colors">
            Make your own
          </Link>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 md:px-10 py-16">
        <div className="uppercase text-xs tracking-[0.35em] text-emerald-400/80 mb-3">A shared progression by {share.owner_name || "someone"}</div>
        <h1 className="font-serif text-5xl sm:text-6xl tracking-tighter mb-2" data-testid="share-title">"{p.name}"</h1>
        <div className="text-white/60 mb-8">Key · <span className="text-emerald-400">{p.key}</span> {p.mood ? <>· mood · <span className="italic">{p.mood}</span></> : null}</div>

        <button data-testid="share-play-all" onClick={playFull} className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-black font-semibold uppercase tracking-widest text-xs px-6 py-3 mb-8">
          <Play size={14} weight="fill" /> Play all
        </button>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-10">
          {p.chords.map((c, i) => (
            <button
              key={i}
              onClick={() => setActiveIdx(i)}
              className={`text-left p-5 border transition-all ${i === activeIdx ? "border-emerald-500/70 chord-active" : "border-white/10 bg-white/[0.02] hover:border-white/25"}`}
            >
              <div className="uppercase text-[10px] tracking-[0.25em] text-white/40 mb-2">{c.roman}</div>
              <div className="font-serif text-4xl tracking-tight mb-3">{c.chord_name}</div>
              <div className="flex flex-wrap gap-1">
                {c.notes.map(n => <span key={n} className="text-[11px] font-mono px-2 py-1 border border-emerald-500/30 text-emerald-300">{n}</span>)}
              </div>
            </button>
          ))}
        </div>

        {active && (
          <div className="grid md:grid-cols-12 gap-8 items-start">
            <div className="md:col-span-5">
              <div className="uppercase text-xs tracking-[0.3em] text-emerald-400/80 mb-2">Now playing</div>
              <div className="font-serif text-6xl tracking-tighter mb-4">{active.chord_name}</div>
              <p className="text-white/70 leading-relaxed mb-4">{active.description}</p>
              <div className="uppercase text-xs tracking-[0.25em] text-white/40 mb-2">Freestyle over this chord</div>
              <div className="flex flex-wrap gap-2">
                {active.freestyle_notes.map((n) => (
                  <span key={n} className="text-sm font-mono px-3 py-1.5 bg-white/5 border border-white/15 text-white/80">{n}</span>
                ))}
              </div>
            </div>
            <div className="md:col-span-7 overflow-x-auto">
              <Piano
                startOctave={3}
                octaves={3}
                rootNote={active.notes[0]}
                highlightedNotes={active.notes}
                freestyleNotes={active.freestyle_notes.filter(n => !active.notes.includes(n))}
                size="lg"
                testIdPrefix="share-piano"
              />
            </div>
          </div>
        )}

        {p.overall_tips && (
          <div className="mt-10 border-l-2 border-emerald-500 pl-6 max-w-3xl">
            <div className="uppercase text-xs tracking-[0.3em] text-emerald-400/80 mb-2">Playing tips</div>
            <p className="text-white/70 leading-relaxed">{p.overall_tips}</p>
          </div>
        )}
      </main>

      <footer className="max-w-7xl mx-auto px-6 md:px-10 py-10 text-xs text-white/30 uppercase tracking-wider text-center border-t border-white/[0.05] mt-12">
        Made in Nocturne · <Link to="/register" className="text-emerald-400/80 hover:text-emerald-400">Compose your own</Link>
      </footer>
    </div>
  );
}
