"use client";

/**
 * Live "View" for a staff member's own document, in the approved viewer frame (title, file line,
 * Open in new tab, Download, preview). The file comes from a 60-second private link the server
 * signs only for the signed-in owner (staff_doc_owner_open). When the link runs out, the preview
 * stays on screen and the buttons swap for "Get a new link".
 */
import { useCallback, useEffect, useState } from "react";
import { CircleAlert, Clock3, Download, ExternalLink, RefreshCw, ShieldCheck } from "@/components/applicant/icons";
import { ImageView, Notice, PdfView, PreviewDialogShell } from "@/components/shared/documents/DocumentPreview";
import { formatBytes } from "@/lib/demo-files/store";
import { openOwnStaffDocument } from "@/lib/staff/document-transport";
import type { OpenGrant } from "@/lib/server/staff-documentation/types";
import { explainCaught } from "@/lib/shared/error-messages";
import { useIsPhone } from "@/components/talent-phone/kit";
import { confirmAction } from "@/components/applicant/ConfirmDialog";

const BTN = "ap-btn ap-btn-s ap-btn-sm";
const KIND: Record<string, { label: string; ext: string }> = {
  "application/pdf": { label: "PDF", ext: "pdf" },
  "image/jpeg": { label: "JPG", ext: "jpg" },
  "image/png": { label: "PNG", ext: "png" },
};

type State = { phase: "loading" } | { phase: "ready"; grant: OpenGrant; expired: boolean } | { phase: "failed"; message: string; checking: boolean };

export function OwnDocumentViewer({ slot, title, onClose, onReplace }: { slot: string; title: string; onClose: () => void; onReplace?: () => void }) {
  const [state, setState] = useState<State>({ phase: "loading" });
  const [attempt, setAttempt] = useState(0);
  const phone = useIsPhone() === true;

  useEffect(() => {
    let live = true;
    let timer: number | undefined;
    openOwnStaffDocument(slot)
      .then((grant) => {
        if (!live) return;
        setState({ phase: "ready", grant, expired: false });
        timer = window.setTimeout(() => live && setState({ phase: "ready", grant, expired: true }), Math.max(0, Date.parse(grant.expiresAt) - Date.now() - 2000));
      })
      .catch((e: unknown) => {
        if (!live) return;
        const code = (e as { code?: string } | null)?.code;
        const message = explainCaught(e, "We couldn't open this document. Please try again in a moment.");
        setState({ phase: "failed", message, checking: code === "not_ready" || /safety check/i.test(message) });
      });
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [slot, attempt]);

  const again = useCallback(() => {
    setState({ phase: "loading" });
    setAttempt((n) => n + 1);
  }, []);

  const kind = state.phase === "ready" ? KIND[state.grant.mediaType] : undefined;
  const fileName = `${title}.${kind?.ext ?? "pdf"}`;
  const downloadUrl = state.phase === "ready" ? `${state.grant.url}&download=${encodeURIComponent(fileName)}` : "";

  const stage =
    state.phase === "loading" ? (
      <div role="status" aria-label="Loading the document" className="ap-shimmer m-4 h-[calc(100%-2rem)] min-h-[240px] rounded-xl" />
    ) : state.phase === "failed" ? (
      <Notice
        icon={state.checking ? ShieldCheck : CircleAlert}
        title={state.checking ? "Your file is being checked" : "We couldn't open this document"}
        detail={state.checking ? "Every upload goes through a quick safety check first. Try again in a minute." : state.message}
        action={<button type="button" onClick={again} className={phone ? "pv-pbtn px-6" : "ap-btn ap-btn-p ap-btn-sm"}>Try again</button>}
      />
    ) : state.grant.mediaType === "application/pdf" ? (
      <PdfView url={state.grant.url} title={title} />
    ) : (
      <ImageView url={state.grant.url} alt={title} />
    );

  // Stage 3 phones: the approved applicant viewer layout (one meta line, file on one card, Open + Download at the bottom, each asks first).
  if (phone) {
    const url = state.phase === "ready" ? state.grant.url : null;
    return (
      <PreviewDialogShell title={title} onClose={onClose}>
        <div className="flex min-h-0 flex-1 flex-col gap-3">
          <p className="m-0 text-center text-[13px] text-(--pv-muted)">
            {state.phase === "ready" && kind ? `${kind.label} · ${formatBytes(state.grant.sizeBytes)}` : state.phase === "loading" ? "Opening securely..." : "Your file"}
          </p>
          <div className="pv-card min-h-0 flex-1 overflow-auto">{stage}</div>
          {state.phase === "ready" && state.expired ? (
            <button type="button" className="pv-pbtn w-full" onClick={again}>Get a new link</button>
          ) : url ? (
            <div className="flex items-center gap-2.5">
              <button type="button" aria-label="Open in a new tab" className="pv-ib" onClick={async () => {
                if (await confirmAction({ tone: "neutral", icon: ExternalLink, title: "Open in a new tab?", description: "The file opens outside Beeliv.", confirmLabel: "Open" })) window.open(url, "_blank", "noopener,noreferrer");
              }}>
                <ExternalLink className="size-5" aria-hidden="true" />
              </button>
              <button type="button" className="pv-pbtn flex-1" onClick={async () => {
                if (!(await confirmAction({ tone: "neutral", icon: Download, title: "Download this file?", description: "It saves to this phone.", confirmLabel: "Download" }))) return;
                const a = document.createElement("a");
                a.href = downloadUrl;
                a.rel = "noopener noreferrer";
                a.click();
              }}>Download</button>
              {onReplace ? (
                <button type="button" aria-label="Replace file" className="pv-ib" onClick={async () => {
                  if (await confirmAction({ tone: "caution", icon: RefreshCw, title: "Replace this file?", description: "Beeliv checks the new one first.", confirmLabel: "Choose file" })) onReplace();
                }}>
                  <RefreshCw className="size-5" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      </PreviewDialogShell>
    );
  }

  return (
    <PreviewDialogShell title={title} onClose={onClose}>
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5 border-b border-(--ap-line-2) pb-3">
          <div className="min-w-0 flex-1 basis-56">
            <b className="block truncate text-[15px] text-(--ap-ink)">{fileName}</b>
            <span className="block text-[13px] text-(--ap-muted)">
              {state.phase === "ready" && kind ? `${kind.label} · ${formatBytes(state.grant.sizeBytes)} · your file` : state.phase === "loading" ? "Opening securely..." : "Your file"}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 max-[480px]:gap-1.5">
            {state.phase === "ready" && !state.expired ? (
              <>
                <a href={state.grant.url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" className={BTN}>
                  <ExternalLink className="size-4" aria-hidden="true" />
                  <span className="max-[480px]:sr-only">Open in new tab</span>
                </a>
                <a href={downloadUrl} rel="noopener noreferrer" referrerPolicy="no-referrer" className={BTN}>
                  <Download className="size-4" aria-hidden="true" />
                  <span className="max-[480px]:sr-only">Download</span>
                </a>
              </>
            ) : state.phase === "ready" ? (
              <button type="button" onClick={again} className={BTN}>
                <Clock3 className="size-4" aria-hidden="true" />
                Get a new link
              </button>
            ) : null}
          </div>
        </div>
        <div className="mt-3 min-h-0 flex-1 overflow-auto rounded-2xl border border-(--ap-line) bg-(--ap-tint-soft)">
          {state.phase === "loading" ? (
            <div role="status" aria-label="Loading the document" className="ap-shimmer m-4 h-[calc(100%-2rem)] min-h-[240px] rounded-xl" />
          ) : state.phase === "failed" ? (
            <Notice
              icon={state.checking ? ShieldCheck : CircleAlert}
              title={state.checking ? "Your file is being checked" : "We couldn't open this document"}
              detail={state.checking ? "Every upload goes through a quick safety check first. Try again in a minute." : state.message}
              action={<button type="button" onClick={again} className="ap-btn ap-btn-p ap-btn-sm">Try again</button>}
            />
          ) : state.grant.mediaType === "application/pdf" ? (
            <PdfView url={state.grant.url} title={title} />
          ) : (
            <ImageView url={state.grant.url} alt={title} />
          )}
        </div>
      </div>
    </PreviewDialogShell>
  );
}
