"use client";

/**
 * Employment offer — the applicant's step in the locked transition
 * (docs/requirements/beeliv-applicant-to-staff-transition-2026-09-29.md):
 * Selected → notification + email → REVIEW OFFER → ACCEPT → onboarding →
 * placement confirmed → staff access activated → Open Staff Hub.
 * The applicant area never disappears; staff access is added to the same account.
 */
import { SHOW_PROTOTYPE_CONTROLS } from "@/lib/prototype";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Award, Check, ChevronLeft, ChevronRight, Download, FileText, Sparkles } from "@/components/applicant/icons";
import { toast } from "@/components/ui/toast";
import { acceptOffer, confirmPlacement, declineOffer, isLiveApplicant, LiveApplicationFailure, markOfferSeen, useApplicantStore } from "@/lib/applicant/service";
import { STAFF_HUB_HOST } from "@/lib/applicant/staff-access";
import { formatDate } from "@/lib/applicant/time";
import { OfferAcceptedDialog } from "./OfferAcceptedDialog";
import { withPreloader } from "./Preloader";
import { confirmAction } from "./ConfirmDialog";
import { EmptyState } from "./primitives";
import { CARD } from "./SectionCard";
import { Reveal } from "./motion";
import { PtBackTop, useIsPhone } from "@/components/talent-phone/kit";
import { PtOffer } from "@/components/talent-phone/PtOffer";

const NEXT_STEPS = [
  { title: "Accept your offer", sub: "Right here, once you've read it." },
  { title: "Onboarding", sub: "Beeliv confirms your placement and anything still needed." },
  { title: "Staff access added", sub: "Added to this same account — no new sign-up." },
  { title: "Open your Staff Hub", sub: `At ${STAFF_HUB_HOST} — your schedule, attendance and more.` },
];

export function OfferBody({ applicationId }: { applicationId: string }) {
  const router = useRouter();
  const { applications, profile } = useApplicantStore();
  const app = applications.find((a) => a.id === applicationId);
  const offer = app?.offer;
  // "Offer accepted" pop-up, opened once right after accepting.
  const [celebrate, setCelebrate] = useState(false);
  const nextSteps = useRef<HTMLElement>(null);
  const phone = useIsPhone();
  const unseen = offer?.unseen === true;
  useEffect(() => {
    if (unseen) void markOfferSeen(applicationId);
  }, [unseen, applicationId]);

  const back = (
    <Link href={`/applicant/applications/${applicationId}`} className="mb-1.5 inline-flex items-center gap-1.5 py-1 text-sm font-bold text-(--ap-violet) max-[1100px]:min-h-11">
      <ChevronLeft className="size-[15px]" aria-hidden="true" />
      Application progress
    </Link>
  );

  if ((!app || !offer) && phone) {
    return (
      <div className="pt">
        <PtBackTop title="Your offer" href={`/applicant/applications/${applicationId}`} />
        <div className="pt-body">
          <div className="pt-card px-5 py-8 text-center">
            <b className="pt-serif block text-[20px]">No offer yet</b>
            <span className="mt-1 block text-[14px] text-[#625a64]">When Beeliv sends you an offer, it shows here.</span>
          </div>
        </div>
      </div>
    );
  }

  if (!app || !offer) {
    return (
      <div>
        {back}
        <Reveal as="section" className={`${CARD} p-6`}>
          <EmptyState
            icon={FileText}
            title="No offer yet"
            description="When Beeliv sends you an employment offer for this application, you'll review and respond to it here."
            action={
              <Link href="/applicant/applications" className="ap-btn ap-btn-s ap-btn-sm mt-1">
                My Applications
              </Link>
            }
          />
        </Reveal>
      </div>
    );
  }

  async function onAccept() {
    const ok = await confirmAction({
      tone: "neutral",
      icon: Check,
      title: `Accept the ${offer!.role} offer?`,
      description: `At ${offer!.outlet}. Beeliv will start your onboarding.`,
      acknowledge: isLiveApplicant() ? "I have read this offer" : "I have read the offer letter",
      confirmLabel: "Accept offer",
    });
    if (!ok) return;
    try {
      await withPreloader("accept-offer", { role: offer!.role, company: offer!.outlet }, () => acceptOffer(applicationId));
    } catch (e) {
      toast.add({ title: "Your answer wasn't saved", description: e instanceof LiveApplicationFailure ? e.message : "Please try again.", type: "error" });
      return;
    }
    setCelebrate(true);
  }

  function seeNextSteps() {
    setCelebrate(false);
    // Wait for the pop-up to leave (scroll is locked while it's open).
    window.setTimeout(() => nextSteps.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 260);
  }

  async function onDecline() {
    const ok = await confirmAction({
      tone: "danger",
      title: "Decline this offer?",
      description: isLiveApplicant() ? "This can't be undone. Beeliv is told that you declined." : "This can't be undone. The application will be closed, and your profile stays in the Beeliv talent pool for other roles.",
      confirmLabel: "Decline offer",
      cancelLabel: "Keep the offer",
    });
    if (!ok) return;
    try {
      await declineOffer(applicationId, "");
    } catch (e) {
      toast.add({ title: "Your answer wasn't saved", description: e instanceof LiveApplicationFailure ? e.message : "Please try again.", type: "error" });
      return;
    }
    toast.add({ title: "Offer declined" });
  }

  async function simulatePlacement() {
    await withPreloader("activate-staff", {}, () => confirmPlacement(applicationId));
    router.push("/applicant/staff-access");
  }


  const placed = offer.status === "accepted" && profile.staffEntitlement.granted;
  // Headline pay (first pay line, if Beeliv set one) and the short fact rows under the card.
  const headlinePay = offer.pay?.[0] ?? null;
  const rows: [string, string][] = [
    ...(offer.pay ?? []).slice(1).map((x) => [x.label, x.value] as [string, string]),
    ["Outlet", `${offer.outlet}, ${offer.location}`],
    ["Employment", offer.employmentType],
    ...(offer.reportingTo ? ([["Reporting to", offer.reportingTo]] as [string, string][]) : []),
    ...(offer.status === "pending" && offer.respondBy ? ([["Reply by", formatDate(offer.respondBy)]] as [string, string][]) : []),
  ];

  const dialog = (
    <OfferAcceptedDialog
      open={celebrate}
      role={offer.role}
      outlet={offer.outlet}
      resumption={formatDate(offer.resumptionDate)}
      onClose={() => setCelebrate(false)}
      onSeeNext={phone ? () => setCelebrate(false) : seeNextSteps}
    />
  );

  if (phone) {
    return (
      <>
        <PtOffer applicationId={applicationId} offer={offer} placed={placed} onAccept={onAccept} onDecline={onDecline} onPlacement={SHOW_PROTOTYPE_CONTROLS ? simulatePlacement : null} />
        {dialog}
      </>
    );
  }

  return (
    <div>
      {back}

      <div className="grid grid-cols-[minmax(0,1fr)_340px] items-start gap-5 max-[1100px]:grid-cols-1">
        <div className="flex min-w-0 flex-col gap-5">
          {/* Offer (prototype PT_Offer, locked design 2026-12-13): purple congratulations card with the pay, short facts, the letter, then Accept / Decline. */}
          <Reveal as="section" className="relative overflow-hidden rounded-[22px] bg-(--ap-violet) px-6 py-7 text-center text-white shadow-[0_18px_40px_-24px_rgba(28,18,40,.6)] min-[768px]:px-9 min-[768px]:text-left">
            <span aria-hidden="true" className="pointer-events-none absolute -top-10 -right-12 size-40 rounded-full border border-white/25" />
            <span aria-hidden="true" className="pointer-events-none absolute top-6 -right-8 size-24 rounded-full bg-white/10" />
            <span className="relative inline-flex items-center gap-1.5 text-[12px] font-extrabold tracking-[.1em] text-[#e8d9a8] uppercase">
              <Award className="size-4" aria-hidden="true" />
              {offer.status === "pending" ? "Congratulations" : offer.status === "accepted" ? (placed ? "Placement confirmed" : "Offer accepted") : offer.status === "expired" ? "Offer expired" : "Offer declined"}
            </span>
            <h1 className="ap-serif relative mt-2 text-[28px] leading-[1.15] font-semibold min-[768px]:text-[36px]">
              {offer.role} at {offer.outlet}
            </h1>
            {headlinePay ? <p className="relative mt-3 text-[34px] leading-none font-extrabold tracking-[-.02em] tabular-nums min-[768px]:text-[40px]">{headlinePay.value}</p> : null}
            <p className="relative mt-2 text-[14px] text-white/85">
              {headlinePay ? `${headlinePay.label} · ` : ""}starts {formatDate(offer.resumptionDate)}
            </p>
          </Reveal>

          <Reveal as="section" className="overflow-hidden rounded-[22px] bg-white shadow-[0_1px_2px_rgba(28,18,40,.05),0_18px_40px_-24px_rgba(28,18,40,.45)]">
            <dl className="m-0">
              {rows.map(([k, v]) => (
                <div key={k} className="flex items-center justify-between gap-4 border-t border-(--ap-line-2) px-5 py-4 first:border-t-0">
                  <dt className="text-[14px] text-(--ap-muted)">{k}</dt>
                  <dd className="m-0 text-right text-[15px] font-bold [overflow-wrap:anywhere]">{v}</dd>
                </div>
              ))}
            </dl>
          </Reveal>

          {/* Offer letter (offer-letter.sql): a printable page; Download opens it with the print dialog (Save as PDF). */}
          <Reveal as="section" className="flex items-center gap-3 rounded-[22px] bg-white p-4 shadow-[0_1px_2px_rgba(28,18,40,.05),0_18px_40px_-24px_rgba(28,18,40,.45)]">
            <Link href={`/applicant/applications/${applicationId}/offer/letter`} className="flex min-w-0 flex-1 items-center gap-3 text-(--ap-ink)!">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-(--ap-tint) text-(--ap-violet)">
                <FileText className="size-5" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <b className="block text-[15px]">Read your offer letter</b>
                <span className="block truncate text-[13px] text-(--ap-muted)">PDF</span>
              </span>
            </Link>
            <Link href={`/applicant/applications/${applicationId}/offer/letter?print=1`} className="flex size-10 shrink-0 items-center justify-center rounded-full text-(--ap-violet) hover:bg-(--ap-tint)" aria-label="Download letter (PDF)">
              <Download className="size-[18px]" aria-hidden="true" />
            </Link>
            <ChevronRight className="size-[18px] shrink-0 text-(--ap-faint)" aria-hidden="true" />
          </Reveal>

          {offer.status === "pending" ? (
            <div className="flex flex-col gap-2.5 min-[768px]:flex-row-reverse min-[768px]:justify-start">
              <button type="button" onClick={onAccept} className="ap-btn ap-btn-p ap-btn-hero w-full min-[768px]:w-auto min-[768px]:min-w-[200px]">
                Accept offer
              </button>
              <button type="button" onClick={onDecline} className="ap-btn ap-btn-o h-12 w-full rounded-full min-[768px]:w-auto min-[768px]:min-w-[140px]">
                Decline
              </button>
            </div>
          ) : null}

          {offer.status === "accepted" && offer.confirmed && !placed ? (
            <Reveal as="section" className={`${CARD} flex items-center gap-4 p-5 max-[640px]:flex-col max-[640px]:items-start`}>
              <span className="flex size-12 shrink-0 items-center justify-center rounded-[14px] bg-(--ap-ok-bg) text-(--ap-ok)">
                <Check className="size-6" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <b className="block text-[16px]">Your outlet and start date are confirmed</b>
                <span className="text-[14px] text-(--ap-muted)">Accept the staff agreements with this same account. Your Staff Hub opens on your start date.</span>
              </div>
              <Link href="/staff/setup" className="ap-btn ap-btn-p ap-btn-hero text-white!">
                <Sparkles className="size-4" aria-hidden="true" />
                Finish staff setup
              </Link>
            </Reveal>
          ) : null}

          {placed ? (
            <Reveal as="section" className={`${CARD} flex items-center gap-4 p-5 max-[640px]:flex-col max-[640px]:items-start`}>
              <span className="flex size-12 shrink-0 items-center justify-center rounded-[14px] bg-(--ap-ok-bg) text-(--ap-ok)">
                <Check className="size-6" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <b className="block text-[16px]">Placement confirmed — your Staff Hub is ready</b>
                <span className="text-[14px] text-(--ap-muted)">Staff access has been added to this account.</span>
              </div>
              <Link href="/applicant/staff-access" className="ap-btn ap-btn-p ap-btn-hero text-white!">
                <Sparkles className="size-4" aria-hidden="true" />
                Set up Staff Hub
              </Link>
            </Reveal>
          ) : null}

          {offer.status === "declined" ? (
            <Reveal as="section" className={`${CARD} p-6`}>
              <EmptyState
                icon={FileText}
                title="You declined this offer"
                description={isLiveApplicant() ? "Beeliv has been told. You can still apply for other roles." : "This application is closed. Your profile stays in the Beeliv talent pool, so you can still be considered for other roles."}
                action={
                  <Link href="/applicant/jobs" className="ap-btn ap-btn-s ap-btn-sm mt-1">
                    Browse jobs
                  </Link>
                }
              />
            </Reveal>
          ) : null}
        </div>

        {/* What happens next */}
        <aside ref={nextSteps} className={`${CARD} scroll-mt-24 p-5`}>
          <h2 className="ap-serif mb-3 text-[25px]">What happens next</h2>
          <ol className="m-0 list-none p-0">
            {NEXT_STEPS.map((s, i) => {
              const done = (i === 0 && offer.status === "accepted") || (i >= 1 && i <= 2 && placed);
              // Onboarding is the live step between accepting and Beeliv confirming placement.
              const current = i === 1 && offer.status === "accepted" && !placed;
              return (
                <li key={s.title} className="relative flex gap-3 pb-4 last:pb-0">
                  {i < NEXT_STEPS.length - 1 ? <span className="absolute top-8 bottom-0 left-[13px] w-0.5 bg-(--ap-line)" aria-hidden="true" /> : null}
                  <span
                    className={`relative z-[1] flex size-7 shrink-0 items-center justify-center rounded-full text-[13px] font-bold ${
                      done
                        ? "bg-(--ap-violet) text-white"
                        : current
                          ? "border-2 border-(--ap-violet) bg-white text-(--ap-violet) shadow-[0_0_0_4px_var(--ap-tint)]"
                          : "border-2 border-(--ap-line) bg-white text-(--ap-muted)"
                    }`}
                  >
                    {done ? <Check className="size-3.5" strokeWidth={2.6} aria-hidden="true" /> : i + 1}
                  </span>
                  <div className="min-w-0 pt-0.5">
                    <b className="flex flex-wrap items-center gap-2 text-[15px]">
                      {s.title}
                      {current ? <span className="ap-chip ap-chip-violet">In progress</span> : null}
                    </b>
                    <span className="text-[13px] text-(--ap-muted)">{s.sub}</span>
                  </div>
                </li>
              );
            })}
          </ol>
          {offer.status === "accepted" && !placed && SHOW_PROTOTYPE_CONTROLS ? (
            // Stand-in for the backend confirming placement. The soft pulse says "this is the next step".
            <span className="mt-4 block rounded-full motion-safe:animate-[ap-pulse_2.2s_ease-out_infinite]">
              <button type="button" onClick={simulatePlacement} className="ap-btn ap-btn-p ap-btn-hero w-full text-white!">
                <Check strokeWidth={2.4} aria-hidden="true" />
                Confirm placement
              </button>
            </span>
          ) : null}
          <p className="mt-4 rounded-xl bg-(--ap-tint) px-3.5 py-3 text-[13px] leading-[1.55] text-(--ap-ink-2)">
            Your applicant area stays available — your applications and recruitment history don&apos;t go anywhere.
          </p>
        </aside>
      </div>

      {dialog}
    </div>
  );
}
