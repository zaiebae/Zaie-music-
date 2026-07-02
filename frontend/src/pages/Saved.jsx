import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "@/lib/api";
import AppShell from "@/components/AppShell";
import { Trash, Play, MusicNotes, DownloadSimple, Share, Copy } from "@phosphor-icons/react";
import { playChord } from "@/lib/audio";
import { NOTES } from "@/lib/music";
import { toast, Toaster } from "sonner";
import { formatApiError } from "@/lib/music";
import { API_BASE, api as axiosApi } from "@/lib/api";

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

export default function Saved() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      const { data } = await api.get("/favorites");
      setItems(data.items);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const remove = async (id) => {
    try {
      await api.delete(`/favorites/${id}`);
      setItems((s) => s.filter((x) => x.id !== id));
      toast.success("Removed");
    } catch (e) {
      toast.error(formatApiError(e.response?.data?.detail) || "Failed to delete");
    }
  };

  const playProgression = async (item) => {
    for (const c of item.chords) {
      // eslint-disable-next-line no-await-in-loop
      await playChord(pitchesFor(c.notes), "1n");
      // eslint-disable-next-line no-await-in-loop
      await new Promise((r) => setTimeout(r, 1300));
    }
  };

  const downloadMidi = async (item) => {
    try {
      const res = await fetch(`${API_BASE}/midi/export`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name: item.name || "progression",
          key: item.key,
          chords: item.chords,
          tempo_bpm: 90,
        }),
      });
      if (!res.ok) throw new Error();
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${(item.name || "progression").replace(/[^A-Za-z0-9_-]+/g, "_")}.mid`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success("MIDI downloaded");
    } catch {
      toast.error("Could not export MIDI");
    }
  };

  const shareItem = async (item) => {
    try {
      const { data } = await axiosApi.post("/share", { favorite_id: item.id });
      const url = `${window.location.origin}/p/${data.slug}`;
      try { await navigator.clipboard.writeText(url); } catch {}
      toast.success("Link copied — " + url, { duration: 6000 });
    } catch (e) {
      toast.error(formatApiError(e.response?.data?.detail) || "Could not create share link");
    }
  };

  return (
    <AppShell>
      <Toaster theme="dark" position="top-center" />
      <div className="mb-10">
        <div className="uppercase text-xs tracking-[0.35em] text-emerald-400/80 mb-3">Your library</div>
        <h1 className="font-serif text-5xl sm:text-6xl tracking-tighter">Saved progressions</h1>
      </div>

      {loading ? (
        <div className="text-white/40 font-serif text-2xl">Loading…</div>
      ) : items.length === 0 ? (
        <div className="border border-white/10 p-12 text-center">
          <MusicNotes size={40} weight="duotone" className="text-emerald-400 mx-auto mb-4" />
          <div className="font-serif text-3xl tracking-tight mb-2">Nothing here yet.</div>
          <div className="text-white/50 mb-6">Generate a progression and hit save — it will live here forever.</div>
          <Link to="/generate" data-testid="empty-generate-cta" className="inline-block bg-emerald-600 hover:bg-emerald-500 text-black uppercase tracking-widest text-sm font-semibold px-6 py-3">
            Compose one now
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((item) => (
            <div key={item.id} data-testid={`saved-item-${item.id}`} className="border border-white/[0.08] bg-white/[0.02] p-6 hover:border-emerald-500/30 transition-colors">
              <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
                <div>
                  <div className="uppercase text-xs tracking-[0.3em] text-emerald-400/80 mb-1">{item.key}</div>
                  <div className="font-serif text-2xl">"{item.name}"</div>
                </div>
                <div className="flex gap-2 flex-wrap">
                  <button data-testid={`saved-play-${item.id}`} onClick={() => playProgression(item)} className="border border-white/15 hover:border-emerald-500/60 px-4 py-2 text-xs uppercase tracking-widest inline-flex items-center gap-2">
                    <Play size={12} weight="fill" /> Play
                  </button>
                  <button data-testid={`saved-midi-${item.id}`} onClick={() => downloadMidi(item)} className="border border-white/15 hover:border-emerald-500/60 px-4 py-2 text-xs uppercase tracking-widest inline-flex items-center gap-2">
                    <DownloadSimple size={12} weight="bold" /> MIDI
                  </button>
                  <button data-testid={`saved-share-${item.id}`} onClick={() => shareItem(item)} className="border border-white/15 hover:border-emerald-500/60 px-4 py-2 text-xs uppercase tracking-widest inline-flex items-center gap-2">
                    <Share size={12} weight="fill" /> Share
                  </button>
                  <button data-testid={`saved-delete-${item.id}`} onClick={() => remove(item.id)} className="border border-white/15 hover:border-red-500/60 hover:text-red-400 px-4 py-2 text-xs uppercase tracking-widest inline-flex items-center gap-2">
                    <Trash size={12} /> Delete
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {item.chords.map((c, i) => (
                  <span key={i} className="px-3 py-1.5 text-sm font-mono border border-emerald-500/40 text-emerald-300 bg-emerald-500/5">
                    <span className="text-emerald-500/60 mr-2">{c.roman}</span>{c.chord_name}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </AppShell>
  );
}
