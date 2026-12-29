"use client";

/**
 * LIVE participant forms (docs/contracts/forms.sql through /api/applicant/forms/* and /api/staff/forms/*).
 * The database sends only PUBLISHED forms for this person's audience, without answer keys, points or marking, plus the ids
 * of the forms this person already sent. Imports nothing from lib/admin/** (same rule as participant-store.ts).
 * Answers in progress stay on this device (components/applicant/tests/taker.ts) until they are sent, once.
 */
import { useEffect, useSyncExternalStore } from "react";
import type { Attempt, ParticipantForm } from "./participant-types";

export type ParticipantApp = "applicant" | "staff";
type State = { status: "idle" | "loading" | "ready" | "error"; forms: ParticipantForm[]; sent: string[] };
const INITIAL: State = { status: "idle", forms: [], sent: [] };
const stores: Record<ParticipantApp, { state: State; listeners: Set<() => void>; inflight: Promise<void> | null }> = {
  applicant: { state: INITIAL, listeners: new Set(), inflight: null },
  staff: { state: INITIAL, listeners: new Set(), inflight: null },
};
const set = (app: ParticipantApp, next: State) => {
  stores[app].state = next;
  stores[app].listeners.forEach((l) => l());
};

type Rec = Record<string, unknown>;
const rec = (v: unknown): Rec => (v && typeof v === "object" && !Array.isArray(v) ? (v as Rec) : {});
const str = (v: unknown) => (typeof v === "string" ? v : "");

async function post(app: ParticipantApp, action: string, body: Rec): Promise<Rec> {
  const res = await fetch(`/api/${app}/forms/${action}`, { method: "POST", credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return rec(await res.json().catch(() => null));
}

function toForm(v: unknown): ParticipantForm {
  const f = rec(v);
  return {
    id: str(f.id), version: Number(f.version) || 1, kind: f.kind === "appraisal" ? "appraisal" : "test", title: str(f.title), description: str(f.description),
    clientName: str(f.clientName) || undefined, jobTitle: str(f.vacancyTitle) || undefined, vacancyId: str(f.vacancyId) || undefined, audience: f.audience === "staff" ? "staff" : "applicants",
    timeLimitMinutes: typeof f.timeLimitMinutes === "number" ? f.timeLimitMinutes : null, attemptsAllowed: 1,
    questions: (Array.isArray(f.questions) ? f.questions : []) as ParticipantForm["questions"],
  };
}

/** Loads (or reloads) this person's forms. A failed load keeps what is shown and marks an error only on first load. */
export function loadParticipantForms(app: ParticipantApp): Promise<void> {
  const s = stores[app];
  if (s.inflight) return s.inflight;
  if (s.state.status === "idle") set(app, { ...s.state, status: "loading" });
  s.inflight = post(app, "list", {})
    .then((j) => {
      if (j.ok !== true) throw new Error("unavailable");
      set(app, { status: "ready", forms: (Array.isArray(j.items) ? j.items : []).map(toForm), sent: (Array.isArray(j.sent) ? j.sent : []).map(str) });
    })
    .catch(() => {
      if (s.state.status !== "ready") set(app, { ...s.state, status: "error" });
    })
    .finally(() => {
      s.inflight = null;
    });
  return s.inflight;
}

/** The live forms for this person (`enabled` false = not a live session: returns an empty, ready state and loads nothing). */
export function useParticipantForms(app: ParticipantApp, enabled: boolean): State & { ready: boolean } {
  const state = useSyncExternalStore(
    (l) => {
      stores[app].listeners.add(l);
      return () => stores[app].listeners.delete(l);
    },
    () => (enabled ? stores[app].state : INITIAL),
    () => INITIAL,
  );
  useEffect(() => {
    if (enabled && stores[app].state.status === "idle") void loadParticipantForms(app);
  }, [app, enabled]);
  return { ...state, ready: !enabled || state.status === "ready" || state.status === "error" };
}

/** Sends the person's own answers once. Resolves with the submission id; rejects when it could not be sent. */
export async function submitParticipant(app: ParticipantApp, a: Attempt): Promise<{ id: string }> {
  const j = await post(app, "submit", { formId: a.formId, formVersion: a.formVersion, startedAt: a.startedAt, answers: a.answers, otherText: a.otherText, applicationId: a.applicationId ?? null });
  if (j.ok === true) {
    void loadParticipantForms(app);
    return { id: str(j.id) };
  }
  if (j.reason === "already_sent") {
    void loadParticipantForms(app);
    return { id: "" };
  }
  throw new Error(str(j.reason) || "unavailable");
}

/** For search: the live list without a hook. */
export async function participantFormsNow(app: ParticipantApp): Promise<ParticipantForm[]> {
  if (stores[app].state.status !== "ready") await loadParticipantForms(app);
  return stores[app].state.forms;
}
