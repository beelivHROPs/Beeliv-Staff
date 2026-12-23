import { APPLICATION_STAGES } from "./types";

/**
 * The tracker stages THIS job really has, as indexes into APPLICATION_STAGES (the shared 8-stage scale that
 * HR moves an application along). `process` is the job's own "Recruitment process" (applicantTimeline: the
 * same stage names). A stage the job doesn't use is left out, so no applicant sees steps that will never
 * happen. The current stage always shows, even if the job's process doesn't name it. With no process known
 * (e.g. the job has since closed), every stage shows, as before.
 */
export function stagesForApplication(currentStage: number, process?: readonly string[] | null): number[] {
  const all = APPLICATION_STAGES.map((_, i) => i);
  if (!process || process.length === 0) return all;
  const named = new Set(process);
  const out = all.filter((i) => named.has(APPLICATION_STAGES[i]) || i === currentStage);
  return out.length > 0 ? out : all;
}
