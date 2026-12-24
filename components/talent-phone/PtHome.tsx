"use client";

/**
 * Talent phone Overview, translated 1:1 from the design sheet screen PT_AHome (lead 2026-12-23).
 * Top bar (photo, greeting, serif name, bell) - lavender jobs hero with search and quick chips - "Your next step" sand card
 * - "Roles for you" swipe cards. Minimal (lead 2026-12-23): slim search band, no headline/photo, no applications block (Applied tab has it). Values come from the same applicant store as desktop.
 * Where the sheet is silent: no open roles (a plain card), no applications (section hidden), Staff access granted
 * (the next-step card points to the Staff Hub).
 */
import { useProfileDocuments } from "@/lib/applicant/doc-summary";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import type { ApplicantJob as Job } from "@/lib/applicant/jobs";
import { computeProfileCompleteness, useApplicantNames, useApplicantStore, useIsLiveApplicant } from "@/lib/applicant/service";
import { useAvatarState } from "@/lib/applicant/avatar";
import { useSavedJobs } from "@/lib/applicant/saved";
import { formatDueLabel } from "@/lib/applicant/time";
import { useInterviewRequests } from "@/lib/bridge/interview-requests";
import { interviewView } from "@/lib/applicant/interview-state";
import { setupDone, SETUP_TOTAL, STAFF_HUB_HOST, STAFF_HUB_URL, useStaffHubSetup } from "@/lib/applicant/staff-access";
import { applicationStatus, isTerminal } from "@/components/applicant/applications/shared";
import { AppRow } from "./PtApplications";
import { interviewSentence, nextStepLine } from "@/components/applicant/applications/next-step";
import { toggleSaveWithToast } from "@/components/applicant/jobs/SaveJobButton";
import { PtAvatar, PtBell, PtChip, PtIcon, PtSectionHead, useGreeting } from "./kit";

export type Step = { eyebrow: string; title: string; sub: ReactNode; cta: string; href: string; icon: ReactNode; external?: boolean; progress?: { done: number; total: number; label?: string } };

export function PtHome({ jobs }: { jobs: Job[] }) {
  const store = useApplicantStore();
  const { applications, interviews } = store;
  const live = useIsLiveApplicant();
  const { gender } = useAvatarState();
  const names = useApplicantNames(gender);
  const name = live ? names.first : store.applications.length ? names.first : store.profile.preferredName || names.first;
  const greet = useGreeting();
  const step = useNextStep();

  const openJobs = jobs.filter((j) => !j.closed);
  const fresh = openJobs.filter((j) => j.daysAgo <= 7).length;
  const roles = openJobs.slice(0, 4);
  // Quick chips: the departments of the roles that are open now (nothing fixed).
  const chips = [...new Set(openJobs.map((j) => j.department).filter(Boolean))].slice(0, 6) as string[];
  const mine = applications.filter((a) => !isTerminal(a)).slice(0, 3);

  return (
    <div className="pt">
      <h1 className="sr-only">Home</h1>
      <header className="pt-top">
        <Link href="/applicant/profile" aria-label="Your profile" className="flex-none"><PtAvatar size={48} /></Link>
        <div className="min-w-0 flex-1">
          <span className="block text-[13.5px] text-(--pt-muted)">{greet}</span>
          <span className="pt-serif block truncate text-[25px] leading-[1.15] tracking-[-.01em]">{name || "Welcome"}</span>
        </div>
        <PtBell />
      </header>

      <div className="pt-body">
        <Hero open={openJobs.length} fresh={fresh} chips={chips} />

        <NextStepCard step={step} />

        <section className="flex flex-col gap-1.5" aria-label="Roles for you">
          <PtSectionHead title="Roles for you" href="/applicant/jobs" link="View all" />
          {roles.length ? (
            <div className="pt-scroll">
              {roles.map((j) => <RoleCard key={j.id} job={j} applied={applications.some((a) => a.vacancyId === j.id && a.lifecycle !== "draft")} />)}
            </div>
          ) : (
            <div className="pt-card flex items-center gap-3 p-4">
              <span className="pt-tile bg-[#f6eefa] text-(--pt-violet)">{PtIcon.bag()}</span>
              <span className="min-w-0 flex-1">
                <b className="block text-[15px]">No open roles right now</b>
                <span className="block text-[13px] leading-snug text-(--pt-muted)">New roles are added often. Check back soon.</span>
              </span>
            </div>
          )}
        </section>

        {mine.length ? (
          <section className="flex flex-col gap-1.5" aria-label="Your applications">
            <PtSectionHead title="Your applications" href="/applicant/applications" link="See all" />
            <div className="pt-card overflow-hidden">
              {mine.map((a) => <AppRow key={a.id} a={a} interviews={interviews} documents={store.documents} />)}
            </div>
          </section>
        ) : null}
      </div>
    </div>
  );
}

/** Sheet PT_AHome hero, without its picture (lead 2026-12-23): caps label, serif-weight headline, open roles, search, quick chips. */
function Hero({ open, fresh, chips }: { open: number; fresh: number; chips: string[] }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    router.push(q.trim() ? `/applicant/jobs?q=${encodeURIComponent(q.trim())}` : "/applicant/jobs");
  };
  return (
    <section aria-label="Find a role" className="relative overflow-hidden rounded-[28px] bg-[#efe3f6] px-5 pt-[18px] pb-[18px]">
      <span aria-hidden="true" className="absolute -top-[70px] -right-[60px] size-[230px] rounded-full bg-white/50" />
      <span className="relative block">
        <span className="text-[11.5px] font-extrabold tracking-[.08em] text-[#8a6a2a] uppercase">Beeliv Jobs</span>
        <b className="pt-serif mt-1.5 -mr-2 block text-[24px] leading-[1.15] text-(--pt-ink)">Find your next <span className="text-(--pt-violet)">hospitality</span> role</b>
      </span>
      <span className="relative mt-2.5 flex items-center gap-1.5 text-[13.5px] font-bold text-[#4a434c]">
        <span className={`size-2 rounded-full ${open ? "bg-[#1d9b55] shadow-[0_0_0_3px_rgba(29,155,85,.18)]" : "bg-[#8a8494]"}`} aria-hidden="true" />
        {open ? `${open} open ${open === 1 ? "role" : "roles"}${fresh ? ` · ${fresh} new this week` : ""}` : "No open roles right now"}
      </span>
      <form role="search" onSubmit={submit} className="relative mt-3.5 flex h-14 items-center gap-2.5 rounded-[28px] bg-white pr-2 pl-4 text-[#7a7280] shadow-[0_10px_24px_-12px_rgba(42,11,71,.35)]">
        {PtIcon.search(19)}
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search roles or places" placeholder="Search roles or places" enterKeyHint="search" autoComplete="off" className="min-w-0 flex-1 border-0 bg-transparent text-base text-(--pt-ink) outline-none placeholder:text-[#7a7280]" />
        <button type="submit" aria-label="Search" className="flex size-10 flex-none items-center justify-center rounded-full bg-(--pt-violet) text-white">{PtIcon.search(18)}</button>
      </form>
      {chips.length ? (
        <span className="relative mt-3 -mr-5 flex gap-2 overflow-x-auto pr-5 [scrollbar-width:none]">
          {chips.map((c) => (
            <Link key={c} href={`/applicant/jobs?q=${encodeURIComponent(c)}`} className="flex h-[38px] flex-none items-center rounded-[19px] bg-white/75 px-[15px] text-[14px] font-bold text-[#3f3a48]!">{c}</Link>
          ))}
        </span>
      ) : null}
    </section>
  );
}

/** Same block as the Admin phone Home hero (pa.css .pa-hero): purple card, caps label, 20px title, 14px line, white 44px button. */
export function NextStepCard({ step }: { step: Step }) {
  const btn = step.cta; // text only, like the Admin hero button
  const cls = "pt-hero-btn";
  return (
    <section aria-label="Your next step" className="pt-nx">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/images/applicant/next-action-folder.webp" alt="" aria-hidden="true" className="pt-nx-img" />
      <span className="pt-nx-cap">{step.eyebrow}</span>
      <b className="pt-nx-title">{step.title}</b>
      {step.sub ? <span className="pt-nx-text">{step.sub}</span> : null}
      {step.progress ? (
        <span className="pt-nx-prog">
          <span className="pt-nx-bar" aria-hidden="true"><i style={{ width: `${Math.round((step.progress.done / Math.max(step.progress.total, 1)) * 100)}%` }} /></span>
          <span>{step.progress.label ?? `${step.progress.done} of ${step.progress.total}`}</span>
        </span>
      ) : null}
      {step.external ? <a href={step.href} className={cls}>{btn}</a> : <Link href={step.href} className={cls}>{btn}</Link>}
    </section>
  );
}

/** One role card (sheet PT_Jobs / Home). `full` = full width in the Find jobs list; otherwise the Home carousel size. */
export function RoleCard({ job, applied, full = false }: { job: Job; applied: boolean; full?: boolean }) {
  const saved = useSavedJobs().includes(job.id);
  const href = `/applicant/jobs/${job.id}`;
  return (
    <div className={`pt-card relative flex flex-col gap-3 p-3.5 ${full ? "w-full" : "w-[86%] flex-none snap-start"}`}>
      <span className="flex items-start gap-3.5">
        {job.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={job.image.src} alt="" className="block size-[76px] flex-none rounded-2xl object-cover" />
        ) : (
          <span className="flex size-[76px] flex-none items-center justify-center rounded-2xl bg-[#f6eefa] text-(--pt-violet)" aria-hidden="true">{PtIcon.bag(28)}</span>
        )}
        <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
          {/* The whole card opens the role: the title link stretches over it; the bookmark sits above. */}
          <Link href={href} className="text-[16.5px] leading-[1.25] font-bold after:absolute after:inset-0 after:content-['']">{job.role}</Link>
          <span className="truncate text-[13.5px] font-semibold text-(--pt-ink)">{job.company}</span>
          <span className="flex items-center gap-1 text-[13px] font-semibold text-(--pt-ink-2)"><span className="text-(--pt-violet)">{PtIcon.pin()}</span><span className="truncate">{job.location}</span></span>
        </span>
        <button type="button" onClick={() => toggleSaveWithToast(job.id)} aria-pressed={saved} aria-label={saved ? `Remove ${job.role} from saved jobs` : `Save ${job.role}`} className={`relative z-[1] -mt-2 -mr-2 flex size-10 flex-none items-center justify-center ${saved ? "text-(--pt-violet) [&_path]:fill-current" : "text-[#9a929c]"}`}>
          {PtIcon.save()}
        </button>
      </span>
      <span className="flex flex-wrap items-center gap-1.5">
        {job.pay ? <span className="inline-flex h-[26px] items-center rounded-[13px] bg-[#bdf2cf] px-2.5 text-[12.5px] font-extrabold text-[#075c2b]">{job.pay}</span> : null}
        {job.employmentType ? <span className="inline-flex h-[26px] items-center rounded-[13px] bg-[#efdff6] px-2.5 text-[12.5px] font-bold text-(--pt-violet)">{job.employmentType}</span> : null}
        {applied ? <PtChip tone="ok">Applied</PtChip> : null}
      </span>
      <span className="flex justify-between gap-2 border-t border-[#f0ebf1] pt-2.5 text-[12.5px] text-(--pt-soft)">
        <span className="truncate">{[job.postedLabel, job.closes].filter(Boolean).join(" · ")}</span>
        <b className="flex-none text-(--pt-violet)">View role</b>
      </span>
    </div>
  );
}

/** The ONE next thing, in the same order as the desktop Home: offer, interview, documents owed, draft, other step, waiting, profile, first job. */
function useNextStep(): Step {
  const store = useApplicantStore();
  const { applications, interviews, documents } = store;
  const ivRequests = useInterviewRequests();
  const setup = useStaffHubSetup();
  const profileDocs = useProfileDocuments(documents); // live: the real files on the server
  const completeness = computeProfileCompleteness(store.profile, profileDocs);
  const submitted = applications.filter((a) => a.lifecycle !== "draft");

  if (store.profile.staffEntitlement.granted) {
    const done = setupDone(setup);
    const ready = done === SETUP_TOTAL;
    const outlet = store.profile.staffEntitlement.outletName ?? "";
    return ready
      ? { eyebrow: `Staff${outlet ? ` · ${outlet}` : ""}`, title: "Your Staff Hub", sub: `Schedules, attendance and more at ${STAFF_HUB_HOST}.`, cta: "Open Staff Hub", href: STAFF_HUB_URL, icon: PtIcon.arrow(), external: true }
      : { eyebrow: "You're on the team", title: "Your Staff Hub is ready", sub: `${done} of ${SETUP_TOTAL} setup steps done.`, cta: done ? "Continue setup" : "Set up Staff Hub", href: "/applicant/staff-access", icon: PtIcon.star(), progress: { done, total: SETUP_TOTAL } };
  }
  const offer = submitted.find((a) => a.offer?.status === "pending");
  // Lead 2026-12-23: short, expressive, precise, with the cheer emoji.
  if (offer) {
    const by = offer.offer?.respondBy ? new Date(offer.offer.respondBy).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : null;
    return { eyebrow: "You got it 🎉", title: `${offer.company} wants you as ${offer.role}`, sub: by ? `Your offer is ready. Reply by ${by}.` : "Your offer is ready. Take a look.", cta: "See my offer", href: `/applicant/applications/${offer.id}/offer`, icon: PtIcon.award() };
  }

  const iv = interviews.find((v) => v.status === "scheduled") ?? null;
  if (iv?.scheduledAt) {
    const [role, company] = (iv.applicationLabel ?? "").split(" · ");
    const waiting = interviewView(iv, ivRequests).kind === "waiting";
    return waiting
      ? { eyebrow: "Waiting for HR", title: `New interview time requested for ${role}`, sub: `Waiting for HR to confirm${company ? ` · ${company}` : ""}.`, cta: "View interview", href: "/applicant/interviews", icon: PtIcon.video() }
      : { eyebrow: "Coming up", title: `Interview for ${role}`, sub: `${interviewSentence(iv.scheduledAt)}${company ? ` · ${company}` : ""}`, cta: "View interview", href: "/applicant/interviews", icon: PtIcon.video() };
  }

  const owing = submitted.find((a) => a.next?.tone === "warn");
  if (owing?.next) {
    const mine = documents.filter((d) => d.forApplicationId === owing.id);
    const due = mine.filter((d) => d.status === "action-required" && d.due).map((d) => d.due as string).sort()[0];
    const done = mine.filter((d) => d.status !== "action-required").length;
    return {
      eyebrow: "Action needed",
      title: nextStepLine(owing, interviews, documents),
      sub: <>{owing.company}{due ? <> needs them <b className="font-bold">{formatDueLabel(due).toLowerCase()}</b></> : null}.</>,
      cta: owing.next.ctaLabel,
      href: owing.next.href,
      icon: PtIcon.upload(),
      progress: mine.length ? { done, total: mine.length } : undefined,
    };
  }
  const draft = applications.find((a) => a.lifecycle === "draft");
  if (draft) return { eyebrow: "Draft", title: "Finish your application", sub: `${draft.role} · ${draft.company}`, cta: "Continue application", href: draft.vacancyId ? `/applicant/apply?job=${draft.vacancyId}` : "/applicant/apply", icon: PtIcon.pen() };

  const current = submitted.find((a) => a.next);
  if (current?.next) return { eyebrow: "Application", title: current.next.label, sub: `${current.role} · ${current.company}`, cta: current.next.ctaLabel, href: current.next.href, icon: PtIcon.eye() };

  const review = submitted.find((a) => applicationStatus(a, interviews).label === "Under review");
  if (review) return { eyebrow: "Under review", title: "Waiting for HR to review your application", sub: `${review.company}. We'll let you know as soon as there's news.`, cta: "View application", href: `/applicant/applications/${review.id}`, icon: PtIcon.eye() };
  if (applications.length) return { eyebrow: "All caught up", title: "Nothing needs you right now", sub: "Keep an eye out for new roles.", cta: "Find jobs", href: "/applicant/jobs", icon: PtIcon.search(18) };
  if (completeness.percent < 100) return { eyebrow: "Your profile", title: "Complete your profile", sub: "A few minutes of details helps employers find you.", cta: "Complete profile", href: "/applicant/profile", icon: PtIcon.user(), progress: { done: completeness.percent, total: 100, label: `${completeness.percent}% done` } };
  return { eyebrow: "Get started", title: "Apply to your first role", sub: "Your profile is ready. Pick a role and apply in minutes.", cta: "Find jobs", href: "/applicant/jobs", icon: PtIcon.search(18) };
}
