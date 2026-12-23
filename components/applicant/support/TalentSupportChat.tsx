"use client";

/**
 * Talent support chat (applicants and staff): the shared panel (components/shared/support-chat) on /api/talent/support
 * (docs/contracts/support-chat.sql). Messages go to the Beeliv team's Admin Inbox; replies come back here.
 * LIVE never shows sample data. Prototype (localhost, not live): one example conversation kept in memory.
 */
import { useMemo } from "react";
import { SupportChat } from "@/components/shared/support-chat/SupportChat";
import { errorFromReply, networkError } from "@/lib/shared/error-messages";
import type { ChatAdapter, ChatMessage, ChatStatus, ChatSummary } from "@/lib/shared/support-chat";

export const APPLICANT_TOPICS = ["My application", "Documents", "Interviews", "My account", "Something else"] as const;
export const STAFF_TOPICS = ["Shifts", "Leave", "Pay", "Documents", "My account", "Something else"] as const;

type Rec = Record<string, unknown>;
const rec = (v: unknown): Rec => (v && typeof v === "object" && !Array.isArray(v) ? (v as Rec) : {});
const str = (v: unknown) => (typeof v === "string" ? v : "");
const STATUSES: readonly ChatStatus[] = ["open", "answered", "closed"];

async function call(action: string, body: Rec): Promise<Rec> {
  const res = await fetch(`/api/talent/support/${action}`, { method: "POST", credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => {
    throw networkError();
  });
  const j = rec(await res.json().catch(() => null));
  if (j.ok !== true)
    throw errorFromReply(j, undefined, {
      rate_limited: "You've sent several messages in a short time. Please wait a few minutes.",
      invalid_request: "Choose a topic and write a message of 3 to 1,000 characters.",
    });
  return j;
}

function liveAdapter(topics: readonly string[]): ChatAdapter {
  return {
    live: true,
    topics,
    minLength: 3,
    async list() {
      const j = await call("list", {});
      return (Array.isArray(j.items) ? j.items : []).map((x): ChatSummary => {
        const c = rec(x), p = rec(c.preview);
        return {
          id: str(c.id), reference: str(c.reference), topic: str(c.topic), status: STATUSES.find((s) => s === c.status) ?? "open",
          updatedAt: str(c.updatedAt), replies: null, serverUnread: Number(c.unread) || 0,
          preview: str(p.body) ? { mine: p.mine === true, by: str(p.by), body: str(p.body) } : null,
        };
      });
    },
    async thread(id) {
      const j = await call("thread", { id });
      const messages = (Array.isArray(j.messages) ? j.messages : []).map((x): ChatMessage => {
        const m = rec(x);
        return { id: str(m.id), mine: m.from === "you", by: str(m.by) || (m.from === "you" ? "You" : "Beeliv team"), body: str(m.body), at: str(m.at), photoUrl: str(m.photoUrl) || null };
      });
      return { closed: j.status === "closed", messages };
    },
    async send(id, body) {
      await call("send", { id, body });
    },
    async create(topic, body) {
      const j = await call("create", { topic, body });
      return { id: str(j.id), reference: str(j.reference) };
    },
  };
}

/* ---------- prototype only (never used on live) ---------- */
const now = Date.now();
const SAMPLE_ID = "00000000-0000-4000-8000-00000000e0a1";
const sample: { items: ChatSummary[]; threads: Record<string, ChatMessage[]> } = {
  items: [{ id: SAMPLE_ID, reference: "BLV-TLK-000001", topic: "Documents", status: "answered", updatedAt: new Date(now - 36e5).toISOString(), replies: 1, serverUnread: 1, preview: { mine: false, by: "Blessing", body: "Thanks, we can see it now." } }],
  threads: {
    [SAMPLE_ID]: [
      { id: "s1", mine: true, by: "You", body: "I uploaded my passport photo but it still says a document is missing.", at: new Date(now - 72e5).toISOString(), photoUrl: null },
      { id: "s2", mine: false, by: "Blessing", body: "Thanks, we can see it now. It was still being checked; you're up to date.", at: new Date(now - 36e5).toISOString(), photoUrl: null },
    ],
  },
};
function sampleAdapter(topics: readonly string[]): ChatAdapter {
  return {
    live: false,
    topics,
    minLength: 3,
    list: async () => sample.items.map((c) => ({ ...c })),
    thread: async (id) => ({ closed: false, messages: [...(sample.threads[id] ?? [])] }),
    async send(id, body) {
      (sample.threads[id] ??= []).push({ id: `s${Date.now()}`, mine: true, by: "You", body, at: new Date().toISOString(), photoUrl: null });
      sample.items = sample.items.map((c) => (c.id === id ? { ...c, status: "open", updatedAt: new Date().toISOString(), preview: { mine: true, by: "You", body } } : c));
    },
    async create(topic, body) {
      const id = `00000000-0000-4000-8000-${String(Date.now()).slice(-12).padStart(12, "0")}`;
      sample.threads[id] = [{ id: `s${Date.now()}`, mine: true, by: "You", body, at: new Date().toISOString(), photoUrl: null }];
      sample.items = [{ id, reference: "", topic, status: "open", updatedAt: new Date().toISOString(), replies: 0, serverUnread: 0, preview: { mine: true, by: "You", body } }, ...sample.items];
      return { id, reference: "" };
    },
  };
}

/** `live` comes from the shell (applicant: LiveApplicantContext; staff: the server's Staff mode), known from first render. */
export function TalentSupportChat({ side, live, raised, noButton }: { side: "applicant" | "staff"; live: boolean; raised?: boolean; noButton?: boolean }) {
  const adapter = useMemo(() => {
    const topics = side === "staff" ? STAFF_TOPICS : APPLICANT_TOPICS;
    return live ? liveAdapter(topics) : sampleAdapter(topics);
  }, [side, live]);
  return <SupportChat adapter={adapter} raised={raised} noButton={noButton} />;
}
