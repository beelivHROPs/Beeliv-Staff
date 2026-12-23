"use client";

/**
 * My Applications. Phones: the approved phone cards. Desktop: prototype DK_AApps
 * (locked design, lead 2026-12-13) - serif heading, pill tabs, wide photo cards
 * with the 8-step bar and one action, and a side rail (waiting on you + how it works).
 */
import Link from "next/link";
import { useState } from "react";
import { DraftProgress } from "./CountUp";
import { FilePenLine, FileText, Search } from "@/components/applicant/icons";
import { useApplicantStore } from "@/lib/applicant/service";
import { stagesForApplication } from "@/lib/applicant/stages";
import { PtApplications } from "@/components/talent-phone/PtApplications";
import { useIsPhone } from "@/components/talent-phone/kit";
import { APPLICATION_STAGES, APPLICATION_STAGES_SHORT, type Application, type ApplicantDocument, type Interview } from "@/lib/applicant/types";
import { PremiumRing } from "@/components/shared/premium";
import { NotchCard } from "@/components/shared/premium/NotchCard";
import { EmptyState, JobCover } from "./primitives";
import { applicationStatus, isTerminal, ScreenHeading, TabBar, updatedLine } from "./applications/shared";
import { Reveal } from "./motion";
import { nextStepLine, StatusDot } from "./applications/next-step";
import { stageColor } from "@/lib/applicant/stage-tone";

type TabKey = "all" | "draft" | "active" | "completed";

/** The role's photo from the job listing (or department art when there is none). */
export type RolePhoto = { image: { src: string; alt: string } | null; department: string; /** The job's own recruitment process (tracker stage names). */ process?: string[] };

/** Department guess for a role whose listing has closed, so the card still gets the right art. */
export function deptFromRole(role: string): string {
  const r = role.toLowerCase();
  if (/\b(bar|bartender|mixolog|barback)/.test(r)) return "Bar";
  if (/\b(chef|cook|kitchen|pastry|commis)/.test(r)) return "Kitchen";
  if (/\b(manager|supervisor|captain)/.test(r)) return "Management";
  return "Front of house";
}

/** Short stage names for the desktop step line and "How it works". */
const STAGE_SHORT = APPLICATION_STAGES_SHORT;

function tabGroup(app: Application): Exclude<TabKey, "all"> {
  if (app.lifecycle === "draft") return "draft";
  if (app.lifecycle === "submitted") return "active";
  return "completed"; // withdrawn / not_selected / in_talent_pool / completed
}

const TAB_LABELS: { key: TabKey; label: string }[] = [
  { key: "all", label: "All" },
  { key: "draft", label: "Draft" },
  { key: "active", label: "Active" },
  { key: "completed", label: "Completed" },
];

const EMPTY_COPY: Record<TabKey, { title: string; description: string }> = {
  all: { title: "No applications yet", description: "Find a role that matches your experience and start your application." },
  draft: { title: "Nothing in this list", description: "Applications you start but haven't submitted yet are kept here." },
  active: { title: "Nothing in this list", description: "Submitted applications move here while Beeliv is working on them." },
  completed: { title: "Nothing in this list", description: "Closed applications stay here, including ones kept in the talent pool." },
};

export function ApplicationsBody({ photos = {} }: { photos?: Record<string, RolePhoto> }) {
  const phone = useIsPhone();
  const store = useApplicantStore();
  const [tab, setTab] = useState<TabKey>("all");
  // Phones (Stage 3, lead 2026-12-23): the new sheet design PT_Applications. Desktop and tablet unchanged.
  if (phone) return <PtApplications />;
  const apps = store.applications;
  const groups: Record<TabKey, Application[]> = {
    all: apps,
    draft: apps.filter((a) => tabGroup(a) === "draft"),
    active: apps.filter((a) => tabGroup(a) === "active"),
    completed: apps.filter((a) => tabGroup(a) === "completed"),
  };
  const list = groups[tab];
  // Phones: only ONE filled button per screen, on the first application that is waiting on the applicant.
  // Calm: only the first Under review badge on the screen animates.
  const reviewId = list.find((x) => applicationStatus(x, store.interviews).label === "Under review")?.id;
  const leadId = list.find((x) => x.lifecycle === "draft" || x.next)?.id;

  const lead = list.find((x) => x.id === leadId) ?? null;
  const photoFor = (a: Application): RolePhoto => (a.vacancyId && photos[a.vacancyId]) || { image: null, department: deptFromRole(a.role) };

  return (
    <div>
      <div className="min-[768px]:hidden">
        <ScreenHeading title="My Applications" />
      </div>
      {/* Desktop heading (prototype DK_AApps). */}
      <div className="flex items-end justify-between gap-6 pt-3 pb-6 max-[767px]:hidden">
        <div className="min-w-0">
          <div className="ap-eb">Your applications</div>
          <h1 className="ap-serif mt-2 text-[40px] leading-[1.1]">
            Track every <span className="text-(--ap-violet)">application.</span>
          </h1>
        </div>
        <Link href="/applicant/jobs" className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full border border-(--ap-line) bg-white px-5 text-[14px] font-extrabold text-(--ap-ink) transition-colors hover:bg-(--ap-tint)">
          <Search className="size-[17px]" aria-hidden="true" />
          Find more jobs
        </Link>
      </div>

      <div className="mb-4.5 min-[768px]:hidden">
        <TabBar
          label="Filter applications"
          tabs={TAB_LABELS.map((t) => ({ ...t, count: groups[t.key].length }))}
          active={tab}
          onChange={setTab}
        />
      </div>
      <div className="mb-6 flex flex-wrap items-center gap-2.5 max-[767px]:hidden" role="group" aria-label="Filter applications">
        {TAB_LABELS.map((t) => {
          const on = t.key === tab;
          return (
            <button key={t.key} type="button" aria-pressed={on} onClick={() => setTab(t.key)} className={`inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-[14px] font-extrabold ${on ? "bg-(--ap-violet) text-white" : "border border-(--ap-line) bg-white text-(--ap-ink) hover:bg-(--ap-tint)"}`}>
              {t.label} <span className="tabular-nums">{groups[t.key].length}</span>
            </button>
          );
        })}
      </div>

      {list.length === 0 ? (
        <div className="ap-card p-6 max-[767px]:px-4.5 max-[767px]:py-5">
          <EmptyState
            glass="applications"
            icon={FileText}
            title={EMPTY_COPY[tab].title}
            description={EMPTY_COPY[tab].description}
            action={
              <Link href="/applicant/jobs" className="ap-btn ap-btn-p ap-btn-hero mt-1.5">
                <Search className="size-4.5" aria-hidden="true" />
                Browse jobs
              </Link>
            }
          />
        </div>
      ) : (
        <div className="min-[1100px]:grid min-[1100px]:grid-cols-[minmax(0,1fr)_340px] min-[1100px]:items-start min-[1100px]:gap-6">
          <div className="flex flex-col gap-3 min-[768px]:gap-4">
            {list.map((a) => (
              <ApplicationCard key={a.id} application={a} interviews={store.interviews} documents={store.documents} lead={a.id === leadId} animateReview={a.id === reviewId} photo={photoFor(a)} />
            ))}
          </div>
          <aside className="flex flex-col gap-5 max-[1099px]:hidden">
            {lead ? <WaitingOnYou application={lead} interviews={store.interviews} documents={store.documents} /> : null}
            <section className="rounded-[22px] bg-white p-6 shadow-[0_1px_2px_rgba(28,18,40,.05),0_18px_40px_-24px_rgba(28,18,40,.45)]">
              <h2 className="ap-serif text-[19px] font-semibold">How it works</h2>
              <ol className="mt-3 flex flex-col gap-3">
                {STAGE_SHORT.map((s, i) => (
                  <li key={s} className="flex items-center gap-3 text-[14px]">
                    <span className="flex size-[26px] shrink-0 items-center justify-center rounded-full bg-(--ap-tint) text-[12.5px] font-extrabold text-(--ap-violet)">{i + 1}</span>
                    {s}
                  </li>
                ))}
              </ol>
            </section>
          </aside>
        </div>
      )}
    </div>
  );
}

function ApplicationCard({ application: a, interviews, documents, lead, animateReview, photo }: { application: Application; interviews: Interview[]; documents: ApplicantDocument[]; lead: boolean; animateReview: boolean; photo: RolePhoto }) {
  // Only the stages this job really has (lib/applicant/stages.ts); n = where the application is among them.
  const stages = stagesForApplication(a.stage, photo.process);
  const n = Math.max(stages.indexOf(a.stage), 0) + 1;
  const { label, tone } = applicationStatus(a, interviews);
  const isDraft = a.lifecycle === "draft";
  const closed = isTerminal(a);
  const pct = Math.max(0, Math.min(100, a.draftPercent ?? 0));
  const detailHref = isDraft ? (a.vacancyId ? `/applicant/apply?job=${a.vacancyId}` : "/applicant/apply") : `/applicant/applications/${a.id}`;

  // Filled button only when the application is waiting on the applicant; others get the quiet outlined row action (hierarchy review B4).
  const cta = isDraft ? (
    <Link href={a.vacancyId ? `/applicant/apply?job=${a.vacancyId}` : "/applicant/apply"} className={lead ? "ap-btn ap-btn-p ap-btn-hero" : "ap-btn ap-btn-o"}>
      {lead ? <FilePenLine className="size-4.5" aria-hidden="true" /> : null}
      Continue application
    </Link>
  ) : (
    <Link href={`/applicant/applications/${a.id}`} className={lead ? "ap-btn ap-btn-p ap-btn-hero" : "ap-btn ap-btn-o"}>
      {closed ? "View details" : "View progress"}
    </Link>
  );

  // Phones: stacked like a job-board card (status first, then role, company, place, a muted line, full-width action).
  // Desktop keeps the row layout below.
  return (
    <>
      <Reveal as="div" className="min-[768px]:hidden">
      <NotchCard
        as="article"
        tone={a.lifecycle === "submitted" ? "lavender" : "plain"}
        bodyClassName="p-4"
        badge={
          a.lifecycle === "submitted" ? (
            <PremiumRing value={n / stages.length} size={50} stroke={5} arc={stageColor(a)} label={`Step ${n} of ${stages.length}`}>
              <span className="text-[13px] leading-none font-bold text-(--ap-ink)">{n}/{stages.length}</span>
            </PremiumRing>
          ) : undefined
        }
      >
        {/* Phone card: the next step first (wraps around the notch ring), then which role, then status as a dot and a word, then one action. */}
        <b className="block text-[18px] leading-snug">{nextStepLine(a, interviews, documents)}</b>
        <p className="mt-1.5 text-[16px] text-(--ap-ink-2)">
          {a.role} · {a.company}
        </p>
        <p className="text-[15px] text-(--ap-muted)">
          {a.location} · {a.employmentType}
        </p>
        <p className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1">
          <StatusDot tone={tone} color={a.lifecycle === "submitted" ? stageColor(a) : undefined} animate={animateReview}>{label}</StatusDot>
          <span className="text-[14px] whitespace-nowrap text-(--ap-muted)">{updatedLine(a)}</span>
        </p>
        {isDraft ? (
          <div className="mt-3">
            <DraftProgress value={pct} />
          </div>
        ) : null}
        <div className="mt-4 [&>a]:w-full">{cta}</div>
      </NotchCard>
      </Reveal>
    {/* Desktop: prototype DK_AApps - role photo, status and date, serif role, company and place, the 8-step bar with the step name, one action. */}
    <Reveal as="article" className="grid grid-cols-[150px_minmax(0,1fr)_auto] items-center gap-[22px] rounded-[22px] bg-white py-3.5 pr-[22px] pl-3.5 shadow-[0_1px_2px_rgba(28,18,40,.05),0_18px_40px_-24px_rgba(28,18,40,.45)] max-[767px]:hidden">
      <Link href={detailHref} tabIndex={-1} aria-hidden="true" className="block h-[118px] w-[150px] overflow-hidden rounded-2xl">
        <JobCover image={photo.image} department={photo.department} className="size-full" />
      </Link>
      <div className="flex min-w-0 flex-col gap-1.5">
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <StatusDot tone={tone} color={a.lifecycle === "submitted" ? stageColor(a) : undefined} animate={animateReview}>{label}</StatusDot>
          <span className="text-[13px] whitespace-nowrap text-(--ap-muted)">{updatedLine(a)}</span>
        </p>
        <Link href={detailHref} className="ap-serif truncate text-[22px] leading-[1.15] font-semibold text-(--ap-ink) hover:text-(--ap-violet)">{a.role}</Link>
        <p className="-mt-1 truncate text-[14px] text-(--ap-muted)">
          {a.company} · {a.location}
        </p>
        {isDraft ? (
          <div className="mt-1">
            <DraftProgress value={pct} />
          </div>
        ) : a.lifecycle === "submitted" ? (
          <div className="mt-1 flex max-w-[380px] flex-col gap-1.5">
            <div className="flex gap-1" role="img" aria-label={`Stage ${n} of ${stages.length}: ${APPLICATION_STAGES[a.stage]}`}>
              {stages.map((i) => (
                <i key={i} className={`h-1.5 flex-1 rounded-full ${i <= a.stage ? "" : "bg-(--ap-tint)"}`} style={i <= a.stage ? { backgroundColor: stageColor(a) } : undefined} />
              ))}
            </div>
            <span className="truncate text-[13px] text-(--ap-muted)">
              <b className="text-(--ap-ink)">Step {n} of {stages.length} · {STAGE_SHORT[a.stage]}</b> · {nextStepLine(a, interviews, documents)}
            </span>
          </div>
        ) : null}
      </div>
      <div className="shrink-0">{cta}</div>
    </Reveal>
    </>
  );
}

/** Side rail: the one application waiting on the applicant (prototype "Waiting on you"). */
function WaitingOnYou({ application: a, interviews, documents }: { application: Application; interviews: Interview[]; documents: ApplicantDocument[] }) {
  const isDraft = a.lifecycle === "draft";
  const href = isDraft ? (a.vacancyId ? `/applicant/apply?job=${a.vacancyId}` : "/applicant/apply") : `/applicant/applications/${a.id}`;
  return (
    <section className="flex flex-col gap-3.5 rounded-3xl bg-[#f6ecd9] p-6 shadow-[0_1px_2px_rgba(28,18,40,.05),0_18px_40px_-24px_rgba(28,18,40,.45)]">
      {/* eslint-disable-next-line @next/next/no-img-element -- static decorative art */}
      <img src="/images/applicant/next-action-folder.webp" alt="" aria-hidden="true" className="size-[72px] object-contain" />
      <span className="text-[12px] font-extrabold tracking-[.08em] text-[#7a5d1e] uppercase">Waiting on you</span>
      <b className="ap-serif text-[21px] leading-[1.2] font-semibold">{nextStepLine(a, interviews, documents)}</b>
      <span className="text-[14px] text-(--ap-muted)">
        {a.role} · {a.company}
      </span>
      <Link href={href} className="ap-btn ap-btn-p ap-btn-hero">
        {isDraft ? <FilePenLine className="size-4.5" aria-hidden="true" /> : null}
        {isDraft ? "Continue application" : "Open application"}
      </Link>
    </section>
  );
}
