"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useIsPhone } from "@/components/talent-phone/kit";

/**
 * Phones have one search: the Jobs page (the raised Search button in the bottom bar). An old link to the
 * "see all results" page lands there instead, keeping the words typed. Desktop is untouched.
 */
export function PhoneToJobs() {
  const phone = useIsPhone();
  const router = useRouter();
  const params = useSearchParams();
  useEffect(() => {
    if (phone !== true) return;
    const q = params.get("q")?.trim();
    router.replace(q ? `/applicant/jobs?q=${encodeURIComponent(q)}` : "/applicant/jobs");
  }, [phone, params, router]);
  return null;
}
