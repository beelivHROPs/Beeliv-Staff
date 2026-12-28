"use client";

/**
 * Phone documentation screens (design sheet PT_Documentation): progress ring card, document rows with status chips,
 * privacy note, and the centred done / not open / not found states. Desktop never renders these.
 */
import { SENT_COLORS, SubmittedMark } from "@/components/applicant/apply/SubmittedMark";
import Link from "next/link";
import type { ReactNode } from "react";
import { PtBackTop, PtIcon } from "./kit";

/** 76px ring: plum progress on a lavender track, percent in the middle. */
export function PtRing({ value, total }: { value: number; total: number }) {
  const r = 30;
  const c = 2 * Math.PI * r;
  const pct = total ? Math.round((value / total) * 100) : 0;
  return (
    <svg width="76" height="76" viewBox="0 0 76 76" aria-hidden="true" className="flex-none">
      <circle cx="38" cy="38" r={r} fill="none" stroke="#efdff6" strokeWidth="8" />
      <circle cx="38" cy="38" r={r} fill="none" stroke="#5b087b" strokeWidth="8" strokeLinecap="round" strokeDasharray={`${(pct / 100) * c} ${c}`} transform="rotate(-90 38 38)" />
      <text x="38" y="43" textAnchor="middle" fontWeight="700" fontSize="16" fill="#1f1a20" style={{ fontFamily: "var(--font-phone-sans, Karla)" }}>{pct}%</text>
    </svg>
  );
}

export function PtProgressCard({ value, total, title, sub }: { value: number; total: number; title: string; sub: string }) {
  return (
    <div className="pt-card flex items-center gap-3.5 px-4 py-3.5" role="group" aria-label={title}>
      <PtRing value={value} total={total} />
      <span className="min-w-0 flex-1">
        <b className="block text-[16px]">{title}</b>
        <span className="text-[13.5px] text-(--pt-muted)">{sub}</span>
      </span>
    </div>
  );
}

export function PtPrivacyNote({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-start gap-2.5 rounded-2xl bg-[#f5ecd8] px-3.5 py-3 text-[13.5px] leading-[1.4] text-[#7a5d1e]">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="flex-none">
        <rect x="6" y="11" width="12" height="9" rx="2" />
        <path d="M9 11V8a3 3 0 0 1 6 0v3" />
      </svg>
      <span className="text-[#3f3a48]">{children}</span>
    </div>
  );
}

/** Centred state screen with the standard back header (bell on the right) and a pinned stack footer. */
export function PtDocState({
  title,
  body,
  backHref,
  mark,
  chips,
  primary,
  secondary,
}: {
  title: string;
  body: string;
  backHref: string;
  mark: "done" | "lock" | "search";
  chips?: ReactNode;
  primary: { href: string; label: string };
  secondary?: { href: string; label: string };
}) {
  const icon =
    mark === "done" ? (
      <svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10" /></svg>
    ) : mark === "lock" ? (
      <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="6" y="11" width="12" height="9" rx="2" /><path d="M9 11V8a3 3 0 0 1 6 0v3" /></svg>
    ) : (
      PtIcon.search(34)
    );
  return (
    <div className="pt flex min-h-dvh flex-col">
      <PtBackTop title="Documents to start" href={backHref} />
      <div className="flex flex-1 flex-col items-center justify-center gap-3 px-7 pb-44 text-center">
        {mark === "done" ? <SubmittedMark label={title} colors={SENT_COLORS.plum} size={140} /> : <span className="flex size-[92px] items-center justify-center rounded-full bg-(--pt-tint) text-(--pt-plum)">{icon}</span>}
        <h1 className="ap-seq pt-serif m-0 mt-3.5 text-[26px] font-semibold" style={{ ["--d" as string]: "700ms" } as React.CSSProperties}>{title}</h1>
        <p className="ap-seq m-0 text-[15px] leading-[1.45] text-(--pt-muted)" style={{ ["--d" as string]: "780ms" } as React.CSSProperties}>{body}</p>
        {chips ? <div className="ap-seq mt-1 flex flex-wrap justify-center gap-2" style={{ ["--d" as string]: "840ms" } as React.CSSProperties}>{chips}</div> : null}
      </div>
      <div className="pt-foot stack flex flex-col gap-2.5">
        <Link href={primary.href} className="ap-seq pt-pbtn" style={{ ["--d" as string]: "880ms" } as React.CSSProperties}>{primary.label}</Link>
        {secondary ? <Link href={secondary.href} className="ap-seq pt-gbtn" style={{ ["--d" as string]: "940ms" } as React.CSSProperties}>{secondary.label}</Link> : null}
      </div>
    </div>
  );
}

export function PtDocSkeleton() {
  const bar = "ap-shimmer rounded-2xl";
  return (
    <div className="pt" aria-busy="true" aria-label="Loading your documentation">
      <PtBackTop title="Documents to start" href="/applicant/applications" />
      <div className="pt-body" style={{ gap: 14 }}>
        <div className={`${bar} h-[104px]`} />
        <div className={`${bar} h-[216px]`} />
        <div className={`${bar} h-12`} />
      </div>
    </div>
  );
}
