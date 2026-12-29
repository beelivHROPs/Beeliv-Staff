/**
 * Staff payslips, LIVE (/api/staff/workforce/payslips-mine, docs/contracts/staff-payslips-2026-12-19.sql).
 * The person is the session; only sent pay periods are returned. Only relative imports.
 */
import type { StaffPayslip } from "./types";

type Rec = Record<string, unknown>;
const rec = (v: unknown): Rec | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Rec) : null);
const str = (v: unknown) => (typeof v === "string" ? v : "");
const num = (v: unknown) => { const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN; return Number.isFinite(n) ? n : 0; };

export function payslipOf(raw: unknown): StaffPayslip | null {
  const r = rec(raw);
  if (!r || !str(r.id)) return null;
  const s = str(r.status);
  const status: StaffPayslip["status"] = s === "paid" ? "paid" : s === "reported" ? "reported" : "due";
  const deductions = (Array.isArray(r.deductions) ? r.deductions : []).flatMap((x) => { const d = rec(x); return d && str(d.reason) ? [{ reason: str(d.reason), amount: num(d.amount) }] : []; });
  const days = r.days === null || r.days === undefined ? null : num(r.days);
  // Kobo breakdown from payroll_ledger_3; older replies have no kobo fields, so salary falls back to the whole amount.
  const allowances = (Array.isArray(r.allowances) ? r.allowances : []).flatMap((x) => { const a = rec(x); return a && str(a.reason) ? [{ reason: str(a.reason), amount: num(a.amountKobo) / 100 }] : []; });
  const amount = r.amountKobo !== undefined ? num(r.amountKobo) / 100 : num(r.amount);
  const salary = r.salaryKobo !== undefined ? num(r.salaryKobo) / 100 : amount;
  return {
    id: str(r.id), reference: str(r.reference), label: str(r.label), periodStart: str(r.periodStart).slice(0, 10), periodEnd: str(r.periodEnd).slice(0, 10),
    clientName: str(r.clientName), outletName: str(r.outletName) || null, name: str(r.name), role: str(r.role), days,
    amount, salary, allowances, deductions, net: r.netKobo !== undefined ? num(r.netKobo) / 100 : num(r.net), status, paidAt: str(r.paidAt) || null,
  };
}

export async function livePayslips(): Promise<StaffPayslip[]> {
  const res = await fetch("/api/staff/workforce/payslips-mine", { method: "POST", credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json" }, body: "{}" });
  const j = rec(await res.json().catch(() => null));
  if (j?.ok !== true) throw new Error("We couldn't reach Beeliv. Please try again.");
  return (Array.isArray(j.items) ? j.items : []).map(payslipOf).filter((x): x is StaffPayslip => !!x);
}
