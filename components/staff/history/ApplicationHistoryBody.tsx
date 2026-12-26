"use client";

import { Check } from "@/components/applicant/icons";
import { useEffect, useState } from "react";
import { ComingSoonScreen } from "@/components/shared/ComingSoonScreen";
import { blankForm, useApplicantStore } from "@/lib/applicant/service";
import { fromApplicationDto, listMine } from "@/lib/applicant/live-api";
import type { Application } from "@/lib/applicant/types";
import { staffMode } from "@/lib/staff/mode";
import { ErrorPanel } from "../ErrorPanel";
import { describeApplicationStatus } from "@/lib/applicant/status";
import { formatDate } from "@/lib/applicant/time";
import { APPLICATION_STAGES } from "@/lib/applicant/types";
import { History } from "../icons";
import { Dot, PANEL, StateCard } from "../kit";
import { PtBackTop, PtChip, PtIcon, useIsPhone, type PtTone } from "@/components/talent-phone/kit";
import { PtStaffListSk } from "@/components/talent-phone/PtStaffSkeletons";

const PT_TONE: Record<string, PtTone> = { ok: "ok", info: "in", warn: "wn", mute: "mu", rose: "ro" };
const TITLE = "Application history";

/**
 * Application history, inside the Staff account. The same person applied to
 * Beeliv before joining, so those applications are shown here (read-only)
 * instead of sending staff back to the Applicant dashboard, which is easy to
 * mistake for a second account. Drafts are left out: only applications that
 * were actually submitted.
 */
const TONE = { ok: "ok", info: "info", warn: "warn", mute: "mute", plum: "info", violet: "info", rose: "rose" } as const;

export function ApplicationHistoryBody() {
  return staffMode() === "live" ? <LiveHistory /> : <SampleHistory />;
}

function SampleHistory() {
  return <HistoryView applications={useApplicantStore().applications} />;
}

/** The person's own real applications (never the sample store). Someone who never applied sees the empty state. */
function LiveHistory() {
  const { profile } = useApplicantStore();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: number; items: Application[] | null; soon: boolean } | null>(null);
  useEffect(() => {
    let gone = false;
    void listMine(1, 50).then((r) => {
      if (gone) return;
      if (r.ok) setResult({ key: attempt, items: r.value.items.map((d) => fromApplicationDto(d, "", blankForm(profile))), soon: false });
      else if (r.error.code === "forbidden") setResult({ key: attempt, items: [], soon: false }); // staff who never had an applicant account
      else setResult({ key: attempt, items: null, soon: r.error.code === "unavailable" });
    });
    return () => {
      gone = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the profile only fills the unused form fields
  }, [attempt]);
  const phone = useIsPhone();
  if ((!result || result.key !== attempt) && phone) return <PtStaffListSk title={TITLE} rows={2} />;
  if (result && result.key === attempt && !result.items && phone && !result.soon) return <div className="pt"><PtBackTop title={TITLE} href="/staff/more" /><div className="pt-body"><ErrorPanel title="We couldn't load your application history" retry={() => setAttempt((a) => a + 1)} /></div></div>;
  if (!result || result.key !== attempt) return <div className="ap-shimmer h-[320px] rounded-2xl" role="status" aria-label="Loading your application history" />;
  if (result.items) return <HistoryView applications={result.items} />;
  return result.soon ? <ComingSoonScreen title="Application history" /> : <ErrorPanel title="We couldn't load your application history" retry={() => setAttempt((a) => a + 1)} />;
}

function HistoryView({ applications }: { applications: Application[] }) {
  const submitted = applications
    .filter((a) => a.lifecycle !== "draft" && a.submittedAt)
    .sort((a, b) => (b.submittedAt ?? "").localeCompare(a.submittedAt ?? ""));
  const phone = useIsPhone();

  if (phone) {
    return (
      <div className="pt">
        <PtBackTop title={TITLE} href="/staff/more" />
        <div className="pt-body" style={{ gap: 14 }}>
          <p className="px-1 text-[14px] leading-relaxed text-[#6f6878]">Applications you made to Beeliv before joining the team. A record only.</p>
          {submitted.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2.5 px-6 pt-12 pb-20 text-center">
              <span className="flex size-[72px] items-center justify-center rounded-[22px] bg-[#e6e0f6] text-[#4f3aa8]">{PtIcon.bag(32)}</span>
              <b className="text-[18px] text-[#1c1228]">No applications on record</b>
              <span className="text-[15px] text-[#625a64]">Applications you made before joining Beeliv show here.</span>
            </div>
          ) : (
            submitted.map((a) => {
              const st = describeApplicationStatus(a);
              const reached = APPLICATION_STAGES.map((name, i) => ({ name, at: a.stageDates[i] })).filter((x) => x.at);
              const tone = PT_TONE[TONE[st.tone as keyof typeof TONE] ?? "info"] ?? "in";
              return (
                <article key={a.id} className="pt-card overflow-hidden">
                  <div className="flex items-start gap-3 p-4">
                    <span className="flex size-11 flex-none items-center justify-center rounded-[14px] bg-[#f5ecd8] text-[#7a5d1e]">{PtIcon.bag(20)}</span>
                    <span className="min-w-0 flex-1">
                      <b className="block text-[16px] leading-snug text-[#1c1228]">{a.role}</b>
                      <span className="pt-sub block">{a.company} · {a.location}</span>
                      <span className="pt-sub block">Applied {formatDate(a.submittedAt as string)}</span>
                      <span className="mt-2 block"><PtChip tone={tone}>{st.label}</PtChip></span>
                    </span>
                  </div>
                  {reached.map((x) => (
                    <div key={x.name} className="pt-kv"><span>{x.name}</span><b>{formatDate(x.at as string)}</b></div>
                  ))}
                </article>
              );
            })
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="w-full pt-1 pb-2">
      <h1 className="text-[28px] leading-tight font-bold text-(--ap-ink) min-[768px]:text-[32px]">Application history</h1>
      <p className="mt-1 mb-5 text-[16px] text-(--ap-muted)">The applications you made to Beeliv before joining the team. This is a record only.</p>

      {submitted.length === 0 ? (
        <StateCard glass="applications" icon={History} title="No applications on record" text="Applications you made before joining Beeliv will appear here." />
      ) : (
        <ul className={`${PANEL} overflow-hidden min-[1000px]:grid min-[1000px]:grid-cols-2`}>
          {submitted.map((a) => {
            const st = describeApplicationStatus(a);
            const reached = APPLICATION_STAGES.map((name, i) => ({ name, at: a.stageDates[i] })).filter((s) => s.at);
            const tone = TONE[st.tone as keyof typeof TONE] ?? "info";
            return (
              <li key={a.id} className="border-t border-(--ap-line-2) p-5 first:border-t-0 min-[1000px]:[&:nth-child(2)]:border-t-0 min-[1000px]:even:border-l">
                <article>
                  <Dot tone={tone}>{st.label}</Dot>
                  <h2 className="mt-2 text-[18px] leading-snug font-bold wrap-anywhere text-(--ap-ink)">{a.role}</h2>
                  <p className="mt-0.5 text-[16px] text-(--ap-ink-2)">
                    {a.company} · {a.location}
                  </p>
                  <p className="mt-1.5 text-[15px] text-(--ap-muted)">
                    Applied {formatDate(a.submittedAt as string)} · {a.employmentType}
                  </p>

                  {reached.length ? (
                    <ol className="m-0 mt-4 flex list-none flex-col gap-2 border-t border-(--ap-line-2) p-0 pt-4" aria-label="Steps this application went through">
                      {reached.map((s) => (
                        <li key={s.name} className="flex items-center gap-2.5 text-[15px]">
                          <Check className="size-4 shrink-0 text-(--ap-ok)" aria-hidden="true" />
                          <span className="min-w-0 flex-1 text-(--ap-ink-2)">{s.name}</span>
                          <span className="shrink-0 text-[14px] text-(--ap-muted) tabular-nums">{formatDate(s.at as string)}</span>
                        </li>
                      ))}
                    </ol>
                  ) : null}
                </article>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
