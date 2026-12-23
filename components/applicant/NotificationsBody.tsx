"use client";

/**
 * Applicant notifications: the shared notification set (components/shared/notifications), the same
 * design every Beeliv app uses. This file only maps the Applicant data onto it and keeps the Applicant
 * behaviour: opening marks read, delete asks first, "Mark all read".
 * LIVE (a real applicant): the same screen reads the real Talent bell (lib/notifications/live.ts). Opening marks read
 * and follows the link; there is no delete (the server keeps the list; read items are cleared after 90 days).
 */
import { useMemo } from "react";
import { toast } from "@/components/ui/toast";
import { NotificationList } from "@/components/shared/notifications/NotificationList";
import { AlertSettingsCard } from "@/components/shared/notifications/NotificationDesk";

const ASIDE = <AlertSettingsCard rows={[]} note="Important updates always reach you. Choose the rest in Settings." settingsHref="/applicant/settings#s-notif" settingsLabel="Choose your updates" />;
import { deleteNotification, markAllNotificationsRead, markNotificationRead, useApplicantStore, useIsLiveApplicant } from "@/lib/applicant/service";
import { NotificationError, NotificationSkeleton } from "@/components/shared/notifications/NotificationStates";
import { useLiveNotifications } from "@/lib/notifications/live";
import { errorMessage } from "@/lib/shared/error-messages";
import { formatDateShort, formatTime } from "@/lib/applicant/time";
import type { AppNotification, Interview } from "@/lib/applicant/types";
import { fromApplicant } from "@/lib/notifications/adapters";
import { confirmAction } from "./ConfirmDialog";
import { PageHeading } from "./primitives";
import { useIsPhone } from "@/components/talent-phone/kit";
import { PtNotifications, PtNotificationsTop } from "@/components/talent-phone/PtNotifications";

/** Adds the scheduled date/time to an "Interview scheduled" notice, from the live interview record. */
function detailFor(n: AppNotification, interviews: Interview[]) {
  // Only invitations get the date appended; reminders already carry their own wording.
  // Notices raised with a shared event code (interview changed / cancelled) already carry the new time in their own text.
  const invite = n.code ? false : n.kind ? n.kind === "interview-invitation" : n.icon === "cal";
  if (!invite || / on [A-Z][a-z]{2},/.test(n.detail)) return n.detail;
  const iv = interviews.find((i) => i.status === "scheduled" && i.scheduledAt);
  if (!iv?.scheduledAt) return n.detail;
  const wd = new Date(iv.scheduledAt).toLocaleDateString("en-US", { weekday: "short" });
  return `${n.detail.replace(/\.$/, "")} on ${wd}, ${formatDateShort(iv.scheduledAt)} at ${formatTime(iv.scheduledAt)}.`;
}

const EMPTY_TEXT = "Updates about your applications, interviews and documents will show up here.";

export function NotificationsBody() {
  return useIsLiveApplicant() ? <LiveNotificationsBody /> : <SampleNotificationsBody />;
}

function SampleNotificationsBody() {
  const store = useApplicantStore();
  const { shared, labels } = useMemo(() => {
    const labels = new Map<string, string>();
    const shared = store.notifications.map((n: AppNotification) => {
      if (n.link) labels.set(n.id, n.link.label);
      return { ...fromApplicant(n), body: detailFor(n, store.interviews) };
    });
    return { shared, labels };
  }, [store.notifications, store.interviews]);
  const phone = useIsPhone();

  // Phones get the Stage 3 page (design sheet PT_ANotifications); desktop below is unchanged.
  if (phone)
    return (
      <PtNotifications
        items={shared}
        onOpen={(n) => {
          if (n.readAt === null) void markNotificationRead(n.id);
        }}
        onMarkAllRead={() => {
          void markAllNotificationsRead();
          toast.add({ title: "All notifications marked as read" });
        }}
      />
    );

  return (
    <div>
      <div className="min-[1000px]:hidden">
        <PageHeading title="Notifications" />
      </div>
      <NotificationList
        wide
        tiles
        aside={ASIDE}
        items={shared}
        emptyText={EMPTY_TEXT}
        actionLabelFor={(n) => labels.get(n.id)}
        onOpen={(n) => {
          if (n.readAt === null) void markNotificationRead(n.id);
        }}
        onMarkAllRead={() => {
          void markAllNotificationsRead();
          toast.add({ title: "All notifications marked as read" });
        }}
        onDelete={async (n) => {
          const ok = await confirmAction({
            tone: "danger",
            title: "Delete this notification?",
            description: `"${n.title}" will be removed from your notifications. This can't be undone.`,
            confirmLabel: "Delete notification",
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

/** Live: the real Talent notifications, in the same heading and list as the sample screen. */
function LiveNotificationsBody() {
  const live = useLiveNotifications("talent");
  const phone = useIsPhone();

  async function markAll() {
    try {
      await live.markAllRead();
      toast.add({ title: "All notifications marked as read" });
    } catch (e) {
      toast.add({ title: "We couldn't update your notifications", description: errorMessage(e), type: "error" });
    }
  }

  if (phone) {
    if (live.status === "ready")
      return (
        <PtNotifications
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
      <div className="pt">
        <PtNotificationsTop />
        <div className="pt-body">
          {live.status === "loading" ? <NotificationSkeleton /> : <NotificationError onRetry={live.retry} restricted={live.status === "restricted"} />}
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className={live.status === "ready" ? "min-[1000px]:hidden" : ""}>
        <PageHeading title="Notifications" />
      </div>
      {live.status === "loading" ? (
        <NotificationSkeleton />
      ) : live.status === "error" || live.status === "restricted" ? (
        <NotificationError onRetry={live.retry} restricted={live.status === "restricted"} />
      ) : (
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
      )}
    </div>
  );
}
