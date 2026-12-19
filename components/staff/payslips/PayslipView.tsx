"use client";

/**
 * One payslip (lead 2026-12-19: "proper breakdown"). Net pay hero, then Earnings (days x day rate = pay),
 * Deductions line by line, the net pay sum, and the details. Download / print saves only the payslip.
 */
import Link from "next/link";
import { ChevronLeft } from "@/components/applicant/icons";
import { Wallet } from "@/components/client/icons";
import { longDate } from "@/lib/staff/format";
import { usePayslips } from "@/lib/staff/hooks";
import type { StaffPayslip } from "@/lib/staff/types";
import { ErrorPanel } from "../ErrorPanel";
import { HERO_SURFACE, LIFT, PANEL, StateCard } from "../kit";
import { naira } from "./PayslipsBody";

const LABEL = "text-[12px] font-bold tracking-[.08em] text-(--ap-muted) uppercase";

function Line({ label, sub, value, tone = "normal" }: { label: string; sub?: string; value: string; tone?: "normal" | "minus" | "total" }) {
  return (
    <div className={`flex items-baseline justify-between gap-4 ${tone === "total" ? "pt-3 text-[17px] font-extrabold text-(--ap-ink)" : "py-2.5 text-[15px]"}`}>
      <span className="min-w-0">
        <span className={tone === "total" ? "" : "font-semibold text-(--ap-ink)"}>{label}</span>
        {sub ? <span className="mt-0.5 block text-[13px] text-(--ap-muted)">{sub}</span> : null}
      </span>
      <span className={`shrink-0 tabular-nums ${tone === "minus" ? "text-(--ap-rose)" : tone === "total" ? "" : "font-semibold text-(--ap-ink)"}`}>{value}</span>
    </div>
  );
}

function Breakdown({ p }: { p: StaffPayslip }) {
  const dedTotal = p.deductions.reduce((n, d) => n + d.amount, 0);
  const rate = p.days && p.days > 0 ? Math.round((p.amount / p.days) * 100) / 100 : null;
  return (
    <section className={`${PANEL} ${LIFT} p-5 min-[700px]:p-7`} aria-labelledby="ps-breakdown">
      <h2 id="ps-breakdown" className="text-[18px] font-bold text-(--ap-ink)">Breakdown</h2>

      <p className={`${LABEL} mt-5`}>Earnings</p>
      <div className="divide-y divide-(--ap-line-2)">
        <Line label="Pay for this period" sub={rate !== null ? `${p.days} ${p.days === 1 ? "day" : "days"} worked × ${naira(rate)} a day` : p.days === null ? "Days worked not recorded" : undefined} value={naira(p.amount)} />
      </div>

      <p className={`${LABEL} mt-6`}>Deductions</p>
      {p.deductions.length === 0 ? (
        <p className="py-2.5 text-[15px] text-(--ap-muted)">No deductions this period.</p>
      ) : (
        <div className="divide-y divide-(--ap-line-2)">
          {p.deductions.map((d, i) => <Line key={i} label={d.reason} value={`−${naira(d.amount)}`} tone="minus" />)}
          {p.deductions.length > 1 ? <Line label="Total deductions" value={`−${naira(dedTotal)}`} tone="minus" /> : null}
        </div>
      )}

      <div className="mt-5 rounded-2xl bg-(--ap-tint-soft) px-4 py-3 print:bg-transparent print:px-0">
        <div className="flex justify-between text-[14px] text-(--ap-ink-2)"><span>Pay</span><span className="tabular-nums">{naira(p.amount)}</span></div>
        <div className="mt-1 flex justify-between text-[14px] text-(--ap-ink-2)"><span>Deductions</span><span className="tabular-nums">{dedTotal ? `−${naira(dedTotal)}` : naira(0)}</span></div>
        <div className="mt-2 border-t-2 border-(--ap-line)"><Line label="Net pay" value={naira(p.net)} tone="total" /></div>
      </div>
    </section>
  );
}

export function PayslipView({ id }: { id: string }) {
  const { data, status, retry } = usePayslips();
  const p = (data ?? []).find((x) => x.id === id) ?? null;
  const back = (
    <Link href="/staff/payslips" className="mb-4 inline-flex items-center gap-1 text-[14px] font-bold text-(--ap-violet) print:hidden">
      <ChevronLeft className="size-4" aria-hidden="true" /> Payslips
    </Link>
  );
  if (status === "loading") return <div className="mx-auto max-w-[980px]">{back}<div className="ap-shimmer h-[420px] rounded-[22px]" role="status" aria-busy="true" aria-label="Loading payslip" /></div>;
  if (status === "error") return <div className="mx-auto max-w-[980px]">{back}<ErrorPanel title="We couldn't load this payslip" retry={retry} /></div>;
  if (!p) return <div className="mx-auto max-w-[980px]">{back}<StateCard icon={Wallet} title="Payslip not found" text="It may not have been sent yet. Your payslips list shows every one Beeliv has processed." /></div>;

  const paid = p.status === "paid";
  const details: [string, string][] = [
    ["Name", p.name], ["Role", p.role || "Not set"], ["Client", p.clientName], ["Outlet", p.outletName ?? "All outlets"],
    ["Pay period", `${longDate(p.periodStart)} to ${longDate(p.periodEnd)}`], ["Reference", p.reference],
  ];
  return (
    <div className="mx-auto w-full max-w-[980px] pt-1 pb-6">
      {back}
      <div className="payslip-print flex flex-col gap-5">
        {/* Hero: the one number that matters. */}
        <section className={`${HERO_SURFACE} p-6 min-[700px]:p-8 print:bg-none print:text-(--ap-ink) print:shadow-none`}>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-[13px] font-bold tracking-[.08em] text-white/75 uppercase print:text-(--ap-muted)">Beeliv Hospitality · Payslip</p>
              <h1 className="mt-1 text-[24px] leading-tight font-bold min-[700px]:text-[28px]">{p.label}</h1>
            </div>
            <span className={`inline-flex items-center rounded-full px-3 py-1 text-[13px] font-bold ${paid ? "bg-white text-(--ap-ok)" : "bg-white/18 text-white"} print:border print:border-(--ap-line)`}>
              {paid ? `Paid${p.paidAt ? ` ${longDate(p.paidAt.slice(0, 10))}` : ""}` : "Being paid"}
            </span>
          </div>
          <p className="mt-6 text-[14px] text-white/80 print:text-(--ap-muted)">Net pay</p>
          <p className="text-[40px] leading-none font-extrabold tabular-nums min-[700px]:text-[48px]">{naira(p.net)}</p>
          <p className="mt-3 text-[14px] text-white/85 print:text-(--ap-ink-2)">
            {naira(p.amount)} pay{p.deductions.length ? ` − ${naira(p.amount - p.net)} deductions` : ", no deductions"}
          </p>
        </section>

        <div className="grid grid-cols-1 items-start gap-5 min-[1000px]:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <Breakdown p={p} />
          <section className={`${PANEL} ${LIFT} p-5 min-[700px]:p-7`} aria-labelledby="ps-details">
            <h2 id="ps-details" className="text-[18px] font-bold text-(--ap-ink)">Details</h2>
            <dl className="mt-3 divide-y divide-(--ap-line-2)">
              {details.map(([k, v]) => (
                <div key={k} className="py-2.5">
                  <dt className={LABEL}>{k}</dt>
                  <dd className="m-0 mt-0.5 text-[15px] break-words text-(--ap-ink)">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 text-[12.5px] leading-snug text-(--ap-muted)">Issued by Beeliv Hospitality. Questions about this payslip? Contact Beeliv HR.</p>
          </section>
        </div>
      </div>
      <div className="mt-5 flex justify-end print:hidden">
        <button type="button" onClick={() => window.print()} className="ap-btn ap-btn-p">
          Download / print
        </button>
      </div>
    </div>
  );
}
