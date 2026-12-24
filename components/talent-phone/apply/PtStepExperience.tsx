"use client";

/**
 * Apply step 2 on phones (design sheet PT_ApplyExp): employment history as rows (from the profile), "Add a role",
 * then the step's own fields with labels above, and chips for what the applicant is willing to work.
 * Options are the same lists the desktop step uses; only roles the applicant saved are listed.
 * Adding or editing a role opens the full desktop step (same saving to the profile).
 */
import { useState } from "react";
import { DatePicker } from "@/components/applicant/form-fields";
import { SelectMenu } from "@/components/applicant/SelectMenu";
import { SALARY_BANDS, SECTOR_OPTIONS } from "@/lib/applicant/reference-data";
import { useApplicantStore } from "@/lib/applicant/service";
import type { ApplyFormData } from "@/lib/applicant/types";
import { AVAILABILITY, LOCATIONS, StepExperience, YEARS } from "@/components/applicant/apply/StepExperience";
import { Field } from "@/components/applicant/apply/parts";
import { PtIcon } from "../kit";

type SetForm = <K extends keyof ApplyFormData>(k: K, v: ApplyFormData[K]) => void;
const CHEVRON = <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#9a929c" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>;
const CHECK = <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10" /></svg>;
const PLUS = <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>;

function todayIso(): string {
  const t = new Date();
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
}

export function PtChipToggle({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" aria-pressed={on} onClick={onClick} className="pt-tog">{on ? CHECK : null}{children}</button>;
}

export function PtStepExperience({ form, set, toggleSector }: { form: ApplyFormData; set: SetForm; toggleSector: (s: string) => void }) {
  const history = useApplicantStore().profile.employmentHistory;
  const [full, setFull] = useState(false);
  if (full) {
    return (
      <div className="flex flex-col gap-3">
        <StepExperience form={form} set={set} toggleSector={toggleSector} />
        <button type="button" className="pt-gbtn h-11! w-full" onClick={() => setFull(false)}>Done</button>
      </div>
    );
  }
  const willing: [string, keyof ApplyFormData][] = [["Shifts", "willingShifts"], ["Weekends", "willingWeekends"], ["Public holidays", "willingHolidays"]];

  return (
    <div className="flex flex-col gap-3.5">
      <section className="flex flex-col gap-1.5" aria-label="Employment history">
        <h2 className="pt-h2">Employment history</h2>
        {history.length ? (
          <div className="pt-card overflow-hidden">
            {history.map((h, i) => (
              <button key={`${h.role}-${h.company}-${i}`} type="button" className="pt-row w-full text-left" onClick={() => setFull(true)} aria-label={`Edit ${h.role} at ${h.company}`}>
                <span className={`flex size-10 flex-none items-center justify-center rounded-[13px] ${i === 0 ? "bg-[#f6eefa] text-(--pt-violet)" : "bg-[#efecf1] text-[#4a434c]"}`}>{PtIcon.bag(18)}</span>
                <span className="min-w-0 flex-1"><span className="pt-nm">{h.role} · {h.company}</span>{h.period ? <span className="pt-sub">{h.period}</span> : null}</span>
                {CHEVRON}
              </button>
            ))}
          </div>
        ) : null}
        <button type="button" className="pt-gbtn h-11! w-full" onClick={() => setFull(true)}>{PLUS}Add a role</button>
      </section>

      <Field label="Hospitality experience" htmlFor="ap-years">
        <SelectMenu id="ap-years" value={form.yearsExperience} options={YEARS} onChange={(v) => set("yearsExperience", v)} />
      </Field>
      <Field label="When can you start?" htmlFor="ap-avail">
        <SelectMenu id="ap-avail" value={form.availability} options={AVAILABILITY} onChange={(v) => set("availability", v)} />
      </Field>
      <Field label="Earliest start date" htmlFor="ap-start">
        <DatePicker id="ap-start" title="Earliest start date" min={todayIso()} value={form.earliestStart} onChange={(v) => set("earliestStart", v)} />
      </Field>

      <section className="flex flex-col gap-1.5" aria-label="Availability">
        <h2 className="pt-h2">Availability</h2>
        <div className="flex flex-wrap gap-2">
          {willing.map(([label, key]) => (
            <PtChipToggle key={key} on={form[key] === "Yes"} onClick={() => set(key, (form[key] === "Yes" ? "No" : "Yes") as never)}>{label}</PtChipToggle>
          ))}
        </div>
      </section>

      <Field label="Preferred location" htmlFor="ap-loc">
        <SelectMenu id="ap-loc" value={form.preferredLocation} options={LOCATIONS} onChange={(v) => set("preferredLocation", v)} />
      </Field>
      <Field label="Expected salary (monthly)" htmlFor="ap-salary">
        <SelectMenu id="ap-salary" value={form.expectedSalary} options={SALARY_BANDS} onChange={(v) => set("expectedSalary", v)} />
      </Field>

      <section className="flex flex-col gap-1.5" aria-label="Sectors">
        <h2 className="pt-h2">Sectors you&apos;ve worked in</h2>
        <div className="flex flex-wrap gap-2">
          {SECTOR_OPTIONS.map((s) => <PtChipToggle key={s} on={form.sectors.includes(s)} onClick={() => toggleSector(s)}>{s}</PtChipToggle>)}
        </div>
      </section>
    </div>
  );
}
