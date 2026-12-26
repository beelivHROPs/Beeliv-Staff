"use client";

/**
 * Staff Home on phones, built from the approved phone prototype (design sheet, PT_SHome; lead 2026-12-13: "the
 * prototype designs, not the existing design"). Same real data as before: today's shift, what needs you, this week's
 * hours, what to read, leave and documents. Desktop keeps its own Home (HomeDesktop) unchanged.
 */
import Link from "next/link";
import { useMemo, useState } from "react";
import { ChevronRight, ExternalLink, FileText, Sun, Video } from "@/components/applicant/icons";
import { addDays, formatClock, formatDateTimeClock, longDate, parseDate, todayISO, weekday } from "@/lib/staff/format";
import { useSchedule, useSopLibrary, useTraining } from "@/lib/staff/hooks";
import { sopMeta, sopStatus } from "@/lib/staff/sops/derive";
import type { Shift, StaffHome } from "@/lib/staff/types";
import { BookOpen } from "../icons";
import { runClock } from "./HomeHero";
import { useRange } from "./HomeMobile";
import { useStaffFormQueue } from "../forms/FormPrompt";
import { PtAvatar, PtBell, PtIcon, useGreeting } from "@/components/talent-phone/kit";
import { useOwnPhoto } from "@/lib/staff/own-photo";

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

const EYEBROW = "text-[11.5px] font-extrabold tracking-[.08em] uppercase";

/* ---------- Today (lead 2026-12-24, option C: staff violet card, curved rings, serif time, shift facts) ---------- */

function WhitePill({ children, onClick, href }: { children: React.ReactNode; onClick?: () => void; href?: string }) {
  const cls = "flex h-[50px] w-full items-center justify-center rounded-full bg-white text-[15.5px] font-bold text-[#4f3aa8]! transition-transform active:scale-[.98]";
  return href ? (
    <Link href={href} className={cls}>
      {children}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={cls}>
      {children}
    </button>
  );
}

/** "10:00 AM" -> "10 AM"; keeps minutes when they matter ("9:30 AM"). */
const clock = (t: string) => formatClock(t).replace(":00 ", " ");
function inWords(ms: number): string {
  const m = Math.max(0, Math.round(ms / 60_000));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h}h ${r}m` : `${h}h`;
}
const atTime = (iso: string, hhmm: string) => new Date(`${iso}T${hhmm.length === 5 ? `${hhmm}:00` : hhmm}`).getTime();

export function PhoneToday({ home }: { home: StaffHome }) {
  const { today, assignment } = home;
  const shift = today.shift;
  const [now] = useState(() => Date.now());
  const next = home.upcoming.find((s) => s.date > todayISO());

  let status = "Day off";
  let dot = "bg-white/60";
  let big = "Day off";
  let detail: string | null = next ? `Next shift ${longDate(next.date)}, ${clock(next.startTime)}` : "Nothing is scheduled yet.";
  let facts: { k: string; v: string }[] = [];
  let caption: string | null = null;
  let action: React.ReactNode = next ? <WhitePill href={`/staff/schedule/${next.id}`}>View next shift</WhitePill> : null;
  let progress: number | null = null;

  if (!assignment) {
    status = "Welcome";
    big = "No assignment yet";
    detail = "Beeliv will tell you as soon as one is confirmed.";
    action = null;
  } else if (shift && today.state !== "no-shift") {
    const hrs = hoursOf(shift);
    const start = atTime(shift.date, shift.startTime);
    const end = start + hrs * 3_600_000;
    big = `${clock(shift.startTime)} – ${clock(shift.endTime)}`;
    detail = `${shift.role} · ${placeOnly(shift.client, shift.outlet) === shift.outlet ? shift.outlet : `${shift.client}, ${placeOnly(shift.client, shift.outlet)}`}`;
    facts = [
      { k: "Hours", v: `${fmtH(hrs)}h` },
      { k: shift.section ? "Section" : "Shift", v: shift.section || bandOf(shift.startTime).replace(" shift", "") },
      start > now ? { k: "Starts in", v: inWords(start - now) } : { k: "Ends", v: clock(shift.endTime) },
    ];
    const view = <WhitePill href={`/staff/schedule/${shift.id}`}>View shift</WhitePill>;
    switch (today.state) {
      case "ready":
        status = "Ready to clock in";
        dot = "bg-[#5fd48a]";
        caption = "Scan the code on your manager's phone.";
        action = <WhitePill onClick={() => runClock("in", shift)}>Scan to clock in</WhitePill>;
        break;
      case "upcoming":
        status = `Later today · ${bandOf(shift.startTime)}`;
        dot = "bg-[#e9d7a6]";
        caption = "Clock-in opens 2 hours before you start.";
        action = view;
        break;
      case "checked-in": {
        status = "On shift";
        dot = "bg-[#5fd48a]";
        const inAt = today.checkedInAt ? new Date(today.checkedInAt).getTime() : now;
        progress = Math.min(1, Math.max(0.04, (now - inAt) / (hrs * 3_600_000)));
        facts[2] = { k: "Time left", v: inWords(end - now) };
        caption = today.checkedInAt ? `Clocked in at ${formatDateTimeClock(today.checkedInAt)}` : null;
        action = <WhitePill onClick={() => runClock("out", shift)}>Scan to clock out</WhitePill>;
        break;
      }
      case "checked-out":
        status = "Done for today";
        dot = "bg-white/60";
        progress = 1;
        if (today.checkedOutAt) facts[2] = { k: "Clocked out", v: formatDateTimeClock(today.checkedOutAt) };
        caption = "Thank you for today.";
        action = view;
        break;
      case "attention":
        status = "Needs a look";
        dot = "bg-[#f2b84b]";
        caption = today.attentionReason ?? "Your attendance needs a quick look.";
        action = <WhitePill href="/staff/attendance">View attendance</WhitePill>;
        break;
    }
  }

  return (
    <section aria-label="Today" className="relative isolate flex flex-col overflow-hidden rounded-[26px] bg-[linear-gradient(180deg,#5a44bb,#4a35a6)] px-5 pt-5 pb-5 text-white shadow-[0_20px_36px_-20px_#4f3aa8]">
      <span aria-hidden="true" className="pointer-events-none absolute -top-[70px] -right-[60px] size-[220px] rounded-full border-[1.5px] border-white/14" />
      <span aria-hidden="true" className="pointer-events-none absolute -top-6 -right-4 size-[130px] rounded-full border-[1.5px] border-white/12" />
      <span className="relative inline-flex items-center gap-1.5 text-[12.5px] font-bold text-white/85">
        <i className={`size-[7px] rounded-full ${dot}`} aria-hidden="true" />
        {status}
      </span>
      <p className="pt-serif relative mt-2 text-[34px] leading-[1.05] tracking-[-.025em] whitespace-nowrap max-[380px]:text-[29px]">{big}</p>
      {detail ? <p className="relative mt-1.5 truncate text-[14px] text-white/72">{detail}</p> : null}
      {facts.length ? (
        <dl className="relative mt-4 grid grid-cols-[.75fr_1.5fr_1fr] rounded-2xl bg-white/10 py-2.5">
          {facts.map((f, i) => (
            <div key={f.k} className={`min-w-0 px-3 ${i ? "border-l border-white/15" : ""}`}>
              <dt className="text-[11.5px] font-semibold text-white/60">{f.k}</dt>
              <dd className="mt-0.5 truncate text-[14.5px] font-bold tabular-nums">{f.v}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {progress !== null ? (
        <span className="relative mt-3.5 block h-1.5 overflow-hidden rounded-full bg-white/15" role="progressbar" aria-label="Shift progress" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100}>
          <span className="block h-full rounded-full bg-[#e9d7a6]" style={{ width: `${Math.round(progress * 100)}%` }} />
        </span>
      ) : null}
      {action ? <div className="relative mt-4">{action}</div> : null}
      {caption ? <p className="relative mt-2.5 text-center text-[12.5px] text-white/65">{caption}</p> : null}
    </section>
  );
}

/* ---------- Needs you (lead 2026-12-25: option B checklist, in the SOP-card peach) ---------- */

const shortDate = (iso: string) => parseDate(iso).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

/**
 * "Needs you" (design sheet PT_SHome): ONE card with a gold edge. The most urgent item is drawn as the sheet draws it
 * (sand tile, small "NEEDS YOU" label, title, due line, outlined action); anything else that needs the person sits
 * under it as quiet rows in the same card, so nothing is hidden and there is no second card style.
 */
function PhoneNeedsYou({ home }: { home: StaffHome }) {
  const lib = useSopLibrary();
  const unread = (lib.data ?? []).filter((s) => sopStatus(s) === "new");
  const forms = useStaffFormQueue().waiting;
  const today = todayISO();
  type Item = { key: string; title: string; href: string; line: string; late: boolean; action: string; icon: React.ReactNode };
  const iconFor = (kind: string) => (kind === "document" ? PtIcon.upload(20) : kind === "sop" ? PtIcon.doc(20) : PtIcon.pen(20));
  const items: Item[] = [
    ...home.requiredActions.map((x) => ({
      key: x.id ?? `${x.kind}-${x.title}`,
      title: x.title,
      href: x.href,
      line: x.dueDate ? (x.dueDate < today ? `Was due ${shortDate(x.dueDate)}` : `Due before ${shortDate(x.dueDate)}`) : "Beeliv needs this from you",
      late: !!x.dueDate && x.dueDate <= today,
      action: x.actionLabel,
      icon: iconFor(x.kind),
    })),
    ...forms.map((f) => ({ key: `form-${f.id}`, title: f.title, href: `/staff/forms/${f.id}`, line: "Form to complete", late: false, action: "Start", icon: PtIcon.pen(20) })),
    ...(unread.length && !home.requiredActions.some((x) => x.kind === "sop")
      ? [{ key: "sops", title: unread.length === 1 ? unread[0].title : `${unread.length} new SOPs to read`, href: "/staff/sops-training", line: "New to read", late: false, action: "Read", icon: PtIcon.doc(20) }]
      : []),
  ];
  const [all, setAll] = useState(false);
  if (items.length === 0) return null;
  // Late first, then the rest in their order. Three rows show; the rest open with "See all".
  const sorted = [...items.filter((i) => i.late), ...items.filter((i) => !i.late)];
  const late = sorted.filter((i) => i.late).length;
  const shown = all ? sorted : sorted.slice(0, 3);
  return (
    <section aria-label={`Needs you, ${items.length}`} className="flex flex-col gap-2.5 rounded-[26px] bg-[#fde7dc] p-4 shadow-[0_1px_2px_rgba(28,18,40,.05),0_14px_28px_-18px_rgba(138,59,18,.30)]">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="pt-serif m-0 text-[20px] font-semibold">Needs you</h2>
        <span className="text-[13px] text-[#625a64]">
          <b className="text-[#8a3b12]">{sorted.length} {sorted.length === 1 ? "thing" : "things"}</b>
          {late ? <span className="text-[#b4233c]"> · {late} late</span> : null}
        </span>
      </div>
      <div className="pt-card overflow-hidden">
        {shown.map((it, i) => (
          <Link key={it.key} href={it.href} className={`flex items-center gap-3 px-4 py-3 text-(--pt-ink) ${i ? "border-t border-(--pt-line)" : ""}`}>
            <span className={`flex size-10 flex-none items-center justify-center rounded-[13px] text-[15px] font-extrabold ${it.late ? "bg-[#ffe1e5] text-[#b4233c]" : "bg-[#fdf1ea] text-[#8a3b12]"}`}>{it.late ? "!" : it.icon}</span>
            <span className="min-w-0 flex-1">
              <b className="block text-[15px] leading-snug">{it.title}</b>
              <span className={`block truncate text-[13px] ${it.late ? "font-semibold text-[#b4233c]" : "text-(--pt-muted)"}`}>{it.line}</span>
            </span>
            <span className="pt-gbtn flex-none" style={{ height: 36, padding: "0 14px", fontSize: 13.5 }}>{it.action}</span>
          </Link>
        ))}
      </div>
      {sorted.length > 3 ? (
        <button type="button" onClick={() => setAll((v) => !v)} className="border-0 bg-transparent py-1 text-center text-[14px] font-bold text-[#8a3b12]">
          {all ? "Show less" : `See all ${items.length}`}
        </button>
      ) : null}
    </section>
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
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0 flex-1">
          <p className={`${EYEBROW} text-[#8a8494]`}>{mode === "week" ? "This week" : "This month"}</p>
          <p className="mt-1 truncate whitespace-nowrap tabular-nums">
            <b className="text-[30px] leading-none">{fmtH(done)}h</b>
            <span className="text-[14px] text-(--ap-muted)"> of {fmtH(planned)} planned</span>
          </p>
        </div>
        <div className="flex flex-none items-center rounded-full bg-white p-[3px]" role="group" aria-label="Show">
          {(["week", "month"] as const).map((m) => (
            <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} className={`flex h-[30px] items-center rounded-full px-3.5 text-[13px] font-bold whitespace-nowrap ${mode === m ? "bg-[#2c1f6e] text-white" : "text-(--ap-ink-2)"}`}>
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

/* ---------- Read and learn (lead 2026-12-24: up to three plain rows) ---------- */

function PhoneLearn() {
  const lib = useSopLibrary();
  const training = useTraining();
  const rows = [
    ...(lib.data ?? []).map((s) => {
      const st = sopStatus(s);
      return { key: s.id, title: s.title, href: `/staff/sops-training/${s.id}`, meta: sopMeta(s), tag: st === "new" ? "New" : st === "sign-off" ? "Sign off" : null, icon: (s.kind === "video" ? Video : s.kind === "page" ? ExternalLink : FileText) as IconT, order: st === "read" ? 3 : st === "sign-off" ? 0 : 1 };
    }),
    ...(training.data ?? []).map((t) => ({ key: t.id, title: t.training.title, href: `/staff/sops-training/${t.id}`, meta: `Training${t.training.durationMinutes ? ` · ${t.training.durationMinutes} min` : ""}`, tag: null as string | null, icon: BookOpen as IconT, order: t.status === "completed" ? 3 : 2 })),
  ].sort((a, b) => a.order - b.order);
  if (rows.length === 0) return null;
  return (
    <section aria-labelledby="ph-learn" className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <h2 id="ph-learn" className="pt-h2">Read and learn</h2>
        <Link href="/staff/sops-training" className="pt-link">All</Link>
      </div>
      <div className="pt-card overflow-hidden">
        {rows.slice(0, 3).map((t) => (
          <Link key={t.key} href={t.href} className="pt-row">
            <span className="flex size-10 flex-none items-center justify-center rounded-[13px] bg-[#ece8f8] text-[#4f3aa8]">
              <t.icon className="size-5" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="pt-nm">{t.title}</span>
              <span className="pt-sub">{t.meta}</span>
            </span>
            {t.tag ? <span className="pt-chip in"><i aria-hidden="true" />{t.tag}</span> : <ChevronRight className="size-4 text-(--ap-muted)" aria-hidden="true" />}
          </Link>
        ))}
      </div>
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
  const own = useOwnPhoto(); // the photo just chosen shows here at once, same as Profile and the header
  const name = (p.preferredName || p.firstName).trim();
  return (
    <div className="pt">
      <h1 className="sr-only">Home</h1>
      <header className="pt-top">
        <Link href="/staff/profile" aria-label="Your profile" className="flex-none"><PtAvatar size={48} src={own ?? p.avatarUrl ?? null} /></Link>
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
      <PhoneTiles home={home} />
      <PhoneLearn />
    </div>
  );
}
