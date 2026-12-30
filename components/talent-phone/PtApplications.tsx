"use client";

/**
 * My applications on phones (design sheet PT_Applications, lead 2026-12-23). Desktop never renders this.
 * Title + bell, Active | Closed switch, one card of rows (tile, role, "company · next step", status chip right).
 * Real data only: the applicant's own applications from the store; nothing is invented.
 */
import Link from "next/link";
import { useState } from "react";
import { useApplicantStore } from "@/lib/applicant/service";
import type { Application, ApplicantDocument, Interview } from "@/lib/applicant/types";
import { applicationStatus, isTerminal } from "@/components/applicant/applications/shared";
import { nextStepLine } from "@/components/applicant/applications/next-step";
import { PtBell, PtChip, PtIcon, type PtTone } from "./kit";

/** The app's status tones on the sheet's chips and tiles. */
const TONE: Record<string, PtTone> = { ok: "ok", warn: "wn", violet: "in", info: "mu", mute: "mu" };
const TILE: Record<PtTone, { bg: string; fg: string }> = {
  ok: { bg: "#e3f6ea", fg: "#16794a" },
  wn: { bg: "#f6ecd9", fg: "#7a5d1e" },
  in: { bg: "#f6eefa", fg: "#5b087b" },
  mu: { bg: "#efecf1", fg: "#4a434c" },
  ro: { bg: "#fde8eb", fg: "#8a0f1e" },
};
/** Chip words stay one short word (sheet: Offer, Interview, Received). */
const SHORT: Record<string, string> = {
  "Interview scheduled": "Interview",
  "Documents needed": "Documents",
  "Under review": "In review",
  "Under verification": "Checking",
  "Not selected": "Closed",
  "Selection/Approval": "Approval",
};

export function ptStatus(a: Application, interviews: Interview[]): { word: string; tone: PtTone } {
  const { label, tone } = applicationStatus(a, interviews);
  return { word: SHORT[label] ?? label, tone: TONE[tone] ?? "mu" };
}

export function PtApplications() {
  const store = useApplicantStore();
  const sent = store.applications; // drafts count as active ("Finish your application")
  const active = sent.filter((a) => !isTerminal(a));
  const closed = sent.filter(isTerminal);
  const [view, setView] = useState<"active" | "closed">("active");
  const list = view === "active" ? active : closed;

  return (
    <div className="pt">
      <div className="pt-top">
        <h1 className="pt-h1 min-w-0 flex-1">My applications</h1>
        <PtBell />
      </div>
      <div className="pt-body">
        {sent.length > 0 ? (
          <div className="pt-seg" role="group" aria-label="View">
            <button type="button" aria-pressed={view === "active"} onClick={() => setView("active")}>Active {active.length}</button>
            <button type="button" aria-pressed={view === "closed"} onClick={() => setView("closed")}>Closed {closed.length}</button>
          </div>
        ) : null}
        {list.length > 0 ? (
          <div className="pt-card overflow-hidden">
            {list.map((a) => <AppRow key={a.id} a={a} interviews={store.interviews} documents={store.documents} />)}
          </div>
        ) : (
          <div className="pt-card flex flex-col items-center gap-3 px-5 py-7 text-center">
            <b className="text-[16px]">{sent.length === 0 ? "No applications yet" : view === "active" ? "Nothing active right now" : "Nothing closed yet"}</b>
            <span className="text-[14px] text-(--pt-muted)">{sent.length === 0 ? "Find a role you like and apply in a few minutes." : "Your applications show here as they move."}</span>
            {view === "active" ? <Link href="/applicant/jobs" className="pt-pbtn mt-1">Find jobs</Link> : null}
          </div>
        )}
      </div>
    </div>
  );
}

export function AppRow({ a, interviews, documents }: { a: Application; interviews: Interview[]; documents: ApplicantDocument[] }) {
  const { word, tone } = ptStatus(a, interviews);
  const href = a.lifecycle === "draft" ? (a.vacancyId ? `/applicant/apply?job=${a.vacancyId}` : "/applicant/apply") : `/applicant/applications/${a.id}`;
  const line = nextStepLine(a, interviews, documents);
  const t = TILE[tone];
  return (
    <Link href={href} className="pt-row">
      <span className="pt-tile" style={{ background: t.bg, color: t.fg, ["--tf" as string]: t.fg }}>{PtIcon.bag()}</span>
      <span className="min-w-0 flex-1">
        <span className="pt-nm">{a.role}</span>
        <span className="pt-sub">{[a.company, line.charAt(0).toLowerCase() + line.slice(1)].filter(Boolean).join(" · ")}</span>
      </span>
      <PtChip tone={tone}>{word}</PtChip>
    </Link>
  );
}
