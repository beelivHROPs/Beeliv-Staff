"use client";

/** Staff payslips (lead 2026-12-19): one row per pay period Beeliv has sent; open one to read or print it. */
import Link from "next/link";
import { Wallet } from "@/components/client/icons";
import { usePayslips } from "@/lib/staff/hooks";
import type { StaffPayslip } from "@/lib/staff/types";
import { ErrorPanel } from "../ErrorPanel";
import { Dot, PANEL, StateCard } from "../kit";

export const naira = (n: number) => `₦${n.toLocaleString("en-NG", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
export function PayslipStatus({ p }: { p: StaffPayslip }) {
  if (p.status === "paid") return <Dot tone="ok">Paid</Dot>;
  return <Dot tone="info">Being paid</Dot>;
}

export function PayslipsBody() {
  const { data, status, retry } = usePayslips();
  const list = data ?? [];
  return (
    <div className="mx-auto w-full max-w-[860px] pt-1 pb-2">
      <h1 className="text-[28px] leading-tight font-bold text-(--ap-ink) min-[768px]:text-[32px]">Payslips</h1>
      <p className="mt-1 mb-5 text-[16px] text-(--ap-muted)">Your pay for each period Beeliv has processed. Open one to see the details or save it as a PDF.</p>
      {status === "loading" ? (
        <div className="ap-shimmer h-[220px] rounded-[22px]" role="status" aria-busy="true" aria-label="Loading payslips" />
      ) : status === "error" ? (
        <ErrorPanel title="We couldn't load your payslips" retry={retry} />
      ) : list.length === 0 ? (
        <StateCard icon={Wallet} title="No payslips yet" text="When Beeliv processes your pay, your payslip appears here." />
      ) : (
        <ul className={`${PANEL} m-0 list-none overflow-hidden p-0`}>
          {list.map((p) => (
            <li key={p.id} className="border-t border-(--ap-line-2) first:border-t-0">
              <Link href={`/staff/payslips/${encodeURIComponent(p.id)}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-5 gap-y-1 px-5 py-4 hover:bg-(--ap-tint-soft) min-[700px]:px-6">
                <span className="min-w-0">
                  <b className="block truncate text-[16px] text-(--ap-ink)">{p.label}</b>
                  <span className="mt-0.5 block truncate text-[13.5px] text-(--ap-muted)">{[p.clientName, p.outletName].filter(Boolean).join(" · ")}{p.deductions.length ? ` · ${p.deductions.length} deduction${p.deductions.length === 1 ? "" : "s"}` : ""}</span>
                </span>
                <span className="flex flex-col items-end gap-1">
                  <b className="text-[17px] text-(--ap-ink) tabular-nums">{naira(p.net)}</b>
                  <PayslipStatus p={p} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {list.length ? <p className="mt-4 text-[13px] text-(--ap-muted)">Questions about a payslip? Contact Beeliv HR.</p> : null}
    </div>
  );
}
