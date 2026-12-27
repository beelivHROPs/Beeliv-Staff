import type { ApplicantJob } from "@/lib/applicant/jobs";
import { PublicJobCard } from "./jobs/PublicJobCard";
import { JOB_DETAIL } from "@/lib/public-site/job-content";
import { ROUTES } from "@/lib/public-site/content";
import { PageHeader } from "./PageHeader";
import { SiteFooter } from "./SiteFooter";
import { MenuProvider } from "./SiteHeader";
import { Reveal, TextLink } from "./kit";
import { ShareSheetHost } from "@/components/shared/ShareSheet";
import { T, stagger } from "./primitives";
import { PtJob } from "@/components/talent-phone/PtJob";
import { PtPublic } from "@/components/talent-phone/public-mode";
import { JobBody } from "@/components/applicant/JobBody";
import { newsreader } from "@/components/applicant/fonts";
import "@/app/applicant/applicant.css";
import "@/app/applicant/applicant-buttons.css";

/**
 * Job detail (public). Used by app/(public)/jobs/[id]/page.tsx (real job + related jobs) and its loading.tsx.
 *
 * Lead 2026-12-27: the public page shows the Talent app's own job detail, in public mode (guest Save,
 * Apply = sign-up with the job id, no applicant data, no match tag). Phones get the approved PT_Job screen;
 * desktop and tablet get JobBody (the Applicant desktop page) under the public site's menu bar.
 * "More roles like this" and the site footer stay.
 */
export function JobDetailBody({ job, related }: { job: ApplicantJob; related: ApplicantJob[] }) {
  return (
    <>
    {/* Phones (lead 2026-12-27): the approved PT_Job screen, in public mode (Apply = sign-up, guest Save). */}
    <div className="min-[768px]:hidden">
      <PtPublic>
        <PtJob job={job} />
      </PtPublic>
    </div>
    {/* Desktop and tablet (display: contents adds no box). */}
    <div className="contents max-[767px]:hidden">
    <MenuProvider>
      <PageHeader activeHref={ROUTES.jobs} />

      {/* Desktop and tablet (lead 2026-12-27): the Talent app's own job detail page, in public mode. */}
      <div className={`applicant-shell ${newsreader.variable}`} style={{ zoom: 1 }}>
        <div className="mx-auto max-w-[1360px] px-7 pt-8 pb-16 min-[1361px]:px-10 min-[1600px]:max-w-[1240px]">
          <PtPublic>
            <JobBody job={job} />
          </PtPublic>
        </div>
      </div>

      {/* More roles like this */}
      {related.length > 0 && (
        <section className="flex flex-col gap-5 border-t border-(--soft-border) bg-white py-14 pl-5 wf-d:gap-8 wf-d:px-[calc(96*var(--u))] wf-d:py-[calc(96*var(--u))]">
          <Reveal className="flex items-end justify-between gap-8 pr-5 wf-d:pr-0">
            <h2 className="ps-serif max-w-none pr-5 [--fs-d:41] [--fs-m:30] wf-d:pr-0">
              <T>{JOB_DETAIL.relatedTitle}</T>
            </h2>
            <TextLink href={ROUTES.jobs} label={JOB_DETAIL.relatedCta} className="hidden shrink-0 wf-d:inline-flex" />
          </Reveal>

          <div className="ps-swipe flex gap-3.5 pr-5 wf-d:grid wf-d:grid-cols-3 wf-d:gap-6 wf-d:overflow-visible wf-d:pr-0">
            {related.map((r, i) => (
              <Reveal key={r.id} delay={stagger(i)} className="w-[308px] shrink-0 wf-d:w-auto">
                <PublicJobCard job={r} />
              </Reveal>
            ))}
          </div>

          <TextLink href={ROUTES.jobs} label={JOB_DETAIL.relatedCta} className="mr-5 wf-d:hidden" />
        </section>
      )}

      <ShareSheetHost />
      <SiteFooter />

    </MenuProvider>
    </div>
    </>
  );
}
