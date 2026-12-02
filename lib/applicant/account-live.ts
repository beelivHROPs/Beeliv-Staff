/** The applicant's own settings and account, LIVE (POST /api/applicant/account/*, docs/contracts/applicant-account.sql). */
import type { JobAlert } from "@/components/applicant/jobs/alert-store";

export type SavedSettings = { marketing: boolean; visible: boolean; share: boolean; jobAlert: { on: boolean; freq: JobAlert["freq"] } };
export type AccountState = { settings: SavedSettings; paused: boolean };
type Reply = { ok?: boolean; reason?: string; settings?: unknown; paused?: unknown; withdrawn?: unknown };

async function post(action: string, body: Record<string, unknown>): Promise<Reply> {
  try {
    const res = await fetch(`/api/applicant/account/${action}`, { method: "POST", credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    return ((await res.json()) as Reply) ?? {};
  } catch {
    return { ok: false, reason: "network" };
  }
}

const FREQS = ["Instant", "Daily", "Weekly"] as const;
function state(r: Reply): AccountState | null {
  const s = r.ok === true && r.settings && typeof r.settings === "object" ? (r.settings as Record<string, unknown>) : null;
  if (!s) return null;
  const a = s.jobAlert && typeof s.jobAlert === "object" ? (s.jobAlert as Record<string, unknown>) : {};
  return {
    paused: r.paused === true,
    settings: {
      marketing: s.marketing === true,
      visible: s.visible !== false,
      share: s.share !== false,
      jobAlert: { on: a.on === true, freq: FREQS.includes(a.freq as (typeof FREQS)[number]) ? (a.freq as JobAlert["freq"]) : "Daily" },
    },
  };
}

/** null = could not be read / not saved. */
export const readAccount = async () => state(await post("get", {}));
export const saveSettings = async (patch: Partial<SavedSettings>) => state(await post("save", { patch }));
export const setPaused = async (pause: boolean) => state(await post(pause ? "pause" : "resume", {}));
/** "staff" = refused because the person is also staff (Contact HR). */
export async function closeAccount(): Promise<"ok" | "staff" | "failed"> {
  const r = await post("close", { confirm: "DELETE" });
  return r.ok === true ? "ok" : r.reason === "staff" ? "staff" : "failed";
}
export const signOutOthers = async () => (await post("signout-others", {})).ok === true;
