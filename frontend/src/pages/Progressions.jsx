import React, { useEffect, useState } from "react";
import { api } from "@/lib/api";
import AppShell from "@/components/AppShell";

export default function Progressions() {
  const [items, setItems] = useState([]);

  useEffect(() => {
    api.get("/music/progressions").then(({ data }) => setItems(data.progressions));
  }, []);

  return (
    <AppShell>
      <div className="mb-10">
        <div className="uppercase text-xs tracking-[0.35em] text-emerald-400/80 mb-3">Reference</div>
        <h1 className="font-serif text-5xl sm:text-6xl tracking-tighter">Iconic Progressions</h1>
        <p className="text-white/50 mt-3 max-w-2xl">
          The patterns behind pop, jazz, blues, and classical. Roman numerals describe the function — swap the key and the same progression fits any song.
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        {items.map((p) => (
          <div key={p.id} data-testid={`prog-card-${p.id}`} className="border border-white/[0.08] bg-white/[0.02] backdrop-blur-xl p-6 hover:border-emerald-500/30 transition-colors">
            <div className="flex items-baseline justify-between mb-2 gap-3">
              <div className="font-serif text-3xl tracking-tight">{p.name}</div>
              <div className="text-xs uppercase tracking-widest text-emerald-400">{p.genre}</div>
            </div>
            <div className="text-white/60 text-sm mb-5">{p.description}</div>
            <div className="flex flex-wrap gap-2 mb-4">
              {p.roman.map((r, i) => (
                <span key={i} className="font-mono text-sm px-3 py-1.5 border border-emerald-500/40 text-emerald-300 bg-emerald-500/5">
                  {r}
                </span>
              ))}
            </div>
            <div className="text-xs text-white/40 uppercase tracking-widest mb-1">Sounds like</div>
            <div className="text-sm text-white/70 italic">{p.example_songs}</div>
          </div>
        ))}
      </div>
    </AppShell>
  );
}
