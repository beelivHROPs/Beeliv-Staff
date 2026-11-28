"use client";

import { useId } from "react";
import Image from "next/image";
import { PERSON_SVG, useAvatarState, withUniqueIds } from "@/lib/applicant/avatar";
import { useOwnPhoto } from "@/lib/staff/own-photo";
import { staffMode } from "@/lib/staff/mode";

/**
 * Staff avatar: the person's photo (from the backend, or the one they
 * uploaded on the Applicant side - same account), otherwise the default
 * person icon recoloured into the Staff indigo-violet. One avatar type only.
 */
const STAFF_COLOURS: [string, string][] = [
  ["#5B087B", "#4F3AA8"], // clothing / mid gradient
  ["#250044", "#292052"], // dark clothing / deep gradient
  ["#8A0AA3", "#6954C8"], // initials gradient start
  ["#F3E6FA", "#EEEAFB"], // background light
  ["#DCC3EC", "#D6CEF2"],
  ["#EFE6F7", "#EEEAFB"],
  ["#D5C2E8", "#D6CEF2"],
  ["#E3CFF0", "#DCD4F4"], // default person background (lower)
];

function staffSvg(svg: string): string {
  let out = svg;
  for (const [from, to] of STAFF_COLOURS) out = out.split(from).join(to);
  // Own gradient ids so they never clash with an Applicant avatar on the same page.
  return out.replace(/id="(avg\w*)"/g, 'id="s$1"').replace(/url\(#(avg\w*)\)/g, "url(#s$1)");
}

export function StaffAvatar({ photoUrl, size = 38, className = "" }: { name?: string; photoUrl?: string | null; size?: number; className?: string }) {
  const { photo } = useAvatarState();
  const own = useOwnPhoto();
  const uid = useId();
  // Live: the person's real DP (lib/staff/own-photo.ts). Prototype: the browser-only photo, as before.
  const src = staffMode() === "mock" ? (photo ?? photoUrl) : (photoUrl ?? own);
  const ring = "shadow-[0_0_0_2px_#fff,0_0_0_3.5px_rgba(193,172,117,.75),0_4px_10px_rgba(41,32,82,.22)]";

  const fallback = withUniqueIds(staffSvg(PERSON_SVG), uid);
  if (src) {
    // The default avatar shows underneath until the photo has fully loaded, then the photo fades in (never a half-drawn image).
    return (
      <span aria-hidden="true" className={`relative inline-flex shrink-0 overflow-hidden rounded-full bg-(--ap-tint) ${ring} ${className}`} style={{ width: size, height: size }}>
        <span className="absolute inset-0 [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: fallback }} />
        <Image key={src} src={src} alt="" width={size} height={size} unoptimized decoding="async" onLoad={(e) => e.currentTarget.classList.remove("opacity-0")} className="relative size-full object-cover opacity-0 transition-opacity duration-200" />
      </span>
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 overflow-hidden rounded-full bg-(--ap-tint) [&>svg]:size-full ${ring} ${className}`}
      style={{ width: size, height: size }}
      dangerouslySetInnerHTML={{ __html: fallback }}
    />
  );
}
