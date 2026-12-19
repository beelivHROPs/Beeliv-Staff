import type { StaffDocument, DocumentStatus } from "./types";
import type { OpenGrant, OwnChecklistDto, OwnSlotDto, UploadGrant } from "../server/staff-documentation/types";
import { errorFromReply, networkError } from "../shared/error-messages";

const STATES: Record<OwnSlotDto["state"], DocumentStatus> = {
  requested: "required", checking: "under-review", available: "under-review", verified: "verified",
  "update-required": "update-required", rejected: "update-required", expired: "expired",
};
const SLOTS = new Set(["passport-photo", "profile-photo", "nin-copy", "medical-fitness", "valid-id", "birth-certificate", "certificates", "guarantor-form", "reference-letter"]);
const CERTIFICATE_SLOTS = new Set(["medical-fitness", "certificates", "reference-letter"]);
/** Set from Profile, not a document Beeliv asks for: kept off the Documents page. */
const PROFILE_PHOTO = "profile-photo";

async function call<T>(action: string, body: Record<string, unknown> = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/staff/documentation/${action}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
      credentials: "same-origin", cache: "no-store", signal: AbortSignal.timeout(30000),
    });
  } catch {
    throw networkError();
  }
  const reply: unknown = await response.json().catch(() => null);
  const ok = reply as { ok?: unknown; value?: unknown } | null;
  if (!response.ok || ok?.ok !== true || !ok.value) throw errorFromReply(reply, "documents");
  return ok.value as T;
}

export async function getLiveStaffDocuments(includeProfilePhoto = false): Promise<StaffDocument[]> {
  const checklist = await call<OwnChecklistDto>("checklist-get");
  if (!Array.isArray(checklist.items)) throw new Error("Documents are temporarily unavailable.");
  return checklist.items.filter(item => includeProfilePhoto || item.slot !== PROFILE_PHOTO).map(item => {
    if (!SLOTS.has(item.slot) || !Object.hasOwn(STATES, item.state) || typeof item.label !== "string") throw new Error("Documents are temporarily unavailable.");
    return {
      id: item.slot, name: item.label, group: CERTIFICATE_SLOTS.has(item.slot) ? "certificates" : "identity",
      status: STATES[item.state], dueDate: item.current?.expiresOn ?? null, fileName: null,
      hasCurrentFile: item.current !== null, uploadPending: item.incoming?.status === "checking" || item.incoming?.status === "awaiting-bytes",
      updatedAt: item.current?.uploadedAt ?? null, requestNote: item.current?.message ?? null,
    };
  });
}

/** No person/path/review fields go to the server. The session determines the owner. */
export async function sendLiveStaffDocument(slot: string, file: File): Promise<StaffDocument> {
  if (!SLOTS.has(slot) || file.size < 1 || file.size > 5000000) throw new Error("Choose a file up to 5 MB.");
  const requestId = crypto.randomUUID();
  const grant = await call<UploadGrant>("slot-request", { requestId, slot, fileName: file.name, size: file.size, contentType: file.type });
  const url = new URL(grant.uploadUrl);
  const id = /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
  if (!id.test(grant.uploadId) || url.origin !== "https://lrkeihyqeuuxscmjxtqn.supabase.co" || url.username || url.password || url.hash ||
      !["pdf", "jpg", "jpeg", "png"].some(ext => url.pathname === `/storage/v1/object/upload/sign/staff-document-quarantine/${grant.uploadId}/source.${ext}`) ||
      !url.searchParams.get("token") || [...url.searchParams.keys()].some(key => key !== "token") ||
      !Number.isFinite(Date.parse(grant.uploadUrlExpiresAt)) || Date.parse(grant.uploadUrlExpiresAt) <= Date.now()) throw new Error("Upload is temporarily unavailable.");
  const upload = await fetch(url, {
    method: "PUT", body: file, headers: { "Content-Type": file.type, "x-upsert": "false" },
    credentials: "omit", referrerPolicy: "no-referrer", redirect: "error", signal: AbortSignal.timeout(120000),
  }).catch(() => { throw new Error("The upload didn't finish. Check your internet connection, then refresh your documents before trying again."); });
  if (!upload.ok) throw new Error("We could not confirm the upload. Refresh your documents before trying again.");
  await call("complete", { requestId: crypto.randomUUID(), uploadId: grant.uploadId });
  const result = (await getLiveStaffDocuments(true)).find(item => item.id === slot);
  if (!result) throw new Error("Refresh your documents to check the upload.");
  return result;
}

/** A 60-second private link to the person's own current file for one slot (any review status). Checked before use. */
export async function openOwnStaffDocument(slot: string): Promise<OpenGrant> {
  if (!SLOTS.has(slot)) throw new Error("That document was not found.");
  const grant = await call<OpenGrant>("own-open", { slot });
  const url = new URL(grant.url);
  const ok = url.origin === "https://lrkeihyqeuuxscmjxtqn.supabase.co" && url.protocol === "https:" && !url.username && !url.password && !url.hash &&
    /^\/storage\/v1\/object\/sign\/staff-document-clean\/[a-f0-9-]{36}\/source\.(pdf|jpg|jpeg|png)$/.test(url.pathname) &&
    !!url.searchParams.get("token") && [...url.searchParams.keys()].every((key) => key === "token") &&
    Number.isFinite(Date.parse(grant.expiresAt)) && Date.parse(grant.expiresAt) > Date.now() && Date.parse(grant.expiresAt) <= Date.now() + 125000 &&
    ["application/pdf", "image/jpeg", "image/png"].includes(grant.mediaType);
  if (!ok) throw new Error("We couldn't open this document. Please try again in a moment.");
  return grant;
}

export type OwnPhotoState = "none" | "checking" | "waiting-approval" | "approved" | "needs-new";
/** The person's own profile photo state, from the same checklist (only the state; the picture opens via openOwnStaffDocument). */
export async function getOwnProfilePhotoState(): Promise<OwnPhotoState> {
  const checklist = await call<OwnChecklistDto>("checklist-get");
  const item = Array.isArray(checklist.items) ? checklist.items.find(i => i.slot === PROFILE_PHOTO) : undefined;
  if (!item) return "none";
  if (item.incoming?.status === "checking" || item.incoming?.status === "awaiting-bytes" || item.state === "checking") return "checking";
  if (item.state === "verified") return "approved";
  if (item.state === "available") return "waiting-approval";
  if (item.state === "update-required" || item.state === "rejected") return "needs-new";
  return "none";
}
