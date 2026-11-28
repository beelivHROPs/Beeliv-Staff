"use client";

/**
 * The signed-in staff member's own photo, shared by the header circle and Profile (lead 2026-11-28: a DP works like
 * WhatsApp: it shows at once, everywhere). Live mode only.
 *   - Choosing a photo shows a small copy instantly (kept for this browser session) while it uploads and is virus-scanned.
 *   - Otherwise the server's one-hour link (POST /api/staff/photo) is used, refreshed before it runs out.
 * Never throws; when there is no photo the avatar shows its default.
 */
import { useEffect, useSyncExternalStore } from "react";
import { staffMode } from "./mode";

const RECENT_KEY = "bv-staff-recent-photo";
const LINK_KEY = "bv-staff-photo-link";
const REFRESH_MS = 50 * 60 * 1000;
let url: string | null = null;
let loadedAt = 0;
let loading: Promise<void> | null = null;
let hydrated = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function readRecent(): string | null {
  try {
    return window.sessionStorage.getItem(RECENT_KEY);
  } catch {
    return null;
  }
}

/** Fetch the server link (once per ~50 minutes). A fresh local pick always wins until the server copy is ready. */
export function refreshOwnPhoto(force = false): Promise<void> {
  if (typeof window === "undefined" || staffMode() === "mock") return Promise.resolve();
  if (!force && (loading || Date.now() - loadedAt < REFRESH_MS)) return loading ?? Promise.resolve();
  loading = fetch("/api/staff/photo", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}", credentials: "same-origin", cache: "no-store" })
    .then((r) => r.json().catch(() => null))
    .then((j: { ok?: boolean; url?: unknown } | null) => {
      loadedAt = Date.now();
      const server = j?.ok && typeof j.url === "string" && /^https:\/\//.test(j.url) ? j.url : null;
      // Keep the same link for the session so the browser reuses the downloaded picture instead of fetching it again.
      try {
        if (server) window.sessionStorage.setItem(LINK_KEY, JSON.stringify({ url: server, at: loadedAt }));
        else window.sessionStorage.removeItem(LINK_KEY);
      } catch {
        /* storage off */
      }
      const recent = readRecent();
      // Keep showing the photo just chosen until the server has a newer clean copy (the scan takes a few seconds).
      if (server && !recent) url = server;
      else if (!server && !recent) url = null;
      emit();
    })
    .catch(() => undefined)
    .finally(() => {
      loading = null;
    });
  return loading;
}

/** A photo was just chosen: show it everywhere at once. */
export function setRecentOwnPhoto(dataUrl: string) {
  try {
    window.sessionStorage.setItem(RECENT_KEY, dataUrl);
  } catch {
    /* storage off: it still shows until the page is refreshed */
  }
  url = dataUrl;
  emit();
}

/** The server copy is ready (the scan passed): switch to it. */
export function settleOwnPhoto() {
  try {
    window.sessionStorage.removeItem(RECENT_KEY);
    window.sessionStorage.removeItem(LINK_KEY);
  } catch {
    /* nothing to clear */
  }
  void refreshOwnPhoto(true);
}

export function useOwnPhoto(): string | null {
  const v = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => url,
    () => null,
  );
  useEffect(() => {
    if (staffMode() === "mock") return;
    if (!hydrated) {
      hydrated = true;
      const recent = readRecent();
      let cached: { url?: unknown; at?: unknown } | null = null;
      try {
        cached = JSON.parse(window.sessionStorage.getItem(LINK_KEY) ?? "null");
      } catch {
        cached = null;
      }
      if (recent) url = recent;
      else if (cached && typeof cached.url === "string" && typeof cached.at === "number" && Date.now() - cached.at < REFRESH_MS) {
        url = cached.url;
        loadedAt = cached.at; // still fresh: no new request this page load
      }
      if (url) emit();
    }
    void refreshOwnPhoto();
  }, []);
  return v;
}

/**
 * Shrinks a chosen photo before upload (lead 2026-11-28: "compressed ... easy and fast to load"): centre-cropped square,
 * at most 512 x 512, JPEG at 85% quality. A phone photo of several MB becomes roughly 30-80 KB.
 */
export async function compressPhoto(file: File, max = 512): Promise<File> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const out = Math.min(max, side);
  const canvas = document.createElement("canvas");
  canvas.width = out;
  canvas.height = out;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("We couldn't read that image.");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, out, out);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
  if (!blob) throw new Error("We couldn't read that image.");
  return new File([blob], "profile-photo.jpg", { type: "image/jpeg" });
}
