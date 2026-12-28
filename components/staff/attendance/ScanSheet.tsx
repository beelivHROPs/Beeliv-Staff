"use client";

/**
 * Scan to check in / out (lead 2026-12-13: "scanning should be their check in"). The outlet's manager shows a QR code
 * in the Beeliv Client app that changes every minute. Staff point the camera at it; the 6-digit code inside goes to
 * the server, which checks it belongs to THIS shift's outlet. There is no way to check in without a scan.
 *
 * Camera: the browser's own QR reader where it exists (Android Chrome), otherwise jsQR (iPhone Safari). The camera
 * stream stays on the phone; only the 6 digits are sent. Mount <ScanHost /> once (StaffShell); call scanOutletCode().
 */
import { SENT_COLORS, SubmittedMark } from "@/components/applicant/apply/SubmittedMark";
import jsQR from "jsqr";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { newsreader } from "@/components/applicant/fonts";
import { useIsClient } from "@/components/applicant/motion";
import { Camera, ChevronLeft, CircleAlert } from "@/components/applicant/icons";
import { ScanQr } from "../icons";

type Kind = "in" | "out";
type Req = { kind: Kind; where: string | null; done?: boolean; resolve: (code: string | null) => void };

let current: Req | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** Opens the scanner. Resolves with the 6-digit code, or null if the person closes it. */
export function scanOutletCode(kind: Kind, where: string | null): Promise<string | null> {
  current?.resolve(null);
  return new Promise((resolve) => {
    current = { kind, where, resolve };
    emit();
  });
}

/** After a successful scan: the prototype's "You're clocked in · Verified by scan" (PT_ClockedIn), in the same sheet. */
export function showScanDone(kind: Kind, where: string | null) {
  current?.resolve(null);
  current = { kind, where, done: true, resolve: () => undefined };
  emit();
}

function finish(code: string | null) {
  const r = current;
  current = null;
  emit();
  r?.resolve(code);
}

/**
 * Scanning is for phones and tablets only (lead 2026-12-13). A touch screen or a mobile browser counts; a laptop or
 * desktop does not, even with a webcam. Browser-side only: it keeps staff from trying on a computer.
 */
export function canScanHere(): boolean {
  if (typeof window === "undefined") return false;
  const uaMobile = (navigator as Navigator & { userAgentData?: { mobile?: boolean } }).userAgentData?.mobile;
  return uaMobile === true || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (window.matchMedia("(pointer: coarse)").matches && navigator.maxTouchPoints > 0);
}

/** The QR holds either the 6 digits or a Talent link ending in ?scan=123456 (so the phone's own camera app works too). */
export function codeFromQr(text: string): string | null {
  const t = text.trim();
  if (/^\d{6}$/.test(t)) return t;
  try {
    const c = new URL(t).searchParams.get("scan") ?? "";
    return /^\d{6}$/.test(c) ? c : null;
  } catch {
    return null;
  }
}

/** Prototype PT_Scan / PT_ClockedIn: a full page over the app (not a sheet), with a back button and the title on top. */
export function ScanHost() {
  const req = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => current,
    () => null,
  );
  const isClient = useIsClient();
  useEffect(() => {
    if (!req) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && finish(null);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [req]);
  if (!isClient || !req) return null;
  const title = req.done ? (req.kind === "out" ? "Clocked out" : "Clocked in") : req.kind === "out" ? "Scan to clock out" : "Scan to clock in";
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={title} className={`applicant-shell staff-theme staff-scan ${newsreader.variable} fixed inset-0 z-[120] flex flex-col overflow-y-auto bg-(--ap-bg,#f8f7fa) text-(--ap-ink)`}>
      {req.done ? null : (
        <div className="flex items-center gap-2.5 px-4 pt-[max(16px,env(safe-area-inset-top))] pb-2.5">
          <button type="button" onClick={() => finish(null)} aria-label="Back" autoFocus className="flex size-10 shrink-0 items-center justify-center rounded-full bg-(--ap-surface,#fff) text-(--ap-ink) shadow-[0_1px_2px_rgba(28,18,40,.06),0_6px_14px_-6px_rgba(28,18,40,.18)]">
            <ChevronLeft className="size-[18px]" aria-hidden="true" />
          </button>
          <b className="flex-1 text-center text-[17px]">{title}</b>
          <span className="w-10" aria-hidden="true" />
        </div>
      )}
      <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col">{req.done ? <Done req={req} /> : <Scanner key={req.kind} req={req} />}</div>
    </div>,
    document.body,
  );
}

type Detector = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> };
type CamState = "starting" | "scanning" | "blocked" | "none";

function Scanner({ req }: { req: Req }) {
  const video = useRef<HTMLVideoElement>(null);
  const [cam, setCam] = useState<CamState>("starting");
  const [bad, setBad] = useState(false);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let raf = 0;
    let stopped = false;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const BD = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
    const native = BD ? new BD({ formats: ["qr_code"] }) : null;

    async function read(v: HTMLVideoElement): Promise<string | null> {
      if (native) {
        const hits = await native.detect(v).catch(() => []);
        return hits[0]?.rawValue ?? null;
      }
      if (!ctx || !v.videoWidth) return null;
      const w = 480;
      const h = Math.round((v.videoHeight / v.videoWidth) * w);
      canvas.width = w;
      canvas.height = h;
      ctx.drawImage(v, 0, 0, w, h);
      return jsQR(ctx.getImageData(0, 0, w, h).data, w, h)?.data ?? null;
    }

    async function loop() {
      const v = video.current;
      if (stopped || !v) return;
      const text = await read(v);
      if (stopped) return;
      if (text) {
        const code = codeFromQr(text);
        if (code) return finish(code);
        setBad(true);
      }
      raf = window.setTimeout(loop, 220);
    }

    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) return setCam("none");
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
        if (stopped) return stream.getTracks().forEach((t) => t.stop());
        const v = video.current;
        if (!v) return;
        v.srcObject = stream;
        await v.play().catch(() => undefined);
        setCam("scanning");
        loop();
      } catch (e) {
        setCam((e as DOMException)?.name === "NotAllowedError" ? "blocked" : "none");
      }
    })();

    return () => {
      stopped = true;
      window.clearTimeout(raf);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const verb = req.kind === "out" ? "clock out" : "clock in";
  return (
    <div className="flex flex-col px-4 pt-1.5 pb-6">
      <div className="relative mx-auto aspect-square w-full max-w-[358px] overflow-hidden rounded-[24px] bg-[radial-gradient(circle_at_50%_45%,#3a2d63,#17122e_70%)]">
        <video ref={video} playsInline muted className={`absolute inset-0 size-full object-cover ${cam === "scanning" ? "" : "opacity-0"}`} />
        {cam === "scanning" || cam === "starting" ? <Frame /> : null}
        {cam === "starting" ? <p className="absolute inset-x-0 bottom-5 text-center text-[14px] font-semibold text-white/80">Starting the camera…</p> : null}
        {cam === "blocked" || cam === "none" ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-8 text-center text-white">
            <span className="flex size-12 items-center justify-center rounded-full bg-white/12">
              <Camera className="size-6" aria-hidden="true" />
            </span>
            <b className="text-[17px] leading-tight">{cam === "blocked" ? "Allow the camera to scan" : "No camera found"}</b>
            <p className="text-[14px] leading-snug text-white/75">
              {cam === "blocked" ? "Your browser blocked the camera. Allow it in the browser settings, then open this again." : "Scanning needs a phone camera. Use your phone to check in."}
            </p>
          </div>
        ) : null}
      </div>

      <div className="mt-4 text-center">
        <b className="block text-[17px] text-(--ap-ink)">Point your camera at the check-in code</b>
        <p className="ap-sm mx-auto mt-1 max-w-[36ch] text-(--ap-ink-2)">
          Your manager shows it in the Beeliv Client app{req.where ? ` at ${req.where}` : ""}. It changes every minute, so scan it there and then.
        </p>
      </div>

      {bad ? (
        <p role="status" className="ap-sm mt-3 flex items-center justify-center gap-2 font-semibold text-(--ap-rose)">
          <CircleAlert className="size-4" aria-hidden="true" /> That isn&apos;t a Beeliv check-in code.
        </p>
      ) : null}

      <div className="mt-5 rounded-[18px] bg-[#efeaf8] px-4 py-3 text-left">
        <b className="block text-[14px] text-(--ap-ink)">Can&apos;t scan?</b>
        <p className="ap-sm mt-0.5 text-(--ap-ink-2)">You can only {verb} by scanning. If your phone won&apos;t scan, tell your manager: they can record your times in the Client app.</p>
      </div>
    </div>
  );
}

/** Four rounded corners around the scan area, with a soft moving line. */
function Frame() {
  const c = "absolute size-12 border-white";
  return (
    <div className="pointer-events-none absolute inset-[16%]" aria-hidden="true">
      <span className={`${c} top-0 left-0 rounded-tl-2xl border-t-4 border-l-4`} />
      <span className={`${c} top-0 right-0 rounded-tr-2xl border-t-4 border-r-4`} />
      <span className={`${c} bottom-0 left-0 rounded-bl-2xl border-b-4 border-l-4`} />
      <span className={`${c} right-0 bottom-0 rounded-br-2xl border-r-4 border-b-4`} />
      <span className="staff-scan-line absolute inset-x-3 h-[2px] rounded-full bg-[linear-gradient(90deg,transparent,#c9bcff,transparent)]" />
    </div>
  );
}

/** Prototype PT_ClockedIn: a big tick, the line, and the green "Verified by scan" badge. */
function Done({ req }: { req: Req }) {
  const out = req.kind === "out";
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 px-7 pt-16 pb-6 text-center">
      <SubmittedMark label={out ? "Clocked out" : "Clocked in"} colors={SENT_COLORS.violet} size={140} />
      <b className="ap-seq ap-serif mt-3 text-[26px] leading-tight text-(--ap-ink)" style={{ ["--d" as string]: "700ms" } as React.CSSProperties}>{out ? "You're clocked out" : "You're clocked in"}</b>
      <p className="ap-seq text-[15px] text-(--ap-ink-2)" style={{ ["--d" as string]: "780ms" } as React.CSSProperties}>{out ? "Thanks for today." : `Have a great shift${req.where ? ` at ${req.where}` : ""}.`}</p>
      <span style={{ ["--d" as string]: "840ms" } as React.CSSProperties} className="ap-seq mt-1 inline-flex h-[30px] items-center gap-1.5 rounded-full bg-[#dcf1e4] px-3 text-[13px] font-bold text-[#1d6b3f]">
        <ScanQr className="size-[15px]" aria-hidden="true" />
        Verified by scan
      </span>
      <button type="button" autoFocus onClick={() => finish(null)} style={{ ["--d" as string]: "900ms" } as React.CSSProperties} className="ap-seq mt-auto h-12 w-full translate-y-0 rounded-full bg-(--ap-violet) text-[16px] font-bold text-white shadow-[0_10px_22px_-12px_#2c1f6e]">
        Back to home
      </button>
    </div>
  );
}
