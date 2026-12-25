"use client";

/** Staff payslips (lead 2026-12-19): one row per pay period Beeliv has sent; open one to read or print it. */
import Link from "next/link";
import { Wallet } from "@/components/client/icons";
import { usePayslips } from "@/lib/staff/hooks";
import type { StaffPayslip } from "@/lib/staff/types";
import { ErrorPanel } from "../ErrorPanel";
import { Dot, LIFT, PANEL, StateCard } from "../kit";
import { PtBackTop, useIsPhone } from "@/components/talent-phone/kit";
import { PtStaffListSk } from "@/components/talent-phone/PtStaffSkeletons";
import { PtPayslips } from "./PtPayslips";

export const naira = (n: number) => `₦${n.toLocaleString("en-NG", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
export function PayslipStatus({ p }: { p: StaffPayslip }) {
  if (p.status === "paid") return <Dot tone="ok">Paid</Dot>;
  return <Dot tone="info">Being paid</Dot>;
}

export function PayslipsBody() {
  const { data, status, retry } = usePayslips();
  const list = data ?? [];
  const phone = useIsPhone();
  if (phone) {
    if (status === "loading") return <PtStaffListSk title="Payslips" rows={3} />;
    if (status === "error") return <div className="pt"><PtBackTop title="Payslips" href="/staff/more" /><div className="pt-body"><ErrorPanel title="We couldn't load your payslips" retry={retry} /></div></div>;
    return <PtPayslips list={list} />;
  }
  return (
    <div className="mx-auto w-full max-w-[980px] pt-1 pb-2">
      <h1 className="text-[28px] leading-tight font-bold text-(--ap-ink) min-[768px]:text-[32px]">Payslips</h1>
      <p className="mt-1 mb-5 text-[16px] text-(--ap-muted)">Your pay for each period Beeliv has processed. Open one to see the details or save it as a PDF.</p>
      {status === "loading" ? (
        <div className="ap-shimmer h-[220px] rounded-[22px]" role="status" aria-busy="true" aria-label="Loading payslips" />
      ) : status === "error" ? (
        <ErrorPanel title="We couldn't load your payslips" retry={retry} />
      ) : list.length === 0 ? (
        <StateCard icon={Wallet} title="No payslips yet" text="When Beeliv processes your pay, your payslip appears here." />
      ) : (
        <ul className={`${PANEL} ${LIFT} m-0 list-none overflow-hidden p-0`}>
          <li aria-hidden="true" className="hidden grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,.8fr))_120px] gap-4 border-b border-(--ap-line) px-6 py-3 text-[12px] font-bold tracking-[.08em] text-(--ap-muted) uppercase min-[900px]:grid">
            <span>Pay period</span><span className="text-right">Pay</span><span className="text-right">Deductions</span><span className="text-right">Net pay</span><span className="text-right">Status</span>
          </li>
          {list.map((p) => {
            const ded = Math.round((p.amount - p.net) * 100) / 100;
            return (
              <li key={p.id} className="border-t border-(--ap-line-2) first:border-t-0">
                <Link href={`/staff/payslips/${encodeURIComponent(p.id)}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-5 py-4 hover:bg-(--ap-tint-soft) min-[900px]:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,.8fr))_120px] min-[900px]:px-6">
                  <span className="min-w-0">
                    <b className="block truncate text-[16px] text-(--ap-ink)">{p.label}</b>
                    <span className="mt-0.5 block truncate text-[13.5px] text-(--ap-muted)">{[p.clientName, p.outletName].filter(Boolean).join(" · ")}</span>
                  </span>
                  <span className="hidden text-right text-[15px] text-(--ap-ink-2) tabular-nums min-[900px]:block">{naira(p.amount)}</span>
                  <span className={`hidden text-right text-[15px] tabular-nums min-[900px]:block ${ded ? "text-(--ap-rose)" : "text-(--ap-faint)"}`}>{ded ? `−${naira(ded)}` : "–"}</span>
                  <b className="text-right text-[16px] text-(--ap-ink) tabular-nums max-[899px]:row-span-2">{naira(p.net)}</b>
                  <span className="text-right max-[899px]:hidden"><PayslipStatus p={p} /></span>
                  <span className="text-[13px] text-(--ap-muted) min-[900px]:hidden">{ded ? `${naira(p.amount)} pay − ${naira(ded)} deductions · ` : ""}{p.status === "paid" ? "Paid" : "Being paid"}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {list.length ? <p className="mt-4 text-[13px] text-(--ap-muted)">Questions about a payslip? Contact Beeliv HR.</p> : null}
    </div>
  );
}
