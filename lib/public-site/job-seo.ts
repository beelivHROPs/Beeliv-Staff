import type { PublishedVacancy } from "@/lib/server/public-jobs/repository";

/** The Talent site's public address: page links, the sitemap and Google's job data all use it. */
export const TALENT_SITE = "https://talent.beeliv.co";

const TYPE: Record<string, string> = { "full-time": "FULL_TIME", "part-time": "PART_TIME", contract: "CONTRACTOR", temporary: "TEMPORARY", internship: "INTERN" };
const UNIT: Record<string, string> = { monthly: "MONTH", weekly: "WEEK", daily: "DAY", hourly: "HOUR", yearly: "YEAR", annually: "YEAR" };

/** A one-line search summary from the job's own "about" text (about 155 characters, cut at a word). */
export function jobSummary(v: Pick<PublishedVacancy, "about" | "title" | "companyName" | "location">): string {
  const text = (v.about || "").replace(/\s+/g, " ").trim();
  if (!text) return `${v.title} at ${v.companyName}${v.location ? `, ${v.location}` : ""}. Apply on Beeliv Hospitality.`;
  if (text.length <= 155) return text;
  const cut = text.slice(0, 155);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), 120)).replace(/[,.;:\s]+$/, "")}…`;
}

const list = (title: string, items: string[]) => (items.length ? `<p><strong>${title}</strong></p><ul>${items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>` : "");
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * Google's job listing data (schema.org JobPosting) for one OPEN job, built only from what the public job page
 * already shows. Pay is included only when the job shows it publicly (the projection drops hidden pay).
 */
export function jobPostingData(v: PublishedVacancy): Record<string, unknown> {
  const description = [v.about ? `<p>${esc(v.about)}</p>` : "", list("Responsibilities", v.responsibilities), list("Requirements", v.essential)].join("");
  const type = TYPE[v.employmentType.toLowerCase()];
  const pay = v.salary && (v.salary.min ?? v.salary.max) != null
    ? {
        "@type": "MonetaryAmount",
        currency: "NGN",
        value: {
          "@type": "QuantitativeValue",
          ...(v.salary.min != null ? { minValue: v.salary.min } : {}),
          ...(v.salary.max != null ? { maxValue: v.salary.max } : {}),
          unitText: UNIT[v.salary.frequency.toLowerCase()] ?? "MONTH",
        },
      }
    : null;
  return {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: v.title,
    description: description || esc(jobSummary(v)),
    identifier: { "@type": "PropertyValue", name: "Beeliv Hospitality", value: v.reference },
    datePosted: v.postedAt,
    validThrough: `${v.closesOn}T23:59:59+01:00`,
    ...(type ? { employmentType: type } : {}),
    hiringOrganization: { "@type": "Organization", name: v.companyName },
    jobLocation: { "@type": "Place", address: { "@type": "PostalAddress", addressLocality: v.location, addressCountry: "NG" } },
    ...(pay ? { baseSalary: pay } : {}),
    directApply: true,
    url: `${TALENT_SITE}/jobs/${v.slug}`,
  };
}

/** Safe to drop inside a <script type="application/ld+json"> tag. */
export const jsonLd = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c");
