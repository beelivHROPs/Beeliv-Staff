"use client";

/**
 * The real applicant's OWN profile photo, kept on Beeliv's server (POST /api/applicant/photo/*,
 * docs/contracts/talent-profile-photo.sql). Live only: nothing is stored in the browser. The header, sidebar and Profile
 * all read this one store, so a new photo shows everywhere at once. Preview (localhost) keeps using lib/applicant/avatar.ts.
 */
import { useEffect, useSyncExternalStore } from "react";
import { useAvatarState } from "./avatar";
import { useIsLiveApplicant } from "./service";

type State = { url: string | null; loaded: boolean };
let state: State = { url: null, loaded: false };
let inflight: Promise<void> | null = null;
let loadedAt = 0;
const listeners = new Set<() => void>();
const set = (next: State) => {
  state = next;
  listeners.forEach((l) => l());
};

async function post(action: string, body: Record<string, unknown>): Promise<Record<string, unknown>> {
  try {
    const res = await fetch(`/api/applicant/photo/${action}`, { method: "POST", credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    return ((await res.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  } catch {
    return {};
  }
}

/** Reads the one-hour link again (at most every ~50 minutes unless forced). */
export function refreshApplicantPhoto(force = false): Promise<void> {
  if (!force && (inflight || (state.loaded && Date.now() - loadedAt < 50 * 60 * 1000))) return inflight ?? Promise.resolve();
  inflight = post("self", {})
    .then((j) => {
      loadedAt = Date.now();
      set({ url: j.ok === true && typeof j.url === "string" && /^https:\/\//.test(j.url) ? j.url : j.ok === true ? null : state.url, loaded: true });
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

/** Centre-crops to a 512px square JPEG in the browser (no extra library) before upload. */
async function squareJpeg(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("bad image"));
      i.src = url;
    });
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    if (!side) throw new Error("bad image");
    const out = Math.min(512, side);
    const canvas = document.createElement("canvas");
    canvas.width = out;
    canvas.height = out;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no canvas");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, out, out);
    ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, out, out);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
    if (!blob) throw new Error("no blob");
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Upload and save. Returns null when saved, otherwise the message to show. */
export async function uploadApplicantPhoto(file: File): Promise<string | null> {
  let blob: Blob;
  try {
    blob = await squareJpeg(file);
  } catch {
    return "We couldn't read that image";
  }
  const begin = await post("begin", { ext: "jpg" });
  if (begin.ok !== true || typeof begin.uploadUrl !== "string") return "Your photo could not be uploaded";
  const put = await fetch(begin.uploadUrl, { method: "PUT", headers: { "Content-Type": "image/jpeg" }, body: blob }).catch(() => null);
  if (!put?.ok) return "Your photo could not be uploaded. Check your connection and try again.";
  const saved = await post("save", { key: begin.key });
  if (saved.ok !== true) return "Your photo could not be saved";
  await refreshApplicantPhoto(true);
  return null;
}

export async function removeApplicantPhoto(): Promise<boolean> {
  const r = await post("remove", {});
  if (r.ok !== true) return false;
  set({ url: null, loaded: true });
  return true;
}

/** The photo to show: live = the server copy only; preview = the browser-only demo photo. */
export function useApplicantPhoto(): string | null {
  const live = useIsLiveApplicant();
  const { photo } = useAvatarState();
  const s = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => state,
  );
  useEffect(() => {
    if (live) void refreshApplicantPhoto();
  }, [live]);
  return live ? s.url : photo;
}
