"use client";

/**
 * A real applicant's CV, passport photograph and valid ID, as Beeliv's server holds them
 * (POST /api/applicant/documents/summary, the same read the Documents page uses). Read once per page load and shared.
 * Sample (prototype) mode keeps using the store's own documents.
 */
import { useEffect, useState } from "react";
import { isLiveApplicant } from "./service";
import type { ApplicantDocument } from "./types";

export type LiveDoc = { slot: "cv" | "passport-photo" | "valid-id"; fileName: string; size: number; review: string };

const NAME: Record<LiveDoc["slot"], string> = { cv: "CV", "passport-photo": "Passport photograph", "valid-id": "Valid ID" };

let cache: Promise<LiveDoc[]> | null = null;
function load(): Promise<LiveDoc[]> {
  cache ??= fetch("/api/applicant/documents/summary", { method: "POST", credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json" }, body: "{}" })
    .then((r) => r.json())
    .then((j: { ok?: boolean; items?: { slot: string; current: { fileName: string; size: number; review: string } | null }[] }) =>
      (j?.ok === true && Array.isArray(j.items) ? j.items : [])
        .filter((i) => i.current && (i.slot === "cv" || i.slot === "passport-photo" || i.slot === "valid-id"))
        .map((i) => ({ slot: i.slot as LiveDoc["slot"], fileName: i.current!.fileName, size: i.current!.size, review: i.current!.review })),
    )
    .catch(() => {
      cache = null; // try again next time
      return [];
    });
  return cache;
}

/** null while loading (live), [] when nothing is on file. */
export function useLiveDocs(): LiveDoc[] | null {
  const live = isLiveApplicant();
  const [docs, setDocs] = useState<LiveDoc[] | null>(null);
  useEffect(() => {
    if (!live) return;
    let alive = true;
    void load().then((d) => alive && setDocs(d));
    return () => {
      alive = false;
    };
  }, [live]);
  return live ? docs : [];
}

/**
 * The documents a screen should count: live = the server's files (as ApplicantDocument rows, so profile completeness
 * and "Career documents" read them), sample mode = the store's own.
 */
export function useProfileDocuments(storeDocs: ApplicantDocument[]): ApplicantDocument[] {
  const live = isLiveApplicant();
  const docs = useLiveDocs();
  if (!live) return storeDocs;
  return (docs ?? []).map((d) => ({
    id: `live-${d.slot}`,
    ownerId: "",
    category: "application" as ApplicantDocument["category"],
    name: NAME[d.slot],
    fileName: d.fileName,
    size: null,
    uploadedOn: null,
    status: (d.review === "resubmission_required" || d.review === "rejected" ? "action-required" : d.review === "verified" ? "verified" : "pending-review") as ApplicantDocument["status"],
    usedInApplicationIds: [],
  }));
}
