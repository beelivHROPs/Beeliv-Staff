"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, ChevronLeft, FileText } from "@/components/applicant/icons";
import { toast } from "@/components/ui/toast";
import { dayMonth, dueLabel } from "@/lib/staff/format";
import { useSOPs, useTraining } from "@/lib/staff/hooks";
import { completeTraining, startTraining } from "@/lib/staff/service";
import { BookOpen, CircleCheck } from "../icons";
import { ErrorPanel } from "../ErrorPanel";
import { ActionPill, Dot, Facts, PANEL, Panel, Sk, StateCard, confirmAction } from "../kit";
import { toEntries, type LearningEntry } from "./learning";
import { ReaderSkeleton, SopFullReader } from "./SopFullReader";
import { errorMessage } from "@/lib/shared/error-messages";
import { PhoneOr, PtStaffSopSk } from "@/components/talent-phone/PtStaffSkeletons";
import { PtBackTop, PtChip, PtIcon, useHidePtNav, useIsPhone } from "@/components/talent-phone/kit";

const BACK_HREF = "/staff/sops-training";

/** Route-level loading UI: the reader frame (SOPs open full screen). */
function SopDetailSkeletonDesk() {
  return <ReaderSkeleton />;
}

function Back() {
  return (
    <ActionPill href={BACK_HREF} variant="ghost" compact icon={ChevronLeft} arrow={false} className="-ml-2">
      SOPs &amp; Training
    </ActionPill>
  );
}

/**
 * /staff/sops-training/[id]. An assigned SOP opens in the full-screen reader (links shown in the
 * app). A training assignment keeps this simple detail page: purpose, progress and one action.
 */
export function SopDetailBody({ id }: { id: string }) {
  const sops = useSOPs();
  const training = useTraining();
  const phone = useIsPhone() === true;

  // SOP assignments (the ids the library also uses) go straight to the reader.
  if (sops.status === "ready" && sops.data?.some((s) => s.id === id)) return <SopFullReader id={id} />;

  if (sops.status === "loading" || training.status === "loading") return <TrainingSkeleton />;
  if (sops.status === "error" || training.status === "error") {
    return (
      <div className="mx-auto w-full max-w-[760px] pt-2">
        <h1 className="sr-only">SOPs &amp; Training</h1>
        <Back />
        <ErrorPanel
          title="We couldn't load this item"
          retry={() => {
            sops.retry();
            training.retry();
          }}
        />
      </div>
    );
  }

  const entries = toEntries(sops.data ?? [], training.data ?? []);
  const entry = entries.find((e) => e.id === id);
  if (!entry) {
    return (
      <div className="mx-auto w-full max-w-[760px] pt-2">
        <h1 className="sr-only">SOPs &amp; Training</h1>
        <Back />
        <StateCard
          icon={BookOpen}
          title="We can't find that item"
          text="It may have been archived or reassigned. Go back to see what is assigned to you."
          action={
            <ActionPill href={BACK_HREF} variant="purple" compact arrow={false} className="w-full justify-center">
              Back to the list
            </ActionPill>
          }
        />
      </div>
    );
  }
  if (entry.kind === "sop") return <SopFullReader id={id} />;
  if (phone) return <PtTraining entry={entry} />;

  const facts: [string, string][] = [
    ["Type", "Training"],
    ["Category", entry.category],
    ["Format", entry.meta],
    ...(entry.department ? ([["Department", entry.department]] as [string, string][]) : []),
    ["Assigned", dayMonth(entry.assignedAt) + " " + entry.assignedAt.slice(0, 4)],
  ];
  const tone = entry.status === "completed" ? "ok" : entry.status === "in-progress" ? "info" : "mute";
  const word = entry.status === "completed" ? "Completed" : entry.status === "in-progress" ? "In progress" : "Assigned";

  return (
    <div className="flex w-full max-w-[860px] flex-col gap-5 pt-2 pb-2">
      <Back />
      <header>
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <Dot tone={tone}>{word}</Dot>
          {entry.required ? <Dot tone="warn">Required</Dot> : null}
        </p>
        <h1 className="mt-2 text-[28px] leading-tight font-bold text-(--ap-ink)">{entry.title}</h1>
        <p className="mt-2 text-[16px] leading-relaxed text-(--ap-ink-2)">{entry.description}</p>
      </header>
      <ProgressPanel entry={entry} />
      <Panel title="About this training">
        <Facts rows={facts} />
      </Panel>
      <div id={MATERIAL_ID} tabIndex={-1} className={`${PANEL} flex items-center gap-3 p-4 text-[14px] text-(--ap-muted) focus:outline-none`}>
        <FileText className="size-5 shrink-0 text-(--ap-violet)" aria-hidden="true" />
        The training material opens here once Beeliv publishes it.
      </div>
    </div>
  );
}

/** The training material panel; "Continue training" brings it into view. */
const MATERIAL_ID = "training-material";

function TrainingSkeleton() {
  return <PhoneOr phone={<PtStaffSopSk />}><TrainingSkeletonDesk /></PhoneOr>;
}

function TrainingSkeletonDesk() {
  return (
    <div className="mx-auto flex w-full max-w-[760px] flex-col gap-5 pt-2" aria-busy="true" aria-label="Loading">
      <h1 className="sr-only">SOPs &amp; Training</h1>
      <Sk className="h-8 w-44 rounded-full" />
      <Sk className="h-[120px]" />
      <Sk className="h-[170px]" />
      <Sk className="h-[200px]" />
    </div>
  );
}

/** Progress plus the one action that fits the item's state. Whether it is allowed is the backend's call. */
function ProgressPanel({ entry }: { entry: LearningEntry }) {
  const [busy, setBusy] = useState(false);
  const done = entry.status === "completed";

  async function run(work: () => Promise<unknown>, success: string) {
    setBusy(true);
    try {
      await work();
      toast.add({ title: success, type: "success" });
    } catch (e) {
      toast.add({ title: "We couldn't save that", description: errorMessage(e), type: "error" });
    } finally {
      setBusy(false);
    }
  }

  async function complete() {
    const ok = await confirmAction({ tone: "neutral", title: `Mark "${entry.title}" as complete?`, confirmLabel: "Mark complete" });
    if (ok) await run(() => completeTraining(entry.id), "Training completed");
  }

  function continueTraining() {
    const el = document.getElementById(MATERIAL_ID);
    if (!el) return;
    el.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
    el.focus({ preventScroll: true });
  }

  return (
    <Panel title="Your progress" aside={<span className="text-[14px] font-semibold text-(--ap-muted) tabular-nums">{entry.progress}%</span>}>
      <div className="h-2 overflow-hidden rounded-full bg-(--ap-line-2)" role="progressbar" aria-label={`${entry.title} progress`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={entry.progress}>
        <div className="h-full rounded-full bg-(--ap-violet)" style={{ width: `${entry.progress}%` }} />
      </div>
      <p className="mt-2 text-[14px] text-(--ap-muted)">{entry.dueDate && !done ? dueLabel(entry.dueDate) : entry.dueDate ? "Completed" : "No due date"}</p>
      <div className="mt-5">
        {done ? (
          <p className="flex items-center gap-2 text-[16px] font-semibold text-(--ap-ok)">
            <CircleCheck className="size-5" aria-hidden="true" />
            Complete
          </p>
        ) : entry.status === "assigned" ? (
          <ActionPill variant="dark" icon={BookOpen} fit loading={busy} onClick={() => run(() => startTraining(entry.id), "Training started")} className="max-[767px]:w-full">
            Start training
          </ActionPill>
        ) : entry.progress >= 100 ? (
          <ActionPill variant="dark" icon={Check} fit loading={busy} onClick={complete} className="max-[767px]:w-full">
            Mark as complete
          </ActionPill>
        ) : (
          /* Below 100% the one action is to keep going: it takes you to the training material on this page. */
          <ActionPill variant="dark" icon={BookOpen} fit onClick={continueTraining} className="max-[767px]:w-full">
            Continue training
          </ActionPill>
        )}
      </div>
    </Panel>
  );
}

/** Phones: the shimmer on the new phone page's frame; desktop keeps the one above. */
export function SopDetailSkeleton() {
  return <PhoneOr phone={<PtStaffSopSk />}><SopDetailSkeletonDesk /></PhoneOr>;
}

/**
 * Phone training page (Stage 3, same frame as PT_Sop): violet material box on top, topic, title, who/when line,
 * status chip, about text, progress, and one bottom action when there is one (Start, or Mark as complete).
 */
function PtTraining({ entry }: { entry: LearningEntry }) {
  const [busy, setBusy] = useState(false);
  const done = entry.status === "completed";
  // No training material is published yet, so an item in progress can be marked complete from here (the backend decides).
  const action = done ? null : entry.status === "assigned" ? "start" : "complete";
  useHidePtNav(true);
  const chip = done ? <PtChip tone="ok">Completed</PtChip> : entry.status === "in-progress" ? <PtChip tone="in">In progress</PtChip> : <PtChip tone="mu">Assigned</PtChip>;

  async function run() {
    if (action === "complete" && !(await confirmAction({ tone: "neutral", title: `Mark "${entry.title}" as complete?`, confirmLabel: "Mark complete" }))) return;
    setBusy(true);
    try {
      if (action === "start") await startTraining(entry.id);
      else await completeTraining(entry.id);
      toast.add({ title: action === "start" ? "Training started" : "Training completed", type: "success" });
    } catch (e) {
      toast.add({ title: "We couldn't save that", description: errorMessage(e), type: "error" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="pt">
      <PtBackTop title="Training" href={BACK_HREF} />
      <div className="pt-body" style={{ gap: 14 }}>
        <div className="relative flex aspect-video min-h-[200px] flex-col items-center justify-center gap-3 rounded-[24px] bg-[#5a44bb] px-6 text-center text-white">
          <span className="flex size-16 items-center justify-center rounded-full bg-white/15">{PtIcon.doc(28)}</span>
          <span className="max-w-[240px] text-[14px] font-semibold text-white!">The training material opens here once Beeliv publishes it.</span>
          <span className="absolute top-3.5 left-3.5 rounded-[10px] bg-white/15 px-2.5 py-1 text-[12px] font-extrabold text-white!">{entry.meta}</span>
        </div>
        <div>
          <span className="text-[11.5px] font-extrabold tracking-[.08em] text-[#4f3aa8] uppercase">{entry.category}</span>
          <h1 className="mt-1 font-(family-name:--font-phone-serif)! text-[24px] leading-tight font-semibold">{entry.title}</h1>
          <p className="mt-1 text-[13.5px] text-[#625a64]">From Beeliv{entry.dueDate && !done ? ` · ${dueLabel(entry.dueDate)}` : ""}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {chip}
          {entry.required && !done ? <PtChip tone="wn">Required</PtChip> : null}
        </div>
        {entry.description ? (
          <section className="flex flex-col gap-1.5">
            <h2 className="pt-h2">About this training</h2>
            <p className="m-0 text-[15px] leading-normal text-[#3f3a48]">{entry.description}</p>
          </section>
        ) : null}
        <div className="pt-card px-4 py-3.5">
          <div className="flex items-center justify-between">
            <b className="text-[15px]">Your progress</b>
            <span className="text-[14px] font-bold text-[#4f3aa8] tabular-nums">{entry.progress}%</span>
          </div>
          <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-[#ece8f8]" role="progressbar" aria-label={`${entry.title} progress`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={entry.progress}>
            <div className="h-full rounded-full bg-[#4f3aa8]" style={{ width: `${entry.progress}%` }} />
          </div>
        </div>
      </div>
      <div className="pt-foot">
        {action ? (
          <button type="button" className="pt-pbtn" disabled={busy} onClick={() => void run()}>
            {busy ? "Saving..." : action === "start" ? "Start training" : "Mark as complete"}
          </button>
        ) : (
          <Link href={BACK_HREF} className="pt-pbtn">Back to SOPs &amp; training</Link>
        )}
      </div>
    </div>
  );
}
