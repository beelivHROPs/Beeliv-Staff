"use client";

import { useRouter } from "next/navigation";
import { AreaError } from "@/components/shared/AreaError";
import { PtBell, PtIcon, useIsPhone } from "@/components/talent-phone/kit";

/** Staff 404 inside the app frame. Phones get the same top bar as the other Staff pages (back + bell), like the Applicant 404. */
export function StaffNotFound() {
  return <TalentNotFound home="/staff" />;
}

/** Talent (Staff or Applicant) 404 inside the app frame; phones get the shared top bar (back + bell). */
export function TalentNotFound({ home }: { home: string }) {
  const router = useRouter();
  const phone = useIsPhone();
  if (!phone) return <AreaError kind="not-found" homeHref={home} inShell />;
  return (
    <div className="pt">
      <div>
        <div className="pt-top">
          <button type="button" className="pt-rb" aria-label="Back" onClick={() => (window.history.length > 1 ? router.back() : router.push(home))}>{PtIcon.back(18)}</button>
          <span className="flex-1" />
          <PtBell />
        </div>
      </div>
      <AreaError kind="not-found" homeHref={home} inShell />
    </div>
  );
}
