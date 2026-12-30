"use client";

/**
 * Applicant → staff on phones. Offer letter = sheet PT_OfferLetter (back + title + download; the letter on one card).
 * Staff access = sheet PT_StaffAccess (staff-violet "Welcome to the team" card, two rows, two pinned buttons).
 * Real data only. Desktop never renders this.
 */
import Link from "next/link";
import type { ReactNode } from "react";
import { ErrorArtState } from "@/components/shared/ErrorArtState";
import { PtBackTop } from "./kit";

const MEDAL = <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="9" r="5" /><path d="M9 13.5L8 21l4-2 4 2-1-7.5" /></svg>;
const CAL = <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M9 3v4M15 3v4" /></svg>;
const CLOCK = <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8" /><path d="M12 8v4l3 2" /></svg>;

export function PtOfferLetter({ applicationId, state, children }: { applicationId: string; state: "loading" | "ready" | "missing" | "error"; children?: ReactNode }) {
  return (
    <div className="pt">
      <PtBackTop
        title="Offer letter"
        href={`/applicant/applications/${applicationId}/offer`}
      />
      <div className="pt-body" style={{ gap: 14 }}>
        {state === "loading" ? (
          <div className="ap-shimmer h-[420px] rounded-[20px]" role="status" aria-busy="true" aria-label="Loading your letter" />
        ) : state === "ready" ? (
          <div className="pt-letter">{children}</div>
        ) : state === "error" ? (
          <ErrorArtState title="We couldn't load your letter" text="Check your connection and try again." onRetry={() => window.location.reload()} />
        ) : (
          <div className="pt-card px-5 py-8 text-center">
            <b className="pt-serif block text-[20px]">No offer letter yet</b>
            <span className="mt-1 block text-[14px] text-[#625a64]">It shows here once Beeliv sends your offer.</span>
          </div>
        )}
      </div>
      {state === "ready" ? <div className="pt-foot print:hidden"><button type="button" className="pt-pbtn" onClick={() => window.print()}>Download PDF</button></div> : null}
    </div>
  );
}

export function PtStaffAccess({ name, firstShift, staffHref }: { name: string; firstShift: string | null; staffHref: string }) {
  return (
    <div className="pt flex min-h-dvh flex-col">
      <div className="pt-body flex-1 justify-center" style={{ gap: 16, paddingTop: 40 }}>
        <section className="pt-celeb staff">
          <div className="pt-celeb-eb">{MEDAL}You are now Beeliv staff</div>
          <b className="pt-celeb-t">Welcome to the team{name ? `, ${name}` : ""}</b>
          <span className="pt-celeb-s" style={{ opacity: 0.9, marginTop: 6, fontSize: 14.5 }}>Same login. Your staff tools are ready: shifts, clock in, leave and SOPs.</span>
        </section>
        <div className="pt-card overflow-hidden">
          {firstShift ? (
            <div className="pt-row">
              <span className="pt-ic" style={{ background: "#e0edf7", color: "#1f5f8b", ["--tf" as string]: "#1f5f8b" }}>{CAL}</span>
              <span className="min-w-0 flex-1"><span className="pt-nm">You start</span><span className="pt-sub">{firstShift}</span></span>
            </div>
          ) : null}
          <div className="pt-row">
            <span className="pt-ic" style={{ background: "#dcf1e4", color: "#1d6b3f", ["--tf" as string]: "#1d6b3f" }}>{CLOCK}</span>
            <span className="min-w-0 flex-1"><span className="pt-nm">Clock in from your phone</span><span className="pt-sub">At the outlet, scan your manager&apos;s code</span></span>
          </div>
        </div>
      </div>
      <div className="pt-foot stack">
        <a href={staffHref} className="pt-pbtn">Open my staff home</a>
        <Link href="/applicant/jobs" className="pt-gbtn">Keep looking at jobs</Link>
      </div>
    </div>
  );
}

/** Staff access before Beeliv has added it: one calm card and the next useful button. */
export function PtStaffAccessWaiting({ href, label }: { href: string; label: string }) {
  return (
    <div className="pt">
      <PtBackTop title="Staff access" href="/applicant/more" />
      <div className="pt-body">
        <div className="pt-card px-5 py-8 text-center">
          <b className="pt-serif block text-[20px]">Not active yet</b>
          <span className="mt-1 block text-[14px] text-[#625a64]">It&apos;s added to this account once Beeliv confirms your placement.</span>
        </div>
      </div>
      <div className="pt-foot"><Link href={href} className="pt-pbtn">{label}</Link></div>
    </div>
  );
}
