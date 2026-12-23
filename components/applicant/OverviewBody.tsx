"use client";

import type { ApplicantJob as Job } from "@/lib/applicant/jobs";
import { PhoneHome } from "./home/PhoneHome";
import { PtHome } from "@/components/talent-phone/PtHome";
import { useIsPhone } from "@/components/talent-phone/kit";

/**
 * Applicant Home at every width (project lead, 2026-10-24): the approved phone structure (one shared hero with search,
 * one "Your next step" card, "Roles for you"), widened for desktop with a quiet right rail. The old desktop Home
 * (dark banners, stat blocks, big serif greeting) was retired; its source is in the project history.
 */
export function OverviewBody({ jobs }: { jobs: Job[] }) {
  const phone = useIsPhone();
  // Phones (Stage 3, lead 2026-12-23): the new sheet design PT_AHome. Desktop and tablet keep PhoneHome unchanged.
  if (phone) return <PtHome jobs={jobs} />;
  return <PhoneHome jobs={jobs} />;
}
