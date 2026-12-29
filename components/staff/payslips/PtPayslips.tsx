"use client";

/**
 * Phone payslips (no sheet screen exists; lead 2026-12-25 asked for a new design at the
 * quality of the rebuilt pages). Same language as SOPs / Leave: violet hero with the
 * big number, then one card of rows. Detail: hero net pay, plain kv cards, Download PDF foot.
 */
import Link from "next/link";
import { PtBackTop, PtChip, PtIcon, useHidePtNav } from "@/components/talent-phone/kit";
import { longDate } from "@/lib/staff/format";
import type { StaffPayslip } from "@/lib/staff/types";
import { naira } from "./PayslipsBody";

const ded = (p: StaffPayslip) => Math.round((p.amount - p.net) * 100) / 100;
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const status = (p: StaffPayslip) => (p.status === "paid" ? <PtChip tone="ok">Paid</PtChip> : <PtChip tone="in">Being paid</PtChip>);

export function PtPayslips({ list }: { list: StaffPayslip[] }) {
  const latest = list[0] ?? null;
  return (
    <div className="pt">
      <PtBackTop title="Payslips" href="/staff/more" />
      <div className="pt-body" style={{ gap: 14 }}>
        {latest ? (
          <>
            <Link href={`/staff/payslips/${encodeURIComponent(latest.id)}`} className="relative block overflow-hidden rounded-[26px] bg-[#4f3aa8] p-5 text-white! shadow-[0_18px_32px_-20px_rgba(79,58,168,.7)]">
              <span aria-hidden="true" className="absolute -top-10 -right-10 size-40 rounded-full bg-white/8" />
              <span className="relative block text-[13px] font-semibold text-white/75">Latest pay · {latest.label}</span>
              <b className="relative mt-2 block text-[38px] leading-none font-bold tabular-nums text-white!">{naira(latest.net)}</b>
              <span className="relative mt-2 block text-[13.5px] text-white/80">
                {latest.status === "paid" ? `Paid${latest.paidAt ? ` ${longDate(latest.paidAt.slice(0, 10))}` : ""}` : "Being paid"}
                {ded(latest) ? ` · ${naira(ded(latest))} deducted` : ""}
              </span>
              <span className="relative mt-4 flex h-12 items-center justify-center rounded-full bg-white text-[15px] font-bold text-[#4f3aa8]">View payslip</span>
            </Link>
            <section className="flex flex-col gap-2">
              <h2 className="pt-h2">All payslips <span className="text-[13px] font-semibold text-[#8a8494]">{list.length}</span></h2>
              <div className="pt-card overflow-hidden">
                {list.map((p) => {
                  const d = new Date(`${p.periodEnd}T00:00:00`);
                  return (
                    <Link key={p.id} href={`/staff/payslips/${encodeURIComponent(p.id)}`} className="pt-row">
                      <span className="flex size-11 flex-none flex-col items-center justify-center rounded-[13px] bg-[#e6e0f6] leading-none text-[#4f3aa8]">
                        <b className="text-[12px] font-bold uppercase">{MON[d.getMonth()]}</b>
                        <span className="mt-0.5 text-[11px] font-semibold opacity-75">{d.getFullYear()}</span>
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="pt-nm truncate">{p.label}</span>
                        <span className="pt-sub truncate">{[p.clientName, p.outletName].filter(Boolean).join(" · ")}</span>
                      </span>
                      <span className="flex flex-none flex-col items-end gap-1">
                        <b className="text-[15.5px] tabular-nums text-[#1c1228]">{naira(p.net)}</b>
                        <span className={`text-[12px] font-bold ${p.status === "paid" ? "text-[#1d6b3f]" : "text-[#1f5f8b]"}`}>{p.status === "paid" ? "Paid" : "Being paid"}</span>
                      </span>
                    </Link>
                  );
                })}
              </div>
            </section>
            <p className="text-center text-[13px] text-[#8a8494]">Questions about a payslip? Contact Beeliv HR.</p>
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-2.5 px-6 pt-16 pb-20 text-center">
            <span className="flex size-[72px] items-center justify-center rounded-[22px] bg-[#e6e0f6] text-[#4f3aa8]">{PtIcon.doc(32)}</span>
            <b className="text-[18px] text-[#1c1228]">No payslips yet</b>
            <span className="text-[15px] text-[#625a64]">When Beeliv processes your pay, your payslip shows here.</span>
          </div>
        )}
      </div>
    </div>
  );
}

export function PtPayslip({ p }: { p: StaffPayslip }) {
  useHidePtNav(true);
  const d = ded(p);
  return (
    <div className="pt">
      <PtBackTop title="Payslip" href="/staff/payslips" />
      <div className="pt-body" style={{ gap: 14 }}>
        <div className="rounded-[26px] bg-[#4f3aa8] p-5 text-white">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-semibold text-white/75">Net pay · {p.label}</span>
            <span className="rounded-full bg-white/16 px-2.5 py-1 text-[12px] font-bold text-white">{p.status === "paid" ? "Paid" : "Being paid"}</span>
          </div>
          <b className="mt-2 block text-[38px] leading-none font-bold tabular-nums text-white!">{naira(p.net)}</b>
          <span className="mt-2 block text-[13.5px] text-white/80">{longDate(p.periodStart)} – {longDate(p.periodEnd)}</span>
        </div>

        <section className="flex flex-col gap-2">
          <h2 className="pt-h2">Earnings</h2>
          <div className="pt-card">
            <div className="pt-kv"><span>Monthly salary</span><b>{naira(p.salary)}</b></div>
            {p.allowances.map((a, i) => <div key={i} className="pt-kv"><span>{a.reason}</span><b className="text-[#17703a]">+{naira(a.amount)}</b></div>)}
            <div className="pt-kv"><span className="font-bold text-[#1f1a20]!">Total earnings</span><b>{naira(p.amount)}</b></div>
          </div>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="pt-h2">Deductions</h2>
          <div className="pt-card">
            {p.deductions.length === 0 ? <div className="pt-kv"><span>None this period</span><b>{naira(0)}</b></div> : p.deductions.map((x, i) => <div key={i} className="pt-kv"><span>{x.reason}</span><b className="text-[#b4232f]">−{naira(x.amount)}</b></div>)}
            {p.deductions.length ? <div className="pt-kv"><span className="font-bold text-[#1f1a20]!">Total deductions</span><b>{naira(d)}</b></div> : null}
          </div>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="pt-h2">Details</h2>
          <div className="pt-card">
            <div className="pt-kv"><span>Name</span><b>{p.name}</b></div>
            {p.role ? <div className="pt-kv"><span>Role</span><b>{p.role}</b></div> : null}
            <div className="pt-kv"><span>Client</span><b className="text-right">{p.clientName}</b></div>
            {p.outletName ? <div className="pt-kv"><span>Outlet</span><b className="text-right">{p.outletName}</b></div> : null}
            <div className="pt-kv"><span>Days worked</span><b className="tabular-nums">{p.days ?? "–"}</b></div>
            <div className="pt-kv"><span>Reference</span><b className="tabular-nums">{p.reference}</b></div>
            <div className="pt-kv"><span>Status</span><b>{status(p)}</b></div>
          </div>
        </section>
        <p className="text-center text-[13px] text-[#8a8494]">Questions about this payslip? Contact Beeliv HR.</p>
      </div>
      <div className="pt-foot">
        <button type="button" className="pt-pbtn w-full" onClick={() => window.print()}>Download PDF</button>
      </div>
    </div>
  );
}
