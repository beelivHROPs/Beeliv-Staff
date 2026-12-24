"use client";

/**
 * Apply step 1 on phones (design sheet PT_Apply): a "From your profile" card listing only the details the
 * applicant has already filled in, then the two boxes the sheet leaves open (Preferred name, WhatsApp).
 * Nothing invented and nothing shown empty: a missing required detail (name, phone, email) or "Edit" opens
 * the full form (the same StepPersonal desktop uses), so the same data is saved the same way.
 */
import { useState } from "react";
import { PhoneInput } from "@/components/applicant/form-fields";
import { useApplicantStore } from "@/lib/applicant/service";
import type { ApplyFormData } from "@/lib/applicant/types";
import { StepPersonal, type PersonalProfileFields } from "@/components/applicant/apply/StepPersonal";
import { Field, INPUT_CLS } from "@/components/applicant/apply/parts";

export function PtStepPersonal({ form, set, personal, setPersonal }: {
  form: ApplyFormData;
  set: <K extends keyof ApplyFormData>(k: K, v: ApplyFormData[K]) => void;
  personal: PersonalProfileFields;
  setPersonal: <K extends keyof PersonalProfileFields>(k: K, v: PersonalProfileFields[K]) => void;
}) {
  const gender = useApplicantStore().profile.gender;
  const [editing, setEditing] = useState(false);
  const missingCore = !form.fullName || !form.phone || !form.email;
  if (editing || missingCore) return <StepPersonal form={form} set={set} personal={personal} setPersonal={setPersonal} />;

  const rows = ([
    ["Full name", form.fullName],
    ["Phone", form.phone],
    ["Email", form.email],
    ["Date of birth", personal.dateOfBirth],
    ["Gender", gender],
    ["Residential address", personal.address],
    ["State of origin", personal.state],
    ["LGA of origin", personal.lga],
  ] as [string, string][]).filter(([, v]) => Boolean(v && String(v).trim()));

  return (
    <div className="flex flex-col gap-3.5">
      <section className="pt-card px-4 py-3.5" aria-label="From your profile">
        <span className="flex items-center justify-between gap-2">
          <span className="text-[11.5px] font-extrabold tracking-[.08em] text-(--pt-violet) uppercase">From your profile</span>
          <button type="button" className="min-h-9 px-1 text-[14px] font-bold text-(--pt-violet)" onClick={() => setEditing(true)}>Edit</button>
        </span>
        {rows.map(([k, v]) => (
          <span key={k} className="flex justify-between gap-2.5 border-t border-[#f3f0f5] py-[11px] text-[14.5px]">
            <span className="flex-none text-[#7a7280]">{k}</span>
            <b className="min-w-0 text-right [overflow-wrap:anywhere]">{v}</b>
          </span>
        ))}
      </section>
      <Field label="Preferred name" htmlFor="ap-pn">
        <input id="ap-pn" className={INPUT_CLS} autoComplete="nickname" value={form.preferredName} onChange={(e) => set("preferredName", e.target.value)} />
      </Field>
      <Field label="WhatsApp" htmlFor="ap-wa">
        <PhoneInput id="ap-wa" autoComplete="off" value={form.whatsapp} onChange={(v) => set("whatsapp", v)} />
      </Field>
    </div>
  );
}
