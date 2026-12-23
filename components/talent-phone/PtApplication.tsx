"use client";

/**
 * One application on phones (lead 2026-12-23: "matches the pages in the new admin mobile page"). Same detail pattern
 * as the Admin phone applicant page: back + title + bell; centred photo, serif role, "Company · Area", status chip;
 * a facts card; a card of rows that each open their own page (?view=); ONE sticky button for the next step.
 * Real data only; empty answers are left out. Desktop never renders this.
 */
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { useApplicantStore } from "@/lib/applicant/service";
import { stagesForApplication } from "@/lib/applicant/stages";
import { APPLICATION_STAGES_SHORT, type Application } from "@/lib/applicant/types";
import { fmtDay, fmtDayShort } from "@/components/applicant/applications/shared";
import { interviewWhen, nextStepLine } from "@/components/applicant/applications/next-step";
import { PtBell, PtChip, PtIcon } from "./kit";
import { ptStatus } from "./PtApplications";

type View = "progress" | "answers" | "contact";
const TITLE: Record<View, string> = { progress: "Your progress", answers: "What you sent", contact: "Contact" };

const CHECK = <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10" /></svg>;
const CHEVRON = <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#8a8494" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>;
const MAIL = <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></svg>;
const STEPS = <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="6" cy="6" r="2" /><circle cx="6" cy="18" r="2" /><path d="M6 8v8M11 6h9M11 18h9M11 12h6" /></svg>;

export function PtApplication({ a, process, image }: { a: Application; process?: string[]; image?: { src: string; alt: string } | null }) {
  const store = useApplicantStore();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const v = params.get("view");
  const view: View | null = v === "progress" || v === "answers" || v === "contact" ? v : null;
  const back = () => (window.history.length > 1 ? router.back() : router.push(view ? pathname : "/applicant/applications"));

  const { word, tone } = ptStatus(a, store.interviews);
  const steps = stagesForApplication(a.stage, process);
  const closed = a.lifecycle === "not_selected" || a.lifecycle === "withdrawn" || a.lifecycle === "in_talent_pool";
  const placed = a.lifecycle === "completed";
  const nowLine = nextStepLine(a, store.interviews, store.documents);
  const iv = store.interviews.find((x) => x.applicationId === a.id && x.status === "scheduled" && x.scheduledAt);
  const answers = sentAnswers(a);
  const stepNo = Math.max(1, steps.indexOf(a.stage) + 1);

  const top = (title: string) => (
    <div className="pt-top">
      <button type="button" className="pt-rb" aria-label="Back" onClick={back}>{PtIcon.back()}</button>
      <div className="pt-tt">{title}</div>
      <PtBell />
    </div>
  );

  if (view) {
    return (
      <div className="pt">
        {top(TITLE[view])}
        <div className="pt-body">
          {view === "progress" ? <Progress a={a} steps={steps} placed={placed} nowLine={nowLine} /> : null}
          {view === "answers" ? (
            <div className="pt-card overflow-hidden">{answers.map(([k, val]) => <div key={k} className="pt-fact"><span>{k}</span><b>{val}</b></div>)}</div>
          ) : null}
          {view === "contact" ? (
            <div className="pt-card overflow-hidden">
              <a href="mailto:hello@beeliv.co" className="pt-drow">
                <span className="pt-ic soft">{MAIL}</span>
                <span className="min-w-0 flex-1"><span className="pt-nm">Beeliv recruitment</span><span className="pt-sub">hello@beeliv.co</span></span>
                {CHEVRON}
              </a>
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  const facts: [string, ReactNode][] = [
    ...(a.submittedAt ? [["Applied", fmtDay(a.submittedAt)] as [string, ReactNode]] : []),
    ["Next step", nowLine],
    ...(iv?.scheduledAt ? [["Interview", interviewWhen(iv.scheduledAt)] as [string, ReactNode]] : []),
    ...(a.employmentType ? [["Type", a.employmentType] as [string, ReactNode]] : []),
  ];
  const rows: { key: string; title: string; sub: string; icon: ReactNode; open: () => void }[] = [
    ...(!closed ? [{ key: "progress", title: "Your progress", sub: placed ? "All steps done" : `Step ${stepNo} of ${steps.length} · ${APPLICATION_STAGES_SHORT[a.stage]}`, icon: STEPS, open: () => router.push(`${pathname}?view=progress`) }] : []),
    ...(iv ? [{ key: "interview", title: "Interview", sub: "Time, place and what to bring", icon: PtIcon.cal(), open: () => router.push("/applicant/interviews") }] : []),
    { key: "documents", title: "Documents", sub: "Your CV, photo and ID", icon: PtIcon.doc(18), open: () => router.push("/applicant/documents") },
    ...(answers.length ? [{ key: "answers", title: "What you sent", sub: `${answers.length} answers`, icon: PtIcon.pen(), open: () => router.push(`${pathname}?view=answers`) }] : []),
    { key: "contact", title: "Contact", sub: "Beeliv recruitment", icon: MAIL, open: () => router.push(`${pathname}?view=contact`) },
  ];

  return (
    <div className="pt">
      {top("Application")}
      <div className="pt-body" style={{ gap: 16, paddingBottom: a.next ? 120 : undefined }}>
        <div className="flex flex-col items-center gap-1 text-center">
          <span className="pt-hero">
            {image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={image.src} alt="" />
            ) : PtIcon.bag(34)}
          </span>
          <h1 className="pt-h1 mt-2 text-[24px]!">{a.role}</h1>
          <span className="text-[14px] text-(--pt-muted)">{[a.company, a.location].filter(Boolean).join(" · ")}</span>
          <span className="mt-1.5"><PtChip tone={tone}>{word}</PtChip></span>
        </div>
        {closed ? <p className="m-0 rounded-2xl bg-white px-4 py-3 text-[14.5px] leading-snug text-(--pt-ink-2) shadow-(--pt-shadow-sm)">{nowLine}. Your profile stays with Beeliv for other roles.</p> : null}
        <div className="pt-card overflow-hidden">{facts.map(([k, val]) => <div key={k} className="pt-fact"><span>{k}</span><b>{val}</b></div>)}</div>
        <div className="pt-card overflow-hidden">
          {rows.map((r) => (
            <button key={r.key} type="button" onClick={r.open} className="pt-drow">
              <span className="pt-ic">{r.icon}</span>
              <span className="min-w-0 flex-1"><span className="pt-nm">{r.title}</span><span className="pt-sub">{r.sub}</span></span>
              {CHEVRON}
            </button>
          ))}
        </div>
      </div>
      {a.next ? (
        <div className="pt-foot">
          <Link href={a.next.href} className="pt-pbtn">{a.next.ctaLabel}</Link>
        </div>
      ) : null}
    </div>
  );
}

/** Same parts as the Admin phone lists: section head, white card, 72px rows, 40px tile left, chip right. */
function Progress({ a, steps, placed, nowLine }: { a: Application; steps: number[]; placed: boolean; nowLine: string }) {
  const doneCount = steps.filter((i) => placed || i < a.stage).length;
  return (
    <section aria-label="Steps" className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3 px-1"><h2 className="pt-h2">Steps</h2><span className="pt-sub flex-none">{doneCount} of {steps.length} done</span></div>
      <div className="pt-card overflow-hidden">
        {steps.map((i, n) => {
          const done = placed || i < a.stage;
          const now = !placed && i === a.stage;
          const date = a.stageDates?.[i];
          const sub = done ? (date ? `Done ${fmtDayShort(date)}` : "Done") : now ? nowLine : "Still to come";
          return (
            <div key={i} className="pt-drow" aria-current={now ? "step" : undefined}>
              <span className={`pt-ic ${done ? "ok" : now ? "soft" : "mu"}`} aria-hidden="true">{done ? CHECK : <b className="text-[14px]">{n + 1}</b>}</span>
              <span className="min-w-0 flex-1">
                <span className="pt-nm" style={done || now ? undefined : { color: "var(--pt-muted)" }}>{i === 0 ? "Applied" : APPLICATION_STAGES_SHORT[i]}</span>
                <span className="pt-sub">{sub}</span>
              </span>
              {done ? <span className="pt-chip ok"><i />Done</span> : now ? <span className="pt-chip in"><i />Now</span> : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}

/** Only what the applicant actually filled in (no "Not provided" rows). */
function sentAnswers(a: Application): [string, string][] {
  const f = a.form;
  if (!f) return [];
  const skills = Object.values(f.skills ?? {}).flat();
  const willing = [f.willingShifts === "Yes" ? "shifts" : "", f.willingWeekends === "Yes" ? "weekends" : "", f.willingHolidays === "Yes" ? "public holidays" : ""].filter(Boolean);
  const rows: [string, string][] = [
    ["Experience", f.yearsExperience],
    ["Sectors", (f.sectors ?? []).join(", ")],
    ["Skills", skills.join(", ")],
    ["Availability", f.availability],
    ["Earliest start", /^\d{4}-\d{2}-\d{2}/.test(f.earliestStart ?? "") ? fmtDayShort(f.earliestStart) : f.earliestStart],
    ["Expected pay", f.expectedSalary],
    ["Preferred area", f.preferredLocation],
    ["Willing to work", willing.length ? cap(willing.join(", ")) : ""],
    ["Phone", f.phone],
    ["Email", f.email],
  ];
  return rows.filter(([, v]) => !!v && !!v.trim());
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
