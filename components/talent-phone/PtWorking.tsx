"use client";

/**
 * Phones only (Stage 3, lead 2026-12-27: "something new instead of preloader" on the mobile apps). While an action
 * runs (submit, accept, check in, save) a small pill sits at the top, like the toasts: a spinner and one short line.
 * It stays only while the work runs (no minimum time), and a clear layer under it stops double taps. Opening the app
 * after sign-in shows no overlay at all: each page's own shimmer skeleton (PtSkeletons / PtStaffSkeletons) does that.
 * Desktop keeps the full preloader screen.
 */
import { motion } from "motion/react";
import { useEffect, useState } from "react";

/** True below the phone breakpoint, read at call time (the preloaders are started from click handlers). */
export function isPhoneNow(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches;
}

/** How long the pill holds after the work ends, so the page's toast (added right after) takes its place without a gap. */
export const HANDOFF_MS = 160;

/**
 * Same size, spot and font as the phone toast (components/ui/toast.tsx), so when the work ends the toast appears in
 * its place: the pill fades out while the toast fades in on the same spot (a switch, not two messages).
 */
/** A later line for long work: shown once the work has run for `after` ms (e.g. a document check that retries). */
export type PtWorkingLine = { after: number; text: string };

const NONE: PtWorkingLine[] = [];

export function PtWorking({ text: first, tone = "#5b087b", later = NONE }: { text: string; tone?: string; later?: PtWorkingLine[] }) {
  const [text, setText] = useState(first);
  useEffect(() => {
    const timers = later.map((l) => window.setTimeout(() => setText(l.text), l.after));
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [later]);
  return (
    <div className="fixed inset-0 z-[139]" role="status" aria-live="polite" aria-label={text}>
      <motion.div
        className="mx-auto mt-[calc(14px+env(safe-area-inset-top,0px))] flex w-fit max-w-[calc(100%-2rem)] items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-[#1f1a20] shadow-[0_6px_18px_-8px_rgba(28,18,40,.3)]"
        style={{ fontFamily: "var(--font-phone-sans), Karla, system-ui, sans-serif" }}
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, transition: { duration: 0.25 } }}
        transition={{ duration: 0.2 }}
      >
        <span aria-hidden="true" className="size-3.5 flex-none animate-spin rounded-full border-2 border-[#e9e2ef]" style={{ borderTopColor: tone }} />
        <span className="truncate text-[13.5px] leading-snug font-bold">{text}…</span>
      </motion.div>
    </div>
  );
}
