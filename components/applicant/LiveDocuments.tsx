"use client";

/**
 * Documents page for a REAL applicant: the CV, passport photograph and valid ID kept on Beeliv's server
 * (POST /api/applicant/documents/summary). Uploading or replacing goes through the same private, virus-scanned upload
 * as the application form (UploadSlotField). Nothing is kept only in this browser.
 */
import { useEffect, useState } from "react";
import { FileText, IdCard, Image as ImageIcon } from "@/components/applicant/icons";
import { UploadSlotField } from "./apply/UploadSlot";
import { PageHeading } from "./primitives";
import { CARD, sectionTitleClass } from "./SectionCard";
import type { UploadSlot } from "@/lib/applicant/uploads/types";

type Current = { fileName: string; size: number; review: string } | null;
const ROWS: { slot: UploadSlot; name: string; icon: typeof FileText }[] = [
  { slot: "cv", name: "CV", icon: FileText },
  { slot: "passport-photo", name: "Passport photograph", icon: ImageIcon },
  { slot: "valid-id", name: "Valid ID (e.g. NIN slip)", icon: IdCard },
];
const size = (n: number) => (n < 1_000_000 ? `${Math.max(1, Math.round(n / 1000))} KB` : `${(n / 1_000_000).toFixed(1)} MB`);
const REVIEW: Record<string, string> = { verified: "Verified by Beeliv", pending: "Waiting for Beeliv to check", not_requested: "Saved", resubmission_required: "Beeliv asked for a new copy", rejected: "Not accepted: upload a new copy" };

export function LiveDocuments() {
  const [current, setCurrent] = useState<Record<string, Current> | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/api/applicant/documents/summary", { method: "POST", credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json" }, body: "{}" })
      .then((r) => r.json())
      .then((j: { ok?: boolean; items?: { slot: string; current: { fileName: string; size: number; review: string } | null }[] }) => {
        if (!alive) return;
        const out: Record<string, Current> = {};
        for (const i of j?.ok === true && Array.isArray(j.items) ? j.items : []) out[i.slot] = i.current ? { fileName: i.current.fileName, size: i.current.size, review: i.current.review } : null;
        setCurrent(out);
      })
      .catch(() => alive && setCurrent({}));
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div>
      <PageHeading title="Documents" subtitle="Stored once, reused across your applications." />
      <section className={CARD} aria-labelledby="live-docs-h">
        <h2 id="live-docs-h" className={`${sectionTitleClass()} mb-1.5`}>
          Application documents
        </h2>
        <p className="ap-sm mb-3 text-(--ap-muted)">Saved privately with Beeliv and checked for viruses. Only Beeliv&apos;s team can open them.</p>
        {current === null ? (
          <p className="ap-sm py-4 text-(--ap-muted)" role="status">Loading your documents...</p>
        ) : (
          <div className="flex flex-col">
            {ROWS.map(({ slot, name, icon }) => {
              const c = current[slot];
              return (
                <UploadSlotField
                  key={slot}
                  slot={slot}
                  title={name}
                  icon={icon}
                  existing={c ? { fileName: c.fileName, detail: [c.fileName, size(c.size), REVIEW[c.review] ?? "Saved"].join(" · "), verified: c.review === "verified" } : undefined}
                />
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
