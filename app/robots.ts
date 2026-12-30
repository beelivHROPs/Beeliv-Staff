import type { MetadataRoute } from "next";
import { isProductionEnv } from "@/lib/env/sample-data";
import { TALENT_SITE } from "@/lib/public-site/job-seo";

/** Google may read the public job pages; signed-in screens and the API stay out. Test copies are never indexed. */
export default function robots(): MetadataRoute.Robots {
  if (!isProductionEnv()) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/applicant/", "/staff/", "/unavailable"] },
    sitemap: `${TALENT_SITE}/sitemap.xml`,
  };
}
