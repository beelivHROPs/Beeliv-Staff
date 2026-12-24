"use client";

/**
 * Apply step 3 on phones (design sheet PT_ApplySkills): search pill, "Needed for this role" (only the skills the
 * admin put on this job, when they are in the skill list), then the app's skill categories, and "N chosen".
 * Same data as desktop (form.skills by category).
 */
import { useState } from "react";
import { SKILL_CATEGORIES } from "@/lib/applicant/reference-data";
import type { ApplyFormData } from "@/lib/applicant/types";
import { PtIcon } from "../kit";
import { PtChipToggle } from "./PtStepExperience";

export function PtStepSkills({ form, toggleSkill, needed }: { form: ApplyFormData; toggleSkill: (c: string, s: string) => void; needed: string[] }) {
  const [q, setQ] = useState("");
  const query = q.trim().toLowerCase();
  const match = (s: string) => !query || s.toLowerCase().includes(query);
  const categoryOf = (skill: string) => SKILL_CATEGORIES.find((c) => c.skills.some((s) => s.toLowerCase() === skill.toLowerCase()));
  const neededHere = needed
    .map((n) => { const c = categoryOf(n); return c ? { category: c.category, skill: c.skills.find((s) => s.toLowerCase() === n.toLowerCase())! } : null; })
    .filter((x): x is { category: string; skill: string } => x !== null && match(x.skill));
  const neededSet = new Set(neededHere.map((n) => n.skill));
  const groups = SKILL_CATEGORIES.map(({ category, skills }) => ({ category, skills: skills.filter((s) => match(s) && !neededSet.has(s)) })).filter((g) => g.skills.length);
  const on = (c: string, s: string) => (form.skills[c] ?? []).includes(s);
  const chosen = Object.values(form.skills).flat().length;

  return (
    <div className="flex flex-col gap-3.5">
      <label className="pt-search shadow-[0_1px_2px_rgba(28,18,40,.05),0_10px_22px_-14px_rgba(28,18,40,.22)] border-0!">
        {PtIcon.search(18)}
        <span className="sr-only">Search skills</span>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search skills" />
      </label>

      {neededHere.length ? (
        <section className="flex flex-col gap-1.5" aria-label="Needed for this role">
          <h2 className="pt-h2">Needed for this role</h2>
          <div className="flex flex-wrap gap-2">{neededHere.map(({ category, skill }) => <PtChipToggle key={skill} on={on(category, skill)} onClick={() => toggleSkill(category, skill)}>{skill}</PtChipToggle>)}</div>
        </section>
      ) : null}

      {groups.map(({ category, skills }) => (
        <section key={category} className="flex flex-col gap-1.5" aria-label={category}>
          <h2 className="pt-h2">{category}</h2>
          <div className="flex flex-wrap gap-2">{skills.map((s) => <PtChipToggle key={s} on={on(category, s)} onClick={() => toggleSkill(category, s)}>{s}</PtChipToggle>)}</div>
        </section>
      ))}

      {!neededHere.length && !groups.length ? <p className="m-0 text-[14px] text-(--pt-muted)">No skills match &ldquo;{q.trim()}&rdquo;. Try a shorter word.</p> : null}
      <span className="text-[13.5px] text-(--pt-muted)" aria-live="polite"><b className="text-(--pt-violet)">{chosen} chosen</b> · pick as many as apply</span>
    </div>
  );
}
