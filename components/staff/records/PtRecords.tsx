"use client";

import Link from "next/link";
import { useState } from "react";
import { PtBackTop, PtBell, PtChip, PtIcon, useHidePtNav } from "@/components/talent-phone/kit";
import { toast } from "@/components/ui/toast";
import { longDate } from "@/lib/staff/format";
import { useStaffFormQueue } from "../forms/FormPrompt";
import { acknowledgeStaffRecord } from "@/lib/staff/service";
import type { StaffRecord } from "@/lib/staff/types";
import { confirmAction } from "../kit";
import { withStaffPreloader } from "../StaffPreloader";

/**
 * Phone "Warnings & records" (artifact PT_Records). The sheet only draws the calm
 * empty state; the list and the record view reuse the phone kit rows. No drawers
 * on phones: a record opens as its own view inside the same frame.
 */



function status(r: StaffRecord) {
  if (r.status === "acknowledged") return <PtChip tone="ok">Acknowledged</PtChip>;
  if (r.status === "closed") return <PtChip tone="mu">Closed</PtChip>;
  return r.requiresAcknowledgement ? <PtChip tone="in">Needs you</PtChip> : <PtChip tone="in">Open</PtChip>;
}

export function PtRecords({ records }: { records: StaffRecord[] }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const open = records.find((r) => r.id === openId) ?? null;
  if (open) return <PtRecord r={open} onBack={() => setOpenId(null)} />;

  return (
    <div className="pt">
      <PtBackTop title="Warnings & records" href="/staff/more" />
      <div className="pt-body" style={{ gap: 14 }}>
        <DoneForms />
        {records.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2.5 px-6 pt-16 pb-20 text-center">
            <span className="flex size-[72px] items-center justify-center rounded-[22px] bg-[#dcf1e4] text-[#1d6b3f]">
              <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z" /></svg>
            </span>
            <b className="text-[18px] text-[#1c1228]">Nothing on your record</b>
            <span className="text-[15px] text-[#625a64]">Warnings or notes from Beeliv would show here. Keep it up.</span>
          </div>
        ) : (
          <div className="pt-card overflow-hidden">
            {records.map((r) => (
              <button key={r.id} type="button" onClick={() => setOpenId(r.id)} className="pt-row w-full text-left">
                <span className="flex size-10 flex-none items-center justify-center rounded-[13px] bg-[#e6e0f6] text-[#4f3aa8]">{PtIcon.doc(20)}</span>
                <span className="min-w-0 flex-1">
                  <span className="pt-nm">{r.type}</span>
                  <span className="pt-sub">{longDate(r.date)}</span>
                </span>
                {status(r)}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function DoneForms() {
  const { done } = useStaffFormQueue();
  if (done.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <h2 className="pt-h2">Completed forms</h2>
      <div className="pt-card overflow-hidden">
        {done.map((f) => (
          <Link key={f.id} href={`/staff/forms/${f.id}/done`} className="pt-row">
            <span className="flex size-10 flex-none items-center justify-center rounded-[13px] bg-[#dcf1e4] text-[#1d6b3f]">{PtIcon.pen(19)}</span>
            <span className="min-w-0 flex-1">
              <span className="pt-nm">{f.title}</span>
              <span className="pt-sub">{f.questions.length} question{f.questions.length === 1 ? "" : "s"} · Sent</span>
            </span>
            <span className="text-[#a39ba6]">{PtIcon.chev(16)}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

function PtRecord({ r, onBack }: { r: StaffRecord; onBack: () => void }) {
  const needs = r.requiresAcknowledgement && r.status === "open";
  useHidePtNav(needs);

  async function acknowledge() {
    const ok = await confirmAction({ tone: "neutral", title: "Acknowledge this record?", description: "This is saved to your Beeliv record.", confirmLabel: "Acknowledge" });
    if (!ok) return;
    try {
      await withStaffPreloader("save", () => acknowledgeStaffRecord(r.id));
      toast.add({ title: "Acknowledgement recorded", type: "success" });
    } catch {
      toast.add({ title: "We couldn't record that", type: "error" });
    }
  }

  return (
    <div className="pt">
      <div className="pt-top">
        <button type="button" onClick={onBack} className="pt-rb" aria-label="Back">{PtIcon.back(18)}</button>
        <div className="pt-tt">Record</div>
        <PtBell />
      </div>
      <div className="pt-body" style={{ gap: 14 }}>
        <div>
          <h1 className="pt-serif text-[26px] leading-tight font-semibold text-[#1c1228]">{r.type}</h1>
          <p className="mt-1 text-[14px] text-[#6f6878]">From Beeliv · {longDate(r.date)}</p>
        </div>
        <div className="pt-card">
          <div className="pt-kv"><span>Date</span><b>{longDate(r.date)}</b></div>
          <div className="pt-kv"><span>Status</span><b>{status(r)}</b></div>
        </div>
        <section className="flex flex-col gap-2">
          <h2 className="pt-h2">Summary</h2>
          <div className="pt-card p-4 text-[15px] leading-relaxed text-[#4a434c]">{r.summary}</div>
        </section>
        {needs ? <p className="text-[14px] leading-relaxed text-[#6f6878]">Take your time to read it. If anything is unclear, contact Beeliv from Help &amp; support.</p> : null}
      </div>
      {needs ? (
        <div className="pt-foot">
          <button type="button" className="pt-pbtn w-full" onClick={() => void acknowledge()}>Acknowledge</button>
        </div>
      ) : null}
    </div>
  );
}
