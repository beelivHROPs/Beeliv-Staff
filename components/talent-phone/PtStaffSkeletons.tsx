/**
 * Staff phone loading shimmers (Stage 3): each drawn on the frame of its finished Staff phone page (same top bar,
 * cards and shapes), so nothing jumps when the data arrives. <PhoneOr> shows the phone one below 768px and keeps
 * the desktop shimmer untouched above it (CSS only, so it works on the server too).
 */
import type { ReactNode } from "react";
import { BackTop, Frame, Head, RowsCard, Seg, Sk, TitleTop } from "./PtSkeletons";

export function PhoneOr({ phone, children }: { phone: ReactNode; children: ReactNode }) {
  return (
    <>
      <div className="min-[768px]:hidden">{phone}</div>
      <div className="max-[767px]:hidden">{children}</div>
    </>
  );
}

export function PtStaffScheduleSk() {
  return (
    <Frame label="Schedule" top={<TitleTop title="Schedule" />} gap={14}>
      <Sk className="h-[72px] w-full rounded-[20px]" />
      <Head />
      <RowsCard n={2} />
      <Head w="w-28" />
      <RowsCard n={3} />
    </Frame>
  );
}

export function PtStaffShiftSk() {
  return (
    <Frame label="Shift" top={<BackTop title="Shift" href="/staff/schedule" />} gap={14}>
      <Sk className="h-[236px] w-full rounded-[24px]" />
      <RowsCard n={4} badge={false} />
      <Sk className="h-[96px] w-full rounded-[22px]" />
    </Frame>
  );
}

export function PtStaffAttendanceSk() {
  return (
    <Frame label="Attendance" top={<BackTop title="Attendance" href="/staff" />} gap={14}>
      <div className="flex flex-col items-center gap-2.5 py-2">
        <Sk className="h-4 w-44 rounded-md" />
        <Sk className="h-11 w-52 rounded-xl" />
        <Sk className="h-3.5 w-24 rounded-md" />
        <Sk className="mt-4 size-[190px] rounded-full" />
        <Sk className="mt-3 h-3.5 w-60 rounded-md" />
      </div>
      <Sk className="h-[210px] w-full rounded-[24px]" />
    </Frame>
  );
}

export function PtStaffAttHistorySk({ title = "Attendance" }: { title?: string }) {
  return (
    <Frame label={title} top={<BackTop title={title} href="/staff/attendance" />} gap={14}>
      <Seg />
      <Sk className="h-[112px] w-full rounded-[22px]" />
      <RowsCard n={4} />
    </Frame>
  );
}

export function PtStaffLeaveSk() {
  return (
    <Frame label="Leave" top={<TitleTop title="Leave" />} gap={14}>
      <Sk className="h-[230px] w-full rounded-[24px]" />
      <Sk className="h-[76px] w-full rounded-[22px]" />
      <Head w="w-36" />
      <RowsCard n={3} />
    </Frame>
  );
}

export function PtStaffDocumentsSk() {
  return (
    <Frame label="Documents" top={<TitleTop title="Documents" />} gap={14}>
      <Seg />
      <RowsCard n={3} />
      <Sk className="h-3.5 w-4/5 rounded-md" />
    </Frame>
  );
}

export function PtStaffNotificationsSk() {
  return (
    <Frame label="Notifications" top={<BackTop title="Notifications" href="/staff" bell={false} />} gap={12}>
      <Seg />
      <RowsCard n={4} />
      <Sk className="h-[64px] w-full rounded-[22px]" />
    </Frame>
  );
}

/** Pages still on the list layout (Records, SOPs, Settings, Help, Profile, Assignment): title bar + rows. */
export function PtStaffListSk({ title, href = "/staff/more", rows = 4 }: { title: string; href?: string; rows?: number }) {
  return (
    <Frame label={title} top={<BackTop title={title} href={href} />} gap={14}>
      <RowsCard n={rows} />
      <RowsCard n={2} badge={false} />
    </Frame>
  );
}
