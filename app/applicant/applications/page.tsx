import type { Metadata } from "next";
import { getApplicantJobs, type ApplicantJob } from "@/lib/applicant/jobs";
import { sampleDataOn } from "@/lib/env/sample-data";
import { ApplicationsBody, type RolePhoto } from "@/components/applicant/ApplicationsBody";
import { publicJobsEnabled } from "@/lib/server/public-jobs/runtime";
import { liveApplicantJobs } from "@/lib/server/public-jobs/applicant-jobs";

export const metadata: Metadata = { title: "My Applications" };

/** Same job source as Find Jobs, only to show each application's role photo (prototype DK_AApps). */
export default async function ApplicantApplicationsPage() {
  let jobs: ApplicantJob[] = [];
  if (publicJobsEnabled()) {
    try { jobs = await liveApplicantJobs(); } catch { jobs = []; }
  } else if (sampleDataOn()) jobs = await getApplicantJobs();
  const photos: Record<string, RolePhoto> = {};
  for (const j of jobs) photos[j.id] = { image: j.image, department: j.department, process: j.recruitmentProcess };
  return <ApplicationsBody photos={photos} />;
}
