/** Preview scenario parser and the separately gated application submit decision. */
import { isMockScenario, type MockScenario } from "./mock-transport";
import { UPLOAD_SLOTS, type UploadSlot } from "./types";
import { liveApplicationsOn, isLiveApplicantSession } from "../service";
import { SHOW_PROTOTYPE_CONTROLS } from "@/lib/prototype";

/** Parses "ok" or "cv:stall,valid-id:ok". Unknown names are ignored. */
export function parseScenarioSwitch(raw: string | null): MockScenario | Partial<Record<UploadSlot, MockScenario>> | null {
  if (!raw) return null;
  const v = raw.trim();
  if (isMockScenario(v)) return v;
  const out: Partial<Record<UploadSlot, MockScenario>> = {};
  for (const part of v.split(",")) {
    const [slot, name] = part.split(":");
    if ((UPLOAD_SLOTS as readonly string[]).includes(slot) && isMockScenario(name)) out[slot as UploadSlot] = name;
  }
  return Object.keys(out).length ? out : null;
}

/**
 * Submit is open for real applicants whose deployment has the applications backend on
 * (lib/applicant/service.ts live mode); the server still checks the three scan-clean documents and every rule.
 * Localhost preview (developer tools on, never in a production build): the sample send runs so the whole flow,
 * including "Application sent", can be shown. A live session never takes this path.
 */
export function applicationSubmitAvailable(): boolean {
  return liveApplicationsOn() || (!isLiveApplicantSession() && SHOW_PROTOTYPE_CONTROLS);
}
