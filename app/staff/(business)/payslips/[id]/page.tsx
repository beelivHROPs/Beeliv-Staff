import type { Metadata } from "next";
import { PayslipView } from "@/components/staff/payslips/PayslipView";

export const metadata: Metadata = { title: "Payslip" };

export default async function StaffPayslipPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PayslipView id={id} />;
}
