import type { ReactNode } from "react";
import Link from "next/link";
import { STATE_ART, type StateArt } from "@/components/shared/state-art";

/**
 * Full-page account state (invitation needed / expired, suspended, deactivated, no access, setup).
 * Lead 2026-12-29: same layout as the error / not-found screens (AreaError): centred line art in the
 * app's own colours, Lora title, one main button and a text link. Severity still shows (lead: "the text
 * should be highlighted depending on these critical states") as the small status chip above the title.
 *   action  = the app colour   warn = amber (expired)   critical = rose (suspended)   neutral = grey
 */
export type GateTone = "action" | "warn" | "critical" | "neutral";

const CHIP: Record<GateTone, string> = {
  action: "bg-(--ap-tint) text-(--ap-violet)",
  warn: "bg-(--ap-warn-bg) text-(--ap-warn)",
  critical: "bg-(--ap-rose-bg) text-(--ap-rose)",
  neutral: "bg-(--ap-line-2) text-(--ap-ink-2)",
};

/** Which drawing fits the state (the old room-photo paths are kept as the callers' keys). */
function artFor(image: string | null, tone: GateTone): StateArt {
  const k = image ?? "";
  if (/expired|waiting|pending/.test(k)) return "waiting";
  if (/suspended|no-access|deactivated/.test(k) || tone === "critical") return "access";
  if (/verified|setup/.test(k)) return "secure";
  return "signIn";
}

export function StatusGate({
  tone,
  image,
  icon: Icon,
  chip,
  title,
  lead,
  next,
  primary,
  secondary,
}: {
  tone: GateTone;
  /** Picks the drawing (see artFor); null = the sign-in drawing. */
  image: string | null;
  icon: (props: { className?: string; "aria-hidden"?: boolean | "true" }) => ReactNode;
  chip: string;
  title: string;
  lead: string;
  /** What to do next. */
  next: string;
  primary: { label: string; href: string };
  secondary?: { label: string; href: string };
}) {
  return (
    <main className="mx-auto flex min-h-[calc(100dvh-240px)] w-full max-w-md flex-col items-center justify-center gap-3 px-6 py-10 text-center" style={{ fontFamily: "var(--font-phone-sans), system-ui, sans-serif" }} role={tone === "critical" ? "alert" : undefined}>
      <div className="mb-3 w-full max-w-[220px]" dangerouslySetInnerHTML={{ __html: STATE_ART[artFor(image, tone)] }} />
      <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-bold tracking-[.06em] uppercase ${CHIP[tone]}`}>
        <Icon className="size-3.5" aria-hidden="true" />
        {chip}
      </span>
      <h1 className="text-[26px] leading-tight font-semibold" style={{ color: "var(--ap-ink)", fontFamily: "var(--font-phone-serif), Georgia, serif" }}>{title}</h1>
      <p className="max-w-[340px] text-[15px] leading-relaxed" style={{ color: "var(--ap-muted)" }}>{lead} {next}</p>
      <div className="mt-3 flex w-full max-w-[320px] flex-col gap-2">
        <Link href={primary.href} className="ap-btn ap-btn-p min-h-12 w-full rounded-full! text-white!">{primary.label}</Link>
        {secondary ? (
          <Link href={secondary.href} className="inline-flex min-h-11 items-center justify-center text-[15px] font-bold" style={{ color: "var(--ap-ink)" }}>{secondary.label}</Link>
        ) : null}
      </div>
    </main>
  );
}
