"use client";

/**
 * Staff Documents on phones (Stage 3): the same layout as the applicant Documents page — title and bell, a
 * "To do / On file" toggle, one card of rows (tile, name, one line, status chip), a short note and "Upload a document". Tapping a row that
 * Beeliv is waiting for opens the file picker; tapping a document on file opens the shared document viewer, where it
 * can also be replaced. Only names and statuses are shown here.
 */
import { useRef, useState } from "react";
import { PtBell, PtChip, PtIcon, type PtTone } from "@/components/talent-phone/kit";
import { DocumentPreviewDialog } from "@/components/shared/documents/DocumentPreview";
import { staffFileKey } from "@/lib/demo-files/keys";
import { useDemoFileMeta } from "@/lib/demo-files/hooks";
import { dueLabel, timeAgo } from "@/lib/staff/format";
import { staffMode } from "@/lib/staff/mode";
import type { DocumentStatus, StaffDocument } from "@/lib/staff/types";
import { ErrorPanel } from "../ErrorPanel";
import { confirmAction } from "../kit";
import { ACCEPT } from "./file-rules";
import { OwnDocumentViewer } from "./OwnDocumentViewer";
import { needsAction } from "./DocumentsPhone";

const CHIP: Record<DocumentStatus, { tone: PtTone; label: string }> = {
  required: { tone: "wn", label: "To upload" },
  "update-required": { tone: "wn", label: "New copy" },
  expired: { tone: "ro", label: "Expired" },
  uploaded: { tone: "in", label: "Checking" },
  "under-review": { tone: "in", label: "Checking" },
  verified: { tone: "ok", label: "Approved" },
};
const shield = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z" />
  </svg>
);

const verifiedIcon = (d: StaffDocument) => (d.status === "verified" ? shield : PtIcon.doc(18));

function line(d: StaffDocument): string {
  if (d.status === "verified") return "Checked by Beeliv";
  if (d.status === "uploaded" || d.status === "under-review") return d.updatedAt ? `Sent ${timeAgo(d.updatedAt)}` : "Beeliv is checking it";
  if (d.requestNote) return d.requestNote;
  if (d.dueDate) return dueLabel(d.dueDate);
  return d.status === "expired" ? "Upload a new copy" : "Beeliv needs this";
}

function Row({ d, ownerName, busy, disabled, onFile }: { d: StaffDocument; ownerName: string; busy: boolean; disabled: boolean; onFile: (f: File) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [viewing, setViewing] = useState(false);
  const fileKey = staffFileKey(d.id);
  const stored = useDemoFileMeta(staffMode() === "mock" ? fileKey : null);
  const meta = stored?.sample && !d.fileName ? null : stored;
  const canViewLive = staffMode() !== "mock" && (d.hasCurrentFile ?? false);
  const urgent = needsAction(d);
  const chip = CHIP[d.status];

  async function tap() {
    if (busy || disabled || d.uploadPending) return;
    if (urgent) return input.current?.click();
    if (meta || canViewLive) return setViewing(true);
    await confirmAction({ tone: "caution", title: `Replace ${d.name}?`, description: "Beeliv checks the new copy first.", confirmLabel: "Choose a file", cancelLabel: "Keep it", onConfirm: () => input.current?.click() });
  }

  return (
    <>
      <button type="button" onClick={() => void tap()} aria-label={`${d.name}: ${chip.label}`} className="pt-row w-full border-x-0 border-b-0 bg-transparent text-left" data-tone={chip.tone === "ro" ? "wn" : chip.tone}>
        <span className="pt-ic">{urgent ? PtIcon.upload(18) : verifiedIcon(d)}</span>
        <span className="min-w-0 flex-1">
          <span className="pt-nm">{d.name}</span>
          <span className="pt-sub">{busy ? "Uploading..." : line(d)}</span>
        </span>
        <PtChip tone={chip.tone}>{chip.label}</PtChip>
      </button>
      <input ref={input} type="file" accept={ACCEPT} className="hidden" tabIndex={-1} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onFile(f); }} />
      {viewing && canViewLive ? <OwnDocumentViewer slot={d.id} title={d.name} onClose={() => setViewing(false)} onReplace={disabled ? undefined : () => { setViewing(false); input.current?.click(); }} /> : null}
      {viewing && meta ? <DocumentPreviewDialog fileKey={fileKey} title={d.name} ownerName={ownerName} label={d.name} canReplace={!disabled} onClose={() => setViewing(false)} /> : null}
    </>
  );
}

export function PtStaffDocuments({ docs, status, retry, ownerName, busyId, onFile }: { docs: StaffDocument[]; status: string; retry: () => void; ownerName: string; busyId: string | null; onFile: (d: StaffDocument, f: File) => void }) {
  const foot = useRef<HTMLInputElement>(null);
  const [view, setView] = useState<"todo" | "onfile">("todo");
  const todo = docs.filter(needsAction);
  const onFileDocs = docs.filter((d) => !needsAction(d));
  const showTodo = view === "todo" && todo.length > 0;
  const shown = showTodo ? todo : onFileDocs;
  const first = todo[0] ?? null;
  return (
    <div className="pt">
      <div className="pt-top">
        <h1 className="pt-h1 min-w-0 flex-1">Documents</h1>
        <PtBell />
      </div>
      <div className="pt-body">
        {status === "loading" ? (
          <div className="pt-card h-[216px] animate-pulse" aria-busy="true" aria-label="Loading your documents" />
        ) : status === "error" ? (
          <ErrorPanel title="We couldn't load your documents" retry={retry} />
        ) : docs.length === 0 ? (
          <div className="pt-card flex flex-col items-center gap-3 px-5 py-8 text-center">
            <span className="pt-ic">{PtIcon.doc(18)}</span>
            <b className="text-[16px]">No documents yet</b>
            <span className="text-[14px] text-(--pt-muted)">When Beeliv asks for a document, it appears here.</span>
          </div>
        ) : (
          <>
            <div className="pt-seg" role="group" aria-label="Documents">
              <button type="button" aria-pressed={showTodo} onClick={() => setView("todo")}>To do {todo.length}</button>
              <button type="button" aria-pressed={!showTodo} onClick={() => setView("onfile")}>On file {onFileDocs.length}</button>
            </div>
            {shown.length ? (
              <div className="pt-card overflow-hidden">
                {shown.map((d) => (
                  <Row key={d.id} d={d} ownerName={ownerName} busy={busyId === d.id} disabled={busyId !== null} onFile={(f) => onFile(d, f)} />
                ))}
              </div>
            ) : (
              <div className="pt-card px-5 py-6 text-center text-[14px] text-(--pt-muted)">Documents you send appear here once Beeliv has them.</div>
            )}
          </>
        )}
        <p className="m-0 px-1 text-[13px] leading-[1.45] text-(--pt-muted)">
          Saved privately with Beeliv and checked for viruses. Only Beeliv HR sees your identity and bank documents. Tap a document to replace it.
        </p>
        {first ? (
          <>
            <button type="button" className="pt-gbtn self-start" disabled={busyId !== null} onClick={() => foot.current?.click()}>
              {busyId ? "Uploading..." : "Upload a document"}
            </button>
            <input ref={foot} type="file" accept={ACCEPT} className="hidden" tabIndex={-1} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onFile(first, f); }} />
          </>
        ) : null}
      </div>
    </div>
  );
}
