"use client";

/**
 * Attendance on desktop (1000px and up): a month calendar with hours and status per day, a table of
 * the days (in, out, hours, status, note), and a side column with today's state and the one check
 * in / out pill. The backend decides the state; nothing here verifies attendance, lateness or corrections.
 */
import Link from "next/link";
import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "@/components/applicant/icons";
import { dayMonth, formatClock, formatDateTimeClock, parseDate, todayISO, toISODate, weekday } from "@/lib/staff/format";
import { useAttendanceHistory, useTodayAttendance } from "@/lib/staff/hooks";
import type { AttendanceRecord, TodayAttendance } from "@/lib/staff/types";
import { ErrorPanel } from "../ErrorPanel";
import { ScanQr } from "../icons";
import { runClock } from "../home/HomeHero";
import { Dot, Facts, PANEL, Panel, Sk } from "../kit";

function worked(r: AttendanceRecord): number {
  if (!r.checkedInAt || !r.checkedOutAt) return 0;
  return Math.max(0, (new Date(r.checkedOutAt).getTime() - new Date(r.checkedInAt).getTime()) / 3_600_000);
}
const fmtH = (h: number) => (Number.isInteger(h) ? String(h) : h.toFixed(1));

function stateLine(t: TodayAttendance): { label: string; sub: string; action: "in" | "out" | null; disabled: boolean } {
  const s = t.shift;
  switch (t.state) {
    case "upcoming":
      return { label: "Shift later today", sub: s ? `Check-in opens before ${formatClock(s.startTime)}.` : "Your shift is coming up.", action: "in", disabled: true };
    case "ready":
      return { label: "Ready to check in", sub: s ? `Your shift starts at ${formatClock(s.startTime)}.` : "", action: "in", disabled: false };
    case "checked-in":
      return { label: "On shift", sub: t.checkedInAt ? `Checked in at ${formatDateTimeClock(t.checkedInAt)}.` : "You're on shift.", action: "out", disabled: false };
    case "checked-out":
      return { label: "Done for today", sub: t.checkedOutAt ? `Checked out at ${formatDateTimeClock(t.checkedOutAt)}. Thank you.` : "Thank you for today.", action: null, disabled: false };
    case "attention":
      return { label: "Needs a look", sub: t.attentionReason ?? "Something needs a quick look.", action: null, disabled: false };
    default:
      return { label: "No shift today", sub: "You're off today. Nothing to check in for.", action: null, disabled: false };
  }
}

export function AttendanceDesktop() {
  const hist = useAttendanceHistory();
  const today = useTodayAttendance();
  const [offset, setOffset] = useState(0);
  const now = parseDate(todayISO());
  const first = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const ym = toISODate(first).slice(0, 7);
  const monthName = first.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
  const records = useMemo(() => [...(hist.data ?? [])].sort((a, b) => b.date.localeCompare(a.date)), [hist.data]);
  const inMonth = records.filter((r) => r.date.startsWith(ym));
  const byDate = new Map(inMonth.map((r) => [r.date, r]));
  const lead = (first.getDay() + 6) % 7;
  const dim = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const cells: (string | null)[] = [...Array<null>(lead).fill(null), ...Array.from({ length: dim }, (_, i) => toISODate(new Date(first.getFullYear(), first.getMonth(), i + 1)))];
  const total = inMonth.reduce((n, r) => n + worked(r), 0);
  const attention = inMonth.filter((r) => r.status === "attention").length;
  const arrow = "inline-flex size-11 items-center justify-center rounded-full bg-(--ap-surface,#fff) text-(--ap-violet) shadow-[inset_0_0_0_1px_var(--ap-line)] transition-colors hover:bg-(--ap-tint) focus-visible:ring-2 focus-visible:ring-(--ap-violet) focus-visible:outline-none";

  if (hist.status === "loading") {
    return (
      <div className="mx-auto grid w-full max-w-[1120px] grid-cols-[minmax(0,1fr)_340px] gap-6 pt-2" aria-busy="true" aria-label="Loading attendance">
        <h1 className="sr-only">Attendance</h1>
        <Sk className="h-[360px]" />
        <Sk className="h-[300px]" />
      </div>
    );
  }
  if (hist.status === "error") {
    return (
      <div className="mx-auto w-full max-w-[760px] pt-2">
        <h1 className="sr-only">Attendance</h1>
        <ErrorPanel title="We couldn't load your attendance" retry={hist.retry} />
      </div>
    );
  }

  const st = today.data ? stateLine(today.data) : null;
  return (
    <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-5 pt-2 pb-2">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-[32px] leading-tight font-bold text-(--ap-ink)">Attendance</h1>
        <div className="flex items-center gap-3">
          <button type="button" className={arrow} aria-label="Previous month" onClick={() => setOffset(offset - 1)}>
            <ChevronLeft className="size-5" aria-hidden="true" />
          </button>
          <b className="min-w-[140px] text-center text-[16px] text-(--ap-ink)">{monthName}</b>
          <button type="button" className={arrow} aria-label="Next month" disabled={offset >= 0} onClick={() => setOffset(offset + 1)}>
            <ChevronRight className="size-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_340px] items-start gap-6">
        <div className="flex min-w-0 flex-col gap-5">
          <section aria-label={`Calendar for ${monthName}`} className={`${PANEL} p-4`}>
            <div className="mb-2 grid grid-cols-7 gap-1.5 text-center text-[13px] font-semibold text-(--ap-muted)" aria-hidden="true">
              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
                <span key={d}>{d}</span>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {cells.map((d, i) => {
                if (!d) return <span key={`b${i}`} />;
                const r = byDate.get(d);
                const hrs = r ? worked(r) : 0;
                const isToday = d === todayISO();
                const tone = !r ? "" : r.status === "attention" ? "bg-(--ap-warn-bg)" : "bg-(--ap-ok-bg)";
                const cell = (
                  <>
                    <b className="text-[15px] text-(--ap-ink) tabular-nums">{Number(d.slice(8))}</b>
                    <span className="text-[12px] font-semibold text-(--ap-ink-2) tabular-nums">{r ? (hrs ? `${fmtH(Math.round(hrs * 10) / 10)}h` : "Check") : ""}</span>
                  </>
                );
                const cls = `flex h-[58px] flex-col items-center justify-center rounded-2xl ${tone} ${isToday ? "ring-2 ring-[#c1ac75]" : ""}`;
                return r ? (
                  <Link key={d} href={`/staff/attendance/${r.id}`} aria-label={`${dayMonth(d)}, ${hrs ? `${fmtH(Math.round(hrs * 10) / 10)} hours` : "needs a look"}`} className={`${cls} focus-visible:ring-2 focus-visible:ring-(--ap-violet) focus-visible:outline-none`}>
                    {cell}
                  </Link>
                ) : (
                  <span key={d} className={`${cls} opacity-80`}>
                    {cell}
                  </span>
                );
              })}
            </div>
            <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[14px]">
              <Dot tone="ok">Recorded</Dot>
              <Dot tone="warn">Needs a look</Dot>
            </p>
          </section>

          <section aria-labelledby="att-days" className={`${PANEL} overflow-hidden`}>
            <div className="flex items-center justify-between px-6 pt-5 pb-3">
              <h2 id="att-days" className="text-[18px] font-bold text-(--ap-ink)">Recent days</h2>
              <Link href="/staff/attendance/history" className="inline-flex h-10 items-center gap-1 text-[14px] font-bold text-(--ap-violet)">
                Full history <ChevronRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
            {inMonth.length === 0 ? (
              <p className="px-6 pb-5 text-[16px] text-(--ap-muted)">No check-ins this month.</p>
            ) : (
              <ul className="m-0 list-none p-0">
                {inMonth.slice(0, 6).map((r) => {
                  const h = worked(r);
                  return (
                    <li key={r.id} className="border-t border-(--ap-line-2)">
                      <Link href={`/staff/attendance/${r.id}`} className="flex items-center gap-4 px-6 py-3.5 hover:bg-(--ap-tint-soft) focus-visible:ring-2 focus-visible:ring-(--ap-violet) focus-visible:outline-none">
                        <span className="flex size-12 shrink-0 flex-col items-center justify-center rounded-[14px] bg-(--ap-tint) leading-none text-(--ap-violet)" aria-hidden="true">
                          <span className="text-[11px] font-bold uppercase">{weekday(r.date).slice(0, 3)}</span>
                          <b className="mt-0.5 text-[18px] tabular-nums">{Number(r.date.slice(8))}</b>
                        </span>
                        <span className="min-w-0 flex-1 leading-snug tabular-nums">
                          <b className="block text-[16px] text-(--ap-ink)">
                            {r.checkedInAt ? formatDateTimeClock(r.checkedInAt) : "No check-in"} – {r.checkedOutAt ? formatDateTimeClock(r.checkedOutAt) : "no check-out"}
                          </b>
                          <span className="text-[14px] text-(--ap-muted)">{h ? `${fmtH(Math.round(h * 10) / 10)} hrs` : r.status === "attention" ? "Check-out missing · tell HR" : ""}</span>
                        </span>
                        {r.status === "attention" ? <Dot tone="warn">Needs a look</Dot> : r.status === "recorded" ? <Dot tone="ok">Recorded</Dot> : <Dot tone="mute">No shift</Dot>}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          {st ? (
            <section aria-label="Today" className="relative isolate overflow-hidden rounded-[22px] bg-[#5a44bb] p-6 text-white shadow-[0_20px_36px_-22px_#4f3aa8]">
              <span aria-hidden="true" className="pointer-events-none absolute -top-20 -right-14 size-[200px] rounded-full border-[1.5px] border-white/14" />
              <p className="text-[12px] font-extrabold tracking-[.1em] text-[#e9d7a6] uppercase">Today</p>
              <b className="mt-2 block text-[24px] leading-tight">{st.label}</b>
              {st.sub ? <p className="mt-1.5 text-[15px] text-white/80">{st.sub}</p> : null}
              {st.action && today.data?.shift ? (
                <button type="button" disabled={st.disabled} onClick={() => runClock(st.action as "in" | "out", today.data?.shift ?? null)} className="mt-5 inline-flex h-12 items-center gap-2.5 rounded-full bg-white px-5 text-[15px] font-extrabold text-[#4f3aa8] disabled:opacity-60">
                  {st.action === "in" ? "Clock in on your phone" : "Clock out on your phone"}
                  <ScanQr className="size-[18px]" aria-hidden="true" />
                </button>
              ) : null}
            </section>
          ) : null}
          <Panel title={`${monthName.split(" ")[0]} so far`}>
            <Facts rows={[["Days recorded", String(inMonth.length)], ["Hours worked", `${fmtH(Math.round(total * 10) / 10)} hrs`], ["Needs a look", String(attention)]]} />
          </Panel>
        </div>
      </div>
    </div>
  );
}
