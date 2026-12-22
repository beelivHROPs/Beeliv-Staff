import type { Metadata } from "next";
import { getApplicantJobs, type ApplicantJob } from "@/lib/applicant/jobs";
import { sampleDataOn } from "@/lib/env/sample-data";
import { OverviewBody } from "@/components/applicant/OverviewBody";
import { publicJobsEnabled } from "@/lib/server/public-jobs/runtime";
import { liveApplicantJobs } from "@/lib/server/public-jobs/applicant-jobs";

export const metadata: Metadata = { title: "Overview" };

/**
 * The approved Home design always. Jobs: real vacancies when the jobs backend is on; sample only in preview; else none.
 * "Roles for you" shows the 4 newest open jobs: the list is sorted newest posted first, so a new job pushes the oldest off.
 */
export default async function ApplicantOverviewPage() {
  let jobs: ApplicantJob[] = [];
  if (publicJobsEnabled()) {
    try { jobs = await liveApplicantJobs(); } catch { jobs = []; }
  } else if (sampleDataOn()) jobs = await getApplicantJobs();
  const newestFirst = [...jobs].sort((a, b) => a.daysAgo - b.daysAgo);
  return <OverviewBody jobs={newestFirst} />;
}
