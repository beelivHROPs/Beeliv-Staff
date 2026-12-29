"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronLeft, CircleAlert, CloudUpload } from "@/components/applicant/icons";
import type { ApplicantJob as Job } from "@/lib/applicant/jobs";
import { toast } from "@/components/ui/toast";
import { APPLY_STEPS, APPLY_STEP_DESCRIPTIONS } from "@/lib/applicant/reference-data";
import {
  attachExistingDocument,
  getDraftForVacancy,
  getOrCreateDraft,
  getProfile,
  isLiveApplicant,
  listApplications,
  LiveApplicationFailure,
  saveApplicationStep,
  saveProfile,
  submitApplication,
  fillProfileFromApplication,
  useApplicantStore,
} from "@/lib/applicant/service";
import { readScreeningAnswers } from "@/lib/applicant/screening";
import { errorMessage } from "@/lib/shared/error-messages";
import { questionsForJob } from "@/lib/journeys/applicant";
import type { ApplyFormData } from "@/lib/applicant/types";
import { JobThumb } from "./primitives";
import { useFlagInvalid } from "./form-feedback";
import { useRelativeTime } from "./RelativeTime";
import { BTN, LINK_CLS, STROKE } from "./apply/parts";
import { StepPersonal, type PersonalProfileFields } from "./apply/StepPersonal";
import { StepExperience } from "./apply/StepExperience";
import { StepSkills } from "./apply/StepSkills";
import { StepDocuments, docsForJob, findReusableDoc } from "./apply/StepDocuments";
import { applicationSubmitAvailable } from "@/lib/applicant/uploads/runtime";
import { useUploadSlotStates } from "@/lib/applicant/uploads/use-upload-slot";
import type { UploadSlot } from "@/lib/applicant/uploads/types";
import { StepScreening } from "./apply/StepScreening";
import { StepTest, useApplyTest } from "./apply/StepTest";
import { submitAttempt } from "@/lib/forms/participant-store";
import { loadParticipantForms, submitParticipant } from "@/lib/forms/participant-live";
import { StepReview, joinAnd, missingRequired } from "./apply/StepReview";
import { ApplyBlocked, ApplySuccess } from "./apply/ApplyStates";
import { withPreloader } from "./Preloader";
import { BackHeader } from "@/components/shared/mobile/BackHeader";
import { StickyActionBar } from "@/components/shared/mobile/StickyActionBar";
import { PtIcon, useIsPhone } from "@/components/talent-phone/kit";
import { PtApplySk } from "@/components/talent-phone/PtSkeletons";
import { PtStepPersonal } from "@/components/talent-phone/apply/PtStepPersonal";
import { PtStepExperience } from "@/components/talent-phone/apply/PtStepExperience";
import { PtStepSkills } from "@/components/talent-phone/apply/PtStepSkills";

/**
 * Apply workspace — the wireframe's applyPage() (beeliv-website/applicant/
 * index.html): desktop `.wk` grid (260px sticky `.wk-side` stepper + `.wk-main`),
 * `.mstep` progress card at ≤1040px, sticky `.wk-foot`.
 *
 * Front-loaded per direct project-lead instruction (2026-09-28): employment
 * history, CV/photo/ID-file/cert uploads and screening questions are all
 * captured in the initial Draft Application. Guarantor, references and
 * medical documents are NOT asked here — they are later pre-employment
 * documents. No NIN number or banking field exists anywhere in this flow.
 *
 * All reads/writes go through lib/applicant/service.ts (mock adapter).
 */

/** Wireframe savedPing(): "Saving…" for 700ms after the last change, then "Saved just now". */
const AUTOSAVE_MS = 700;

const CARD = "ax-box";
const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--ap-violet)";

/** ApplyFormData keys that are also profile fields ("Changes here also update your profile"). */
const PROFILE_FORM_KEYS = ["fullName", "preferredName", "phone", "whatsapp", "email"] as const;

type Init =
  | { kind: "loading" }
  | { kind: "blocked"; reason: "closed" | "applied"; applicationId?: string }
  | { kind: "ready"; applicationId: string }
  | { kind: "error"; message: string };

/** A live server refusal in plain words; anything unexpected gets one generic line. */
function liveMessage(e: unknown): string {
  if (e instanceof LiveApplicationFailure) return e.code === "already_submitted" ? "You've already applied for this job." : e.message;
  return errorMessage(e, "Your changes didn't reach Beeliv. Please try again in a moment.");
}

function locationFrom(address: string, state: string): string {
  const area = address.split(",").map((s) => s.trim()).filter(Boolean).pop() ?? "";
  return [area, state].filter(Boolean).join(", ");
}

export function ApplyBody({ job }: { job: Job }) {
  // Must be the first hook: its effect hydrates the mock store from
  // localStorage, and effects run in declaration order, so the draft
  // lookup below always sees hydrated data.
  const store = useApplicantStore();
  const router = useRouter();
  const phone = useIsPhone();

  const [init, setInit] = useState<Init>({ kind: "loading" });
  const [step, setStep] = useState(0);
  // Direction of the last step change, for the slide-in (1 = Next, -1 = Back).
  const [dir, setDir] = useState<1 | -1>(1);
  const [form, setForm] = useState<ApplyFormData | null>(null);
  const [personal, setPersonalState] = useState<PersonalProfileFields | null>(null);
  const [ackBox, setAck] = useState(false);
  // Phones (PT_ApplyReview): no tick box; the line "By submitting, you confirm..." sits above Submit, so pressing it confirms.
  const ack = ackBox || phone === true;
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  // Set by a Submit press with something missing: fields then show what is wrong.
  const [tried, setTried] = useState(false);
  const mainRef = useRef<HTMLElement>(null);
  const [savedAt, setSavedAt] = useState<string>(() => new Date().toISOString());
  // This vacancy's own screening questions (lib/applicant/screening.ts).
  const live = isLiveApplicant() || job.liveVacancy === true;
  const questions = useMemo(() => (live ? (job.screeningQuestions ?? []) : questionsForJob(job)), [job, live]);
  // The test this vacancy carries (if any): taken inside the Screening step and sent with the application.
  const test = useApplyTest(job.testFormId, `${store.profile.id}:apply-${job.id}`, live, job.id);
  // The steps this job really needs. Every job has the core steps; "Screening questions" (index 4)
  // only appears when the job carries questions or a test, so no applicant sees an empty page.
  // `step` stays an index into APPLY_STEPS; `shown` is the order the applicant walks through.
  const hasScreening = questions.length > 0 || Boolean(test.form && test.form.questions.length > 0);
  const shown = useMemo(() => APPLY_STEPS.map((_, i) => i).filter((i) => i !== 4 || hasScreening), [hasScreening]);
  const nextStep = (from: number) => shown[Math.min(shown.indexOf(from) + 1, shown.length - 1)] ?? from;
  const prevStep = (from: number) => shown[Math.max(shown.indexOf(from) - 1, 0)] ?? from;

  const startedFor = useRef<string | null>(null);
  const pending = useRef<{ form: ApplyFormData | null; personal: PersonalProfileFields | null; profileDirty: boolean }>({
    form: null,
    personal: null,
    profileDirty: false,
  });
  const timer = useRef<number | undefined>(undefined);

  // Draft continuity: resolves the SAME draft for this vacancy if one exists
  // (never a duplicate). The ref guard keeps React StrictMode's dev-only
  // double effect from firing the toast twice.
  useEffect(() => {
    if (startedFor.current === job.id) return;
    startedFor.current = job.id;
    (async () => {
      const [apps, profile] = await Promise.all([listApplications(), getProfile()]);
      const existing = getDraftForVacancy(job.id);
      const submittedApp = apps.find((a) => a.vacancyId === job.id && a.lifecycle !== "draft");
      if (submittedApp) {
        setInit({ kind: "blocked", reason: "applied", applicationId: submittedApp.id });
        return;
      }
      if (job.closed) {
        setInit({ kind: "blocked", reason: "closed" });
        return;
      }
      let draft;
      try {
        draft = await getOrCreateDraft(job.id, {
          role: job.role,
          company: job.company,
          location: job.location,
          employmentType: job.employmentType,
        });
      } catch (e) {
        if (e instanceof LiveApplicationFailure && e.code === "already_submitted") setInit({ kind: "blocked", reason: "applied", applicationId: e.message });
        else if (e instanceof LiveApplicationFailure && e.code === "closed") setInit({ kind: "blocked", reason: "closed" });
        else setInit({ kind: "error", message: liveMessage(e) });
        return;
      }
      setForm(draft.form);
      setPersonalState({
        applicantId: profile.applicantId,
        dateOfBirth: profile.dateOfBirth,
        address: profile.address,
        state: profile.state,
        lga: profile.lga,
      });
      // Wireframe: a resumed draft opens at step 2 (index 1); a new one at step 1.
      setStep(existing ? 1 : 0);
      setSavedAt(draft.updatedAt);
      setInit({ kind: "ready", applicationId: draft.id });
      // A test tied to this job only shows once the apply draft exists: fetch the forms again now.
      if (job.liveVacancy === true) void loadParticipantForms("applicant");
      toast.add({
        title: existing ? "Resuming your saved application" : `Draft started for ${job.role}. Your profile details are already filled in.`,
      });
    })();
  }, [job]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  // Every step (including the first one, once the draft has loaded) starts at
  // the top of the page. Without this, phones kept the scroll position from
  // the job page when the Personal details step appeared (project lead).
  const ready = init.kind === "ready";
  useEffect(() => {
    if (ready) window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [ready, step]);

  const flag = useFlagInvalid(mainRef);

  const applicationId = init.kind === "ready" ? init.applicationId : null;
  const savedLabel = useRelativeTime(savedAt);

  async function flush(atStep: number = step) {
    window.clearTimeout(timer.current);
    const p = pending.current;
    pending.current = { form: null, personal: null, profileDirty: false };
    if (!applicationId) return;
    const f = p.form ?? form;
    if (f) {
      try {
        await saveApplicationStep(applicationId, atStep, f);
      } catch (e) {
        setSaving(false);
        toast.add({ title: "We couldn't save your latest changes", description: liveMessage(e) });
        return;
      }
    }
    if (p.profileDirty && f) {
      const per = p.personal ?? personal;
      await saveProfile({
        fullName: f.fullName,
        preferredName: f.preferredName,
        phone: f.phone,
        whatsapp: f.whatsapp,
        email: f.email,
        ...(per ? { dateOfBirth: per.dateOfBirth, address: per.address, state: per.state, lga: per.lga } : {}),
      });
    }
    setSaving(false);
    setSavedAt(new Date().toISOString());
  }

  function scheduleSave() {
    setSaving(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void flush(), AUTOSAVE_MS);
  }

  function updateForm(next: ApplyFormData, touchesProfile = false) {
    setForm(next);
    pending.current.form = next;
    if (touchesProfile) pending.current.profileDirty = true;
    scheduleSave();
  }

  function set<K extends keyof ApplyFormData>(key: K, value: ApplyFormData[K]) {
    if (!form) return;
    updateForm({ ...form, [key]: value }, (PROFILE_FORM_KEYS as readonly string[]).includes(key));
  }

  function setPersonal<K extends keyof PersonalProfileFields>(key: K, value: PersonalProfileFields[K]) {
    if (!personal) return;
    // Build on the latest pending value, not the render's `personal`: picking a state calls this twice in a row
    // (state, then clearing a mismatched LGA) and the second call must not undo the first.
    const next = { ...(pending.current.personal ?? personal), [key]: value };
    setPersonalState(next);
    pending.current.personal = next;
    pending.current.profileDirty = true;
    scheduleSave();
  }

  function setScreeningAnswer(id: string, value: string | string[]) {
    if (!form) return;
    updateForm({ ...form, screeningAnswers: { ...readScreeningAnswers(form, questions), [id]: value } });
  }

  function toggleSector(s: string) {
    if (!form) return;
    updateForm({ ...form, sectors: form.sectors.includes(s) ? form.sectors.filter((x) => x !== s) : [...form.sectors, s] });
  }

  function toggleSkill(category: string, skill: string) {
    if (!form) return;
    const current = form.skills[category] ?? [];
    const next = current.includes(skill) ? current.filter((x) => x !== skill) : [...current, skill];
    updateForm({ ...form, skills: { ...form.skills, [category]: next } });
  }

  async function goTo(next: number) {
    await flush(step);
    setDir(next >= step ? 1 : -1);
    setStep(next);
  }

  async function saveAndExit() {
    await flush(step);
    toast.add({ title: "Draft saved. Continue any time from My Applications." });
    router.push("/applicant/applications");
  }

  // Lead 2026-12-29, follow the job: only the CV / photo / ID this job lists are required (none if it lists none).
  const NEEDED = docsForJob(job.requiredDocuments).reusable;
  const reusable = NEEDED.map((d) => ({ ...d, doc: findReusableDoc(store.documents, d.name) })).filter((d) => d.doc);
  // A file that is on its way or already sent for checking is not "missing", but it is not accepted
  // evidence either: the final submit stays closed (see applicationSubmitAvailable) until the server can say so.
  const uploads = useUploadSlotStates();
  const sentOrBusy = (slot: UploadSlot) => ["validating", "requesting", "uploading", "finishing", "checking", "in-review"].includes(uploads[slot].kind);
  const missingDocs = NEEDED.filter((d) => !reusable.some((r) => r.name === d.name) && !sentOrBusy(d.docType as UploadSlot));
  // Still sending. A file that has arrived and is waiting for its virus check does NOT hold the applicant up:
  // the server accepts it and keeps the file locked until the check passes. Only an upload still on its way waits.
  const stillChecking = NEEDED.filter((d) => !reusable.some((r) => r.name === d.name) && ["validating", "requesting", "uploading", "finishing"].includes(uploads[d.docType as UploadSlot].kind));
  const checking = stillChecking.length > 0;
  const [sendWhenChecked, setSendWhenChecked] = useState(false);
  const [sending, setSending] = useState(false);
  const submitClosed = !applicationSubmitAvailable();

  /** Continue: stay put and flag any field that already shows itself as invalid (e.g. a wrong phone number). */
  function onContinue() {
    if (mainRef.current?.querySelector('[aria-invalid="true"]')) {
      flag();
      return;
    }
    void goTo(nextStep(step));
  }

  /** From a warning line: jump to the step that holds the problem, then flag it there. */
  async function fixAt(target: number) {
    setTried(true);
    await goTo(target);
    flag();
  }

  async function onSubmit() {
    if (!applicationId || !form) return;
    // Truthful gate: no submit (and no success screen) until server-backed evidence and atomic submission exist.
    if (!applicationSubmitAvailable()) return;
    if (!ack || missingDocs.length > 0 || missingRequired(form, questions).length > 0 || test.missing.length > 0) {
      setSendWhenChecked(false);
      setTried(true);
      flag();
      return;
    }
    if (sending) return;
    if (checking) {
      // Everything else is ready: send by itself the moment the document check finishes.
      setSendWhenChecked(true);
      return;
    }
    setSendWhenChecked(false);
    setSending(true);
    try {
      await sendNow();
    } finally {
      setSending(false);
    }
  }

  async function sendNow() {
    if (!applicationId) return;
    // One submit: the test attempt goes first (tagged with this application), then the application itself.
    // Live: the test is sent before the application exists (filed under it when the application is sent). A test this
    // person already sent (for this or another job) counts and is not sent again.
    if (test.form && !test.alreadySent) {
      try {
        const send = live ? (a: Parameters<typeof submitAttempt>[0]) => submitParticipant("applicant", { ...a, applicationId: undefined }) : submitAttempt;
        const sent = await send({
          formId: test.form.id,
          formVersion: test.form.version,
          takerId: store.profile.id,
          takerName: store.profile.fullName,
          takerType: "applicant",
          applicationId,
          vacancyId: job.id,
          startedAt: test.draft.startedAt ?? new Date().toISOString(),
          answers: test.answers,
          otherText: test.otherText,
        });
        test.update({ submittedAt: new Date().toISOString(), submissionId: sent.id });
      } catch (e) {
        toast.add({ title: "We couldn't send your test answers", description: `${errorMessage(e, "Beeliv didn't receive them.")} Your answers are saved on this device, so you can submit again.` });
        return;
      }
    }
    try {
    await withPreloader("submit-application", { role: job.role, company: job.company }, async () => {
      await flush(step);
      // "Use existing ✓": the stored CV / photo / ID file are attached to this
      // application rather than re-uploaded.
      for (const d of reusable) if (d.doc) await attachExistingDocument(d.doc.id, applicationId);
      // The server can be a few seconds behind this page on the document check. If it says a document
      // isn't checked yet, wait and try again (up to about 90 seconds) rather than telling the applicant it failed.
      for (let attempt = 0; ; attempt++) {
        try {
          await submitApplication(applicationId);
          break;
        } catch (e) {
          if (!(e instanceof LiveApplicationFailure && e.code === "documents_missing") || attempt >= 8) throw e;
          await new Promise((r) => window.setTimeout(r, 10_000));
        }
      }
    });
    } catch (e) {
      toast.add({ title: "Your application wasn't sent", description: liveMessage(e) });
      return;
    }
    if (form) void fillProfileFromApplication(form).catch(() => undefined);
    setSubmitted(true);
    window.scrollTo(0, 0);
  }

  // "Send when checked": once every document has finished its check, send the application by itself.
  const submitRef = useRef(onSubmit);
  useEffect(() => {
    submitRef.current = onSubmit;
  });
  useEffect(() => {
    if (sendWhenChecked && !checking) void submitRef.current();
  }, [sendWhenChecked, checking]);

  /* ---------------------------------------------------------------- render */

  if (submitted && applicationId) return <ApplySuccess job={job} applicationId={applicationId} phone={phone === true} />;
  if (init.kind === "blocked") return <ApplyBlocked job={job} reason={init.reason} applicationId={init.applicationId} phone={phone === true} />;
  if (init.kind === "error")
    return (
      <div className={`${CARD} mx-auto my-10 max-w-lg p-6 text-center`} role="alert">
        <p className="text-[17px] font-semibold text-(--ap-ink)">We couldn&apos;t open this application</p>
        <p className="mt-2 text-[15px] text-(--ap-ink-2)">{init.message}</p>
        <Link href="/applicant/jobs" className={`${LINK_CLS} mt-4 inline-block`}>
          Back to jobs
        </Link>
      </div>
    );
  if (init.kind === "loading" || !form || !personal || !applicationId) return <ApplySkeleton />;

  const total = shown.length;
  const pos = Math.max(shown.indexOf(step), 0);
  const isLast = pos === total - 1;
  const missing = missingRequired(form, questions);
  const canSubmit = !submitClosed && !checking && !sending && ack && missing.length === 0 && missingDocs.length === 0 && test.missing.length === 0;
  // A step is ticked only when it is filled in (passing it is not enough): personal, experience, skills, documents, screening.
  const stepDone = [
    Boolean(form.fullName && form.phone && form.email),
    Boolean(form.yearsExperience && form.availability),
    Object.values(form.skills).flat().length > 0,
    missingDocs.length === 0,
    missing.length === 0 && test.missing.length === 0,
  ];
  const missingDocsLabel = joinWords(missingDocs.map((d) => d.short));
  const sidePct = Math.max(Math.round((pos / total) * 100), 8);
  const stepPct = Math.round(((pos + 1) / total) * 100);
  const checkingLabel = joinWords(stillChecking.map((d) => d.short));
  const savedText = saving ? "Saving…" : `Saved ${savedLabel.charAt(0).toLowerCase()}${savedLabel.slice(1)}`;
  const description = step === 4 ? `${job.company} asked these questions for this role.` : APPLY_STEP_DESCRIPTIONS[step];
  const reusedLabel = reusable.map((d) => d.short).join(", ");

  const saved = (
    <span className="inline-flex items-center gap-1.5 text-[13px] whitespace-nowrap text-(--ap-muted)" aria-live="polite">
      <CloudUpload className="size-[15px] shrink-0 text-(--ax-olive)" strokeWidth={STROKE} aria-hidden="true" />
      <span>{savedText}</span>
    </span>
  );

  const warn = phone
    ? "mt-3 flex items-start gap-2.5 rounded-2xl bg-[#fff4d6] px-3.5 py-3 text-[14px] leading-[1.4] text-[#5c3d00]"
    : "mt-5 flex items-start gap-2 rounded-xl bg-(--ap-warn-bg) px-3.5 py-3 text-[14px] leading-snug text-(--ap-warn)";
  // What is still missing, in plain words, shown above the sticky Submit on phones.
  const submitHint = isLast && submitClosed ? "Sending isn't open yet. Your draft is saved." : isLast && sending ? "Sending your application…" : isLast && checking && sendWhenChecked ? "We'll send it as soon as your documents have arrived." : isLast && !canSubmit ? (missingDocs.length ? `Upload your ${missingDocsLabel} to submit.` : missing.length ? "Answer the required screening questions to submit." : test.missing.length ? "Answer every test question to submit." : !ack ? "Tick the confirmation to submit." : checking ? `Sending your ${checkingLabel}.` : "Tick the confirmation to submit.") : undefined;

  // The current step's fields and any "still missing" notes: shared by the desktop layout and the phone layout below.
  const stepArea = (
    <>
          <div key={step} className={dir > 0 ? "ap-step-fwd" : "ap-step-back"}>
            {step === 0 && (phone ? <PtStepPersonal form={form} set={set} personal={personal} setPersonal={setPersonal} /> : <StepPersonal form={form} set={set} personal={personal} setPersonal={setPersonal} />)}
            {step === 1 && (phone ? <PtStepExperience form={form} set={set} toggleSector={toggleSector} /> : <StepExperience form={form} set={set} toggleSector={toggleSector} />)}
            {step === 2 && (phone ? <PtStepSkills form={form} toggleSkill={toggleSkill} needed={job.skills} /> : <StepSkills form={form} toggleSkill={toggleSkill} />)}
            {step === 3 && <StepDocuments applicationId={applicationId} required={job.requiredDocuments} form={form} set={set} showErrors={tried} phone={phone === true} />}
            {step === 4 && (
              <>
                <StepScreening questions={questions} answers={readScreeningAnswers(form, questions)} onAnswer={setScreeningAnswer} missing={tried ? missing : []} phone={phone === true} />
                <StepTest test={test} showErrors={tried} phone={phone === true} />
              </>
            )}
            {step === 5 && (
              <StepReview
                form={form}
                questions={questions}
                test={test}
                ack={ack}
                setAck={setAck}
                showErrors={tried}
                onEdit={(s) => void goTo(s)}
                stepDone={stepDone}
                showScreening={hasScreening}
                phone={phone === true}
                summary={{
                  name: form.fullName,
                  phone: form.phone,
                  email: form.email,
                  // personal.state is now state of ORIGIN, not residence — don't present it as the applicant's location.
                  location: locationFrom(personal.address, ""),
                  reusedDocs: reusedLabel ? reusedLabel.charAt(0).toUpperCase() + reusedLabel.slice(1) : "",
                  company: job.company,
                }}
              />
            )}
          </div>

          {isLast && missing.length > 0 ? (
            <p data-ap-invalid={tried ? true : undefined} className={warn} role="status">
              <CircleAlert className="mt-px size-4.5 shrink-0" strokeWidth={STROKE} aria-hidden="true" />
              <span>
                Answer screening question{missing.length > 1 ? "s" : ""} {joinAnd(missing)} before submitting.{" "}
                <button type="button" className={`${LINK_CLS} !min-h-0`} onClick={() => void fixAt(4)}>
                  Go to question
                </button>
              </span>
            </p>
          ) : null}

          {isLast && test.missing.length > 0 ? (
            <p data-ap-invalid={tried ? true : undefined} className={warn} role="status">
              <CircleAlert className="mt-px size-4.5 shrink-0" strokeWidth={STROKE} aria-hidden="true" />
              <span>
                Answer test question{test.missing.length > 1 ? "s" : ""} {joinAnd(test.missing)} before submitting.{" "}
                <button type="button" className={`${LINK_CLS} !min-h-0`} onClick={() => void fixAt(4)}>
                  Go to the test
                </button>
              </span>
            </p>
          ) : null}

          {isLast && missingDocs.length > 0 ? (
            <p data-ap-invalid={tried ? true : undefined} className={warn} role="status">
              <CircleAlert className="mt-px size-4.5 shrink-0" strokeWidth={STROKE} aria-hidden="true" />
              <span>
                Upload your {missingDocsLabel} before submitting.{" "}
                <button type="button" className={`${LINK_CLS} !min-h-0`} onClick={() => void fixAt(3)}>
                  Go to documents
                </button>
              </span>
            </p>
          ) : null}

          {isLast && checking && !submitClosed && missingDocs.length === 0 ? (
            <div role="status" className="mt-5 flex items-start gap-3 rounded-xl border border-(--ap-line) bg-(--ap-tint) px-4 py-3.5 text-[14px] leading-snug text-(--ap-ink-2)">
              <span className="mt-1 size-3 shrink-0 animate-spin rounded-full border-2 border-(--ap-violet) border-t-transparent" aria-hidden="true" />
              <span>
                <b className="block text-(--ap-ink)">Sending your {checkingLabel}</b>
                {sendWhenChecked ? "We'll send your application as soon as it has arrived. Keep this page open." : "Keep this page open. You can press Submit now and we'll send it once the upload is done."}
              </span>
            </div>
          ) : null}

          {isLast && submitClosed ? (
            <div role="status" className="mt-5 flex items-start gap-3 rounded-xl border border-(--ap-line) bg-(--ap-tint) px-4 py-3.5 text-[14px] leading-snug text-(--ap-ink-2)">
              <CircleAlert className="mt-px size-4.5 shrink-0 text-(--ap-violet)" strokeWidth={STROKE} aria-hidden="true" />
              <span>
                <b className="block text-(--ap-ink)">Sending isn&apos;t open yet</b>
                Your answers are kept as a draft on this device. An application can only be sent once your CV, passport photo and valid ID have been received and checked, and that isn&apos;t switched on yet.
              </span>
            </div>
          ) : null}

    </>
  );

  // Phones: the design sheet's apply screens (PT_Apply, PT_ApplyExp...): back + step title + "role · company" + Save,
  // a thin bar, "Step N of M" with the save state, the step's own fields, and a Back / Continue footer.
  // Same steps, data and saving as desktop (only the steps this job needs are counted).
  if (phone) {
    return (
      <div className="pt pt-apply">
        <div className="pt-top" style={{ gap: 10 }}>
          <button type="button" className="pt-rb" aria-label={pos > 0 ? "Back to the previous step" : "Back to the job"} onClick={() => (pos > 0 ? void goTo(prevStep(step)) : router.push(`/applicant/jobs/${job.id}`))}>{PtIcon.back()}</button>
          <span className="min-w-0 flex-1 text-center">
            <h1 id="ap-step-title" className="m-0 truncate text-[15.5px] font-bold">{APPLY_STEPS[step]}</h1>
            <span className="block truncate text-[12.5px] text-[#7a7280]">{job.role} · {job.company}</span>
          </span>
          <button type="button" onClick={() => void saveAndExit()} className="flex-none px-1 text-[14px] whitespace-nowrap font-bold text-(--pt-violet)">Save &amp; exit</button>
        </div>
        <div className="h-[3px] bg-[#ece6ee]" role="progressbar" aria-label="Application progress" aria-valuenow={stepPct} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-[3px] bg-(--pt-violet) transition-[width] duration-500" style={{ width: `${stepPct}%` }} />
        </div>
        <section ref={mainRef} className="pt-body" style={{ gap: 14, paddingTop: 14, paddingBottom: 130 }} aria-labelledby="ap-step-title">
          <div className="flex justify-between text-[13px] text-[#7a7280]">
            <b className="text-(--pt-violet)">Step {pos + 1} of {total}</b>
            <span aria-live="polite">{savedText}</span>
          </div>
          <p className="m-0 -mt-1 text-[15.5px] leading-[1.45] text-(--pt-ink-2)">{description}</p>
          {stepArea}
        </section>
        <div className="pt-foot">
          {isLast && submitHint ? <p className="m-0 mb-2 text-center text-[13px] text-(--pt-muted)" role="status">{submitHint}</p> : null}
          <div className="flex gap-2.5">
            {pos > 0 ? <button type="button" className="pt-gbtn h-12! flex-none rounded-3xl! px-[22px]! text-[15px]!" onClick={() => void goTo(prevStep(step))}>Back</button> : null}
            {isLast ? (
              <button type="button" className={`pt-pbtn flex-1 ${canSubmit ? "" : "opacity-60"}`} aria-disabled={!canSubmit || undefined} onClick={() => void onSubmit()}>Submit application</button>
            ) : (
              <button type="button" className="pt-pbtn flex-1" onClick={onContinue}>Continue</button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="ax-root ax-apply">
      {/* Phone: back arrow + step title, thin progress bar, and the save state */}
      <BackHeader
        className="-mx-[18px] -mt-1.5 max-[380px]:-mx-3.5"
        title={APPLY_STEPS[step]}
        titleAs="h1"
        backLabel={pos > 0 ? "Back to the previous step" : "Back to the job"}
        onBack={() => (pos > 0 ? void goTo(prevStep(step)) : router.push(`/applicant/jobs/${job.id}`))}
        right={
          <button type="button" onClick={() => void saveAndExit()} className="ax-link min-h-11 px-2 no-underline">
            Save &amp; exit
          </button>
        }
      >
        <div className="ap-bar !h-[3px] !rounded-none" role="progressbar" aria-label="Application progress" aria-valuenow={stepPct} aria-valuemin={0} aria-valuemax={100}>
          <i className="!rounded-none transition-[width] duration-500" style={{ width: `${stepPct}%` }} />
        </div>
      </BackHeader>
      <div className="flex items-center justify-between gap-3 pt-3 text-[13px] text-(--ap-muted) min-[768px]:hidden">
        <span className="whitespace-nowrap">
          Step {pos + 1} of {total}
        </span>
        {saved}
      </div>

      {/* Desktop / tablet: crumb */}
      <Link href={`/applicant/jobs/${job.id}`} className={`ax-link mt-1 mb-3 hidden min-h-9 items-center gap-1 no-underline max-[767px]:hidden min-[768px]:inline-flex ${FOCUS}`}>
        <ChevronLeft className="size-4" strokeWidth={1.8} aria-hidden="true" />
        {job.role}
      </Link>

      {/* Tablet strip (768 to 1040): step count + thin bar, no card */}
      <div className="mb-4 hidden min-[768px]:block min-[1041px]:hidden">
        <div className="flex items-baseline justify-between gap-3 text-[14px]">
          <b>
            Step {pos + 1} of {total}
          </b>
          {saved}
        </div>
        <div className="ap-bar mt-2" role="progressbar" aria-label="Application progress" aria-valuenow={stepPct} aria-valuemin={0} aria-valuemax={100}>
          <i className="transition-[width] duration-500" style={{ width: `${stepPct}%` }} />
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 min-[1041px]:grid-cols-[250px_minmax(0,1fr)]">
        {/* Desktop stepper */}
        <aside className="ax-box sticky top-[88px] hidden p-5 min-[1041px]:block" aria-label="Application steps">
          <div className="mb-2 flex items-center gap-3 border-b border-(--ap-line-2) pb-4">
            <JobThumb image={job.image} department={job.department} size={44} radius={10} />
            <div className="min-w-0">
              <b className="block text-[14.5px] leading-snug">{job.role}</b>
              <span className="text-[13px] text-(--ap-muted)">
                {job.company} · {job.location}
              </span>
            </div>
          </div>
          <ol className="m-0 flex list-none flex-col p-0">
            {shown.map((i, n) => {
              const label = APPLY_STEPS[i];
              const done = n < pos && stepDone[i] !== false;
              const current = i === step;
              return (
                <li key={label}>
                  <button
                    type="button"
                    onClick={() => void goTo(i)}
                    aria-current={current ? "step" : undefined}
                    className={`flex min-h-11 w-full items-center gap-3 rounded-[10px] border-0 px-2.5 py-2 text-left text-[14px] ${FOCUS} ${
                      current ? "bg-(--ap-tint) font-semibold text-(--ap-violet)" : done ? "text-(--ap-ink-2) hover:bg-(--ap-tint)" : "text-(--ap-muted) hover:bg-(--ap-tint)"
                    }`}
                  >
                    <span
                      className={`flex size-6 shrink-0 items-center justify-center rounded-full border text-[12px] font-semibold ${
                        done ? "border-(--ap-violet) bg-(--ap-violet) text-white" : current ? "border-(--ap-violet) text-(--ap-violet)" : "border-[#d8cdb6]"
                      }`}
                    >
                      {done ? <Check className="size-3.5" strokeWidth={2.4} aria-hidden="true" /> : n + 1}
                    </span>
                    {label}
                    {done ? <span className="sr-only"> (completed)</span> : null}
                  </button>
                </li>
              );
            })}
          </ol>
          <div className="ap-bar mt-4" role="progressbar" aria-label="Application progress" aria-valuenow={sidePct} aria-valuemin={0} aria-valuemax={100}>
            <i className="transition-[width] duration-700" style={{ width: `${sidePct}%` }} />
          </div>
          <div className="mt-3">{saved}</div>
        </aside>

        {/* Main: plain on phones, one hairline box from tablet up */}
        <section ref={mainRef} className="pt-4 min-[768px]:rounded-[14px] min-[768px]:border min-[768px]:border-(--ap-line) min-[768px]:bg-(--ax-surface) min-[768px]:p-6 min-[768px]:pt-6" aria-labelledby="ap-step-title">
          <h1 id="ap-step-title" className="ap-serif text-[30px] max-[767px]:hidden">
            {APPLY_STEPS[step]}
          </h1>
          <p className="mb-5 text-[16px] leading-snug text-(--ap-ink-2) min-[768px]:mt-1.5 min-[768px]:text-[15px] min-[768px]:text-(--ap-muted)">{description}</p>

          {stepArea}

          {/* Desktop / tablet footer */}
          <div className="mt-7 hidden items-center gap-2.5 border-t border-(--ap-line-2) pt-5 min-[768px]:flex">
            {pos > 0 ? (
              <button type="button" onClick={() => void goTo(prevStep(step))} className={`${BTN} ap-btn-s ${FOCUS}`}>
                <ChevronLeft className="size-4" strokeWidth={STROKE} aria-hidden="true" />
                Back
              </button>
            ) : null}
            <span className="flex-1" />
            <button type="button" onClick={() => void saveAndExit()} className={`${BTN} ap-btn-s ${FOCUS}`}>
              Save &amp; exit
            </button>
            {isLast ? (
              <button type="button" onClick={() => void onSubmit()} aria-describedby={!canSubmit ? "ap-submit-hint" : undefined} aria-disabled={!canSubmit || undefined} className={`${BTN} ap-btn-hero ${canSubmit ? "ap-btn-p" : "bg-[#d9d2c3] text-[#7d7566]"} ${FOCUS}`}>
                <Check className="size-4" strokeWidth={2} aria-hidden="true" />
                Submit application
              </button>
            ) : (
              <button type="button" onClick={onContinue} className={`${BTN} ap-btn-p ap-btn-hero ${FOCUS}`}>
                Continue
              </button>
            )}
          </div>
          {isLast && !canSubmit ? (
            <span id="ap-submit-hint" className="sr-only">
              {submitClosed ? "Sending applications isn't open yet. Your draft is saved. " : ""}
              {missingDocs.length ? `Upload your ${missingDocsLabel}. ` : ""}
              {checking ? `Sending your ${checkingLabel}. ` : ""}
              {missing.length ? "Answer the required screening questions and tick the confirmation to submit." : !ack ? "Tick the confirmation to submit." : ""}
            </span>
          ) : null}
        </section>
      </div>

      {/* Phone: sticky Continue / Submit. Submit looks disabled until everything is ready; pressing it still shows what is missing. */}
      {isLast ? (
        <StickyActionBar label="Submit application" icon={<Check className="size-5" strokeWidth={2} aria-hidden="true" />} onClick={() => void onSubmit()} softDisabled={!canSubmit} hint={submitHint} />
      ) : (
        <StickyActionBar label="Continue" onClick={onContinue} />
      )}
    </div>
  );
}

/** ["CV", "passport photo", "valid ID"] -> "CV, passport photo and valid ID". */
function joinWords(words: string[]): string {
  return words.length > 1 ? `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}` : (words[0] ?? "");
}

/** Layout-shaped placeholder while the mock store hydrates and the draft resolves. */
function ApplySkeleton() {
  const bar = "ap-shimmer rounded-lg";
  return (
    <>
    {/* Phones: the PT_Apply frame (Stage 3); desktop below is unchanged. */}
    <div className="min-[768px]:hidden"><PtApplySk /></div>
    <div className="ax-root ax-apply max-[767px]:hidden" aria-busy="true" aria-label="Loading your application">
      <div className={`${bar} mb-3 h-5 w-36`} />
      <div className="grid grid-cols-1 items-start gap-5 min-[1041px]:grid-cols-[260px_minmax(0,1fr)]">
        <div className={`${CARD} hidden h-[440px] p-6 min-[1041px]:block`}>
          <div className={`${bar} h-12`} />
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className={`${bar} mt-4 h-8`} />
          ))}
        </div>
        <div className={`${CARD} p-6`}>
          <div className={`${bar} h-7 w-16`} />
          <div className={`${bar} mt-3 h-9 w-2/3`} />
          <div className={`${bar} mt-3 h-5 w-1/2`} />
          <div className="mt-6 grid grid-cols-2 gap-4 max-[640px]:grid-cols-1">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className={`${bar} h-12`} />
            ))}
          </div>
        </div>
      </div>
    </div>
    </>
  );
}
