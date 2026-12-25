"use client";

/**
 * Staff notifications: the shared notification set (components/shared/notifications), the same design
 * every Beeliv app uses. This file maps the Staff data onto it and keeps the Staff behaviour: opening
 * marks read, delete (with an undo-free toast, as before), "Mark all read". One list at every width.
 * LIVE (a real staff member): the same screen reads the real Talent bell (lib/notifications/live.ts). Opening marks read
 * and follows the link; there is no delete (the server keeps the list; read items are cleared after 90 days).
 */
import { useMemo } from "react";
import { NotificationList } from "@/components/shared/notifications/NotificationList";
import { AlertSettingsCard } from "@/components/shared/notifications/NotificationDesk";

const ASIDE = <AlertSettingsCard rows={[]} note="Important updates always reach you. Choose the rest in Settings." settingsHref="/staff/settings#s-notif" settingsLabel="Choose your updates" />;
import { NotificationError } from "@/components/shared/notifications/NotificationStates";
import { toast } from "@/components/ui/toast";
import { useNotifications } from "@/lib/staff/hooks";
import { deleteNotification, markNotificationRead } from "@/lib/staff/service";
import { fromStaff } from "@/lib/notifications/adapters";
import { confirmAction } from "../kit";
import { NotificationsSkeleton } from "./NotificationsSkeleton";
import { errorMessage } from "@/lib/shared/error-messages";
import { useLiveNotifications } from "@/lib/notifications/live";
import { staffMode } from "@/lib/staff/mode";
import { useIsPhone } from "@/components/talent-phone/kit";
import { PtNotifications, PtNotificationsTop } from "@/components/talent-phone/PtNotifications";
import { NotificationSkeleton } from "@/components/shared/notifications/NotificationStates";

const PHONE = { home: "/staff", settingsHref: "/staff/settings#s-notif" };

const EMPTY_TEXT = "Updates about your shifts, leave, documents and assignment will show up here.";

export function NotificationsBody() {
  return staffMode() === "live" ? <LiveNotificationsBody /> : <SampleNotificationsBody />;
}

function SampleNotificationsBody() {
  const { data, status, retry } = useNotifications();
  const { items, labels } = useMemo(() => {
    const labels = new Map<string, string>();
    const items = (data ?? []).map((n) => {
      if (n.destination.label) labels.set(n.id, n.destination.label);
      return fromStaff(n);
    });
    return { items, labels };
  }, [data]);

  const phone = useIsPhone();
  if (phone === true && (status === "loading" || status === "error"))
    return (
      <div className="pt">
        <PtNotificationsTop home="/staff" />
        <div className="pt-body">{status === "error" ? <NotificationError onRetry={retry} /> : <NotificationSkeleton />}</div>
      </div>
    );
  if (status === "loading") return <NotificationsSkeleton />;
  if (status === "error")
    return (
      <div className="mx-auto w-full max-w-[720px] pt-2 min-[768px]:pt-6">
        <h1 className="sr-only">Notifications</h1>
        <NotificationError onRetry={retry} />
      </div>
    );

  async function markAll() {
    try {
      await Promise.all(items.filter((n) => n.readAt === null).map((n) => markNotificationRead(n.id)));
      toast.add({ title: "All notifications marked as read" });
    } catch (e) {
      toast.add({ title: "We couldn't update your notifications", description: errorMessage(e), type: "error" });
    }
  }

  if (phone === true)
    return (
      <PtNotifications
        {...PHONE}
        items={items}
        onOpen={(n) => {
          if (n.readAt === null) void markNotificationRead(n.id);
        }}
        onMarkAllRead={markAll}
      />
    );

  return (
    <div className="w-full pt-2 pb-2 min-[768px]:pt-3">
      <h1 className="mb-5 hidden text-[32px] leading-tight font-bold text-(--ap-ink) min-[768px]:block min-[1000px]:hidden">Notifications</h1>
      <NotificationList
        wide
        tiles
        aside={ASIDE}
        items={items}
        emptyText={EMPTY_TEXT}
        actionLabelFor={(n) => labels.get(n.id)}
        onOpen={(n) => {
          if (n.readAt === null) void markNotificationRead(n.id);
        }}
        onMarkAllRead={markAll}
        onDelete={async (n) => {
          const ok = await confirmAction({
            tone: "danger",
            title: "Delete this notification?",
            description: "It will be removed from your list. This can't be undone.",
            confirmLabel: "Delete",
            cancelLabel: "Keep it",
          });
          if (!ok) return;
          void deleteNotification(n.id);
          toast.add({ title: "Notification deleted" });
        }}
      />
    </div>
  );
}

/** Live: the real notifications. Same skeleton, error state and list as the sample screen. */
function LiveNotificationsBody() {
  const live = useLiveNotifications("talent");
  const phone = useIsPhone();

  if (phone === true && live.status !== "ready")
    return (
      <div className="pt">
        <PtNotificationsTop home="/staff" />
        <div className="pt-body">{live.status === "loading" ? <NotificationSkeleton /> : <NotificationError onRetry={live.retry} restricted={live.status === "restricted"} />}</div>
      </div>
    );
  if (live.status === "loading") return <NotificationsSkeleton />;
  if (live.status === "error" || live.status === "restricted")
    return (
      <div className="mx-auto w-full max-w-[720px] pt-2 min-[768px]:pt-6">
        <h1 className="sr-only">Notifications</h1>
        <NotificationError onRetry={live.retry} restricted={live.status === "restricted"} />
      </div>
    );

  async function markAll() {
    try {
      await live.markAllRead();
      toast.add({ title: "All notifications marked as read" });
    } catch (e) {
      toast.add({ title: "We couldn't update your notifications", description: errorMessage(e), type: "error" });
    }
  }

  if (phone === true)
    return (
      <PtNotifications
        {...PHONE}
        items={live.items}
        onOpen={(n) => {
          if (n.readAt === null) void live.markRead(n.id);
        }}
        onMarkAllRead={markAll}
        hasMore={live.hasMore}
        loadingMore={live.loadingMore}
        onLoadMore={() => void live.loadMore()}
      />
    );

  return (
    <div className="w-full pt-2 pb-2 min-[768px]:pt-3">
      <h1 className="mb-5 hidden text-[32px] leading-tight font-bold text-(--ap-ink) min-[768px]:block min-[1000px]:hidden">Notifications</h1>
      <NotificationList
        wide
        tiles
        aside={ASIDE}
        items={live.items}
        emptyText={EMPTY_TEXT}
        onOpen={(n) => {
          if (n.readAt === null) void live.markRead(n.id);
        }}
        onMarkAllRead={markAll}
        hasMore={live.hasMore}
        loadingMore={live.loadingMore}
        onLoadMore={() => void live.loadMore()}
      />
    </div>
  );
}
