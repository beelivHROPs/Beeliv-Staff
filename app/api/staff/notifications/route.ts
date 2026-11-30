import { notificationRoutes } from "@/lib/server/notifications";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/staff/notifications[?before=ISO]: the signed-in user's own bell notifications, newest first (20 per page).
 * POST /api/staff/notifications { ids?: uuid[] }: mark those read (no ids = all). Same-origin JSON only.
 * App "talent" (Staff and Applicant share one Talent login, so both use this route).
 */
const routes = notificationRoutes("talent");
export const GET = routes.GET;
export const POST = routes.POST;
