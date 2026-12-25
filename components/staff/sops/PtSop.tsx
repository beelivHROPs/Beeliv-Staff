"use client";

/**
 * Phone SOP view (artifact PT_Sop). One layout for every kind: the player box on top shows the
 * video (16:9) or the document/page (tall frame); a link that cannot be shown inside the app gets
 * the violet box with an "Open" button instead. Below: topic, title, who/when line, about text, a
 * second video when the SOP has one, and one bottom action (sign off, or go to the next SOP).
 * Desktop keeps the full-screen reader (SopFullReader).
 */
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { PtBackTop, PtChip, PtIcon, useHidePtNav } from "@/components/talent-phone/kit";
import { dueLabel } from "@/lib/staff/format";
import { SOP_KIND_LABEL, byDue, isOpenItem, safeHttpsUrl } from "@/lib/staff/sops/derive";
import type { SopItem } from "@/lib/staff/sops/types";
import { SANDBOX_OPEN, SANDBOX_TRUSTED, embedFor } from "./embed";
import { recordOpen, signOff } from "./SopParts";

const LIST = "/staff/sops-training";

export function PtSop({ items, item }: { items: SopItem[]; item: SopItem }) {
  const opened = useRef(false);
  const [busy, setBusy] = useState(false);
  const [signed, setSigned] = useState(item.signedOff);
  useEffect(() => {
    if (opened.current) return;
    opened.current = true;
    recordOpen(item);
  }, [item]);

  const needsSignOff = item.needsSignOff && !signed;
  // The next SOP still to read (soonest due), so the one action keeps the person moving.
  const next = items.filter((s) => s.id !== item.id && isOpenItem(s)).sort(byDue)[0];
  const hasFoot = needsSignOff || !!next;
  useHidePtNav(hasFoot);

  const meta = [SOP_KIND_LABEL[item.kind], item.minutes ? `${item.minutes} min` : null].filter(Boolean).join(" · ");
  const when = item.dueDate && isOpenItem(item) ? dueLabel(item.dueDate) : item.readAt ? "Read" : null;

  async function doSignOff() {
    setBusy(true);
    try {
      if (await signOff(item)) setSigned(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="pt">
      <PtBackTop title="SOP" href={LIST} />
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
      {hasFoot ? (
        <div className="pt-foot">
          {needsSignOff ? (
            <button type="button" className="pt-pbtn" disabled={busy} onClick={() => void doSignOff()}>
              {busy ? "Saving..." : "I've read this, sign off"}
            </button>
          ) : next ? (
            <Link href={`${LIST}/${encodeURIComponent(next.id)}`} className="pt-pbtn">
              <span className="truncate">Next: {next.title}</span>
            </Link>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/** The box at the top: real player/frame when the link can be shown, otherwise the violet box with "Open". */
function Player({ url, kind, title, file, meta }: { url: string; kind: SopItem["kind"]; title: string; file: boolean; meta: string }) {
  const href = safeHttpsUrl(url);
  const embed = embedFor(url, kind);
  const devSample = !!href && href.startsWith("/dev-samples/");
  const sameOrigin = !devSample && !!href && typeof window !== "undefined" && /^https:/.test(href) && new URL(href).host === window.location.host;

  // Phone browsers do not show PDFs inside a frame (Android Chrome cannot at all), so a document opens in the
  // phone's own viewer from the button. Videos (YouTube, Vimeo...) and web pages play/show inside the app.
  if (!embed || !href || sameOrigin || kind === "document") {
    return (
      <div className="relative flex h-[190px] flex-col items-center justify-center gap-3 rounded-[24px] bg-[#5a44bb] px-6 text-center text-white">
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
      <div className={`overflow-hidden rounded-[24px] ${video ? "aspect-video bg-black" : "h-[62dvh] min-h-[360px] bg-white shadow-[0_1px_2px_rgba(28,18,40,.05),0_12px_26px_-14px_rgba(28,18,40,.20)]"}`}>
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
