import "server-only";
import { adminClient, sessionClient } from "./auth/session";
import { AuthFailure, signOut } from "./auth/service";
import { limitAuth } from "./auth/rate";

/**
 * The applicant's own settings and account (docs/contracts/applicant-account.sql): saved choices, pause / resume, close
 * ("Delete account"), and signing out other devices. The database re-checks the session and every value.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Rec = Record<string, unknown>;
const PLAIN = ["invalid_request", "staff"];

async function signedIn() {
  const client = await sessionClient("talent");
  const [{ data: identity, error: e1 }, { data: proof, error: e2 }] = await Promise.all([client.auth.getUser(), client.auth.getClaims()]);
  const user = identity.user;
  const claims = proof?.claims;
  if (e1 || e2 || !user?.email_confirmed_at || claims?.sub !== user.id || typeof claims.session_id !== "string" || !UUID.test(claims.session_id)) throw new AuthFailure("unauthenticated", 401);
  return { client, uid: user.id, sessionId: claims.session_id };
}

async function call(fn: string, args: Rec, write: boolean): Promise<Rec> {
  const { uid, sessionId } = await signedIn();
  await limitAuth("talent", write ? "staff_enroll_write" : "staff_enroll_read", `applicant-account:${uid}`);
  const { data, error } = await adminClient("talent").rpc(fn, { p_actor_uid: uid, p_session_id: sessionId, ...args });
  if (error) throw new AuthFailure("unavailable", 503);
  const d = data && typeof data === "object" && !Array.isArray(data) ? (data as Rec) : null;
  if (d?.ok === true) return d;
  const reason = typeof d?.reason === "string" ? d.reason : "";
  if (reason === "no_access") throw new AuthFailure("no_access", 403);
  if (reason === "rate_limited") throw new AuthFailure("rate_limited", 429);
  return { ok: false, reason: PLAIN.includes(reason) ? reason : "unavailable" };
}

const pick = (d: Rec): Rec => ({ ok: true, settings: d.settings, paused: d.paused === true });

export async function applicantAccount(action: string, input: Rec): Promise<Rec> {
  if (action === "get") {
    const d = await call("applicant_settings_get", {}, false);
    return d.ok === true ? pick(d) : d;
  }
  if (action === "save") {
    const patch = input.patch;
    if (!patch || typeof patch !== "object" || Array.isArray(patch) || JSON.stringify(patch).length > 1000) throw new AuthFailure("invalid_request", 400);
    const d = await call("applicant_settings_save", { p_patch: patch }, true);
    return d.ok === true ? pick(d) : d;
  }
  if (action === "pause" || action === "resume") {
    const d = await call("applicant_account_pause", { p_pause: action === "pause" }, true);
    return d.ok === true ? pick(d) : d;
  }
  if (action === "close") {
    if (input.confirm !== "DELETE") throw new AuthFailure("invalid_request", 400);
    const d = await call("applicant_account_close", { p_confirm: "DELETE" }, true);
    if (d.ok !== true) return d;
    // The database already revoked this person's sign-in sessions; this also clears the cookies on this device.
    await signOut("talent").catch(() => undefined);
    return { ok: true, withdrawn: typeof d.withdrawn === "number" ? d.withdrawn : 0 };
  }
  if (action === "signout-others") {
    const { client, uid } = await signedIn();
    await limitAuth("talent", "staff_enroll_write", `applicant-account:${uid}`);
    const { error } = await client.auth.signOut({ scope: "others" });
    if (error) throw new AuthFailure("unavailable", 503);
    return { ok: true };
  }
  throw new AuthFailure("invalid_request", 404);
}
