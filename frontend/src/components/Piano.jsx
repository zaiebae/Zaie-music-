import React, { useMemo } from "react";
import { NOTES, isBlack, normalize } from "@/lib/music";
import { playNote } from "@/lib/audio";
import { useMidi } from "@/contexts/MidiContext";

/**
 * Interactive piano keyboard.
 * Props:
 *  - startOctave (default 3), octaves (default 2)
 *  - highlightedNotes: string[] of note names (no octave) — shown emerald bright
 *  - freestyleNotes: string[] of note names — shown pale emerald
 *  - rootNote: single note name to highlight as root (amber)
 *  - onKeyPress: (pitch) => void
 */
export default function Piano({
  startOctave = 3,
  octaves = 2,
  highlightedNotes = [],
  freestyleNotes = [],
  rootNote = null,
  onKeyPress,
  size = "md",
  testIdPrefix = "piano-key",
}) {
  const highlighted = useMemo(() => new Set(highlightedNotes.map(normalize)), [highlightedNotes]);
  const freestyle = useMemo(() => new Set(freestyleNotes.map(normalize)), [freestyleNotes]);
  const root = rootNote ? normalize(rootNote) : null;
  const { activeNoteNames } = useMidi();

  // Build white keys list across octaves; place black keys absolutely on top
  const whiteKeys = [];
  const blackKeys = [];
  const whitePerOctave = ["C","D","E","F","G","A","B"];
  const blackAfter = { C: "C#", D: "D#", F: "F#", G: "G#", A: "A#" };

  for (let o = startOctave; o < startOctave + octaves; o++) {
    whitePerOctave.forEach((w) => {
      whiteKeys.push({ note: w, octave: o });
      if (blackAfter[w]) blackKeys.push({ note: blackAfter[w], octave: o, afterWhite: whiteKeys.length - 1 });
    });
  }

  const sizes = {
    sm: { h: "h-28", wKey: "w-8", bKey: "w-5 h-16" },
    md: { h: "h-40", wKey: "w-12", bKey: "w-8 h-24" },
    lg: { h: "h-56", wKey: "w-16", bKey: "w-10 h-32" },
  };
  const S = sizes[size] || sizes.md;

  const keyClass = (note) => {
    const n = normalize(note);
    const classes = [];
    if (n === root) classes.push("root");
    if (highlighted.has(n)) classes.push("highlight");
    else if (freestyle.has(n)) classes.push("freestyle");
    if (activeNoteNames.has(n)) classes.push("midi-live");
    return classes.join(" ");
  };

  const handlePress = (note, octave) => {
    const pitch = `${normalize(note)}${octave}`;
    playNote(pitch);
    onKeyPress?.(pitch);
  };

  return (
    <div className="relative inline-flex select-none" data-testid="piano-widget">
      <div className={`relative flex ${S.h}`}>
        {whiteKeys.map((k, i) => (
          <button
            key={`w-${k.note}-${k.octave}`}
            className={`piano-white ${S.wKey} ${S.h} ${keyClass(k.note)}`}
            data-testid={`${testIdPrefix}-${k.note}${k.octave}`}
            onClick={() => handlePress(k.note, k.octave)}
            aria-label={`${k.note}${k.octave}`}
          >
            <span className="absolute bottom-2 left-1/2 -translate-x-1/2 text-[10px] uppercase tracking-widest opacity-60 pointer-events-none">
              {k.note}
            </span>
          </button>
        ))}
        {blackKeys.map((k) => {
          // Position each black key over the boundary between its "afterWhite" and the next white
          const leftPct = ((k.afterWhite + 1) / whiteKeys.length) * 100;
          return (
            <button
              key={`b-${k.note}-${k.octave}`}
              className={`piano-black ${S.bKey} ${keyClass(k.note)}`}
              data-testid={`${testIdPrefix}-${k.note.replace('#','sharp')}${k.octave}`}
              style={{ left: `calc(${leftPct}% - ${S.bKey.includes('w-5') ? '10px' : S.bKey.includes('w-8') ? '16px' : '20px'})` }}
              onClick={() => handlePress(k.note, k.octave)}
              aria-label={`${k.note}${k.octave}`}
            >
              <span className="absolute bottom-1 left-1/2 -translate-x-1/2 text-[9px] uppercase tracking-widest opacity-40 pointer-events-none">
                {k.note}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
