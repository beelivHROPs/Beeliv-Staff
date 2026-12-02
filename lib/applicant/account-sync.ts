"use client";

/**
 * LIVE applicants only (started by ApplicantLiveBoot): loads the person's saved choices and pause state from Beeliv's
 * server once, and saves job-alert changes made anywhere in the app. Preview mode never runs this, so localhost keeps
 * its device-only behaviour.
 */
import { useSyncExternalStore } from "react";
import { toast } from "@/components/ui/toast";
import { persistJobAlertWith, setJobAlert } from "@/components/applicant/jobs/alert-store";
import { setSettingValues } from "./settings";
import { readAccount, saveSettings, type AccountState } from "./account-live";

let started = false;
let paused = false;
const listeners = new Set<() => void>();

function apply(s: AccountState) {
  const { jobAlert, ...rest } = s.settings;
  setSettingValues(rest);
  setJobAlert({ on: jobAlert.on, freq: jobAlert.freq, ch: ["Email"] }, { save: false });
  setPausedValue(s.paused);
}

export function setPausedValue(next: boolean) {
  paused = next;
  for (const l of listeners) l();
}
export function usePausedAccount(): boolean {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => paused,
    () => false,
  );
}

export function startAccountSync() {
  if (started || typeof window === "undefined") return;
  started = true;
  persistJobAlertWith((next, previous) => {
    void saveSettings({ jobAlert: { on: next.on, freq: next.freq } }).then((saved) => {
      if (saved) return;
      setJobAlert(previous, { save: false });
      toast.add({ type: "error", title: "Your job alert choice wasn't saved", description: "Check your connection and try again." });
    });
  });
  void readAccount().then((s) => {
    if (s) apply(s);
  });
}
