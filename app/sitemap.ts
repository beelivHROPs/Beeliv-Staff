import type { MetadataRoute } from "next";
import { TALENT_SITE } from "@/lib/public-site/job-seo";
import { getLivePublicJobs, publicJobsEnabled } from "@/lib/server/public-jobs/runtime";
import type { PublishedVacancy } from "@/lib/server/public-jobs/repository";

// Open jobs change through the day, so the sitemap is rebuilt at most once an hour.
export const revalidate = 3600;

/** The public pages Google should know about: Find jobs, sign up, sign in, and every job that is open now. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages: MetadataRoute.Sitemap = [
    { url: `${TALENT_SITE}/jobs`, changeFrequency: "daily", priority: 1 },
    { url: `${TALENT_SITE}/signup`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${TALENT_SITE}/login`, changeFrequency: "monthly", priority: 0.5 },
  ];
  if (!publicJobsEnabled()) return pages;
  const jobs: PublishedVacancy[] = [];
  try {
    for (let page = 1; page <= 4; page++) {
      const r = await getLivePublicJobs({ page, limit: 50 });
      jobs.push(...r.items);
      if (jobs.length >= r.total || r.items.length < 50) break;
    }
  } catch {
    return pages;
  }
  return [
    ...pages,
    ...jobs.filter((j) => j.availability !== "closed").map((j) => ({ url: `${TALENT_SITE}/jobs/${j.slug}`, lastModified: j.postedAt, changeFrequency: "weekly" as const, priority: 0.8 })),
  ];
}
