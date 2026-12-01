/** Live documentation step (POST /api/applicant/documentation/*, docs/contracts/applicant-documentation.sql). Nothing is kept in the browser. */
export const TERMS_VERSION = "onboarding-2026-09-29";
export type LiveDocState = "missing" | "checking" | "to_review" | "verified" | "resubmission_required";
export interface LiveDocumentation {
  open: boolean;
  submittedAt: string | null;
  fullName: string;
  documents: { slot: "cv" | "passport-photo" | "valid-id"; state: LiveDocState; message: string | null }[];
}
type Rec = Record<string, unknown>;
const rec = (v: unknown): Rec => (v && typeof v === "object" && !Array.isArray(v) ? (v as Rec) : {});
const SLOTS = ["cv", "passport-photo", "valid-id"] as const;
const STATES: LiveDocState[] = ["missing", "checking", "to_review", "verified", "resubmission_required"];

async function post(action: string, body: Rec): Promise<Rec> {
  try {
    const res = await fetch(`/api/applicant/documentation/${action}`, { method: "POST", credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    return rec(await res.json());
  } catch {
    return {};
  }
}

/** "error" = could not be read; null = this application is not the person's. */
export async function readDocumentation(applicationId: string): Promise<LiveDocumentation | null | "error"> {
  const j = await post("mine", {});
  if (j.ok !== true) return "error";
  const item = (Array.isArray(j.items) ? j.items : []).map(rec).find((i) => i.applicationId === applicationId);
  if (!item) return null;
  const docs = (Array.isArray(j.documents) ? j.documents : []).map(rec);
  return {
    open: item.open === true, submittedAt: typeof item.submittedAt === "string" ? item.submittedAt : null, fullName: typeof item.fullName === "string" ? item.fullName.trim().replace(/\s+/g, " ") : "",
    documents: SLOTS.map((slot) => { const d = docs.find((x) => x.slot === slot) ?? {}; return { slot, state: STATES.find((s) => s === d.state) ?? "missing", message: typeof d.message === "string" ? d.message : null }; }),
  };
}

const WHY: Record<string, string> = {
  documents: "One of your documents is missing or still being checked.",
  signature: "The signature must match the full name on your application.",
  invalid_transition: "This application isn't at the documentation step any more. Reload the page.",
};
export async function submitLiveDocumentation(applicationId: string, signature: string): Promise<string | null> {
  const j = await post("submit", { applicationId, termsVersion: TERMS_VERSION, accepted: 6, signature });
  return j.ok === true ? null : WHY[typeof j.reason === "string" ? j.reason : ""] ?? "It wasn't sent. Check your connection and try again.";
}
