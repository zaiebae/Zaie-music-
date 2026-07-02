import React, { useEffect, useMemo, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { api } from "@/lib/api";
import Piano from "@/components/Piano";
import { NOTES, parseKeyString, transposeChordName, transposeNote } from "@/lib/music";
import { playChord } from "@/lib/audio";
import { Play, MusicNotes, ArrowsHorizontal } from "@phosphor-icons/react";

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

function transposePayload(payload, delta) {
  const parsed = parseKeyString(payload.key);
  const newRoot = NOTES[(NOTES.indexOf(parsed.root) + delta + 120) % 12];
  return {
    ...payload,
    key: `${newRoot} ${parsed.quality}`,
    chords: (payload.chords || []).map((c) => ({
      ...c,
      chord_name: transposeChordName(c.chord_name, delta),
      notes: (c.notes || []).map((n) => transposeNote(n, delta)),
      freestyle_notes: (c.freestyle_notes || []).map((n) => transposeNote(n, delta)),
    })),
  };
}

export default function SharedProgression() {
  const { slug } = useParams();
  const [share, setShare] = useState(null);
  const [error, setError] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);
  const [remixRoot, setRemixRoot] = useState(null); // null = original

  useEffect(() => {
    api.get(`/share/${slug}`)
      .then(({ data }) => setShare(data))
      .catch(() => setError("This progression can't be found or was removed."));
  }, [slug]);

  const originalKeyRoot = useMemo(() => {
    if (!share) return "C";
    return parseKeyString(share.payload.key).root;
  }, [share]);

  const delta = useMemo(() => {
    if (!remixRoot) return 0;
    return NOTES.indexOf(remixRoot) - NOTES.indexOf(originalKeyRoot);
  }, [remixRoot, originalKeyRoot]);

  const displayed = useMemo(() => {
    if (!share) return null;
    return delta ? transposePayload(share.payload, delta) : share.payload;
  }, [share, delta]);

  const playFull = async () => {
    if (!displayed) return;
    for (let i = 0; i < displayed.chords.length; i++) {
      setActiveIdx(i);
      // eslint-disable-next-line no-await-in-loop
      await playChord(pitchesFor(displayed.chords[i].notes), "1n");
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

  if (!share || !displayed) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="font-serif text-3xl text-white/40 animate-pulse">Nocturne</div>
      </div>
    );
  }

  const active = displayed.chords[activeIdx];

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
        <h1 className="font-serif text-5xl sm:text-6xl tracking-tighter mb-2" data-testid="share-title">"{share.payload.name}"</h1>
        <div className="text-white/60 mb-8">
          Key · <span className="text-emerald-400" data-testid="share-current-key">{displayed.key}</span>
          {delta !== 0 && (
            <span className="ml-2 text-sky-400 uppercase text-xs tracking-widest">(remixed from {share.payload.key})</span>
          )}
          {share.payload.mood ? <> · mood · <span className="italic">{share.payload.mood}</span></> : null}
        </div>

        {/* Remix panel */}
        <div className="border border-white/[0.08] bg-white/[0.02] px-5 py-4 mb-8" data-testid="remix-panel">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <ArrowsHorizontal size={16} className="text-sky-400" weight="duotone" />
              <span className="text-xs uppercase tracking-widest text-white/60">Remix in my key</span>
            </div>
            <div className="flex flex-wrap gap-1">
              {NOTES.map((n) => {
                const active = (remixRoot ?? originalKeyRoot) === n;
                return (
                  <button
                    key={n}
                    data-testid={`remix-root-${n.replace('#','sharp')}`}
                    onClick={() => setRemixRoot(n)}
                    className={`px-3 py-1.5 text-sm font-mono border transition-all ${active ? "bg-sky-500 text-black border-sky-400" : "border-white/10 hover:border-sky-500/60 text-white/70"}`}
                  >
                    {n}
                  </button>
                );
              })}
            </div>
            {delta !== 0 && (
              <button
                data-testid="remix-reset"
                onClick={() => setRemixRoot(null)}
                className="text-xs uppercase tracking-widest text-white/50 hover:text-emerald-400 border-b border-white/20"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        <button data-testid="share-play-all" onClick={playFull} className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-black font-semibold uppercase tracking-widest text-xs px-6 py-3 mb-8">
          <Play size={14} weight="fill" /> Play all
        </button>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-10">
          {displayed.chords.map((c, i) => (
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

        {share.payload.overall_tips && (
          <div className="mt-10 border-l-2 border-emerald-500 pl-6 max-w-3xl">
            <div className="uppercase text-xs tracking-[0.3em] text-emerald-400/80 mb-2">Playing tips</div>
            <p className="text-white/70 leading-relaxed">{share.payload.overall_tips}</p>
          </div>
        )}
      </main>

      <footer className="max-w-7xl mx-auto px-6 md:px-10 py-10 text-xs text-white/30 uppercase tracking-wider text-center border-t border-white/[0.05] mt-12">
        Made in Nocturne · <Link to="/register" className="text-emerald-400/80 hover:text-emerald-400">Compose your own</Link>
      </footer>
    </div>
  );
}
