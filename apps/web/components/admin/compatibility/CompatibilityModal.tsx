"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Heart, Sparkles, X, RotateCcw } from "lucide-react";

import { getCompatibility, matchLabel } from "@/lib/admin/compatibility-engine";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ConfettiBurst } from "@/components/admin/compatibility/ConfettiBurst";

const PETALS = Array.from({ length: 10 }, (_, i) => i);

type Phase = "input" | "intro" | "result";

export function CompatibilityModal({
  defaultBrideName = "",
  defaultGroomName = "",
  onClose,
}: {
  defaultBrideName?: string;
  defaultGroomName?: string;
  onClose: () => void;
}) {
  const [phase, setPhase] = React.useState<Phase>("input");
  const [brideName, setBrideName] = React.useState(defaultBrideName);
  const [groomName, setGroomName] = React.useState(defaultGroomName);

  React.useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  React.useEffect(() => {
    if (phase !== "intro") return;
    const timer = setTimeout(() => setPhase("result"), 1800);
    return () => clearTimeout(timer);
  }, [phase]);

  const startCheck = (e: React.FormEvent) => {
    e.preventDefault();
    if (!brideName.trim() || !groomName.trim()) return;
    setPhase("intro");
  };

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/60 px-4 py-8 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.25 }}
        className="relative w-full max-w-md overflow-hidden rounded-3xl shadow-2xl"
        style={{ background: "linear-gradient(135deg, #fde4e1 0%, #fbeef0 45%, #fdf2f4 100%)" }}
      >
        <button
          onClick={onClose}
          className="absolute right-4 top-4 z-20 flex h-8 w-8 items-center justify-center rounded-full bg-white/70 text-zinc-600 hover:bg-white"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>

        <AnimatePresence mode="wait">
          {phase === "input" && (
            <InputStep
              key="input"
              brideName={brideName}
              groomName={groomName}
              onBrideName={setBrideName}
              onGroomName={setGroomName}
              onSubmit={startCheck}
            />
          )}
          {phase === "intro" && <IntroAnimation key="intro" brideName={brideName} groomName={groomName} />}
          {phase === "result" && (
            <ResultView
              key="result"
              brideName={brideName}
              groomName={groomName}
              onCheckAnother={() => setPhase("input")}
              onClose={onClose}
            />
          )}
        </AnimatePresence>
      </motion.div>
    </div>,
    document.body,
  );
}

function InputStep({
  brideName,
  groomName,
  onBrideName,
  onGroomName,
  onSubmit,
}: {
  brideName: string;
  groomName: string;
  onBrideName: (v: string) => void;
  onGroomName: (v: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.2 }}
      className="flex flex-col gap-5 px-7 py-9 text-center"
    >
      <div className="flex flex-col items-center gap-1.5">
        <Heart className="h-8 w-8 fill-admin-primary text-admin-primary" />
        <h2 className="text-lg font-bold text-zinc-800">Check Compatibility</h2>
        <p className="text-sm text-zinc-500">Enter both names to see their love match.</p>
      </div>

      <form onSubmit={onSubmit} className="flex flex-col gap-4 text-left">
        <div className="flex flex-col gap-1.5">
          <Label className="text-xs font-medium text-zinc-600">👰 Bride&apos;s Name</Label>
          <Input value={brideName} onChange={(e) => onBrideName(e.target.value)} placeholder="e.g. Ananya" required autoFocus />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label className="text-xs font-medium text-zinc-600">🤵 Groom&apos;s Name</Label>
          <Input value={groomName} onChange={(e) => onGroomName(e.target.value)} placeholder="e.g. Karthik" required />
        </div>
        <button
          type="submit"
          className="mt-1 flex h-11 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-admin-primary to-admin-gold text-sm font-bold uppercase tracking-wide text-white shadow-md transition-transform hover:scale-[1.02]"
        >
          <Heart className="h-4 w-4 fill-white" /> See Compatibility
        </button>
      </form>
    </motion.div>
  );
}

function IntroAnimation({ brideName, groomName }: { brideName: string; groomName: string }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="relative flex h-80 flex-col items-center justify-center gap-4 overflow-hidden px-6 text-center"
    >
      {PETALS.map((i) => (
        <motion.span
          key={i}
          className="absolute top-0 text-lg"
          style={{ left: `${(i * 137) % 100}%` }}
          initial={{ y: -40, opacity: 0, rotate: 0 }}
          animate={{ y: 340, opacity: [0, 1, 1, 0], rotate: 180 }}
          transition={{ duration: 1.8, delay: (i % 7) * 0.1, ease: "easeIn" }}
        >
          🌸
        </motion.span>
      ))}

      <div className="relative flex items-center justify-center">
        <motion.div
          initial={{ x: -80, opacity: 0 }}
          animate={{ x: -18, opacity: 1 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className="flex h-16 w-16 items-center justify-center rounded-full bg-white text-sm font-bold text-admin-primary shadow-lg"
        >
          {brideName.trim().slice(0, 2).toUpperCase()}
        </motion.div>
        <motion.div
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 0.7, duration: 0.35, ease: "backOut" }}
          className="z-10"
        >
          <Heart className="h-9 w-9 fill-admin-primary text-admin-primary drop-shadow" />
        </motion.div>
        <motion.div
          initial={{ x: 80, opacity: 0 }}
          animate={{ x: 18, opacity: 1 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className="flex h-16 w-16 items-center justify-center rounded-full bg-white text-sm font-bold text-admin-gold shadow-lg"
        >
          {groomName.trim().slice(0, 2).toUpperCase()}
        </motion.div>

        {[0, 1, 2].map((i) => (
          <motion.span
            key={i}
            className="absolute"
            style={{ left: `${25 + i * 25}%`, top: i % 2 === 0 ? "-15%" : "105%" }}
            initial={{ opacity: 0, scale: 0 }}
            animate={{ opacity: [0, 1, 0], scale: [0, 1.2, 0.8] }}
            transition={{ delay: 0.8 + i * 0.15, duration: 0.9 }}
          >
            <Sparkles className="h-4 w-4 text-admin-gold" />
          </motion.span>
        ))}
      </div>

      <motion.p
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 1.2, duration: 0.35 }}
        className="text-sm font-semibold text-admin-primary-dark"
      >
        Calculating your compatibility…
      </motion.p>
    </motion.div>
  );
}

function ScoreRing({ score }: { score: number }) {
  const circumference = 2 * Math.PI * 50;
  const offset = circumference * (1 - score / 100);
  return (
    <div className="relative flex h-32 w-32 items-center justify-center">
      <svg width="128" height="128" viewBox="0 0 128 128" className="-rotate-90">
        <circle cx="64" cy="64" r="50" fill="none" stroke="rgba(194,112,122,0.15)" strokeWidth="11" />
        <motion.circle
          cx="64"
          cy="64"
          r="50"
          fill="none"
          stroke="#c2707a"
          strokeWidth="11"
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.9, ease: "easeOut", delay: 0.15 }}
        />
      </svg>
      <span className="absolute text-3xl font-extrabold text-zinc-800">{score}%</span>
    </div>
  );
}

function ResultView({
  brideName,
  groomName,
  onCheckAnother,
  onClose,
}: {
  brideName: string;
  groomName: string;
  onCheckAnother: () => void;
  onClose: () => void;
}) {
  const result = React.useMemo(() => getCompatibility(brideName, groomName), [brideName, groomName]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
      className="relative flex max-h-[85vh] flex-col items-center gap-4 overflow-y-auto px-7 py-9 text-center scrollbar-thin"
    >
      {result.overall >= 90 && <ConfettiBurst />}

      <p className="text-xs font-semibold uppercase tracking-wider text-admin-primary-dark">💕 Love Compatibility</p>
      <p className="text-base font-bold text-zinc-800">
        {brideName.trim()} ❤️ {groomName.trim()}
      </p>

      <ScoreRing score={result.overall} />
      <p className="text-sm font-semibold text-admin-primary-dark">✨ {matchLabel(result.overall)}</p>

      <p className="max-w-xs rounded-xl bg-white/70 px-4 py-2.5 text-sm font-medium text-zinc-700 shadow-sm">
        {result.message}
      </p>

      <div className="flex flex-wrap justify-center gap-2">
        {result.highlights.map((h) => (
          <span key={h.label} className="flex items-center gap-1.5 rounded-full bg-white/70 px-3 py-1.5 text-xs font-medium text-zinc-700 shadow-sm">
            {h.emoji} {h.label} <span className="font-bold text-admin-primary-dark">{h.score}%</span>
          </span>
        ))}
      </div>

      <div className="mt-2 flex justify-center gap-2.5">
        <button
          type="button"
          onClick={onCheckAnother}
          className="inline-flex h-9 items-center gap-2 rounded-md border border-admin-primary/30 bg-white/70 px-4 text-sm font-medium text-admin-primary-dark transition-colors hover:bg-white"
        >
          <RotateCcw className="h-4 w-4" /> Check Another Pair
        </button>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex h-9 items-center gap-2 rounded-md bg-gradient-to-r from-admin-primary to-admin-gold px-4 text-sm font-medium text-white shadow-sm"
        >
          Close
        </button>
      </div>
    </motion.div>
  );
}
