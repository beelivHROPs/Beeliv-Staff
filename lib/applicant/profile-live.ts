/** The applicant's own saved profile, LIVE (POST /api/applicant/profile/*, docs/contracts/applicant-profile.sql). */
import type { ApplicantProfile } from "./types";

/** The fields that are saved. Name, email and phone belong to the account; staff access is decided by Beeliv. */
export const SAVED_KEYS = ["preferredName", "whatsapp", "dateOfBirth", "gender", "nationality", "address", "state", "lga", "title", "location", "emergencyContact",
  "professionalSummary", "certifications", "employmentHistory", "skills", "preferredLocations", "availability", "willingShifts", "willingWeekendsHolidays", "expectedSalary"] as const;
type Saved = Partial<Pick<ApplicantProfile, (typeof SAVED_KEYS)[number]>>;

export function savedPart(partial: Partial<ApplicantProfile>): Saved {
  const out: Record<string, unknown> = {};
  for (const k of SAVED_KEYS) if (partial[k] !== undefined) out[k] = partial[k];
  return out as Saved;
}

async function post(action: "get" | "save", body: Record<string, unknown>): Promise<Saved | null> {
  try {
    const res = await fetch(`/api/applicant/profile/${action}`, { method: "POST", credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = (await res.json()) as { ok?: boolean; profile?: unknown };
    return j.ok === true && j.profile && typeof j.profile === "object" ? savedPart(j.profile as Partial<ApplicantProfile>) : null;
  } catch {
    return null;
  }
}
/** null = could not be read. */
export const readSavedProfile = () => post("get", {});
/** null = not saved. */
export const writeSavedProfile = (patch: Saved) => post("save", { patch });
