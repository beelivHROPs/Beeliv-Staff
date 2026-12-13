"use client";

/**
 * Staff Home on desktop (1000px and up): calm and short, only what matters today.
 * Left: the Today hero (the one strong colour block) and the next few shifts.
 * Right: the single most urgent item (only when something is owed), the hours card and a compact leave card.
 * Everything else lives on its own page (attendance, news, assignment, documents, SOPs, help).
 * Every value comes from the existing hooks and home snapshot. Phones keep HomeMobile.
 */
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { ChevronRight, CircleAlert, FileText, Upload } from "@/components/applicant/icons";
import { addDays, displayName, formatClock, greetingForNow, longDate, parseDate, timeAgo, todayISO, weekday } from "@/lib/staff/format";
import { useSchedule } from "@/lib/staff/hooks";
import type { Shift, ShiftStatus, StaffHome } from "@/lib/staff/types";
import { Dot, Panel, Ring, Sk } from "../kit";
import { LeaveStatusChip, rangeLabel } from "../leave/leave-meta";
import { useRange } from "./HomeMobile";
import { runClock } from "./HomeHero";
import { ScanQr } from "../icons";
import { useStaffFormQueue } from "../forms/FormPrompt";

const ROW = "flex items-center gap-3.5 py-3 first:pt-0 last:pb-0";

function SeeAll({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="inline-flex h-11 items-center gap-1 text-[14px] font-bold whitespace-nowrap text-(--ap-violet) focus-visible:ring-2 focus-visible:ring-(--ap-violet) focus-visible:outline-none">
      {children} <ChevronRight className="size-4" aria-hidden="true" />
    </Link>
  );
}

const SHIFT_DOT: Record<ShiftStatus, { tone: "ok" | "warn" | "info" | "mute" | "rose"; word: string }> = {
  scheduled: { tone: "info", word: "Scheduled" },
  updated: { tone: "warn", word: "Updated" },
  cancelled: { tone: "rose", word: "Cancelled" },
  completed: { tone: "ok", word: "Done" },
};

/** A day tile (weekday over day number). */
function DayTile({ date }: { date: string }) {
  const d = longDate(date).split(" ");
  return (
    <span className="flex size-12 shrink-0 flex-col items-center justify-center rounded-[14px] bg-(--ap-tint) leading-none text-(--ap-violet)" aria-hidden="true">
      <span className="text-[12px] font-semibold uppercase">{d[0]}</span>
      <b className="mt-0.5 text-[18px] tabular-nums">{d[1]}</b>
    </span>
  );
}

function Upcoming({ shifts, limit = 4 }: { shifts: Shift[]; limit?: number }) {
  const today = todayISO();
  const next = shifts.filter((s) => s.date > today).slice(0, limit);
  return (
    <Panel title="Upcoming shifts" aside={<SeeAll href="/staff/schedule">View schedule</SeeAll>}>
      {next.length === 0 ? (
        <p className="text-[16px] text-(--ap-muted)">Nothing else is scheduled yet.</p>
      ) : (
        <ul className="divide-y divide-(--ap-line-2)">
          {next.map((s) => {
            const st = SHIFT_DOT[s.status];
            return (
              <li key={s.id}>
                <Link href={`/staff/schedule/${s.id}`} className={`${ROW} rounded-xl focus-visible:ring-2 focus-visible:ring-(--ap-violet) focus-visible:outline-none`}>
                  <DayTile date={s.date} />
                  <span className="min-w-0 flex-1 leading-snug">
                    <b className="block text-[16px] text-(--ap-ink) tabular-nums">
                      {formatClock(s.startTime)} – {formatClock(s.endTime)}
                    </b>
                    <span className="block truncate text-[14px] text-(--ap-muted)">
                      {s.section} · {s.outlet}
                    </span>
                  </span>
                  <Dot tone={st.tone}>{st.word}</Dot>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

/* ---------- Prototype DK_SHome (lead 2026-12-13: the desktop prototype is the design) ---------- */

const CARD = "rounded-[20px] border border-(--ap-line) bg-(--ap-surface,#fff)";
const EYEBROW = "text-[12px] font-extrabold tracking-[.1em] uppercase";

function hoursOf(s: Shift): number {
  const [h1, m1] = s.startTime.split(":").map(Number);
  const [h2, m2] = s.endTime.split(":").map(Number);
  let mins = h2 * 60 + m2 - (h1 * 60 + m1);
  if (mins <= 0) mins += 24 * 60;
  return mins / 60;
}
const fmtH = (h: number) => (Number.isInteger(h) ? String(h) : h.toFixed(1));

/** "Starts in 1 h 20 min" for a shift later today (null once it has started). */
function startsIn(shift: Shift, now: number): string | null {
  const start = Date.parse(`${shift.date}T${shift.startTime.slice(0, 5)}:00+01:00`);
  const mins = Math.round((start - now) / 60_000);
  if (!Number.isFinite(mins) || mins <= 0 || mins > 12 * 60) return null;
  const h = Math.floor(mins / 60), m = mins % 60;
  return `Starts in ${h ? `${h} h ` : ""}${m ? `${m} min` : ""}`.trim();
}

function DeskToday({ home }: { home: StaffHome }) {
  const { today, assignment } = home;
  const shift = today.shift;
  const [now] = useState(() => Date.now());
  const next = home.upcoming.find((s) => s.date > todayISO());
  const dateLabel = parseDate(todayISO()).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
  const has = !!(assignment && shift && today.state !== "no-shift");
  const chip = has && shift ? (today.state === "checked-in" ? "On shift" : today.state === "checked-out" ? "Done for today" : today.state === "attention" ? "Needs a look" : startsIn(shift, now)) : null;
  const clock = today.state === "ready" ? "in" : today.state === "checked-in" ? "out" : null;
  const pill = "inline-flex h-12 items-center gap-2.5 rounded-full bg-white px-5 text-[15px] font-extrabold text-[#4f3aa8] transition-transform active:scale-[.98]";
  return (
    <section aria-label="Today" className="relative isolate overflow-hidden rounded-[26px] bg-[#5a44bb] px-[30px] py-7 text-white shadow-[0_20px_36px_-22px_#4f3aa8]">
      <span aria-hidden="true" className="pointer-events-none absolute -top-24 -right-16 size-[260px] rounded-full border-[1.5px] border-white/16" />
      <div className="flex items-start justify-between gap-4">
        <p className={`${EYEBROW} text-[#e9d7a6]`}>Today · {dateLabel}</p>
        {chip ? <span className="rounded-full bg-white/14 px-3 py-1 text-[13px] font-extrabold">{chip}</span> : null}
      </div>
      {has && shift ? (
        <>
          <p className="mt-4 text-[34px] leading-tight font-bold tabular-nums">
            {formatClock(shift.startTime)} – {formatClock(shift.endTime)}
          </p>
          <p className="mt-1 text-[15px] text-white/80">{[shift.role, shift.section, `${shift.client}${shift.outlet && shift.outlet !== shift.client ? `, ${shift.outlet.replace(new RegExp(`^${shift.client}[,\\s]*`, "i"), "")}` : ""}`].filter(Boolean).join(" · ")}</p>
          <div className="mt-5 flex flex-wrap items-center gap-4">
            {clock ? (
              <button type="button" onClick={() => runClock(clock, shift)} className={pill}>
                {clock === "in" ? "Clock in on your phone" : "Clock out on your phone"}
                <ScanQr className="size-[18px]" aria-hidden="true" />
              </button>
            ) : today.state === "attention" ? (
              <Link href="/staff/attendance" className={pill}>
                View attendance
              </Link>
            ) : null}
            <Link href={`/staff/schedule/${shift.id}`} className="inline-flex h-11 items-center gap-1 text-[15px] font-extrabold text-white!">
              View shift <ChevronRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </>
      ) : (
        <>
          <p className="mt-4 text-[34px] leading-tight font-bold">{assignment ? "Day off" : "No assignment yet"}</p>
          <p className="mt-1 text-[15px] text-white/80">
            {!assignment ? "Beeliv will let you know as soon as one is confirmed." : next ? `Next shift ${longDate(next.date)}, ${formatClock(next.startTime)}` : "Nothing is scheduled yet."}
          </p>
          {next ? (
            <Link href={`/staff/schedule/${next.id}`} className={`${pill} mt-5`}>
              View next shift
            </Link>
          ) : null}
        </>
      )}
    </section>
  );
}

function DeskNeedsYou({ home }: { home: StaffHome }) {
  const first = home.requiredActions.find((a) => a.kind !== "sop" && a.kind !== "training") ?? home.requiredActions[0];
  const form = useStaffFormQueue().waiting[0];
  const more = Math.max(0, home.requiredActions.length - 1);
  const item = first
    ? { title: first.title, href: first.href, button: first.actionLabel, due: first.dueDate ? `Due ${parseDate(first.dueDate).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}` : null, doc: first.kind === "document" || first.kind === "document-request" }
    : form
      ? { title: form.title, href: `/staff/forms/${form.id}`, button: "Start", due: null, doc: false }
      : null;
  if (!item) return null;
  const Icon = item.doc ? Upload : CircleAlert;
  return (
    <section aria-label="Needs you" className="flex items-center gap-4 rounded-[20px] bg-[#f8edc9] px-5 py-4">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-[13px] bg-white text-[#7a5d1e] shadow-[0_2px_6px_rgba(28,18,40,.08)]">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1 leading-snug">
        <p className={`${EYEBROW} text-[#7a5d1e]`}>Needs you{more > 0 ? ` · ${more} more after this` : ""}</p>
        <b className="block truncate text-[16px] text-(--ap-ink)">{item.title}</b>
        {item.due ? <span className="text-[13.5px] text-(--ap-ink-2)">{item.due}</span> : null}
      </div>
      <Link href={item.href} className="inline-flex h-12 shrink-0 items-center gap-2.5 rounded-full bg-[#4f3aa8] pr-2 pl-5 text-[15px] font-extrabold text-white!">
        {item.button}
        <span className="flex size-8 items-center justify-center rounded-full bg-white/18">
          <Icon className="size-4" aria-hidden="true" />
        </span>
      </Link>
    </section>
  );
}

/** Your hours, with the same Week / Month switch as the phone Home (lead 2026-12-13). */
function DeskHours({ shifts, r }: { shifts: Shift[]; r: ReturnType<typeof useRange> }) {
  const [mode, setMode] = useState<"week" | "month">("week");
  const bars = useMemo(() => {
    const live = (from: string, to: string) => shifts.filter((s) => s.status !== "cancelled" && s.date >= from && s.date <= to);
    if (mode === "week")
      return Array.from({ length: 7 }, (_, i) => {
        const d = addDays(r.monday, i);
        return { key: d, label: weekday(d).slice(0, 3), hrs: live(d, d).reduce((n, s) => n + hoursOf(s), 0), now: d === r.today, past: d < r.today };
      });
    const out: { key: string; label: string; hrs: number; now: boolean; past: boolean }[] = [];
    let mon = addDays(r.monthStart, -((parseDate(r.monthStart).getDay() + 6) % 7));
    let n = 1;
    while (mon <= r.monthEnd) {
      const end = addDays(mon, 6);
      const from = mon < r.monthStart ? r.monthStart : mon;
      const to = end > r.monthEnd ? r.monthEnd : end;
      out.push({ key: mon, label: `Wk ${n}`, hrs: live(from, to).reduce((x, s) => x + hoursOf(s), 0), now: r.today >= mon && r.today <= end, past: end < r.today });
      mon = addDays(mon, 7);
      n += 1;
    }
    return out;
  }, [mode, shifts, r]);
  const [from, to] = mode === "week" ? [r.monday, r.sunday] : [r.monthStart, r.monthEnd];
  const live = shifts.filter((s) => s.status !== "cancelled" && s.date >= from && s.date <= to);
  const planned = live.reduce((n, s) => n + hoursOf(s), 0);
  const done = live.filter((s) => s.date < r.today || s.status === "completed").reduce((n, s) => n + hoursOf(s), 0);
  const max = Math.max(1, ...bars.map((b) => b.hrs));
  return (
    <section aria-labelledby="dk-hours" className={`${CARD} p-6`}>
      <div className="flex items-center justify-between gap-3">
        <h2 id="dk-hours" className="text-[17px] font-bold text-(--ap-ink)">Your hours</h2>
        <div className="flex rounded-full bg-(--ap-tint-soft,#f4f1fb) p-[3px]" role="group" aria-label="Show">
          {(["week", "month"] as const).map((m) => (
            <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} className={`h-[30px] rounded-full px-3.5 text-[13px] font-bold ${mode === m ? "bg-[#2c1f6e] text-white" : "text-(--ap-ink-2)"}`}>
              {m === "week" ? "Week" : "Month"}
            </button>
          ))}
        </div>
      </div>
      <p className="mt-3 tabular-nums">
        <b className="text-[30px] leading-none text-(--ap-ink)">{fmtH(done)}</b>
        <span className="ml-1.5 text-[14px] text-(--ap-muted)">
          of {fmtH(planned)} hrs · {live.length} {live.length === 1 ? "shift" : "shifts"} {mode === "week" ? "this week" : "this month"}
        </span>
      </p>
      <ol className={`mt-5 grid gap-2 ${mode === "week" ? "grid-cols-7" : "grid-cols-5"}`} aria-label={mode === "week" ? "Hours for each day this week" : "Hours for each week this month"}>
        {bars.map((b) => (
          <li key={b.key} className="flex flex-col items-center gap-2" aria-label={`${b.label}: ${b.hrs ? `${fmtH(b.hrs)} hours` : "no shift"}`}>
            <span className="flex h-[64px] w-full items-end justify-center" aria-hidden="true">
              <span className={`block w-full max-w-[26px] rounded-full ${b.now ? "bg-[#4f3aa8]" : b.hrs ? (b.past ? "bg-[#c9c0ec]" : "bg-[#e2dcf6]") : "bg-(--ap-line)"}`} style={{ height: b.hrs ? Math.max(18, Math.round((b.hrs / max) * 64)) : 6 }} />
            </span>
            <span className={`text-[12.5px] ${b.now ? "font-extrabold text-(--ap-ink)" : "font-semibold text-(--ap-muted)"}`} aria-hidden="true">
              {b.label}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function LeaveCard({ home }: { home: StaffHome }) {
  const s = home.leaveSummary;
  const next = home.leave.find((l) => (l.status === "approved" || l.status === "pending") && l.endDate >= todayISO()) ?? null;
  const total = s ? s.remaining + s.used : 0;
  return (
    <Panel title="Leave" aside={<SeeAll href="/staff/leave">View all</SeeAll>}>
      <div className="flex items-center gap-4">
        {s ? (
          <Ring value={total ? s.remaining / total : 0} size={84} stroke={7} label={`${s.remaining} of ${total} ${s.unit} left`}>
            <span className="text-center leading-none">
              <b className="block text-[22px] text-(--ap-ink) tabular-nums">{s.remaining}</b>
              <span className="text-[11px] font-semibold text-(--ap-muted)">{s.unit} left</span>
            </span>
          </Ring>
        ) : null}
        <div className="min-w-0 flex-1 leading-snug">
          {next ? (
            <>
              <span className="block text-[13px] text-(--ap-muted)">Next time off</span>
              <b className="block text-[16px] text-(--ap-ink) tabular-nums">
                {rangeLabel(next)} · {next.type}
              </b>
              <span className="mt-1 block">
                <LeaveStatusChip status={next.status} />
              </span>
            </>
          ) : (
            <span className="text-[14px] text-(--ap-muted)">No time off booked</span>
          )}
        </div>
      </div>
    </Panel>
  );
}

function CompanyNews({ home }: { home: StaffHome }) {
  const items = home.announcements.slice(0, 3);
  if (items.length === 0) return null;
  return (
    <section aria-labelledby="dk-news" className={`${CARD} overflow-hidden`}>
      <div className="flex items-center justify-between px-6 pt-5 pb-2">
        <h2 id="dk-news" className="text-[17px] font-bold text-(--ap-ink)">Company news</h2>
        <SeeAll href="/staff/notifications">All</SeeAll>
      </div>
      <ul className="m-0 list-none p-0">
        {items.map((a) => (
          <li key={a.id} className="flex items-center gap-3.5 border-t border-(--ap-line-2) px-6 py-3.5">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-(--ap-tint) text-(--ap-violet)">
              <FileText className="size-[18px]" aria-hidden="true" />
            </span>
            <span className="min-w-0 leading-snug">
              <b className="block truncate text-[15px] text-(--ap-ink)">{a.title}</b>
              <span className="text-[13px] text-(--ap-muted)">{timeAgo(a.publishedAt)}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function HomeDesktopSkeleton() {
  return (
    <div className="mx-auto hidden w-full max-w-[1120px] gap-6 pt-2 min-[1000px]:grid min-[1000px]:grid-cols-[minmax(0,1fr)_380px]" aria-hidden="true">
      <div className="col-span-2 flex flex-col gap-2">
        <Sk className="h-4 w-32" />
        <Sk className="h-9 w-56" />
      </div>
      <div className="flex flex-col gap-5">
        <Sk className="h-[300px] rounded-[26px]" />
        <Sk className="h-[330px]" />
      </div>
      <div className="flex flex-col gap-5">
        <Sk className="h-[250px] rounded-[26px]" />
        <Sk className="h-[130px]" />
      </div>
    </div>
  );
}

export function HomeDesktop({ home }: { home: StaffHome }) {
  const r = useRange();
  const { data } = useSchedule({ from: r.from, to: r.to });
  const shifts = useMemo(() => data ?? [], [data]);
  const name = displayName(home.profile).split(" ")[0];
  return (
    <div className="mx-auto w-full max-w-[1120px] gap-6 pt-2 pb-2 min-[1000px]:grid min-[1000px]:grid-cols-[minmax(0,1fr)_380px] min-[1000px]:items-start">
      <header className="min-[1000px]:col-span-2">
        <p className="text-[14px] text-(--ap-muted)">{greetingForNow().replace(",", "")}</p>
        <h1 className="text-[32px] leading-tight font-bold text-(--ap-ink)">{name}</h1>
      </header>
      <div className="flex min-w-0 flex-col gap-5">
        <DeskToday home={home} />
        <DeskNeedsYou home={home} />
        <Upcoming shifts={home.upcoming} />
      </div>
      <div className="flex min-w-0 flex-col gap-5">
        <DeskHours shifts={shifts} r={r} />
        <LeaveCard home={home} />
        <CompanyNews home={home} />
      </div>
    </div>
  );
}
