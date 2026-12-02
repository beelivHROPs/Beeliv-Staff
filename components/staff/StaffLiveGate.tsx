"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { ComingSoonScreen } from "@/components/shared/ComingSoonScreen";

/**
 * Live Staff (lead rule 2026-11-21): real data or "Coming soon", never sample data and never an error-looking panel.
 * These approved screens have no backend yet. Real today: Home, My Assignment, Profile, Documents, Schedule, Attendance, Leave, Warnings & Records, Notifications, Settings, Help, Search.
 */
// Forms & tests are live since docs/contracts/forms.sql; nothing is "Coming soon" now. Add a prefix here to hide a screen again.
const SOON: { prefix: string; title: string }[] = [];

export function StaffLiveGate({ live, children }: { live: boolean; children: ReactNode }) {
  const pathname = usePathname();
  const soon = live ? SOON.find((s) => pathname === s.prefix || pathname.startsWith(`${s.prefix}/`)) : undefined;
  return soon ? <ComingSoonScreen title={soon.title} /> : <>{children}</>;
}
