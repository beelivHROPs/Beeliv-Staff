"use client";

import { PtBackTop, PtChip, PtIcon, type PtTone } from "@/components/talent-phone/kit";
import type { AssignmentStatus, StaffAssignment } from "@/lib/staff/types";
import { fullDate } from "../schedule/parts";

/**
 * Phone "My assignment" (artifact PT_Assignment): outlet card, the plain facts,
 * directions (artifact rows only). Only fields the
 * backend sends are shown: there is no pay or shift-pattern field, so those rows
 * from the sheet are left out rather than faked.
 */

const STATUS: Record<AssignmentStatus, { label: string; tone: PtTone }> = {
  active: { label: "Active", tone: "ok" },
  upcoming: { label: "Starts soon", tone: "in" },
  paused: { label: "Paused", tone: "wn" },
  ended: { label: "Ended", tone: "mu" },
};

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p.slice(0, 1).toUpperCase())
    .join("");

export function PtAssignment({ a }: { a: StaffAssignment | null }) {
  return (
    <div className="pt">
      <PtBackTop title="My assignment" href="/staff/more" />
      <div className="pt-body" style={{ gap: 14 }}>
        {a ? <Current a={a} /> : <Empty />}
      </div>
    </div>
  );
}

function Empty() {
  return (
    <div className="pt-card flex flex-col items-center px-6 py-9 text-center">
      <span className="mb-3 flex size-14 items-center justify-center rounded-[18px] bg-[#e6e0f6] text-[#4f3aa8]">{PtIcon.bag(26)}</span>
      <p className="pt-serif text-[20px] font-semibold text-[#1c1228]">No assignment yet</p>
      <p className="mt-1.5 text-[14.5px] leading-relaxed text-[#6f6878]">When Beeliv confirms where you&apos;ll work, your outlet, role and start date show here.</p>
    </div>
  );
}

function Current({ a }: { a: StaffAssignment }) {
  const st = STATUS[a.status];
  const area = a.outlet.location || a.client.name;
  const mapQ = encodeURIComponent([a.outlet.name, a.outlet.location].filter(Boolean).join(", "));
  return (
    <>
      <div className="pt-card flex items-center gap-3.5 p-4">
        <span className="flex size-14 flex-none items-center justify-center rounded-[18px] bg-[#f5ecd8] text-[18px] font-bold text-[#3f2c55]" aria-hidden="true">
          {initials(a.outlet.name)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[17px] leading-snug font-bold text-[#1c1228]">{a.outlet.name}</span>
          <span className="pt-sub block">{[area, a.role].filter(Boolean).join(" · ")}</span>
        </span>
        <PtChip tone={st.tone}>{st.label}</PtChip>
      </div>

      <div className="pt-card">
        <div className="pt-kv"><span>Started</span><b>{fullDate(a.startDate)}</b></div>
        <div className="pt-kv"><span>Supervisor</span><b>{a.supervisor?.name ?? "To be confirmed"}</b></div>
      </div>

      {a.outlet.location ? (
        <div className="pt-card overflow-hidden">
          <a href={`https://www.google.com/maps/search/?api=1&query=${mapQ}`} target="_blank" rel="noreferrer" className="pt-row">
            <span className="flex size-10 flex-none items-center justify-center rounded-[13px] bg-[#e0edf7] text-[#1f5f8b]">{PtIcon.pin(20)}</span>
            <span className="min-w-0 flex-1"><span className="pt-nm">Directions to {a.outlet.location}</span><span className="pt-sub truncate">{a.outlet.name}</span></span>
            <span className="text-[#a39ba6]">{PtIcon.chev(16)}</span>
          </a>
        </div>
      ) : null}

    </>
  );
}
