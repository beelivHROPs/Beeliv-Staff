"use client";

/**
 * One payslip as a classic paper payslip (lead 2026-12-19): one white sheet, Beeliv header, employee block,
 * Earnings and Deductions side by side, Net pay band. Download / print saves only the sheet.
 */
import Image from "next/image";
import Link from "next/link";
import { ChevronLeft } from "@/components/applicant/icons";
import { Wallet } from "@/components/client/icons";
import { longDate } from "@/lib/staff/format";
import { usePayslips } from "@/lib/staff/hooks";
import type { StaffPayslip } from "@/lib/staff/types";
import { ErrorPanel } from "../ErrorPanel";
import { StateCard } from "../kit";
import { naira } from "./PayslipsBody";

const HEAD = "text-[11.5px] font-bold tracking-[.12em] text-(--ap-muted) uppercase";

function Row({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between gap-4 py-2 text-[14.5px] ${strong ? "border-t border-(--ap-ink)/15 pt-3 font-bold text-(--ap-ink)" : "text-(--ap-ink-2)"}`}>
      <span className="min-w-0 break-words">{label}</span>
      <span className={`shrink-0 tabular-nums`}>{value}</span>
    </div>
  );
}

function Sheet({ p }: { p: StaffPayslip }) {
  const ded = Math.round((p.amount - p.net) * 100) / 100;
  const rate = p.days && p.days > 0 ? Math.round((p.amount / p.days) * 100) / 100 : null;
  const paid = p.status === "paid";
  return (
    <article className="payslip-print overflow-hidden rounded-[18px] border border-(--ap-line) bg-white shadow-[0_1px_2px_rgba(41,32,82,.05),0_24px_48px_-28px_rgba(41,32,82,.35)] print:rounded-none print:border-0 print:shadow-none">
      {/* Letterhead */}
      <header className="flex items-start justify-between gap-6 px-7 pt-7 pb-6 min-[700px]:px-10 min-[700px]:pt-9">
        <div className="flex items-center gap-3">
          <Image src="/images/beeliv-logo-full-colour.png" alt="Beeliv Hospitality" width={197} height={207} className="h-12 w-auto" />
          <div className="leading-tight">
            <b className="block text-[15px] tracking-[.04em] text-(--ap-ink)">BEELIV HOSPITALITY</b>
            <span className="text-[12.5px] text-(--ap-muted)">Abuja, Nigeria</span>
          </div>
        </div>
        <div className="text-right leading-tight">
          <p className={HEAD}>Payslip</p>
          <p className="mt-1 text-[22px] font-bold text-(--ap-ink)">{p.label}</p>
          <p className="mt-0.5 text-[12.5px] text-(--ap-muted) tabular-nums">{p.reference}</p>
        </div>
      </header>

      {/* Employee and period */}
      <section className="grid grid-cols-1 gap-5 border-y border-(--ap-line) bg-(--ap-tint-soft)/60 px-7 py-5 min-[700px]:grid-cols-3 min-[700px]:px-10 print:bg-transparent">
        <div className="min-w-0">
          <p className={HEAD}>Employee</p>
          <b className="mt-1 block text-[15.5px] text-(--ap-ink)">{p.name}</b>
          <span className="block text-[13.5px] text-(--ap-ink-2)">{p.role || "Role not set"}</span>
        </div>
        <div className="min-w-0">
          <p className={HEAD}>Placement</p>
          <b className="mt-1 block text-[15.5px] break-words text-(--ap-ink)">{p.clientName}</b>
          <span className="block text-[13.5px] text-(--ap-ink-2)">{p.outletName ?? "All outlets"}</span>
        </div>
        <div className="min-w-0">
          <p className={HEAD}>Pay period</p>
          <b className="mt-1 block text-[15.5px] text-(--ap-ink)">{longDate(p.periodStart)} – {longDate(p.periodEnd)}</b>
          <span className="block text-[13.5px] text-(--ap-ink-2)">{paid ? `Paid ${p.paidAt ? longDate(p.paidAt.slice(0, 10)) : ""}` : "Being paid"}</span>
        </div>
      </section>

      {/* Earnings | Deductions */}
      <section className="grid grid-cols-1 min-[700px]:grid-cols-2">
        <div className="px-7 py-6 min-[700px]:border-r min-[700px]:border-(--ap-line) min-[700px]:px-10">
          <p className={`${HEAD} mb-2`}>Earnings</p>
          <Row label="Days worked" value={p.days === null ? "–" : String(p.days)} />
          <Row label="Day rate" value={rate === null ? "–" : naira(rate)} />
          <Row label="Pay for the period" value={naira(p.amount)} strong />
        </div>
        <div className="border-t border-(--ap-line) px-7 py-6 min-[700px]:border-t-0 min-[700px]:px-10">
          <p className={`${HEAD} mb-2`}>Deductions</p>
          {p.deductions.length === 0 ? <Row label="None this period" value="–" /> : p.deductions.map((d, i) => <Row key={i} label={d.reason} value={naira(d.amount)} />)}
          <Row label="Total deductions" value={naira(ded)} strong />
        </div>
      </section>

      {/* Net pay band */}
      <section className="flex flex-wrap items-center justify-between gap-3 bg-(--ap-ink) px-7 py-5 text-white min-[700px]:px-10 print:bg-transparent print:text-(--ap-ink) print:border-t-2 print:border-(--ap-ink)">
        <div className="leading-tight">
          <p className="text-[11.5px] font-bold tracking-[.12em] text-white/70 uppercase print:text-(--ap-muted)">Net pay</p>
          <p className="mt-0.5 text-[13px] text-white/75 print:text-(--ap-ink-2)">{naira(p.amount)} pay − {naira(ded)} deductions</p>
        </div>
        <b className="text-[30px] tabular-nums">{naira(p.net)}</b>
      </section>

      <footer className="px-7 py-4 text-[12px] text-(--ap-muted) min-[700px]:px-10">
        Issued by Beeliv Hospitality. Questions about this payslip? Contact Beeliv HR.
      </footer>
    </article>
  );
}

export function PayslipView({ id }: { id: string }) {
  const { data, status, retry } = usePayslips();
  const p = (data ?? []).find((x) => x.id === id) ?? null;
  const back = (
    <Link href="/staff/payslips" className="inline-flex items-center gap-1 text-[14px] font-bold text-(--ap-violet) print:hidden">
      <ChevronLeft className="size-4" aria-hidden="true" /> Payslips
    </Link>
  );
  if (status === "loading") return <div className="mx-auto max-w-[880px]"><div className="mb-4">{back}</div><div className="ap-shimmer h-[520px] rounded-[18px]" role="status" aria-busy="true" aria-label="Loading payslip" /></div>;
  if (status === "error") return <div className="mx-auto max-w-[880px]"><div className="mb-4">{back}</div><ErrorPanel title="We couldn't load this payslip" retry={retry} /></div>;
  if (!p) return <div className="mx-auto max-w-[880px]"><div className="mb-4">{back}</div><StateCard icon={Wallet} title="Payslip not found" text="It may not have been sent yet. Your payslips list shows every one Beeliv has processed." /></div>;
  return (
    <div className="mx-auto w-full max-w-[880px] pt-1 pb-6">
      <div className="mb-4 flex items-center justify-between gap-3 print:hidden">
        {back}
        <button type="button" onClick={() => window.print()} className="ap-btn ap-btn-p">
          Download PDF
        </button>
      </div>
      <h1 className="sr-only">Payslip, {p.label}</h1>
      <Sheet p={p} />
    </div>
  );
}
