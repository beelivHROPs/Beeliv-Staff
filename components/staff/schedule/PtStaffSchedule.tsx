"use client";

/**
 * Staff Schedule on phones (Stage 3, design sheet PT_Schedule): title + month, a Mon-Sun day strip with a dot on
 * days that have a shift, the picked day's shifts, then "Coming up". Real schedule data only; the status chip comes
 * from the backend status (Today / Changed / Cancelled / Done). Desktop keeps ScheduleDesktop unchanged.
 */
import Link from "next/link";
import { useMemo, useState } from "react";
import { PtBell, PtChip, PtIcon, type PtTone } from "@/components/talent-phone/kit";
import { addDays, formatClock, parseDate, todayISO } from "@/lib/staff/format";
import { useSchedule } from "@/lib/staff/hooks";
import type { Shift } from "@/lib/staff/types";
import { ErrorPanel } from "../ErrorPanel";

const clockIcon = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="8" />
    <path d="M12 8v4l3 2" />
  </svg>
);

const monday = (d: string) => addDays(d, -((parseDate(d).getDay() + 6) % 7));
const dow = (d: string) => parseDate(d).toLocaleDateString("en-GB", { weekday: "short" }).toUpperCase();
const dayLabel = (d: string) => parseDate(d).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
const band = (t: string) => {
  const h = Number(t.slice(0, 2));
  return h < 12 ? "Morning shift" : h < 17 ? "Afternoon shift" : "Evening shift";
};
function place(s: Shift): string {
  const c = s.client.trim();
  const o = s.outlet.trim();
  if (o.toLowerCase().startsWith(c.toLowerCase())) return o.slice(c.length).replace(/^[\s,\-–·:]+/, "") || o;
  return o;
}
const sub = (s: Shift) => `${formatClock(s.startTime)} to ${formatClock(s.endTime)} · ${place(s)}`;

function chipOf(s: Shift, today: string): { tone: PtTone; label: string } | null {
  if (s.status === "cancelled") return { tone: "ro", label: "Cancelled" };
  if (s.status === "updated") return { tone: "wn", label: "Changed" };
  if (s.status === "completed") return { tone: "ok", label: "Done" };
  if (s.date === today) return { tone: "in", label: "Today" };
  return null;
}

function ShiftRow({ s, today, title }: { s: Shift; today: string; title: string }) {
  const chip = chipOf(s, today);
  const tint = s.date === today && s.status !== "cancelled" ? "bg-[#f1eefa] text-[#4f3aa8]" : s.status === "updated" ? "bg-[#f5ecd8] text-[#7a5d1e]" : "bg-[#efecf1] text-[#4a434c]";
  return (
    <Link href={`/staff/schedule/${s.id}`} className="pt-row">
      <span className={`flex size-10 flex-none items-center justify-center rounded-[13px] ${tint}`}>{s.date === today ? clockIcon : PtIcon.cal(20)}</span>
      <span className="min-w-0 flex-1">
        <span className="pt-nm">{title}</span>
        <span className="pt-sub">{sub(s)}</span>
      </span>
      {chip ? <PtChip tone={chip.tone}>{chip.label}</PtChip> : <span className="text-(--pt-muted)">{PtIcon.chev(16)}</span>}
    </Link>
  );
}

export function PtStaffSchedule() {
  const today = todayISO();
  const range = useMemo(() => ({ from: addDays(monday(today), -91), to: addDays(today, 90) }), [today]);
  const { data, status, retry } = useSchedule(range);
  const shifts = useMemo(() => [...(data ?? [])].sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime)), [data]);
  const [week, setWeek] = useState(() => monday(today));
  const [picked, setPicked] = useState(today);
  const days = Array.from({ length: 7 }, (_, i) => addDays(week, i));
  const selected = days.includes(picked) ? picked : days[0];
  const month = parseDate(selected).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
  const has = (d: string) => shifts.some((s) => s.date === d && s.status !== "cancelled");
  const dayShifts = shifts.filter((s) => s.date === selected);
  const coming = shifts.filter((s) => s.date > selected && s.date >= today && s.status !== "cancelled").slice(0, 6);
  const go = (n: -1 | 1) => {
    const w = addDays(week, 7 * n);
    setWeek(w);
    setPicked(w <= today && today <= addDays(w, 6) ? today : w);
  };

  return (
    <div className="pt">
      <div className="pt-top">
        <div className="min-w-0 flex-1">
          <h1 className="pt-h1">Schedule</h1>
          <span className="mt-[3px] block text-[13.5px] text-(--pt-muted)">{month}</span>
        </div>
        <button type="button" className="pt-rb" aria-label="Previous week" onClick={() => go(-1)}>{PtIcon.back(18)}</button>
        <button type="button" className="pt-rb" aria-label="Next week" onClick={() => go(1)}>{PtIcon.chev(18)}</button>
        <PtBell />
      </div>
      <div className="pt-body" style={{ gap: 14 }}>
        {status === "error" ? (
          <ErrorPanel title="We couldn't load your schedule" retry={retry} />
        ) : (
          <>
            <div className="flex gap-1.5" role="tablist" aria-label="Days">
              {days.map((d) => {
                const on = d === selected;
                return (
                  <button
                    key={d}
                    type="button"
                    role="tab"
                    aria-selected={on}
                    onClick={() => setPicked(d)}
                    className={`flex-1 rounded-2xl py-2 text-center ${on ? "bg-[#4f3aa8] text-white shadow-[0_10px_20px_-10px_#2c1f6e]" : "bg-white text-(--pt-ink) shadow-[0_1px_2px_rgba(28,18,40,.05),0_8px_16px_-12px_rgba(28,18,40,.25)]"}`}
                  >
                    <span className="block text-[11px] font-bold opacity-80">{dow(d)}</span>
                    <b className="block text-[17px]">{parseDate(d).getDate()}</b>
                    {has(d) ? <span className={`mx-auto mt-1 block size-[5px] rounded-full ${on ? "bg-[#e9d7a6]" : "bg-[#4f3aa8]"}`} aria-hidden="true" /> : <span className="block h-[9px]" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>

            {status === "loading" ? (
              <div className="pt-card h-[72px] animate-pulse" aria-busy="true" aria-label="Loading your schedule" />
            ) : (
              <>
                <section className="flex flex-col gap-1.5">
                  <h2 className="pt-h2">{dayLabel(selected)}</h2>
                  {dayShifts.length ? (
                    <div className="pt-card overflow-hidden">
                      {dayShifts.map((s) => (
                        <ShiftRow key={s.id} s={s} today={today} title={band(s.startTime)} />
                      ))}
                    </div>
                  ) : (
                    <p className="pt-card px-4 py-5 text-center text-[14.5px] text-(--pt-muted)">No shift this day.</p>
                  )}
                </section>
                {coming.length ? (
                  <section className="flex flex-col gap-1.5">
                    <h2 className="pt-h2">Coming up</h2>
                    <div className="pt-card overflow-hidden">
                      {coming.map((s) => (
                        <ShiftRow key={s.id} s={s} today={today} title={dayLabel(s.date)} />
                      ))}
                    </div>
                  </section>
                ) : null}
                <p className="m-0 px-1 text-[13px] leading-[1.45] text-(--pt-muted)">Tap a shift to see where and when you work. Tap a day above to see that day.</p>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
