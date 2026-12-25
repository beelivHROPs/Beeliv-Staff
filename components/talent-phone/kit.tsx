"use client";

/**
 * Talent phone kit (Stage 3, lead 2026-12-23: "nothing should be reused or kept", "all should be new designs taken from
 * the artifacts or invented from its components", "mobile only"). Every piece is copied from the design sheet's PT_*
 * screens. Desktop never renders anything from this file.
 */
import "./pt.css";
import Link from "next/link";
import { createContext, useContext, useEffect, useSyncExternalStore, type ReactNode } from "react";
import { useApplicantPhoto } from "@/lib/applicant/own-photo";

const QUERY = "(max-width: 767px)";
const subscribe = (cb: () => void) => {
  const m = window.matchMedia(QUERY);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};
/** One tree per size. null until the browser answers (server render). */
export function useIsPhone(): boolean | null {
  return useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches, () => null);
}

const svg = (d: ReactNode, size = 18, sw = 2) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
);
/** Sheet icons (same paths as the PT_* screens). */
export const PtIcon = {
  bell: (s = 18) => svg(<><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" /><path d="M10 20a2 2 0 0 0 4 0" /></>, s),
  back: (s = 20) => svg(<path d="M15 6l-6 6 6 6" />, s),
  home: (s = 22) => svg(<path d="M4 11l8-6 8 6v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z" />, s),
  doc: (s = 22) => svg(<><path d="M7 3h7l4 4v14H7z" /><path d="M14 3v4h4" /></>, s),
  search: (s = 22, sw = 2) => svg(<><circle cx="11" cy="11" r="6" /><path d="M20 20l-4-4" /></>, s, sw),
  menu: (s = 22) => svg(<path d="M5 7h14M5 12h14M5 17h14" />, s),
  pin: (s = 15) => svg(<><path d="M12 21s-6-5.3-6-10a6 6 0 0 1 12 0c0 4.7-6 10-6 10z" /><circle cx="12" cy="11" r="2.2" /></>, s),
  save: (s = 21) => svg(<path d="M7 4h10v16l-5-3.5L7 20z" />, s),
  upload: (s = 18) => svg(<><path d="M12 16V5M7 10l5-5 5 5" /><path d="M5 19h14" /></>, s),
  bag: (s = 20) => svg(<><rect x="4" y="7" width="16" height="12" rx="2" /><path d="M9 7V5h6v2" /></>, s),
  cal: (s = 20) => svg(<><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M9 3v4M15 3v4" /></>, s),
  eye: (s = 18) => svg(<><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>, s),
  user: (s = 18) => svg(<><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4.5 4.5-6.5 8-6.5s6.5 2 8 6.5" /></>, s),
  pen: (s = 18) => svg(<><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="M13 7l4 4" /></>, s),
  award: (s = 18) => svg(<><circle cx="12" cy="9" r="6" /><path d="M8.5 14L7 22l5-3 5 3-1.5-8" /></>, s),
  video: (s = 18) => svg(<><rect x="3" y="6" width="13" height="12" rx="2" /><path d="M16 10l5-3v10l-5-3" /></>, s),
  arrow: (s = 18) => svg(<path d="M5 12h14M13 6l6 6-6 6" />, s),
  chev: (s = 18) => svg(<path d="M9 6l6 6-6 6" />, s),
  star: (s = 18) => svg(<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" />, s),
};

/** Unread notifications, given by the shell so every screen's bell shows the same dot. */
export const PtUnreadContext = createContext(0);

/** Where the bell goes: the Applicant notifications, or Staff's when the staff shell provides it. */
export const PtBellHrefContext = createContext("/applicant/notifications");

export function PtBell() {
  const unread = useContext(PtUnreadContext);
  const href = useContext(PtBellHrefContext);
  return (
    <Link href={href} className="pt-rb" aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}>
      {PtIcon.bell()}
      {unread > 0 ? <span className="absolute top-2 right-[9px] size-2 rounded-full bg-[#e11d48] shadow-[0_0_0_2px_#fff]" aria-hidden="true" /> : null}
    </Link>
  );
}

/** The person's photo, else the sheet's silhouette (never initials). */
export function PtAvatar({ size = 48, src }: { size?: number; src?: string | null }) {
  const own = useApplicantPhoto();
  const photo = src ?? own;
  return (
    <span className="pt-av" style={{ width: size, height: size }} aria-hidden="true">
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photo} alt="" />
      ) : (
        <svg viewBox="0 0 40 40" width={size} height={size}><circle cx="20" cy="16" r="7" fill="#fff" opacity=".92" /><path d="M6 40c1.5-8.5 7-12.5 14-12.5S32.5 31.5 34 40z" fill="#fff" opacity=".92" /></svg>
      )}
    </span>
  );
}

const subscribeNever = () => () => {};
export function useGreeting(): string {
  return useSyncExternalStore(subscribeNever, () => { const h = new Date().getHours(); return h < 12 ? "Good morning," : h < 17 ? "Good afternoon," : "Good evening,"; }, () => "Welcome,");
}

/** Sheet ".top" for inner pages: round back button, centred title, right slot. Lead 2026-12-23: the bell sits there on every page unless the slot is taken. */
export function PtBackTop({ title, href, right }: { title: string; href: string; right?: ReactNode }) {
  return (
    <div className="pt-top">
      <Link href={href} className="pt-rb" aria-label="Back">{PtIcon.back(18)}</Link>
      <div className="pt-tt">{title}</div>
      {right ?? <PtBell />}
    </div>
  );
}

export type PtTone = "ok" | "wn" | "ro" | "in" | "mu";
export function PtChip({ tone, children }: { tone: PtTone; children: ReactNode }) {
  return <span className={`pt-chip ${tone}`}><i aria-hidden="true" />{children}</span>;
}

/** Section heading with the right-hand link (sheet: "Roles for you · View all"). */
export function PtSectionHead({ title, href, link }: { title: string; href?: string; link?: string }) {
  return (
    <div className="flex items-center justify-between">
      <h2 className="pt-h2">{title}</h2>
      {href && link ? <Link href={href} className="pt-link">{link}</Link> : null}
    </div>
  );
}

/** Floating bottom bar (sheet ".nav.fnav"): Home, Applied, raised Search, Alerts, More. */
/**
 * Focused flows (a form being filled in, its sent screen) hide the bottom bar while they are open (lead 2026-12-25:
 * "remove the bottom nav from leave request page and similar ones"). Call it in the flow; it restores the bar on leave.
 */
export function useHidePtNav(on: boolean) {
  useEffect(() => {
    if (!on) return;
    const el = document.documentElement;
    el.dataset.ptNoNav = "";
    return () => {
      delete el.dataset.ptNoNav;
    };
  }, [on]);
}

export function PtNav({ items }: { items: { key: string; label: string; icon: ReactNode; href?: string; onClick?: () => void; active: boolean; center?: boolean; count?: number; ariaLabel?: string }[] }) {
  return (
    <nav className="pt-nav min-[768px]:hidden" aria-label="Navigation">
      {items.map((i) => {
        const inner = i.center ? (
          <>
            <span className="pt-ctr">{i.icon}</span>
            <span className="h-[22px]" aria-hidden="true" />
            <b>{i.label}</b>
          </>
        ) : (
          <>
            {i.icon}
            <b>{i.label}</b>
            {i.count ? <span className="pt-count" aria-hidden="true">{i.count > 9 ? "9+" : i.count}</span> : null}
          </>
        );
        const cls = `pt-ni ${i.active && !i.center ? "on" : ""}`;
        return i.href ? (
          <Link key={i.key} href={i.href} onClick={i.onClick} className={cls} aria-current={i.active ? "page" : undefined} aria-label={i.ariaLabel}>{inner}</Link>
        ) : (
          <button key={i.key} type="button" onClick={i.onClick} className={cls} aria-pressed={i.active} aria-label={i.ariaLabel}>{inner}</button>
        );
      })}
    </nav>
  );
}
