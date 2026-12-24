"use client";

/**
 * The documentation step on live: check the three documents, accept the six terms, sign, send. NIN, bank, next of kin and
 * personal details are asked once, in the Staff app after hiring, where they are stored encrypted. Reuses the approved
 * documentation parts (card, terms, submitted and not-open screens).
 */
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, Check, FileText } from "@/components/applicant/icons";
import { BTN, CHIP, STROKE } from "@/components/applicant/apply/parts";
import { confirmAction } from "@/components/applicant/ConfirmDialog";
import { useFlagInvalid } from "@/components/applicant/form-feedback";
import { EmptyState } from "@/components/applicant/primitives";
import { toast } from "@/components/ui/toast";
import { signatureMatches } from "@/lib/applicant/documentation";
import { readDocumentation, submitLiveDocumentation, type LiveDocState, type LiveDocumentation as Doc } from "@/lib/applicant/documentation-live";
import { DOCUMENTATION_TERMS } from "@/lib/applicant/documentation-terms";
import { useApplicantStore } from "@/lib/applicant/service";
import { withPreloader } from "../Preloader";
import { FOCUS } from "./controls";
import { BackCrumb, DOC_CARD, DocumentationNotFound, DocumentationNotOpen, DocumentationSkeleton, DocumentationSubmitted } from "./states";
import { TermsStep } from "./TermsStep";
import { PtBackTop, PtIcon, useIsPhone } from "@/components/talent-phone/kit";
import { PtPrivacyNote, PtProgressCard } from "@/components/talent-phone/PtDocumentation";

/** Phone chips (design sheet PT_Documentation): Approved / Received / Checking / To upload. */
const PT_STATE: Record<LiveDocState, { text: string; chip: string; ic: string; sub: string }> = {
  missing: { text: "To upload", chip: "wn", ic: "sand", sub: "PDF or photo" },
  checking: { text: "Checking", chip: "in", ic: "soft", sub: "Arriving now" },
  to_review: { text: "Received", chip: "ok", ic: "ok", sub: "Beeliv will check it" },
  verified: { text: "Approved", chip: "ok", ic: "ok", sub: "Checked by Beeliv" },
  resubmission_required: { text: "New copy", chip: "ro", ic: "ro", sub: "Upload a clearer copy" },
};

const LABEL = { cv: "CV", "passport-photo": "Passport photograph", "valid-id": "Valid ID" } as const;
const STATE: Record<LiveDocState, { text: string; cls: string }> = {
  missing: { text: "Not added", cls: CHIP.mute },
  checking: { text: "Checking", cls: CHIP.info },
  to_review: { text: "Received", cls: CHIP.ok },
  verified: { text: "Verified", cls: CHIP.ok },
  resubmission_required: { text: "New copy needed", cls: CHIP.mute },
};
const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

export function LiveDocumentation({ applicationId }: { applicationId: string }) {
  const app = useApplicantStore().applications.find((a) => a.id === applicationId);
  const phone = useIsPhone() === true;
  const [data, setData] = useState<Doc | null | "error" | "loading">("loading");
  const [terms, setTerms] = useState<boolean[]>(() => DOCUMENTATION_TERMS.map(() => false));
  const [signature, setSignature] = useState("");
  const [tried, setTried] = useState(false);
  const [justNow, setJustNow] = useState(false);
  const [today] = useState(() => day(new Date().toISOString()));
  const main = useRef<HTMLElement>(null);
  const flag = useFlagInvalid(main);
  const load = useCallback(() => {
    void readDocumentation(applicationId).then(setData);
  }, [applicationId]);
  useEffect(() => load(), [load]);

  if (data === "loading") return <DocumentationSkeleton />;
  if (data === "error") {
    return (
      <div className={`${DOC_CARD} p-6`}>
        <EmptyState icon={FileText} title="We couldn't load your documentation" description="Check your connection and try again. Nothing was changed." action={<button type="button" onClick={() => { setData("loading"); load(); }} className="ap-btn ap-btn-s ap-btn-sm mt-1.5">Try again</button>} />
      </div>
    );
  }
  if (!data) return <DocumentationNotFound />;
  const role = app?.role ?? "chosen", company = app?.company ?? "Beeliv";
  if (data.submittedAt) return <DocumentationSubmitted applicationId={applicationId} role={role} company={company} submittedLabel={day(data.submittedAt)} justNow={justNow} live />;
  if (!data.open) return <DocumentationNotOpen applicationId={applicationId} role={role} company={company} />;

  const ready = data.documents.every((d) => d.state === "to_review" || d.state === "verified");
  const allTerms = terms.every(Boolean);
  const signed = signatureMatches(signature, data.fullName);

  async function send() {
    if (!allTerms || !signed || !ready) {
      setTried(true);
      flag();
      return;
    }
    const ok = await confirmAction({ tone: "neutral", icon: Check, title: "Send your documentation?", description: "Beeliv will check your documents. You can't change your signature after sending.", points: [`All ${terms.length} terms accepted and signed on ${today}.`], confirmLabel: "Send documentation", cancelLabel: "Not yet" });
    if (!ok) return;
    const problem = await withPreloader("submit-documentation", {}, () => submitLiveDocumentation(applicationId, signature));
    if (problem) {
      toast.add({ title: "It wasn't sent", description: problem, type: "error" });
      load();
      return;
    }
    setJustNow(true);
    load();
    window.scrollTo(0, 0);
  }

  if (phone) {
    const have = data.documents.filter((d) => d.state === "to_review" || d.state === "verified").length;
    const total = data.documents.length;
    return (
      <div className="pt">
        <PtBackTop title="Documents to start" href={`/applicant/applications/${applicationId}`} />
        <section ref={main} className="pt-body" style={{ gap: 14, paddingBottom: 120 }} aria-label="Documents to start">
          <PtProgressCard value={have} total={total} title={`${have} of ${total} documents`} sub={ready ? "All in. Accept the terms and sign." : "Upload the rest to send."} />
          <div className="pt-card overflow-hidden">
            {data.documents.map((d) => {
              const st = PT_STATE[d.state];
              const needs = d.state === "missing" || d.state === "resubmission_required";
              const inner = (
                <>
                  <span className={`pt-ic ${st.ic}`}>{needs ? PtIcon.upload(20) : PtIcon.doc(20)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="pt-nm">{LABEL[d.slot]}</span>
                    <span className="pt-sub">{d.state === "resubmission_required" && d.message ? d.message : st.sub}</span>
                  </span>
                  <span className={`pt-chip ${st.chip}`}><i aria-hidden="true" />{st.text}</span>
                </>
              );
              return needs ? <Link key={d.slot} href="/applicant/documents" className="pt-row">{inner}</Link> : <div key={d.slot} className="pt-row">{inner}</div>;
            })}
          </div>
          {!ready && tried ? <p role="alert" className="m-0 text-[14px] font-semibold text-[#b45309]">Upload all {total} documents to send.</p> : null}
          <PtPrivacyNote>Your documents are only seen by Beeliv HR.</PtPrivacyNote>
          <h2 className="pt-h2 m-0 mt-2">Terms</h2>
          <TermsStep terms={terms} onToggle={(i) => setTerms((t) => t.map((x, j) => (j === i ? !x : x)))} signature={signature} onSignature={setSignature} fullName={data.fullName} today={today} showErrors={tried} />
        </section>
        <div className="pt-foot">
          <button type="button" onClick={() => void send()} className="pt-pbtn w-full">Send documentation</button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <BackCrumb href={`/applicant/applications/${applicationId}`} label="Application progress" />
      <section ref={main} className={`${DOC_CARD} mx-auto max-w-[860px] p-6 max-[767px]:px-4.5 max-[767px]:py-5`} aria-labelledby="ld-title">
        <h1 id="ld-title" className="ap-serif text-[35px] max-[767px]:text-[30px]">Documentation</h1>
        <p className="ap-bd mt-1.5 mb-5.5">Check your documents, then accept the terms and sign.</p>

        <h2 className="m-0 mb-2.5 text-[16px] font-bold">Your documents</h2>
        <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
          {data.documents.map((d) => (
            <li key={d.slot} className="flex flex-wrap items-center gap-3 rounded-xl border border-(--ap-line) px-3.5 py-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-(--ap-tint) text-(--ap-violet)">
                <FileText className="size-5" strokeWidth={STROKE} aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <b className="block text-[15px]">{LABEL[d.slot]}</b>
                {d.state === "resubmission_required" && d.message ? <span className="block text-[14px] text-(--ap-warn)">{d.message}</span> : null}
              </div>
              <span className={STATE[d.state].cls}>{STATE[d.state].text}</span>
              {d.state === "missing" || d.state === "resubmission_required" ? (
                <Link href="/applicant/documents" className={`text-[14px] font-bold text-(--ap-violet) ${FOCUS}`}>
                  Add it
                </Link>
              ) : null}
            </li>
          ))}
        </ul>
        {!ready ? <p role={tried ? "alert" : undefined} className={`mt-2.5 text-[14px] ${tried ? "font-semibold text-(--ap-warn)" : "text-(--ap-muted)"}`}>You can send once all three documents are received.</p> : null}

        <h2 className="m-0 mt-7 mb-2.5 text-[16px] font-bold">Terms</h2>
        <TermsStep terms={terms} onToggle={(i) => setTerms((t) => t.map((x, j) => (j === i ? !x : x)))} signature={signature} onSignature={setSignature} fullName={data.fullName} today={today} showErrors={tried} />

        <div className="mt-6.5 flex justify-end border-t border-(--ap-line-2) pt-4.5">
          <button type="button" onClick={() => void send()} className={`${BTN} ap-btn-p max-[767px]:w-full ${FOCUS}`}>
            Send documentation
            <ArrowRight className="size-4" strokeWidth={STROKE} aria-hidden="true" />
          </button>
        </div>
      </section>
    </div>
  );
}
