"use client";

/**
 * Public (signed-out) mode for the phone job screens (lead 2026-12-27): the public /jobs pages on phones use the
 * same approved PT_Jobs / PT_Job screens as the Talent app. Inside <PtPublic>, links go to the public pages, Save is
 * the guest bookmark (lib/jobs/guest-saved.ts), Apply goes to sign-up, and nothing reads the applicant's own data.
 * Outside it (the Talent app) nothing changes.
 */
import { createContext, useContext, type ReactNode } from "react";
import { useSavedJobs } from "@/lib/applicant/saved";
import { toggleGuestSavedJob, useGuestSavedJobs } from "@/lib/jobs/guest-saved";
import { toggleSaveWithToast } from "@/components/applicant/jobs/SaveJobButton";
import "./pt.css";

const PublicContext = createContext(false);

export function PtPublic({ children }: { children: ReactNode }) {
  return <PublicContext.Provider value={true}>{children}</PublicContext.Provider>;
}

export function usePtPublic() {
  return useContext(PublicContext);
}

/** Saved jobs for whoever is looking: the applicant's list in the Talent app, the guest bookmarks on the public site. */
export function usePtSaved(): { ids: string[]; toggle: (id: string) => void } {
  const pub = usePtPublic();
  const mine = useSavedJobs();
  const guest = useGuestSavedJobs();
  return pub ? { ids: guest, toggle: toggleGuestSavedJob } : { ids: mine, toggle: toggleSaveWithToast };
}

/** Where a role opens. */
export const jobHref = (pub: boolean, id: string) => (pub ? `/jobs/${id}` : `/applicant/jobs/${id}`);
