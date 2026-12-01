/**
 * Staff SOPs, LIVE (POST /api/staff/sops/*, docs/contracts/sops.sql): the published SOPs meant for this person, their read
 * receipts and sign-offs. Every rule (who it is for, versions, open before signing) is the database's.
 */
import { errorFromReply, networkError } from "../../shared/error-messages";
import type { SOPAssignment } from "../types";
import type { SopItem } from "./types";

type Rec = Record<string, unknown>;
const rec = (v: unknown): Rec => (v && typeof v === "object" && !Array.isArray(v) ? (v as Rec) : {});
const str = (v: unknown) => (typeof v === "string" ? v : "");

async function post(action: string, body: Rec): Promise<Rec> {
  const res = await fetch(`/api/staff/sops/${action}`, { method: "POST", credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => {
    throw networkError();
  });
  const j = rec(await res.json().catch(() => null));
  if (j.ok === true) return j;
  throw errorFromReply(j, undefined, { stale: "Beeliv published a newer version of this SOP. Reload to read it.", open_first: "Open the SOP first, then sign off.", not_found: "This SOP is no longer assigned to you.", invalid_transition: "This SOP doesn't need a sign-off." });
}

function toItem(raw: unknown): SopItem {
  const i = rec(raw);
  return {
    id: str(i.id), sopId: str(i.id), title: str(i.title), category: str(i.category), description: str(i.description), version: `v${Number(i.version) || 1}`, kind: i.kind === "video" ? "video" : "document", url: str(i.url), ...(str(i.video) ? { video: str(i.video) } : {}), file: i.file === true,
    minutes: typeof i.minutes === "number" ? i.minutes : null, assignedAt: str(i.assignedAt), dueDate: str(i.dueDate) || null, required: i.required === true, needsSignOff: i.required === true,
    signedOff: !!str(i.signedAt), readAt: str(i.readAt) || null, lastOpenedAt: str(i.lastOpenedAt) || null,
  };
}

let last = new Map<string, SopItem>();
export async function liveSops(): Promise<SopItem[]> {
  const j = await post("list", {});
  const items = (Array.isArray(j.items) ? j.items : []).map(toItem).filter((i) => i.id && i.url);
  last = new Map(items.map((i) => [i.id, i]));
  return items;
}

async function mark(action: "open" | "sign", id: string): Promise<SopItem> {
  if (!last.has(id)) await liveSops();
  const j = await post(action, { id, version: Number((last.get(id)?.version ?? "v1").slice(1)) });
  const item = toItem(j.item);
  last.set(id, item);
  return item;
}
export const liveOpenSop = (id: string) => mark("open", id);
export const liveSignSop = async (id: string) => toAssignment(await mark("sign", id));

/** The older screens (Home, search, detail) read the same SOPs in this shape. */
export function toAssignment(i: SopItem): SOPAssignment {
  const done = i.needsSignOff ? i.signedOff : i.readAt !== null;
  return {
    id: i.id, sop: { id: i.sopId, title: i.title, category: i.category, description: i.description, version: i.version, department: null, requiresAcknowledgement: i.needsSignOff },
    assignedAt: i.assignedAt, dueDate: i.dueDate, required: i.required, progress: done ? 100 : i.readAt ? 50 : 0, status: done ? "completed" : i.readAt ? "in-progress" : "assigned", acknowledged: i.signedOff,
  };
}
