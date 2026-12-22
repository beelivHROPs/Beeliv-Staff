"use client";

import { useMemo } from "react";
import { AccountSetup } from "@/components/shared/setup/AccountSetup";
import { createStaffSetupService } from "@/lib/staff/setup-service";
import { PROFILE_STEP_COPY } from "@/lib/staff/onboarding-checklist";
import type { AuthMode } from "@/lib/auth/mode";
import { sendLiveStaffDocument } from "@/lib/staff/document-transport";
import { compressPhoto } from "@/lib/staff/own-photo";

/** Optional setup photo: saved after setup finishes, the same way Profile saves it. */
async function uploadSetupPhoto(file: File): Promise<void> {
  await sendLiveStaffDocument("profile-photo", await compressPhoto(file));
}

/**
 * First-time account setup for an invited Staff member (Talent app, "staff" entitlement).
 * Calls the same real setup requests as Client/Admin. SETUP-ONLY: no Staff business data.
 * Documents (passport photo, NIN copy, next of kin, education), bank/NIN and optional consent
 * are NOT part of setup; they stay on the Home checklist and never block.
 */
export function SetupBody({ mode }: { mode: AuthMode }) {
  const service = useMemo(() => createStaffSetupService(mode), [mode]);
  return <AccountSetup portal="staff" mode={mode} service={service} brand="Beeliv Staff" what="Your Staff Hub" home="/staff" profileSteps={[...PROFILE_STEP_COPY]} uploadPhoto={uploadSetupPhoto} />;
}
