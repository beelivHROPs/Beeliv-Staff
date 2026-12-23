"use client";

/**
 * Interviews on phones (design sheet PT_Interviews; Admin phone list standard; lead 2026-12-23).
 * Serif title + bell, Upcoming | Past, the next interview as the purple card, then rows. Same data and actions as the
 * desktop page (InterviewsBody): Join (video, from 15 minutes before), Add to calendar, Before you join, Message HR
 * (sample only), Withdraw request, tests to take, past interviews. Desktop never renders this.
 */
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { toast } from "@/components/ui/toast";
import { sendCantMakeIt, useApplicantStore, useIsLiveApplicant, withdrawCantMakeIt } from "@/lib/applicant/service";
import { interviewView } from "@/lib/applicant/interview-state";
import { useInterviewRequests, type InterviewTimeRequest } from "@/lib/bridge/interview-requests";
import type { Interview } from "@/lib/applicant/types";
import { confirmAction } from "@/components/applicant/ConfirmDialog";
import { RotateCw } from "@/components/applicant/icons";
import { INTERVIEW_KIND_LABEL, downloadIcs, useNow } from "@/components/applicant/InterviewsBody";
import { MESSAGE_HR_REASONS } from "@/components/applicant/interviews/MessageHrSheet";
import { clockRange, dateBlock, sentStamp, startsIn, whenLabel } from "@/components/applicant/interviews/format";
import { fmtDay } from "@/components/applicant/applications/shared";
import { listPublishedFor } from "@/lib/forms/participant-store";
import { useParticipantForms } from "@/lib/forms/participant-live";
import { hasSent, sentVersion, subscribeOutbox } from "@/lib/forms/participant-outbox";
import { estimateMinutes, statusOf, useDraftsFor } from "@/components/applicant/tests/taker";
import { PtBell, PtChip, PtIcon } from "./kit";
import { PtSheet, PtSheetRow } from "./PtSheets";

const NO_REQUESTS: InterviewTimeRequest[] = [];
const TICK = <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10" /></svg>;
const CHAT = <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 5h14v10H9l-4 4z" /></svg>;
const LIST = <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 6h11M9 12h11M9 18h11" /><circle cx="4.5" cy="6" r="1" /><circle cx="4.5" cy="12" r="1" /><circle cx="4.5" cy="18" r="1" /></svg>;

export function PtInterviews() {
  const store = useApplicantStore();
  const live = useIsLiveApplicant();
  const preview = useInterviewRequests();
  const requests = live ? NO_REQUESTS : preview;
  const [tab, setTab] = useState<"up" | "done">("up");
  const scheduled = store.interviews.filter((v) => v.status === "scheduled").sort((a, b) => ((a.scheduledAt ?? "") < (b.scheduledAt ?? "") ? -1 : 1));
  const upcoming = [...scheduled.filter((v) => interviewView(v, requests).kind === "waiting"), ...scheduled.filter((v) => interviewView(v, requests).kind !== "waiting")];
  const completed = store.interviews.filter((v) => v.status === "completed").sort((a, b) => ((a.completedAt ?? "") > (b.completedAt ?? "") ? -1 : 1));
  const cancelled = store.interviews.filter((v) => v.status === "cancelled");
  const past = [...cancelled, ...completed];
  const hero = upcoming[0] ?? null;
  const later = upcoming.slice(1);

  return (
    <div className="pt">
      <div className="pt-top">
        <h1 className="pt-h1 min-w-0 flex-1">Interviews</h1>
        <PtBell />
      </div>
      <div className="pt-body">
        {upcoming.length + past.length === 0 ? (
          <div className="pt-card flex flex-col items-center gap-3 px-5 py-8 text-center">
            <span className="pt-ic">{PtIcon.cal(18)}</span>
            <b className="text-[16px]">No interviews yet</b>
            <span className="text-[14px] text-(--pt-muted)">When HR schedules an interview or assessment, the day, time and how to join will appear here.</span>
            <Link href="/applicant/applications" className="pt-pbtn mt-1">View my applications</Link>
          </div>
        ) : (
          <>
            <div className="pt-seg" role="group" aria-label="Interviews">
              <button type="button" aria-pressed={tab === "up"} onClick={() => setTab("up")}>Upcoming {upcoming.length}</button>
              <button type="button" aria-pressed={tab === "done"} onClick={() => setTab("done")}>Past {past.length}</button>
            </div>
            {tab === "up" ? (
              <>
                {hero ? <Next v={hero} requests={requests} live={live} /> : (
                  <div className="pt-card px-5 py-7 text-center">
                    <b className="block text-[16px]">Nothing coming up</b>
                    <span className="mt-1 block text-[14px] text-(--pt-muted)">When HR schedules your next interview or assessment, it will appear here.</span>
                  </div>
                )}
                {later.length ? (
                  <section aria-labelledby="pt-later-h" className="flex flex-col gap-2.5">
                    <h2 id="pt-later-h" className="pt-h2 px-1">Coming up</h2>
                    <div className="pt-card overflow-hidden">{later.map((v) => <LaterRow key={v.id} v={v} requests={requests} live={live} />)}</div>
                  </section>
                ) : null}
                <Tests live={live} />
              </>
            ) : past.length ? (
              <>
                <div className="pt-card overflow-hidden">{past.map((v) => <PastRow key={v.id} v={v} requests={requests} />)}</div>
                <p className="m-0 px-1 text-[13px] text-(--pt-muted)">Interview notes and scores stay with the Beeliv team.</p>
              </>
            ) : (
              <div className="pt-card px-5 py-7 text-center">
                <b className="block text-[16px]">Nothing in the past yet</b>
                <span className="mt-1 block text-[14px] text-(--pt-muted)">Completed and cancelled interviews are listed here.</span>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

/** Shared state + actions for one interview (Join window, calendar, Message HR, withdraw). */
function useInterview(v: Interview, requests: InterviewTimeRequest[]) {
  const view = interviewView(v, requests);
  const waiting = view.kind === "waiting";
  const now = useNow();
  const isVideo = /video/i.test(v.mode ?? "");
  const link = isVideo && v.meetingLink && /^https:\/\/\S+$/i.test(v.meetingLink) ? v.meetingLink : null;
  const start = v.scheduledAt ? new Date(v.scheduledAt).getTime() : null;
  const joinOpen = !waiting && !!link && start !== null && now !== null && now >= start - 15 * 60_000;
  const passed = start !== null && now !== null && start <= now;
  const addToCalendar = () => {
    if (!v.scheduledAt) return;
    downloadIcs(v);
    toast.add({ title: "Added to your calendar", description: "Open the downloaded file to save it in your calendar app.", type: "success" });
  };
  const askWithdraw = async () => {
    if (view.kind !== "waiting") return;
    const ok = await confirmAction({ tone: "caution", icon: RotateCw, title: "Withdraw your request?", description: "Your interview goes back to its original time, and HR is told.", confirmLabel: "Withdraw request", cancelLabel: "Keep my request" });
    if (!ok) return;
    withdrawCantMakeIt(view.request.id);
    toast.add({ title: "Request withdrawn", description: "Your interview is back at its original time. HR has been told.", type: "success" });
  };
  return { view, waiting, now, isVideo, link, joinOpen, passed, addToCalendar, askWithdraw };
}

/** The next interview: the design's purple card, then its details and actions as rows. */
function Next({ v, requests, live }: { v: Interview; requests: InterviewTimeRequest[]; live: boolean }) {
  const s = useInterview(v, requests);
  const [msg, setMsg] = useState(false);
  const [prep, setPrep] = useState(false);
  const date = v.scheduledAt ? dateBlock(v.scheduledAt) : null;
  const clock = v.scheduledAt ? clockRange(v.scheduledAt, v.durationMinutes) : null;
  const [role, company] = v.applicationLabel.split(" · ");
  const when = date && clock ? `${date.weekdayLong} ${date.day} ${date.month.slice(0, 3)} · ${clock.start}` : "Time to be confirmed";
  const sub = [company, v.place, v.withWhom, v.durationMinutes ? `about ${v.durationMinutes} minutes` : null].filter(Boolean).join(" · ");

  const btn = "relative mt-3.5 inline-flex h-11 items-center gap-1.5 rounded-[22px] bg-white px-5 text-[14.5px] font-bold text-(--pt-violet)! disabled:bg-white/20 disabled:text-white/70!";
  const action = s.waiting ? null : s.link ? (
    s.joinOpen ? <a href={s.link} target="_blank" rel="noopener noreferrer" className={btn}>Join interview</a> : <button type="button" disabled className={btn}>Join interview</button>
  ) : (
    <button type="button" onClick={s.addToCalendar} className={btn}>Add to calendar</button>
  );
  const note = s.waiting
    ? (s.isVideo ? "Join is not available while we find a new time." : null)
    : s.isVideo && s.link && !s.joinOpen ? "Join opens 15 minutes before the start time."
    : s.isVideo && !s.link ? "Your meeting link will appear here before the start." : null;

  return (
    <>
      <section aria-label={`${v.title}, ${v.applicationLabel}`} className="relative overflow-hidden rounded-[26px] bg-(--pt-violet) p-[18px] text-white shadow-[0_20px_36px_-20px_#35044a]">
        <span aria-hidden="true" className="absolute -top-[46px] -right-[46px] size-40 rounded-full border-[1.5px] border-[rgba(214,190,130,.55)]" />
        <span aria-hidden="true" className="absolute top-[26px] -right-2 size-[84px] rounded-full bg-[rgba(214,190,130,.14)]" />
        <span className={`relative flex items-center gap-[7px] text-[11.5px] font-bold tracking-[.08em] text-[#e9d7a6] uppercase ${s.waiting ? "line-through decoration-1" : ""}`}>
          {PtIcon.cal(14)}{when}
        </span>
        <span className="relative mt-2 flex flex-wrap items-center gap-2">
          <b className="pt-serif text-[22px] leading-[1.2]">{v.title} for {role}</b>
        </span>
        {sub ? <p className="relative m-0 mt-[5px] text-[14px] opacity-[.88]">{sub}</p> : null}
        <span className="relative mt-2 block text-[13px] font-bold text-[#e9d7a6]">
          {s.waiting ? "New time requested" : s.now !== null && v.scheduledAt ? startsIn(v.scheduledAt, s.now) : ""}
          {INTERVIEW_KIND_LABEL[v.kind] && INTERVIEW_KIND_LABEL[v.kind] !== v.title ? ` · ${INTERVIEW_KIND_LABEL[v.kind]}` : ""}
        </span>
        {action}
        {note ? <span className="relative mt-2 block text-[12.5px] text-white/75">{note}</span> : null}
      </section>

      {(() => {
        const rows = [];
        if (!s.waiting && v.prep?.length) rows.push(<Line key="prep" icon={TICK} title="Before you join" sub={`${v.prep.length} things to check`} onClick={() => setPrep(true)} />);
        if (!s.waiting && s.link) rows.push(<Line key="cal" icon={PtIcon.cal(18)} title="Add to calendar" sub={when} onClick={s.addToCalendar} />);
        if (s.view.kind === "rescheduled") rows.push(<Line key="new" icon={PtIcon.cal(18)} title="New time" sub={`Was ${whenLabel(s.view.request.scheduledAt, v.durationMinutes)}`} />);
        if (s.view.kind === "waiting") {
          rows.push(<Line key="msg" icon={CHAT} title="Your message" sub={`${s.view.request.reason} · sent ${sentStamp(s.view.request.requestedAt)}`} />);
          rows.push(<Line key="wd" icon={PtIcon.back(18)} title="Withdraw my request" sub="Your interview goes back to its original time" onClick={() => void s.askWithdraw()} />);
        }
        return rows.length ? <div className="pt-card overflow-hidden">{rows}</div> : null;
      })()}

      {s.waiting ? (
        <Note>HR has your message. They will send you a new time here. You do not need to do anything else.</Note>
      ) : s.passed ? null : live ? (
        <Note>Can&apos;t make it? Please contact the Beeliv team at least a day before.</Note>
      ) : (
        <Note>Can&apos;t make it? <button type="button" className="font-bold text-(--pt-violet)" onClick={() => setMsg(true)}>Message HR</button> at least a day before.</Note>
      )}

      {v.prep?.length ? (
        <PtSheet title="Before you join" open={prep} onClose={() => setPrep(false)}>
          <ul className="m-0 flex list-none flex-col gap-3 p-0 pb-2">
            {v.prep.map((p) => (
              <li key={p} className="flex items-start gap-3 text-[15px] leading-snug text-(--pt-ink-2)">
                <span className="mt-px flex size-6 flex-none items-center justify-center rounded-full bg-[#f6eefa] text-(--pt-violet)">{TICK}</span>
                {p}
              </li>
            ))}
          </ul>
        </PtSheet>
      ) : null}
      {!live ? <MessageSheet v={v} open={msg} onClose={() => setMsg(false)} /> : null}
    </>
  );
}

function Line({ icon, title, sub, onClick }: { icon: React.ReactNode; title: string; sub?: string; onClick?: () => void }) {
  const inner = (
    <>
      <span className="pt-ic">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="pt-nm">{title}</span>
        {sub ? <span className="pt-sub">{sub}</span> : null}
      </span>
      {onClick ? <span className="flex-none text-[#9a929c]">{PtIcon.chev(18)}</span> : null}
    </>
  );
  return onClick ? <button type="button" onClick={onClick} className="pt-row w-full border-x-0 border-b-0 bg-transparent text-left">{inner}</button> : <div className="pt-row">{inner}</div>;
}

function Note({ children }: { children: React.ReactNode }) {
  return (
    <p className="m-0 flex items-start gap-2.5 rounded-2xl bg-[#f6eefa] px-3.5 py-3 text-[13.5px] leading-[1.4] text-[#3f3a48]">
      <span className="flex-none text-(--pt-violet)">{CHAT}</span>
      <span>{children}</span>
    </p>
  );
}

/** "Can't make this time? Message HR" (sample mode): reason as option cards, optional note. It never changes the time. */
function MessageSheet({ v, open, onClose }: { v: Interview; open: boolean; onClose: () => void }) {
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [tried, setTried] = useState(false);
  const close = () => { setReason(""); setNote(""); setTried(false); onClose(); };
  const send = () => {
    setTried(true);
    if (!reason) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) return void toast.add({ title: "You appear to be offline", description: "Nothing was sent. Check your connection and try again.", type: "error" });
    const r = sendCantMakeIt(v, reason, note);
    if (r.ok) toast.add({ title: "Your request was sent", description: "HR has your message and will send you a new time here.", type: "success" });
    else toast.add({ title: r.reason === "duplicate" ? "You already asked for a new time" : r.reason === "passed" ? "This time has already passed" : "This request can't be sent", type: "error" });
    close();
  };
  return (
    <PtSheet title="Can't make this time?" open={open} onClose={close} foot={<button type="button" className="pt-pbtn" onClick={send}>Send to HR</button>}>
      <p className="m-0 pb-1 text-[14px] text-(--pt-muted)">This only tells HR. Your interview time stays the same until HR sends a new one.</p>
      <span className="pt-sheet-cap">Reason</span>
      <div role="radiogroup" aria-label="Reason" className="flex flex-col gap-2 pt-1.5">
        {MESSAGE_HR_REASONS.map((r) => (
          <label key={r} className={`pt-opt${reason === r ? " on" : ""}`}>
            <input type="radio" name={`pt-msg-${v.id}`} checked={reason === r} onChange={() => setReason(r)} />
            <span className="min-w-0 flex-1"><b>{r}</b></span>
          </label>
        ))}
      </div>
      {tried && !reason ? <span className="mt-2 block text-[13px] text-[#b4232f]">Choose a reason.</span> : null}
      <span className="pt-sheet-cap">Note (optional)</span>
      <textarea value={note} onChange={(e) => setNote(e.target.value.slice(0, 300))} rows={3} placeholder="Anything HR should know" className="mt-1.5 w-full resize-none rounded-xl border border-[#e6e0ea] bg-white p-3 text-base text-(--pt-ink) outline-none focus:border-(--pt-violet)" />
      <span className="block text-right text-[12px] text-(--pt-soft)">{note.length}/300</span>
    </PtSheet>
  );
}

/** A later interview: one row; tapping opens its details and actions in the phone sheet. */
function LaterRow({ v, requests, live }: { v: Interview; requests: InterviewTimeRequest[]; live: boolean }) {
  const s = useInterview(v, requests);
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState(false);
  const [role, company] = v.applicationLabel.split(" · ");
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="pt-row w-full border-x-0 border-b-0 bg-transparent text-left">
        <span className="pt-ic">{PtIcon.cal(18)}</span>
        <span className="min-w-0 flex-1">
          <span className="pt-nm">{v.title} · {role}</span>
          <span className="pt-sub">{v.scheduledAt ? whenLabel(v.scheduledAt, v.durationMinutes) : "Time to be confirmed"}</span>
        </span>
        {s.waiting ? <PtChip tone="wn">New time</PtChip> : s.now !== null && v.scheduledAt ? <PtChip tone="in">{startsIn(v.scheduledAt, s.now)}</PtChip> : null}
      </button>
      <PtSheet title={v.title} open={open} onClose={() => setOpen(false)}>
        <p className="m-0 pb-1 text-[14px] text-(--pt-muted)">{[role, company, v.mode, v.place, v.withWhom].filter(Boolean).join(" · ")}</p>
        {s.link ? (s.joinOpen ? <a href={s.link} target="_blank" rel="noopener noreferrer" className="pt-sheet-row">Join interview<span className="pt-sheet-sub">Opens the meeting</span></a> : <PtSheetRow title="Join interview" sub="Opens 15 minutes before the start time" />) : null}
        {!s.waiting ? <PtSheetRow title="Add to calendar" sub={v.scheduledAt ? whenLabel(v.scheduledAt, v.durationMinutes) : undefined} onClick={() => { setOpen(false); s.addToCalendar(); }} /> : null}
        {s.view.kind === "waiting" ? <PtSheetRow title="Withdraw my request" sub={`You asked: ${s.view.request.reason}`} onClick={() => { setOpen(false); void s.askWithdraw(); }} /> : s.passed ? null : live ? (
          <p className="m-0 py-3 text-[13.5px] text-(--pt-muted)">Can&apos;t make this time? Please contact the Beeliv team.</p>
        ) : (
          <PtSheetRow title="Can't make this time?" sub="Message HR" onClick={() => { setOpen(false); setMsg(true); }} />
        )}
      </PtSheet>
      {!live ? <MessageSheet v={v} open={msg} onClose={() => setMsg(false)} /> : null}
    </>
  );
}

function PastRow({ v, requests }: { v: Interview; requests: InterviewTimeRequest[] }) {
  const cancelled = v.status === "cancelled";
  const state = cancelled ? interviewView(v, requests) : null;
  const reason = state?.kind === "cancelled" ? state.request?.outcome?.publicReason?.trim() : "";
  const sub = cancelled ? (reason ? `Reason from Beeliv: ${reason}` : "We will contact you if another interview is needed") : [v.applicationLabel, v.completedAt ? fmtDay(v.completedAt) : null].filter(Boolean).join(" · ");
  return (
    <div className="pt-row">
      <span className="pt-ic">{PtIcon.cal(18)}</span>
      <span className="min-w-0 flex-1">
        <span className="pt-nm">{v.title} · {v.applicationLabel.split(" · ")[0]}</span>
        <span className="pt-sub">{sub}</span>
      </span>
      <PtChip tone={cancelled ? "mu" : "ok"}>{cancelled ? "Cancelled" : "Done"}</PtChip>
    </div>
  );
}

/** Tests Beeliv has asked for that are not yet sent (same source as the desktop "Tests to take"). */
function Tests({ live }: { live: boolean }) {
  const { profile } = useApplicantStore();
  const lp = useParticipantForms("applicant", live);
  useSyncExternalStore(subscribeOutbox, sentVersion, () => 0);
  const tests = live ? lp.forms : listPublishedFor("applicants");
  const drafts = useDraftsFor(profile.id, tests.map((t) => t.id));
  const open = tests.filter((t) => statusOf(drafts[t.id]) !== "submitted" && !lp.sent.includes(t.id) && !hasSent(profile.id, t.id));
  if (!lp.ready || open.length === 0) return null;
  return (
    <section aria-labelledby="pt-tests-h" className="flex flex-col gap-2.5">
      <h2 id="pt-tests-h" className="pt-h2 px-1">Tests</h2>
      <div className="pt-card overflow-hidden">
        {open.map((t) => {
          const started = statusOf(drafts[t.id]) === "in-progress";
          return (
            <Link key={t.id} href={`/applicant/tests/${t.id}`} className="pt-row">
              <span className="pt-ic">{LIST}</span>
              <span className="min-w-0 flex-1">
                <span className="pt-nm">{t.title}</span>
                <span className="pt-sub">{t.questions.length} {t.questions.length === 1 ? "question" : "questions"} · about {estimateMinutes(t)} minutes</span>
              </span>
              <PtChip tone="wn">{started ? "Started" : "To do"}</PtChip>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
