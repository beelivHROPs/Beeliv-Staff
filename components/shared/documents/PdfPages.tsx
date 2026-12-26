"use client";

/**
 * Phones only (Stage 3, lead 2026-12-26): reads a PDF inside the app by drawing each page at the card's width with
 * pdf.js (already a dependency). Phone browsers, Android Chrome in particular, cannot show a PDF in a frame, so
 * without this the file could only be opened outside Beeliv. When the file can't be read here (for example a link
 * that blocks other sites), `onFail` lets the caller show its own fallback.
 */
import { useEffect, useRef, useState } from "react";

type PdfJs = typeof import("pdfjs-dist");
let lib: Promise<PdfJs> | null = null;
function loadPdfJs(): Promise<PdfJs> {
  lib ??= import("pdfjs-dist").then((m) => {
    if (!m.GlobalWorkerOptions.workerPort) {
      m.GlobalWorkerOptions.workerPort = new Worker(new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url), { type: "module" });
    }
    return m;
  });
  return lib;
}

export function PdfPages({ url, title, onFail }: { url: string; title: string; onFail: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"loading" | "ready">("loading");
  const fail = useRef(onFail);
  useEffect(() => {
    fail.current = onFail;
  }, [onFail]);

  useEffect(() => {
    let live = true;
    let destroy: (() => void) | null = null;
    (async () => {
      try {
        const pdfjs = await loadPdfJs();
        const task = pdfjs.getDocument({ url, withCredentials: false });
        destroy = () => void task.destroy();
        const doc = await task.promise;
        const host = box.current;
        if (!live || !host) return;
        host.replaceChildren();
        const width = host.clientWidth || 340;
        const ratio = Math.min(window.devicePixelRatio || 1, 2);
        for (let n = 1; n <= doc.numPages && live; n++) {
          const page = await doc.getPage(n);
          const base = page.getViewport({ scale: 1 });
          const view = page.getViewport({ scale: (width / base.width) * ratio });
          const canvas = document.createElement("canvas");
          canvas.width = Math.floor(view.width);
          canvas.height = Math.floor(view.height);
          canvas.style.width = "100%";
          canvas.style.display = "block";
          canvas.setAttribute("role", "img");
          canvas.setAttribute("aria-label", `${title}, page ${n} of ${doc.numPages}`);
          canvas.className = "rounded-[10px] bg-white shadow-[0_1px_3px_rgba(28,18,40,.12)]";
          host.appendChild(canvas);
          await page.render({ canvas, viewport: view }).promise;
          if (n === 1 && live) setState("ready");
        }
      } catch {
        if (live) fail.current();
      }
    })();
    return () => {
      live = false;
      destroy?.();
    };
  }, [url, title]);

  return (
    <div className="relative min-h-full p-2.5">
      {state === "loading" ? <div role="status" aria-label="Loading the document" className="ap-shimmer absolute inset-2.5 rounded-xl" /> : null}
      <div ref={box} className="flex flex-col gap-2.5" />
    </div>
  );
}
