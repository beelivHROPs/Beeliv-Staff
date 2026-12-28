/**
 * Talent phone loading shimmers (Stage 3). Each one is drawn on the same frame as its finished phone page (PT_A*
 * screens): the real top bar (title, back, bell), then solid shimmer blocks where the data goes, in the page's own
 * shapes (one card of 72px rows, segmented control, hero, tiles). Phones only: the skeletons.tsx exports show these
 * below 768px and keep the desktop shimmer untouched above it. Server component (the bell is the only client piece).
 */
import Link from "next/link";
import type { ReactNode } from "react";
import { PtBell } from "./kit";

/** Server component: the kit's icon helpers are client-only, so the back arrow is drawn here. */
const BACK = <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>;

export function Sk({ className = "", style }: { className?: string; style?: React.CSSProperties }) {
  return <span aria-hidden="true" className={`ap-shimmer block ${className}`} style={style} />;
}

export function Frame({ label, top, children, gap = 16 }: { label: string; top: ReactNode; children: ReactNode; gap?: number }) {
  return (
    <div className="pt" role="status" aria-busy="true" aria-label={`Loading ${label}`}>
      {top}
      <div className="pt-body" style={{ gap }}>{children}</div>
    </div>
  );
}

/** List-page top bar: serif title left, bell right (PT_AApplications, PT_ADocuments, ...). */
export function TitleTop({ title }: { title: string }) {
  return (
    <div className="pt-top">
      <h1 className="pt-h1 min-w-0 flex-1">{title}</h1>
      <PtBell />
    </div>
  );
}

/** Inner-page top bar: back, centred title, bell (or an empty slot). */
export function BackTop({ title, href, bell = true }: { title: string; href: string; bell?: boolean }) {
  return (
    <div className="pt-top">
      <Link href={href} className="pt-rb" aria-label="Back">{BACK}</Link>
      <div className="min-w-0 flex-1 truncate text-center text-[17px] font-bold">{title}</div>
      {bell ? <PtBell /> : <span className="w-10 flex-none" aria-hidden="true" />}
    </div>
  );
}

/** Segmented control: one solid pill the control's size. */
export const Seg = () => <Sk className="h-11 w-full rounded-[22px]" />;

/** One 72px row: 40px tile, title + grey line, badge right. */
function Row({ first = false, badge = true }: { first?: boolean; badge?: boolean }) {
  return (
    <div className={`flex min-h-[72px] items-center gap-3 px-3.5 py-2 ${first ? "" : "border-t border-(--pt-line)"}`}>
      <Sk className="size-10 flex-none rounded-xl" />
      <span className="min-w-0 flex-1">
        <Sk className="h-4 w-3/5 rounded-md" />
        <Sk className="mt-2 h-3.5 w-2/5 rounded-md" />
      </span>
      {badge ? <Sk className="h-6 w-16 flex-none rounded-full" /> : null}
    </div>
  );
}

/** One white card of rows (the Admin list standard). */
export function RowsCard({ n, badge = true }: { n: number; badge?: boolean }) {
  return (
    <div className="pt-card overflow-hidden">
      {Array.from({ length: n }, (_, i) => <Row key={i} first={i === 0} badge={badge} />)}
    </div>
  );
}

export const Head = ({ w = "w-32" }: { w?: string }) => <Sk className={`h-5 ${w} rounded-md`} />;

/* -------------------------------------------------------------------------- */

export function PtOverviewSk() {
  return (
    <Frame
      label="Home"
      top={
        <header className="pt-top">
          <Sk className="size-12 flex-none rounded-full" />
          <span className="min-w-0 flex-1">
            <Sk className="h-3.5 w-24 rounded-md" />
            <Sk className="mt-2 h-6 w-36 rounded-lg" />
          </span>
          <PtBell />
        </header>
      }
    >
      <h1 className="sr-only">Home</h1>
      <Sk className="h-[236px] w-full rounded-[28px]" />
      <Sk className="h-[150px] w-full rounded-[24px]" />
      <div className="flex flex-col gap-2.5">
        <Head />
        <div className="-mx-4 flex gap-3 overflow-hidden px-4">
          <Sk className="h-[214px] w-[78%] flex-none rounded-[22px]" />
          <Sk className="h-[214px] w-[78%] flex-none rounded-[22px]" />
        </div>
      </div>
    </Frame>
  );
}

export function PtJobsSk() {
  return (
    <Frame label="Jobs" top={<TitleTop title="Find jobs" />} gap={14}>
      <Sk className="h-14 w-full rounded-[28px]" />
      <Seg />
      <div className="flex flex-col gap-3">
        {Array.from({ length: 3 }, (_, i) => <Sk key={i} className="h-[214px] w-full rounded-[22px]" />)}
      </div>
    </Frame>
  );
}

export function PtJobSk() {
  return (
    <div className="pt" role="status" aria-busy="true" aria-label="Loading job details">
      <div className="relative">
        <Sk className="h-[250px] w-full rounded-none" />
        <div className="absolute inset-x-4 top-[calc(14px+env(safe-area-inset-top,0px))]">
          <Link href="/applicant/jobs" className="pt-rb" aria-label="Back to all jobs">{BACK}</Link>
        </div>
      </div>
      <div className="pt-body relative z-[1] -mt-[26px] rounded-t-[26px] bg-(--pt-bg) pt-5" style={{ gap: 14 }}>
        <h1 className="sr-only">Job details</h1>
        <div>
          <Sk className="h-8 w-4/5 rounded-lg" />
          <Sk className="mt-2.5 h-4 w-3/5 rounded-md" />
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          {Array.from({ length: 4 }, (_, i) => <Sk key={i} className="h-[66px] rounded-2xl" />)}
        </div>
        <Sk className="h-[150px] w-full rounded-[20px]" />
        <Sk className="h-[190px] w-full rounded-[20px]" />
      </div>
    </div>
  );
}

export function PtApplicationsSk() {
  return (
    <Frame label="My applications" top={<TitleTop title="My applications" />}>
      <Seg />
      <RowsCard n={5} />
    </Frame>
  );
}

export function PtApplicationSk() {
  return (
    <Frame label="Application" top={<BackTop title="Application" href="/applicant/applications" />}>
      <h1 className="sr-only">Application</h1>
      <div className="flex flex-col items-center gap-2">
        <Sk className="size-[84px] rounded-full" />
        <Sk className="mt-1 h-7 w-3/5 rounded-lg" />
        <Sk className="h-4 w-2/5 rounded-md" />
        <Sk className="mt-1 h-6 w-24 rounded-full" />
      </div>
      <Sk className="h-[150px] w-full rounded-[20px]" />
      <RowsCard n={4} badge={false} />
    </Frame>
  );
}

export function PtDocumentsSk() {
  return (
    <Frame label="Documents" top={<TitleTop title="Documents" />}>
      <Seg />
      <RowsCard n={4} />
    </Frame>
  );
}

export function PtInterviewsSk() {
  return (
    <Frame label="Interviews" top={<TitleTop title="Interviews" />}>
      <Seg />
      <Sk className="h-[210px] w-full rounded-[24px]" />
      <RowsCard n={2} />
    </Frame>
  );
}

export function PtProfileSk() {
  return (
    <Frame label="Profile" top={<TitleTop title="Profile" />} gap={14}>
      <Sk className="h-[84px] w-full rounded-[20px]" />
      <Sk className="h-[76px] w-full rounded-[20px]" />
      <RowsCard n={7} badge={false} />
    </Frame>
  );
}

export function PtNotificationsSk() {
  return (
    <Frame label="Notifications" top={<BackTop title="Notifications" href="/applicant" bell={false} />} gap={14}>
      <h1 className="sr-only">Notifications</h1>
      <Seg />
      <RowsCard n={5} />
    </Frame>
  );
}

export function PtSettingsSk() {
  return (
    <Frame label="Settings" top={<BackTop title="Settings" href="/applicant/more" />} gap={14}>
      <h1 className="sr-only">Settings</h1>
      <RowsCard n={3} badge={false} />
      <RowsCard n={4} badge={false} />
      <RowsCard n={5} badge={false} />
    </Frame>
  );
}

export function PtHelpSk() {
  return (
    <Frame label="Help" top={<BackTop title="Help & support" href="/applicant/more" />} gap={14}>
      <h1 className="sr-only">Help</h1>
      <Sk className="h-[190px] w-full rounded-[24px]" />
      <Head />
      <RowsCard n={5} badge={false} />
    </Frame>
  );
}

/** Apply steps (PT_Apply): back, step title + job line, Save; thin bar; "Step N of M"; one card of rows, two fields; Continue bar. */
export function PtApplySk() {
  return (
    <div className="pt pt-apply" role="status" aria-busy="true" aria-label="Loading your application">
      <div className="pt-top" style={{ gap: 10 }}>
        <Link href="/applicant/jobs" className="pt-rb" aria-label="Back to jobs">{BACK}</Link>
        <span className="flex min-w-0 flex-1 flex-col items-center">
          <Sk className="h-4 w-32 rounded-md" />
          <Sk className="mt-1.5 h-3 w-40 rounded-md" />
        </span>
        <Sk className="h-4 w-14 flex-none rounded-md" />
      </div>
      <div className="h-[3px] bg-[#ece6ee]" aria-hidden="true" />
      <div className="pt-body" style={{ gap: 14, paddingTop: 14, paddingBottom: 130 }}>
        <h1 className="sr-only">Application</h1>
        <div className="flex justify-between">
          <Sk className="h-3.5 w-20 rounded-md" />
          <Sk className="h-3.5 w-24 rounded-md" />
        </div>
        <Sk className="h-4 w-4/5 rounded-md" />
        <div className="pt-card px-4 py-3.5">
          <Sk className="h-3 w-28 rounded-md" />
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="flex justify-between gap-4 border-t border-[#f3f0f5] py-3 first-of-type:mt-2">
              <Sk className="h-3.5 w-20 rounded-md" />
              <Sk className="h-3.5 w-28 rounded-md" />
            </div>
          ))}
        </div>
        {Array.from({ length: 2 }, (_, i) => (
          <div key={i}>
            <Sk className="h-3.5 w-28 rounded-md" />
            <Sk className="mt-2 h-12 w-full rounded-xl" />
          </div>
        ))}
      </div>
      <div className="pt-foot">
        <Sk className="h-12 w-full rounded-3xl" />
      </div>
    </div>
  );
}
