import "server-only";
import { adminClient, sessionClient } from "./auth/session";
import { AuthFailure } from "./auth/service";
import { limitAuth } from "./auth/rate";

/**
 * Talent support messages (docs/contracts/support-chat.sql): an applicant or active staff member writes to Beeliv and
 * reads the replies. The database checks who they are on every call and returns only their own conversations. A
 * replier's photo key is signed here (private bucket "profile-photos", one hour) and never leaves the server.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PHOTO_KEY = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/photo\.(jpg|png|webp)$/;
const TOPICS = ["My application", "Documents", "Interviews", "My account", "Shifts", "Leave", "Pay", "Something else"];
const REASONS = ["invalid_request", "rate_limited"];
type Rec = Record<string, unknown>;
const rec = (v: unknown): Rec | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Rec) : null);
const str = (v: unknown, max = 4000) => (typeof v === "string" ? v.slice(0, max) : "");

function summary(raw: unknown): Rec | null {
  const c = rec(raw);
  if (!c || !UUID.test(str(c.id, 40))) return null;
  const p = rec(c.preview);
  return {
    id: str(c.id, 40), reference: str(c.reference, 40), topic: str(c.topic, 160),
    status: c.status === "closed" || c.status === "answered" ? c.status : "open",
    sentAt: str(c.sentAt, 40), updatedAt: str(c.updatedAt, 40), unread: Math.max(0, Math.min(999, Number(c.unread) || 0)),
    preview: p ? { mine: p.mine === true, by: str(p.by, 80), body: str(p.body, 200) } : null,
  };
}

async function signPhotos(keys: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (!keys.length) return out;
  try {
    const signed = await adminClient("talent").storage.from("profile-photos").createSignedUrls(keys, 3600);
    if (signed.error || !Array.isArray(signed.data)) return out;
    for (const s of signed.data) if (!s.error && typeof s.path === "string" && typeof s.signedUrl === "string" && /^https:\/\//.test(s.signedUrl)) out.set(s.path, s.signedUrl);
  } catch {
    /* initials instead */
  }
  return out;
}

export async function talentSupport(action: string, input: Rec): Promise<Rec> {
  const keys = Object.keys(input).sort().join();
  const body = typeof input.body === "string" ? input.body.trim() : "";
  const id = typeof input.id === "string" && UUID.test(input.id) ? input.id.toLowerCase() : "";
  const ok =
    action === "list" ? keys === "" :
    action === "thread" ? keys === "id" && !!id :
    action === "send" ? keys === "body,id" && !!id && body.length >= 1 && body.length <= 1000 :
    action === "create" ? keys === "body,topic" && TOPICS.includes(str(input.topic, 40)) && body.length >= 3 && body.length <= 1000 : false;
  if (!ok) throw new AuthFailure("invalid_request", action === "list" || action === "thread" || action === "send" || action === "create" ? 400 : 404);

  const client = await sessionClient("talent");
  const [{ data: identity, error: e1 }, { data: proof, error: e2 }] = await Promise.all([client.auth.getUser(), client.auth.getClaims()]);
  const user = identity.user, claims = proof?.claims;
  if (e1 || e2 || !user?.email_confirmed_at || claims?.sub !== user.id || typeof claims.session_id !== "string" || !UUID.test(claims.session_id)) throw new AuthFailure("unauthenticated", 401);
  const read = action === "list" || action === "thread";
  await limitAuth("talent", read ? "staff_enroll_read" : "staff_enroll_write", `talent-support:${user.id}`);
  const base = { p_actor_uid: user.id, p_session_id: claims.session_id };
  const server = adminClient("talent");
  const { data, error } =
    action === "list" ? await server.rpc("talent_inbox_list", base) :
    action === "thread" ? await server.rpc("talent_inbox_thread", { ...base, p_case: id }) :
    action === "send" ? await server.rpc("talent_inbox_send", { ...base, p_case: id, p_body: body }) :
    await server.rpc("talent_inbox_create", { ...base, p_topic: str(input.topic, 40), p_body: body });
  const d = rec(data);
  if (error || !d) throw new AuthFailure("unavailable", 503);
  if (d.ok !== true) {
    if (d.reason === "no_access") throw new AuthFailure("no_access", 403);
    if (d.reason === "rate_limited") throw new AuthFailure("rate_limited", 429);
    return { ok: false, reason: REASONS.includes(str(d.reason, 40)) ? str(d.reason, 40) : "unavailable" };
  }

  if (action === "list")
    return { ok: true, unread: Math.max(0, Number(d.unread) || 0), items: (Array.isArray(d.items) ? d.items : []).map(summary).filter(Boolean) };
  if (action === "create") return { ok: true, id: str(d.id, 40), reference: str(d.reference, 40) };
  if (action === "send") return { ok: true };
  const raw = (Array.isArray(d.messages) ? d.messages : []).flatMap((x) => (rec(x) ? [rec(x) as Rec] : []));
  const urls = await signPhotos([...new Set(raw.map((m) => str(m.photoKey, 120)).filter((k) => PHOTO_KEY.test(k)))]);
  return {
    ...summary(d),
    ok: true,
    messages: raw.map((m) => ({
      id: str(m.id, 40), from: m.from === "you" ? "you" : "beeliv", by: str(m.by, 80), body: str(m.body), at: str(m.at, 40),
      photoUrl: m.from === "you" ? null : (urls.get(str(m.photoKey, 120)) ?? null),
    })),
  };
}
