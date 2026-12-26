import type { Metadata } from "next";
import { StaffMore } from "@/components/staff/more/StaffMore";

export const metadata: Metadata = { title: "More" };

/** Phone More page (design sheet PT_SMore): the bottom bar's More tab. Desktop has the sidebar instead. */
export default function StaffMorePage() {
  return <StaffMore />;
}
