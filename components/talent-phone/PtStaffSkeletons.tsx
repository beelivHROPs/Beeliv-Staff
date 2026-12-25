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
    <Frame label="Attendance" top={<BackTop title="Clock in" href="/staff" bell={false} />} gap={14}>
      <div className="flex min-h-[calc(100dvh-230px)] flex-col items-center justify-center gap-3.5">
        <Sk className="h-4 w-44 rounded-md" />
        <Sk className="h-[52px] w-52 rounded-xl" />
        <Sk className="h-3.5 w-24 rounded-md" />
        <Sk className="mt-[18px] size-[190px] rounded-full" />
        <Sk className="mt-[22px] h-3.5 w-60 rounded-md" />
        <Sk className="h-3.5 w-48 rounded-md" />
      </div>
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

/** Home top bar: avatar, greeting + name, bell. */
function HomeTop() {
  return (
    <header className="pt-top">
      <Sk className="size-12 flex-none rounded-full" />
      <span className="min-w-0 flex-1">
        <Sk className="h-3.5 w-24 rounded-md" />
        <Sk className="mt-2 h-6 w-40 rounded-lg" />
      </span>
      <Sk className="size-10 flex-none rounded-full" />
    </header>
  );
}

export function PtStaffHomeSk() {
  return (
    <Frame label="Home" top={<HomeTop />} gap={14}>
      <Sk className="h-[300px] w-full rounded-[26px]" />
      <Head w="w-28" />
      <div className="-mx-4 flex gap-3 overflow-hidden px-4">
        <Sk className="h-[92px] w-[66%] flex-none rounded-[20px]" />
        <Sk className="h-[92px] w-[66%] flex-none rounded-[20px]" />
      </div>
      <Sk className="h-[200px] w-full rounded-[24px]" />
    </Frame>
  );
}

export function PtStaffOnboardingSk() {
  return (
    <Frame label="Home" top={<HomeTop />} gap={18}>
      <Sk className="h-[300px] w-full rounded-[26px]" />
      <Head w="w-36" />
      <Sk className="-mt-2 h-1.5 w-full rounded-full" />
      <RowsCard n={4} />
      <Head w="w-32" />
      <RowsCard n={3} badge={false} />
    </Frame>
  );
}

export function PtStaffMoreSk() {
  return (
    <Frame label="More" top={<TitleTop title="More" />} gap={18}>
      <Sk className="h-[84px] w-full rounded-[22px]" />
      {[2, 1, 4, 3].map((n, i) => (
        <div key={i} className="flex flex-col gap-2">
          <Sk className="ml-1 h-3 w-24 rounded-md" />
          <RowsCard n={n} badge={false} />
        </div>
      ))}
    </Frame>
  );
}

/** SOP view (PT_Sop): player box, topic + title + line, about text. */
export function PtStaffSopSk() {
  return (
    <Frame label="SOP" top={<BackTop title="SOP" href="/staff/sops-training" bell={false} />} gap={14}>
      <Sk className="h-[190px] w-full rounded-[24px]" />
      <div className="flex flex-col gap-2">
        <Sk className="h-3 w-20 rounded-md" />
        <Sk className="h-7 w-64 rounded-lg" />
        <Sk className="h-3.5 w-44 rounded-md" />
      </div>
      <div className="flex flex-col gap-2">
        <Sk className="h-5 w-36 rounded-md" />
        <Sk className="h-3.5 w-full rounded-md" />
        <Sk className="h-3.5 w-4/5 rounded-md" />
      </div>
    </Frame>
  );
}

/** SOPs list (PT_Sops): continue card, topic tiles, pills, rows. */
export function PtStaffSopsSk() {
  return (
    <Frame label="SOPs & training" top={<BackTop title="SOPs & training" href="/staff/more" bell={false} />} gap={14}>
      <Sk className="h-[216px] w-full rounded-[26px]" />
      <Sk className="h-5 w-20 rounded-md" />
      <div className="flex gap-3 overflow-hidden">
        {[0, 1, 2].map((i) => <Sk key={i} className="h-[118px] w-[132px] flex-none rounded-[22px]" />)}
      </div>
      <div className="flex gap-2">{[0, 1, 2].map((i) => <Sk key={i} className="h-10 w-24 rounded-full" />)}</div>
      <RowsCard n={3} badge={false} />
    </Frame>
  );
}
