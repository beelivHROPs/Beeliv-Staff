"use client";

/**
 * Support chat panel state (Client and Talent, design sheet 2026-12-07). One small store shared by the corner button,
 * the panel, the folded bar and the Support / Help page, so "Message Beeliv" on the page opens the same panel.
 * Open / folded / view and half-typed text survive page changes (sessionStorage). "Seen" reply counts survive visits
 * (localStorage), so a gold "New reply" stays until the person opens that conversation. Holds no rules of its own.
 */
import { useSyncExternalStore } from "react";

export type ChatStatus = "open" | "answered" | "closed";
/**
 * One conversation in "Your messages". `replies` = Beeliv replies so far, counted against what the person opened here;
 * null when the server keeps the unread count itself (Talent), then `serverUnread` is always used.
 */
export type ChatSummary = {
  id: string; reference: string; topic: string; status: ChatStatus; updatedAt: string; replies: number | null; serverUnread: number;
  preview: { mine: boolean; by: string; body: string } | null;
};
export type ChatMessage = { id: string; mine: boolean; by: string; body: string; at: string; photoUrl: string | null };
export type ChatThread = { closed: boolean; messages: ChatMessage[] };
/** How one app talks to its server. Prototype adapters may keep data in memory; live ones must never return sample data. */
export type ChatAdapter = {
  live: boolean;
  topics: readonly string[];
  minLength: number;
  list(): Promise<ChatSummary[]>;
  thread(id: string): Promise<ChatThread>;
  send(id: string, body: string): Promise<void>;
  create(topic: string, body: string): Promise<{ id: string; reference: string }>;
};

export type ChatView = { kind: "home" } | { kind: "new"; topic: string } | { kind: "thread"; id: string };
type State = {
  mode: "closed" | "open" | "folded";
  view: ChatView;
  drafts: Record<string, string>;
  peek: { by: string; photoUrl: string | null } | null;
  items: ChatSummary[] | null;
  seen: Record<string, number>;
};

const SESSION = "bv-support-chat";
const SEEN = "bv-support-chat-seen";
let state: State = { mode: "closed", view: { kind: "home" }, drafts: {}, peek: null, items: null, seen: {} };
let hydrated = false;
const listeners = new Set<() => void>();

function save() {
  try {
    const { mode, view, drafts, peek } = state;
    sessionStorage.setItem(SESSION, JSON.stringify({ mode, view, drafts, peek }));
    localStorage.setItem(SEEN, JSON.stringify(state.seen));
  } catch {
    /* private mode: the chat still works, it just forgets on reload */
  }
}
function set(patch: Partial<State>, persist = true) {
  state = { ...state, ...patch };
  if (persist) save();
  listeners.forEach((l) => l());
}

/** Reads the saved state once, after mount (never during render, so server and browser render the same). */
export function hydrateSupportChat() {
  if (hydrated) return;
  hydrated = true;
  try {
    const s = JSON.parse(sessionStorage.getItem(SESSION) ?? "null") as Partial<State> | null;
    const seen = JSON.parse(localStorage.getItem(SEEN) ?? "null") as Record<string, number> | null;
    const ok = (v: unknown): v is ChatView => !!v && typeof v === "object" && ["home", "new", "thread"].includes((v as ChatView).kind);
    set({
      mode: s?.mode === "open" || s?.mode === "folded" ? s.mode : "closed",
      view: ok(s?.view) ? s.view : { kind: "home" },
      drafts: s?.drafts && typeof s.drafts === "object" ? s.drafts : {},
      peek: s?.peek ?? null,
      seen: seen && typeof seen === "object" ? seen : {},
    }, false);
  } catch {
    /* nothing saved */
  }
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const INITIAL = state;
export const useSupportChat = () => useSyncExternalStore(subscribe, () => state, () => INITIAL);

/** Unread Beeliv replies in one conversation: replies since the person last opened it here, else the server's count. */
export const unreadOf = (s: State, c: ChatSummary) => (c.replies !== null && c.id in s.seen ? Math.max(0, c.replies - s.seen[c.id]) : c.serverUnread);
export const totalUnread = (s: State) => (s.items ?? []).reduce((n, c) => n + unreadOf(s, c), 0);

export const supportChat = {
  openHome: () => set({ mode: "open", view: { kind: "home" } }),
  openNew: (topic = "") => set({ mode: "open", view: { kind: "new", topic } }),
  openThread: (id: string) => set({ mode: "open", view: { kind: "thread", id } }),
  setTopic: (topic: string) => state.view.kind === "new" && set({ view: { kind: "new", topic } }),
  fold: () => set({ mode: "folded" }),
  expand: () => set({ mode: "open" }),
  close: () => set({ mode: "closed" }),
  setDraft: (key: string, text: string) => set({ drafts: { ...state.drafts, [key]: text } }),
  setItems: (items: ChatSummary[]) => set({ items }, false),
  markSeen: (id: string, replies: number, peek: State["peek"]) => set({ seen: { ...state.seen, [id]: replies }, peek: peek ?? state.peek }),
};
