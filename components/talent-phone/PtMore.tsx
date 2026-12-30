"use client";

/**
 * Stage 3 phone More page (design sheet PT_AMore; same build as the Admin phone More page, PA_More):
 *   serif "More" + bell; the violet person card (photo, name, role, chevron -> Profile); one card per group under a
 *   small uppercase heading, each row = 34px coloured tile, label + grey line, chevron; Sign out as a red card (no icon).
 * Grey lines are real counts from the store, or a plain description (never a made-up number).
 */
import Link from "next/link";
import type { ReactNode } from "react";
import { useLogout, ModeSwitcher } from "@/components/applicant/AppShell";
import { useJobAlert } from "@/components/applicant/jobs/alert-store";
import { useAvatarState } from "@/lib/applicant/avatar";
import { useSavedJobs } from "@/lib/applicant/saved";
import { useApplicantNames, useApplicantStore } from "@/lib/applicant/service";
import { SHOW_PROTOTYPE_CONTROLS } from "@/lib/prototype";
import { PUBLIC_SITE_HOME } from "@/lib/public-site/site-url";
import { PtAvatar, PtBell, PtIcon } from "./kit";

type Row = { href: string; label: string; line: string; icon: ReactNode; tile: [string, string] };

const VIOLET: [string, string] = ["#f6eefa", "#5b087b"];
const BLUE: [string, string] = ["#e0edf7", "#1f5f8b"];
const SAND: [string, string] = ["#f5ecd8", "#7a5d1e"];
const CLAY: [string, string] = ["#fde7dc", "#8a3b12"];
const GREEN: [string, string] = ["#dcf1e4", "#1d6b3f"];
const GREY: [string, string] = ["#efecf1", "#4a434c"];

const i = (d: ReactNode) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
);
const HELP = i(<><circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 0 1 4.8.9c0 1.6-2.3 2.1-2.3 3.6M12 17h.01" /></>);
const GEAR = i(<><circle cx="12" cy="12" r="3" /><path d="M12 3v2M12 19v2M4.2 7l1.7 1M18.1 16l1.7 1M4.2 17l1.7-1M18.1 8l1.7-1" /></>);
const GLOBE = i(<><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.7 3.5 5.7 3.5 9s-1 6.3-3.5 9c-2.5-2.7-3.5-5.7-3.5-9s1-6.3 3.5-9" /></>);

function MoreRow({ row }: { row: Row }) {
  return (
    <Link href={row.href} className="pt-more-row">
      <span className="pt-more-tile" style={{ background: row.tile[0], color: row.tile[1], ["--tf" as string]: row.tile[1] }}>{row.icon}</span>
      <span className="min-w-0 flex-1">
        {row.label}
        <span className="pt-more-line">{row.line}</span>
      </span>
      <span className="text-[#a39ba6]">{PtIcon.chev(16)}</span>
    </Link>
  );
}

export function PtMore() {
  const store = useApplicantStore();
  const { gender } = useAvatarState();
  const names = useApplicantNames(gender);
  const saved = useSavedJobs();
  const alert = useJobAlert();
  const logout = useLogout();
  const staff = store.profile.staffEntitlement.granted;

  const upcoming = store.interviews.filter((v) => v.status === "scheduled").length;
  const toDo = store.documents.filter((d) => d.status === "action-required").length;
  const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

  const groups: { heading: string; rows: Row[] }[] = [
    {
      heading: "My job search",
      rows: [
        { href: "/applicant/interviews", label: "Interviews & tests", line: upcoming ? `${plural(upcoming, "interview")} coming up` : "Nothing scheduled", icon: PtIcon.cal(18), tile: BLUE },
        { href: "/applicant/jobs?saved=1", label: "Saved jobs", line: saved.length ? `${saved.length} saved` : "None saved yet", icon: PtIcon.save(18), tile: VIOLET },
        { href: "/applicant/jobs", label: "Job alerts", line: alert.on ? `${alert.freq} emails` : "Off", icon: PtIcon.bell(18), tile: SAND },
      ],
    },
    {
      heading: "My details",
      rows: [
        ...(staff ? [{ href: "/applicant/staff-access", label: "Staff Hub", line: "Your shifts, leave and pay", icon: PtIcon.bag(18), tile: GREEN }] : []),
        { href: "/applicant/documents", label: "Documents", line: toDo ? `${toDo} to upload` : "Your CV and files", icon: PtIcon.doc(18), tile: CLAY },
      ],
    },
    {
      heading: "Help and settings",
      rows: [
        { href: "/applicant/help", label: "Help & support", line: "Message Beeliv", icon: HELP, tile: GREEN },
        { href: "/applicant/settings", label: "Settings", line: "Alerts, appearance, password", icon: GEAR, tile: GREY },
        { href: PUBLIC_SITE_HOME, label: "Beeliv website", line: "Back to beeliv.co", icon: GLOBE, tile: GREY },
      ],
    },
  ];

  return (
    <div className="pt">
      <div className="pt-top">
        <h1 className="pt-h1 min-w-0 flex-1">More</h1>
        <PtBell />
      </div>
      <div className="pt-body" style={{ gap: 18 }}>
        <Link href="/applicant/profile" className="pt-more-me">
          <span aria-hidden="true" className="pt-more-ring" />
          <span className="relative flex-none"><PtAvatar size={52} /></span>
          <span className="relative min-w-0 flex-1">
            <b className="block truncate text-[17px]">{names.full}</b>
            <span className="text-[13.5px] opacity-85">{staff ? "Applicant · Staff" : "Applicant"}</span>
          </span>
          <span className="relative">{PtIcon.chev(20)}</span>
        </Link>
        {groups.map((g) => (
          <section key={g.heading}>
            <h2 className="pt-more-h">{g.heading}</h2>
            <div className="pt-card overflow-hidden">
              {g.rows.map((r) => <MoreRow key={r.label} row={r} />)}
            </div>
          </section>
        ))}
        <button type="button" onClick={logout} className="pt-card pt-more-out">Sign out</button>
        {SHOW_PROTOTYPE_CONTROLS ? <ModeSwitcher mode={store.mode} compact /> : null}
      </div>
    </div>
  );
}
