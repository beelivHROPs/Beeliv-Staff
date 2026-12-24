"use client";

/**
 * Staff Home on phones, built from the approved phone prototype (design sheet, PT_SHome; lead 2026-12-13: "the
 * prototype designs, not the existing design"). Same real data as before: today's shift, what needs you, this week's
 * hours, what to read, leave and documents. Desktop keeps its own Home (HomeDesktop) unchanged.
 */
import Link from "next/link";
import { useMemo, useState } from "react";
import { Calendar, ChevronRight, CircleAlert, Clock3, ExternalLink, FileText, MapPin, Sun, Upload, Video } from "@/components/applicant/icons";
import { addDays, formatClock, formatDateTimeClock, longDate, parseDate, todayISO, weekday } from "@/lib/staff/format";
import { useSchedule, useSopLibrary, useTraining } from "@/lib/staff/hooks";
import { sopMeta, sopStatus } from "@/lib/staff/sops/derive";
import type { Shift, StaffHome } from "@/lib/staff/types";
import { BookOpen, ScanQr } from "../icons";
import { Ring } from "../kit";
import { runClock } from "./HomeHero";
import { useRange } from "./HomeMobile";
import { useStaffFormQueue } from "../forms/FormPrompt";
import { PtAvatar, PtBell, useGreeting } from "@/components/talent-phone/kit";

type IconT = typeof FileText;

function hoursOf(s: Shift): number {
  const [h1, m1] = s.startTime.split(":").map(Number);
  const [h2, m2] = s.endTime.split(":").map(Number);
  let mins = h2 * 60 + m2 - (h1 * 60 + m1);
  if (mins <= 0) mins += 24 * 60; // overnight
  return mins / 60;
}
const fmtH = (h: number) => (Number.isInteger(h) ? String(h) : h.toFixed(1));
const bandOf = (start: string) => {
  const h = Number(start.slice(0, 2));
  return h < 12 ? "Morning shift" : h < 17 ? "Afternoon shift" : "Evening shift";
};
/** Outlet names often start with the client ("Kalina, Abuja"): drop that prefix so the client shows once. */
function placeOnly(client: string, outlet: string): string {
  const o = outlet.trim();
  if (o.toLowerCase().startsWith(client.trim().toLowerCase())) {
    const rest = o.slice(client.trim().length).replace(/^[\s,\-–·:]+/, "");
    if (rest) return rest;
  }
  return o;
}

const CARD = "rounded-[20px] bg-(--ap-surface,#fff) shadow-[0_1px_2px_rgba(28,18,40,.05),0_12px_26px_-14px_rgba(28,18,40,.20)]";
const EYEBROW = "text-[11.5px] font-extrabold tracking-[.08em] uppercase";

/* ---------- Today (PT_SHome: plum card, gold eyebrow, hours ring, outlet block, white pill) ---------- */

function WhitePill({ icon: I, children, onClick, href }: { icon: IconT; children: React.ReactNode; onClick?: () => void; href?: string }) {
  const cls = "relative flex h-[50px] w-full items-center justify-center gap-2 rounded-full bg-white text-[15.5px] font-extrabold text-[#4f3aa8] transition-transform active:scale-[.98]";
  const inner = (
    <>
      <I className="size-[18px]" aria-hidden="true" />
      {children}
    </>
  );
  return href ? (
    <Link href={href} className={cls}>
      {inner}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={cls}>
      {inner}
    </button>
  );
}

export function PhoneToday({ home }: { home: StaffHome }) {
  const { today, assignment } = home;
  const shift = today.shift;
  const [mountedAt] = useState(() => Date.now());
  const next = home.upcoming.find((s) => s.date > todayISO());

  let eyebrow = "Today";
  let big = "Day off";
  let detail: string | null = next ? `Next shift ${longDate(next.date)}, ${formatClock(next.startTime)}` : "Nothing is scheduled yet.";
  let caption: string | null = null;
  let action: React.ReactNode = next ? (
    <WhitePill icon={Calendar} href={`/staff/schedule/${next.id}`}>
      View next shift
    </WhitePill>
  ) : null;
  let ring = 0;
  let ringText: React.ReactNode = <Sun className="size-5" aria-hidden="true" />;
  let ringLabel = "Day off";
  let place: { name: string; where: string } | null = assignment ? { name: assignment.client.name, where: placeOnly(assignment.client.name, assignment.outlet.name) } : null;

  if (!assignment) {
    big = "No assignment yet";
    detail = "Beeliv will let you know as soon as one is confirmed.";
    action = null;
  } else if (shift && today.state !== "no-shift") {
    const hrs = hoursOf(shift);
    big = `${formatClock(shift.startTime)} – ${formatClock(shift.endTime)}`;
    eyebrow = `Today · ${bandOf(shift.startTime)}`;
    detail = `${shift.role} · ${fmtH(hrs)} hours`;
    place = { name: shift.client, where: `${placeOnly(shift.client, shift.outlet)}${shift.section ? ` · ${shift.section}` : ""}` };
    ringText = <b className="text-[15px] leading-none tabular-nums">{fmtH(hrs)}h</b>;
    ringLabel = `${fmtH(hrs)} hour shift`;
    const view = (
      <WhitePill icon={Clock3} href={`/staff/schedule/${shift.id}`}>
        View shift
      </WhitePill>
    );
    switch (today.state) {
      case "ready":
        caption = "Scan the code on your manager's phone at the outlet";
        action = (
          <WhitePill icon={ScanQr} onClick={() => runClock("in", shift)}>
            Scan to clock in
          </WhitePill>
        );
        break;
      case "upcoming":
        eyebrow = `Later today · ${bandOf(shift.startTime)}`;
        caption = "Clock-in opens 2 hours before you start";
        action = view;
        break;
      case "checked-in": {
        eyebrow = "On shift";
        caption = today.checkedInAt ? `Clocked in at ${formatDateTimeClock(today.checkedInAt)}` : null;
        const start = today.checkedInAt ? new Date(today.checkedInAt).getTime() : mountedAt;
        ring = Math.min(1, Math.max(0.04, (mountedAt - start) / (hrs * 3_600_000)));
        action = (
          <WhitePill icon={ScanQr} onClick={() => runClock("out", shift)}>
            Scan to clock out
          </WhitePill>
        );
        break;
      }
      case "checked-out":
        eyebrow = "Done for today";
        caption = today.checkedOutAt ? `Clocked out at ${formatDateTimeClock(today.checkedOutAt)}. Thank you.` : "Thank you for today.";
        ring = 1;
        action = view;
        break;
      case "attention":
        eyebrow = "Needs a look";
        caption = today.attentionReason ?? "Your attendance needs a quick look.";
        action = (
          <WhitePill icon={CircleAlert} href="/staff/attendance">
            View attendance
          </WhitePill>
        );
        break;
    }
  }

  return (
    <section aria-label="Today" className="relative isolate flex flex-col gap-4 overflow-hidden rounded-[26px] bg-[#5a44bb] p-5 text-white shadow-[0_20px_36px_-20px_#4f3aa8]">
      <span aria-hidden="true" className="pointer-events-none absolute -top-[60px] -right-[50px] size-[200px] rounded-full border-[1.5px] border-white/14" />
      <span aria-hidden="true" className="pointer-events-none absolute -top-5 -right-2.5 size-[120px] rounded-full border-[1.5px] border-white/12" />
      <div className="relative flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className={`${EYEBROW} text-[#e9d7a6]`}>{eyebrow}</p>
          <p className="mt-1.5 text-[24px] leading-[1.15] font-bold whitespace-nowrap tabular-nums max-[380px]:text-[21px]">{big}</p>
          {detail ? <p className="mt-1 text-[13.5px] text-white/72">{detail}</p> : null}
        </div>
        <Ring value={ring} size={64} stroke={6} track="rgba(255,255,255,.14)" arc="#e9d7a6" label={ringLabel}>
          {ringText}
        </Ring>
      </div>
      {place ? (
        <p className="relative flex items-center gap-2.5 rounded-2xl bg-white/12 px-3 py-2.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white text-[15px] font-extrabold text-[#4f3aa8]" aria-hidden="true">
            {place.name.slice(0, 1)}
          </span>
          <span className="min-w-0 leading-tight">
            <b className="block truncate text-[14.5px]">{place.name}</b>
            <span className="mt-0.5 flex items-center gap-1 text-[12.5px] text-white/72">
              <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{place.where}</span>
            </span>
          </span>
        </p>
      ) : null}
      {action}
      {caption ? <p className="-mt-2 text-center text-[12.5px] text-white/65">{caption}</p> : null}
    </section>
  );
}

/* ---------- Needs you (PT_SHome: white card, gold edge, small outline button) ---------- */

function PhoneNeedsYou({ home }: { home: StaffHome }) {
  const lib = useSopLibrary();
  const unread = (lib.data ?? []).filter((s) => sopStatus(s) === "new");
  const first = home.requiredActions.find((a) => a.kind !== "sop" && a.kind !== "training") ?? home.requiredActions[0];
  // A form waiting (after "Later" on the pop-up) shows here when nothing else is owed.
  const form = useStaffFormQueue().waiting[0];
  let title: string, href: string, button: string, due: string | null = null;
  const more = Math.max(0, home.requiredActions.length - 1);
  if (first) {
    title = first.title;
    href = first.href;
    button = first.actionLabel;
    due = first.dueDate ? `Due before ${parseDate(first.dueDate).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}` : null;
  } else if (form) {
    title = form.title;
    href = `/staff/forms/${form.id}`;
    button = "Start";
  } else if (unread.length) {
    title = unread.length === 1 ? `Read: ${unread[0].title}` : `${unread.length} new SOPs to read`;
    href = "/staff/sops-training";
    button = "Open";
  } else return null;
  const doc = first?.kind === "document" || first?.kind === "document-request";
  const Icon = doc ? Upload : CircleAlert;
  return (
    <Link href={href} className={`${CARD} flex items-center gap-3 px-4 py-3.5 text-(--ap-ink) shadow-[inset_4px_0_0_#c9a24a,0_1px_2px_rgba(28,18,40,.05),0_10px_22px_-14px_rgba(28,18,40,.22)]`}>
      <span className="flex size-10 shrink-0 items-center justify-center rounded-[13px] bg-[#f5ecd8] text-[#7a5d1e]">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className={`${EYEBROW} text-[#7a5d1e]`}>Needs you{more > 0 ? ` · ${more} more` : ""}</span>
        <b className="mt-0.5 block text-[15px] leading-snug">{title}</b>
        {due ? <span className="text-[13px] text-(--ap-muted)">{due}</span> : null}
      </span>
      <span className="inline-flex h-9 shrink-0 items-center rounded-full border border-(--ap-line) bg-(--ap-surface,#fff) px-3.5 text-[13.5px] font-bold">{button}</span>
    </Link>
  );
}

/* ---------- This week (PT_SHome: lavender card, big hours of planned, Week/Month, bars) ---------- */

function PhoneWeek({ shifts, r }: { shifts: Shift[]; r: ReturnType<typeof useRange> }) {
  const [mode, setMode] = useState<"week" | "month">("week");
  const { today } = r;
  const bars = useMemo(() => {
    if (mode === "week")
      return Array.from({ length: 7 }, (_, i) => {
        const d = addDays(r.monday, i);
        const hrs = shifts.filter((s) => s.date === d && s.status !== "cancelled").reduce((n, s) => n + hoursOf(s), 0);
        return { key: d, label: weekday(d).slice(0, 1), hrs, now: d === today, past: d < today };
      });
    const out: { key: string; label: string; hrs: number; now: boolean; past: boolean }[] = [];
    let mon = addDays(r.monthStart, -((parseDate(r.monthStart).getDay() + 6) % 7));
    let n = 1;
    while (mon <= r.monthEnd) {
      const end = addDays(mon, 6);
      const hrs = shifts.filter((s) => s.date >= mon && s.date <= end && s.date >= r.monthStart && s.date <= r.monthEnd && s.status !== "cancelled").reduce((a, s) => a + hoursOf(s), 0);
      out.push({ key: mon, label: `W${n}`, hrs, now: today >= mon && today <= end, past: end < today });
      mon = addDays(mon, 7);
      n += 1;
    }
    return out;
  }, [mode, shifts, r, today]);
  const inScope = shifts.filter((s) => s.status !== "cancelled" && (mode === "week" ? s.date >= r.monday && s.date <= r.sunday : s.date >= r.monthStart && s.date <= r.monthEnd));
  const planned = inScope.reduce((n, s) => n + hoursOf(s), 0);
  const done = inScope.filter((s) => s.date < today || s.status === "completed").reduce((n, s) => n + hoursOf(s), 0);
  const max = Math.max(1, ...bars.map((b) => b.hrs));
  return (
    <section aria-label="Your hours" className="flex flex-col gap-3.5 rounded-[20px] bg-[#ece8f8] p-[18px] text-(--ap-ink) shadow-[0_1px_2px_rgba(28,18,40,.05),0_12px_26px_-14px_rgba(28,18,40,.20)]">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className={`${EYEBROW} text-[#8a8494]`}>{mode === "week" ? "This week" : "This month"}</p>
          <p className="mt-1 tabular-nums">
            <b className="text-[30px] leading-none">{fmtH(done)}h</b>
            <span className="text-[14px] text-(--ap-muted)"> of {fmtH(planned)} planned</span>
          </p>
        </div>
        <div className="flex rounded-full bg-white p-[3px]" role="group" aria-label="Show">
          {(["week", "month"] as const).map((m) => (
            <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} className={`h-[30px] rounded-full px-3.5 text-[13px] font-bold ${mode === m ? "bg-[#2c1f6e] text-white" : "text-(--ap-ink-2)"}`}>
              {m === "week" ? "Week" : "Month"}
            </button>
          ))}
        </div>
      </div>
      <ol className="flex h-[74px] items-end gap-2" aria-label="Hours for each day">
        {bars.map((b) => (
          <li key={b.key} className="flex flex-1 flex-col items-center justify-end gap-1.5" aria-label={`${b.label}: ${b.hrs ? `${fmtH(b.hrs)} hours` : "no shift"}`}>
            <span className={`block w-full max-w-[26px] rounded-lg ${b.now ? "bg-[#4f3aa8]" : b.hrs && b.past ? "bg-[#b9b0dd]" : "bg-white"}`} style={{ height: b.hrs ? Math.max(14, Math.round((b.hrs / max) * 58)) : 6 }} aria-hidden="true" />
            <span className={`text-[11.5px] ${b.now ? "font-extrabold text-[#4f3aa8]" : "font-semibold text-[#8a8494]"}`} aria-hidden="true">
              {b.label}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/* ---------- Read and learn (PT_SHome: sideways white cards with a tinted picture box) ---------- */

const TINT = { blue: "bg-[#e0edf7] text-[#1f5f8b]", peach: "bg-[#fde7dc] text-[#8a3b12]", green: "bg-[#dcf1e4] text-[#1d6b3f]", gold: "bg-[#f5ecd8] text-[#7a5d1e]" } as const;

function PhoneLearn() {
  const lib = useSopLibrary();
  const training = useTraining();
  const tiles = [
    ...(lib.data ?? []).map((s) => {
      const st = sopStatus(s);
      return {
        key: s.id, title: s.title, href: `/staff/sops-training/${s.id}`,
        meta: `${sopMeta(s)}${st === "new" ? " · New" : st === "sign-off" ? " · Sign off" : ""}`,
        icon: (s.kind === "video" ? Video : s.kind === "page" ? ExternalLink : FileText) as IconT,
        tint: (s.kind === "video" ? "peach" : "blue") as keyof typeof TINT,
        order: st === "read" ? 3 : st === "sign-off" ? 0 : 1,
      };
    }),
    ...(training.data ?? []).map((t) => ({
      key: t.id, title: t.training.title, href: `/staff/sops-training/${t.id}`,
      meta: `Training${t.training.durationMinutes ? ` · ${t.training.durationMinutes} min` : ""}`,
      icon: BookOpen as IconT, tint: "green" as keyof typeof TINT, order: t.status === "completed" ? 3 : 2,
    })),
  ].sort((a, b) => a.order - b.order);
  if (tiles.length === 0) return null;
  return (
    <section aria-labelledby="ph-learn" className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <h2 id="ph-learn" className="pt-h2">Read and learn</h2>
        <Link href="/staff/sops-training" className="pt-link">
          All
        </Link>
      </div>
      <ul className="-mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pt-0.5 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {tiles.slice(0, 6).map((t) => (
          <li key={t.key} className="w-[62%] shrink-0 snap-start">
            <Link href={t.href} className={`${CARD} flex flex-col gap-2.5 p-3.5 text-(--ap-ink)`}>
              <span className={`flex h-[70px] items-center justify-center rounded-[14px] ${TINT[t.tint]}`}>
                <t.icon className="size-7" aria-hidden="true" />
              </span>
              <b className="line-clamp-2 text-[14.5px] leading-[1.3]">{t.title}</b>
              <span className="-mt-1.5 truncate text-[12.5px] text-(--ap-muted)">{t.meta}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ---------- Leave and documents (PT_SHome: two tinted tiles) ---------- */

function PhoneTiles({ home }: { home: StaffHome }) {
  const owing = home.requiredActions.filter((a) => a.kind === "document" || a.kind === "document-request").length;
  const leave = home.leaveSummary;
  const tiles = [
    { href: "/staff/leave", bg: "bg-[#f5ecd8]", fg: "text-[#7a5d1e]", icon: Sun as IconT, big: leave ? String(leave.remaining) : "–", label: leave ? `Leave ${leave.unit} left` : "Leave" },
    owing > 0
      ? { href: "/staff/documents", bg: "bg-[#ffe1e5]", fg: "text-[#8a0f1e]", icon: FileText as IconT, big: String(owing), label: owing === 1 ? "Document to upload" : "Documents to upload" }
      : { href: "/staff/documents", bg: "bg-[#dcf1e4]", fg: "text-[#1d6b3f]", icon: FileText as IconT, big: "All set", label: "Documents" },
  ];
  return (
    <div className="grid grid-cols-2 gap-3">
      {tiles.map((t) => (
        <Link key={t.href} href={t.href} className={`flex min-h-[112px] flex-col justify-between rounded-[22px] p-3.5 text-(--ap-ink) ${t.bg}`}>
          <span className={`flex size-9 items-center justify-center rounded-xl bg-white shadow-[0_2px_6px_rgba(28,18,40,.08)] ${t.fg}`}>
            <t.icon className="size-[18px]" aria-hidden="true" />
          </span>
          <span>
            <b className="block text-[26px] leading-none tabular-nums">{t.big}</b>
            <span className="mt-1.5 flex items-center justify-between gap-1 text-[13.5px] font-semibold text-(--ap-ink-2)">
              {t.label}
              <ChevronRight className="size-[15px] shrink-0" aria-hidden="true" />
            </span>
          </span>
        </Link>
      ))}
    </div>
  );
}

/** Stage 3 phone frame (sheet PT_SHome): photo, greeting, serif full name, bell; then the Home cards below. */
export function PtStaffHome({ home }: { home: StaffHome }) {
  const greet = useGreeting();
  const p = home.profile;
  const name = `${p.preferredName || p.firstName} ${p.lastName}`.trim();
  return (
    <div className="pt">
      <h1 className="sr-only">Home</h1>
      <header className="pt-top">
        <Link href="/staff/profile" aria-label="Your profile" className="flex-none"><PtAvatar size={48} src={p.avatarUrl ?? null} /></Link>
        <div className="min-w-0 flex-1">
          <span className="block text-[13.5px] text-(--pt-muted)">{greet}</span>
          <span className="pt-serif block truncate text-[25px] leading-[1.15] tracking-[-.01em]">{name || "Welcome"}</span>
        </div>
        <PtBell />
      </header>
      <div className="pt-body" style={{ gap: 14 }}>
        <PhoneHome home={home} />
      </div>
    </div>
  );
}

/** The phone Home, in the prototype's order: Today, Needs you, This week, Read and learn, Leave and documents. */
export function PhoneHome({ home }: { home: StaffHome }) {
  const r = useRange();
  const { data } = useSchedule({ from: r.from, to: r.to });
  const shifts = useMemo(() => data ?? [], [data]);
  return (
    <div className="flex flex-col gap-3.5 pt-1 pb-2">
      <PhoneToday home={home} />
      <PhoneNeedsYou home={home} />
      <PhoneWeek shifts={shifts} r={r} />
      <PhoneLearn />
      <PhoneTiles home={home} />
    </div>
  );
}
