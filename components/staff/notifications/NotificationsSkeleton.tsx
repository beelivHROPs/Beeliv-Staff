import { NotificationsPageSkeleton } from "@/components/shared/notifications/NotificationStates";
import { PhoneOr, PtStaffNotificationsSk } from "@/components/talent-phone/PtStaffSkeletons";

/** Also used by the route-level loading.tsx. Same skeleton as every other app (components/shared/notifications). */
function NotificationsSkeletonDesk() {
  return <NotificationsPageSkeleton />;
}

/** Phones: the shimmer on the new phone page's frame; desktop keeps the one above. */
export function NotificationsSkeleton() {
  return <PhoneOr phone={<PtStaffNotificationsSk />}><NotificationsSkeletonDesk /></PhoneOr>;
}
