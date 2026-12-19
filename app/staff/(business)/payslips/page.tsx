import type { Metadata } from "next";
import { PayslipsBody } from "@/components/staff/payslips/PayslipsBody";

export const metadata: Metadata = { title: "Payslips" };

export default function StaffPayslipsPage() {
  return <PayslipsBody />;
}
