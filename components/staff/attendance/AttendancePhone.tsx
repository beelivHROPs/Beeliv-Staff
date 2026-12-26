"use client";

/**
 * Attendance on phones (below 768px), design sheet PT_ClockIn only: back bar and title, the shift line, the time now
 * in large serif, the date, ONE round scan button, and one line under it. No other sections (lead 2026-12-25: "only
 * add designs that are absent"). States the sheet does not draw (no shift, done, needs a look) keep the same layout
 * with a quiet round tile in place of the button. History is the round button top right (and in More). The backend still decides the state.
 */
import Link from "next/link";
import { useEffect, useState } from "react";
import { CircleAlert } from "@/components/applicant/icons";
import { formatClock, formatDateTimeClock, parseDate, todayISO } from "@/lib/staff/format";
import { useTodayAttendance } from "@/lib/staff/hooks";
import type { AttendanceRecord, TodayAttendance } from "@/lib/staff/types";
import { CircleCheck, History, ScanQr } from "../icons";
import { runClock } from "../home/HomeHero";
import { PtBackTop, PtChip } from "@/components/talent-phone/kit";
import { PtStaffAttendanceSk } from "@/components/talent-phone/PtStaffSkeletons";
import { ErrorPanel } from "../ErrorPanel";

const fmtH = (h: number) => (Number.isInteger(h) ? String(h) : h.toFixed(1));

function workedHours(r: AttendanceRecord): number {
  if (!r.checkedInAt || !r.checkedOutAt) return 0;
  return Math.max(0, (new Date(r.checkedOutAt).getTime() - new Date(r.checkedInAt).getTime()) / 3_600_000);
}

/** Plain-words state for the top of the card. */
function describe(t: TodayAttendance) {
  const shift = t.shift;
  switch (t.state) {
    case "upcoming":
      return { label: "Shift later today", sub: shift ? `Check-in opens before ${formatClock(shift.startTime)}.` : "Your shift is coming up.", action: "in" as const, disabled: true };
    case "ready":
      return { label: "Ready to check in", sub: shift ? `Your shift starts at ${formatClock(shift.startTime)}.` : "", action: "in" as const, disabled: false };
    case "checked-in":
      return { label: "On shift", sub: t.checkedInAt ? `Checked in at ${formatDateTimeClock(t.checkedInAt)}.` : "You're on shift.", action: "out" as const, disabled: false };
    case "checked-out":
      return { label: "Done for today", sub: t.checkedOutAt ? `Checked out at ${formatDateTimeClock(t.checkedOutAt)}. Thank you.` : "Thank you for today.", action: null, disabled: false };
    case "attention":
      return { label: "Needs a look", sub: t.attentionReason ?? "Something needs a quick look.", action: null, disabled: false };
    default:
      return { label: "No shift today", sub: "You're off today. Nothing to check in for.", action: null, disabled: false };
  }
}


/** Morning / Afternoon / Evening from the real start time (display only). */
function bandOf(start: string): string {
  const h = Number(start.slice(0, 2));
  return h < 12 ? "Morning shift" : h < 17 ? "Afternoon shift" : "Evening shift";
}

/** The time now, ticking each half minute. */
function NowClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(t);
  }, []);
  return <b className="pt-serif text-[52px] leading-none font-semibold text-(--pt-ink)">{now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</b>;
}


export function PtAttRow({ r }: { r: AttendanceRecord }) {
  const h = workedHours(r);
  const m = r.status === "attention" ? { tone: "wn" as const, w: "Needs a look", ic: "bg-[#f5ecd8] text-[#7a5d1e]" } : r.status === "no-shift" ? { tone: "mu" as const, w: "No shift", ic: "bg-[#efecf1] text-[#4a434c]" } : { tone: "ok" as const, w: "Recorded", ic: "bg-[#dcf1e4] text-[#1d6b3f]" };
  return (
    <Link href={`/staff/attendance/${r.id}`} className="pt-row">
      <span className={`flex size-10 flex-none items-center justify-center rounded-[13px] ${m.ic}`} aria-hidden="true">
        {r.status === "recorded" ? <CircleCheck className="size-5" /> : <History className="size-5" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="pt-nm">{parseDate(r.date).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}</span>
        <span className="pt-sub">
          {r.checkedInAt ? formatDateTimeClock(r.checkedInAt) : "No clock-in"} to {r.checkedOutAt ? formatDateTimeClock(r.checkedOutAt) : "no clock-out"}
          {h > 0 ? ` · ${fmtH(Math.round(h * 10) / 10)}h` : ""}
        </span>
      </span>
      <PtChip tone={m.tone}>{m.w}</PtChip>
    </Link>
  );
}


export function AttendancePhone() {
  const today = useTodayAttendance();
  if (today.status === "loading") return <PtStaffAttendanceSk />;
  if (today.status === "error" || !today.data) {
    return (
      <div className="pt">
        <PtBackTop title="Attendance" href="/staff" />
        <div className="pt-body">
          <h1 className="sr-only">Attendance</h1>
          <ErrorPanel title="We couldn't load attendance" retry={today.retry} />
        </div>
      </div>
    );
  }

  const t = today.data;
  const d = describe(t);
  const shift = t.shift;
  const Icon = t.state === "checked-out" ? CircleCheck : t.state === "attention" ? CircleAlert : History;
  const title = d.action === "out" ? "Clock out" : d.action === "in" ? "Clock in" : "Attendance";

  return (
    <div className="pt">
      <PtBackTop
        title={title}
        href="/staff"
        right={
          // Lead 2026-12-26: past days live one tap away (PT_AttHistory, This month / Last month filter).
          <Link href="/staff/attendance/history" aria-label="Attendance history" className="pt-rb">
            <History className="size-5" aria-hidden="true" />
          </Link>
        }
      />
      <div className="pt-body" style={{ gap: 14 }}>
        <h1 className="sr-only">{title}</h1>
        <section aria-label={title} className="flex min-h-[calc(100dvh-230px)] flex-1 flex-col items-center justify-center gap-3.5 text-center">
          <span className="text-[13.5px] font-bold text-(--pt-muted)">{shift ? `${bandOf(shift.startTime)} · ${shift.outlet}` : d.label}</span>
          <NowClock />
          <span className="text-[14px] text-(--pt-muted)">{parseDate(todayISO()).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}</span>
          {d.action ? (
            <button
              type="button"
              disabled={d.disabled}
              onClick={() => runClock(d.action, shift)}
              className="mt-[18px] flex size-[190px] flex-col items-center justify-center gap-1.5 rounded-full bg-(--pt-violet) text-white shadow-[0_0_0_14px_#e2dcf6,0_0_0_15px_rgba(214,190,130,.55),0_26px_40px_-16px_#2c1f6e] active:scale-[.97] disabled:opacity-55"
            >
              <ScanQr className="size-10" aria-hidden="true" />
              <b className="text-[18px] leading-[1.15]">
                Scan to
                <br />
                {d.action === "in" ? "clock in" : "clock out"}
              </b>
            </button>
          ) : (
            <span className={`mt-[18px] flex size-[150px] items-center justify-center rounded-full ${t.state === "attention" ? "bg-[#f5ecd8] text-[#7a5d1e]" : "bg-(--pt-tint) text-(--pt-violet)"}`}>
              <Icon className="size-12" aria-hidden="true" />
            </span>
          )}
          <span className="mt-[22px] max-w-[270px] text-[14px] leading-[1.4] text-(--pt-muted)">
            {d.action === "in" && !d.disabled ? "Your manager shows a check-in code in the Beeliv Client app. Scan it there to clock in." : d.sub}
          </span>
          {t.state === "attention" ? <Link href="/staff/help" className="pt-gbtn">Contact Beeliv</Link> : null}
        </section>
      </div>
    </div>
  );
}
