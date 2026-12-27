"use client";

import { useEffect, useState } from "react";
import { useStaffHome, useStaffProfile } from "@/lib/staff/hooks";
import { clearContinueAfter, flowHref, readContinueAfter, stepAfter } from "@/lib/staff/onboarding-flow";
import { useRouter } from "next/navigation";
import type { StaffHome } from "@/lib/staff/types";
import { runClock } from "./HomeHero";
import { HomeMobile } from "./HomeMobile";
import { PhoneHome, PtStaffHome } from "./PhoneHome";
import { PtOnboardingHome } from "./PtOnboardingHome";
import { PtStaffHomeSk, PtStaffOnboardingSk } from "@/components/talent-phone/PtStaffSkeletons";
import { useIsPhone } from "@/components/talent-phone/kit";
import { HomeDesktop, HomeDesktopSkeleton } from "./HomeDesktop";
import { HomeError, HomeGate, HomeSkeleton } from "./HomeStates";
import { OnboardingJourney, OnboardingSkeleton } from "./OnboardingJourney";

/**
 * Staff Home. Mobile order is the DOM/`order-*` sequence (today -> required ->
 * upcoming -> training -> announcements). At 1241px+ two columns take over via
 * `contents` wrappers: left = assignment / upcoming / required / leave /
 * training, right = today / attendance / announcements / notifications / help.
 */
/**
 * The outlet's QR holds a Talent link ending in ?scan=123456, so a phone's own camera app opens Home with the code.
 * Clock in (or out) with it straight away, once, then take the code out of the address.
 */
const usedScanCodes = new Set<string>();
function useScanLink(home: StaffHome | null | undefined) {
  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("scan");
    if (!code || !/^\d{6}$/.test(code) || usedScanCodes.has(code) || !home) return;
    const state = home.today.state;
    if (state !== "ready" && state !== "checked-in") return;
    usedScanCodes.add(code);
    window.history.replaceState(null, "", window.location.pathname);
    void runClock(state === "ready" ? "in" : "out", home.today.shift, code);
  }, [home]);
}

export function HomeBody() {
  const { data: home, status, retry } = useStaffHome();
  const phone = useIsPhone();
  useScanLink(home);
  // Guided onboarding: a step was just saved. With fresh data, go straight to the next unfinished step after it; when
  // nothing is left after it, stay on Home. The skeleton shows meanwhile, so Home does not flash.
  const router = useRouter();
  const [after] = useState(readContinueAfter); // read once; Home renders a skeleton until data loads, so no hydration difference
  useEffect(clearContinueAfter, []);
  const nextStep = after && home?.profile.accountStatus === "onboarding" ? stepAfter(home.onboarding, after) : undefined;
  useEffect(() => {
    if (status === "ready" && nextStep?.href) router.replace(flowHref(nextStep.href));
  }, [status, nextStep, router]);
  const holding = status === "ready" && !!nextStep?.href;
  // The shell already loaded the profile, so new staff see a skeleton that matches their own screen.
  const onboarding = useStaffProfile().data?.accountStatus === "onboarding";
  if ((status === "loading" || holding) && phone) return onboarding ? <PtStaffOnboardingSk /> : <PtStaffHomeSk />;
  if (status === "loading" || holding)
    return onboarding ? (
      <OnboardingSkeleton />
    ) : (
      <>
        <div className="min-[1000px]:hidden">
          <HomeSkeleton />
        </div>
        <HomeDesktopSkeleton />
      </>
    );
  if (status === "error" || !home) return <HomeError retry={retry} />;

  const s = home.profile.accountStatus;
  if (s !== "active" && s !== "onboarding") return <HomeGate status={s} />;
  if (s === "onboarding") return phone ? <PtOnboardingHome home={home} /> : <OnboardingJourney home={home} />;
  // Stage 3 phones: the approved phone screen (PT_SHome) in the pt frame. Tablets and desktop unchanged.
  if (phone) return <PtStaffHome home={home} />;

  // Lead 2026-11-24: always the approved Home (same as localhost); the older pilot-menu cards are no longer used.
  // Phones keep the calm single-column Home; from 1000px the richer dashboard takes over.
  return (
    <>
      {/* Phones: the approved phone prototype (PT_SHome). Tablets keep the single-column Home. */}
      <div className="min-[768px]:hidden">
        <PhoneHome home={home} />
      </div>
      <div className="max-[767px]:hidden min-[1000px]:hidden">
        <HomeMobile home={home} />
      </div>
      <div className="max-[999px]:hidden">
        <HomeDesktop home={home} />
      </div>
    </>
  );
}
