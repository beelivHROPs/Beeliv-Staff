"use client";

/**
 * One payslip as a classic paper payslip (lead 2026-12-19): one white sheet, Beeliv header, employee block,
 * Earnings and Deductions side by side, Net pay band. Download / print saves only the sheet.
 */
import Image from "next/image";
import Link from "next/link";
import { createPortal } from "react-dom";
import { ChevronLeft } from "@/components/applicant/icons";
import { Wallet } from "@/components/client/icons";
import { longDate } from "@/lib/staff/format";
import { usePayslips } from "@/lib/staff/hooks";
import type { StaffPayslip } from "@/lib/staff/types";
import { ErrorPanel } from "../ErrorPanel";
import { StateCard } from "../kit";
import { naira } from "./PayslipsBody";
import { useIsPhone } from "@/components/talent-phone/kit";
import { PtStaffListSk } from "@/components/talent-phone/PtStaffSkeletons";
import { PtPayslip } from "./PtPayslips";

const CAP = "text-[11px] font-bold tracking-[.16em] text-(--ap-muted) uppercase";
const DASH = "border-t border-dashed border-(--ap-ink)/20";

function Line({ label, value, strong = false, tone }: { label: string; value: string; strong?: boolean; tone?: "ok" | "bad" }) {
  return (
    <div className={`flex items-baseline gap-2 py-1.5 text-[14.5px] ${strong ? "font-bold text-(--ap-ink)" : "text-(--ap-ink-2)"}`}>
      <span className="min-w-0 break-words">{label}</span>
      <span aria-hidden="true" className="mb-1 min-w-4 flex-1 border-b border-dotted border-(--ap-ink)/20" />
      <span className={`shrink-0 tabular-nums ${tone === "ok" ? "text-[#17703a]" : tone === "bad" ? "text-[#b4232f]" : ""}`}>{value}</span>
    </div>
  );
}

/** Torn receipt edge (zigzag) at the bottom of the sheet. */
const TEAR = {
  WebkitMask: "conic-gradient(from -45deg at bottom, #0000, #000 1deg 89deg, #0000 90deg) 50% / 16px 100%",
  mask: "conic-gradient(from -45deg at bottom, #0000, #000 1deg 89deg, #0000 90deg) 50% / 16px 100%",
} as const;

function Sheet({ p }: { p: StaffPayslip }) {
  const ded = Math.round((p.amount - p.net) * 100) / 100;
  const paid = p.status === "paid";
  return (
    <div className="drop-shadow-[0_18px_30px_rgba(41,32,82,.16)] print:drop-shadow-none">
      <article className="bg-white px-6 pt-8 pb-10 min-[520px]:px-9 print:pb-6" style={TEAR}>
        {/* Letterhead */}
        <header className="flex flex-col items-center text-center">
          <Image src="/images/beeliv-logo-full-colour.png" alt="Beeliv Hospitality" width={197} height={207} className="h-14 w-auto" />
          <b className="mt-2 text-[14px] tracking-[.14em] text-(--ap-ink)">BEELIV HOSPITALITY</b>
          <span className="text-[12.5px] text-(--ap-muted)">Abuja, Nigeria</span>
        </header>

        <div className={`${DASH} my-5`} />

        <div className="text-center">
          <p className={CAP}>Payslip</p>
          <p className="mt-1 text-[22px] font-bold text-(--ap-ink)">{p.label}</p>
          <p className="mt-0.5 text-[12.5px] text-(--ap-muted)">{longDate(p.periodStart)} – {longDate(p.periodEnd)}</p>
          <span className={`mt-3 inline-flex items-center rounded-full px-3 py-1 text-[12px] font-bold ${paid ? "bg-(--ap-ok-bg) text-(--ap-ok)" : "bg-(--ap-warn-bg) text-(--ap-warn)"}`}>
            {paid ? `Paid${p.paidAt ? ` · ${longDate(p.paidAt.slice(0, 10))}` : ""}` : "Being paid"}
          </span>
        </div>

        <div className={`${DASH} my-5`} />

        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[14px]">
          <dt className="text-(--ap-muted)">Name</dt><dd className="m-0 text-right font-semibold text-(--ap-ink)">{p.name}</dd>
          <dt className="text-(--ap-muted)">Role</dt><dd className="m-0 text-right text-(--ap-ink-2)">{p.role || "Not set"}</dd>
          <dt className="text-(--ap-muted)">Client</dt><dd className="m-0 text-right break-words text-(--ap-ink-2)">{p.clientName}</dd>
          <dt className="text-(--ap-muted)">Outlet</dt><dd className="m-0 text-right text-(--ap-ink-2)">{p.outletName ?? "All outlets"}</dd>
          <dt className="text-(--ap-muted)">Days worked</dt><dd className="m-0 text-right tabular-nums text-(--ap-ink-2)">{p.days === null ? "–" : p.days}</dd>
          <dt className="text-(--ap-muted)">Ref</dt><dd className="m-0 text-right tabular-nums text-(--ap-ink-2)">{p.reference}</dd>
        </dl>

        <div className={`${DASH} my-5`} />

        <p className={`${CAP} mb-1`}>Earnings</p>
        <Line label="Monthly salary" value={naira(p.salary)} />
        {p.allowances.map((a, i) => <Line key={i} label={a.reason} value={`+${naira(a.amount)}`} tone="ok" />)}
        <Line label="Total earnings" value={naira(p.amount)} strong />

        <p className={`${CAP} mt-5 mb-1`}>Deductions</p>
        {p.deductions.length === 0 ? <Line label="None this period" value={naira(0)} /> : p.deductions.map((d, i) => <Line key={i} label={d.reason} value={`−${naira(d.amount)}`} tone="bad" />)}
        <Line label="Total deductions" value={naira(ded)} strong />

        <div className="mt-5 border-t-2 border-(--ap-ink) pt-4">
          <div className="flex items-end justify-between gap-3">
            <span className="text-[13px] font-bold tracking-[.16em] text-(--ap-ink) uppercase">Net pay</span>
            <b className="text-[30px] leading-none tabular-nums text-(--ap-ink)">{naira(p.net)}</b>
          </div>
        </div>
        <div className={`${DASH} mt-4`} />
        <div className={`${DASH} mt-1`} />

        <p className="mt-6 text-center text-[12px] leading-relaxed text-(--ap-muted)">
          Thank you for your work.<br />Questions about this payslip? Contact Beeliv HR.
        </p>
      </article>
    </div>
  );
}

export function PayslipView({ id }: { id: string }) {
  const { data, status, retry } = usePayslips();
  const p = (data ?? []).find((x) => x.id === id) ?? null;
  const phone = useIsPhone();
  if (phone && status === "loading") return <PtStaffListSk title="Payslip" href="/staff/payslips" rows={3} />;
  if (phone && p) {
    return (
      <>
        <div className="print:hidden"><PtPayslip p={p} /></div>
        {typeof document !== "undefined" && createPortal(<div className="payslip-print-root mx-auto max-w-[460px]"><Sheet p={p} /></div>, document.body)}
      </>
    );
  }
  const back = (
    <Link href="/staff/payslips" className="inline-flex items-center gap-1 text-[14px] font-bold text-(--ap-violet) print:hidden">
      <ChevronLeft className="size-4" aria-hidden="true" /> Payslips
    </Link>
  );
  if (status === "loading") return <div className="mx-auto max-w-[460px]"><div className="mb-4">{back}</div><div className="ap-shimmer h-[520px] rounded-[18px]" role="status" aria-busy="true" aria-label="Loading payslip" /></div>;
  if (status === "error") return <div className="mx-auto max-w-[460px]"><div className="mb-4">{back}</div><ErrorPanel title="We couldn't load this payslip" retry={retry} /></div>;
  if (!p) return <div className="mx-auto max-w-[460px]"><div className="mb-4">{back}</div><StateCard icon={Wallet} title="Payslip not found" text="It may not have been sent yet. Your payslips list shows every one Beeliv has processed." /></div>;
  return (
    <div className="mx-auto w-full max-w-[460px] pt-1 pb-6">
      <div className="mb-4 flex items-center justify-between gap-3 print:hidden">
        {back}
        <button type="button" onClick={() => window.print()} className="ap-btn ap-btn-p">
          Download PDF
        </button>
      </div>
      <h1 className="sr-only">Payslip, {p.label}</h1>
      <div className="print:hidden"><Sheet p={p} /></div>
      {/* Print copy straight on <body>, outside the app shell's scroll box, so the PDF is never blank. */}
      {typeof document !== "undefined" && createPortal(<div className="payslip-print-root mx-auto max-w-[460px]"><Sheet p={p} /></div>, document.body)}
    </div>
  );
}
