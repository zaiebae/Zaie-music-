import React, { useEffect, useState } from "react";
import { api } from "@/lib/api";
import AppShell from "@/components/AppShell";
import { playChord, playNote } from "@/lib/audio";
import { NOTES } from "@/lib/music";
import { Play, ArrowsClockwise, CheckCircle, XCircle } from "@phosphor-icons/react";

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

const MODES = [
  { id: "note", label: "Guess the note", desc: "Hear one note. Name it." },
  { id: "quality", label: "Chord quality", desc: "Hear a chord. Major, minor, dim…?" },
  { id: "chord", label: "Full chord", desc: "Hear a chord. Name the root AND the quality." },
];

export default function EarTraining() {
  const [mode, setMode] = useState("note");
  const [difficulty, setDifficulty] = useState("easy");
  const [prompt, setPrompt] = useState(null);
  const [selected, setSelected] = useState(null);
  const [score, setScore] = useState({ right: 0, total: 0 });

  const playPrompt = (p) => {
    if (!p) return;
    if (p.mode === "note") {
      playNote(`${p.notes[0]}4`, "1n");
    } else {
      playChord(pitchesFor(p.notes), "1n");
    }
  };

  const load = async () => {
    setSelected(null);
    const { data } = await api.get(`/ear-training/prompt?mode=${mode}&difficulty=${difficulty}`);
    setPrompt(data);
    setTimeout(() => playPrompt(data), 200);
  };

  useEffect(() => {
    setScore({ right: 0, total: 0 });
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, difficulty]);

  const answer = (id) => {
    if (selected) return;
    setSelected(id);
    setScore((s) => ({
      right: s.right + (id === prompt.answer ? 1 : 0),
      total: s.total + 1,
    }));
  };

  return (
    <AppShell>
      <div className="mb-8">
        <div className="uppercase text-xs tracking-[0.35em] text-emerald-400/80 mb-3">Ear training</div>
        <h1 className="font-serif text-5xl sm:text-6xl tracking-tighter">Train your ear.</h1>
        <p className="text-white/50 mt-3 max-w-2xl">Guess notes, chord qualities, or full chord names — Nocturne plays, you identify.</p>
      </div>

      {/* Mode selector */}
      <div className="grid md:grid-cols-3 gap-3 mb-6">
        {MODES.map(m => (
          <button
            key={m.id}
            data-testid={`ear-mode-${m.id}`}
            onClick={() => setMode(m.id)}
            className={`text-left p-5 border transition-all ${mode === m.id ? "border-emerald-500/70 chord-active bg-emerald-500/[0.04]" : "border-white/10 bg-white/[0.02] hover:border-white/30"}`}
          >
            <div className="font-serif text-2xl mb-1">{m.label}</div>
            <div className="text-sm text-white/50">{m.desc}</div>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div className="flex items-center gap-2 border border-white/10">
          {["easy","medium","hard"].map(d => (
            <button
              key={d}
              data-testid={`ear-diff-${d}`}
              onClick={() => setDifficulty(d)}
              className={`px-5 py-2 text-xs uppercase tracking-widest transition-colors ${difficulty === d ? "bg-emerald-600 text-black" : "text-white/60 hover:text-white"}`}
            >
              {d}
            </button>
          ))}
        </div>
        <div className="text-sm text-white/60">
          Score: <span className="text-emerald-400 font-mono" data-testid="ear-score">{score.right} / {score.total}</span>
        </div>
      </div>

      {prompt && (
        <div className="border border-white/[0.08] bg-white/[0.02] backdrop-blur-xl p-10 text-center">
          <div className="uppercase text-xs tracking-[0.3em] text-emerald-400/80 mb-4">Now playing</div>
          <div className="font-serif text-7xl tracking-tighter mb-8" data-testid="ear-prompt-display">
            {selected ? prompt.display : "?"}
          </div>
          <div className="flex justify-center gap-3 mb-10 flex-wrap">
            <button data-testid="ear-replay-btn" onClick={() => playPrompt(prompt)} className="inline-flex items-center gap-2 border border-white/15 hover:border-emerald-500/60 px-6 py-3 text-xs uppercase tracking-widest">
              <Play size={14} weight="fill" /> Replay
            </button>
            <button data-testid="ear-next-btn" onClick={load} className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-black font-semibold uppercase tracking-widest text-xs px-6 py-3">
              <ArrowsClockwise size={14} weight="bold" /> Next
            </button>
          </div>
          <div className={`grid gap-3 ${prompt.options.length > 4 ? "grid-cols-3 md:grid-cols-6" : "grid-cols-2 md:grid-cols-4"}`}>
            {prompt.options.map((opt) => {
              const isCorrect = selected && opt.id === prompt.answer;
              const isWrongPick = selected === opt.id && opt.id !== prompt.answer;
              return (
                <button
                  key={opt.id}
                  data-testid={`ear-option-${opt.id}`}
                  disabled={!!selected}
                  onClick={() => answer(opt.id)}
                  className={`p-5 border transition-all font-serif text-2xl relative ${
                    isCorrect ? "border-emerald-500 bg-emerald-500/10 text-emerald-300" :
                    isWrongPick ? "border-red-500/60 bg-red-500/10 text-red-400" :
                    selected ? "border-white/10 text-white/40" :
                    "border-white/15 hover:border-emerald-500/60"
                  }`}
                >
                  {opt.label}
                  {isCorrect && <CheckCircle className="absolute top-2 right-2" size={20} weight="fill" />}
                  {isWrongPick && <XCircle className="absolute top-2 right-2" size={20} weight="fill" />}
                </button>
              );
            })}
          </div>
          {selected && (
            <div className="mt-8 text-white/60">
              {selected === prompt.answer
                ? <span className="text-emerald-400">Correct — <span className="font-mono">{prompt.display}</span>{prompt.notes.length > 1 ? ` · ${prompt.notes.join(" · ")}` : ""}</span>
                : <span className="text-red-400/80">Not quite. The answer was <span className="font-mono">{prompt.display}</span>{prompt.notes.length > 1 ? ` · ${prompt.notes.join(" · ")}` : ""}</span>}
            </div>
          )}
        </div>
      )}
    </AppShell>
  );
}
