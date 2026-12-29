"use client";

/**
 * One job on phones: the design sheet's PT_Job screen, 1:1 (lead 2026-12-23: "the job page is already designed
 * in artifacts, work with it"). Photo with round back / share / save; sheet over it with chips, serif title,
 * six fact tiles, one card per section (heading inside), and a footer with pay + closing + Apply now.
 * Same content and apply / draft / applied / closed logic as the desktop JobBody; empty sections are skipped.
 * Desktop never renders this.
 */
import Link from "next/link";
import { useMemo, useSyncExternalStore, type ReactNode } from "react";
import type { ApplicantJob as Job } from "@/lib/applicant/jobs";
import { useApplicantStore } from "@/lib/applicant/service";
import { usePtPublic, usePtSaved } from "./public-mode";
import { screeningQuestionsFor } from "@/lib/applicant/screening";
import { applyDocuments, conditionRows, formatLongDate, salaryLabel, salaryRangeLabel } from "@/lib/public-site/job-details";
import { shareJob } from "@/components/applicant/jobs/SaveJobButton";
import { LIST_SEARCH_KEY } from "@/components/applicant/jobs/filters";
import { useProfileDocuments } from "@/lib/applicant/doc-summary";
import { PtIcon } from "./kit";

const noop = () => () => {};
const readList = () => { try { return window.sessionStorage.getItem(LIST_SEARCH_KEY) ?? ""; } catch { return ""; } };
const ic = (d: ReactNode, s = 18) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>;
/** Sheet PT_Job icons. */
const SHARE = ic(<path d="M4 12l16-7-6 16-3-6z" />);
const SHIELD = ic(<path d="M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z" />, 17);

/** Sheet tags: 28px, 12.5px/800. */
const TAG = "inline-flex h-7 items-center gap-[5px] rounded-[14px] px-[11px] text-[12.5px] font-extrabold";
const TAGS = { green: "bg-[#dcf1e4] text-[#1d6b3f]", orange: "bg-[#fde7dc] text-[#8a3b12]", gold: "bg-[#f5ecd8] text-[#7a5d1e]", grey: "bg-[#efecf1] text-[#4a434c]", violet: "bg-[#f6eefa] text-(--pt-violet)" };

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="pt-card p-4">
      <h2 className="m-0 mb-2.5 text-[17px] font-bold">{title}</h2>
      {children}
    </section>
  );
}
function Dots({ items }: { items: string[] }) {
  return (
    <ul className="m-0 flex list-none flex-col gap-[9px] p-0">
      {items.map((x) => <li key={x} className="flex gap-2.5 text-[15px] leading-[1.45] text-(--pt-ink-2)"><span className="mt-[9px] size-1.5 flex-none rounded-full bg-(--pt-violet)" aria-hidden="true" />{x}</li>)}
    </ul>
  );
}

export function PtJob({ job }: { job: Job }) {
  const pub = usePtPublic(); // public site: nobody is signed in, so nothing of the applicant's is read
  const store = useApplicantStore();
  const { ids: savedIds, toggle } = usePtSaved();
  const saved = savedIds.includes(job.id);
  const listSearch = useSyncExternalStore(noop, readList, () => "");
  const submitted = pub ? undefined : store.applications.find((a) => a.vacancyId === job.id && a.lifecycle !== "draft");
  const draft = pub ? undefined : store.applications.find((a) => a.vacancyId === job.id && a.lifecycle === "draft");
  const closed = Boolean(job.closed);
  const questions = useMemo(() => (job.liveVacancy ? (job.screeningQuestions ?? []) : screeningQuestionsFor(job)), [job]);
  const mine = useProfileDocuments(store.documents);
  const has = (name: string) => !pub && mine.some((d) => d.status !== "action-required" && d.name.toLowerCase().includes(name.toLowerCase().replace(/\s*\(.*\)$/, "")));
  const status: Job["status"] = closed && job.status === "Published" ? "Closed" : job.status;

  const cta = submitted ? "View application" : closed ? "Closed" : draft ? "Continue" : "Apply now";
  const href = submitted ? `/applicant/applications/${submitted.id}` : closed ? undefined : pub ? `/signup?job=${job.id}` : `/applicant/apply?job=${job.id}`;
  const match = !pub && job.match === "Strong match" && !closed; // a match needs a profile

  const tiles: [string, string][] = ([
    // Only what the admin set: an unpublished salary, missing date or zero openings leaves no tile.
    ["Salary", salaryRangeLabel(job.salary) ? salaryLabel(job.salary) : ""],
    ["Applications close", job.deadline ? formatLongDate(job.deadline) : ""],
    ["Starts", job.expectedResumption ? formatLongDate(job.expectedResumption) : ""],
    ["Openings", job.openings > 0 ? (job.openings === 1 ? "1 person" : `${job.openings} people`) : ""],
    ["Department", job.department],
    ["Job ref", job.jobRef],
  ] as [string, string][]).filter(([, v]) => Boolean(v));
  const conditions = conditionRows(job.conditions);
  const steps = job.recruitmentProcess ?? []; // the job's own steps only; none set = no section
  const docs = [
    ...applyDocuments(job.requiredDocuments.atApplication).map((d) => ({ name: d, sub: "Required to apply", now: true })),
    ...job.requiredDocuments.afterSelection.map((d) => ({ name: d, sub: "Only asked for once you are selected", now: false })),
  ];

  const round = "flex size-[42px] items-center justify-center rounded-full bg-white/92 text-(--pt-ink) shadow-[0_6px_16px_-6px_rgba(0,0,0,.4)]";
  return (
    <div className="pt">
      {/* Sheet: the photo stays put and the page slides up over it. */}
      <div className="sticky top-0 z-0">
        {job.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={job.image.src} alt="" className="block h-[250px] w-full object-cover" />
        ) : (
          <div className="flex h-[250px] items-center justify-center bg-[#f6eefa] text-(--pt-violet)" aria-hidden="true">{PtIcon.bag(44)}</div>
        )}
        <div className="absolute inset-x-4 top-[calc(14px+env(safe-area-inset-top,0px))] flex justify-between">
          <Link href={`${pub ? "/jobs" : "/applicant/jobs"}${listSearch}`} className={round} aria-label="Back to all jobs">{PtIcon.back()}</Link>
          <span className="flex gap-2">
            <button type="button" className={round} aria-label={`Share ${job.role}`} onClick={() => void shareJob(job.role, job.company)}>{SHARE}</button>
            <button type="button" className={`${round} ${saved ? "text-(--pt-violet)! [&_path]:fill-current" : ""}`} aria-pressed={saved} aria-label={saved ? `Remove ${job.role} from saved jobs` : `Save ${job.role}`} onClick={() => toggle(job.id)}>{PtIcon.save(19)}</button>
          </span>
        </div>
      </div>

      <div className="pt-body relative z-[1] -mt-[26px] rounded-t-[26px] bg-(--pt-bg) pt-5" style={{ gap: 14, paddingBottom: 130 }}>
        {submitted || match || status !== "Published" ? (
          <div className="flex flex-wrap gap-1.5">
            {submitted ? <span className={`${TAG} ${TAGS.green}`}>Applied</span> : null}
            {match && !submitted ? <span className={`${TAG} ${TAGS.green}`}>● Strong match</span> : null}
            {status === "Closing soon" ? <span className={`${TAG} ${TAGS.orange}`}>Closing soon</span> : null}
            {status === "Filled" ? <span className={`${TAG} ${TAGS.grey}`}>Position filled</span> : null}
            {status === "Closed" ? <span className={`${TAG} ${TAGS.grey}`}>Closed</span> : null}
          </div>
        ) : null}
        <div>
          <h1 className="pt-serif m-0 text-[27px] leading-[1.15]">{job.role}</h1>
          <span className="mt-1.5 flex items-center gap-[5px] text-[14.5px] text-(--pt-muted)">{job.company} · {PtIcon.pin()}{job.location}</span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {tiles.map(([k, v]) => (
            <span key={k} className="rounded-2xl bg-white p-3 shadow-[0_1px_2px_rgba(28,18,40,.05),0_8px_18px_-14px_rgba(28,18,40,.25)]">
              <span className="block text-[12px] font-bold text-[#7a7280]">{k}</span>
              <b className="mt-[3px] block text-[15px]">{v}</b>
            </span>
          ))}
        </div>

        {job.about ? <Card title="About the role"><p className="m-0 text-[15px] leading-[1.55] text-(--pt-ink-2)">{job.about}</p></Card> : null}
        {job.responsibilities.length ? <Card title="Key responsibilities"><Dots items={job.responsibilities} /></Card> : null}

        {job.essential.length || job.preferred.length ? (
          <Card title="Requirements">
            {job.preferred.length ? <span className="-mt-1 mb-2.5 block text-[13px] text-[#7a7280]">Nice to have items are marked Preferred. You can still apply without them.</span> : null}
            {[...job.essential.map((x) => [x, true] as const), ...job.preferred.map((x) => [x, false] as const)].map(([x, need]) => (
              <span key={x} className="flex items-center gap-2.5 border-t border-[#f3f0f5] py-[9px] text-[14.5px]">
                <span className="flex-1">{x}</span>
                <span className={`${TAG} ${need ? TAGS.gold : TAGS.grey}`}>{need ? "Essential" : "Preferred"}</span>
              </span>
            ))}
          </Card>
        ) : null}

        {job.experience.summary ? <Card title="Experience"><p className="m-0 text-[15px] leading-[1.55] text-(--pt-ink-2)">{job.experience.summary}</p></Card> : null}
        {job.skills.length ? <Card title="Skills required"><div className="flex flex-wrap gap-1.5">{job.skills.map((s) => <span key={s} className={`${TAG} ${TAGS.violet}`}>{s}</span>)}</div></Card> : null}

        {conditions.length ? (
          <Card title="Working conditions">
            {conditions.map(([k, v]) => (
              <span key={k} className="flex items-start gap-2.5 border-t border-[#f3f0f5] py-[9px] text-[14.5px] first-of-type:border-t-0">
                <span className="flex-1 text-(--pt-muted)">{k}</span><b className="text-right">{v}</b>
              </span>
            ))}
          </Card>
        ) : null}

        {job.benefits.length ? <Card title="Benefits"><Dots items={job.benefits.map((b) => b.detail || b.kind)} /></Card> : null}

        {docs.length ? (
          <Card title="Required documents">
            <div className="overflow-hidden rounded-[20px] border border-[#f0ebf1]">
              {docs.map((d) => (
                <div key={d.name} className="pt-row">
                  <span className={`flex size-9 flex-none items-center justify-center rounded-[11px] ${d.now ? "bg-[#dcf1e4] text-[#1d6b3f]" : "bg-[#efecf1] text-[#4a434c]"}`}>{d.now ? PtIcon.doc(17) : SHIELD}</span>
                  <span className="min-w-0 flex-1"><span className="pt-nm">{d.name}</span><span className="pt-sub">{d.sub}</span></span>
                  {d.now && has(d.name) ? <span className="pt-chip ok"><i aria-hidden="true" />Saved</span> : null}
                </div>
              ))}
            </div>
          </Card>
        ) : null}

        {questions.length ? <Card title="Screening questions"><span className="-mt-1 mb-2.5 block text-[13px] text-[#7a7280]">You&apos;ll answer {questions.length} short questions when you apply.</span><Dots items={questions.map((q) => q.title)} /></Card> : null}

        {steps.length ? (
        <Card title="Recruitment process">
          {steps.map((s, i) => (
            <span key={s + i} className="flex items-start gap-3">
              <span className={`flex size-7 flex-none items-center justify-center rounded-full text-[13px] font-extrabold ${i === 0 ? "bg-(--pt-violet) text-white" : "bg-[#f6eefa] text-(--pt-violet)"}`}>{i + 1}</span>
              <span className="pb-3"><b className="block pt-[3px] text-[15px]">{s}</b></span>
            </span>
          ))}
          {job.interviewMethod ? <span className="block text-[13px] text-(--pt-muted)">Interview: {job.interviewMethod}</span> : null}
        </Card>
        ) : null}
      </div>

      <div className="pt-foot flex items-center gap-2.5">
        <span className="min-w-0 flex-1 whitespace-nowrap">
          {job.pay ? <b className="block truncate text-[16px]">{job.pay}</b> : null}
          {job.closes ? <span className="block truncate text-[12.5px] font-bold text-[#8a3b12]">{job.closes}</span> : null}
        </span>
        {href ? <Link href={href} className="pt-pbtn w-auto! flex-none px-[30px]">{cta}</Link> : <button type="button" disabled className="pt-pbtn w-auto! flex-none px-[30px] opacity-50">{cta}</button>}
      </div>
    </div>
  );
}
