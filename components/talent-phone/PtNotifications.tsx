"use client";

/**
 * Stage 3 phone Notifications: the shared phone design, the same as Admin's (design sheet PA_Notifications,
 * lead-approved 2026-12-20), in Talent's colours; header as sheet PT_ANotifications (back + centred title, no bar).
 *   New N / Earlier ........ New = unread, Earlier = already read
 *   Mark all as read ....... small link above the list, only while something is new
 *   row .................... square neutral tile with an icon by type; bold title; message · time; "New" chip
 *                            ("Urgent" in red when urgent), an arrow once read
 *   tap .................... marks read and opens its record (no record: marks read only)
 *   Show more .............. under Earlier (live paging)
 *   settings ............... a card with "All notification settings" (no sound switch: sounds are Admin + Client only)
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";
import { relativeTime } from "@/components/shared/notifications/meta";
import type { SharedNotification } from "@/lib/notifications/types";
import { PtChip, PtIcon } from "./kit";

type Props = {
  items: SharedNotification[];
  onOpen: (n: SharedNotification) => void;
  onMarkAllRead: () => void;
  hasMore?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => void;
  /** Where Back goes with no history, and where the settings row links (Staff passes its own). */
  home?: string;
  settingsHref?: string;
};

const svg = (d: ReactNode) => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>;
const ICON: Record<SharedNotification["severity"], ReactNode> = {
  success: svg(<path d="M5 12l5 5 9-10" />),
  attention: svg(<><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" /><path d="M10 20a2 2 0 0 0 4 0" /></>),
  urgent: svg(<><path d="M12 4l9 16H3z" /><path d="M12 10v4M12 17v.5" /></>),
  info: svg(<><circle cx="12" cy="12" r="8.5" /><path d="M12 11v5M12 8v.5" /></>),
};

function Row({ n, onOpen }: { n: SharedNotification; onOpen: () => void }) {
  const unread = n.readAt === null;
  const urgent = n.severity === "urgent";
  const inner = (
    <>
      <span className={`pt-ic${urgent ? " ro" : ""}`} aria-hidden="true">{ICON[n.severity] ?? ICON.info}</span>
      <span className="min-w-0 flex-1">
        <span className="pt-nm" style={unread ? undefined : { fontWeight: 600 }}>{n.title}</span>
        <span className="pt-sub line-clamp-2" style={{ whiteSpace: "normal", marginTop: 2 }} suppressHydrationWarning>
          {[n.body, relativeTime(n.createdAt)].filter(Boolean).join(" · ")}
        </span>
      </span>
      {unread ? (
        <PtChip tone={urgent ? "ro" : "in"}>{urgent ? "Urgent" : "New"}</PtChip>
      ) : n.href ? (
        <span className="flex-none text-(--pt-ink)">{PtIcon.chev(16)}</span>
      ) : null}
    </>
  );
  return n.href ? (
    <Link href={n.href} className="pt-row" onClick={onOpen}>{inner}</Link>
  ) : (
    <button type="button" className="pt-row w-full border-x-0 border-b-0 bg-transparent text-left" onClick={onOpen} aria-label={unread ? `${n.title}, mark as read` : n.title}>{inner}</button>
  );
}

export function PtNotificationsTop({ home = "/applicant" }: { home?: string }) {
  const router = useRouter();
  return (
    <div className="pt-top">
      <button type="button" className="pt-rb" aria-label="Back" onClick={() => (window.history.length > 1 ? router.back() : router.push(home))}>{PtIcon.back(18)}</button>
      <div className="min-w-0 flex-1 truncate text-center text-[17px] font-bold">Notifications</div>
      <span className="w-10 flex-none" aria-hidden="true" />
    </div>
  );
}

export function PtNotifications({ items, onOpen, onMarkAllRead, hasMore, loadingMore, onLoadMore, home = "/applicant", settingsHref = "/applicant/settings#s-notif" }: Props) {
  const [tab, setTab] = useState<"new" | "earlier">("new");
  const sorted = useMemo(() => [...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [items]);
  const fresh = sorted.filter((n) => n.readAt === null);
  const earlier = sorted.filter((n) => n.readAt !== null);
  const shown = tab === "new" ? fresh : earlier;

  return (
    <div className="pt">
      <PtNotificationsTop home={home} />
      <div className="pt-body" style={{ gap: 12 }}>
        <div className="pt-seg" role="group" aria-label="Show">
          <button type="button" aria-pressed={tab === "new"} onClick={() => setTab("new")}>{fresh.length ? `New ${fresh.length}` : "New"}</button>
          <button type="button" aria-pressed={tab === "earlier"} onClick={() => setTab("earlier")}>Earlier</button>
        </div>

        {tab === "new" && fresh.length > 0 ? (
          <div className="-mb-1 flex justify-end">
            <button type="button" onClick={onMarkAllRead} className="border-0 bg-transparent p-0 text-[14px] font-bold text-(--pt-violet)">Mark all as read</button>
          </div>
        ) : null}
        <div className="pt-card overflow-hidden">
          {shown.length === 0 ? (
            tab === "new" ? (
              <div className="flex items-center justify-between gap-3 pr-3.5">
                <p className="m-0 p-3.5 text-[14px] text-(--pt-muted)">You&apos;re all caught up.</p>
                {earlier.length ? <button type="button" onClick={() => setTab("earlier")} className="border-0 bg-transparent p-0 text-[14px] font-bold text-(--pt-violet)">See earlier</button> : null}
              </div>
            ) : (
              <p className="m-0 p-3.5 text-[14px] text-(--pt-muted)">Nothing earlier yet.</p>
            )
          ) : (
            shown.map((n) => <Row key={n.id} n={n} onOpen={() => onOpen(n)} />)
          )}
        </div>
        {tab === "earlier" && hasMore && onLoadMore ? (
          <button type="button" onClick={onLoadMore} disabled={loadingMore} className="pt-gbtn self-center">{loadingMore ? "Loading..." : "Show more"}</button>
        ) : null}

        <div className="pt-card overflow-hidden">
          <Link href={settingsHref} className="pt-row">
            <span className="min-w-0 flex-1">
              <span className="pt-nm">All notification settings</span>
              <span className="pt-sub" style={{ whiteSpace: "normal" }}>Important updates always reach you.</span>
            </span>
            {PtIcon.chev(16)}
          </Link>
        </div>
      </div>
    </div>
  );
}
