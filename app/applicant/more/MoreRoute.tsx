"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { PtMore } from "@/components/talent-phone/PtMore";
import { useIsPhone } from "@/components/talent-phone/kit";

/** Phones get the More page; a wider screen (no phone bar) goes to Home, where the sidebar has every link. */
export function MoreRoute() {
  const phone = useIsPhone();
  const router = useRouter();
  useEffect(() => {
    if (phone === false) router.replace("/applicant");
  }, [phone, router]);
  return phone ? <PtMore /> : null;
}
