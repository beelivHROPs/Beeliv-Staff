"use client";

import { PtBackTop, PtChip, PtIcon, type PtTone } from "@/components/talent-phone/kit";
import type { AssignmentStatus, Contact, StaffAssignment } from "@/lib/staff/types";
import { fullDate } from "../schedule/parts";

/**
 * Phone "My assignment" (artifact PT_Assignment): outlet card, the plain facts,
 * directions, then who to call and the history (desktop parity). Only fields the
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

export function PtAssignment({ a, history }: { a: StaffAssignment | null; history: StaffAssignment[] }) {
  return (
    <div className="pt">
      <PtBackTop title="My assignment" href="/staff/more" />
      <div className="pt-body" style={{ gap: 14 }}>
        {a ? <Current a={a} /> : <Empty />}
        {history.length ? <History items={history} currentId={a?.id ?? null} /> : null}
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
        {a.endDate ? <div className="pt-kv"><span>Ends</span><b>{fullDate(a.endDate)}</b></div> : null}
        <div className="pt-kv"><span>Department</span><b>{a.department}</b></div>
        {a.tags.length ? <div className="pt-kv"><span>Working pattern</span><b className="text-right">{a.tags.join(", ")}</b></div> : null}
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

      {a.context ? (
        <section className="flex flex-col gap-2">
          <h2 className="pt-h2">About your work</h2>
          <div className="pt-card p-4 text-[14.5px] leading-relaxed text-[#4a434c]">{a.context}</div>
        </section>
      ) : null}

      <section className="flex flex-col gap-2">
        <h2 className="pt-h2">Who to contact</h2>
        <div className="pt-card overflow-hidden">
          <ContactRow label="Supervisor" c={a.supervisor} />
          <ContactRow label="Beeliv contact" c={a.beelivContact} />
        </div>
      </section>
    </>
  );
}

function ContactRow({ label, c }: { label: string; c: Contact | null }) {
  const round = "flex size-10 flex-none items-center justify-center rounded-full bg-[#e6e0f6] text-[#4f3aa8]";
  return (
    <div className="pt-row">
      <span className="flex size-10 flex-none items-center justify-center rounded-full bg-[#efecf1] text-[14px] font-bold text-[#4a434c]" aria-hidden="true">
        {c ? initials(c.name) : "?"}
      </span>
      <span className="min-w-0 flex-1">
        <span className="pt-nm truncate">{c?.name ?? "To be confirmed"}</span>
        <span className="pt-sub truncate">{c ? [label, c.title].filter(Boolean).join(" · ") : label}</span>
      </span>
      {c?.phone ? (
        <a href={`tel:${c.phone}`} aria-label={`Call ${c.name}`} className={round}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z" /></svg>
        </a>
      ) : null}
      {c?.email ? (
        <a href={`mailto:${c.email}`} aria-label={`Email ${c.name}`} className={round}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2" /><path d="m22 7-10 6L2 7" /></svg>
        </a>
      ) : null}
    </div>
  );
}

function History({ items, currentId }: { items: StaffAssignment[]; currentId: string | null }) {
  const sorted = [...items].sort((x, y) => y.startDate.localeCompare(x.startDate));
  return (
    <section className="flex flex-col gap-2">
      <h2 className="pt-h2">History</h2>
      <div className="pt-card overflow-hidden">
        {sorted.map((h) => {
          const cur = h.id === currentId;
          const st = STATUS[h.status];
          return (
            <div key={h.id} className="pt-row">
              <span className="min-w-0 flex-1">
                <span className="pt-nm truncate">{h.outlet.name}</span>
                <span className="pt-sub">{fullDate(h.startDate)} to {h.endDate ? fullDate(h.endDate) : "present"}</span>
              </span>
              <PtChip tone={cur ? "ok" : st.tone}>{cur ? "Current" : st.label}</PtChip>
            </div>
          );
        })}
      </div>
    </section>
  );
}
