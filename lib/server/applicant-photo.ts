import "server-only";
import { adminClient, sessionClient } from "./auth/session";
import { AuthFailure } from "./auth/service";
import { limitAuth } from "./auth/rate";

/**
 * The applicant's OWN profile photo (docs/contracts/profile-photos.sql + talent-profile-photo.sql). Same private bucket
 * "profile-photos" Admin and Client users use: the database issues a random key per upload, the browser sends the file
 * to a one-time signed upload link, then "save" makes it the photo. Reads are one-hour signed links. Nothing is kept in
 * the browser. Admin and Client see it through applicant_photo_list (their own scope rules).
 */
const BUCKET = "profile-photos";
const KEY = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/photo\.(jpg|png|webp)$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Rec = Record<string, unknown>;
const rec = (v: unknown): Rec | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Rec) : null);
const str = (v: unknown) => (typeof v === "string" ? v : "");

export async function applicantPhoto(action: string, input: Rec): Promise<Rec> {
  const client = await sessionClient("talent");
  const [{ data: identity, error: e1 }, { data: proof, error: e2 }] = await Promise.all([client.auth.getUser(), client.auth.getClaims()]);
  const user = identity.user, claims = proof?.claims;
  if (e1 || e2 || !user?.email_confirmed_at || claims?.sub !== user.id || typeof claims.session_id !== "string" || !UUID.test(claims.session_id)) throw new AuthFailure("unauthenticated", 401);
  await limitAuth("talent", action === "self" ? "staff_enroll_read" : "staff_enroll_write", `applicant-photo:${user.id}`);
  const server = adminClient("talent");
  const base = { p_actor_uid: user.id, p_session_id: claims.session_id, p_app: "talent" };
  const fail = (d: Rec | null): Rec => {
    if (d?.reason === "no_access") throw new AuthFailure("no_access", 403);
    return { ok: false, reason: d?.reason === "file_missing" ? "file_missing" : d?.reason === "invalid_request" ? "invalid_request" : "unavailable" };
  };

  if (action === "self") {
    try {
      const { data, error } = await server.rpc("profile_photo_list", base);
      const d = rec(data);
      const key = d?.ok === true && Array.isArray(d.items) ? str(rec(d.items[0])?.objectKey) : "";
      if (error || !KEY.test(key)) return { ok: true, url: null };
      const signed = await server.storage.from(BUCKET).createSignedUrl(key, 3600);
      const url = !signed.error && typeof signed.data?.signedUrl === "string" && /^https:\/\//.test(signed.data.signedUrl) ? signed.data.signedUrl : null;
      return { ok: true, url };
    } catch {
      return { ok: true, url: null };
    }
  }
  if (action === "begin") {
    const ext = input.ext === "png" || input.ext === "webp" ? input.ext : input.ext === "jpg" ? "jpg" : null;
    if (!ext) throw new AuthFailure("invalid_request", 400);
    const { data, error } = await server.rpc("profile_photo_begin", { ...base, p_ext: ext });
    const d = rec(data);
    if (error) throw new AuthFailure("unavailable", 503);
    if (d?.ok !== true || !KEY.test(str(d.key))) return fail(d);
    const up = await server.storage.from(BUCKET).createSignedUploadUrl(str(d.key));
    if (up.error || !up.data?.signedUrl) throw new AuthFailure("unavailable", 503);
    return { ok: true, key: d.key, uploadUrl: up.data.signedUrl };
  }
  if (action === "save" || action === "remove") {
    if (action === "save" && !KEY.test(str(input.key))) throw new AuthFailure("invalid_request", 400);
    const { data, error } = action === "save" ? await server.rpc("profile_photo_save", { ...base, p_key: str(input.key) }) : await server.rpc("profile_photo_remove", base);
    const d = rec(data);
    if (error) throw new AuthFailure("unavailable", 503);
    if (d?.ok !== true) return fail(d);
    const old = str(d.oldKey);
    if (KEY.test(old)) await server.storage.from(BUCKET).remove([old]).catch(() => null); // a leftover file is private and harmless
    return { ok: true };
  }
  throw new AuthFailure("invalid_request", 404);
}
