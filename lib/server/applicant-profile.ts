import "server-only";
import { adminClient, sessionClient } from "./auth/session";
import { AuthFailure } from "./auth/service";
import { limitAuth } from "./auth/rate";

/** The applicant's own saved profile (docs/contracts/applicant-profile.sql). The database checks every field. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Rec = Record<string, unknown>;

async function call(fn: string, args: Rec, write: boolean): Promise<Rec> {
  const client = await sessionClient("talent");
  const [{ data: identity, error: e1 }, { data: proof, error: e2 }] = await Promise.all([client.auth.getUser(), client.auth.getClaims()]);
  const user = identity.user;
  const claims = proof?.claims;
  if (e1 || e2 || !user?.email_confirmed_at || claims?.sub !== user.id || typeof claims.session_id !== "string" || !UUID.test(claims.session_id)) throw new AuthFailure("unauthenticated", 401);
  await limitAuth("talent", write ? "staff_enroll_write" : "staff_enroll_read", `applicant-profile:${user.id}`);
  const { data, error } = await adminClient("talent").rpc(fn, { p_actor_uid: user.id, p_session_id: claims.session_id, ...args });
  if (error) throw new AuthFailure("unavailable", 503);
  const d = data && typeof data === "object" && !Array.isArray(data) ? (data as Rec) : null;
  if (d?.ok === true) return { ok: true, profile: d.profile };
  const reason = typeof d?.reason === "string" ? d.reason : "";
  if (reason === "no_access") throw new AuthFailure("no_access", 403);
  if (reason === "rate_limited") throw new AuthFailure("rate_limited", 429);
  return { ok: false, reason: reason === "invalid_request" ? reason : "unavailable" };
}

export async function applicantProfile(action: string, input: Rec): Promise<Rec> {
  if (action === "get") return call("applicant_profile_get", {}, false);
  if (action === "save") {
    const patch = input.patch;
    if (!patch || typeof patch !== "object" || Array.isArray(patch) || JSON.stringify(patch).length > 32768) throw new AuthFailure("invalid_request", 400);
    return call("applicant_profile_save", { p_patch: patch }, true);
  }
  throw new AuthFailure("invalid_request", 404);
}
