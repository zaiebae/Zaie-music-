import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { MusicNotes, MusicNote, WaveSine, BookOpen, Sparkle } from "@phosphor-icons/react";
import { useAuth } from "@/contexts/AuthContext";
import Piano from "@/components/Piano";

const HERO_IMG = "https://images.unsplash.com/photo-1512733596533-7b00ccf8ebaf?auto=format&fit=crop&w=1800&q=80";

export default function Landing() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const primaryHref = user ? "/generate" : "/register";

  return (
    <div className="min-h-screen relative overflow-hidden">
      {/* HERO */}
      <section className="relative min-h-[100vh] flex flex-col">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-40"
          style={{ backgroundImage: `url(${HERO_IMG})` }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-black/70 to-black" />
        <div className="absolute inset-0 grain" />

        {/* top bar */}
        <header className="relative z-10 max-w-7xl w-full mx-auto px-6 md:px-10 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <MusicNotes size={22} weight="duotone" className="text-emerald-400" />
            <span className="font-serif text-2xl tracking-tight">Nocturne</span>
          </div>
          <nav className="flex items-center gap-2">
            <Link to="/login" data-testid="landing-login-link" className="px-5 py-2 text-sm uppercase tracking-widest text-white/70 hover:text-white transition-colors">
              Sign in
            </Link>
            <Link to="/register" data-testid="landing-register-link" className="px-5 py-2 text-sm uppercase tracking-widest bg-emerald-600 hover:bg-emerald-500 text-black font-semibold transition-colors">
              Begin
            </Link>
          </nav>
        </header>

        <div className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-6 md:px-10 grid md:grid-cols-12 items-center gap-10 py-16">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, ease: "easeOut" }}
            className="md:col-span-8"
          >
            <div className="uppercase text-xs tracking-[0.35em] text-emerald-400/80 mb-6" data-testid="hero-eyebrow">
              An AI companion for pianists
            </div>
            <h1 className="font-serif font-medium leading-[0.95] tracking-tighter text-6xl sm:text-7xl md:text-8xl">
              Tell it a mood.<br />
              <span className="italic text-emerald-400">Play</span> the answer.
            </h1>
            <p className="mt-8 max-w-xl text-lg text-white/70 leading-relaxed">
              Nocturne turns feelings into chord progressions — and, chord by chord, tells
              you exactly which notes to freestyle with. All the scales, all the keys,
              all the piano theory you need. Nothing you don't.
            </p>
            <div className="mt-12 flex flex-wrap items-center gap-4">
              <button
                data-testid="hero-cta-primary"
                onClick={() => navigate(primaryHref)}
                className="group inline-flex items-center gap-3 bg-emerald-600 hover:bg-emerald-500 text-black font-semibold uppercase tracking-widest text-sm px-10 py-5 transition-all shadow-[0_0_30px_rgba(16,185,129,0.35)] hover:shadow-[0_0_50px_rgba(16,185,129,0.55)]"
              >
                <Sparkle size={18} weight="fill" />
                {user ? "Open the studio" : "Start composing"}
              </button>
              <Link
                to="/login"
                className="text-sm uppercase tracking-widest text-white/60 hover:text-white transition-colors border-b border-white/20 hover:border-emerald-400 pb-1"
              >
                I already have an account →
              </Link>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1.1, delay: 0.15 }}
            className="md:col-span-4 hidden md:block"
          >
            <div className="border border-white/10 bg-black/40 backdrop-blur-xl p-6">
              <div className="text-xs uppercase tracking-[0.25em] text-white/40 mb-3">Preview · A minor</div>
              <div className="font-serif text-3xl mb-4">"Vampire in a cathedral"</div>
              <div className="space-y-2 text-sm font-mono text-white/80">
                <div className="flex justify-between"><span>i</span><span>Am</span></div>
                <div className="flex justify-between"><span>VI</span><span>Fmaj7</span></div>
                <div className="flex justify-between"><span>III</span><span>Cmaj7</span></div>
                <div className="flex justify-between text-emerald-400"><span>V7</span><span>E7 ♦</span></div>
              </div>
              <div className="emerald-dashed my-5" />
              <div className="text-xs uppercase tracking-[0.25em] text-white/40 mb-2">Freestyle over E7</div>
              <div className="text-emerald-300 text-sm font-mono">E · F · G · A · B · C · D#</div>
            </div>
          </motion.div>
        </div>

        <div className="relative z-10 max-w-7xl mx-auto w-full px-6 md:px-10 pb-16 overflow-hidden">
          <Piano startOctave={3} octaves={2} rootNote="A" highlightedNotes={["A","C","E"]} freestyleNotes={["A","B","C","D","E","F","G"]} size="md" />
        </div>
      </section>

      {/* FEATURES BENTO */}
      <section className="relative py-24 max-w-7xl mx-auto px-6 md:px-10">
        <div className="uppercase text-xs tracking-[0.35em] text-emerald-400/80 mb-4">The studio</div>
        <h2 className="font-serif text-5xl sm:text-6xl tracking-tighter mb-14 max-w-3xl">
          Everything you need to play with feeling.
        </h2>
        <div className="grid md:grid-cols-12 gap-6">
          <FeatureCard
            className="md:col-span-8 md:row-span-2"
            title="Mood → Progression"
            desc="Describe a vibe in your own words. Get a full chord progression back, with per-chord notes to freestyle over — the AI thinks like a pianist, not a text generator."
            icon={<Sparkle size={26} weight="duotone" />}
            large
          />
          <FeatureCard
            className="md:col-span-4"
            title="Interactive Piano"
            desc="Every chord and scale is playable. Hear it before you learn it."
            icon={<MusicNote size={26} weight="duotone" />}
          />
          <FeatureCard
            className="md:col-span-4"
            title="Every Scale"
            desc="Major, minor, modes, blues, pentatonic — all keys, all fingered on-screen."
            icon={<WaveSine size={26} weight="duotone" />}
          />
          <FeatureCard
            className="md:col-span-6"
            title="Chord Library"
            desc="From triads to 9ths and 13ths. Understand the character of every voicing."
            icon={<MusicNotes size={26} weight="duotone" />}
          />
          <FeatureCard
            className="md:col-span-6"
            title="Iconic Progressions"
            desc="ii-V-I, I-V-vi-IV, 12-bar blues — the patterns behind everything you love."
            icon={<BookOpen size={26} weight="duotone" />}
          />
        </div>
      </section>

      {/* CTA */}
      <section className="relative py-32 border-t border-white/[0.05]">
        <div className="max-w-4xl mx-auto text-center px-6">
          <h3 className="font-serif text-5xl sm:text-6xl tracking-tighter">
            Ready when you are.
          </h3>
          <p className="text-white/60 mt-6 text-lg">
            Sign up in ten seconds. Save every progression you love.
          </p>
          <div className="mt-10">
            <Link
              to={primaryHref}
              data-testid="footer-cta"
              className="inline-flex items-center gap-3 bg-emerald-600 hover:bg-emerald-500 text-black font-semibold uppercase tracking-widest text-sm px-10 py-5 transition-all shadow-[0_0_30px_rgba(16,185,129,0.3)]"
            >
              Begin composing
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

function FeatureCard({ title, desc, icon, className = "", large = false }) {
  return (
    <div className={`relative p-8 md:p-10 border border-white/[0.08] bg-white/[0.02] backdrop-blur-xl hover:bg-white/[0.04] transition-colors ${className}`}>
      <div className="text-emerald-400 mb-6">{icon}</div>
      <div className={`font-serif ${large ? "text-4xl" : "text-2xl"} tracking-tight mb-3`}>{title}</div>
      <p className="text-white/60 leading-relaxed max-w-md">{desc}</p>
    </div>
  );
}
