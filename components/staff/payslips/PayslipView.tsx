"use client";

/** One payslip, printable (Save as PDF from the print dialog). Only the staff member's own sent pay (lead 2026-12-19). */
import Link from "next/link";
import { ChevronLeft } from "@/components/applicant/icons";
import { longDate } from "@/lib/staff/format";
import { usePayslips } from "@/lib/staff/hooks";
import { ErrorPanel } from "../ErrorPanel";
import { PANEL, StateCard } from "../kit";
import { Wallet } from "@/components/client/icons";
import { naira, PayslipStatus } from "./PayslipsBody";

export function PayslipView({ id }: { id: string }) {
  const { data, status, retry } = usePayslips();
  const p = (data ?? []).find((x) => x.id === id) ?? null;
  const back = (
    <Link href="/staff/payslips" className="mb-4 inline-flex items-center gap-1 text-[14px] font-bold text-(--ap-violet) print:hidden">
      <ChevronLeft className="size-4" aria-hidden="true" /> Payslips
    </Link>
  );
  if (status === "loading") return <div className="mx-auto max-w-[760px]">{back}<div className="ap-shimmer h-[420px] rounded-[22px]" role="status" aria-busy="true" aria-label="Loading payslip" /></div>;
  if (status === "error") return <div className="mx-auto max-w-[760px]">{back}<ErrorPanel title="We couldn't load this payslip" retry={retry} /></div>;
  if (!p) return <div className="mx-auto max-w-[760px]">{back}<StateCard icon={Wallet} title="Payslip not found" text="It may not have been sent yet. Your payslips list shows every one Beeliv has processed." /></div>;
  const dedTotal = p.deductions.reduce((n, d) => n + d.amount, 0);
  const row = (label: string, value: string, strong = false) => (
    <div className={`flex justify-between gap-4 py-2.5 text-[15px] ${strong ? "border-t-2 border-(--ap-line) pt-3 text-[18px] font-extrabold text-(--ap-ink)" : "border-t border-(--ap-line-2) text-(--ap-ink-2) first:border-t-0"}`}>
      <span>{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
  return (
    <div className="mx-auto w-full max-w-[760px] pt-1 pb-6">
      {back}
      <article className={`payslip-print ${PANEL} p-6 min-[700px]:p-8 print:border-0 print:p-0`}>
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-(--ap-line) pb-5">
          <div>
            <p className="text-[13px] font-bold tracking-[.08em] text-(--ap-muted) uppercase">Beeliv Hospitality · Payslip</p>
            <h1 className="mt-1 text-[26px] leading-tight font-bold text-(--ap-ink)">{p.label}</h1>
            <p className="mt-1 text-[14px] text-(--ap-muted)">{longDate(p.periodStart)} to {longDate(p.periodEnd)} · {p.reference}</p>
          </div>
          <PayslipStatus p={p} />
        </header>
        <dl className="mt-5 grid grid-cols-1 gap-x-8 gap-y-3 text-[14.5px] min-[600px]:grid-cols-2">
          {[["Name", p.name], ["Role", p.role || "Not set"], ["Client", p.clientName], ["Outlet", p.outletName ?? "All outlets"], ["Days worked", p.days === null ? "Not recorded" : String(p.days)], ["Paid on", p.paidAt ? longDate(p.paidAt.slice(0, 10)) : "Not paid yet"]].map(([k, v]) => (
            <div key={k} className="min-w-0">
              <dt className="text-[12.5px] font-bold tracking-wide text-(--ap-muted) uppercase">{k}</dt>
              <dd className="m-0 mt-0.5 break-words text-(--ap-ink)">{v}</dd>
            </div>
          ))}
        </dl>
        <section className="mt-6 rounded-2xl bg-(--ap-tint-soft) px-5 py-3 print:bg-transparent print:px-0">
          {row("Pay", naira(p.amount))}
          {p.deductions.map((d, i) => <div key={i}>{row(`Less: ${d.reason}`, `−${naira(d.amount)}`)}</div>)}
          {p.deductions.length > 1 ? row("Total deductions", `−${naira(dedTotal)}`) : null}
          {row("Net pay", naira(p.net), true)}
        </section>
        <p className="mt-5 text-[12.5px] text-(--ap-muted)">Issued by Beeliv Hospitality. Questions about this payslip? Contact Beeliv HR.</p>
      </article>
      <div className="mt-4 flex justify-end print:hidden">
        <button type="button" onClick={() => window.print()} className="ap-btn ap-btn-p">
          Download / print
        </button>
      </div>
    </div>
  );
}
