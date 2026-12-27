"use client";

/**
 * New staff Home on phones (Stage 3), in the same frame as the active Staff Home: avatar, greeting and bell on top,
 * then the violet hero (welcome, first day, role facts, "Continue onboarding"), "Needs you soon" for the most urgent
 * item, the "Getting started" steps as one card of rows, "Your first day" and "Meet your team". Same data and rules as
 * the desktop OnboardingJourney (ticks come only from the server; agreements live in account setup, never here).
 */
import Link from "next/link";
import { PtAvatar, PtBell, PtChip, PtIcon, useGreeting } from "@/components/talent-phone/kit";
import { useOwnPhoto } from "@/lib/staff/own-photo";
import { flowHref } from "@/lib/staff/onboarding-flow";
import { addDays, dueLabel, formatClock, longDate, parseDate, todayISO } from "@/lib/staff/format";
import type { OnboardingItem, StaffAssignment, StaffHome } from "@/lib/staff/types";

const ACTION = { agreement: "Review", profile: "Add details", document: "Upload" } as const;
const LINE = { agreement: "Read it, then accept to confirm.", profile: "Beeliv needs this on your record.", document: "Beeliv needs this from you." } as const;

const daysTo = (d: string) => Math.round((parseDate(d).getTime() - parseDate(todayISO()).getTime()) / 86_400_000);
const TICK = <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10" /></svg>;

function Hero({ a, next }: { a: StaffAssignment | null; next: OnboardingItem | undefined }) {
  const days = a ? daysTo(a.startDate) : null;
  const time = a?.firstDay?.time;
  const facts = a
    ? [
        { k: "Role", v: a.role },
        // Outlet only when it says something new (many clients have one outlet with the same name).
        ...(a.outlet.name.trim().toLowerCase() !== a.client.name.trim().toLowerCase() ? [{ k: "Outlet", v: a.outlet.name }] : []),
        { k: days !== null && days > 0 ? "Starts in" : "Starts", v: days === null ? "" : days > 1 ? `${days} days` : days === 1 ? "Tomorrow" : days === 0 ? "Today" : longDate(a.startDate) },
      ]
    : [];
  return (
    <section aria-label="Welcome" className="relative isolate flex flex-col overflow-hidden rounded-[26px] bg-[linear-gradient(180deg,#5a44bb,#4a35a6)] p-5 text-white shadow-[0_20px_36px_-20px_#4f3aa8]">
      <span aria-hidden="true" className="pointer-events-none absolute -top-[70px] -right-[60px] size-[220px] rounded-full border-[1.5px] border-white/14" />
      <span aria-hidden="true" className="pointer-events-none absolute -top-6 -right-4 size-[130px] rounded-full border-[1.5px] border-white/12" />
      <span className="relative text-[12.5px] font-bold tracking-[.06em] text-[#e9d7a6] uppercase">Welcome aboard</span>
      {/* The greeting above already has the name: the headline names the workplace, in gold, on its own line. */}
      <p className="pt-serif relative mt-2 text-[27px] leading-[1.12] tracking-[-.015em]">
        {a ? (
          <>
            <span className="block text-[18px] leading-snug tracking-normal text-white/85">You&rsquo;re joining</span>
            <span className="mt-0.5 block break-words text-[#e9d7a6]">{a.client.name}</span>
          </>
        ) : (
          "Welcome to Beeliv"
        )}
      </p>
      <p className="relative mt-1.5 text-[14px] text-white/75">
        {a ? `Your first day is ${longDate(a.startDate)}${time ? ` at ${formatClock(time)}` : ""}.` : "Beeliv will share your start date and outlet as soon as they are confirmed."}
      </p>
      {facts.length ? (
        <dl className="relative mt-4 rounded-2xl bg-white/10 px-3.5 py-1">
          {facts.map((f, i) => (
            <div key={f.k} className={`flex items-baseline gap-3 py-2 ${i ? "border-t border-white/12" : ""}`}>
              <dt className="flex-none text-[12.5px] font-semibold text-white/60">{f.k}</dt>
              <dd className="m-0 min-w-0 flex-1 text-right text-[14.5px] leading-snug font-bold">{f.v}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {next ? (
        <Link href={next.href ? flowHref(next.href) : "/staff"} className="relative mt-4 flex h-[50px] w-full items-center justify-center rounded-full bg-white text-[15.5px] font-bold text-[#4f3aa8]! active:scale-[.98]">
          Continue onboarding
        </Link>
      ) : null}
    </section>
  );
}

function Steps({ items, nextId, urgentId }: { items: OnboardingItem[]; nextId: string | undefined; urgentId?: string }) {
  const done = items.filter((i) => i.done).length;
  const pct = items.length ? done / items.length : 0;
  return (
    <section aria-label="Getting started" className="flex flex-col gap-2.5">
      <div className="flex items-end justify-between gap-3 px-1">
        <h2 className="pt-h2 m-0">Getting started</h2>
        <span className="text-[13.5px] font-bold text-(--pt-muted) tabular-nums">{done} of {items.length} done</span>
      </div>
      <span className="mx-1 block h-1.5 overflow-hidden rounded-full bg-(--pt-tint)" role="progressbar" aria-label="Onboarding progress" aria-valuenow={Math.round(pct * 100)} aria-valuemin={0} aria-valuemax={100}>
        <span className="block h-full rounded-full bg-(--pt-violet)" style={{ width: `${Math.round(pct * 100)}%` }} />
      </span>
      <div className="pt-card overflow-hidden">
        {items.map((it, n) => (
          <Link key={it.id} href={it.href ?? "/staff"} className="pt-row" aria-label={`${it.done ? "Review" : ACTION[it.kind]}: ${it.label}`}>
            <span className={`flex size-10 flex-none items-center justify-center rounded-[13px] text-[15px] font-bold ${it.done ? "bg-[#dcf1e4] text-[#1d6b3f]" : it.id === nextId ? "bg-(--pt-violet) text-white" : "bg-(--pt-tint) text-(--pt-violet)"}`}>
              {it.done ? TICK : n + 1}
            </span>
            <span className="min-w-0 flex-1">
              <span className="pt-nm">{it.label}</span>
              <span className={`pt-sub ${it.id === urgentId ? "font-semibold text-[#b4233c]!" : ""}`}>{it.done ? "Done" : it.dueDate ? dueLabel(it.dueDate) : (it.detail ?? LINE[it.kind])}</span>
            </span>
            {it.done ? <span className="flex-none text-[#a39ba6]">{PtIcon.chev(16)}</span> : it.id === urgentId ? <span className="pt-gbtn flex-none" style={{ height: 36, padding: "0 14px", fontSize: 13.5 }}>{ACTION[it.kind]}</span> : it.id === nextId ? <PtChip tone="in">Next</PtChip> : <span className="flex-none text-[#a39ba6]">{PtIcon.chev(16)}</span>}
          </Link>
        ))}
      </div>
    </section>
  );
}

function FirstDay({ a }: { a: StaffAssignment | null }) {
  const rows: [string, string][] = a
    ? [
        ["Date", longDate(a.startDate)],
        ...(a.firstDay?.time ? ([["Time", formatClock(a.firstDay.time)]] as [string, string][]) : []),
        ["Place", [a.outlet.name, a.outlet.location].filter(Boolean).join(", ")],
        ...(a.supervisor ? ([["Ask for", a.supervisor.name]] as [string, string][]) : []),
        ...(a.firstDay?.bring?.length ? ([["Bring", a.firstDay.bring.join(", ")]] as [string, string][]) : []),
      ]
    : [];
  return (
    <section aria-label="Your first day" className="flex flex-col gap-2.5">
      <h2 className="pt-h2 m-0 px-1">Your first day</h2>
      {a ? (
        <div className="pt-card overflow-hidden">
          {rows.map(([k, v]) => (
            <div key={k} className="pt-kv">
              <span>{k}</span>
              <b>{v}</b>
            </div>
          ))}
        </div>
      ) : (
        <p className="pt-card m-0 p-4 text-[14.5px] text-(--pt-muted)">Beeliv will share the date, time and place as soon as your placement is confirmed.</p>
      )}
    </section>
  );
}

function Team({ a }: { a: StaffAssignment | null }) {
  const people = [a?.supervisor ? { ...a.supervisor, key: "sup", help: false } : null, a?.beelivContact ? { ...a.beelivContact, key: "beeliv", help: true } : null].filter((p): p is NonNullable<typeof p> => !!p);
  if (!people.length) return null;
  return (
    <section aria-label="Meet your team" className="flex flex-col gap-2.5">
      <h2 className="pt-h2 m-0 px-1">Meet your team</h2>
      <div className="pt-card overflow-hidden">
        {people.map((p) => {
          const inner = (
            <>
              <span className={`flex size-10 flex-none items-center justify-center rounded-full text-[14px] font-bold ${p.help ? "bg-[#f5ecd8] text-[#7a5d1e]" : "bg-(--pt-tint) text-(--pt-violet)"}`} aria-hidden="true">
                {p.name.replace(/^(mr|mrs|ms|dr)\.?\s+/i, "").split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase()}
              </span>
              <span className="min-w-0 flex-1">
                <span className="pt-nm">{p.name}</span>
                <span className="pt-sub">{p.title ?? (p.help ? "Beeliv" : "")}</span>
              </span>
              {p.help ? <span className="flex-none text-[14px] font-bold text-(--pt-violet)">Get help</span> : null}
            </>
          );
          return p.help ? <Link key={p.key} href="/staff/help" className="pt-row">{inner}</Link> : <div key={p.key} className="pt-row">{inner}</div>;
        })}
      </div>
    </section>
  );
}

export function PtOnboardingHome({ home }: { home: StaffHome }) {
  const greet = useGreeting();
  const p = home.profile;
  const own = useOwnPhoto(); // the photo just chosen shows here at once, same as Profile and the header
  const name = (p.preferredName || p.firstName).trim();
  const items = (home.onboarding ?? []).filter((i) => i.kind !== "agreement");
  const next = items.find((i) => !i.done);
  const soon = addDays(todayISO(), 3);
  const urgent = items.filter((i) => !i.done && i.dueDate && i.dueDate <= soon && i.id !== next?.id).sort((x, y) => (x.dueDate as string).localeCompare(y.dueDate as string))[0];
  const a = home.assignment;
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
      <div className="pt-body" style={{ gap: 18 }}>
        <Hero a={a} next={next} />
        {items.length && next ? <Steps items={items} nextId={next.id} urgentId={urgent?.id} /> : null}
        <FirstDay a={a} />
        <Team a={a} />
      </div>
    </div>
  );
}
