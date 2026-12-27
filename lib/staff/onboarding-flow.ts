"use client";

/**
 * Guided onboarding (lead 2026-12-27): "Continue onboarding" opens a step with `?flow=1`. When that step is SAVED,
 * the person goes back to Home, which (with fresh server data) sends them straight to the next unfinished step AFTER
 * the one just saved, again with `?flow=1`. When nothing is left after it, they stay on Home. Opening a step any
 * other way is unchanged. The hand-off uses sessionStorage, read once by Home.
 */
import { useRouter } from "next/navigation";
import { useCallback } from "react";
import type { OnboardingItem } from "./types";

const KEY = "bv-staff-onboarding-continue";

/** "/staff/profile#banking" -> "/staff/profile?flow=1#banking" */
export function flowHref(href: string): string {
  const [path, hash] = href.split("#");
  const withFlow = path.includes("?") ? `${path}&flow=1` : `${path}?flow=1`;
  return hash ? `${withFlow}#${hash}` : withFlow;
}

export const inOnboardingFlow = () => typeof window !== "undefined" && new URLSearchParams(window.location.search).get("flow") === "1";

/** Home: the step id just saved in guided mode, or null. Pure read (safe in a state initializer); clear it after. */
export function readContinueAfter(): string | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
}
export function clearContinueAfter(): void {
  try {
    window.sessionStorage.removeItem(KEY);
  } catch {
    /* nothing stored */
  }
}

/** The next unfinished step after `afterId` in checklist order (agreements live in account setup, never here). */
export function stepAfter(items: OnboardingItem[] | null | undefined, afterId: string): OnboardingItem | undefined {
  const list = (items ?? []).filter((i) => i.kind !== "agreement");
  const at = list.findIndex((i) => i.id === afterId);
  return list.slice(at + 1).find((i) => !i.done);
}

/** Call after a step is SAVED (never on cancel): in guided mode, move on to the next step via Home. */
export function useOnboardingAdvance(stepId = ""): (savedStepId?: string) => void {
  const router = useRouter();
  return useCallback((savedStepId?: string) => {
    if (!inOnboardingFlow()) return;
    try {
      window.sessionStorage.setItem(KEY, savedStepId ?? stepId);
    } catch {
      return; // no storage: stay put, nothing breaks
    }
    router.push("/staff");
  }, [router, stepId]);
}
