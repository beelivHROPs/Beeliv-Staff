"use client";

/**
 * Application detail. Desktop follows prototype DK_AAppDetail (locked design, lead 2026-12-13):
 * photo header (status, serif role, company · place · step), "What to do now", then
 * documents / interviews / answers on the left and "Your progress" + "About the role" on the right.
 * Phones keep the approved phone card. Older notes:
 * wireframe appPage() (beeliv-website/applicant/index.html).
 * .crumb back link; header card (monogram, role, meta, status chip, .nxt
 * next-action block); .two layout: left = answers (.kv2), interviews,
 * documents; right = .vtl progress (the 8 CONFIRMED recruitment stages, with
 * the wireframe's per-stage sublabels), activity feed, help card.
 * Drafts have no tracker yet, so they go straight back into the apply flow.
 */
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  CircleAlert,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  MessageSquareText,
  Phone,
  Search,
  ShieldCheck,
  Users,
  Video,
} from "@/components/applicant/icons";
import { getApplication, useApplicantStore, useIsLiveApplicant } from "@/lib/applicant/service";
import { questionsForJob, testFormIdForJob } from "@/lib/journeys/applicant";
import { useDraft } from "@/components/applicant/tests/taker";
import { answeredCount, readScreeningAnswers } from "@/lib/applicant/screening";
import { SERVICE_AUDIT_CTA } from "@/lib/public-site/business-content";
import { stagesForApplication } from "@/lib/applicant/stages";
import { PtApplication } from "@/components/talent-phone/PtApplication";
import { useIsPhone } from "@/components/talent-phone/kit";
import { APPLICATION_STAGES, type Application, type ApplicantDocument } from "@/lib/applicant/types";
import { stageColor } from "@/lib/applicant/stage-tone";
import { Chip, EmptyState, JobCover } from "./primitives";
import { deptFromRole, type RolePhoto } from "./ApplicationsBody";
import { StatusDot } from "./applications/next-step";
import { NextActionIcon } from "./next-action";
import { Reveal } from "./motion";
import { markClass } from "./mark";
import { UnderReviewBadge } from "./UnderReviewBadge";
import { CARD } from "./SectionCard";
import { interviewView } from "@/lib/applicant/interview-state";
import { useInterviewRequests } from "@/lib/bridge/interview-requests";
import { documentIcon, documentStatus } from "./document-meta";
import { INTERVIEW_KIND_ICON, INTERVIEW_KIND_LABEL } from "./InterviewsBody";
import {
  applicationStatus,
  CardHeading,
  dayDiff,
  dueIn,
  fmtActivity,
  fmtDay,
  fmtDayShort,
  fmtWeekdayDay,
  interviewDateLong,
  interviewDayLabel,
  interviewTimeRange,
  RowIcon,
} from "./applications/shared";

const WEEKDAY_LEAD = /^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\b[.,]?\s*/;

export function ApplicationDetailBody({ applicationId, photos = {} }: { applicationId: string; photos?: Record<string, RolePhoto> }) {
  const store = useApplicantStore();
  const phone = useIsPhone();
  const ivRequests = useInterviewRequests();
  const router = useRouter();
  const [showAll, setShowAll] = useState(false);
  const a = store.applications.find((app) => app.id === applicationId);
  // The test this role carries (if any), taken inside the application. Status only, never marks.
  const live = useIsLiveApplicant(); // real applications carry no sample test or screening set
  const testId = a && !live ? testFormIdForJob({ id: a.vacancyId, role: a.role }) : undefined;
  const testDraft = useDraft(`${store.profile.id}:apply-${a?.vacancyId ?? ""}`, testId ?? "none").draft;
  const testStatus = testDraft.submittedAt ? "Submitted" : "Not started";

  // Live: read this application once, which brings the answers that were sent (the list carries none).
  useEffect(() => {
    void getApplication(applicationId);
  }, [applicationId]);

  // A draft has no tracker/activity to show — it belongs in the apply flow.
  useEffect(() => {
    if (a && a.lifecycle === "draft") {
      router.replace(a.vacancyId ? `/applicant/apply?job=${a.vacancyId}` : "/applicant/apply");
    }
  }, [a, router]);

  if (!a) {
    return (
      <div>
        <BackCrumb />
        <div className={CARD}>
          <EmptyState
            icon={Search}
            title="Application not found"
            description="Open My Applications to find your current records."
            action={
              <Link href="/applicant/applications" className="ap-btn ap-btn-s ap-btn-sm mt-1.5">
                Back to My Applications
              </Link>
            }
          />
        </div>
      </div>
    );
  }
  if (a.lifecycle === "draft") return null; // redirecting
  // Phones (Stage 3, lead 2026-12-23): the new sheet design PT_Application. Desktop and tablet unchanged.
  if (phone) {
    const ph = a.vacancyId ? photos[a.vacancyId] : undefined;
    return <PtApplication a={a} process={ph?.process} image={ph?.image ?? null} />;
  }

  const { label, tone } = applicationStatus(a, store.interviews);
  const photo: RolePhoto = (a.vacancyId && photos[a.vacancyId]) || { image: null, department: deptFromRole(a.role) };
  const facts: [string, string][] = [
    ...(a.submittedAt ? ([["Applied", fmtDay(a.submittedAt)]] as [string, string][]) : []),
    ["Company", a.company],
    ["Location", a.location],
    ["Type", a.employmentType],
  ];
  const interviews = store.interviews.filter((v) => v.applicationId === a.id);
  const upcoming = interviews.filter((v) => v.status === "scheduled");
  const completed = interviews.filter((v) => v.status === "completed");
  const cancelledIv = interviews.filter((v) => v.status === "cancelled");
  const requested = store.documents.filter((d) => d.forApplicationId === a.id);
  const reused = store.documents.filter((d) => d.category === "application" && d.usedInApplicationIds.includes(a.id));
  const inPool = a.lifecycle === "in_talent_pool";
  // Documents HR has sent back: shown as a short "To do" line above the list.
  const docTodos = [...requested, ...reused].filter((d) => d.status === "action-required" && d.resubmission);

  // Due date for the next action: the earliest outstanding requested document.
  const dueDoc = requested
    .filter((d) => d.status === "action-required" && d.due)
    .sort((x, y) => (x.due! < y.due! ? -1 : 1))[0];
  const nextIsInterview = a.next?.href.includes("/interviews") ?? false;
  const nextIv = nextIsInterview ? upcoming[0] : undefined;

  // Seed detail strings lead with a bare weekday ("Saturday. Beeliv needs…");
  // show the full date the wireframe shows instead ("Due Sat, 3 Oct 2026. …").
  let nextDetail = a.next?.detail ?? "";
  if (WEEKDAY_LEAD.test(nextDetail)) {
    if (dueDoc?.due) nextDetail = nextDetail.replace(WEEKDAY_LEAD, `Due ${fmtWeekdayDay(dueDoc.due)}. `);
    else if (nextIv?.scheduledAt) nextDetail = nextDetail.replace(WEEKDAY_LEAD, `${interviewDateLong(nextIv.scheduledAt)} · `).replace(/·\s*·/, "·");
  }

  // Per-role screening questions (lib/applicant/screening.ts); the role title picks the set.
  const screeningQs = live ? [] : questionsForJob({ id: a.vacancyId, role: a.role });
  const answered = answeredCount(screeningQs, readScreeningAnswers(a.form, screeningQs));
  const yes = (v: string) => v.toLowerCase();
  const answers: [string, string][] = [
    ["Hospitality experience", a.form.yearsExperience || "Not provided"],
    ["Expected salary", a.form.expectedSalary || "Not provided"],
    ["Earliest start", formatStart(a.form.earliestStart)],
    ["Preferred location", a.form.preferredLocation || "Not provided"],
    ["Shifts, weekends, holidays", `${a.form.willingShifts}, ${yes(a.form.willingWeekends)}, ${yes(a.form.willingHolidays)}`],
    ["Screening questions", `${answered} of ${screeningQs.length} answered`],
    ...(testId ? ([["Test", testStatus]] as [string, string][]) : []),
  ];
  const skills = Object.values(a.form.skills ?? {}).flat();
  const moreAnswers: [string, string][] = [
    ["Availability", a.form.availability || "Not provided"],
    ["Sectors worked in", a.form.sectors.length ? a.form.sectors.join(", ") : "Not provided"],
    ["Key skills", skills.length ? skills.join(", ") : "Not provided"],
    // Older drafts may hold a role certificate; no fixed row when there is none.
    ...(a.form.roleCertificateFileName ? ([["Role certificate", a.form.roleCertificateFileName]] as [string, string][]) : []),
    ["Phone", a.form.phone || "Not provided"],
    ["Email", a.form.email || "Not provided"],
  ];

  return (
    <div>
      <BackCrumb />

      {/* Header card */}
      {/* Phones: stacked like a job-board card (status, role, company, place, muted line, one solid action). */}
      <Reveal as="section" className="mb-5 rounded-[20px] border border-(--ap-line) bg-white p-4 min-[768px]:hidden">
        {label === "Under review" ? <UnderReviewBadge size="md" /> : <Chip tone={tone}>{label}</Chip>}
        <h1 className="mt-3 text-[20px] leading-snug font-medium">{a.role}</h1>
        <p className="mt-1 text-[16px] text-(--ap-ink-2)">{a.company}</p>
        <p className="text-[16px] text-(--ap-ink-2)">{a.location}</p>
        <p className="mt-2.5 text-[15px] text-(--ap-muted)">
          {a.submittedAt ? `Applied ${fmtDay(a.submittedAt)} · ` : ""}
          {a.employmentType}
        </p>
        {a.next ? (
          <>
            <p className="mt-3 flex items-start gap-2 text-[15px] text-(--ap-ink-2)">
              <CircleAlert className="mt-0.5 size-4 shrink-0 text-(--ap-warn)" strokeWidth={1.8} aria-hidden="true" />
              <span className={markClass(a.next.tone)}>{a.next.label}</span>
            </p>
            <Link href={a.next.href} className="ap-btn ap-btn-p ap-btn-hero mt-4 w-full min-[768px]:w-max min-[768px]:min-w-[300px]">
              <NextActionIcon href={a.next.href} className="size-4.5" />
              {a.next.ctaLabel}
            </Link>
          </>
        ) : (
          <p className="mt-3 text-[15px] text-(--ap-muted)">{inPool ? <span className="ap-mark ap-mark-violet">This role was filled. You&apos;re in the talent pool for similar roles.</span> : a.lifecycle === "withdrawn" ? "This application is closed." : a.lifecycle === "not_selected" ? "This application wasn't selected to proceed at this time." : a.lifecycle === "completed" ? "This application is complete." : "Nothing needed from you. Beeliv is reviewing your application."}</p>
        )}
      </Reveal>

      {/* Desktop header (prototype DK_AAppDetail): role photo with status, serif role and where it is up to. */}
      <Reveal as="section" className="relative mb-5 h-[210px] overflow-hidden rounded-[26px] shadow-[0_1px_2px_rgba(28,18,40,.05),0_18px_40px_-24px_rgba(28,18,40,.45)] max-[767px]:hidden">
        <JobCover image={photo.image} department={photo.department} className="size-full" />
        <span aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(90deg,rgba(20,6,28,.82)_0%,rgba(20,6,28,.35)_60%,rgba(20,6,28,.1)_100%)]" />
        <div className="absolute bottom-7 left-8 flex max-w-[70%] flex-col gap-2 text-white">
          <span className="inline-flex self-start rounded-full bg-white/95 px-3 py-1">
            <StatusDot tone={tone} color={a.lifecycle === "submitted" ? stageColor(a) : undefined} animate={false}>{label}</StatusDot>
          </span>
          <h1 className="ap-serif truncate text-[38px] leading-[1.1] font-semibold">{a.role}</h1>
          <p className="text-[15px] text-white/90">
            {a.company} · {a.location}
            {a.lifecycle === "submitted" ? ` · Step ${Math.max(stagesForApplication(a.stage, photo.process).indexOf(a.stage), 0) + 1} of ${stagesForApplication(a.stage, photo.process).length}` : ""}
          </p>
        </div>
      </Reveal>

      {a.next ? (
        <Reveal as="section" className="mb-5 flex items-center gap-[22px] rounded-3xl bg-[#f6ecd9] px-[26px] py-[22px] shadow-[0_1px_2px_rgba(28,18,40,.05),0_18px_40px_-24px_rgba(28,18,40,.45)] max-[767px]:hidden">
          {/* eslint-disable-next-line @next/next/no-img-element -- static decorative art */}
          <img src="/images/applicant/next-action-folder.webp" alt="" aria-hidden="true" className="size-[78px] shrink-0 object-contain" />
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="flex flex-wrap items-center gap-2 text-[12px] font-extrabold tracking-[.08em] text-[#7a5d1e] uppercase">
              What to do now
              {dueDoc?.due ? <span className="tracking-normal normal-case">· {dueIn(dueDoc.due)}</span> : nextIv?.scheduledAt ? <span className="tracking-normal normal-case">· {dayDiff(nextIv.scheduledAt) <= 0 ? "Today" : dayDiff(nextIv.scheduledAt) === 1 ? "Tomorrow" : `In ${dayDiff(nextIv.scheduledAt)} days`}</span> : null}
            </span>
            <b className="ap-serif text-[21px] leading-snug font-semibold">{a.next.label}</b>
            {nextDetail ? <span className="text-[14px] text-(--ap-muted)">{nextDetail}</span> : null}
          </span>
          <Link href={a.next.href} className="ap-btn ap-btn-p ap-btn-hero shrink-0">
            <NextActionIcon href={a.next.href} className="size-4.5" />
            {a.next.ctaLabel}
          </Link>
        </Reveal>
      ) : (
        <Reveal as="section" className="mb-5 flex items-start gap-3 rounded-3xl bg-white px-[26px] py-5 text-[15px] text-(--ap-ink-2) shadow-[0_1px_2px_rgba(28,18,40,.05),0_18px_40px_-24px_rgba(28,18,40,.45)] max-[767px]:hidden">
          {inPool || a.lifecycle === "withdrawn" ? (
            <Users className="mt-0.5 size-5 shrink-0 text-(--ap-violet)" strokeWidth={1.6} aria-hidden="true" />
          ) : a.lifecycle === "completed" ? (
            <Check className="mt-0.5 size-5 shrink-0 text-(--ap-violet)" strokeWidth={1.6} aria-hidden="true" />
          ) : (
            <Clock3 className="mt-0.5 size-5 shrink-0 text-(--ap-violet)" strokeWidth={1.6} aria-hidden="true" />
          )}
          <span>
            {inPool
              ? "This role was filled. You're in the talent pool, so Beeliv can suggest you for similar roles."
              : a.lifecycle === "withdrawn"
                ? "This application is closed. Your profile stays in the Beeliv talent pool, so you can still be considered for other roles."
                : a.lifecycle === "not_selected"
                  ? "This application wasn't selected to proceed at this time."
                  : a.lifecycle === "completed"
                    ? "This application is complete. Nothing more is needed from you here."
                    : "Nothing needed from you. The Beeliv team is reviewing your application and will update you here."}
          </span>
        </Reveal>
      )}

      <div className="grid grid-cols-1 items-start gap-5 min-[1100px]:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex min-w-0 flex-col gap-5">
          {/* Documents */}
          {requested.length || reused.length ? (
            <Reveal as="section" className={CARD}>
              <CardHeading
                title="Documents for this role"
                right={
                  <Link href="/applicant/documents" className="ap-hit shrink-0 text-[13px] font-bold whitespace-nowrap text-(--ap-violet) hover:text-(--ap-plum)">
                    Manage
                  </Link>
                }
              />
              {docTodos.length ? (
                <ul className="m-0 mb-3.5 flex list-none flex-col gap-1 p-0" aria-label="To do">
                  {docTodos.map((d) => (
                    <li key={d.id}>
                      <Link
                        href={`/applicant/documents#doc-${d.id}`}
                        className="flex min-h-11 items-center gap-2.5 rounded-xl bg-[#FFFBEB] px-3.5 py-2 text-[15px] text-(--ap-ink)! hover:bg-[#FEF3C7]"
                      >
                        <span className="text-[13px] font-semibold text-(--ap-muted)">To do</span>
                        <span className="min-w-0 flex-1">Upload your {d.name.toLowerCase()} again</span>
                        <ChevronRight className="size-4.5 shrink-0 text-(--ap-faint)" aria-hidden="true" />
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : null}
              <div className="flex flex-col gap-2.5">
                {[...requested, ...reused].map((d) => (
                  <DocRow key={d.id} doc={d} />
                ))}
              </div>
            </Reveal>
          ) : null}
          {/* Answers */}
          <Reveal as="section" className={CARD}>
            <CardHeading
              title="Application details"
              right={
                <button
                  type="button"
                  onClick={() => setShowAll((s) => !s)}
                  aria-expanded={showAll}
                  className="ap-hit shrink-0 text-sm font-bold whitespace-nowrap text-(--ap-violet) hover:text-(--ap-plum)"
                >
                  {showAll ? "Show less" : "View full application"}
                </button>
              }
            />
            <dl className="m-0 grid grid-cols-2 gap-x-6 gap-y-4 max-[640px]:grid-cols-1">
              {(showAll ? [...answers, ...moreAnswers] : answers).map(([k, v]) => (
                <div key={k} className="flex min-w-0 flex-col gap-0.5">
                  <dt className="text-sm font-semibold text-(--ap-muted)">{k}</dt>
                  <dd className="m-0 text-base font-semibold [overflow-wrap:anywhere]">{v}</dd>
                </div>
              ))}
            </dl>
          </Reveal>

          {/* Interviews & assessments */}
          <Reveal as="section" className={CARD}>
            <CardHeading title="Interviews & assessments" />
            {upcoming.length || completed.length || cancelledIv.length ? (
              <div>
                {upcoming.map((v) => (
                  <Row
                    key={v.id}
                    icon={<RowIcon icon={INTERVIEW_KIND_ICON[v.kind] ?? Video} />}
                    title={v.title}
                    sub={
                      v.scheduledAt
                        ? `${INTERVIEW_KIND_LABEL[v.kind] ?? v.kind} · ${interviewDayLabel(v.scheduledAt)} · ${interviewTimeRange(v.scheduledAt, v.durationMinutes)}`
                        : (INTERVIEW_KIND_LABEL[v.kind] ?? v.kind)
                    }
                    right={
                      interviewView(v, ivRequests).kind === "waiting" ? (
                        <Chip tone="warn">New time requested</Chip>
                      ) : (
                        <Link href="/applicant/interviews" className="ap-btn ap-btn-l ap-btn-sm">
                          View
                        </Link>
                      )
                    }
                  />
                ))}
                {cancelledIv.map((v) => (
                  <Row
                    key={v.id}
                    icon={<RowIcon icon={INTERVIEW_KIND_ICON[v.kind] ?? Video} />}
                    title={v.title}
                    sub={`${INTERVIEW_KIND_LABEL[v.kind] ?? v.kind} · We will contact you if another interview is needed`}
                    right={<Chip tone="mute">Cancelled by Beeliv</Chip>}
                  />
                ))}
                {completed.map((v) => (
                  <Row
                    key={v.id}
                    icon={<RowIcon icon={Check} tone="ok" />}
                    title={v.title}
                    sub={`${INTERVIEW_KIND_LABEL[v.kind] ?? v.kind} · ${v.completedAt ? fmtDay(v.completedAt) : ""}`}
                    right={<Chip tone="ok">Completed</Chip>}
                  />
                ))}
              </div>
            ) : (
              <EmptyState icon={Calendar} title="None yet" description="If you're shortlisted, interview and assessment details appear here." />
            )}
          </Reveal>

        </div>

        <aside className="flex min-w-0 flex-col gap-5">
          {/* Progress — confirmed 8 stages */}
          <Reveal as="section" className={CARD}>
            <CardHeading title="Your progress" aside />
            <StageTimeline app={a} process={photo.process} />
          </Reveal>

          {/* About the role (prototype DK_AAppDetail) */}
          <Reveal as="section" className={`${CARD} max-[767px]:hidden`}>
            <CardHeading title="About the role" aside />
            <dl className="m-0">
              {facts.map(([k, v]) => (
                <div key={k} className="flex items-center justify-between gap-4 border-t border-(--ap-line-2) py-3">
                  <dt className="text-[14px] text-(--ap-muted)">{k}</dt>
                  <dd className="m-0 text-right text-[14.5px] font-bold">{v}</dd>
                </div>
              ))}
            </dl>
          </Reveal>

          {/* Activity + help: phones only; the desktop prototype keeps the side rail to progress and the role. */}
          <Reveal as="section" className={`${CARD} min-[768px]:hidden`}>
            <CardHeading title="Activity" aside />
            <div>
              {a.activity.map((x, i) => (
                <div key={`${x.title}-${i}`} className="flex gap-3 border-t border-(--ap-line-2) py-3">
                  <span className="mt-1.75 size-2 shrink-0 rounded-full bg-(--ap-violet)" aria-hidden="true" />
                  <div className="min-w-0">
                    <b className="block text-sm">{x.title}</b>
                    <span className="text-[13px] text-(--ap-muted)">
                      {x.detail ? `${x.detail} · ` : ""}
                      <time dateTime={x.when}>{fmtActivity(x.when)}</time>
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </Reveal>

          {/* Help */}
          <Reveal as="section" className={`${CARD} bg-linear-to-b from-white to-[#fbf8fd] min-[768px]:hidden`}>
            <div className="flex items-start gap-3.5">
              <RowIcon icon={MessageSquareText} />
              <div className="min-w-0">
                <b className="block text-base">Questions about this application?</b>
                <p className="ap-sm mt-1">The Beeliv recruitment team can help with dates, documents or anything on this page.</p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <a href={SERVICE_AUDIT_CTA.phoneHref} className="ap-btn ap-btn-l ap-btn-sm flex-1">
                <Phone className="size-4" aria-hidden="true" /> Call Beeliv
              </a>
              <Link href="/contact" className="ap-btn ap-btn-s ap-btn-sm flex-1">
                Contact page
              </Link>
            </div>
            <p className="mt-2.5 text-[13px] text-(--ap-muted)">{SERVICE_AUDIT_CTA.phone}</p>
          </Reveal>
        </aside>
      </div>
    </div>
  );
}

function BackCrumb() {
  return (
    <Link
      href="/applicant/applications"
      className="mb-1.5 inline-flex items-center gap-1.5 py-1 text-sm font-bold text-(--ap-violet) hover:text-(--ap-plum) max-[1100px]:min-h-11 max-[1100px]:py-0"
    >
      <ChevronLeft className="size-3.75" aria-hidden="true" />
      My Applications
    </Link>
  );
}

function Row({ icon, title, sub, right }: { icon: ReactNode; title: string; sub: string; right: ReactNode }) {
  return (
    <div className="grid grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-3.5 border-t border-(--ap-line-2) py-3.5 max-[640px]:grid-cols-[40px_minmax(0,1fr)] max-[640px]:[&>*:last-child]:col-start-2 max-[640px]:[&>*:last-child]:justify-self-start">
      {icon}
      <div className="min-w-0">
        <b className="block text-base">{title}</b>
        <span className="ap-sm">{sub}</span>
      </div>
      {right}
    </div>
  );
}

function DocRow({ doc: d }: { doc: ApplicantDocument }) {
  // Module 1 §3 wording: Pending / Uploaded / Approved (application), Pending / Submitted / Verified (pre-employment).
  const status = documentStatus(d);
  const chip = (
    <Chip tone={status.tone} icon={d.status === "verified" ? ShieldCheck : undefined}>
      {status.label}
    </Chip>
  );
  return (
    <Link
      href={d.resubmission ? `/applicant/documents#doc-${d.id}` : "/applicant/documents"}
      className="flex min-h-14 items-center gap-3 rounded-xl border border-(--ap-line) bg-white px-3.5 py-3 text-(--ap-ink)! transition-colors hover:border-[#dccfe6]"
    >
      <RowIcon icon={documentIcon(d)} size={40} />
      {/* Phones: status sits under the name so long names never collide with it. */}
      <span className="flex min-w-0 flex-1 items-center gap-3 max-[640px]:flex-col max-[640px]:items-start max-[640px]:gap-1.5">
        <b className="min-w-0 flex-1 text-base leading-[1.3] font-semibold">{d.name}</b>
        <span className="shrink-0">{chip}</span>
      </span>
      <ChevronRight className="size-4.5 shrink-0 text-(--ap-faint)" aria-hidden="true" />
    </Link>
  );
}

/**
 * Wireframe `.vtl`, carrying the 8 CONFIRMED recruitment stage names
 * (APPLICATION_STAGES) rather than the wireframe's placeholder labels.
 * Sublabels follow the wireframe: "Completed · 12 Sep", "Current · …",
 * "Upcoming" (or "Closed" once the application left the pipeline).
 */
function StageTimeline({ app: a, process }: { app: Application; process?: string[] }) {
  const shown = stagesForApplication(a.stage, process);
  const inPool = a.lifecycle === "in_talent_pool" || a.lifecycle === "not_selected" || a.lifecycle === "withdrawn";
  return (
    <ol className="m-0 list-none p-0" aria-label="Recruitment progress">
      {shown.map((i, n) => {
        const stage = APPLICATION_STAGES[i];
        let k: "done" | "now" | "up" = i < a.stage ? "done" : i === a.stage ? "now" : "up";
        if (inPool && i > a.stage) k = "up";
        const date = a.stageDates[i];
        const sub =
          k === "done"
            ? `Completed${date ? ` · ${fmtDayShort(date)}` : ""}`
            : k === "now"
              ? inPool
                ? "Closed"
                : date && dayDiff(date) > 0
                  ? `Current · ${fmtDayShort(date)}`
                  : `Current · ${i <= 1 ? "In review" : "In progress"}`
              : "Upcoming";
        const last = n === shown.length - 1;
        return (
          <li
            key={stage}
            aria-current={k === "now" ? "step" : undefined}
            className={`relative flex gap-3.5 ${last ? "" : "pb-4.5"}`}
          >
            {last ? null : (
              <span
                aria-hidden="true"
                className={`absolute top-7 bottom-0.5 left-3 w-0.5 ${k === "done" ? "bg-(--ap-violet)" : "bg-(--ap-line)"}`}
              />
            )}
            <span
              aria-hidden="true"
              className={`relative z-[1] flex size-6.5 shrink-0 items-center justify-center rounded-full border-2 max-[767px]:size-6 ${
                k === "done"
                  ? "border-(--ap-violet) bg-(--ap-violet) text-white"
                  : k === "now"
                    ? "border-(--ap-violet) bg-white shadow-[0_0_0_4px_var(--ap-tint-2)]"
                    : "border-[#cfc8d8] bg-white"
              }`}
            >
              {k === "done" ? <Check className="size-3.5" strokeWidth={2.4} /> : k === "now" ? <i className="block size-2.25 rounded-full bg-(--ap-violet)" /> : null}
            </span>
            <div className="min-w-0 pt-0.5 leading-[1.35]">
              <b className={`block text-[15px] ${k === "now" ? (inPool ? "text-(--ap-ink)" : "text-(--ap-violet)") : k === "up" ? "font-semibold text-(--ap-muted)" : ""}`}>
                {stage}
              </b>
              {k === "now" && !inPool && i === 1 && a.lifecycle === "submitted" ? <UnderReviewBadge size="sm" animate={false} className="mt-1" /> : <span className="text-[13px] text-(--ap-muted)">{sub}</span>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** "2026-11-01" -> "1 Nov 2026"; free text ("Immediately") passes through. */
function formatStart(v: string): string {
  if (!v) return "Not provided";
  return /^\d{4}-\d{2}-\d{2}$/.test(v) ? fmtDay(`${v}T12:00:00`) : v;
}
