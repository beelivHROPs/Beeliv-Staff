"use client";

import Link from "next/link";

/**
 * Forms are occasional (a check-in or quiz Beeliv sends after someone has worked a while), so they have no menu item
 * (lead 2026-11-24, approved board). Instead:
 *   - FormPrompt: a centred pop-up when a form is waiting, at most once a day, never over a form or the check-in screen.
 *   - FormHomeCard: a small "1 form to complete" card on Home until it is sent.
 *   - CompletedForms: finished forms listed under Warnings & Records.
 * Live (real users): forms have no backend yet, so there are no forms and nothing shows. Never sample forms.
 */
import { Dialog } from "@base-ui/react/dialog";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { FileCheck2 } from "@/components/applicant/icons";
import { newsreader } from "@/components/applicant/fonts";
import { useIsClient } from "@/components/applicant/motion";
import { estimateMinutes, statusOf, useDraftsFor } from "@/components/applicant/tests/taker";
import { listPublishedFor, useFormsVersion, type ParticipantForm } from "@/lib/forms/participant-store";
import { staffMode } from "@/lib/staff/mode";
import { useParticipantForms } from "@/lib/forms/participant-live";
import { useStaffProfile } from "@/lib/staff/hooks";
import { ActionPill, Dot, PANEL } from "../kit";

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

/** Forms for this person, split into waiting (not sent yet) and done. Live: the database's published staff forms. */
export function useStaffFormQueue(): { ready: boolean; waiting: ParticipantForm[]; done: ParticipantForm[] } {
  useFormsVersion();
  const isClient = useIsClient();
  const { data: profile } = useStaffProfile();
  const live = staffMode() === "live";
  const lp = useParticipantForms("staff", live);
  // New staff in onboarding have no forms yet; onboarding steps live on Home.
  const forms = !isClient || !profile || profile.accountStatus === "onboarding" ? [] : live ? lp.forms : listPublishedFor("staff");
  const drafts = useDraftsFor(profile?.id ?? "", forms.map((f) => f.id));
  const isDone = (id: string) => lp.sent.includes(id) || statusOf(drafts[id]) === "submitted";
  const waiting = forms.filter((f) => !isDone(f.id));
  const done = forms.filter((f) => isDone(f.id));
  return { ready: isClient && !!profile && lp.ready, waiting, done };
}

const SEEN_KEY = "beeliv.staff.formPrompt";
const today = () => new Date().toISOString().slice(0, 10);
function seenToday(): boolean {
  try {
    return window.localStorage.getItem(SEEN_KEY) === today();
  } catch {
    return false;
  }
}
function markSeen() {
  try {
    window.localStorage.setItem(SEEN_KEY, today());
  } catch {
    /* private window: the pop-up may show again, which is harmless */
  }
}

/** Screens the pop-up never covers: a form being taken, check-in, setup and help. */
const QUIET = /^\/staff\/(forms|attendance|setup|help)(\/|$)/;

export function FormPrompt() {
  const pathname = usePathname();
  const { ready, waiting } = useStaffFormQueue();
  const [open, setOpen] = useState(false);
  const first = waiting[0];

  useEffect(() => {
    if (!ready || !first || QUIET.test(pathname) || seenToday()) return;
    const t = setTimeout(() => {
      markSeen();
      setOpen(true);
    }, 600); // let the page settle first
    return () => clearTimeout(t);
  }, [ready, first, pathname]);

  if (!first) return null;
  const many = waiting.length > 1;
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-[70] bg-[rgba(17,17,27,.42)] transition-opacity duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0" />
        {/* Prototype style (lead 2026-12-13: "a pop up or something better"): a bottom sheet on phones, a card in the middle on wider screens. */}
        <Dialog.Popup
          className={`applicant-shell staff-theme ${newsreader.variable} fixed z-[71] max-[767px]:font-(family-name:--font-phone-sans)! max-[767px]:[&_*]:font-(family-name:--font-phone-sans) bg-(--ap-surface,#fff) text-(--ap-ink) outline-none transition-[opacity,transform] duration-250 motion-reduce:transition-none max-[767px]:inset-x-0 max-[767px]:bottom-0 max-[767px]:rounded-t-[28px] max-[767px]:px-5 max-[767px]:pt-2.5 max-[767px]:pb-[calc(18px+env(safe-area-inset-bottom))] max-[767px]:shadow-[0_-20px_50px_rgba(20,10,40,.28)] max-[767px]:data-ending-style:translate-y-full max-[767px]:data-starting-style:translate-y-full min-[768px]:top-1/2 min-[768px]:left-1/2 min-[768px]:w-[420px] min-[768px]:-translate-x-1/2 min-[768px]:-translate-y-1/2 min-[768px]:rounded-[24px] min-[768px]:p-7 min-[768px]:shadow-[0_30px_70px_rgba(20,10,40,.35)] min-[768px]:data-ending-style:opacity-0 min-[768px]:data-starting-style:opacity-0`}
        >
          <span aria-hidden="true" className="mx-auto mb-4 block h-[5px] w-10 rounded-full bg-(--ap-line) min-[768px]:hidden" />
          <div className="flex items-start gap-3.5">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-[15px] bg-(--ap-tint) text-(--ap-violet)">
              <FileCheck2 className="size-6" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="m-0 text-[11.5px] font-extrabold tracking-[.08em] text-(--ap-violet) uppercase">{many ? `${waiting.length} forms to complete` : "Form to complete"}</p>
              <Dialog.Title className="ap-serif max-[767px]:font-(family-name:--font-phone-serif)! m-0 mt-1 text-[24px] leading-[1.15] font-semibold text-(--ap-ink)">{first.title}</Dialog.Title>
            </div>
          </div>
          <Dialog.Description className="m-0 mt-4 flex flex-wrap gap-2">
            <span className="inline-flex h-8 items-center rounded-full bg-(--ap-tint-soft,#f4f1fb) px-3 text-[13px] font-bold text-(--ap-ink-2)">About {plural(estimateMinutes(first), "minute")}</span>
            <span className="inline-flex h-8 items-center rounded-full bg-(--ap-tint-soft,#f4f1fb) px-3 text-[13px] font-bold text-(--ap-ink-2)">{plural(first.questions.length, "question")}</span>
          </Dialog.Description>
          <p className="m-0 mt-3 text-[14px] leading-snug text-(--ap-muted)">Your answers go to Beeliv HR. You can stop and come back to it.</p>
          <Link
            href={`/staff/forms/${first.id}`}
            onClick={() => setOpen(false)}
            className="mt-5 flex h-12 w-full items-center justify-center rounded-full bg-(--ap-violet) text-[16px] font-bold text-white shadow-[0_10px_22px_-12px_#2c1f6e] transition-transform active:scale-[.98]"
          >
            Start now
          </Link>
          <Dialog.Close className="mt-1.5 flex h-11 w-full items-center justify-center rounded-full text-[15px] font-bold text-(--ap-violet) hover:bg-(--ap-tint) focus-visible:ring-2 focus-visible:ring-(--ap-violet) focus-visible:outline-none">
            Later
          </Dialog.Close>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Home: stays until every waiting form is sent. */
export function FormHomeCard() {
  const { waiting } = useStaffFormQueue();
  const first = waiting[0];
  if (!first) return null;
  return (
    <>
    <section aria-label="Forms to complete" className="flex flex-wrap items-center gap-3.5 rounded-[22px] border border-[#ddd3f3] max-[767px]:hidden bg-[linear-gradient(135deg,#f3effc,#fff)] p-4 min-[768px]:p-5">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-(--ap-violet) text-white">
        <FileCheck2 className="size-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1 leading-snug">
        <b className="block text-[16px] text-(--ap-ink)">{plural(waiting.length, "form")} to complete</b>
        <span className="block truncate text-[14px] text-(--ap-muted)">{first.title}</span>
      </div>
      <ActionPill href={`/staff/forms/${first.id}`} icon={FileCheck2} compact fit className="max-[520px]:w-full" ariaLabel={`Start: ${first.title}`}>
        Start
      </ActionPill>
    </section>
    </>
  );
}

/** Warnings & Records: forms already sent. Nothing when there are none. */
export function CompletedForms() {
  const { done } = useStaffFormQueue();
  if (done.length === 0) return null;
  return (
    <section aria-labelledby="completed-forms" className={`${PANEL} p-4 min-[768px]:p-5`}>
      <h2 id="completed-forms" className="m-0 mb-2 text-[18px] font-bold text-(--ap-ink)">Completed forms</h2>
      <ul className="m-0 list-none p-0">
        {done.map((f) => (
          <li key={f.id} className="flex flex-wrap items-center gap-3 border-t border-(--ap-line-2) py-3 first:border-t-0">
            <div className="min-w-0 flex-1 leading-snug">
              <b className="block text-[15px] text-(--ap-ink)">{f.title}</b>
              <span className="text-[13px] text-(--ap-muted)">{plural(f.questions.length, "question")}</span>
            </div>
            <Dot tone="ok">Sent</Dot>
            <ActionPill href={`/staff/forms/${f.id}/done`} variant="outline" compact fit arrow={false} ariaLabel={`View: ${f.title}`}>
              View
            </ActionPill>
          </li>
        ))}
      </ul>
    </section>
  );
}
