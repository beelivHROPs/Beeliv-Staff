"use client";

/**
 * Attendance history and one day, on phones (Stage 3, design sheets PT_AttHistory and PT_AttDay).
 * History: This month / Last month, a ring with the share of days recorded, then the days as rows.
 * Day: the shift, clock-in, clock-out and time worked. The data has no lateness rules, so the sheet's
 * "On time / Late 14m" becomes the backend's neutral status (Recorded / Needs a look / No shift).
 */
import Link from "next/link";
import { useMemo, useState } from "react";
import { PtBackTop } from "@/components/talent-phone/kit";
import { addDays, formatClock, formatDateTimeClock, parseDate, todayISO } from "@/lib/staff/format";
import { useAttendanceHistory, useSchedule } from "@/lib/staff/hooks";
import type { AttendanceRecord } from "@/lib/staff/types";
import { ErrorPanel } from "../ErrorPanel";
import { PtAttRow } from "./AttendancePhone";

const monthKey = (d: string) => d.slice(0, 7);

export function PtAttHistory() {
  const history = useAttendanceHistory();
  const [which, setWhich] = useState<"this" | "last">("this");
  const today = todayISO();
  const thisM = monthKey(today);
  const lastM = monthKey(addDays(`${thisM}-01`, -1));
  const rows = useMemo(
    () => [...(history.data ?? [])].filter((r) => monthKey(r.date) === (which === "this" ? thisM : lastM)).sort((a, b) => b.date.localeCompare(a.date)),
    [history.data, which, thisM, lastM],
  );
  const shifts = rows.filter((r) => r.status !== "no-shift");
  const done = shifts.filter((r) => r.status === "recorded").length;
  const pct = shifts.length ? Math.round((done / shifts.length) * 100) : 0;
  const C = 2 * Math.PI * 30;

  return (
    <div className="pt">
      <PtBackTop title="Attendance history" href="/staff/attendance" />
      <div className="pt-body" style={{ gap: 14 }}>
        <div className="pt-seg" role="group" aria-label="View">
          <button type="button" aria-pressed={which === "this"} onClick={() => setWhich("this")}>This month</button>
          <button type="button" aria-pressed={which === "last"} onClick={() => setWhich("last")}>Last month</button>
        </div>
        {history.status === "loading" ? (
          <div className="pt-card h-[104px] animate-pulse" aria-busy="true" />
        ) : history.status === "error" ? (
          <ErrorPanel title="We couldn't load your history" retry={history.retry} />
        ) : rows.length === 0 ? (
          <p className="pt-card px-4 py-6 text-center text-[14.5px] text-(--pt-muted)">No days recorded {which === "this" ? "this month" : "last month"}.</p>
        ) : (
          <>
            <div className="pt-card flex items-center gap-3.5 px-4 py-3.5">
              <svg width="76" height="76" viewBox="0 0 76 76" aria-hidden="true">
                <circle cx="38" cy="38" r="30" fill="none" stroke="#e2dcf6" strokeWidth="8" />
                <circle cx="38" cy="38" r="30" fill="none" stroke="#4f3aa8" strokeWidth="8" strokeLinecap="round" strokeDasharray={`${(C * pct) / 100} ${C}`} transform="rotate(-90 38 38)" />
                <text x="38" y="43" textAnchor="middle" fontWeight="700" fontSize="16" fill="#1f1a20">{pct}%</text>
              </svg>
              <span className="flex-1">
                <b className="block text-[16px]">Recorded {pct}%</b>
                <span className="text-[13.5px] text-(--pt-muted)">
                  {done} of {shifts.length} shift{shifts.length === 1 ? "" : "s"} {which === "this" ? "this month" : "last month"}
                </span>
              </span>
            </div>
            <div className="pt-card overflow-hidden">
              {rows.map((r) => (
                <PtAttRow key={r.id} r={r} />
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

const worked = (r: AttendanceRecord) => {
  if (!r.checkedInAt || !r.checkedOutAt) return null;
  const m = Math.max(0, Math.round((new Date(r.checkedOutAt).getTime() - new Date(r.checkedInAt).getTime()) / 60_000));
  return `${Math.floor(m / 60)}h ${m % 60}m`;
};

export function PtAttDay({ recordId }: { recordId: string }) {
  const today = todayISO();
  const range = useMemo(() => ({ from: addDays(today, -60), to: addDays(today, 30) }), [today]);
  const history = useAttendanceHistory();
  const schedule = useSchedule(range);
  const r = history.data?.find((x) => x.id === recordId) ?? null;
  const shift = schedule.data?.find((s) => s.id === r?.shiftId) ?? null;
  const title = r ? parseDate(r.date).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }) : "Attendance";
  const rows: [string, string][] = r
    ? ([
        ["Shift", shift ? `${formatClock(shift.startTime)} to ${formatClock(shift.endTime)}` : ""],
        ["Outlet", shift?.outlet ?? ""],
        ["Clock-in", r.checkedInAt ? formatDateTimeClock(r.checkedInAt) : "Not recorded"],
        ["Clock-out", r.checkedOutAt ? formatDateTimeClock(r.checkedOutAt) : "Not recorded"],
        ["Time worked", worked(r) ?? ""],
      ] as [string, string][]).filter(([, v]) => v)
    : [];

  return (
    <div className="pt">
      <PtBackTop title={title} href="/staff/attendance/history" />
      <div className="pt-body" style={{ gap: 12 }}>
        {history.status === "loading" ? (
          <div className="pt-card h-[220px] animate-pulse" aria-busy="true" />
        ) : history.status === "error" ? (
          <ErrorPanel title="We couldn't load this day" retry={history.retry} />
        ) : !r ? (
          <div className="pt-card flex flex-col items-center gap-2 px-5 py-8 text-center">
            <b className="text-[17px]">Day not found</b>
            <Link href="/staff/attendance/history" className="pt-link">Back to history</Link>
          </div>
        ) : (
          <>
            <div className="pt-card">
              {rows.map(([k, v]) => (
                <div key={k} className="pt-kv">
                  <span>{k}</span>
                  <b>{v}</b>
                </div>
              ))}
            </div>
            {r.status === "attention" ? (
              <p className="flex items-start gap-2.5 rounded-2xl bg-[#f5ecd8] px-3.5 py-3 text-[13.5px] leading-snug text-[#3f3a48]">
                <span className="mt-0.5 size-2 flex-none rounded-full bg-[#d97706]" aria-hidden="true" />
                This day needs a look. Beeliv will check it, or contact Beeliv from Help.
              </p>
            ) : r.status === "no-shift" ? (
              <p className="rounded-2xl bg-[#efecf1] px-3.5 py-3 text-[13.5px] text-[#3f3a48]">There was no shift planned this day.</p>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
