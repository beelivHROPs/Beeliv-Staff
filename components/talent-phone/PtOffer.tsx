"use client";

/**
 * Offer on phones — sheet PT_Offer, 1:1: back + "Your offer"; the plum congratulations card (role, pay, start);
 * one card of facts; the offer letter row; Accept / Decline pinned at the bottom. The other states (accepted,
 * confirmed, placed, declined, expired) keep the same frame and swap only the eyebrow and the bottom action.
 * Real data only; rows Beeliv didn't fill are left out. Desktop never renders this.
 */
import Link from "next/link";
import type { Offer } from "@/lib/applicant/types";
import { formatDate } from "@/lib/applicant/time";
import { PtBackTop, PtChip } from "./kit";

const MEDAL = <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="9" r="5" /><path d="M9 13.5L8 21l4-2 4 2-1-7.5" /></svg>;
const DOC = <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 3h7l4 4v14H7z" /><path d="M14 3v4h4" /></svg>;
const CHEVRON = <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#8a8494" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>;

export function PtOffer({
  applicationId,
  offer,
  placed,
  onAccept,
  onDecline,
  onPlacement,
}: {
  applicationId: string;
  offer: Offer;
  placed: boolean;
  onAccept: () => void;
  onDecline: () => void;
  /** Prototype stand-in for Beeliv confirming placement (localhost only); null hides it. */
  onPlacement: (() => void) | null;
}) {
  const pay = offer.pay?.[0] ?? null;
  const rows: [string, string][] = [
    ...(offer.pay ?? []).slice(1).map((x) => [x.label, x.value] as [string, string]),
    ["Outlet", [offer.outlet, offer.location].filter(Boolean).join(", ")],
    ...(offer.employmentType ? ([["Employment", offer.employmentType]] as [string, string][]) : []),
    ...(offer.reportingTo ? ([["Reporting to", offer.reportingTo]] as [string, string][]) : []),
    ...(offer.status === "pending" && offer.respondBy ? ([["Reply by", formatDate(offer.respondBy)]] as [string, string][]) : []),
  ];
  const eyebrow =
    offer.status === "pending" ? "Congratulations 🎉" : offer.status === "accepted" ? (placed ? "Placement confirmed" : "Offer accepted") : offer.status === "expired" ? "Offer expired" : "Offer declined";

  // One status line under the facts for every state after a reply.
  const status: { tone: "ok" | "in" | "mu"; chip: string; title: string; sub: string } | null =
    offer.status === "accepted"
      ? placed
        ? { tone: "ok", chip: "Ready", title: "You're on the team 🎉", sub: "Staff access is on this same account." }
        : offer.confirmed
          ? { tone: "ok", chip: "Confirmed", title: "Outlet and start date confirmed", sub: "Finish your staff setup to start." }
          : { tone: "in", chip: "In progress", title: "Beeliv is confirming your placement", sub: "We'll tell you when it's done." }
      : offer.status === "declined"
        ? { tone: "mu", chip: "Closed", title: "You declined this offer", sub: "You can still apply for other roles." }
        : offer.status === "expired"
          ? { tone: "mu", chip: "Closed", title: "This offer has expired", sub: "Ask Beeliv if you still want it." }
          : null;

  return (
    <div className="pt">
      <PtBackTop title="Your offer" href={`/applicant/applications/${applicationId}`} />
      <div className="pt-body" style={{ gap: 14 }}>
        <section className="pt-celeb">
          <div className="pt-celeb-eb">{MEDAL}{eyebrow}</div>
          <b className="pt-celeb-t">{offer.role} at {offer.outlet}</b>
          {pay ? <b className="pt-celeb-pay">{pay.value}</b> : null}
          <span className="pt-celeb-s">{pay ? `${pay.label} · ` : ""}starts {formatDate(offer.resumptionDate)}</span>
        </section>

        <div className="pt-card overflow-hidden">
          {rows.map(([k, v]) => (
            <div key={k} className="pt-kv"><span>{k}</span><b>{v}</b></div>
          ))}
        </div>

        <div className="pt-card overflow-hidden">
          <Link href={`/applicant/applications/${applicationId}/offer/letter`} className="pt-row">
            <span className="pt-ic soft">{DOC}</span>
            <span className="min-w-0 flex-1"><span className="pt-nm">Read your offer letter</span><span className="pt-sub">PDF</span></span>
            {CHEVRON}
          </Link>
        </div>

        {status ? (
          <div className="pt-card overflow-hidden">
            <div className="pt-row">
              <span className="min-w-0 flex-1"><span className="pt-nm">{status.title}</span><span className="pt-sub">{status.sub}</span></span>
              <PtChip tone={status.tone}>{status.chip}</PtChip>
            </div>
          </div>
        ) : null}
      </div>

      {offer.status === "pending" ? (
        <div className="pt-foot stack">
          <button type="button" className="pt-pbtn" onClick={onAccept}>Accept offer</button>
          <button type="button" className="pt-gbtn" onClick={onDecline}>Decline</button>
        </div>
      ) : placed ? (
        <div className="pt-foot"><Link href="/applicant/staff-access" className="pt-pbtn">Open my staff home</Link></div>
      ) : offer.status === "accepted" && offer.confirmed ? (
        <div className="pt-foot"><Link href="/staff/setup" className="pt-pbtn">Finish staff setup</Link></div>
      ) : offer.status === "accepted" && onPlacement ? (
        <div className="pt-foot"><button type="button" className="pt-pbtn" onClick={onPlacement}>Confirm placement</button></div>
      ) : offer.status === "declined" || offer.status === "expired" ? (
        <div className="pt-foot"><Link href="/applicant/jobs" className="pt-pbtn">Browse jobs</Link></div>
      ) : null}
    </div>
  );
}
