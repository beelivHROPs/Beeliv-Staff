"use client";

/**
 * Leave on phones (Stage 3, design sheets PT_Leave, PT_LeaveNew, PT_LeaveSent). One page with three views:
 *  - the list: lavender balance card (ring, days left, Taken / Booked / Waiting, Request leave), the next time off,
 *    then "Your requests";
 *  - Request leave: the real request form as a full page (locked rule: no content drawers on phones);
 *  - Request sent: the tick screen with "Back to leave".
 * A request opens as its own page too. Balance comes only from the backend's leave summary.
 */
import { SENT_COLORS, SubmittedMark } from "@/components/applicant/apply/SubmittedMark";
import { useState } from "react";
import { PtBell, PtIcon, useHidePtNav } from "@/components/talent-phone/kit";
import { useStaffHome } from "@/lib/staff/hooks";
import type { LeaveRequest, LeaveStatus } from "@/lib/staff/types";
import { daysWord, leaveDays } from "@/lib/shared/leave-types";
import { parseDate, todayISO } from "@/lib/staff/format";
import { ErrorPanel } from "../ErrorPanel";
import { RequestForm } from "./RequestForm";
import { rangeLabel } from "./leave-meta";
import { LeaveDetail } from "./LeaveBody";

const sun = (s = 23) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="4" />
    <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4" />
  </svg>
);

function word(r: LeaveRequest, today: string): { w: string; dot: string } {
  const m: Record<LeaveStatus, { w: string; dot: string }> = {
    pending: { w: "Waiting for Beeliv", dot: "bg-[#c9a24a]" },
    approved: { w: "Approved", dot: "bg-[#1d6b3f]" },
    rejected: { w: "Not approved", dot: "bg-[#e11d48]" },
    cancelled: { w: "Cancelled", dot: "bg-[#8a8494]" },
  };
  if (r.status === "approved" && r.endDate < today) return { w: "Taken", dot: "bg-[#8a8494]" };
  return m[r.status];
}

function BackBar({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <div className="pt-top">
      <button type="button" className="pt-rb" aria-label="Back" onClick={onBack}>{PtIcon.back(18)}</button>
      <div className="pt-tt">{title}</div>
      <PtBell />
    </div>
  );
}

export function PtLeave({ requests, status, retry }: { requests: LeaveRequest[]; status: string; retry: () => void }) {
  const [view, setView] = useState<"list" | "new" | "sent" | string>("list");
  useHidePtNav(view === "new" || view === "sent");
  const today = todayISO();

  if (view === "new") {
    return (
      <div className="pt">
        <BackBar title="Request leave" onBack={() => setView("list")} />
        <div className="pt-body pt-form">
          <RequestForm phone onDone={() => setView("sent")} />
        </div>
      </div>
    );
  }
  if (view === "sent") {
    return (
      <div className="pt">
        <div className="flex min-h-[80dvh] flex-col items-center justify-center gap-3 px-7 text-center">
          <SubmittedMark label="Leave request sent" colors={SENT_COLORS.violet} size={140} />
          <h1 className="ap-seq pt-serif mt-3.5 text-[26px] font-semibold" style={{ ["--d" as string]: "700ms" } as React.CSSProperties}>Request sent</h1>
          <p className="ap-seq text-[15px] text-(--pt-muted)" style={{ ["--d" as string]: "780ms" } as React.CSSProperties}>Beeliv will reply soon. You will get a notification either way.</p>
        </div>
        <div className="pt-foot">
          <button type="button" className="ap-seq pt-pbtn w-full" style={{ ["--d" as string]: "880ms" } as React.CSSProperties} onClick={() => setView("list")}>Back to leave</button>
        </div>
      </div>
    );
  }
  const open = requests.find((r) => r.id === view);
  if (open) {
    return (
      <div className="pt">
        <BackBar title={open.type} onBack={() => setView("list")} />
        <div className="pt-body">
          <div className="pt-card p-4">
            <LeaveDetail req={open} />
          </div>
        </div>
      </div>
    );
  }

  const next = requests.filter((r) => r.status === "approved" && r.endDate >= today).sort((a, b) => a.startDate.localeCompare(b.startDate))[0];
  return (
    <div className="pt">
      <div className="pt-top">
        <h1 className="pt-h1 min-w-0 flex-1">Leave</h1>
        <PtBell />
      </div>
      <div className="pt-body" style={{ gap: 14 }}>
        {status === "error" ? (
          <ErrorPanel title="We couldn't load your leave" retry={retry} />
        ) : (
          <>
            <Balance requests={requests} today={today} onRequest={() => setView("new")} />
            {next ? <NextOff r={next} today={today} onOpen={() => setView(next.id)} /> : null}
            <section className="flex flex-col gap-1.5">
              <h2 className="pt-h2">Your requests</h2>
              {requests.length === 0 ? (
                <p className="pt-card px-4 py-6 text-center text-[14.5px] text-(--pt-muted)">When you ask for leave, it shows up here with its answer.</p>
              ) : (
                <div className="pt-card overflow-hidden">
                  {requests.map((r) => {
                    const w = word(r, today);
                    return (
                      <button key={r.id} type="button" onClick={() => setView(r.id)} className="flex min-h-[76px] w-full items-center gap-3.5 border-t border-[#f3f0f5] px-4 py-2.5 text-left text-(--pt-ink) first:border-t-0">
                        <span className="flex size-[46px] flex-none items-center justify-center rounded-[15px] bg-[#f1eefa] text-[#4f3aa8]">{sun()}</span>
                        <span className="min-w-0 flex-1 leading-[1.35]">
                          <b className="block text-[16px]">{r.type}</b>
                          <span className="block text-[14px] text-(--pt-muted)">{rangeLabel(r)} · {daysWord(leaveDays(r.startDate, r.endDate))}</span>
                          <span className="flex items-center gap-1.5 text-[13.5px] font-bold text-(--pt-ink-2)">
                            <span className={`size-2 rounded-full ${w.dot}`} aria-hidden="true" />
                            {w.w}
                          </span>
                        </span>
                        <span className="text-[#a39ba6]">{PtIcon.chev(18)}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
            <p className="m-0 px-1 text-[13px] leading-[1.45] text-(--pt-muted)">Tap a request to see its details. Beeliv replies to every request, and you get a notification either way.</p>
          </>
        )}
      </div>
    </div>
  );
}

function Balance({ requests, today, onRequest }: { requests: LeaveRequest[]; today: string; onRequest: () => void }) {
  const s = useStaffHome().data?.leaveSummary ?? null;
  const total = s ? s.remaining + s.used : 0;
  const C = 2 * Math.PI * 46;
  const booked = requests.filter((r) => r.status === "approved" && r.startDate >= today).reduce((n, r) => n + leaveDays(r.startDate, r.endDate), 0);
  const waiting = requests.filter((r) => r.status === "pending").length;
  const stats = [
    { n: s?.used ?? 0, l: "Taken", dot: "bg-[#1d6b3f]" },
    { n: booked, l: "Booked", dot: "bg-[#4f3aa8]" },
    { n: waiting, l: "Waiting", dot: "bg-[#c9a24a]" },
  ];
  return (
    <section aria-label="Leave balance" className="relative overflow-hidden rounded-[26px] bg-[#e6e0f6] p-5 shadow-[0_1px_2px_rgba(28,18,40,.05),0_14px_28px_-18px_rgba(44,31,110,.35)]">
      <span aria-hidden="true" className="absolute -top-12 -right-10 size-40 rounded-full bg-white/45" />
      <span className="relative flex items-center gap-[18px]">
        <span className="relative size-[108px] flex-none">
          <svg width="108" height="108" viewBox="0 0 108 108" aria-hidden="true">
            <circle cx="54" cy="54" r="46" fill="none" stroke="rgba(255,255,255,.85)" strokeWidth="9" />
            <circle cx="54" cy="54" r="46" fill="none" stroke="#4f3aa8" strokeWidth="9" strokeLinecap="round" strokeDasharray={`${total ? (C * (s?.remaining ?? 0)) / total : 0} ${C}`} transform="rotate(-90 54 54)" />
          </svg>
          <span className="absolute inset-0 flex flex-col items-center justify-center leading-none">
            <b className="text-[34px] text-(--pt-ink)">{s ? s.remaining : "–"}</b>
            <span className="mt-[3px] text-[13px] font-bold text-(--pt-ink-2)">left</span>
          </span>
        </span>
        <span className="min-w-0">
          <span className="text-[11.5px] font-extrabold tracking-[.08em] text-[#4f3aa8] uppercase">Annual leave</span>
          <b className="mt-1 block text-[19px] text-(--pt-ink)">{s ? `${s.remaining} of ${total} ${s.unit} left` : "Balance not set yet"}</b>
          {!s ? <span className="mt-0.5 block text-[14px] text-(--pt-ink-2)">It appears once Beeliv confirms it.</span> : null}
        </span>
      </span>
      <span className="relative mt-4 flex gap-2">
        {stats.map((x) => (
          <span key={x.l} className="flex-1 rounded-[14px] bg-white/70 px-2.5 py-[9px]">
            <b className="block text-[18px]">{x.n}</b>
            <span className="flex items-center gap-[5px] text-[12px] font-bold text-(--pt-ink-2)">
              <span className={`size-[7px] rounded-full ${x.dot}`} aria-hidden="true" />
              {x.l}
            </span>
          </span>
        ))}
      </span>
      <button type="button" onClick={onRequest} className="relative mt-4 flex h-[50px] w-full items-center justify-center rounded-full bg-[#4f3aa8] text-[15.5px] font-extrabold text-white shadow-[0_12px_22px_-12px_#2c1f6e]">
        Request leave
      </button>
    </section>
  );
}

function NextOff({ r, today, onOpen }: { r: LeaveRequest; today: string; onOpen: () => void }) {
  const d = parseDate(r.startDate);
  const inDays = Math.round((d.getTime() - parseDate(today).getTime()) / 86_400_000);
  const when = inDays <= 0 ? "now" : inDays === 1 ? "tomorrow" : `in ${inDays} days`;
  return (
    <button type="button" onClick={onOpen} className="pt-card flex w-full items-center gap-3.5 px-4 py-3.5 text-left text-(--pt-ink)">
      <span className="w-[54px] flex-none overflow-hidden rounded-[14px] text-center shadow-[inset_0_0_0_1px_#ece8f3]">
        <span className="block bg-[#4f3aa8] py-[3px] text-[11px] font-extrabold text-white">{d.toLocaleDateString("en-GB", { month: "short" }).toUpperCase()}</span>
        <b className="block pt-1 pb-[5px] text-[22px]">{d.getDate()}</b>
      </span>
      <span className="min-w-0 flex-1">
        <span className="text-[11.5px] font-extrabold tracking-[.08em] text-[#1d6b3f] uppercase">Next time off · {when}</span>
        <b className="mt-0.5 block text-[15.5px]">{rangeLabel(r)}</b>
        <span className="text-[13px] text-(--pt-muted)">{daysWord(leaveDays(r.startDate, r.endDate))} · {r.type.toLowerCase()} · approved</span>
      </span>
    </button>
  );
}
