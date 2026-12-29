"use client"; // Error boundaries must be Client Components

import { useReportCrash } from "@/components/shared/crash-report";
import { AreaError } from "@/components/shared/AreaError";

// Applicant area error screen. Next 16.3 recovery prop is `retry` (`reset` only clears state without refetching).
export default function ApplicantError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useReportCrash(error);
  return <AreaError kind="error" homeHref="/applicant" digest={error.digest} onRetry={() => retry()} />;
}
