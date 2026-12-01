import type { ReactNode } from "react";
import { dayMonth, longDate } from "@/lib/staff/format";
import type { LeaveRequest, LeaveStatus } from "@/lib/staff/types";
import { Dot } from "../kit";

/** Status is a small dot plus a word everywhere (same words as the Leave list). */
const CHIPS: Record<LeaveStatus, ReactNode> = {
  approved: <Dot tone="ok">Approved</Dot>,
  pending: <Dot tone="warn">Waiting</Dot>,
  rejected: <Dot tone="rose">Not approved</Dot>,
  cancelled: <Dot tone="mute">Cancelled</Dot>,
};
export const LeaveStatusChip = ({ status }: { status: LeaveStatus }) => <>{CHIPS[status]}</>;

export function rangeLabel(l: Pick<LeaveRequest, "startDate" | "endDate">): string {
  return l.startDate === l.endDate ? longDate(l.startDate) : `${dayMonth(l.startDate)} - ${dayMonth(l.endDate)}`;
}

/** The leave types the database accepts (docs/contracts/workforce-leave.sql). Adding one needs a database change first. */
export const LEAVE_TYPE_OPTIONS: string[] = ["Annual leave", "Sick leave", "Emergency / family leave", "Personal leave", "Other"];
