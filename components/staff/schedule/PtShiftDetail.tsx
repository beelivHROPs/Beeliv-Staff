"use client";

/**
 * Shift detail on phones (Stage 3, design sheet PT_ShiftDetail): back bar "Shift", a violet ticket (gold eyebrow,
 * serif start time, date, role and outlet, dashed tear line, clock-in action), a facts card, then Directions.
 * Only real fields are shown: the sheet's Supervisor and Break rows are left out because the schedule has no such data.
 */
import Link from "next/link";
import { useMemo } from "react";
import { PtBackTop, PtIcon } from "@/components/talent-phone/kit";
import { addDays, formatClock, parseDate, todayISO } from "@/lib/staff/format";
import { useSchedule } from "@/lib/staff/hooks";
import type { Shift } from "@/lib/staff/types";
import { ErrorPanel } from "../ErrorPanel";

const dayLabel = (d: string) => parseDate(d).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
const EYEBROW: Record<Shift["status"], string> = { scheduled: "Your shift", updated: "Changed shift", cancelled: "Cancelled shift", completed: "Finished shift" };

export function PtShiftDetail({ shiftId }: { shiftId: string }) {
  const today = todayISO();
  const range = useMemo(() => ({ from: addDays(today, -60), to: addDays(today, 90) }), [today]);
  const { data, status, retry } = useSchedule(range);
  const s: Shift | null = data?.find((x) => x.id === shiftId) ?? null;

  return (
    <div className="pt">
      <PtBackTop title="Shift" href="/staff/schedule" />
      <div className="pt-body" style={{ gap: 14 }}>
        {status === "loading" ? (
          <div className="h-[200px] animate-pulse rounded-[24px] bg-[#ece8f8]" aria-busy="true" aria-label="Loading shift" />
        ) : status === "error" ? (
          <ErrorPanel title="We couldn't load this shift" retry={retry} />
        ) : !s ? (
          <div className="pt-card flex flex-col items-center gap-2 px-5 py-8 text-center">
            <b className="text-[17px]">Shift not found</b>
            <p className="text-[14.5px] text-(--pt-muted)">It isn&apos;t part of your schedule any more.</p>
            <Link href="/staff/schedule" className="pt-link mt-1">Back to Schedule</Link>
          </div>
        ) : (
          <Detail s={s} today={today} />
        )}
      </div>
    </div>
  );
}

function Detail({ s, today }: { s: Shift; today: string }) {
  const isToday = s.date === today;
  const eyebrow = s.status === "scheduled" ? (isToday ? "Today's shift" : s.date > today ? "Your next shift" : "Past shift") : EYEBROW[s.status];
  const canClock = isToday && (s.status === "scheduled" || s.status === "updated");
  const note = s.status === "updated" ? "Check the new time and details." : s.status === "cancelled" ? "This shift has been cancelled." : s.status === "completed" ? "This shift is done." : isToday ? "Clock in at the outlet when you arrive." : `Starts ${dayLabel(s.date)}`;
  const facts: [string, string][] = [
    ["Ends", formatClock(s.endTime)],
    ["Outlet", s.outlet.toLowerCase().startsWith(s.client.toLowerCase()) ? s.outlet : `${s.client}, ${s.outlet}`],
    ["Role", s.role],
    ["Section", s.section],
  ];
  return (
    <>
      <div className="relative overflow-hidden rounded-[24px] bg-[#4f3aa8] text-white shadow-[0_20px_36px_-20px_#2c1f6e]">
        <div className="relative px-[18px] pt-[18px] pb-4">
          <span aria-hidden="true" className="absolute -top-[46px] -right-[46px] size-[160px] rounded-full border-[1.5px] border-[rgba(214,190,130,.55)]" />
          <span aria-hidden="true" className="absolute top-[26px] -right-2 size-[84px] rounded-full bg-[rgba(214,190,130,.14)]" />
          <p className="relative flex items-center gap-[7px] text-[11.5px] font-bold tracking-[.08em] text-[#e9d7a6] uppercase">
            {PtIcon.cal(14)}
            {eyebrow}
          </p>
          <div className="relative mt-2 flex items-end gap-3">
            <b className="font-[Lora,serif] text-[34px] leading-none font-semibold">{formatClock(s.startTime)}</b>
            <span className="pb-1 text-[14px] opacity-85">{dayLabel(s.date)}</span>
          </div>
          <p className="relative mt-1.5 text-[14.5px] opacity-92">
            {s.role} · {s.outlet}
          </p>
        </div>
        <div className="relative mx-[18px] h-0 border-t-2 border-dashed border-white/28" aria-hidden="true">
          <span className="absolute top-1/2 -left-[29px] size-[22px] -translate-y-1/2 rounded-full bg-(--pt-bg)" />
          <span className="absolute top-1/2 -right-[29px] size-[22px] -translate-y-1/2 rounded-full bg-(--pt-bg)" />
        </div>
        <div className="flex items-center gap-2.5 px-[18px] pt-3 pb-4">
          <span className="flex-1 text-[13px] opacity-85">{note}</span>
          {canClock ? (
            <Link href="/staff/attendance" className="inline-flex h-[42px] items-center rounded-full bg-white px-[18px] text-[14.5px] font-bold text-[#4f3aa8]">
              Clock in
            </Link>
          ) : null}
        </div>
      </div>

      <div className="pt-card">
        {facts
          .filter(([, v]) => v)
          .map(([k, v]) => (
            <div key={k} className="pt-kv">
              <span>{k}</span>
              <b>{v}</b>
            </div>
          ))}
      </div>

      {s.notes ? (
        <section className="flex flex-col gap-1.5">
          <h2 className="pt-h2">Instructions</h2>
          <p className="pt-card px-4 py-3.5 text-[14.5px] leading-relaxed text-(--pt-ink-2)">{s.notes}</p>
        </section>
      ) : null}

      {s.agenda.length ? (
        <section className="flex flex-col gap-1.5">
          <h2 className="pt-h2">During the shift</h2>
          <div className="pt-card overflow-hidden">
            {s.agenda.map((e, i) => (
              <div key={i} className="pt-kv">
                <span>{formatClock(e.time)}</span>
                <b>{e.label}{e.detail ? <span className="block text-[13px] font-normal text-(--pt-muted)">{e.detail}</span> : null}</b>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {s.location ? (
        <div className="pt-card overflow-hidden">
          <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${s.outlet}, ${s.location}`)}`} target="_blank" rel="noreferrer" className="pt-row">
            <span className="flex size-10 flex-none items-center justify-center rounded-[13px] bg-[#e0edf7] text-[#1f5f8b]">{PtIcon.pin(20)}</span>
            <span className="min-w-0 flex-1">
              <span className="pt-nm">Directions</span>
              <span className="pt-sub">{s.location}</span>
            </span>
            <span className="text-(--pt-muted)">{PtIcon.chev(16)}</span>
          </a>
        </div>
      ) : null}
    </>
  );
}
