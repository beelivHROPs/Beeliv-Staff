import type { Metadata } from "next";
import { connection } from "next/server";
import { getApplicantJobs, type ApplicantJob } from "@/lib/applicant/jobs";
import { sampleDataOn } from "@/lib/env/sample-data";
import { OverviewBody } from "@/components/applicant/OverviewBody";
import { publicJobsEnabled } from "@/lib/server/public-jobs/runtime";
import { liveApplicantJobs } from "@/lib/server/public-jobs/applicant-jobs";
import { withWeeklyFeaturedFirst } from "@/lib/jobs/rotation";

export const metadata: Metadata = { title: "Overview" };

/**
 * The approved Home design always. Jobs: real vacancies when the jobs backend is on; sample only in preview; else none.
 * "Roles for you" shows the first 4 open jobs: this week's rotation (new jobs first, older ones take turns weekly).
 */
export default async function ApplicantOverviewPage() {
  let jobs: ApplicantJob[] = [];
  if (publicJobsEnabled()) {
    try { jobs = await liveApplicantJobs(); } catch { jobs = []; }
  } else if (sampleDataOn()) jobs = await getApplicantJobs();
  await connection();
  return <OverviewBody jobs={withWeeklyFeaturedFirst(jobs, Date.now(), 4)} />;
}
