import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { api } from "@/lib/api";
import AppShell from "@/components/AppShell";
import Piano from "@/components/Piano";
import { Sparkle, FloppyDisk, Play, MusicNote, DownloadSimple } from "@phosphor-icons/react";
import { playChord, playArpeggio } from "@/lib/audio";
import { toast, Toaster } from "sonner";
import { formatApiError } from "@/lib/music";
import { API_BASE } from "@/lib/api";

const MOOD_SUGGESTIONS = [
  "A vampire waltzing alone in a moonlit cathedral",
  "Bittersweet morning after a long goodbye",
  "Cyberpunk rain on neon streets, 3 a.m.",
  "Warm nostalgia — sepia film reel",
  "Triumphant but tired, marching home",
  "Ghosts in an abandoned ballroom",
];

const OCTAVE_MAP = { root: 4 }; // start of octave for chord playback

function chordPitches(notes) {
  // Assign octaves ascending: first note in oct 4, wrap upward if next semitone drops
  const NOTES = ["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"];
  const out = [];
  let lastIdx = -1;
  let oct = OCTAVE_MAP.root;
  notes.forEach((n) => {
    const idx = NOTES.indexOf(n);
    if (idx < lastIdx) oct += 1;
    out.push(`${n}${oct}`);
    lastIdx = idx;
  });
  return out;
}

export default function Generate() {
  const [mood, setMood] = useState("");
  const [length, setLength] = useState(4);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [activeChordIdx, setActiveChordIdx] = useState(0);
  const [error, setError] = useState("");
  const [savedId, setSavedId] = useState(null);

  const submit = async (e) => {
    e?.preventDefault();
    if (!mood.trim()) return;
    setError("");
    setBusy(true);
    setResult(null);
    setSavedId(null);
    try {
      const { data } = await api.post("/ai/generate-progression", { mood, length });
      setResult(data);
      setActiveChordIdx(0);
    } catch (err) {
      setError(formatApiError(err.response?.data?.detail) || err.message);
    } finally {
      setBusy(false);
    }
  };

  const playCurrent = async () => {
    if (!result) return;
    const chord = result.progression[activeChordIdx];
    await playChord(chordPitches(chord.notes), "1n");
  };

  const playFull = async () => {
    if (!result) return;
    for (let i = 0; i < result.progression.length; i++) {
      setActiveChordIdx(i);
      // eslint-disable-next-line no-await-in-loop
      await playChord(chordPitches(result.progression[i].notes), "1n");
      // eslint-disable-next-line no-await-in-loop
      await new Promise((r) => setTimeout(r, 1400));
    }
  };

  const arpFreestyle = async () => {
    if (!result) return;
    const chord = result.progression[activeChordIdx];
    const pitches = chord.freestyle_notes.map((n, i) => `${n}${4 + (i > chord.freestyle_notes.length / 2 ? 1 : 0)}`);
    await playArpeggio(pitches, 0.16);
  };

  const save = async () => {
    if (!result) return;
    try {
      const payload = {
        name: mood.slice(0, 60),
        mood,
        key: result.key,
        chords: result.progression,
        overall_tips: result.overall_tips,
      };
      const { data } = await api.post("/favorites", payload);
      setSavedId(data.id);
      toast.success("Saved to your library");
    } catch (err) {
      toast.error(formatApiError(err.response?.data?.detail) || "Could not save");
    }
  };

  const downloadMidi = async () => {
    if (!result) return;
    try {
      const res = await fetch(`${API_BASE}/midi/export`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name: mood.slice(0, 40) || "nocturne-progression",
          key: result.key,
          chords: result.progression,
          tempo_bpm: result.tempo_bpm || 90,
        }),
      });
      if (!res.ok) throw new Error("MIDI export failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${(mood.slice(0, 30) || "nocturne").replace(/[^A-Za-z0-9_-]+/g, "_")}.mid`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success("MIDI downloaded");
    } catch (e) {
      toast.error("Could not export MIDI");
    }
  };

  const activeChord = result?.progression?.[activeChordIdx];

  return (
    <AppShell>
      <Toaster theme="dark" position="top-center" />
      <div className="mb-10">
        <div className="uppercase text-xs tracking-[0.35em] text-emerald-400/80 mb-3" data-testid="generate-eyebrow">Generator</div>
        <h1 className="font-serif text-5xl sm:text-6xl tracking-tighter">What do you want to feel?</h1>
      </div>

      {/* INPUT */}
      <form onSubmit={submit} className="border border-white/[0.08] bg-white/[0.02] backdrop-blur-xl p-6 md:p-8">
        <label className="text-xs uppercase tracking-[0.25em] text-white/40 block mb-4">
          Describe a mood, a scene, a memory
        </label>
        <textarea
          data-testid="mood-input-textarea"
          value={mood}
          onChange={(e) => setMood(e.target.value)}
          rows={3}
          placeholder="e.g. A cathedral at dusk, incense in the air, footsteps echoing…"
          className="w-full bg-transparent font-serif text-3xl tracking-tight resize-none outline-none placeholder:text-white/20"
        />
        <div className="flex flex-wrap gap-2 mb-6">
          {MOOD_SUGGESTIONS.map((s) => (
            <button
              type="button"
              key={s}
              data-testid={`mood-suggestion-${s.slice(0,10).replace(/\s/g,'-')}`}
              onClick={() => setMood(s)}
              className="text-xs uppercase tracking-widest text-white/50 hover:text-emerald-400 border border-white/10 hover:border-emerald-500/50 px-3 py-2 transition-all"
            >
              {s}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-4 justify-between">
          <div className="flex items-center gap-3">
            <label className="text-xs uppercase tracking-widest text-white/40">Length</label>
            <select
              data-testid="length-select"
              value={length}
              onChange={(e) => setLength(parseInt(e.target.value))}
              className="bg-black border border-white/10 px-3 py-2 text-sm focus:border-emerald-500 outline-none"
            >
              {[4,6,8].map(n => <option key={n} value={n}>{n} chords</option>)}
            </select>
          </div>
          <button
            type="submit"
            disabled={busy || !mood.trim()}
            data-testid="generate-progression-btn"
            className="inline-flex items-center gap-3 bg-emerald-600 hover:bg-emerald-500 text-black font-semibold uppercase tracking-widest text-sm px-8 py-4 transition-all disabled:opacity-50 shadow-[0_0_20px_rgba(16,185,129,0.25)]"
          >
            <Sparkle size={18} weight={busy ? "regular" : "fill"} className={busy ? "animate-spin" : ""} />
            {busy ? "Composing…" : "Compose"}
          </button>
        </div>
        {error && (
          <div data-testid="generate-error" className="mt-4 text-red-400 text-sm border border-red-500/30 bg-red-500/5 px-4 py-3">
            {error}
          </div>
        )}
      </form>

      {/* RESULT */}
      <AnimatePresence>
        {result && (
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.6, ease: "easeOut" }}
            className="mt-10"
            data-testid="progression-result"
          >
            <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
              <div>
                <div className="uppercase text-xs tracking-[0.3em] text-emerald-400/80 mb-1">Key · {result.key}</div>
                <div className="font-serif text-3xl tracking-tight max-w-2xl">"{result.mood_analysis}"</div>
              </div>
              <div className="flex items-center gap-2">
                <button data-testid="play-full-btn" onClick={playFull} className="border border-white/10 hover:border-emerald-500/60 px-4 py-3 text-xs uppercase tracking-widest inline-flex items-center gap-2 transition-colors">
                  <Play size={14} weight="fill" /> Play all
                </button>
                <button data-testid="download-midi-btn" onClick={downloadMidi} className="border border-white/10 hover:border-emerald-500/60 px-4 py-3 text-xs uppercase tracking-widest inline-flex items-center gap-2 transition-colors">
                  <DownloadSimple size={14} weight="bold" /> MIDI
                </button>
                <button data-testid="save-progression-btn" onClick={save} className={`border ${savedId ? "border-emerald-500 text-emerald-400" : "border-white/10 hover:border-emerald-500/60"} px-4 py-3 text-xs uppercase tracking-widest inline-flex items-center gap-2 transition-colors`}>
                  <FloppyDisk size={14} weight={savedId ? "fill" : "regular"} /> {savedId ? "Saved" : "Save"}
                </button>
              </div>
            </div>

            {/* Chord blocks */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {result.progression.map((c, i) => (
                <motion.button
                  key={i}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.1 * i, duration: 0.4 }}
                  data-testid={`chord-card-${i}`}
                  onClick={() => setActiveChordIdx(i)}
                  className={`text-left p-5 border transition-all ${i === activeChordIdx ? "border-emerald-500/70 chord-active" : "border-white/10 bg-white/[0.02] hover:border-white/25"}`}
                >
                  <div className="uppercase text-[10px] tracking-[0.25em] text-white/40 mb-2">{c.roman}</div>
                  <div className="font-serif text-4xl tracking-tight mb-3">{c.chord_name}</div>
                  <div className="flex flex-wrap gap-1">
                    {c.notes.map((n) => (
                      <span key={n} className="text-[11px] font-mono px-2 py-1 border border-emerald-500/30 text-emerald-300">{n}</span>
                    ))}
                  </div>
                </motion.button>
              ))}
            </div>

            {/* Active chord detail + piano */}
            {activeChord && (
              <div className="mt-10 grid md:grid-cols-12 gap-8 items-start">
                <div className="md:col-span-5">
                  <div className="uppercase text-xs tracking-[0.3em] text-emerald-400/80 mb-3">Now playing</div>
                  <div className="font-serif text-6xl tracking-tighter mb-4" data-testid="active-chord-name">{activeChord.chord_name}</div>
                  <p className="text-white/70 leading-relaxed mb-6">{activeChord.description}</p>

                  <div className="uppercase text-xs tracking-[0.25em] text-white/40 mb-2">Chord tones</div>
                  <div className="flex flex-wrap gap-2 mb-6">
                    {activeChord.notes.map((n) => (
                      <span key={n} className="text-sm font-mono px-3 py-1.5 bg-emerald-500/15 border border-emerald-500/40 text-emerald-300">{n}</span>
                    ))}
                  </div>

                  <div className="uppercase text-xs tracking-[0.25em] text-white/40 mb-2">Freestyle over this chord</div>
                  <div className="flex flex-wrap gap-2 mb-6">
                    {activeChord.freestyle_notes.map((n) => (
                      <span key={n} className="text-sm font-mono px-3 py-1.5 bg-white/5 border border-white/15 text-white/80">{n}</span>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button data-testid="play-chord-btn" onClick={playCurrent} className="border border-emerald-500/50 hover:bg-emerald-500/10 text-emerald-300 px-4 py-3 text-xs uppercase tracking-widest inline-flex items-center gap-2">
                      <Play size={14} weight="fill" /> Play chord
                    </button>
                    <button data-testid="play-arpeggio-btn" onClick={arpFreestyle} className="border border-white/15 hover:border-emerald-500/60 px-4 py-3 text-xs uppercase tracking-widest inline-flex items-center gap-2">
                      <MusicNote size={14} weight="fill" /> Arpeggiate freestyle
                    </button>
                  </div>
                </div>

                <div className="md:col-span-7 overflow-x-auto">
                  <Piano
                    startOctave={3}
                    octaves={3}
                    rootNote={activeChord.notes[0]}
                    highlightedNotes={activeChord.notes}
                    freestyleNotes={activeChord.freestyle_notes.filter(n => !activeChord.notes.includes(n))}
                    size="lg"
                    testIdPrefix="gen-piano-key"
                  />
                  <div className="flex gap-6 mt-6 text-xs uppercase tracking-widest text-white/50">
                    <div className="flex items-center gap-2"><span className="w-3 h-3 bg-yellow-500 inline-block"/> Root</div>
                    <div className="flex items-center gap-2"><span className="w-3 h-3 bg-emerald-500 inline-block"/> Chord tone</div>
                    <div className="flex items-center gap-2"><span className="w-3 h-3 bg-emerald-300/50 inline-block"/> Freestyle note</div>
                  </div>
                </div>
              </div>
            )}

            {result.overall_tips && (
              <div className="mt-10 border-l-2 border-emerald-500 pl-6 max-w-3xl">
                <div className="uppercase text-xs tracking-[0.3em] text-emerald-400/80 mb-2">Playing tips</div>
                <p className="text-white/70 leading-relaxed">{result.overall_tips}</p>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </AppShell>
  );
}
