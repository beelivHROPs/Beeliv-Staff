"use client";

/**
 * Staff "Forms": list, take and done screens, e.g. the Brunch Lane staff appraisal. Live: the published staff forms from the
 * database (lib/forms/participant-live.ts, docs/contracts/forms.sql); preview: the sample store.
 * It is a survey: no score, no right or wrong answers. The same take flow as the Applicant tests
 * (components/applicant/tests/TakeFlow), with name, department and email filled in from the signed-in staff profile.
 * The take screen itself is the shared Applicant flow, so its inner buttons keep the Applicant style.
 */
import { SENT_COLORS, SubmittedMark } from "@/components/applicant/apply/SubmittedMark";
import { useMemo } from "react";
import Link from "next/link";
import { ArrowRight, Check, FileCheck2 } from "@/components/applicant/icons";
import { useIsClient } from "@/components/applicant/motion";
import { getForm, listPublishedFor, useFormsVersion } from "@/lib/forms/participant-store";
import { estimateMinutes, statusOf, useDraft, useDraftsFor, type TakerStatus } from "@/components/applicant/tests/taker";
import { Column, TakeDone, TakeFlow, TakeSkeleton, type TakeAction } from "@/components/applicant/tests/TakeFlow";
import { useCurrentAssignment, useStaffProfile } from "@/lib/staff/hooks";
import { staffMode } from "@/lib/staff/mode";
import { useParticipantForms } from "@/lib/forms/participant-live";
import { SAMPLE_DEPARTMENTS } from "@/lib/forms/participant-store";
import type { AnswerValue } from "@/lib/forms/types";
import type { ParticipantForm } from "@/lib/forms/participant-store";
import { ActionPill, Dot, PANEL, Sk, StateCard } from "../kit";
import { PtBackTop, PtChip, PtIcon, useHidePtNav, useIsPhone } from "@/components/talent-phone/kit";
import { PtStaffListSk } from "@/components/talent-phone/PtStaffSkeletons";

/** Mock list of departments, the same sample list Admin uses (the real list comes from Beeliv, not yet supplied). */
const DEPARTMENTS = SAMPLE_DEPARTMENTS;

const WORD: Record<TakerStatus, { word: string; tone: "info" | "warn" | "ok"; action: string }> = {
  "not-started": { word: "Not started", tone: "info", action: "Start" },
  "in-progress": { word: "In progress", tone: "warn", action: "Continue" },
  submitted: { word: "Sent", tone: "ok", action: "View" },
};

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

/**
 * Forms for staff. Prototype: every published staff / client-staff form is shown, with the client's name on the row.
 * TBD: limit client forms to staff placed with that client once Admin can assign a form to people
 * (the mock Staff assignment is Kalina, not Brunch Lane, so filtering by client would hide the only sample form).
 */
function useStaffForms(): { forms: ParticipantForm[]; ready: boolean; sent: string[] } {
  useFormsVersion();
  const live = staffMode() === "live";
  const lp = useParticipantForms("staff", live);
  // New staff in onboarding have no forms yet (the appraisal fixture belongs to placed staff). Onboarding agreements live on Home.
  const onboarding = useStaffProfile().data?.accountStatus === "onboarding";
  if (live) return { forms: lp.forms, ready: lp.ready, sent: lp.sent };
  return { forms: onboarding ? [] : listPublishedFor("staff"), ready: true, sent: [] };
}

export function FormsListBody() {
  const { data: profile } = useStaffProfile();
  const isClient = useIsClient();
  const { forms, ready, sent } = useStaffForms();
  const drafts = useDraftsFor(profile?.id ?? "", forms.map((f) => f.id));
  const phone = useIsPhone();

  if (phone) {
    if (!isClient || !ready || !profile) return <PtStaffListSk title="Forms" rows={2} />;
    return <PtForms forms={forms} status={(id) => (sent.includes(id) ? "submitted" : statusOf(drafts[id]))} doneAt={(id) => drafts[id]?.submittedAt ?? null} />;
  }

  return (
    <div className="flex w-full flex-col gap-5 pt-2 pb-2">
      <header className="max-[767px]:sr-only">
        <h1 className="text-[32px] leading-tight font-bold text-(--ap-ink)">Forms</h1>
        <p className="mt-1 text-[15px] text-(--ap-muted)">Short forms from Beeliv. Most take under 10 minutes.</p>
      </header>
      {!isClient || !ready || !profile ? (
        <div aria-busy="true" aria-label="Loading your forms">
          <Sk className="h-[190px]" />
        </div>
      ) : forms.length === 0 ? (
        <StateCard icon={FileCheck2} title="No forms right now" text="When Beeliv or your outlet asks you to fill in a form, such as a staff survey, it will show up here." />
      ) : (
        <>
        {/* Desktop (prototype DK_SForms): To do and Done side by side. */}
        <DeskForms forms={forms} isDone={(id) => sent.includes(id) || statusOf(drafts[id]) === "submitted"} />
        <ul className={`${PANEL} overflow-hidden min-[1000px]:hidden`} aria-label="Your forms">
          {forms.map((f) => {
            const s = sent.includes(f.id) ? "submitted" : statusOf(drafts[f.id]);
            const w = WORD[s];
            return (
              <li key={f.id} className="border-t border-(--ap-line-2) p-4 first:border-t-0 min-[768px]:p-5 min-[1000px]:[&:nth-child(2)]:border-t-0 min-[1000px]:even:border-l">
                <div className="flex items-start gap-3.5">
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-(--ap-tint) text-(--ap-violet)">
                    <FileCheck2 className="size-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1 leading-snug">
                    <b className="block text-[17px] text-(--ap-ink)">{f.title}</b>
                    <span className="block text-[14px] text-(--ap-muted)">
                      {f.clientName ? `${f.clientName} · ` : ""}
                      {plural(f.questions.length, "question")} · about {plural(estimateMinutes(f), "minute")}
                    </span>
                    <span className="mt-1 block">
                      <Dot tone={w.tone}>{w.word}</Dot>
                    </span>
                  </div>
                </div>
                <ActionPill href={s === "submitted" ? `/staff/forms/${f.id}/done` : `/staff/forms/${f.id}`} variant={s === "submitted" ? "outline" : "dark"} compact className="mt-3.5 max-[767px]:w-full" ariaLabel={`${w.action}: ${f.title}`}>
                  {w.action}
                </ActionPill>
              </li>
            );
          })}
        </ul>
        </>
      )}
    </div>
  );
}

/** Phone list (artifact PT_Forms): one card, to-do rows first, sent rows after. */
function PtForms({ forms, status, doneAt }: { forms: ParticipantForm[]; status: (id: string) => TakerStatus; doneAt: (id: string) => string | null }) {
  const sorted = [...forms].sort((a, b) => Number(status(a.id) === "submitted") - Number(status(b.id) === "submitted"));
  return (
    <div className="pt">
      <PtBackTop title="Forms" href="/staff/more" />
      <div className="pt-body" style={{ gap: 14 }}>
        {forms.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2.5 px-6 pt-16 pb-20 text-center">
            <span className="flex size-[72px] items-center justify-center rounded-[22px] bg-[#f5ecd8] text-[#7a5d1e]">{PtIcon.pen(32)}</span>
            <b className="text-[18px] text-[#1c1228]">No forms right now</b>
            <span className="text-[15px] text-[#625a64]">When Beeliv or your outlet asks you to fill in a form, it shows here.</span>
          </div>
        ) : (
          <div className="pt-card overflow-hidden">
            {sorted.map((f) => {
              const s = status(f.id);
              const done = s === "submitted";
              return (
                <Link key={f.id} href={done ? `/staff/forms/${f.id}/done` : `/staff/forms/${f.id}`} className="pt-row">
                  <span className={`flex size-10 flex-none items-center justify-center rounded-[13px] ${done ? "bg-[#dcf1e4] text-[#1d6b3f]" : "bg-[#f5ecd8] text-[#7a5d1e]"}`}>
                    {done ? <Check className="size-5" aria-hidden="true" /> : PtIcon.pen(20)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="pt-nm">{f.title}</span>
                    <span className="pt-sub">{done ? (doneAt(f.id) ? `Done ${new Date(doneAt(f.id) as string).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}` : "Sent") : `About ${plural(estimateMinutes(f), "min")}`}</span>
                  </span>
                  {done ? <PtChip tone="ok">Sent</PtChip> : s === "in-progress" ? <PtChip tone="in">In progress</PtChip> : <PtChip tone="wn">To do</PtChip>}
                </Link>
              );
            })}
          </div>
        )}
        {forms.length > 0 ? <p className="m-0 px-1 text-[13px] leading-[1.45] text-(--pt-muted)">Tap a form to fill it in. You can stop and come back to it. Beeliv HR sees your answers once you send.</p> : null}
      </div>
    </div>
  );
}

/** Phone sent screen (artifact PT_FormDone): violet check disc, one line, Back to forms. */
function PtFormDone() {
  useHidePtNav(true);
  return (
    <div className="pt">
      <div className="flex flex-1 flex-col items-center justify-center gap-3 px-7 text-center">
        <SubmittedMark label="Form sent" colors={SENT_COLORS.violet} size={140} />
        <b className="ap-seq pt-serif mt-3.5 text-[26px] font-semibold text-[#1c1228]" style={{ ["--d" as string]: "700ms" } as React.CSSProperties}>Form sent</b>
        <span className="ap-seq text-[15px] text-[#625a64]" style={{ ["--d" as string]: "780ms" } as React.CSSProperties}>Thanks. Beeliv HR will check it and tell you if anything is missing.</span>
      </div>
      <div className="pt-foot">
        <Link href="/staff/forms" className="ap-seq pt-pbtn flex w-full items-center justify-center text-white!" style={{ ["--d" as string]: "880ms" } as React.CSSProperties}>Back to forms</Link>
      </div>
    </div>
  );
}

function DeskForms({ forms, isDone }: { forms: ParticipantForm[]; isDone: (id: string) => boolean }) {
  const todo = forms.filter((f) => !isDone(f.id));
  const done = forms.filter((f) => isDone(f.id));
  const head = (t: string, n: number) => (
    <h2 className="border-b border-(--ap-line-2) px-6 py-4 text-[17px] font-bold text-(--ap-ink)">
      {t} <span className="text-[13px] font-semibold text-(--ap-muted)">{n}</span>
    </h2>
  );
  return (
    <div className="hidden grid-cols-2 items-start gap-5 min-[1000px]:grid">
      <section aria-label="To do" className={`${PANEL} overflow-hidden`}>
        {head("To do", todo.length)}
        {todo.length === 0 ? (
          <p className="px-6 py-5 text-[15px] text-(--ap-muted)">Nothing to fill in right now.</p>
        ) : (
          <ul className="m-0 list-none p-0">
            {todo.map((f) => (
              <li key={f.id} className="flex items-center gap-4 border-t border-(--ap-line-2) px-6 py-4 first:border-t-0">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-[13px] bg-[#f8edc9] text-[#7a5d1e]">
                  <FileCheck2 className="size-5" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1 leading-snug">
                  <b className="block truncate text-[16px] text-(--ap-ink)">{f.title}</b>
                  <span className="text-[13.5px] text-(--ap-muted)">
                    {plural(f.questions.length, "question")} · about {plural(estimateMinutes(f), "minute")}
                  </span>
                </span>
                <Link href={`/staff/forms/${f.id}`} aria-label={`Start: ${f.title}`} className="inline-flex h-11 shrink-0 items-center gap-2.5 rounded-full bg-(--ap-violet) pr-1.5 pl-5 text-[15px] font-extrabold text-white!">
                  Start
                  <span className="flex size-8 items-center justify-center rounded-full bg-white/18">
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-label="Done" className={`${PANEL} overflow-hidden`}>
        {head("Done", done.length)}
        {done.length === 0 ? (
          <p className="px-6 py-5 text-[15px] text-(--ap-muted)">Forms you send show here.</p>
        ) : (
          <ul className="m-0 list-none p-0">
            {done.map((f) => (
              <li key={f.id}>
                <Link href={`/staff/forms/${f.id}/done`} className="flex items-center gap-4 border-t border-(--ap-line-2) px-6 py-4 hover:bg-(--ap-tint-soft)">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-[13px] bg-[#dcf1e4] text-[#1d6b3f]">
                    <Check className="size-5" aria-hidden="true" />
                  </span>
                  <b className="min-w-0 flex-1 truncate text-[16px] text-(--ap-ink)">{f.title}</b>
                  <Dot tone="ok">Sent</Dot>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export function FormTakeBody({ id }: { id: string }) {
  const { data: profile } = useStaffProfile();
  const assignment = useCurrentAssignment();
  const live = staffMode() === "live";
  const lp = useParticipantForms("staff", live);
  const form = live ? (lp.forms.find((f) => f.id === id) ?? null) : getForm(id);
  const fullName = profile ? `${profile.firstName} ${profile.lastName}` : "";
  const department = assignment.data?.department ?? "";
  const email = profile?.email ?? "";

  // Filled in from the staff profile; the person can still change them.
  const prefill = useMemo(() => {
    const out: Record<string, AnswerValue> = {};
    for (const q of form?.questions ?? []) {
      if (q.type === "email" && email) out[q.id] = email;
      else if (q.optionsSource === "departments" && department) out[q.id] = department;
      else if (q.type === "short" && /full name|^name$/i.test(q.prompt) && fullName) out[q.id] = fullName;
    }
    return out;
  }, [form, email, department, fullName]);

  if (!profile || assignment.status === "loading") return <TakeSkeleton />;
  return (
    <TakeFlow
      formId={id}
      takerId={profile.id}
      takerName={fullName}
      takerType="staff"
      backHref="/staff/forms"
      doneHref={`/staff/forms/${id}/done`}
      prefill={prefill}
      departments={live ? (department ? [department] : []) : DEPARTMENTS}
      renderAction={renderStaffAction}
    />
  );
}

/** Staff pills for the take flow: Previous = outline pill, Next / Send = hero pill with icon disc and arrow. 52px on phones, 48px on desktop, equal width. */
const STAFF_SIZE = "max-[767px]:h-[52px] max-[767px]:min-h-[52px] min-[768px]:h-12 min-[768px]:w-44 w-full justify-center text-center!";
function renderStaffAction(a: TakeAction) {
  if (a.kind === "back") {
    return (
      <ActionPill key="back" variant="outline" compact arrow={false} disabled={a.disabled} onClick={a.onClick} className={STAFF_SIZE}>
        {a.label}
      </ActionPill>
    );
  }
  return (
    <ActionPill key={a.kind} variant="purple" compact icon={a.kind === "send" ? FileCheck2 : Check} loading={a.busy} disabled={a.disabled && !a.busy} onClick={a.onClick} className={`${STAFF_SIZE} ${a.muted ? "opacity-60" : ""}`}>
      {a.label}
    </ActionPill>
  );
}

export function FormDoneBody({ id }: { id: string }) {
  const { data: profile } = useStaffProfile();
  const isClient = useIsClient();
  const { draft } = useDraft(profile?.id ?? "", id);
  const lp = useParticipantForms("staff", staffMode() === "live");
  const phone = useIsPhone();
  if (!isClient || !profile || !lp.ready) return <TakeSkeleton />;
  if (phone && (draft.submittedAt || lp.sent.includes(id))) return <PtFormDone />;

  if (!draft.submittedAt && !lp.sent.includes(id)) {
    return (
      <Column>
        <div className="mt-4">
          <StateCard
            icon={FileCheck2}
            title="This form has not been sent yet"
            text="Open it to carry on where you stopped."
            action={
              <ActionPill href={`/staff/forms/${id}`} variant="dark" compact className="w-full">
                Open the form
              </ActionPill>
            }
          />
        </div>
      </Column>
    );
  }

  return (
    <TakeDone
      title="Thank you, your answers have been sent"
      description="We have your answers safely."
      next={["Your answers go to the Beeliv team.", "Nothing else is needed from you for now."]}
      action={
        <ActionPill href="/staff/forms" variant="purple" fit icon={Check}>
          Back to my forms
        </ActionPill>
      }
    />
  );
}
