import React from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useMidi } from "@/contexts/MidiContext";
import { SignOut, User as UserIcon, MusicNotes, Waveform } from "@phosphor-icons/react";

const navItems = [
  { to: "/generate", label: "Generate", testId: "nav-generate" },
  { to: "/analyze", label: "Analyze", testId: "nav-analyze" },
  { to: "/key", label: "Key", testId: "nav-key" },
  { to: "/scales", label: "Scales", testId: "nav-scales" },
  { to: "/chords", label: "Chords", testId: "nav-chords" },
  { to: "/progressions", label: "Progressions", testId: "nav-progressions" },
  { to: "/ear-training", label: "Ear", testId: "nav-ear" },
  { to: "/saved", label: "Saved", testId: "nav-saved" },
];

export default function AppShell({ children }) {
  const { user, logout } = useAuth();
  const { supported, connected, inputs, enabled, setEnabled } = useMidi();
  const navigate = useNavigate();
  const midiTitle = !supported
    ? "WebMIDI not supported in this browser"
    : !connected
      ? "No MIDI keyboard detected — plug in and refresh"
      : `Connected: ${inputs.join(", ")}${enabled ? "" : " (muted)"}`;

  return (
    <div className="min-h-screen relative grain">
      <header className="sticky top-0 z-40 backdrop-blur-2xl bg-black/60 border-b border-white/[0.06]">
        <div className="max-w-7xl mx-auto px-6 md:px-10 h-16 flex items-center justify-between">
          <Link to="/generate" className="flex items-center gap-3 group" data-testid="brand-link">
            <MusicNotes size={22} weight="duotone" className="text-emerald-400 group-hover:text-emerald-300 transition-colors" />
            <span className="font-serif text-2xl tracking-tight">Nocturne</span>
          </Link>
          <nav className="hidden md:flex items-center gap-1">
            {navItems.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                data-testid={n.testId}
                className={({ isActive }) =>
                  `px-4 py-2 text-sm tracking-wide uppercase font-medium transition-colors ${
                    isActive ? "text-emerald-400" : "text-white/60 hover:text-white"
                  }`
                }
              >
                {n.label}
              </NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-3">
            {supported && (
              <button
                data-testid="midi-status-btn"
                title={midiTitle}
                onClick={() => setEnabled(!enabled)}
                className={`hidden sm:flex items-center gap-2 px-3 py-1.5 border text-xs uppercase tracking-widest transition-colors ${
                  connected && enabled
                    ? "border-sky-400/60 text-sky-300 bg-sky-500/10"
                    : connected
                      ? "border-white/20 text-white/50"
                      : "border-white/10 text-white/30"
                }`}
              >
                <Waveform size={14} weight={connected && enabled ? "fill" : "regular"} />
                MIDI {connected ? (enabled ? "ON" : "MUTED") : "OFF"}
              </button>
            )}
            {user?.picture ? (
              <img src={user.picture} alt="" className="w-8 h-8 rounded-full border border-white/10" />
            ) : (
              <div className="w-8 h-8 rounded-full bg-emerald-950 border border-emerald-500/30 flex items-center justify-center">
                <UserIcon size={16} className="text-emerald-400" />
              </div>
            )}
            <span className="hidden sm:inline text-sm text-white/70 max-w-[140px] truncate" data-testid="header-user-name">
              {user?.name || user?.email}
            </span>
            <button
              data-testid="logout-btn"
              onClick={async () => { await logout(); navigate("/login"); }}
              className="p-2 text-white/50 hover:text-emerald-400 transition-colors"
              aria-label="Sign out"
            >
              <SignOut size={18} />
            </button>
          </div>
        </div>
        {/* mobile nav */}
        <nav className="md:hidden flex overflow-x-auto border-t border-white/[0.06] px-6 py-2 gap-4">
          {navItems.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              className={({ isActive }) =>
                `text-xs uppercase tracking-wider whitespace-nowrap ${isActive ? "text-emerald-400" : "text-white/50"}`
              }
            >
              {n.label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="max-w-7xl mx-auto px-6 md:px-10 py-10">{children}</main>
      <footer className="max-w-7xl mx-auto px-6 md:px-10 py-10 mt-10 border-t border-white/[0.05] text-xs text-white/30 tracking-wider uppercase">
        Nocturne · An AI companion for pianists · Play what you feel
      </footer>
    </div>
  );
}
