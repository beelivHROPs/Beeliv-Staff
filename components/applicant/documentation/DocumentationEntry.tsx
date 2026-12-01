"use client";

import { isLiveApplicant } from "@/lib/applicant/service";
import { useIsClient } from "@/components/applicant/motion";
import { DocumentationBody } from "./DocumentationBody";
import { LiveDocumentation } from "./LiveDocumentation";
import { DocumentationSkeleton } from "./states";

/** Live: the real documentation step. Prototype: the full sample form (it stays in the browser). */
export function DocumentationEntry({ applicationId }: { applicationId: string }) {
  // Live mode is set in the browser, so the choice waits for it (the server and first paint show the skeleton).
  if (!useIsClient()) return <DocumentationSkeleton />;
  return isLiveApplicant() ? <LiveDocumentation applicationId={applicationId} /> : <DocumentationBody applicationId={applicationId} />;
}
