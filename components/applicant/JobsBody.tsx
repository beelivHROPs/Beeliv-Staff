"use client";

import { Bell, Check, ChevronRight } from "@/components/applicant/icons";
import type { ApplicantJob as Job } from "@/lib/applicant/jobs";
import { useApplicantStore } from "@/lib/applicant/service";
import { useSavedJobs } from "@/lib/applicant/saved";
import { JobAlertCard } from "./jobs/JobAlertCard";
import { JobAlertSheet } from "./jobs/JobAlertSheet";
import { useJobAlert } from "./jobs/alert-store";
import { JobCard } from "./jobs/JobCard";
import { JobsExplorer, type AlertSlots } from "@/components/shared/jobs/JobsExplorer";
import type { JobFilters } from "./jobs/filters";
import { useIsPhone } from "@/components/talent-phone/kit";
import { PtJobs } from "@/components/talent-phone/PtJobs";

/** Wireframe jobsPage(): .jhero, then the shared search + filters + list (components/shared/jobs/JobsExplorer). */
export function JobsBody({ jobs, initialFilters, initialSaved }: { jobs: Job[]; initialFilters: JobFilters; initialSaved: boolean }) {
  const store = useApplicantStore();
  const savedIds = useSavedJobs();
  const alert = useJobAlert();
  const phone = useIsPhone();

  const stateFor = (job: Job) => ({
    applied: store.applications.some((a) => a.vacancyId === job.id && a.lifecycle !== "draft"),
    draft: store.applications.some((a) => a.vacancyId === job.id && a.lifecycle === "draft"),
  });

  const alertSlots: AlertSlots = {
    strip: (open) => (
      <div className={`flex items-center gap-3 rounded-2xl px-4 py-3 ${alert.on ? "bg-(--ap-ok-bg)" : "bg-(--ap-tint)"}`}>
        <span className={`flex size-7 shrink-0 items-center justify-center rounded-full text-white ${alert.on ? "bg-(--ap-ok)" : "bg-(--ap-violet)"}`}>
          {alert.on ? <Check className="size-4" strokeWidth={2.6} aria-hidden="true" /> : <Bell className="size-4" aria-hidden="true" />}
        </span>
        <span className="min-w-0 flex-1 text-[15px] text-(--ap-ink)">{alert.on ? "Job alert created" : "Get new roles first"}</span>
        <button type="button" onClick={open} className="ap-btn ap-btn-q shrink-0 gap-0.5 text-[15px] text-(--ap-violet)">
          {alert.on ? "Manage" : "Create alert"}
          <ChevronRight className="size-4" aria-hidden="true" />
        </button>
      </div>
    ),
    card: ({ className, ...c }) => <JobAlertCard criteria={c.criteria} matchCount={c.matchCount} newThisWeek={c.newThisWeek} className={className} />,
    sheet: ({ open, onOpenChange, container, ...c }) => (
      <JobAlertSheet open={open} onOpenChange={onOpenChange} container={container}>
        <JobAlertCard criteria={c.criteria} matchCount={c.matchCount} newThisWeek={c.newThisWeek} />
      </JobAlertSheet>
    ),
  };

  // Phones get the new phone page (design sheet PT_Jobs); desktop below is unchanged.
  if (phone) return <PtJobs jobs={jobs} initialFilters={initialFilters} initialSaved={initialSaved} />;
  return (
    <div>
      {/* .jhero */}
      {/* Prototype DK_AJobs header: eyebrow + headline with the search bar under it, photo on the right in a curved frame. */}
      <section className="relative pt-1.5 pb-[18px] max-[767px]:sr-only min-[1101px]:min-h-[200px] min-[1101px]:pb-0">
        {/* Header art: desktop only (project lead). */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/jobs/restaurant-supervisor.jpg" alt="" aria-hidden="true" className="pointer-events-none absolute top-0 right-0 hidden h-[200px] w-[440px] rounded-[0_28px_28px_140px] object-cover shadow-[0_1px_2px_rgba(28,18,40,.05),0_18px_40px_-24px_rgba(28,18,40,.45)] min-[1101px]:block" />
        <div className="ap-eb">Hospitality jobs</div>
        <h1 className="ap-serif mt-2 text-[44px] max-[767px]:mt-0 max-[767px]:text-[28px] min-[768px]:max-[1100px]:text-[44px]">
          Find your next <span className="text-(--ap-violet)">opportunity.</span>
        </h1>
      </section>

      <JobsExplorer
        jobs={jobs}
        initialFilters={initialFilters}
        initialSaved={initialSaved}
        savedIds={savedIds}
        searchClassName="min-[1101px]:relative min-[1101px]:z-[1] min-[1101px]:-mt-[92px] min-[1101px]:mb-9 min-[1101px]:max-w-[calc(100%-480px)]"
        renderCard={(job) => <JobCard job={job} state={stateFor(job)} />}
        alert={alertSlots}
      />
    </div>
  );
}
