import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { formatApiError } from "@/lib/music";
import { GoogleLogo, MusicNotes, ArrowRight } from "@phosphor-icons/react";

const VELVET = "https://images.unsplash.com/photo-1697382950743-4ad0301d49eb?auto=format&fit=crop&w=1600&q=80";

export default function Register() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const { setUser } = useAuth();

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const { data } = await api.post("/auth/register", { email, password, name });
      setUser(data);
      navigate("/generate", { replace: true });
    } catch (err) {
      setError(formatApiError(err.response?.data?.detail) || err.message);
    } finally {
      setBusy(false);
    }
  };

  const googleSignup = () => {
    // REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
    const redirectUrl = window.location.origin + "/generate";
    window.location.href = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
  };

  return (
    <div className="min-h-screen grid md:grid-cols-2 relative">
      <div className="flex flex-col justify-center px-8 md:px-16 py-12">
        <Link to="/" className="flex items-center gap-3 mb-16" data-testid="register-brand">
          <MusicNotes size={22} weight="duotone" className="text-emerald-400" />
          <span className="font-serif text-2xl tracking-tight">Nocturne</span>
        </Link>

        <div className="max-w-md w-full">
          <div className="uppercase text-xs tracking-[0.3em] text-emerald-400/80 mb-4">Create account</div>
          <h1 className="font-serif text-5xl tracking-tighter mb-3">Begin.</h1>
          <p className="text-white/50 mb-10">Ten seconds. No card required.</p>

          <button
            data-testid="google-register-btn"
            onClick={googleSignup}
            className="w-full flex items-center justify-center gap-3 border border-white/15 hover:border-emerald-500/60 hover:bg-white/[0.03] py-4 px-6 transition-all"
          >
            <GoogleLogo size={20} weight="bold" />
            <span className="text-sm uppercase tracking-widest">Continue with Google</span>
          </button>

          <div className="flex items-center gap-4 my-8">
            <div className="flex-1 h-px bg-white/10" />
            <span className="text-xs uppercase tracking-widest text-white/30">or</span>
            <div className="flex-1 h-px bg-white/10" />
          </div>

          <form onSubmit={submit} className="space-y-6">
            <div>
              <label className="text-xs uppercase tracking-[0.2em] text-white/40">Name</label>
              <input
                type="text"
                data-testid="register-name-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-transparent border-0 border-b border-white/20 focus:border-emerald-500 outline-none py-3 text-lg transition-colors"
                placeholder="Alex"
              />
            </div>
            <div>
              <label className="text-xs uppercase tracking-[0.2em] text-white/40">Email</label>
              <input
                type="email"
                required
                data-testid="register-email-input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-transparent border-0 border-b border-white/20 focus:border-emerald-500 outline-none py-3 text-lg transition-colors"
                placeholder="you@nocturne.app"
              />
            </div>
            <div>
              <label className="text-xs uppercase tracking-[0.2em] text-white/40">Password (min 6)</label>
              <input
                type="password"
                required
                minLength={6}
                data-testid="register-password-input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-transparent border-0 border-b border-white/20 focus:border-emerald-500 outline-none py-3 text-lg transition-colors"
                placeholder="••••••••"
              />
            </div>
            {error && (
              <div data-testid="register-error" className="text-red-400 text-sm border border-red-500/30 bg-red-500/5 px-4 py-3">
                {error}
              </div>
            )}
            <button
              type="submit"
              disabled={busy}
              data-testid="register-submit-btn"
              className="w-full bg-emerald-600 hover:bg-emerald-500 text-black uppercase tracking-widest font-semibold py-4 text-sm transition-all disabled:opacity-60 shadow-[0_0_20px_rgba(16,185,129,0.25)]"
            >
              <span className="inline-flex items-center gap-2 justify-center">
                {busy ? "Creating…" : "Create account"} <ArrowRight size={16} weight="bold" />
              </span>
            </button>
          </form>

          <p className="text-sm text-white/40 mt-10">
            Have an account?{" "}
            <Link to="/login" data-testid="to-login-link" className="text-emerald-400 hover:text-emerald-300 border-b border-emerald-500/50">
              Sign in
            </Link>
          </p>
        </div>
      </div>

      <div className="hidden md:block relative overflow-hidden border-l border-white/[0.06]">
        <div className="absolute inset-0 bg-cover bg-center opacity-30" style={{ backgroundImage: `url(${VELVET})` }} />
        <div className="absolute inset-0 bg-gradient-to-br from-emerald-950/40 via-black/60 to-black" />
        <div className="absolute inset-0 grain" />
        <div className="relative z-10 h-full flex flex-col justify-end p-16">
          <div className="font-serif text-6xl leading-[1] tracking-tighter max-w-md">
            "After silence, that which comes nearest to expressing the inexpressible is music."
          </div>
          <div className="mt-8 uppercase text-xs tracking-[0.3em] text-white/40">— Aldous Huxley</div>
        </div>
      </div>
    </div>
  );
}
