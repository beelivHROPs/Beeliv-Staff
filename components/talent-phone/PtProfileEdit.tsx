"use client";

/**
 * Stage 3 phone Edit profile (design sheet PT_AProfileEdit):
 *   back + centred "Edit profile"; photo with a quiet "Change photo" button; labelled 48px fields; one full-width
 *   "Save changes" pinned at the foot. Name and sign-in email are shown, not editable (verified account / Settings),
 *   the same rules as desktop. Fields and saving are the shared FieldsForm, so nothing new is stored.
 */
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/ui/toast";
import { FieldsForm } from "@/components/applicant/ProfileBody";
import { useAvatarState } from "@/lib/applicant/avatar";
import { saveProfile, useApplicantNames, useApplicantStore } from "@/lib/applicant/service";
import { formatPhone } from "@/lib/phone/phone";
import { PtAvatar, PtBell, PtIcon } from "./kit";
import { useApplicantPhoto } from "@/lib/applicant/own-photo";
import { PtPhotoDialog } from "./PtProfile";

export function PtProfileEdit() {
  const router = useRouter();
  const { profile } = useApplicantStore();
  const { gender } = useAvatarState();
  const names = useApplicantNames(gender);
  const [photoOpen, setPhotoOpen] = useState(false);
  const photo = useApplicantPhoto();

  const back = () => {
    if (window.history.length > 1) router.back();
    else router.push("/applicant/profile");
  };

  return (
    <div className="pt">
      <div className="pt-top">
        <button type="button" onClick={back} className="pt-rb" aria-label="Back to profile">{PtIcon.back(18)}</button>
        <div className="min-w-0 flex-1 truncate text-center text-[17px] font-bold">Edit profile</div>
        <PtBell />
      </div>
      <div className="pt-body pt-form-page" style={{ gap: 14 }}>
        <div className="flex items-center gap-3.5">
          <PtAvatar size={64} />
          <button type="button" onClick={() => setPhotoOpen(true)} className="pt-gbtn h-11! px-4! text-[15px]!">{photo ? "Change photo" : "Add photo"}</button>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-[14px] font-bold text-[#4a434c]">Full name</span>
          <span className="pt-ro">{names.legal}</span>
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-[14px] font-bold text-[#4a434c]">Email</span>
          <span className="pt-ro">{names.email}</span>
          <span className="text-[13px] text-(--pt-muted)">Your name comes from your verified account. Change your sign-in email from Settings.</span>
        </div>

        <div className="applicant-shell pt-form !min-h-0 !bg-transparent">
          <FieldsForm
            narrow
            floatingSave
            saveLabel="Save changes"
            fields={[
              { key: "phone", label: "Phone", value: formatPhone(profile.phone), kind: "phone" },
              { key: "whatsapp", label: "WhatsApp", value: formatPhone(profile.whatsapp), kind: "phone" },
              { key: "address", label: "Residential address", value: profile.address, kind: "address" },
              { key: "dateOfBirth", label: "Date of birth", value: profile.dateOfBirth, kind: "dob" },
              { key: "gender", label: "Gender", value: profile.gender, kind: "gender" },
              { key: "nationality", label: "Nationality", value: profile.nationality },
              { key: "state", label: "State of origin", value: profile.state, kind: "state" },
              { key: "lga", label: "LGA (of origin)", value: profile.lga, kind: "lga" },
            ]}
            onCancel={back}
            onSave={async (v) => {
              await saveProfile(v);
              toast.add({ title: "Profile updated", type: "success" });
              router.push("/applicant/profile");
            }}
          />
        </div>
      </div>
      <PtPhotoDialog open={photoOpen} onOpenChange={setPhotoOpen} />
    </div>
  );
}
