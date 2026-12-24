import type { Metadata } from "next";
import { Suspense } from "react";
import { PhoneToJobs } from "@/components/applicant/search/PhoneToJobs";
import { ApplicantSearchPage } from "@/components/applicant/search/ApplicantSearchPage";
import {publicJobsEnabled} from '@/lib/server/public-jobs/runtime';
import {LiveJobsList,type JobSearchParams} from '@/components/shared/jobs/LiveJobsList';

export const metadata: Metadata = { title: "Search" };

export default async function Page({searchParams}:{searchParams:Promise<JobSearchParams>}) {
  const toJobs = <Suspense fallback={null}><PhoneToJobs /></Suspense>;
  if(publicJobsEnabled())return <>{toJobs}<LiveJobsList params={await searchParams} applicant/></>;
  return <>{toJobs}<ApplicantSearchPage /></>;
}
