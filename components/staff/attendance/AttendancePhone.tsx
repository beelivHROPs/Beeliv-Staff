"use client";

/**
 * Attendance on phones (below 768px). One gradient card: where you are today, the hours you have
 * worked this week as a big number with seven small day bars, and the one action (check in / out).
 * Under it, the latest days as a quiet list. The backend still decides the state; nothing here
 * verifies attendance, lateness or corrections. Tablet and desktop keep the existing layout.
 */
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { CircleAlert, LogOut } from "@/components/applicant/icons";
import { addDays, formatClock, formatDateTimeClock, parseDate, todayISO, weekday } from "@/lib/staff/format";
import { useAttendanceHistory, useTodayAttendance } from "@/lib/staff/hooks";
import type { AttendanceRecord, TodayAttendance } from "@/lib/staff/types";
import { CircleCheck, History, LogIn, ScanQr } from "../icons";
import { runClock } from "../home/HomeHero";
import { ActionPill, HERO_SURFACE, HeroDeco, Sk, StateCard } from "../kit";
import { PtBackTop, PtChip } from "@/components/talent-phone/kit";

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

/**
 * This week, Monday to Sunday: hours above each bar (a dash when nothing is recorded),
 * the day name under it, today marked, and one plain sentence under the row so the
 * chart never needs explaining.
 */
function HoursBars({ records, today }: { records: AttendanceRecord[]; today: string }) {
  const monday = addDays(today, -((parseDate(today).getDay() + 6) % 7));
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(monday, i);
    const hrs = Math.round(records.filter((r) => r.date === d).reduce((n, r) => n + workedHours(r), 0) * 10) / 10;
    return { d, hrs };
  });
  const total = Math.round(days.reduce((n, x) => n + x.hrs, 0) * 10) / 10;
  const max = Math.max(8, ...days.map((x) => x.hrs));
  const latest = [...days].reverse().find((x) => x.hrs > 0);
  const sentence = latest ? `${fmtH(latest.hrs)} ${latest.hrs === 1 ? "hr" : "hrs"} on ${latest.d === today ? "today" : parseDate(latest.d).toLocaleDateString("en-GB", { weekday: "long" })}.` : "No hours recorded yet this week.";
  return (
    <>
      <p className="mt-1 tabular-nums">
        <span className="text-[44px] leading-none font-bold">{total > 0 ? fmtH(total) : "0"}</span>
        <span className="ml-1.5 text-[16px] font-semibold text-white/85">hrs this week</span>
      </p>
      <ol className="mt-4 grid grid-cols-7 gap-1.5" aria-label="Hours worked each day this week, Monday to Sunday">
        {days.map(({ d, hrs }) => {
          const now = d === today;
          return (
            <li key={d} className="flex flex-col items-center gap-1.5" aria-label={`${weekday(d)}: ${hrs > 0 ? `${fmtH(hrs)} hours` : "no hours"}`}>
              <span className={`text-[14px] font-bold tabular-nums ${hrs > 0 ? "text-white" : "text-white/55"}`} aria-hidden="true">
                {hrs > 0 ? fmtH(hrs) : "–"}
              </span>
              <div className="flex h-[52px] w-full items-end justify-center" aria-hidden="true">
                <span className={`block w-full max-w-[26px] rounded-full ${hrs > 0 ? (now ? "bg-[#e8d9a8]" : "bg-white/85") : "bg-white/22"}`} style={{ height: hrs > 0 ? Math.max(14, Math.round((hrs / max) * 52)) : 8 }} />
              </div>
              <span className={`rounded-full px-2 py-0.5 text-[13px] font-semibold ${now ? "bg-white text-(--ap-plum,#292052)" : "text-white/78"}`} aria-hidden="true">
                {weekday(d).slice(0, 3)}
              </span>
            </li>
          );
        })}
      </ol>
      <p className="mt-3 text-[15px] text-white/90">{sentence}</p>
    </>
  );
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

function StatusWord({ s }: { s: AttendanceRecord["status"] }) {
  const m = s === "attention" ? { w: "Needs a look", c: "bg-(--ap-warn)" } : s === "no-shift" ? { w: "No shift", c: "bg-(--ap-faint)" } : { w: "Recorded", c: "bg-(--ap-ok)" };
  return (
    <span className="flex shrink-0 items-center gap-1.5 text-[14px] font-semibold text-(--ap-ink-2)">
      <span className={`size-2 rounded-full ${m.c}`} aria-hidden="true" />
      {m.w}
    </span>
  );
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

function RecentDays({ records }: { records: AttendanceRecord[] }) {
  const latest = [...records].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4);
  return (
    <section aria-labelledby="att-recent" className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <h2 id="att-recent" className="pt-h2">Recent days</h2>
        <Link href="/staff/attendance/history" className="pt-link">See all</Link>
      </div>
      <div className="pt-card overflow-hidden">
        {latest.map((r) => (
          <PtAttRow key={r.id} r={r} />
        ))}
      </div>
    </section>
  );
}

export function AttendancePhone() {
  const today = useTodayAttendance();
  const history = useAttendanceHistory();
  const day = useMemo(() => todayISO(), []);

  if (today.status === "loading") {
    return (
      <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-5 pt-2 min-[1000px]:grid min-[1000px]:grid-cols-[minmax(0,460px)_minmax(0,1fr)] min-[1000px]:items-start min-[1000px]:gap-x-8" aria-busy="true" aria-label="Loading attendance">
        <h1 className="sr-only">Attendance</h1>
        <Sk className="h-[400px] rounded-[26px]" />
        <Sk className="h-6 w-40" />
        <Sk className="h-[220px]" />
      </div>
    );
  }
  if (today.status === "error" || !today.data) {
    return (
      <div className="mx-auto w-full max-w-[760px] pt-2">
        <h1 className="sr-only">Attendance</h1>
        <StateCard
          icon={CircleAlert}
          title="We couldn't load attendance"
          text="Check your connection and try again. Nothing on your account has changed."
          action={
            <ActionPill variant="purple" compact className="w-full" onClick={today.retry}>
              Try again
            </ActionPill>
          }
        />
      </div>
    );
  }

  const t = today.data;
  const d = describe(t);
  const shift = t.shift;
  const records = history.data ?? [];
  const Icon = t.state === "checked-out" ? CircleCheck : t.state === "attention" ? CircleAlert : t.state === "checked-in" ? LogOut : LogIn;

  return (
    <div className="pt">
    <PtBackTop title={d.action === "out" ? "Clock out" : d.action === "in" ? "Clock in" : "Attendance"} href="/staff" />
    <div className="pt-body" style={{ gap: 18 }}>
      <h1 className="sr-only">Attendance</h1>
      {/* Prototype PT_ClockIn: the shift, the time now, and one big round scan button. */}
      <section aria-label="Clock in" className="flex flex-col items-center gap-3 py-4 text-center">
        <p className="text-[13.5px] font-bold text-(--ap-muted)">{shift ? `${bandOf(shift.startTime)} · ${shift.outlet}` : d.label}</p>
        <NowClock />
        <p className="text-[14px] text-(--ap-muted)">{parseDate(day).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}</p>
        {d.action ? (
          <button
            type="button"
            disabled={d.disabled}
            onClick={() => runClock(d.action, shift)}
            className="mt-5 flex size-[190px] flex-col items-center justify-center gap-1.5 rounded-full bg-(--ap-violet) text-white shadow-[0_0_0_14px_var(--ap-tint),0_0_0_15px_rgba(214,190,130,.55),0_26px_40px_-16px_#2c1f6e] transition-transform active:scale-[.97] disabled:opacity-55"
          >
            <ScanQr className="size-10" aria-hidden="true" />
            <b className="text-[18px] leading-tight">
              Scan to
              <br />
              {d.action === "in" ? "clock in" : "clock out"}
            </b>
          </button>
        ) : (
          <span className={`mt-5 flex size-[150px] items-center justify-center rounded-full ${t.state === "attention" ? "bg-(--ap-warn-bg,#f5ecd8) text-(--ap-warn,#7a5d1e)" : "bg-(--ap-tint) text-(--ap-violet)"}`}>
            <Icon className="size-12" aria-hidden="true" />
          </span>
        )}
        <p className="mt-5 max-w-[290px] text-[14px] leading-snug text-(--ap-ink-2)">
          {d.action === "in" && !d.disabled ? "Your manager shows a check-in code in the Beeliv Client app. Scan it there to clock in." : d.sub}
        </p>
        {t.state === "attention" ? (
          <ActionPill icon={CircleAlert} href="/staff/help" variant="purple" compact className="mt-1">
            Contact Beeliv
          </ActionPill>
        ) : null}
      </section>

      <section aria-label="This week" className={`${HERO_SURFACE} p-5`}>
        <HeroDeco />
        <HoursBars records={records} today={day} />
      </section>

      {history.status === "loading" ? (
        <Sk className="h-[220px]" />
      ) : history.status === "error" ? (
        <StateCard
          icon={CircleAlert}
          title="We couldn't load your recent days"
          text="Check your connection and try again."
          action={
            <ActionPill variant="purple" compact className="w-full" onClick={history.retry}>
              Try again
            </ActionPill>
          }
        />
      ) : records.length === 0 ? (
        <StateCard icon={History} title="No days recorded yet" text="Your check-ins and check-outs will be listed here after your first shift." />
      ) : (
        <RecentDays records={records} />
      )}
    </div>
    </div>
  );
}
