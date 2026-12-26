"use client";

/**
 * The applicant's offer letter (docs/contracts/offer-letter.sql). Live: their own letter from the server, only once
 * the offer was sent. Localhost preview: the sample offer as a letter. "?print=1" opens the print dialog
 * (Download = Save as PDF).
 */
import { ErrorArtState } from "@/components/shared/ErrorArtState";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ChevronLeft, Download, FileText } from "@/components/applicant/icons";
import { OfferLetterSheet } from "@/components/offer-letter/OfferLetterSheet";
import { getMyOfferLetter, previewLetter } from "@/lib/applicant/offer-letter";
import { isLiveApplicant, useApplicantStore } from "@/lib/applicant/service";
import type { OfferLetter } from "@/lib/offer-letter/types";
import { EmptyState } from "./primitives";
import { useIsPhone } from "@/components/talent-phone/kit";
import { PtOfferLetter } from "@/components/talent-phone/PtTransition";

type State = { status: "loading" } | { status: "ready"; letter: OfferLetter } | { status: "missing" } | { status: "error" };

export function OfferLetterPage({ applicationId }: { applicationId: string }) {
  const live = isLiveApplicant();
  const { applications, profile } = useApplicantStore();
  const app = applications.find((a) => a.id === applicationId);
  const [state, setState] = useState<State>({ status: "loading" });
  const autoPrint = useSearchParams().get("print") === "1";

  useEffect(() => {
    let gone = false;
    if (!live) return;
    getMyOfferLetter(applicationId).then((r) => {
      if (gone) return;
      setState(r.ok ? { status: "ready", letter: r.letter } : { status: r.reason === "unavailable" ? "error" : "missing" });
    });
    return () => { gone = true; };
  }, [live, applicationId]);

  const shown: State = live ? state : app?.offer ? { status: "ready", letter: previewLetter(applicationId, profile.fullName || "Applicant", app.offer) } : { status: "missing" };

  useEffect(() => {
    if (autoPrint && shown.status === "ready") {
      const t = window.setTimeout(() => window.print(), 300);
      return () => window.clearTimeout(t);
    }
  }, [autoPrint, shown.status]);

  const phone = useIsPhone();
  if (phone) {
    return (
      <PtOfferLetter applicationId={applicationId} state={shown.status}>
        {shown.status === "ready" ? <OfferLetterSheet letter={shown.letter} /> : null}
      </PtOfferLetter>
    );
  }

  const back = (
    <Link href={`/applicant/applications/${applicationId}/offer`} className="mb-3 inline-flex min-h-11 items-center gap-1 text-[15px] font-semibold text-(--ap-violet) print:hidden">
      <ChevronLeft className="size-5" aria-hidden="true" /> Your offer
    </Link>
  );
  if (shown.status === "loading") return <div className="ap-shimmer h-[520px] rounded-2xl" role="status" aria-busy="true" aria-label="Loading your letter" />;
  if (shown.status === "error") return <>{back}<ErrorArtState title="We couldn't load your letter" text="Check your connection and try again." onRetry={() => window.location.reload()} /></>;
  if (shown.status !== "ready") {
    return (
      <>
        {back}
        <div className="ap-card rounded-[20px] p-6 min-[768px]:p-8">
          <EmptyState
            icon={FileText}
            title="No offer letter yet"
            description="Your offer letter appears here once Beeliv sends you an offer."
          />
        </div>
      </>
    );
  }
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        {back}
        <button type="button" onClick={() => window.print()} className="ap-btn ap-btn-p h-11 text-white!">
          <Download className="size-4" aria-hidden="true" /> Download PDF
        </button>
      </div>
      <p className="mb-4 text-[13px] text-(--ap-muted) print:hidden">In the print window, choose &quot;Save as PDF&quot; to download it.</p>
      <OfferLetterSheet letter={shown.letter} />
    </div>
  );
}
