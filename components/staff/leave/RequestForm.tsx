"use client";

import { useRef, useState } from "react";
import { Check, Plus, Upload, X } from "@/components/applicant/icons";
import { Field } from "@/components/applicant/apply/parts";
import { DatePicker } from "@/components/applicant/form-fields";
import { SelectMenu } from "@/components/applicant/SelectMenu";
import { FieldError, useFlagInvalid } from "@/components/applicant/form-feedback";
import { toast } from "@/components/ui/toast";
import { staffMode } from "@/lib/staff/mode";
import { requestLeave } from "@/lib/staff/service";
import { useStaffHome } from "@/lib/staff/hooks";
import { daysWord, leaveDays, usesAnnualLeave } from "@/lib/shared/leave-types";
import { ACCEPT, fileProblem, FORMATS } from "../documents/file-rules";
import { ActionPill, confirmAction } from "../kit";
import { LEAVE_TYPE_OPTIONS } from "./leave-meta";
import { errorMessage } from "@/lib/shared/error-messages";

/**
 * Request Leave form. It only collects and checks the basics (type, dates in
 * order); entitlement, notice period and approval are backend decisions (brief
 * section 9), so nothing here validates against them.
 * `bare` is the phone version inside the sheet: no card or title of its own,
 * the shared action pill for the submit button, and its own field ids.
 */
export function RequestForm({ onDone, bare = true, phone = false }: { onDone: () => void; bare?: boolean; phone?: boolean }) {
  const [type, setType] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [reason, setReason] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<{ type?: string; start?: string; end?: string; file?: string }>({});
  const [busy, setBusy] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const flag = useFlagInvalid(formRef);
  const P = bare ? "lvp" : "lv";
  // Explains what this request does to the balance. The database decides; HR may still approve more than is left.
  const balance = useStaffHome().data?.leaveSummary ?? null;
  const days = leaveDays(start, end);
  const usage = !usesAnnualLeave(type) ? "Doesn't use your annual leave." : !balance ? "Uses your annual leave." : !days ? `Uses your annual leave. You have ${daysWord(balance.remaining)} left.`
    : days > balance.remaining ? `Uses ${daysWord(days)} of your annual leave, but you have ${daysWord(balance.remaining)} left.` : `Uses ${daysWord(days)} of your annual leave. ${daysWord(balance.remaining - days)} left after.`;

  function pick(f: File | undefined) {
    if (!f) return;
    const problem = fileProblem(f);
    setErrors((e) => ({ ...e, file: problem ?? undefined }));
    setFile(problem ? null : f);
  }

  async function removeFile() {
    const ok = await confirmAction({
      tone: "danger",
      title: "Remove this attachment?",
      description: "It won't be sent with your leave request. You can attach another file.",
      confirmLabel: "Remove attachment",
      cancelLabel: "Keep it",
    });
    if (ok) setFile(null);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const next: typeof errors = {};
    if (!type) next.type = "Choose a leave type.";
    if (!start) next.start = "Choose the first day.";
    if (!end) next.end = "Choose the last day.";
    else if (start && end < start) next.end = "The last day can't be before the first day.";
    // The same limits the database enforces, shown on the field they belong to.
    const day = (offset: number, from = new Date(Date.now() + 3_600_000).toISOString().slice(0, 10)) => {
      const d = new Date(`${from}T00:00:00Z`);
      d.setUTCDate(d.getUTCDate() + offset);
      return d.toISOString().slice(0, 10);
    };
    if (start && type === "Sick leave" && start < day(-7)) next.start = "Sick leave can start at most 7 days ago.";
    else if (start && type !== "Sick leave" && start < day(0)) next.start = "This leave can't start in the past.";
    else if (start && start > day(365)) next.start = "Choose a date within the next year.";
    if (start && end && end > day(59, start)) next.end = "One request can cover at most 60 days.";
    if (errors.file) next.file = errors.file;
    setErrors(next);
    if (Object.keys(next).length) {
      flag();
      return;
    }

    setBusy(true);
    try {
      await requestLeave({ type, startDate: start, endDate: end, reason: reason.trim(), attachment: file });
      toast.add({ title: "Leave request sent", description: "You'll see its status here once Beeliv responds.", type: "success" });
      setType(""); setStart(""); setEnd(""); setReason(""); setFile(null); setErrors({});
      onDone();
    } catch (e) {
      toast.add({ title: "We couldn't send your request", description: errorMessage(e), type: "error" });
    } finally {
      setBusy(false);
    }
  }

  const attachment = staffMode() === "live" ? null : (
    <Field label="Attachment (optional)" hint={FORMATS}>
      {file ? (
        <div className="flex items-center gap-2.5 rounded-2xl border border-(--ap-line) bg-(--ap-surface,#fff) py-1.5 pr-1.5 pl-3.5">
          <Check className="size-4 shrink-0 text-(--ap-ok)" aria-hidden="true" />
          <span className="ap-sm min-w-0 flex-1 truncate font-semibold text-(--ap-ink)">{file.name}</span>
          <button type="button" onClick={() => void removeFile()} aria-label="Remove attachment" className="flex size-11 shrink-0 items-center justify-center rounded-full text-(--ap-muted) hover:bg-(--ap-tint) focus-visible:ring-2 focus-visible:ring-(--ap-violet) focus-visible:outline-none">
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      ) : phone ? (
        <button type="button" onClick={() => picker.current?.click()} className="pt-gbtn self-start">Attach a file</button>
      ) : (
        <ActionPill icon={Upload} variant="outline" compact arrow={false} onClick={() => picker.current?.click()} className="self-start" ariaLabel="Attach a file">
          Attach a file
        </ActionPill>
      )}
      <input ref={picker} type="file" accept={ACCEPT} className="hidden" tabIndex={-1} onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
      <FieldError id={`${P}-file-err`}>{errors.file}</FieldError>
    </Field>
  );

  // Phone (design sheet PT_LeaveNew): the types as tappable cards, From / To side by side, the reason, one button.
  if (phone) {
    const subFor = (t: string) => (t === "Annual leave" && balance ? `${daysWord(balance.remaining)} left` : t === "Sick leave" ? "A note may be needed" : "");
    return (
      <form ref={formRef} onSubmit={submit} noValidate className="flex flex-col gap-4" aria-label="Request leave">
        <fieldset className="m-0 flex flex-col gap-2 border-0 p-0" aria-describedby={errors.type ? `${P}-type-err` : undefined}>
          <legend className="mb-1.5 p-0 text-[19px] font-semibold text-(--pt-ink) font-(family-name:--font-phone-serif)!">Type</legend>
          {LEAVE_TYPE_OPTIONS.map((t) => {
            const on = type === t;
            const sub = subFor(t);
            return (
              <label key={t} className={`flex cursor-pointer items-center gap-3 rounded-2xl p-3.5 ${on ? "border-2 border-(--pt-violet) bg-(--pt-lav) p-[13px]" : "border border-[#e6e0ea] bg-white"}`}>
                <input type="radio" name={`${P}-type`} value={t} checked={on} onChange={() => { setType(t); setErrors((x) => ({ ...x, type: undefined })); }} className="size-5 flex-none accent-(--pt-violet)" />
                <span className="min-w-0 flex-1">
                  <b className="block text-[15.5px] text-(--pt-ink)">{t}</b>
                  {sub ? <span className="block text-[13px] text-(--pt-muted)">{sub}</span> : null}
                </span>
              </label>
            );
          })}
          <FieldError id={`${P}-type-err`}>{errors.type}</FieldError>
          {type ? <p className="m-0 text-[14px] text-(--pt-muted)" aria-live="polite">{usage}</p> : null}
        </fieldset>
        <div className="grid grid-cols-2 gap-2.5">
          <Field label="From" htmlFor={`${P}-start`}>
            <DatePicker id={`${P}-start`} invalid={!!errors.start} describedBy={errors.start ? `${P}-start-err` : undefined} title="First day" value={start} onChange={(v) => { setStart(v); setErrors((x) => ({ ...x, start: undefined, end: undefined })); }} placeholder="Choose" />
            <FieldError id={`${P}-start-err`}>{errors.start}</FieldError>
          </Field>
          <Field label="To" htmlFor={`${P}-end`}>
            <DatePicker id={`${P}-end`} invalid={!!errors.end} describedBy={errors.end ? `${P}-end-err` : undefined} title="Last day" value={end} min={start || undefined} onChange={(v) => { setEnd(v); setErrors((x) => ({ ...x, end: undefined })); }} placeholder="Choose" />
            <FieldError id={`${P}-end-err`}>{errors.end}</FieldError>
          </Field>
        </div>
        <Field label="Reason (optional)" htmlFor={`${P}-reason`}>
          <textarea id={`${P}-reason`} rows={3} maxLength={500} className="ap-input" placeholder="e.g. Family event" value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
        {attachment}
        <div className="pt-foot">
          <button type="submit" disabled={busy}>{busy ? "Sending..." : "Send request"}</button>
        </div>
      </form>
    );
  }

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="flex flex-col gap-4" aria-label="Request leave">
      <Field label="Leave type" htmlFor={`${P}-type`}>
        <SelectMenu id={`${P}-type`} invalid={!!errors.type} describedBy={errors.type ? `${P}-type-err` : undefined} value={type} options={LEAVE_TYPE_OPTIONS} onChange={(v) => { setType(v); setErrors((x) => ({ ...x, type: undefined })); }} placeholder="Select a leave type" />
        <FieldError id={`${P}-type-err`}>{errors.type}</FieldError>
        {type ? <p className="mt-1.5 text-[14px] text-(--ap-ink-2)" aria-live="polite">{usage}</p> : null}
      </Field>
      <div className="grid grid-cols-1 gap-4 min-[768px]:grid-cols-2">
        <Field label="Start date" htmlFor={`${P}-start`}>
          <DatePicker id={`${P}-start`} invalid={!!errors.start} describedBy={errors.start ? `${P}-start-err` : undefined} title="Start date" value={start} onChange={(v) => { setStart(v); setErrors((x) => ({ ...x, start: undefined, end: undefined })); }} placeholder="Choose a date" />
          <FieldError id={`${P}-start-err`}>{errors.start}</FieldError>
        </Field>
        <Field label="End date" htmlFor={`${P}-end`}>
          <DatePicker id={`${P}-end`} invalid={!!errors.end} describedBy={errors.end ? `${P}-end-err` : undefined} title="End date" value={end} min={start || undefined} onChange={(v) => { setEnd(v); setErrors((x) => ({ ...x, end: undefined })); }} placeholder="Choose a date" />
          <FieldError id={`${P}-end-err`}>{errors.end}</FieldError>
        </Field>
      </div>
      <Field label="Reason (optional)" htmlFor={`${P}-reason`}>
        <textarea id={`${P}-reason`} rows={3} maxLength={500} className="ap-input" placeholder="Anything Beeliv should know" value={reason} onChange={(e) => setReason(e.target.value)} />
      </Field>
      {/* Live has nowhere to keep a leave attachment yet, so it is not offered there (it would be lost). */}
      {attachment}
      <ActionPill type="submit" icon={Plus} variant="dark" loading={busy} fit className="max-[767px]:w-full">
        {busy ? "Sending..." : "Send request"}
      </ActionPill>
    </form>
  );
}
