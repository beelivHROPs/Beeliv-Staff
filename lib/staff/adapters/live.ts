/**
 * Live Staff adapter. Only the personal-details slice is served (docs/contracts/staff-personal-details-wire.md). It NEVER returns
 * fixture or sample data.
 * Reads with no backend yet answer an honest EMPTY result (null / []), so each screen shows its approved "No ... yet" state
 * instead of an error panel (lead rule: real data, or "Coming soon" / "No ... yet", never an error because a backend is missing).
 * Harmless empties: getNavCounts -> {}, getNotifications -> [], SOPs/training/announcements -> [].
 * Warnings & Records are real (day2-warnings-requests.sql, ../warnings-live.ts).
 * My Assignment is real (day1-assignment-client-shifts.sql, ../assignment-live.ts); none yet -> null / [].
 * Unserved WRITES still throw StaffNotConnectedError: nothing is ever claimed as saved.
 * Sensitive inputs go to the transport body only; this file never logs, keeps or echoes them.
 * Only relative imports so it can be unit-tested offline.
 */
import { liveAttendanceHistory, liveCancelLeave, liveCheck, liveHomeShifts, liveLeaveBalance, liveLeaveRequests, liveRequestLeave, liveSchedule, liveToday } from "../workforce-live";
import type { AdapterEvent, StaffAdapter } from "../adapter";
import { liveAssignments } from "../assignment-live";
import { liveAcknowledgeRecord, liveStaffRecords } from "../warnings-live";
import { livePayslips } from "../payslips-live";
import { enrollmentCall, enrollmentWrite, StaffNotConnectedError } from "../enrollment-transport";
import { onboardingFromChecklist, type EnrollmentChecklist } from "../onboarding-checklist";
import type { AccessibilityInput, AccountStatus, Entitlements, StaffProfile, BankDetailsInput, NextOfKinInput, NinInput, StaffEmployer, StaffEmployment, StaffHome, StaffPersonalDetails, StaffSensitiveStatus } from "../types";

import { liveOpenSop, liveSignSop, liveSops, toAssignment } from "../sops/live";
import { getLiveStaffDocuments, sendLiveStaffDocument } from "../document-transport";
const listeners = new Set<(event: AdapterEvent) => void>();
const emit = (e: AdapterEvent) => listeners.forEach((l) => l(e));
const notConnected = <T>(): Promise<T> => Promise.reject(new StaffNotConnectedError());
/** A read whose backend does not exist yet: nothing to show, so the screen renders its approved empty state. Never sample data. */
const nothingYet = async <T>(): Promise<T[]> => [];

/** Runs a write, then tells subscribers to refresh. A failed write notifies nobody. */
async function wrote<T>(run: () => Promise<T>): Promise<T> {
  const value = await run();
  emit("change");
  return value;
}

/** What `profile-get` returns: five fields, no id. */
type ProfileWire = { fullName: string; phone: string; email: string; setupState: "pending-setup" | "pending-approval" | "active" | "suspended"; entitlements: { applicant: boolean; staff: boolean } };

/** Splits at the FIRST space only: no guessing about middle names, titles or surnames. */
export function splitFullName(fullName: string): { firstName: string; lastName: string } {
  const name = fullName.trim();
  const at = name.indexOf(" ");
  return at < 0 ? { firstName: name, lastName: "" } : { firstName: name.slice(0, at), lastName: name.slice(at + 1).trim() };
}

/** Honest account status: "onboarding" while setup is not active or any checklist item is open; "suspended" only when the server says so. */
export function accountStatusFor(setupState: ProfileWire["setupState"], checklistOpen: boolean): AccountStatus {
  if (setupState === "suspended") return "suspended";
  return setupState !== "active" || checklistOpen ? "onboarding" : "active";
}

async function getStaffProfile(): Promise<StaffProfile> {
  const [p, checklist] = await Promise.all([enrollmentCall<ProfileWire>("profile-get"), enrollmentCall<EnrollmentChecklist>("checklist-get")]);
  const open = onboardingFromChecklist(checklist).some((i) => !i.done);
  // staffId is not served, so it is empty; no Staff screen prints it. Nothing else is invented.
  return { id: "", staffId: "", ...splitFullName(p.fullName), preferredName: null, email: p.email, phone: p.phone.trim() ? p.phone : null, avatarUrl: null, roleLabel: "Staff", accountStatus: accountStatusFor(p.setupState, open) };
}

async function getEntitlements(): Promise<Entitlements> {
  const p = await enrollmentCall<ProfileWire>("profile-get");
  return { applicant: p.entitlements.applicant === true, staff: p.entitlements.staff === true, client: false, hr: false, ops: false };
}

/**
 * No fixtures: nothing here is invented. Identity fields are blank because this slice does not serve them, and the account is
 * "onboarding" only while a profile item is still open (otherwise "active"). Everything else is empty.
 */
/** Beeliv's staff file (their own documentation form, lead 2026-12-19). The reference letter is optional. */
const STAFF_FILE_DOCS = new Set(["passport-photo", "valid-id", "birth-certificate", "certificates", "guarantor-form", "reference-letter"]);
const DOC_WHY: Record<string, string> = {
  "passport-photo": "A clear, recent photo of you.",
  "valid-id": "NIN slip, Voter's card, Driver's licence or International passport.",
  "birth-certificate": "Your birth certificate or an age declaration.",
  certificates: "School, culinary or training certificates, in one file.",
  "guarantor-form": "Ask your HR for the form, then upload the signed copy.",
  "reference-letter": "Optional: a letter from your previous place of work.",
};

async function getStaffHome(): Promise<StaffHome> {
  const [checklist, today, shifts, who, placed, balance, docs] = await Promise.all([
    enrollmentCall<EnrollmentChecklist>("checklist-get"),
    // Shifts and attendance are real (workforce-shifts-attendance.sql); if they can't load, Home still opens with none.
    liveToday().catch(() => ({ state: "no-shift" as const, shift: null, checkedInAt: null, checkedOutAt: null, attentionReason: null })),
    liveHomeShifts().catch(() => ({ todaysShifts: [], upcoming: [], recentAttendance: [] })),
    // The person's own name and contact for the greeting (lead 2026-11-24: Home showed "Good evening, •").
    enrollmentCall<ProfileWire>("profile-get").catch(() => null),
    // Own current placement (day1-assignment-client-shifts.sql); if it can't load, Home shows "No assignment yet".
    liveAssignments().catch(() => null),
    // This year's annual leave balance (leave-balance.sql); none if it can't load.
    liveLeaveBalance().catch(() => null),
    // Beeliv's staff file documents (lead 2026-12-19): missing ones become Home actions. None if they can't load.
    getLiveStaffDocuments().catch(() => []),
  ]);
  const profileItems = onboardingFromChecklist(checklist);
  // Account status still follows the profile items only, so staff who are already active never drop back to the new-starter Home.
  const open = profileItems.some((i) => !i.done);
  const fileDocs = docs.filter((d) => STAFF_FILE_DOCS.has(d.id));
  const docDone = (status: string) => status === "verified" || status === "under-review";
  const onboarding = [...profileItems, ...fileDocs.map((d) => ({ id: `ob-doc-${d.id}`, kind: "document" as const, label: `Upload: ${d.name}`, done: docDone(d.status), agreement: null, href: "/staff/documents", detail: DOC_WHY[d.id] ?? "Beeliv needs this for your staff file.", dueDate: null }))];
  const requiredActions = fileDocs.filter((d) => !docDone(d.status) && d.id !== "reference-letter").map((d) => ({
    id: `req-doc-${d.id}`, kind: (d.status === "update-required" ? "document-request" : "document") as "document" | "document-request",
    title: d.status === "update-required" ? `Update: ${d.name}` : `Upload: ${d.name}`, detail: DOC_WHY[d.id] ?? "Beeliv needs this for your staff file.",
    dueDate: null, href: "/staff/documents", actionLabel: d.status === "update-required" ? "Update" : "Upload",
  }));
  return {
    profile: { id: "", staffId: "", ...splitFullName(typeof who?.fullName === "string" ? who.fullName : ""), preferredName: null, email: typeof who?.email === "string" ? who.email : "", phone: typeof who?.phone === "string" && who.phone.trim() ? who.phone : null, avatarUrl: null, roleLabel: "Staff", accountStatus: open ? "onboarding" : "active" },
    assignment: placed?.current ?? null,
    today,
    todaysShifts: shifts.todaysShifts,
    requiredActions,
    upcoming: shifts.upcoming,
    recentAttendance: shifts.recentAttendance,
    leave: [],
    leaveSummary: balance,
    learning: [],
    learningSummary: null,
    announcements: [],
    onboarding: open ? onboarding : null,
  };
}

export const liveStaffAdapter: StaffAdapter = {
  subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },

  getStaffHome,
  getEntitlements,
  getStaffProfile,
  getNavCounts: async () => ({}),
  getCurrentAssignment: async () => (await liveAssignments()).current,
  getAssignmentHistory: async () => (await liveAssignments()).history,
  getSchedule: (range) => liveSchedule(range),
  getTodayAttendance: () => liveToday(),
  getAttendanceHistory: () => liveAttendanceHistory(),
  getLeaveRequests: () => liveLeaveRequests(),
  getStaffDocuments: getLiveStaffDocuments,
  getSOPs: async () => (await liveSops()).map(toAssignment),
  getSopLibrary: () => liveSops(),
  getTraining: () => nothingYet(),
  getStaffRecords: () => liveStaffRecords(),
  getPayslips: () => livePayslips(),
  getAnnouncements: () => nothingYet(),
  getNotifications: async () => [],
  getPersonalDetails: () => enrollmentCall<StaffPersonalDetails>("personal-get"),
  getEmployment: () => enrollmentCall<StaffEmployment>("employment-get"),
  getSensitiveStatus: () => enrollmentCall<StaffSensitiveStatus>("sensitive-status"),

  checkIn: (code) => wrote(() => liveCheck("in", code)),
  checkOut: (code, reason) => wrote(() => liveCheck("out", code, reason)),
  requestLeave: (input) => wrote(() => liveRequestLeave(input)),
  cancelLeaveRequest: (id) => wrote(() => liveCancelLeave(id)),
  uploadStaffDocument: (slot, file) => wrote(() => sendLiveStaffDocument(slot, file)),
  replaceStaffDocument: (slot, file) => wrote(() => sendLiveStaffDocument(slot, file)),
  acknowledgeAgreement: () => notConnected(),
  startTraining: () => notConnected(),
  completeTraining: () => notConnected(),
  acknowledgeSOP: (id) => wrote(() => liveSignSop(id)),
  openSop: (id) => wrote(() => liveOpenSop(id)),
  completeSOP: () => notConnected(),
  saveSOPProgress: () => notConnected(),
  markNotificationRead: () => notConnected(),
  deleteNotification: () => notConnected(),
  acknowledgeStaffRecord: (id: string) => wrote(() => liveAcknowledgeRecord(id)),
  updateStaffContact: () => notConnected(),
  savePersonalDetails: (input: StaffPersonalDetails) => wrote(() => enrollmentWrite<StaffPersonalDetails>("personal-save", { input })),
  saveEmployer: (which: "current" | "previous", input: StaffEmployer) => wrote(() => enrollmentWrite<StaffEmployment>("employer-save", { which, input })),
  saveNextOfKin: (input: NextOfKinInput) => wrote(() => enrollmentWrite<StaffSensitiveStatus>("kin-save", { input })),
  saveNin: (input: NinInput) => wrote(() => enrollmentWrite<StaffSensitiveStatus>("nin-save", { input })),
  saveBankDetails: (input: BankDetailsInput) => wrote(() => enrollmentWrite<StaffSensitiveStatus>("bank-save", { input })),
  saveAccessibility: (input: AccessibilityInput) => wrote(() => enrollmentWrite<StaffSensitiveStatus>("accessibility-save", { input })),
};
