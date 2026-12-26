"use client";

/**
 * Phone SOP view (artifact PT_Sop). One layout for every kind: the player box on top shows the
 * video (16:9) or the document/page (tall frame); a link that cannot be shown inside the app gets
 * the violet box with an "Open" button instead. Below: topic, title, who/when line, about text, a
 * second video when the SOP has one, and one bottom action (sign off, or go to the next SOP).
 * Desktop keeps the full-screen reader (SopFullReader).
 */
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { PtBackTop, PtChip, PtIcon, useHidePtNav } from "@/components/talent-phone/kit";
import { dueLabel } from "@/lib/staff/format";
import { SOP_KIND_LABEL, isOpenItem, safeHttpsUrl } from "@/lib/staff/sops/derive";
import { readingOrder } from "./SopFullReader";
import type { SopItem } from "@/lib/staff/sops/types";
import { SANDBOX_OPEN, SANDBOX_TRUSTED, embedFor } from "./embed";
import { PdfView, PreviewDialogShell } from "@/components/shared/documents/DocumentPreview";
import { confirmAction } from "@/components/applicant/ConfirmDialog";
import { Download, ExternalLink } from "@/components/applicant/icons";
import { recordOpen, signOff } from "./SopParts";

const LIST = "/staff/sops-training";

export function PtSop({ items, item }: { items: SopItem[]; item: SopItem }) {
  const opened = useRef(false);
  const [busy, setBusy] = useState(false);
  const [signed, setSigned] = useState(item.signedOff);
  const router = useRouter();
  useEffect(() => {
    if (opened.current) return;
    opened.current = true;
    recordOpen(item);
  }, [item]);

  const needsSignOff = item.needsSignOff && !signed;
  // Same order and controls as the reader (lead 2026-12-26): "n of m" with a thin bar, Previous / Next at the bottom.
  const order = readingOrder(items);
  const idx = Math.max(0, order.indexOf(item.id));
  const total = order.length;
  const prevId = idx > 0 ? order[idx - 1] : null;
  const nextId = idx < total - 1 ? order[idx + 1] : null;
  const go = (id: string | null) => router.push(id ? `${LIST}/${encodeURIComponent(id)}` : LIST);
  // Lead 2026-12-26: the SOP page never shows the bottom nav; it always ends in one bottom action.
  useHidePtNav(true);

  const meta = [SOP_KIND_LABEL[item.kind], item.minutes ? `${item.minutes} min` : null].filter(Boolean).join(" · ");
  const when = item.dueDate && isOpenItem(item) ? dueLabel(item.dueDate) : item.readAt ? "Read" : null;

  async function doSignOff() {
    setBusy(true);
    try {
      // Signed: the button shows it, then the page moves on to the next SOP, or back to the list on the last one.
      if (await signOff(item)) {
        setSigned(true);
        window.setTimeout(() => go(nextId), 700);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="pt">
      <PtBackTop title={total > 1 ? `SOP ${idx + 1} of ${total}` : "SOP"} href={LIST} />
      {total > 1 ? (
        <div role="progressbar" aria-label="Reading progress" aria-valuemin={1} aria-valuemax={total} aria-valuenow={idx + 1} className="mx-4 mb-2 h-1 overflow-hidden rounded-full bg-[#ece8f8]">
          <div className="h-full rounded-full bg-[#4f3aa8]" style={{ width: `${((idx + 1) / total) * 100}%` }} />
        </div>
      ) : null}
      <div className="pt-body" style={{ gap: 14 }}>
        <Player url={item.url} kind={item.kind} title={item.title} file={!!item.file} meta={meta} />
        <div>
          <span className="text-[11.5px] font-extrabold tracking-[.08em] text-[#4f3aa8] uppercase">{item.category}</span>
          <h1 className="mt-1 font-(family-name:--font-phone-serif)! text-[24px] leading-tight font-semibold">{item.title}</h1>
          <p className="mt-1 text-[13.5px] text-[#625a64]">From Beeliv{when ? ` · ${when}` : ""}</p>
        </div>
        {item.needsSignOff ? <div>{signed ? <PtChip tone="ok">Signed off</PtChip> : <PtChip tone="wn">Needs your sign-off</PtChip>}</div> : null}
        {item.description ? (
          <section className="flex flex-col gap-1.5">
            <h2 className="pt-h2">About this SOP</h2>
            <p className="m-0 text-[15px] leading-normal text-[#3f3a48]">{item.description}</p>
          </section>
        ) : null}
        {item.video ? (
          <section className="flex flex-col gap-1.5">
            <h2 className="pt-h2">Video</h2>
            <Player url={item.video} kind="video" title={`${item.title} video`} file={false} meta="Video" />
          </section>
        ) : null}
      </div>
      <div className="pt-foot flex items-center gap-2.5">
        <button type="button" disabled={!prevId} onClick={() => go(prevId)} className="pt-gbtn h-12! flex-1 rounded-3xl! text-[15px]! disabled:opacity-45">Previous</button>
        {signed && item.needsSignOff && !item.signedOff ? (
          <button type="button" className="pt-pbtn flex-[1.4]" disabled>Signed off</button>
        ) : needsSignOff ? (
          <button type="button" className="pt-pbtn flex-[1.4]" disabled={busy} onClick={() => void doSignOff()}>
            {busy ? "Saving..." : "Sign off"}
          </button>
        ) : nextId ? (
          <button type="button" className="pt-pbtn flex-[1.4]" onClick={() => go(nextId)}>Next</button>
        ) : (
          <button type="button" className="pt-pbtn flex-[1.4]" onClick={() => go(null)}>I&apos;ve read this</button>
        )}
      </div>
    </div>
  );
}

/** The box at the top: real player/frame when the link can be shown, otherwise the violet box with "Open". */
function Player({ url, kind, title, file, meta }: { url: string; kind: SopItem["kind"]; title: string; file: boolean; meta: string }) {
  const [viewing, setViewing] = useState(false);
  const href = safeHttpsUrl(url);
  const embed = embedFor(url, kind);
  const devSample = !!href && href.startsWith("/dev-samples/");
  const sameOrigin = !devSample && !!href && typeof window !== "undefined" && /^https:/.test(href) && new URL(href).host === window.location.host;

  // Phone browsers do not show PDFs inside a frame (Android Chrome cannot at all), so a document opens in the
  // phone's own viewer from the button. Videos (YouTube, Vimeo...) and web pages play/show inside the app.
  // A PDF (uploaded to Beeliv, or a link ending .pdf) opens in the approved in-app document viewer, like Documents.
  const inApp = !!href && kind === "document" && (file || /\.pdf($|[?#])/i.test(href));
  // PDFs read inline like a web page: the pages on a tall card, "Open full screen" opens the document viewer.
  if (inApp && href) {
    return (
      <div className="flex flex-col gap-1.5">
        <div className="h-[62dvh] min-h-[360px] overflow-auto rounded-[24px] bg-[#f3f1f5] shadow-[0_1px_2px_rgba(28,18,40,.05),0_12px_26px_-14px_rgba(28,18,40,.20)]">
          <PdfView url={href} title={title} />
        </div>
        <div className="flex items-center justify-between px-1 text-[13px] text-[#7a727c]">
          <span>{meta} · From Beeliv</span>
          <button type="button" onClick={() => setViewing(true)} className="border-0 bg-transparent p-0 font-bold text-[#4f3aa8]">Open full screen</button>
        </div>
        {viewing ? <SopDocViewer url={href} title={title} meta={meta} onClose={() => setViewing(false)} /> : null}
      </div>
    );
  }
  if (!embed || !href || sameOrigin || kind === "document") {
    return (
      <div className="relative flex aspect-video min-h-[200px] flex-col items-center justify-center gap-3 rounded-[24px] bg-[#5a44bb] px-6 text-center text-white">
        <span className="flex size-16 items-center justify-center rounded-full bg-white/15">{kind === "video" ? PtIcon.video(28) : PtIcon.doc(28)}</span>
        {href ? (
          <a href={href} target="_blank" rel="noopener noreferrer" className="rounded-full bg-white px-5 py-2.5 text-[14px] font-bold text-[#4f3aa8]!">Open {kind === "video" ? "video" : "document"}</a>
        ) : (
          <span className="text-[14px] font-semibold">No working link yet. Please ask your supervisor.</span>
        )}
        <span className="absolute top-3.5 left-3.5 rounded-[10px] bg-white/15 px-2.5 py-1 text-[12px] font-extrabold">{meta}</span>
      </div>
    );
  }

  const video = embed.mode === "video";
  return (
    <div className="flex flex-col gap-1.5">
      <div className={`overflow-hidden rounded-[24px] ${video ? "-mx-4 aspect-video rounded-none! bg-black" : "h-[62dvh] min-h-[360px] bg-white shadow-[0_1px_2px_rgba(28,18,40,.05),0_12px_26px_-14px_rgba(28,18,40,.20)]"}`}>
        <iframe
          src={embed.src}
          title={`${title} (${embed.host})`}
          sandbox={devSample || file ? undefined : embed.trusted ? SANDBOX_TRUSTED : SANDBOX_OPEN}
          referrerPolicy={embed.trusted ? "strict-origin-when-cross-origin" : "no-referrer"}
          allow={video ? "fullscreen; picture-in-picture; encrypted-media" : undefined}
          allowFullScreen={video}
          className="size-full border-0"
        />
      </div>
      <div className="flex items-center justify-between px-1 text-[13px] text-[#7a727c]">
        <span>{meta} · {file ? "From Beeliv" : embed.host}</span>
        <a href={href} target="_blank" rel="noopener noreferrer" className="font-bold text-[#4f3aa8]">Open full screen</a>
      </div>
    </div>
  );
}

/** The approved phone document viewer (same as Documents): one meta line, the file on one card, Open + Download at the bottom, each asks first. */
function SopDocViewer({ url, title, meta, onClose }: { url: string; title: string; meta: string; onClose: () => void }) {
  return (
    <PreviewDialogShell title={title} onClose={onClose}>
      <div className="flex min-h-0 flex-1 flex-col gap-3">
        <p className="m-0 text-center text-[13px] text-(--pv-muted)">{meta}</p>
        <div className="pv-card min-h-0 flex-1 overflow-auto">
          <PdfView url={url} title={title} />
        </div>
        <div className="flex items-center gap-2.5">
          <button type="button" aria-label="Open in a new tab" className="pv-ib" onClick={async () => {
            if (await confirmAction({ tone: "neutral", icon: ExternalLink, title: "Open in a new tab?", description: "The file opens outside Beeliv.", confirmLabel: "Open" })) window.open(url, "_blank", "noopener,noreferrer");
          }}>
            <ExternalLink className="size-5" aria-hidden="true" />
          </button>
          <button type="button" className="pv-pbtn flex-1" onClick={async () => {
            if (!(await confirmAction({ tone: "neutral", icon: Download, title: "Download this file?", description: "It saves to this phone.", confirmLabel: "Download" }))) return;
            const a = document.createElement("a");
            a.href = url;
            a.download = `${title}.pdf`;
            a.rel = "noopener noreferrer";
            a.click();
          }}>Download</button>
        </div>
      </div>
    </PreviewDialogShell>
  );
}
