"use client";

/**
 * Support messages as a chat panel (design sheet 2026-12-07, approved by the lead): a round button in the corner of
 * every page, a panel docked bottom-right (full screen on phones), a slim folded bar when minimised. The app passes an
 * adapter for its own server (Client: support + inbox; Talent: talent inbox). Colours come from the app's --ap-* tokens.
 * Presentation only: every rule (who may read, limits, topics) is enforced by the server.
 */
import { AnimatePresence, motion } from "motion/react";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ArrowRight, ChevronDown, ChevronLeft, MessageSquareText, Plus, X } from "@/components/applicant/icons";
import { Pick } from "@/components/applicant/apply/parts";
import { toast } from "@/components/ui/toast";
import { errorMessage } from "@/lib/shared/error-messages";
import {
  hydrateSupportChat, supportChat, totalUnread, unreadOf, useSupportChat,
  type ChatAdapter, type ChatMessage, type ChatStatus, type ChatSummary, type ChatThread,
} from "@/lib/shared/support-chat";

const MAX = 1000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STATUS: Record<ChatStatus, { label: string; tone: string }> = {
  open: { label: "Waiting for Beeliv", tone: "ap-chip-warn" },
  answered: { label: "Answered", tone: "ap-chip-ok" },
  closed: { label: "Closed", tone: "ap-chip-mute" },
};
const HEAD = "bg-[image:var(--chat-head,var(--ap-gradient))]";

function initials(name: string) {
  const p = name.trim().split(/\s+/).filter(Boolean);
  return ((p[0]?.[0] ?? "B") + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase();
}
function Avatar({ name, url, size }: { name: string; url: string | null; size: number }) {
  const [failed, setFailed] = useState<string | null>(null);
  if (url && url !== failed)
    return (
      // eslint-disable-next-line @next/next/no-img-element -- short-lived signed storage links; the optimiser would cache them past expiry
      <img src={url} alt="" width={size} height={size} referrerPolicy="no-referrer" onError={() => setFailed(url)} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
    );
  return (
    <span aria-hidden="true" className="inline-flex shrink-0 items-center justify-center rounded-full bg-(--ap-tint-2) font-bold text-(--ap-violet)" style={{ width: size, height: size, fontSize: Math.max(11, Math.round(size * 0.34)) }}>
      {initials(name)}
    </span>
  );
}
function RoundBtn({ label, onClick, children, className = "" }: { label: string; onClick: () => void; children: ReactNode; className?: string }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className={`inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-white/35 text-white transition-colors hover:bg-white/12 focus-visible:outline-2 focus-visible:outline-white ${className}`}>
      {children}
    </button>
  );
}
const Minus = () => <span aria-hidden="true" className="block h-[2px] w-3.5 rounded-full bg-current" />;
const when = (iso: string) => {
  const t = new Date(iso);
  if (Number.isNaN(t.getTime())) return "";
  const today = new Date();
  return t.toDateString() === today.toDateString() ? t.toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit" }) : t.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
};

/**
 * The whole chat: corner button, panel and folded bar. Mount once in the app shell. `raised` lifts it above the
 * localhost prototype controls on desktop.
 */
/** `noButton`: no corner button or folded bar (Talent phones, lead 2026-12-23); the chat opens only from a page button. */
export function SupportChat({ adapter, raised = false, note, noButton = false }: { adapter: ChatAdapter; raised?: boolean; note?: string; noButton?: boolean }) {
  const s = useSupportChat();
  const unread = totalUnread(s);

  useEffect(() => hydrateSupportChat(), []);

  // "Your messages": on load, every 30 seconds while the tab is visible, and when asked (after a send).
  const load = useCallback(async () => {
    try {
      supportChat.setItems(await adapter.list());
    } catch {
      /* the panel shows its own error state when the list never loaded */
    }
  }, [adapter]);
  useEffect(() => {
    const first = window.setTimeout(() => void load(), 0);
    const t = window.setInterval(() => document.visibilityState === "visible" && void load(), 30_000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(t);
    };
  }, [load]);

  // A notification link (?message=<id>) opens that conversation, on load and after each page change.
  const pathname = usePathname();
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("message");
    if (id && UUID.test(id)) supportChat.openThread(id.toLowerCase());
  }, [pathname]);

  const bottom = `max-[767px]:bottom-[calc(108px+env(safe-area-inset-bottom,0px))] ${raised ? "bottom-[76px]" : "bottom-6"}`;
  return (
    <>
      {s.mode === "closed" && !noButton ? (
        <button
          type="button"
          onClick={() => supportChat.openHome()}
          aria-label={unread ? `Message Beeliv, ${unread} unread ${unread === 1 ? "reply" : "replies"}` : "Message Beeliv"}
          className={`fixed right-6 z-[60] inline-flex size-[60px] items-center justify-center rounded-full bg-(--ap-violet) text-white shadow-[0_12px_30px_rgba(20,10,30,.28)] transition-transform hover:scale-105 active:scale-95 max-[767px]:right-4 max-[767px]:size-14 ${bottom}`}
        >
          <MessageSquareText className="size-[26px]" aria-hidden="true" />
          {unread ? (
            <span aria-hidden="true" className="absolute -top-0.5 -right-0.5 inline-flex h-[22px] min-w-[22px] items-center justify-center rounded-full border-2 border-(--ap-bg) bg-(--ap-gold) px-1 text-[12px] font-bold text-(--ap-ink)">
              {unread > 9 ? "9+" : unread}
            </span>
          ) : null}
        </button>
      ) : null}
      {s.mode === "folded" && !noButton ? <Folded unread={unread} className={bottom} /> : null}
      <AnimatePresence>{s.mode === "open" ? <Panel key="panel" adapter={adapter} reload={load} note={note} /> : null}</AnimatePresence>
    </>
  );
}

/* ------------------------------------------------------------ folded bar */

function Folded({ unread, className }: { unread: number; className: string }) {
  const s = useSupportChat();
  const title = viewTitle(s.view, s.items);
  const sub = unread ? `${unread} new ${unread === 1 ? "reply" : "replies"}${s.peek ? ` from ${s.peek.by}` : ""}` : "Tap to open";
  return (
    <div role="group" aria-label="Beeliv support chat, minimised" className={`fixed right-6 z-[60] flex h-[60px] w-[340px] items-center gap-2.5 rounded-full py-0 pr-2 pl-2.5 text-white shadow-[0_12px_30px_rgba(20,10,30,.28)] max-[767px]:inset-x-4 max-[767px]:w-auto ${HEAD} ${className}`}>
      <Avatar name={s.peek?.by ?? "Beeliv"} url={s.peek?.photoUrl ?? null} size={40} />
      <button type="button" onClick={() => supportChat.expand()} className="h-11 min-w-0 flex-1 text-left" aria-label={`Open chat: ${title}${unread ? `, ${sub}` : ""}`}>
        <b className="block truncate text-[14.5px]">{title}</b>
        <span className="block truncate text-[12.5px] opacity-90">{sub}</span>
      </button>
      {unread ? <span aria-hidden="true" className="inline-flex h-[22px] min-w-[22px] items-center justify-center rounded-full bg-(--ap-gold) px-1 text-[12px] font-bold text-(--ap-ink)">{unread}</span> : null}
      <RoundBtn label="Expand chat" onClick={() => supportChat.expand()} className="size-10">
        <ChevronDown className="size-4 rotate-180" aria-hidden="true" />
      </RoundBtn>
      <RoundBtn label="Close chat" onClick={() => supportChat.close()} className="size-10">
        <X className="size-4" aria-hidden="true" />
      </RoundBtn>
    </div>
  );
}

function viewTitle(view: ReturnType<typeof useSupportChat>["view"], items: ChatSummary[] | null) {
  if (view.kind === "new") return "New message";
  if (view.kind === "thread") return items?.find((c) => c.id === view.id)?.topic || "Your message";
  return "Beeliv Support";
}

/* ------------------------------------------------------------ panel */

function Panel({ adapter, reload, note }: { adapter: ChatAdapter; reload: () => Promise<void>; note?: string }) {
  const s = useSupportChat();
  const ref = useRef<HTMLElement>(null);
  const item = s.view.kind === "thread" ? s.items?.find((c) => c.id === (s.view as { id: string }).id) : undefined;

  useEffect(() => {
    ref.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && supportChat.fold();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);

  const back = s.view.kind === "home" ? null : () => supportChat.openHome();
  const sub = s.view.kind === "thread" ? `${item?.reference ? `${item.reference} · ` : ""}Beeliv usually replies within 1 working day` : "We usually reply within 1 working day";
  return (
    <motion.section
      ref={ref}
      tabIndex={-1}
      role="dialog"
      aria-modal="false"
      aria-label="Beeliv support chat"
      initial={{ opacity: 0, y: 16, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 16, scale: 0.98 }}
      transition={{ type: "spring", stiffness: 420, damping: 36 }}
      className="sc-panel fixed right-6 bottom-6 z-[120] flex h-[min(600px,calc(100dvh-48px))] w-[400px] origin-bottom-right flex-col overflow-hidden rounded-[18px] bg-(--ap-surface) shadow-[0_18px_48px_rgba(20,10,30,.24),0_2px_6px_rgba(20,10,30,.08)] outline-none max-[767px]:inset-0 max-[767px]:h-dvh max-[767px]:w-full max-[767px]:rounded-none"
    >
      <header className={`sc-head flex items-center gap-2.5 px-3.5 py-3.5 text-white max-[767px]:pt-[calc(12px+env(safe-area-inset-top,0px))] ${HEAD}`}>
        {back ? (
          <RoundBtn label="Back to your messages" onClick={back}>
            <ChevronLeft className="size-4" aria-hidden="true" />
          </RoundBtn>
        ) : null}
        <div className="min-w-0 flex-1 pl-0.5">
          <b className="sc-title block truncate text-[16px]">{viewTitle(s.view, s.items)}</b>
          <span className="sc-sub block truncate text-[12.5px] opacity-85">{sub}</span>
        </div>
        <RoundBtn label="Minimise" onClick={() => supportChat.fold()} className="max-[767px]:hidden">
          <Minus />
        </RoundBtn>
        <RoundBtn label="Close" onClick={() => supportChat.close()}>
          <X className="size-4" aria-hidden="true" />
        </RoundBtn>
      </header>
      {s.view.kind === "home" ? <Home note={note} reload={reload} /> : null}
      {s.view.kind === "new" ? <NewMessage adapter={adapter} topic={s.view.topic} reload={reload} /> : null}
      {s.view.kind === "thread" ? <Thread key={s.view.id} id={s.view.id} adapter={adapter} reload={reload} /> : null}
    </motion.section>
  );
}

/* ------------------------------------------------------------ home */

function Home({ note, reload }: { note?: string; reload: () => Promise<void> }) {
  const s = useSupportChat();
  const [retrying, setRetrying] = useState(false);
  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto overscroll-contain bg-(--ap-bg) p-4">
        <button type="button" onClick={() => supportChat.openNew()} className="ap-btn ap-btn-p h-12 w-full justify-center rounded-full text-white!">
          <Plus className="size-[18px]" aria-hidden="true" /> New message
        </button>
        <h3 className="mt-2 text-[13px] font-bold text-(--ap-muted)">Your messages</h3>
        {s.items === null ? (
          <div className="flex flex-col gap-2.5">
            <div className="ap-shimmer h-[84px] rounded-[14px]" role="status" aria-label="Loading your messages" />
            <div className="ap-shimmer h-[84px] rounded-[14px]" aria-hidden="true" />
            <button
              type="button"
              disabled={retrying}
              onClick={() => {
                setRetrying(true);
                void reload().finally(() => setRetrying(false));
              }}
              className="self-start text-[13px] font-bold text-(--ap-violet)"
            >
              {retrying ? "Trying again..." : "Taking long? Try again"}
            </button>
          </div>
        ) : s.items.length === 0 ? (
          <p className="rounded-[14px] border border-dashed border-(--ap-line) bg-(--ap-surface) px-4 py-5 text-center text-[14px] text-(--ap-muted)">
            No messages yet. Send one and Beeliv&apos;s replies appear here.
          </p>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
            {s.items.map((c) => {
              const n = unreadOf(s, c);
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => supportChat.openThread(c.id)}
                    className={`sc-item flex w-full flex-col gap-1 rounded-[14px] border bg-(--ap-surface) px-3.5 py-3 text-left transition-colors hover:bg-(--ap-tint-soft) ${n ? "border-(--ap-violet) shadow-[0_0_0_1px_var(--ap-violet)]" : "border-(--ap-line)"}`}
                  >
                    <span className="flex items-baseline justify-between gap-2">
                      <b className="min-w-0 truncate text-[15px] text-(--ap-ink)">{c.topic}</b>
                      <span className="shrink-0 text-[12px] text-(--ap-muted)">{when(c.updatedAt)}</span>
                    </span>
                    {c.preview ? (
                      <span className="truncate text-[13.5px] text-(--ap-ink-2)">
                        {c.preview.mine ? "You" : c.preview.by}: {c.preview.body}
                      </span>
                    ) : null}
                    <span className="mt-1 flex flex-wrap items-center gap-1.5">
                      <span className={`ap-chip h-6 text-[12px] font-bold ${STATUS[c.status].tone}`}>{STATUS[c.status].label}</span>
                      {n ? <span className="ap-chip h-6 bg-(--ap-gold) text-[12px] font-bold text-(--ap-ink)">{n === 1 ? "New reply" : `${n} new replies`}</span> : null}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <p className="border-t border-(--ap-line) bg-(--ap-surface) px-4 py-3 text-[12.5px] text-(--ap-muted)">
        {note ? `${note} ` : ""}Please don&apos;t include passwords or bank details.
      </p>
    </>
  );
}

/* ------------------------------------------------------------ new message */

function NewMessage({ adapter, topic, reload }: { adapter: ChatAdapter; topic: string; reload: () => Promise<void> }) {
  const s = useSupportChat();
  const text = s.drafts.new ?? "";
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);
  const id = useId();
  const trimmed = text.trim();
  const topicErr = tried && !topic ? "Choose what this is about." : "";
  const textErr = tried && trimmed.length < adapter.minLength ? (trimmed ? `Add a little more detail (at least ${adapter.minLength} characters).` : "Write a short message.") : "";

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setTried(true);
    if (!topic || trimmed.length < adapter.minLength) return;
    setBusy(true);
    try {
      const { id: newId, reference } = await adapter.create(topic, trimmed);
      supportChat.setDraft("new", "");
      await reload();
      if (adapter.live) {
        toast.add({ title: "Message sent to Beeliv", description: reference ? `Your reference is ${reference}.` : undefined, type: "success" });
        supportChat.openThread(newId);
      } else {
        toast.add({ title: "Message noted", description: "Messages reach the Beeliv team once Support is connected to the live system." });
        supportChat.openThread(newId);
      }
    } catch (err) {
      toast.add({ title: "We couldn't send your message", description: `${errorMessage(err, "Please try again.")} Your text is still here.`, type: "error" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} noValidate className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain bg-(--ap-bg) p-4">
        <fieldset className="m-0 flex flex-col gap-2 border-0 p-0" aria-describedby={topicErr ? `${id}-t` : undefined}>
          <legend className="mb-2 text-[14px] font-bold text-(--ap-ink-2)">What is this about?</legend>
          <div className="flex flex-wrap gap-2">
            {adapter.topics.map((t) => (
              <Pick key={t} pressed={topic === t} onClick={() => supportChat.setTopic(t)}>
                {t}
              </Pick>
            ))}
          </div>
          {topicErr ? <p id={`${id}-t`} className="text-[13px] font-semibold text-(--ap-rose)">{topicErr}</p> : null}
        </fieldset>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={id} className="text-[14px] font-bold text-(--ap-ink-2)">Your message</label>
          <textarea
            id={id}
            rows={6}
            maxLength={MAX}
            value={text}
            onChange={(e) => supportChat.setDraft("new", e.target.value)}
            placeholder="Give us the details, such as the date or place involved."
            className="ap-input resize-none text-base"
            aria-invalid={textErr ? true : undefined}
            aria-describedby={textErr ? `${id}-e` : undefined}
          />
          <span className="flex justify-between gap-2 text-[12px]">
            <span id={`${id}-e`} className="font-semibold text-(--ap-rose)">{textErr}</span>
            <span className="text-(--ap-faint) tabular-nums">{text.length} / {MAX}</span>
          </span>
        </div>
      </div>
      <div className="flex flex-col gap-2 border-t border-(--ap-line) bg-(--ap-surface) px-4 py-3">
        <button type="submit" disabled={busy} className="ap-btn ap-btn-p h-12 w-full justify-center rounded-full text-white! disabled:opacity-60">
          {busy ? "Sending..." : "Send message"}
        </button>
        <p className="text-[12px] text-(--ap-muted)">Please don&apos;t include passwords or bank details.</p>
      </div>
    </form>
  );
}

/* ------------------------------------------------------------ conversation */

function Thread({ id, adapter, reload }: { id: string; adapter: ChatAdapter; reload: () => Promise<void> }) {
  const s = useSupportChat();
  const [thread, setThread] = useState<ChatThread | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const text = s.drafts[id] ?? "";
  const end = useRef<HTMLDivElement>(null);
  const count = useRef(0);
  const first = useRef(true);

  const load = useCallback(async () => {
    try {
      const t = await adapter.thread(id);
      setThread(t);
      setFailed(false);
      const theirs = t.messages.filter((m) => !m.mine);
      const last = theirs[theirs.length - 1];
      supportChat.markSeen(id, theirs.length, last ? { by: last.by, photoUrl: last.photoUrl } : null);
      if (first.current) {
        first.current = false;
        void reload(); // the server may count reads itself (Talent): refresh the list's marks
      }
    } catch {
      setFailed(true);
    }
  }, [adapter, id, reload]);
  useEffect(() => {
    const start = window.setTimeout(() => void load(), 0);
    const t = window.setInterval(() => document.visibilityState === "visible" && void load(), 20_000);
    return () => {
      window.clearTimeout(start);
      window.clearInterval(t);
    };
  }, [load]);
  useEffect(() => {
    const n = thread?.messages.length ?? 0;
    if (n !== count.current) end.current?.scrollIntoView({ block: "end" });
    count.current = n;
  }, [thread]);

  async function send(e: FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body || busy) return;
    setBusy(true);
    try {
      await adapter.send(id, body);
      supportChat.setDraft(id, ""); // kept when it fails, so nothing typed is lost
      await load();
      void reload();
    } catch (err) {
      toast.add({ title: "We couldn't send that", description: errorMessage(err), type: "error" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain bg-(--ap-bg) p-4" aria-live="polite">
        {!thread && failed ? (
          <p className="text-[14px] text-(--ap-muted)">
            We couldn&apos;t load this conversation.{" "}
            <button type="button" onClick={() => void load()} className="font-bold text-(--ap-violet)">
              Try again
            </button>
          </p>
        ) : null}
        {!thread && !failed ? <div className="ap-shimmer h-28 rounded-xl" role="status" aria-label="Loading conversation" /> : null}
        {thread ? thread.messages.map((m) => <Bubble key={m.id} m={m} />) : null}
        {thread?.closed ? (
          <span className="ap-chip ap-chip-mute h-6 self-center text-[12px] font-bold">Closed. Write below to reopen it.</span>
        ) : null}
        <div ref={end} />
      </div>
      <form onSubmit={(e) => void send(e)} className="flex flex-col gap-1.5 border-t border-(--ap-line) bg-(--ap-surface) px-3 pt-2.5 pb-[calc(12px+env(safe-area-inset-bottom,0px))]">
        <div className="flex items-end gap-2">
          <label htmlFor={`reply-${id}`} className="sr-only">Write a reply</label>
          <textarea
            id={`reply-${id}`}
            rows={1}
            maxLength={MAX}
            value={text}
            onChange={(e) => supportChat.setDraft(id, e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
            placeholder="Write a reply..."
            className="ap-input max-h-32 min-h-11 flex-1 resize-none rounded-[22px] py-2.5 text-[15px] [field-sizing:content]"
          />
          <button type="submit" aria-label="Send" data-sc-send="" disabled={busy || !text.trim()} className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-(--ap-violet) text-white transition-opacity disabled:opacity-50">
            <ArrowRight className="size-[18px]" aria-hidden="true" />
          </button>
        </div>
        <p className="pl-1.5 text-[12px] text-(--ap-muted)">Please don&apos;t include passwords or bank details.</p>
      </form>
    </>
  );
}

function Bubble({ m }: { m: ChatMessage }) {
  if (m.mine)
    return (
      <div className="sc-mine max-w-[80%] self-end rounded-[14px] rounded-br-[4px] bg-(--ap-violet) px-3 py-2.5 text-white">
        <p className="text-[14.5px] leading-snug whitespace-pre-wrap wrap-anywhere">{m.body}</p>
        <p className="mt-1 text-right text-[11.5px] opacity-80">You · {when(m.at)}</p>
      </div>
    );
  return (
    <div className="flex max-w-[88%] items-end gap-2 self-start">
      <Avatar name={m.by} url={m.photoUrl} size={30} />
      <div className="sc-theirs rounded-[14px] rounded-bl-[4px] border border-(--ap-line) bg-(--ap-surface) px-3 py-2.5">
        <p className="text-[14.5px] leading-snug whitespace-pre-wrap text-(--ap-ink) wrap-anywhere">{m.body}</p>
        <p className="mt-1 text-[11.5px] text-(--ap-muted)">{/^beeliv/i.test(m.by) ? m.by : `${m.by} · Beeliv`} · {when(m.at)}</p>
      </div>
    </div>
  );
}
