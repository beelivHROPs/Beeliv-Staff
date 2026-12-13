"use client";

/**
 * Leave on desktop (1000px and up): balance cards across the top (a ring with the days left, then
 * what is waiting and what is approved), the "Request leave" pill, and the request history as a
 * table. The balance only comes from the backend's leave summary: nothing is calculated or assumed,
 * and only one summary exists today, so there is one ring (more types need the backend to send them).
 * The form and a request's detail open in the sheet owned by LeaveBody.
 */
import { ChevronRight, CircleAlert, Plus, Sun } from "@/components/applicant/icons";
import { useStaffHome } from "@/lib/staff/hooks";
import { dayMonth } from "@/lib/staff/format";
import type { LeaveRequest } from "@/lib/staff/types";
import { useState } from "react";
import { ActionPill, Disc, PASTEL, Ring, Sk, StateCard } from "../kit";
import { daysWord, leaveDays } from "@/lib/shared/leave-types";
import { LeaveStatusChip, rangeLabel } from "./leave-meta";

export function LeaveDesktop({ requests, status, retry, onOpen, onRequest }: { requests: LeaveRequest[]; status: string; retry: () => void; onOpen: (id: string) => void; onRequest: () => void }) {
  const { data, status: homeStatus } = useStaffHome();
  const s = data?.leaveSummary ?? null;
  const total = s ? s.remaining + s.used : 0;
  const waiting = requests.filter((r) => r.status === "pending").length;
  const approved = requests.filter((r) => r.status === "approved").length;
  const [filter, setFilter] = useState<"all" | "pending" | "approved">("all");
  const [today] = useState(() => new Date(Date.now() + 3_600_000).toISOString().slice(0, 10));

  if (status === "error") {
    return (
      <div className="mx-auto w-full max-w-[760px] pt-2">
        <h1 className="sr-only">Leave</h1>
        <StateCard
          icon={CircleAlert}
          title="We couldn't load your leave"
          text="Check your connection and try again. Nothing on your account has changed."
          action={
            <ActionPill variant="purple" compact className="w-full" onClick={retry}>
              Try again
            </ActionPill>
          }
        />
      </div>
    );
  }
  const next = [...requests].filter((r) => r.status === "approved" && r.endDate >= today).sort((x, y) => x.startDate.localeCompare(y.startDate))[0] ?? null;
  const pend = [...requests].filter((r) => r.status === "pending").sort((x, y) => x.startDate.localeCompare(y.startDate))[0] ?? null;
  const inDays = (d: string) => Math.max(0, Math.round((Date.parse(d) - Date.parse(today)) / 86_400_000));
  const types = [...new Set(requests.map((r) => r.type))];
  const typeLine = (t: string) => {
    if (/annual/i.test(t) && s) return `${s.remaining} of ${total} left`;
    const mine = requests.filter((r) => r.type === t);
    const used = mine.filter((r) => r.status === "approved").reduce((n, r) => n + leaveDays(r.startDate, r.endDate), 0);
    const waitingN = mine.filter((r) => r.status === "pending").length;
    return used ? `${daysWord(used)} used` : waitingN ? `${waitingN} waiting` : "None used";
  };
  const shown = filter === "all" ? requests : requests.filter((r) => r.status === filter);
  const CARD = "rounded-[22px] border border-(--ap-line) bg-(--ap-surface,#fff)";
  const EYE = "text-[12px] font-extrabold tracking-[.1em] uppercase";
  return (
    <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-5 pt-2 pb-2">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-[32px] leading-tight font-bold text-(--ap-ink)">Leave</h1>
        <button type="button" onClick={onRequest} className="inline-flex h-12 items-center gap-3 rounded-full bg-(--ap-violet) pr-2 pl-5 text-[15px] font-extrabold text-white shadow-[0_12px_24px_-14px_#2c1f6e]">
          Request leave
          <span className="flex size-8 items-center justify-center rounded-full bg-white/18">
            <Plus className="size-4" aria-hidden="true" />
          </span>
        </button>
      </div>

      {/* Prototype DK_SLeave: balance ring, next time off, waiting for an answer. */}
      <div className="grid grid-cols-[1.25fr_1fr_1fr] gap-5">
        {homeStatus === "loading" ? (
          <Sk className="h-[148px]" />
        ) : (
          <section aria-label="Leave balance" className={`flex items-center gap-5 rounded-[22px] p-6 ${PASTEL.lavender}`}>
            {s ? (
              <>
                <Ring value={total > 0 ? s.remaining / total : 0} size={96} stroke={9} track="rgba(255,255,255,.8)" label={`${s.remaining} of ${total} ${s.unit} left`}>
                  <span className="text-center leading-none">
                    <b className="block text-[26px] text-(--ap-ink) tabular-nums">{s.remaining}</b>
                    <span className="text-[11px] font-semibold text-(--ap-ink-2)">of {total} left</span>
                  </span>
                </Ring>
                <p className="leading-snug">
                  <b className="block text-[18px] text-(--ap-ink)">Annual leave</b>
                  <span className="text-[14px] text-(--ap-ink-2) tabular-nums">{s.used} taken this year</span>
                </p>
              </>
            ) : (
              <>
                <Disc icon={Sun} size={56} />
                <p className="text-[15px] leading-snug text-(--ap-ink-2)">Your balance appears here once Beeliv confirms your leave arrangements.</p>
              </>
            )}
          </section>
        )}
        <section aria-label="Next time off" className={`${CARD} p-6`}>
          <p className={`${EYE} text-(--ap-muted)`}>Next time off</p>
          {next ? (
            <>
              <b className="mt-2 block text-[22px] leading-tight text-(--ap-ink) tabular-nums">{rangeLabel(next)}</b>
              <p className="mt-1 text-[14px] text-(--ap-ink-2)">
                {next.type} · {daysWord(leaveDays(next.startDate, next.endDate))}
                {next.startDate > today ? ` · in ${inDays(next.startDate)} ${inDays(next.startDate) === 1 ? "day" : "days"}` : " · now"}
              </p>
              <p className="mt-1.5">
                <LeaveStatusChip status={next.status} />
              </p>
            </>
          ) : (
            <p className="mt-2 text-[15px] text-(--ap-muted)">Nothing booked yet.</p>
          )}
        </section>
        <section aria-label="Waiting for an answer" className={`rounded-[22px] p-6 ${PASTEL.sand}`}>
          <p className={`${EYE} text-(--ap-warn,#7a5d1e)`}>Waiting for an answer</p>
          {pend ? (
            <>
              <b className="mt-2 block text-[22px] leading-tight text-(--ap-ink) tabular-nums">{rangeLabel(pend)}</b>
              <p className="mt-1 text-[14px] text-(--ap-ink-2)">
                {pend.type} · {daysWord(leaveDays(pend.startDate, pend.endDate))} · asked {dayMonth(pend.submittedAt.slice(0, 10))}
              </p>
              <p className="mt-1.5">
                <LeaveStatusChip status={pend.status} />
              </p>
            </>
          ) : (
            <p className="mt-2 text-[15px] text-(--ap-ink-2)">Nothing waiting.</p>
          )}
        </section>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_340px] items-start gap-5">
        <section aria-labelledby="leave-history" className={`${CARD} overflow-hidden`}>
          <div className="flex items-center justify-between gap-3 px-6 pt-5 pb-3">
            <h2 id="leave-history" className="text-[18px] font-bold text-(--ap-ink)">Your requests</h2>
            <div className="flex gap-2" role="group" aria-label="Show">
              {(
                [
                  ["all", "All", requests.length],
                  ["pending", "Waiting", waiting],
                  ["approved", "Approved", approved],
                ] as const
              ).map(([k, label, n]) => (
                <button key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(k)} className={`h-9 rounded-full px-3.5 text-[14px] font-bold ${filter === k ? "bg-(--ap-violet) text-white" : "border border-(--ap-line) text-(--ap-ink)"}`}>
                  {label} {n}
                </button>
              ))}
            </div>
          </div>
          {shown.length === 0 ? (
            <div className="px-6 pb-6">
              <StateCard icon={Sun} title={requests.length ? "Nothing here" : "No requests yet"} text={requests.length ? "No requests match this view." : "When you ask for leave, it shows up here with its answer."} />
            </div>
          ) : (
            <ul className="m-0 list-none p-0">
              {shown.map((r) => {
                const d = new Date(`${r.startDate}T12:00:00Z`);
                return (
                  <li key={r.id} className="border-t border-(--ap-line-2)">
                    <button type="button" onClick={() => onOpen(r.id)} className="flex w-full items-center gap-4 px-6 py-3.5 text-left hover:bg-(--ap-tint-soft) focus-visible:ring-2 focus-visible:ring-(--ap-violet) focus-visible:outline-none">
                      <span className="flex size-12 shrink-0 flex-col items-center justify-center rounded-[14px] bg-(--ap-tint) leading-none text-(--ap-violet)" aria-hidden="true">
                        <span className="text-[11px] font-bold uppercase">{d.toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" })}</span>
                        <b className="mt-0.5 text-[18px] tabular-nums">{d.getUTCDate()}</b>
                      </span>
                      <span className="min-w-0 flex-1 leading-snug">
                        <b className="block text-[16px] text-(--ap-ink)">
                          {r.type}
                          {leaveDays(r.startDate, r.endDate) > 1 ? ` · ${rangeLabel(r)}` : ""}
                        </b>
                        <span className="text-[14px] text-(--ap-muted) tabular-nums">
                          {daysWord(leaveDays(r.startDate, r.endDate))} · asked {dayMonth(r.submittedAt.slice(0, 10))}
                          {r.decisionNote ? ` · ${r.decisionNote}` : ""}
                        </span>
                      </span>
                      <LeaveStatusChip status={r.status} />
                      <ChevronRight className="size-5 text-(--ap-muted)" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section aria-labelledby="leave-types" className={`${CARD} p-6`}>
          <h2 id="leave-types" className="text-[18px] font-bold text-(--ap-ink)">Your leave types</h2>
          <dl className="m-0 mt-2">
            {(types.length ? types : ["Annual leave"]).map((t) => (
              <div key={t} className="flex items-center justify-between gap-3 border-t border-(--ap-line-2) py-3 first:border-t-0">
                <dt className="text-[15px] text-(--ap-ink-2)">{t.replace(/ leave$/i, "")}</dt>
                <dd className="m-0 text-[15px] font-bold text-(--ap-ink) tabular-nums">{typeLine(t)}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-[13.5px] leading-snug text-(--ap-muted)">Plan annual leave so you get your rest and your outlet stays covered.</p>
        </section>
      </div>
    </div>
  );
}
