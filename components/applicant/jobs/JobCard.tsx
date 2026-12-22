"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { Check, MapPin, Sparkles } from "@/components/applicant/icons";
import { cardState, type JobCardData } from "@/lib/jobs/card";
import { STATE_CHIP, daysBetween, todayIso } from "@/lib/jobs/status";
import { JobThumb } from "../primitives";
import { NotchCard } from "@/components/shared/premium/NotchCard";
import { SaveJobButton } from "./SaveJobButton";

/** Wireframe matchTag(): Sparkles + "Strong match" (violet/gold gradient) or "Good match" (neutral). */
export function MatchTag({ match }: { match: JobCardData["match"] }) {
  if (!match) return null;
  const strong = match === "Strong match";
  return (
    <span
      className={`mt-1 inline-flex h-6 items-center gap-[5px] rounded-full px-[9px] text-[13px] leading-none font-semibold whitespace-nowrap ${
        strong ? "bg-[linear-gradient(90deg,#F4E9FA,#FEF3C7)] text-(--ap-violet)" : "bg-(--ap-line-2) text-(--ap-ink-2)"
      }`}
    >
      <Sparkles className="size-[13px] text-(--ap-gold)" strokeWidth={1.6} aria-hidden="true" />
      {match}
    </span>
  );
}

/** Wireframe .pchip row: (status) · type · department · (shift) · pay (green). */
export function JobChips({
  job,
  withShift = false,
  withStatus = false,
  className = "",
}: {
  job: JobCardData;
  withShift?: boolean;
  /** Cards only: a "Closing soon" / "Closed" chip (§2.13). The job page shows its own status chip. */
  withStatus?: boolean;
  className?: string;
}) {
  const st = cardState(job);
  const chip = "inline-flex h-[30px] items-center rounded-full px-3 text-[13px] font-semibold whitespace-nowrap max-[767px]:h-7";
  return (
    <div className={`flex flex-wrap gap-2 ${className}`}>
      {withStatus ? (
        <span className={`${chip} ${st === "open" ? "bg-(--ap-ok-bg) text-(--ap-ok)" : st === "closing-soon" ? "bg-(--ap-warn-bg) text-(--ap-warn)" : "bg-(--ap-line-2) text-(--ap-muted)"}`}>
          {STATE_CHIP[st]}
        </span>
      ) : null}
      <span className={`${chip} bg-[rgba(91,8,123,.06)] text-(--ap-ink-2)`}>{job.employmentType}</span>
      <span className={`${chip} bg-[rgba(91,8,123,.06)] text-(--ap-ink-2)`}>{job.department}</span>
      {withShift && job.shift ? <span className={`${chip} bg-[rgba(91,8,123,.06)] text-(--ap-ink-2)`}>{job.shift} shift</span> : null}
      {job.pay ? <span className={`${chip} bg-(--ap-ok-bg) text-(--ap-ok)`}>{job.pay}</span> : null}
    </div>
  );
}

export type JobCardState = { applied: boolean; draft: boolean };

/**
 * The ONE job card: used in the Applicant app and, through a thin wrapper (components/public/jobs/PublicJobCard),
 * on the public site (list, Home featured, related roles). Signed-out visitors pass `state={null}`: no applied
 * or draft state, no match tag. The Applicant app passes its own detail link and bookmark; the public wrapper
 * passes the public job page and a browser-only bookmark.
 */
export function JobCard({
  job,
  state,
  detailHref,
  saveSlot,
  showMatch = true,
  photoAlways = false,
}: {
  job: JobCardData;
  state: JobCardState | null;
  /** The job page this card opens. Default: the Applicant app's job page. */
  detailHref?: string;
  /** The bookmark control. Default: the Applicant app's saved-jobs bookmark. */
  saveSlot?: ReactNode;
  showMatch?: boolean;
  /** Use the approved photo card on phones too (Home "Roles for you"). Default: phones get the list card. */
  photoAlways?: boolean;
}) {
  const detail = detailHref ?? `/applicant/jobs/${job.id}`;
  const draft = Boolean(state?.draft && !state.applied);
  const primaryHref = draft ? `/applicant/apply?job=${job.id}` : detail;

  const bookmark = saveSlot ?? <SaveJobButton jobId={job.id} role={job.role} className="-mt-1 -mr-1 max-[1100px]:-mt-2 max-[1100px]:-mr-2" />;
  const { badge, badgeLabel } = notchBadge(job);
  return (
    <>
      {/* Desktop and tablet: the prototype's photo card (DK_AJobs). Phones keep the list card below. */}
      <PhotoCard job={job} detail={detail} primaryHref={primaryHref} draft={draft} applied={Boolean(state?.applied)} bookmark={bookmark} phone={photoAlways} />
      {photoAlways ? null : <div className="min-[768px]:hidden">
    <JobShell badge={badge} badgeLabel={badgeLabel}>
      <div className="@container"><div className="grid grid-cols-[116px_minmax(0,1fr)] gap-x-5 @max-[420px]:grid-cols-[84px_minmax(0,1fr)] @max-[420px]:gap-x-3.5 @max-[330px]:grid-cols-[68px_minmax(0,1fr)]">
        <Link
          href={detail}
          tabIndex={-1}
          aria-hidden="true"
          className="flex size-[116px] overflow-hidden rounded-[14px] bg-[#F6EEF9] @max-[420px]:size-[84px] @max-[420px]:rounded-xl @max-[330px]:size-[68px] [&>span]:size-full! [&>span]:rounded-[inherit]! [&>span>svg]:size-[42%]!"
        >
          <JobThumb image={job.image} department={job.department} size={116} radius={14} />
        </Link>
        <div className="flex min-w-0 flex-col gap-[5px]">
          <div className="flex items-start justify-between gap-2.5 pr-[60px]">
            <Link
              href={detail}
              className="text-[19px] leading-[1.25] font-bold text-(--ap-ink) hover:text-(--ap-violet) max-[767px]:text-[17px]"
            >
              {job.role}
            </Link>
          </div>
          <div className={`text-[14px] leading-[1.5] text-(--ap-muted) pr-[60px]`}>{job.company}</div>
          {showMatch && job.match ? (
            <div>
              <MatchTag match={job.match} />
            </div>
          ) : null}
          <div className="flex items-center gap-1.5 text-[14px] leading-[1.5] text-(--ap-muted)">
            <MapPin className="size-[17px] shrink-0" strokeWidth={1.6} aria-hidden="true" />
            {job.location}, Nigeria
          </div>
          <JobChips job={job} withStatus className="mt-2 @max-[420px]:hidden" />
        </div>
        {/* <=767px the chips span the full card width (the wireframe's own `.jc-chips{grid-column:1/-1}` intent),
            instead of wrapping one-per-line in the narrow text column. */}
        <JobChips job={job} withStatus className="col-span-full mt-3 @min-[421px]:hidden" />
      </div>
      </div>

      {/* Locked job-card template: when it was posted and when it closes are always visible. */}
      <p className="mt-3 text-[13px] text-(--ap-muted)">
        {job.postedLabel}
        {job.postedLabel && job.closes ? " · " : ""}
        {job.closes}
      </p>

      <div className="mt-3 flex items-center justify-between gap-2.5 border-t border-(--ap-line) pt-3.5">
        {state?.applied ? (
          <span className="inline-flex items-center gap-1.5 text-[13px] font-bold text-(--ap-ok)">
            <Check className="size-[15px]" strokeWidth={1.6} aria-hidden="true" />
            Applied
          </span>
        ) : state?.draft ? (
          <span className="inline-flex h-7 items-center rounded-full bg-[#F8F3FA] px-[11px] text-[13px] font-semibold whitespace-nowrap text-(--ap-violet)">
            Draft saved
          </span>
        ) : (
          bookmark
        )}
        <Link
          href={primaryHref}
          className="border-b-[1.5px] border-current pb-0.5 text-base font-bold whitespace-nowrap text-(--ap-violet) hover:text-(--ap-plum)"
        >
          {draft ? "Continue application →" : "View Role →"}
        </Link>
      </div>
    </JobShell>
      </div>}
    </>
  );
}

/** Prototype DK_AJobs card: photo with the status, bookmark and title on it; pay; type · department and "View role". */
function PhotoCard({ job, detail, primaryHref, draft, applied, bookmark, phone = false }: { job: JobCardData; detail: string; primaryHref: string; draft: boolean; applied: boolean; bookmark: ReactNode; phone?: boolean }) {
  const st = cardState(job);
  const status = applied
    ? { label: "Applied", dot: "bg-(--ap-ok)" }
    : draft
      ? { label: "Draft saved", dot: "bg-(--ap-violet)" }
      : st === "open"
        ? { label: "Open", dot: "bg-[#16a34a]" }
        : st === "closing-soon"
          ? { label: "Closes soon", dot: "bg-[#d97706]" }
          : { label: STATE_CHIP[st], dot: "bg-(--ap-faint)" };
  const [amount, per] = (job.pay ?? "").split(/\s*\/\s*/);
  return (
    <article className={`group relative overflow-hidden rounded-[22px] bg-white shadow-[0_1px_2px_rgba(28,18,40,.05),0_14px_30px_-18px_rgba(28,18,40,.3)] transition-shadow hover:shadow-[0_1px_2px_rgba(28,18,40,.06),0_20px_38px_-18px_rgba(28,18,40,.38)] ${phone ? "h-full" : "max-[767px]:hidden"}`}>
      <Link href={detail} className="relative block h-[178px] overflow-hidden bg-[#F6EEF9]" aria-label={`${job.role} at ${job.company}`}>
        {job.image ? (
          // eslint-disable-next-line @next/next/no-img-element -- job photos come from the vacancy record (any host); same as JobThumb
          <img src={job.image.src} alt="" className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
        ) : (
          <span className="flex size-full items-center justify-center [&>span]:size-full! [&>span]:rounded-none!">
            <JobThumb image={null} department={job.department} size={178} radius={0} />
          </span>
        )}
        <span aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(180deg,rgba(20,10,30,0)_35%,rgba(20,10,30,.78))]" />
        <span className="absolute top-3.5 left-3.5 inline-flex h-7 items-center gap-1.5 rounded-full bg-white px-2.5 text-[12.5px] font-extrabold text-(--ap-ink)">
          <span className={`size-[7px] rounded-full ${status.dot}`} aria-hidden="true" />
          {status.label}
        </span>
        <span className="absolute inset-x-4 bottom-3 text-white">
          <b className="ap-serif block truncate text-[25px] leading-[1.1] font-semibold">{job.role}</b>
          <span className="block truncate text-[13px] text-white/85">
            {job.company} · {job.location}
          </span>
        </span>
      </Link>
      <span className="absolute top-3 right-3 flex size-9 items-center justify-center rounded-full bg-white shadow-[0_2px_8px_rgba(0,0,0,.15)] [&_button]:m-0! [&_button]:size-9! [&_button]:text-(--ap-violet)! [&_svg]:size-[18px]!">{bookmark}</span>
      <div className="px-4 pt-3 pb-3.5">
        <p className="flex items-baseline justify-between gap-2 border-b border-(--ap-line) pb-3">
          {amount ? <b className="text-[16px] text-(--ap-ink) tabular-nums">{amount}</b> : <span className="text-[14px] text-(--ap-muted)">Pay discussed at interview</span>}
          {per ? <span className="text-[13px] text-(--ap-muted)">/ {per}</span> : null}
        </p>
        <p className="mt-3 flex items-center justify-between gap-2">
          <span className="truncate text-[13px] text-(--ap-muted)">
            {job.employmentType} · {job.department}
          </span>
          <Link href={primaryHref} className="shrink-0 text-[14px] font-extrabold whitespace-nowrap text-(--ap-violet) hover:text-(--ap-plum)">
            {draft ? "Continue →" : "View role →"}
          </Link>
        </p>
      </div>
    </article>
  );
}

/** The notch card shell (the one job card look, in the Applicant app and on the public site). */
function JobShell({ badge, badgeLabel, children }: { badge: ReactNode; badgeLabel: string; children: ReactNode }) {
  return (
    <NotchCard as="article" tone="plain" wrap={false} badge={badge} badgeLabel={badgeLabel} bodyClassName="p-5 max-[767px]:p-3.5">
      {children}
    </NotchCard>
  );
}

const badgeText = (top: ReactNode, bottom: string) => (
  <span className="tabular-nums">
    <span className="block text-[18px] leading-none">{top}</span>
    <span className="block text-[11px] leading-none font-semibold">{bottom}</span>
  </span>
);

/** What the notch says: Closed (ended), "Nd left" within the 5-day closing-soon window, otherwise the openings count. */
function notchBadge(job: JobCardData): { badge: ReactNode; badgeLabel: string } {
  const st = cardState(job);
  if (st === "closed" || st === "filled") return { badge: <span className="text-[12px] font-bold">Closed</span>, badgeLabel: "Closed" };
  if (st === "closing-soon") {
    const t = Date.parse(`${job.closes.replace(/^Closes\s+/i, "")} UTC`);
    if (!Number.isNaN(t)) {
      const d = daysBetween(todayIso(), new Date(t).toISOString().slice(0, 10));
      if (d >= 0) return { badge: badgeText(d, d === 1 ? "day left" : "d left"), badgeLabel: d === 0 ? "Closes today" : `Closes in ${d} ${d === 1 ? "day" : "days"}` };
    }
    return { badge: <span className="text-[12px] font-bold">Soon</span>, badgeLabel: "Closing soon" };
  }
  return { badge: badgeText(job.openings, "open"), badgeLabel: job.openings > 1 ? `${job.openings} openings` : "1 opening" };
}
