"use client";

/**
 * Staff phone More page (design sheet PT_SMore; same build as the applicant More page):
 *   serif "More" + bell; the violet person card (photo, name, role · outlet, chevron -> Profile); one card per group
 *   under a small uppercase heading, each row = 34px coloured tile, label + grey line, chevron; Sign out as a red card.
 * Every desktop sidebar destination is here (pilot-filtered the same way). Grey lines are real counts or plain words,
 * never a made-up number. On a computer this address shows the Staff home (the sidebar is the menu there).
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { PtBell, PtIcon, useIsPhone } from "@/components/talent-phone/kit";
import { usePilotMenu } from "@/lib/pilot/context";
import { pilotFilter } from "@/lib/pilot/menu";
import { SHOW_PROTOTYPE_CONTROLS } from "@/lib/prototype";
import { useCurrentAssignment, useSOPs, useStaffDocuments, useStaffProfile, useStaffRecords } from "@/lib/staff/hooks";
import { StaffAvatar } from "../StaffAvatar";
import { ModeSwitcher, useSignOut } from "../StaffShell";
import { needsAction } from "../documents/DocumentsPhone";

type Row = { href: string; label: string; line: string; icon: ReactNode; tile: [string, string] };

const VIOLET: [string, string] = ["#f1eefa", "#4f3aa8"];
const BLUE: [string, string] = ["#e0edf7", "#1f5f8b"];
const SAND: [string, string] = ["#f5ecd8", "#7a5d1e"];
const GREEN: [string, string] = ["#dcf1e4", "#1d6b3f"];
const GREY: [string, string] = ["#efecf1", "#4a434c"];

const i = (d: ReactNode) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
);
const CLOCK = i(<><circle cx="12" cy="12" r="8" /><path d="M12 8v4l3 2" /></>);
const BOOK = i(<><path d="M5 5h6a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H5z" /><path d="M19 5h-6v14h6z" /></>);
const SHIELD = i(<path d="M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z" />);
const WALLET = i(<><rect x="3" y="6" width="18" height="13" rx="2" /><path d="M16 12.5h2M3 10h18" /></>);
const HISTORY = i(<><path d="M4 12a8 8 0 1 0 2.3-5.6L4 8.5" /><path d="M4 4v4.5h4.5M12 8v4l3 2" /></>);
const HELP = i(<><circle cx="12" cy="12" r="8" /><path d="M9.8 9.5a2.3 2.3 0 0 1 4.4.8c0 1.6-2.2 2-2.2 3.4M12 16.5v.3" /></>);
const GEAR = i(<><circle cx="12" cy="12" r="3" /><path d="M12 3v2M12 19v2M4.2 7l1.7 1M18.1 16l1.7 1M4.2 17l1.7-1M18.1 8l1.7-1" /></>);

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

function MoreRow({ row }: { row: Row }) {
  return (
    <Link href={row.href} className="pt-more-row">
      <span className="pt-more-tile" style={{ background: row.tile[0], color: row.tile[1], ["--tf" as string]: row.tile[1] }}>{row.icon}</span>
      <span className="min-w-0 flex-1">
        {row.label}
        {row.line ? <span className="pt-more-line">{row.line}</span> : null}
      </span>
      <span className="text-[#a39ba6]">{PtIcon.chev(16)}</span>
    </Link>
  );
}

export function StaffMore() {
  const phone = useIsPhone();
  const router = useRouter();
  // The More tab only exists on phones; a computer has the sidebar, so this address shows the Staff home there.
  useEffect(() => {
    if (phone === false) router.replace("/staff");
  }, [phone, router]);
  if (phone !== true) return null;
  return <MorePage />;
}

function MorePage() {
  const { data: profile } = useStaffProfile();
  const { data: a } = useCurrentAssignment();
  const { data: docs } = useStaffDocuments();
  const { data: sops } = useSOPs();
  const { data: records } = useStaffRecords();
  const pilot = usePilotMenu();
  const signOut = useSignOut();

  const toUpload = (docs ?? []).filter(needsAction).length;
  const toRead = (sops ?? []).filter((s) => s.status !== "completed").length;
  const openRecords = (records ?? []).filter((r) => r.status === "open").length;
  const name = profile ? `${profile.firstName} ${profile.lastName}` : "";

  const groups: { heading: string; rows: Row[] }[] = [
    {
      heading: "My work",
      rows: [
        { href: "/staff/assignment", label: "My assignment", line: a ? [a.outlet.name, a.outlet.location].filter(Boolean).join(" · ") : "No assignment yet", icon: PtIcon.bag(18), tile: VIOLET },
        { href: "/staff/attendance/history", label: "Attendance history", line: "Your clock-ins and clock-outs", icon: CLOCK, tile: GREEN },
      ],
    },
    {
      heading: "Learning",
      rows: [{ href: "/staff/sops-training", label: "SOPs & training", line: sops ? (toRead ? `${toRead} to read` : "All read") : "", icon: BOOK, tile: BLUE }],
    },
    {
      heading: "My records",
      rows: [
        { href: "/staff/documents", label: "Documents", line: docs ? (toUpload ? `${toUpload} to upload` : "All up to date") : "", icon: PtIcon.doc(18), tile: SAND },
        { href: "/staff/payslips", label: "Payslips", line: "Your monthly pay", icon: WALLET, tile: GREEN },
        { href: "/staff/records", label: "Warnings & records", line: records ? (openRecords ? plural(openRecords, "open record") : "Nothing open on your record") : "", icon: SHIELD, tile: GREY },
        { href: "/staff/application-history", label: "Application history", line: "Jobs you applied for", icon: HISTORY, tile: GREY },
      ],
    },
    {
      heading: "Help and settings",
      rows: [
        { href: "/staff/profile", label: "Profile", line: "Your details", icon: PtIcon.user(18), tile: GREY },
        { href: "/staff/help", label: "Help & support", line: "Message Beeliv", icon: HELP, tile: GREEN },
        { href: "/staff/settings", label: "Settings", line: "Alerts, appearance, password", icon: GEAR, tile: GREY },
      ],
    },
  ];
  const shown = groups.map((g) => ({ ...g, rows: pilotFilter(g.rows, pilot) })).filter((g) => g.rows.length > 0);

  return (
    <div className="pt">
      <div className="pt-top">
        <h1 className="pt-h1 min-w-0 flex-1">More</h1>
        <PtBell />
      </div>
      <div className="pt-body" style={{ gap: 18 }}>
        <Link href="/staff/profile" className="pt-more-me">
          <span aria-hidden="true" className="pt-more-ring" />
          <span className="relative flex-none"><StaffAvatar name={name || "Staff"} photoUrl={profile?.avatarUrl} size={52} /></span>
          <span className="relative min-w-0 flex-1">
            <b className="block truncate text-[17px]">{name || "\u00a0"}</b>
            <span className="block truncate text-[13.5px] opacity-85">{a ? `${a.role} · ${a.outlet.name}` : (profile?.roleLabel ?? "Staff")}</span>
          </span>
          <span className="relative">{PtIcon.chev(20)}</span>
        </Link>
        {shown.map((g) => (
          <section key={g.heading}>
            <h2 className="pt-more-h">{g.heading}</h2>
            <div className="pt-card overflow-hidden">
              {g.rows.map((r) => <MoreRow key={r.label} row={r} />)}
            </div>
          </section>
        ))}
        <button type="button" onClick={() => void signOut()} className="pt-card pt-more-out">Sign out</button>
        {SHOW_PROTOTYPE_CONTROLS ? <ModeSwitcher compact /> : null}
      </div>
    </div>
  );
}
