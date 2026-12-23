import { ApplicationDetailBody } from "@/components/applicant/ApplicationDetailBody";
import type { RolePhoto } from "@/components/applicant/ApplicationsBody";
import { getApplicantJobs, type ApplicantJob } from "@/lib/applicant/jobs";
import { sampleDataOn } from "@/lib/env/sample-data";
import { publicJobsEnabled } from "@/lib/server/public-jobs/runtime";
import { liveApplicantJobs } from "@/lib/server/public-jobs/applicant-jobs";

type Params = Promise<{ id: string }>;

export default async function ApplicantApplicationDetailPage({ params }: { params: Params }) {
  const { id } = await params;
  // Application data lives in the client-side store (service.ts); lookup, the draft
  // redirect and the not-found state are handled inside the client component.
  // The job list is only used for the role photo in the header (prototype DK_AAppDetail).
  let jobs: ApplicantJob[] = [];
  if (publicJobsEnabled()) {
    try { jobs = await liveApplicantJobs(); } catch { jobs = []; }
  } else if (sampleDataOn()) jobs = await getApplicantJobs();
  const photos: Record<string, RolePhoto> = {};
  for (const j of jobs) photos[j.id] = { image: j.image, department: j.department, process: j.recruitmentProcess };
  return <ApplicationDetailBody applicationId={id} photos={photos} />;
}
