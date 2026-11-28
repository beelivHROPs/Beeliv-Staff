import { AuthFailure, enforceOrigin } from "@/lib/server/auth/service";
import { selfStaffPhoto } from "@/lib/server/staff-photos";

export const runtime = "nodejs";
const HEADERS = { "Cache-Control": "private, no-store" };

/** The signed-in staff member's own photo link (one hour). Same-origin POST only. */
export async function POST(request: Request) {
  try {
    enforceOrigin(request, "talent");
    return Response.json({ ok: true, url: await selfStaffPhoto() }, { headers: HEADERS });
  } catch (error) {
    const f = error instanceof AuthFailure ? error : new AuthFailure("unavailable", 503);
    return Response.json({ ok: false, reason: f.code }, { status: f.status, headers: HEADERS });
  }
}
