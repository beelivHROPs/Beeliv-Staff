"use client";

/**
 * Find jobs on phones (design sheet PT_Jobs; lead 2026-12-23: same parts and sizes as the Admin phone pages).
 * Serif title + count + bell; round search with a filters button; one row of department pills; All | Saved;
 * the job-alert card; the role cards from Home. Search, filters, saved and alerts reuse the existing logic
 * (components/applicant/jobs/*), so nothing the desktop page can do is lost. Desktop never renders this.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import type { ApplicantJob as Job } from "@/lib/applicant/jobs";
import { useApplicantStore } from "@/lib/applicant/service";
import { useSavedJobs } from "@/lib/applicant/saved";
import { FilterBody } from "@/components/applicant/jobs/FilterBody";
import { FiltersSheet } from "@/components/applicant/jobs/FiltersSheet";
import { JobAlertSheet } from "@/components/applicant/jobs/JobAlertSheet";
import { JobAlertCard } from "@/components/applicant/jobs/JobAlertCard";
import { useJobAlert } from "@/components/applicant/jobs/alert-store";
import { EMPTY_FILTERS, LIST_SEARCH_KEY, activeFilterCount, alertCriteria, applyFilters, filtersToSearch, type JobFilters, type ListKey } from "@/components/applicant/jobs/filters";
import { RoleCard } from "./PtHome";
import { PtBell, PtIcon } from "./kit";

const PILLS = ["Front of house", "Kitchen", "Bar", "Management"] as const;
const FILTER = <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4" /></svg>;

export function PtJobs({ jobs, initialFilters, initialSaved }: { jobs: Job[]; initialFilters: JobFilters; initialSaved: boolean }) {
  const store = useApplicantStore();
  const savedIds = useSavedJobs();
  const alert = useJobAlert();
  const [filters, setFilters] = useState<JobFilters>(initialFilters);
  const [query, setQuery] = useState(initialFilters.q);
  const [savedView, setSavedView] = useState(initialSaved);
  const [sheet, setSheet] = useState(false);
  const [alertOpen, setAlertOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const [shell, setShell] = useState<HTMLElement | null>(null);
  useEffect(() => setShell(rootRef.current?.closest<HTMLElement>(".applicant-shell") ?? null), []);

  // Same URL + "back to the list" memory as the desktop page.
  useEffect(() => {
    const search = filtersToSearch(filters, savedView);
    try { window.sessionStorage.setItem(LIST_SEARCH_KEY, search); } catch { /* storage off: plain list link */ }
    const next = `${window.location.pathname}${search}`;
    if (next !== `${window.location.pathname}${window.location.search}`) window.history.replaceState(window.history.state, "", next);
  }, [filters, savedView]);

  const all = useMemo(() => applyFilters(jobs, filters), [jobs, filters]);
  const list = useMemo(() => (savedView ? all.filter((j) => savedIds.includes(j.id)) : all), [all, savedView, savedIds]);
  const openCount = jobs.filter((j) => !j.closed).length;
  const nf = activeFilterCount(filters);
  const toggle = (key: ListKey, value: string) => setFilters((f) => ({ ...f, [key]: f[key].includes(value) ? f[key].filter((v) => v !== value) : [...f[key], value] }));
  const applied = (j: Job) => store.applications.some((a) => a.vacancyId === j.id && a.lifecycle !== "draft");
  const ctx = { criteria: alertCriteria(filters), matchCount: all.length, newThisWeek: all.filter((j) => j.daysAgo < 7).length };

  return (
    <div className="pt" ref={rootRef}>
      <header className="pt-top">
        <div className="min-w-0 flex-1">
          <h1 className="pt-h1">Find jobs</h1>
          <span className="mt-[3px] block text-[13.5px] text-(--pt-muted)">{openCount === 1 ? "1 open role" : `${openCount} open roles`}</span>
        </div>
        <PtBell />
      </header>
      <div className="pt-body" style={{ gap: 14 }}>
        <div className="flex items-center gap-2.5">
          <form role="search" className="min-w-0 flex-1" onSubmit={(e) => { e.preventDefault(); setFilters((f) => ({ ...f, q: query.trim() })); (document.activeElement as HTMLElement | null)?.blur(); }}>
            <label className="pt-search">
              {PtIcon.search(18)}
              <span className="sr-only">Search roles</span>
              <input type="search" value={query} onChange={(e) => { setQuery(e.target.value); if (!e.target.value) setFilters((f) => ({ ...f, q: "" })); }} placeholder="Role, place or skill" autoComplete="off" />
            </label>
          </form>
          <button type="button" className="pt-rb size-12!" aria-label={nf ? `Filters, ${nf} on` : "Filters"} onClick={() => setSheet(true)}>
            {FILTER}
            {nf ? <span className="absolute top-[9px] right-[10px] size-2 rounded-full bg-(--pt-violet)" aria-hidden="true" /> : null}
          </button>
        </div>

        <div className="pt-pills" role="group" aria-label="Department">
          <button type="button" className="pt-pill" aria-pressed={filters.dept.length === 0} onClick={() => setFilters((f) => ({ ...f, dept: [] }))}>All</button>
          {PILLS.map((p) => (
            <button key={p} type="button" className="pt-pill" aria-pressed={filters.dept.length === 1 && filters.dept[0] === p} onClick={() => setFilters((f) => ({ ...f, dept: f.dept.length === 1 && f.dept[0] === p ? [] : [p] }))}>{p}</button>
          ))}
        </div>

        <div className="pt-seg" role="group" aria-label="Jobs list">
          <button type="button" aria-pressed={!savedView} onClick={() => setSavedView(false)}>All jobs</button>
          <button type="button" aria-pressed={savedView} onClick={() => setSavedView(true)}>Saved {savedIds.length ? savedIds.length : ""}</button>
        </div>

        {!savedView ? (
          <div className="pt-alert">
            <span className="min-w-0 flex-1">
              <span className="pt-alert-cap">{alert.on ? "Alert on" : "Job alert"}</span>
              <b className="mt-1 block text-[16px]">{alert.on ? "We'll email you new roles" : "Get new roles by email"}</b>
              <span className="mt-0.5 mb-2.5 block text-[13px] text-(--pt-muted)">{ctx.criteria.length ? ctx.criteria.join(" · ") : "Any role · weekly"}</span>
              <button type="button" className="pt-gbtn" onClick={() => setAlertOpen(true)}>{alert.on ? "Manage alert" : "Create alert"}</button>
            </span>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/applicant/job-alert-illustration.webp" alt="" aria-hidden="true" className="w-[92px] flex-none" />
          </div>
        ) : null}

        <div className="flex justify-between px-1 text-[13.5px] text-(--pt-muted)">
          <b className="text-(--pt-ink)">{list.length === 1 ? "1 role" : `${list.length} roles`}</b>
          <span>{filters.sort === "pay" ? "Highest pay first" : "Newest first"}</span>
        </div>

        {list.length ? (
          list.map((j) => <RoleCard key={j.id} job={j} applied={applied(j)} full />)
        ) : (
          <div className="pt-card flex flex-col items-center gap-3 px-5 py-8 text-center">
            <b className="text-[16px]">{savedView ? "No saved roles yet" : "No roles match"}</b>
            <span className="text-[14px] text-(--pt-muted)">{savedView ? "Tap the bookmark on a role to keep it here." : "Try fewer filters or another word."}</span>
            {!savedView && (nf || filters.q) ? <button type="button" className="pt-gbtn" onClick={() => { setQuery(""); setFilters((f) => ({ ...EMPTY_FILTERS, sort: f.sort })); }}>Clear search and filters</button> : null}
          </div>
        )}
      </div>

      <FiltersSheet open={sheet} onOpenChange={setSheet} container={shell} onReset={() => setFilters((f) => ({ ...EMPTY_FILTERS, q: f.q, sort: f.sort }))} resultCount={list.length}>
        <FilterBody filters={filters} idPrefix="pf" onLocation={(loc) => setFilters((f) => ({ ...f, loc }))} onPosted={(posted) => setFilters((f) => ({ ...f, posted }))} onToggle={toggle} />
      </FiltersSheet>
      <JobAlertSheet open={alertOpen} onOpenChange={setAlertOpen} container={shell}>
        <JobAlertCard criteria={ctx.criteria} matchCount={ctx.matchCount} newThisWeek={ctx.newThisWeek} />
      </JobAlertSheet>
    </div>
  );
}
