"use client";

import { useState } from "react";
import { lastLoadFailure, lastLoadFailureCause } from "@/lib/shared/load-failure";
import { usePathname } from "next/navigation";
import { causeCopy, ErrorArtState } from "@/components/shared/ErrorArtState";

const DEFAULT_TEXT = "Check your connection and try again. Nothing on your account has changed.";

/**
 * "Couldn't load" state for every Staff page (also used by Admin and Client): the illustrated ErrorArtState
 * (components/shared/ErrorArtState.tsx) with one Try again button, on phones and desktop.
 *
 * The description names the specific reason when one is known (session ended, no access, not switched on yet,
 * no connection, too many attempts): `reason` when the caller passes it, otherwise the reason the data hook just
 * recorded (lib/shared/load-failure.ts). Without one, the approved wording stays.
 */
export function ErrorPanel({ title, retry, reason }: { title: string; retry: () => void; reason?: string | null }) {
  // Read once when the panel appears: it belongs to the failure that made it appear.
  const [noted] = useState(() => lastLoadFailure());
  const [cause] = useState(() => lastLoadFailureCause());
  const why = reason ?? noted;
  // Every screen size (lead 2026-12-27): the illustrated state like the new 404, in place of the yellow card.
  // A specific cause gets its own title and line (offline, session ended, no access...); otherwise the page's own.
  const pathname = usePathname() ?? "/";
  const specific = causeCopy(cause, pathname);
  if (specific) return <ErrorArtState title={specific.title} text={specific.text} onRetry={retry} cause={cause} action={specific.action} />;
  return <ErrorArtState title={title} text={why ? `${why} Nothing on your account has changed.` : DEFAULT_TEXT} onRetry={retry} cause={cause} />;
}
