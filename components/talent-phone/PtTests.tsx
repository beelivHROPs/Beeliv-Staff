"use client";

/**
 * Tests on phones. Sent screen = sheet PT_TestDone, 1:1. The list and the intro have no sheet screen, so they are
 * built only from sheet pieces (back top, one card of 72px rows, chips, kv card, pinned plum button).
 * Desktop never renders this.
 */
import Link from "next/link";
import type { ReactNode } from "react";
import { PtBackTop, PtChip, type PtTone } from "./kit";

const TEST = <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 3h7l4 4v14H7z" /><path d="M10 13l2 2 4-4" /></svg>;

export function PtTestRow({ id, title, sub, chip, tone }: { id: string; title: string; sub: string; chip: string; tone: PtTone }) {
  return (
    <Link href={`/applicant/tests/${id}`} className="pt-row">
      <span className="pt-ic soft">{TEST}</span>
      <span className="min-w-0 flex-1"><span className="pt-nm">{title}</span><span className="pt-sub">{sub}</span></span>
      <PtChip tone={tone}>{chip}</PtChip>
    </Link>
  );
}

export function PtTestsList({ loading, empty, children }: { loading: boolean; empty: boolean; children: ReactNode }) {
  return (
    <div className="pt">
      <PtBackTop title="Tests" href="/applicant/more" />
      <div className="pt-body">
        {loading ? (
          <div className="ap-shimmer h-[216px] rounded-[20px]" aria-busy="true" aria-label="Loading" />
        ) : empty ? (
          <div className="pt-card px-5 py-8 text-center">
            <b className="pt-serif block text-[20px]">No tests right now</b>
            <span className="mt-1 block text-[14px] text-[#625a64]">When Beeliv asks you to take one, it shows here.</span>
          </div>
        ) : (
          <div className="pt-card overflow-hidden">{children}</div>
        )}
      </div>
    </div>
  );
}

export function PtTestIntro({ title, forJob, description, facts, chip, action }: { title: string; forJob: string | null; description: string; facts: [string, string][]; chip: { label: string; tone: PtTone }; action: ReactNode }) {
  return (
    <div className="pt">
      <PtBackTop title="Test" href="/applicant/tests" />
      <div className="pt-body" style={{ gap: 14 }}>
        <div className="flex flex-col items-start gap-2 px-1">
          <PtChip tone={chip.tone}>{chip.label}</PtChip>
          <h1 className="pt-h1">{title}</h1>
          {forJob ? <span className="text-[14px] font-bold text-[#4a434c]">For your {forJob} application</span> : null}
          {description ? <p className="text-[15px] leading-[1.5] text-[#625a64]">{description}</p> : null}
        </div>
        <div className="pt-card overflow-hidden">
          {facts.map(([k, v]) => <div key={k} className="pt-kv"><span>{k}</span><b>{v}</b></div>)}
        </div>
      </div>
      <div className="pt-foot">{action}</div>
    </div>
  );
}

/** Sheet PT_TestDone. */
export function PtTestDone({ title, line, href, label }: { title: string; line: string; href: string; label: string }) {
  return (
    <div className="pt flex min-h-dvh flex-col">
      <div className="flex flex-1 flex-col items-center justify-center gap-3 px-7 pb-[120px] text-center">
        <span className="pt-done-mark take-pop">
          <svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10" /></svg>
        </span>
        <b className="pt-serif mt-3.5 text-[26px]">{title}</b>
        <span className="text-[15px] text-[#625a64]">{line}</span>
      </div>
      <div className="pt-foot"><Link href={href} className="pt-pbtn">{label}</Link></div>
    </div>
  );
}
