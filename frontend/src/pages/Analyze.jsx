import React, { useMemo, useRef, useState } from "react";
import AppShell from "@/components/AppShell";
import Piano from "@/components/Piano";
import { API_BASE } from "@/lib/api";
import { NOTES } from "@/lib/music";
import { playChord } from "@/lib/audio";
import { toast, Toaster } from "sonner";
import { UploadSimple, Waveform, Play, MusicNotes, ArrowClockwise, Sparkle, FloppyDisk } from "@phosphor-icons/react";
import { api } from "@/lib/api";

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

function fmtTime(s) {
  if (s == null) return "0:00";
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, "0")}`;
}

export default function Analyze() {
  const [file, setFile] = useState(null);
  const [status, setStatus] = useState("idle"); // idle | uploading | analyzing | done | error
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);
  const [dragOver, setDragOver] = useState(false);
  const [refined, setRefined] = useState(null);
  const [refining, setRefining] = useState(false);
  const [view, setView] = useState("raw"); // 'raw' | 'refined'
  const [savedId, setSavedId] = useState(null);
  const fileInputRef = useRef(null);

  const totalDur = result?.duration_sec || 1;
  const displayedChords = view === "refined" && refined ? refined.progression : (result?.chords || []);
  const activeChord = displayedChords[activeIdx];
  const displayedKey = view === "refined" && refined ? refined.key : result?.key;

  const analyze = async (f) => {
    setStatus("uploading");
    setError("");
    setResult(null);
    setRefined(null);
    setView("raw");
    setSavedId(null);
    setActiveIdx(0);
    try {
      const fd = new FormData();
      fd.append("file", f);
      setStatus("analyzing");
      const res = await fetch(`${API_BASE}/analyze/audio`, {
        method: "POST",
        credentials: "include",
        body: fd,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || `Server returned ${res.status}`);
      }
      const data = await res.json();
      setResult(data);
      setStatus("done");
      toast.success(`Detected ${data.num_segments} chord changes`);
    } catch (e) {
      setError(e.message || "Analysis failed");
      setStatus("error");
    }
  };

  const refineWithAI = async () => {
    if (!result || refining) return;
    setRefining(true);
    try {
      const { data } = await api.post("/analyze/refine", {
        key: result.key,
        tempo_bpm: result.tempo_bpm,
        duration_sec: result.duration_sec,
        chords: result.chords,
      });
      setRefined(data);
      setView("refined");
      setActiveIdx(0);
      toast.success("Refined by AI");
    } catch (e) {
      toast.error(e.response?.data?.detail || "Refinement failed");
    } finally {
      setRefining(false);
    }
  };

  const saveRefined = async () => {
    if (!refined) return;
    try {
      const payload = {
        name: `From ${result?.filename || "upload"}`,
        mood: `Detected & refined — original key ${result?.key}`,
        key: refined.key,
        chords: refined.progression.map(c => ({
          roman: c.roman,
          chord_name: c.chord_name,
          notes: c.notes,
          freestyle_notes: c.freestyle_notes,
          description: "",
        })),
        overall_tips: refined.refinement_notes,
      };
      const { data } = await api.post("/favorites", payload);
      setSavedId(data.id);
      toast.success("Saved to your library");
    } catch (e) {
      toast.error(e.response?.data?.detail || "Could not save");
    }
  };

  const onFileChosen = (f) => {
    if (!f) return;
    if (f.size > 30 * 1024 * 1024) {
      toast.error("File too large — 30 MB max");
      return;
    }
    setFile(f);
    analyze(f);
  };

  const reset = () => {
    setFile(null);
    setResult(null);
    setError("");
    setStatus("idle");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const playSegment = async (seg) => {
    await playChord(pitchesFor(seg.notes), "1n");
  };

  const playAll = async () => {
    const chords = view === "refined" && refined ? refined.progression : result?.chords;
    if (!chords) return;
    for (let i = 0; i < chords.length; i++) {
      const seg = chords[i];
      setActiveIdx(i);
      // eslint-disable-next-line no-await-in-loop
      await playChord(pitchesFor(seg.notes), "1n");
      const dur = ((seg.end ?? 0) - (seg.start ?? 0)) || 2;
      // eslint-disable-next-line no-await-in-loop
      await new Promise((r) => setTimeout(r, Math.min(dur * 1000, 2000)));
    }
  };

  const segmentColors = useMemo(() => {
    const chords = view === "refined" && refined ? refined.progression : result?.chords;
    if (!chords) return {};
    const map = {};
    let i = 0;
    chords.forEach((c) => {
      if (!(c.chord_name in map)) { map[c.chord_name] = i; i += 1; }
    });
    return map;
  }, [result, refined, view]);

  return (
    <AppShell>
      <Toaster theme="dark" position="top-center" />
      <div className="mb-8">
        <div className="uppercase text-xs tracking-[0.35em] text-emerald-400/80 mb-3">Analyzer</div>
        <h1 className="font-serif text-5xl sm:text-6xl tracking-tighter">Drop a song. Get the chords.</h1>
        <p className="text-white/50 mt-3 max-w-2xl">
          Upload an audio file — Nocturne listens, detects the key, and lays out the chord progression on the piano.
          Works best with real recordings (piano, guitar, band mixes). Up to 30 MB, 5 minutes.
        </p>
      </div>

      {status === "idle" || status === "error" ? (
        <div
          data-testid="upload-dropzone"
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            const f = e.dataTransfer.files?.[0];
            onFileChosen(f);
          }}
          onClick={() => fileInputRef.current?.click()}
          className={`cursor-pointer border-2 border-dashed p-16 text-center transition-all ${
            dragOver ? "border-emerald-500 bg-emerald-500/5" : "border-white/15 hover:border-emerald-500/60 hover:bg-white/[0.02]"
          }`}
        >
          <UploadSimple size={44} weight="duotone" className="text-emerald-400 mx-auto mb-4" />
          <div className="font-serif text-3xl tracking-tight mb-2">Drop an audio file here</div>
          <div className="text-white/50 text-sm mb-6">or click to browse — mp3, wav, m4a, ogg, flac (max 30 MB)</div>
          <input
            ref={fileInputRef}
            data-testid="upload-file-input"
            type="file"
            accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac,.aac,.aiff"
            hidden
            onChange={(e) => onFileChosen(e.target.files?.[0])}
          />
          <button
            data-testid="upload-browse-btn"
            className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-black font-semibold uppercase tracking-widest text-xs px-6 py-3"
          >
            <UploadSimple size={14} weight="bold" /> Choose file
          </button>
          {error && (
            <div data-testid="analyze-error" className="mt-6 text-red-400 text-sm">{error}</div>
          )}
        </div>
      ) : null}

      {(status === "uploading" || status === "analyzing") && (
        <div className="border border-emerald-500/40 bg-emerald-500/5 p-12 text-center" data-testid="analyzing-panel">
          <Waveform size={40} weight="duotone" className="text-emerald-400 mx-auto mb-4 animate-pulse" />
          <div className="font-serif text-3xl tracking-tight mb-2">
            {status === "uploading" ? "Uploading…" : "Listening for chords…"}
          </div>
          <div className="text-white/50 text-sm">{file?.name}</div>
          <div className="text-white/40 text-xs mt-4 uppercase tracking-widest">This can take 10–40s for longer songs</div>
        </div>
      )}

      {status === "done" && result && (
        <div data-testid="analyze-result">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
            <div>
              <div className="uppercase text-xs tracking-[0.3em] text-emerald-400/80 mb-1">
                {view === "refined" ? "Refined by Nocturne AI" : "Detected"}
              </div>
              <div className="font-serif text-4xl tracking-tighter">
                <span data-testid="detected-key">{displayedKey}</span>
                <span className="text-white/40"> · </span>
                <span data-testid="detected-tempo" className="text-emerald-400">{result.tempo_bpm} bpm</span>
                <span className="text-white/40"> · </span>
                <span className="text-white/70">{fmtTime(result.duration_sec)}</span>
              </div>
              <div className="text-white/50 text-sm mt-1">
                {view === "refined"
                  ? <>{refined?.progression?.length} refined chords · <span className="italic">{result.filename}</span></>
                  : <>{result.num_segments} chord changes in <span className="italic">{result.filename}</span></>}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {!refined ? (
                <button
                  data-testid="refine-with-ai-btn"
                  onClick={refineWithAI}
                  disabled={refining}
                  className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-black font-semibold uppercase tracking-widest text-xs px-4 py-2 disabled:opacity-60"
                >
                  <Sparkle size={12} weight={refining ? "regular" : "fill"} className={refining ? "animate-spin" : ""} />
                  {refining ? "Refining…" : "Refine with AI"}
                </button>
              ) : (
                <>
                  <div className="inline-flex border border-white/10" data-testid="view-toggle">
                    <button
                      data-testid="view-raw"
                      onClick={() => { setView("raw"); setActiveIdx(0); }}
                      className={`px-3 py-2 text-xs uppercase tracking-widest ${view === "raw" ? "bg-emerald-600 text-black" : "text-white/60 hover:text-white"}`}
                    >Raw</button>
                    <button
                      data-testid="view-refined"
                      onClick={() => { setView("refined"); setActiveIdx(0); }}
                      className={`px-3 py-2 text-xs uppercase tracking-widest ${view === "refined" ? "bg-emerald-600 text-black" : "text-white/60 hover:text-white"}`}
                    >Refined</button>
                  </div>
                  {view === "refined" && (
                    <button
                      data-testid="save-refined-btn"
                      onClick={saveRefined}
                      className={`border px-4 py-2 text-xs uppercase tracking-widest inline-flex items-center gap-2 ${savedId ? "border-emerald-500 text-emerald-400" : "border-white/10 hover:border-emerald-500/60"}`}
                    >
                      <FloppyDisk size={12} weight={savedId ? "fill" : "regular"} /> {savedId ? "Saved" : "Save"}
                    </button>
                  )}
                </>
              )}
              <button data-testid="analyze-play-all" onClick={playAll} className="border border-white/10 hover:border-emerald-500/60 px-4 py-2 text-xs uppercase tracking-widest inline-flex items-center gap-2">
                <Play size={12} weight="fill" /> Play all
              </button>
              <button data-testid="analyze-reset" onClick={reset} className="border border-white/10 hover:border-emerald-500/60 px-4 py-2 text-xs uppercase tracking-widest inline-flex items-center gap-2">
                <ArrowClockwise size={12} /> New file
              </button>
            </div>
          </div>

          {/* Refinement notes banner */}
          {view === "refined" && refined?.refinement_notes && (
            <div className="mb-6 border-l-2 border-emerald-500 pl-6 max-w-4xl" data-testid="refinement-notes">
              <div className="uppercase text-xs tracking-[0.3em] text-emerald-400/80 mb-1 flex items-center gap-2">
                <Sparkle size={12} weight="fill" /> What the AI changed
              </div>
              <p className="text-white/70 leading-relaxed text-sm">{refined.refinement_notes}</p>
              {refined.confidence && (
                <div className="mt-2 text-[10px] uppercase tracking-widest text-white/40">Confidence · <span className={refined.confidence === "high" ? "text-emerald-400" : refined.confidence === "low" ? "text-red-400/80" : "text-yellow-400"}>{refined.confidence}</span></div>
              )}
            </div>
          )}

          {/* Timeline strip */}
          <div className="mb-2 flex items-center justify-between text-[10px] uppercase tracking-widest text-white/40">
            <span>0:00</span><span>{view === "refined" ? "refined progression" : "timeline"}</span><span>{fmtTime(totalDur)}</span>
          </div>
          <div className="relative h-24 border border-white/10 bg-white/[0.02] mb-6 flex overflow-hidden" data-testid="chord-timeline">
            {displayedChords.map((seg, i) => {
              const segStart = seg.start ?? 0;
              const segEnd = seg.end ?? (segStart + (seg.duration || 1));
              const segDur = Math.max(0.1, segEnd - segStart);
              const widthPct = Math.max(2, (segDur / totalDur) * 100);
              const isActive = i === activeIdx;
              const bandIdx = segmentColors[seg.chord_name] || 0;
              const bandOpacity = 0.08 + (bandIdx % 5) * 0.05;
              return (
                <button
                  key={i}
                  data-testid={`timeline-seg-${i}`}
                  onClick={() => { setActiveIdx(i); playSegment(seg); }}
                  className={`relative h-full flex flex-col items-center justify-center border-r border-white/10 last:border-r-0 transition-all overflow-hidden ${isActive ? "bg-emerald-500/25" : "hover:bg-white/[0.05]"}`}
                  style={{ width: `${widthPct}%`, backgroundColor: isActive ? undefined : `rgba(16,185,129,${bandOpacity})` }}
                  title={`${seg.chord_name} · ${fmtTime(segStart)}–${fmtTime(segEnd)}`}
                >
                  {seg.roman && view === "refined" && (
                    <div className="text-[9px] uppercase tracking-widest text-emerald-500/70 font-mono">{seg.roman}</div>
                  )}
                  <div className={`font-serif text-lg leading-none ${isActive ? "text-emerald-300" : "text-white/80"}`}>{seg.chord_name}</div>
                  <div className="text-[9px] uppercase tracking-widest text-white/50 mt-1">{segDur.toFixed(1)}s</div>
                </button>
              );
            })}
          </div>

          {/* Active chord detail + piano */}
          {activeChord && (
            <div className="grid md:grid-cols-12 gap-8 items-start">
              <div className="md:col-span-5">
                <div className="uppercase text-xs tracking-[0.3em] text-emerald-400/80 mb-2">
                  {view === "refined" && activeChord.roman ? `Now viewing · ${activeChord.roman}` : "Now viewing"}
                </div>
                <div className="font-serif text-6xl tracking-tighter mb-4" data-testid="active-seg-name">{activeChord.chord_name}</div>
                <div className="text-white/50 text-sm mb-4">
                  {activeChord.start != null && activeChord.end != null && (
                    <>
                      <span className="font-mono">{fmtTime(activeChord.start)} → {fmtTime(activeChord.end)}</span>
                      <span className="mx-2">·</span>
                      <span>{((activeChord.end - activeChord.start) || 0).toFixed(2)} seconds</span>
                    </>
                  )}
                </div>
                <div className="uppercase text-xs tracking-[0.25em] text-white/40 mb-2">Chord tones</div>
                <div className="flex flex-wrap gap-2 mb-4">
                  {activeChord.notes.map((n, i) => (
                    <span key={`tone-${i}-${n}`} className="text-sm font-mono px-3 py-1.5 bg-emerald-500/15 border border-emerald-500/40 text-emerald-300">{n}</span>
                  ))}
                </div>
                {view === "refined" && activeChord.freestyle_notes && (
                  <>
                    <div className="uppercase text-xs tracking-[0.25em] text-white/40 mb-2">Freestyle over this chord</div>
                    <div className="flex flex-wrap gap-2 mb-4">
                      {activeChord.freestyle_notes.map((n, i) => (
                        <span key={`fs-${i}-${n}`} className="text-sm font-mono px-3 py-1.5 bg-white/5 border border-white/15 text-white/80">{n}</span>
                      ))}
                    </div>
                  </>
                )}
                <button data-testid="play-seg-btn" onClick={() => playSegment(activeChord)} className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-black font-semibold uppercase tracking-widest text-xs px-6 py-3">
                  <Play size={14} weight="fill" /> Play chord
                </button>
              </div>
              <div className="md:col-span-7 overflow-x-auto">
                <Piano
                  startOctave={3}
                  octaves={3}
                  rootNote={activeChord.notes[0]}
                  highlightedNotes={activeChord.notes}
                  freestyleNotes={view === "refined" && activeChord.freestyle_notes ? activeChord.freestyle_notes.filter(n => !activeChord.notes.includes(n)) : []}
                  size="lg"
                  testIdPrefix="analyze-piano"
                />
              </div>
            </div>
          )}

          {/* Chord chips list */}
          <div className="mt-10">
            <div className="uppercase text-xs tracking-[0.3em] text-emerald-400/80 mb-4">Full progression</div>
            <div className="flex flex-wrap gap-2">
              {displayedChords.map((c, i) => (
                <button
                  key={i}
                  data-testid={`analyze-chip-${i}`}
                  onClick={() => { setActiveIdx(i); playSegment(c); }}
                  className={`px-3 py-2 border transition-all min-w-[70px] ${i === activeIdx ? "border-emerald-500 chord-active" : "border-white/10 hover:border-emerald-500/60 bg-white/[0.02]"}`}
                >
                  {c.roman && view === "refined" && (
                    <div className="text-[9px] uppercase tracking-widest text-emerald-500/70 font-mono">{c.roman}</div>
                  )}
                  <div className="text-[10px] uppercase tracking-widest text-white/40 font-mono">{c.start != null ? fmtTime(c.start) : ""}</div>
                  <div className="font-serif text-lg leading-tight text-emerald-200">{c.chord_name}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Tips */}
          <div className="mt-10 border-l-2 border-emerald-500 pl-6 max-w-3xl text-sm text-white/60">
            <div className="uppercase text-xs tracking-[0.3em] text-emerald-400/80 mb-2 flex items-center gap-2">
              <MusicNotes size={14} weight="duotone" /> How this works
            </div>
            Nocturne extracts beat-synced chroma features from your audio and matches each beat against 24 major/minor triad templates.
            Works best on clear recordings — piano solos, singer-songwriter tracks, and bands mixed with prominent harmony.
            Dense, distorted, or purely percussive audio may confuse the detector.
          </div>
        </div>
      )}
    </AppShell>
  );
}
