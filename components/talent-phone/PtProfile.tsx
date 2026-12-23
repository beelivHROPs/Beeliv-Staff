"use client";

/**
 * Stage 3 phone Profile (design sheet PT_AProfile, at the Admin list standard).
 *   serif "Profile" + bell; the person card (photo left, one-line name, grey line, badge right — the locked PaHead);
 *   the completion ring card; ONE card of 72px section rows (neutral tile, name, grey line, chip right). A row opens
 *   that section's existing edit form in a bottom sheet, so everything editable on desktop stays editable here.
 * Desktop never renders this (ProfileBody returns it only on phones).
 */
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { toast } from "@/components/ui/toast";
import { PhotoSourceDialog } from "@/components/shared/PhotoSourceDialog";
import { confirmAction } from "@/components/applicant/ConfirmDialog";
import { Certifications, Experience, FieldsForm, PrefsForm, SkillsForm, SummaryForm } from "@/components/applicant/ProfileBody";
import { chooseAvatar, readAndResize, setAvatarPhoto, useAvatarState } from "@/lib/applicant/avatar";
import { removeApplicantPhoto, uploadApplicantPhoto, useApplicantPhoto } from "@/lib/applicant/own-photo";
import { useProfileDocuments } from "@/lib/applicant/doc-summary";
import { computeProfileCompleteness, saveProfile, useApplicantNames, useApplicantStore, useIsLiveApplicant } from "@/lib/applicant/service";
import type { ApplicantProfile } from "@/lib/applicant/types";
import { formatPhone } from "@/lib/phone/phone";
import { PtAvatar, PtBell, PtChip, PtIcon } from "./kit";
import { PtSheet } from "./PtSheets";

type Section = "summary" | "experience" | "skills" | "certs" | "prefs" | "personal" | "contact" | "emergency";

/** Which section each completeness item opens (labels from PROFILE_CHECKLIST); null = the Documents page. */
const MISSING_TARGET: Record<string, Section | null> = {
  "Add a short professional summary": "summary",
  "Add your hospitality certifications": "certs",
  "Add your employment history": "experience",
  "Add your skills": "skills",
  "Add an emergency contact": "emergency",
  "Upload your CV": null,
  "Upload a passport photograph": null,
  "Set your availability and preferred locations": "prefs",
};

const TITLE: Record<Section, string> = {
  summary: "About me",
  experience: "Work experience",
  skills: "Skills",
  certs: "Certifications",
  prefs: "Job preferences",
  personal: "Personal details",
  contact: "Contact",
  emergency: "Emergency contact",
};

const ICON: Record<Section, ReactNode> = {
  summary: PtIcon.pen(19),
  experience: PtIcon.bag(19),
  skills: PtIcon.star(19),
  certs: PtIcon.award(19),
  prefs: PtIcon.pin(19),
  personal: PtIcon.user(19),
  contact: (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" /></svg>
  ),
  emergency: (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z" /></svg>
  ),
};

/** The grey line of each row: what is saved, or "" when nothing is (the row then shows an Add chip). */
function lineOf(s: Section, p: ApplicantProfile, names: { legal: string }): string {
  switch (s) {
    case "summary":
      return p.professionalSummary.replace(/\s+/g, " ").trim();
    case "experience": {
      const n = p.employmentHistory.length;
      if (!n) return "";
      const top = p.employmentHistory[0];
      return `${[top.role, top.company].filter(Boolean).join(" · ")}${n > 1 ? ` · ${n} roles` : ""}`;
    }
    case "skills":
      return Object.values(p.skills).flat().join(", ");
    case "certs":
      return p.certifications.join(", ");
    case "prefs":
      return [p.availability, p.preferredLocations.join(", ")].filter(Boolean).join(" · ");
    case "personal":
      return [names.legal, p.gender, p.state].filter(Boolean).join(" · ");
    case "contact":
      return [formatPhone(p.phone), p.address].filter(Boolean).join(" · ");
    case "emergency":
      return [p.emergencyContact.name, p.emergencyContact.relationship].filter(Boolean).join(" · ");
  }
}

/** Completion ring (sheet: #efdff6 track, violet arc). */
function Ring({ percent }: { percent: number }) {
  const r = 24;
  const c = 2 * Math.PI * r;
  return (
    <span className="relative grid size-[60px] flex-none place-items-center" aria-hidden="true">
      <svg width="60" height="60" viewBox="0 0 60 60" className="absolute inset-0 -rotate-90">
        <circle cx="30" cy="30" r={r} fill="none" stroke="#efdff6" strokeWidth="6" />
        <circle cx="30" cy="30" r={r} fill="none" stroke="#5b087b" strokeWidth="6" strokeLinecap="round" strokeDasharray={`${(c * percent) / 100} ${c}`} />
      </svg>
      <b className="relative text-[14px] text-(--pt-ink)">{percent}%</b>
    </span>
  );
}

export function PtProfile() {
  const store = useApplicantStore();
  const { profile } = store;
  const { gender } = useAvatarState();
  const photo = useApplicantPhoto();
  const names = useApplicantNames(gender);
  const documents = useProfileDocuments(store.documents);
  const completeness = computeProfileCompleteness(profile, documents);
  const [open, setOpen] = useState<Section | null>(null);
  // Experience and Certifications show their list first; this flips them to the add form inside the sheet.
  const [adding, setAdding] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);
  const staff = profile.staffEntitlement.granted;

  const close = () => {
    setOpen(null);
    setAdding(false);
  };
  async function save(partial: Partial<ApplicantProfile>) {
    await saveProfile(partial);
    close();
    toast.add({ title: "Profile updated", type: "success" });
  }

  const firstMissing = completeness.missing[0];
  const target = firstMissing ? MISSING_TARGET[firstMissing] : undefined;
  const sections: Section[] = ["summary", "experience", "skills", "certs", "prefs", "personal", "contact", "emergency"];
  const sub = [profile.title, profile.location].filter(Boolean).join(" · ");

  return (
    <div className="pt">
      <div className="pt-top">
        <h1 className="pt-h1 min-w-0 flex-1">Profile</h1>
        <PtBell />
      </div>
      <div className="pt-body">
        {/* Person card (locked PaHead): tap the photo to change it. */}
        <div className="pt-card flex items-center gap-3 p-3.5">
          <button type="button" onClick={() => setPhotoOpen(true)} className="relative flex-none rounded-full border-0 bg-transparent p-0" aria-label={photo ? "Change your photo" : "Add your photo"}>
            <PtAvatar size={56} />
            <span className="absolute -right-0.5 -bottom-0.5 grid size-6 place-items-center rounded-full bg-white text-(--pt-violet) shadow-[0_2px_6px_rgba(31,26,32,.18)]" aria-hidden="true">{PtIcon.pen(13)}</span>
          </button>
          <span className="min-w-0 flex-1">
            <b className="block truncate text-[17px]">{names.full}</b>
            {sub ? <span className="pt-sub">{sub}</span> : null}
          </span>
          <PtChip tone={staff ? "ok" : "in"}>{staff ? "Staff" : "Applicant"}</PtChip>
        </div>

        {/* Completion: the ring and the next thing to add. Tapping opens that section (or Documents). */}
        {completeness.percent < 100 ? (
          target === null ? (
            <Link href="/applicant/documents" className="pt-card flex items-center gap-3.5 p-3.5 text-(--pt-ink)">
              <Ring percent={completeness.percent} />
              <Completion title={`Profile ${completeness.percent}% complete`} line={firstMissing ?? completeness.summary} />
            </Link>
          ) : (
            <button type="button" onClick={() => target && setOpen(target)} className="pt-card flex w-full items-center gap-3.5 border-0 p-3.5 text-left text-(--pt-ink)">
              <Ring percent={completeness.percent} />
              <Completion title={`Profile ${completeness.percent}% complete`} line={firstMissing ?? completeness.summary} />
            </button>
          )
        ) : (
          <div className="pt-card flex items-center gap-3.5 p-3.5">
            <Ring percent={100} />
            <Completion title="Your profile is complete" line="Employers see your full background." />
          </div>
        )}

        <div className="pt-card overflow-hidden">
          {sections.map((s) => {
            const line = lineOf(s, profile, names);
            return (
              <Row key={s} label={`${TITLE[s]}: ${line || "not added yet"}`} href={s === "personal" || s === "contact" ? "/applicant/profile/edit" : undefined} onClick={() => setOpen(s)}>
                <span className="pt-ic">{ICON[s]}</span>
                <span className="min-w-0 flex-1">
                  <span className="pt-nm">{TITLE[s]}</span>
                  <span className="pt-sub">{line || "Not added yet"}</span>
                </span>
                {line ? null : <PtChip tone="wn">Add</PtChip>}
              </Row>
            );
          })}
        </div>

        <p className="mx-1 text-[13px] leading-normal text-(--pt-muted)">
          Profile completion is separate from your application status. It only helps employers see your full background.
        </p>
      </div>

      <PtSheet title={open ? TITLE[open] : ""} open={open !== null} onClose={close}>
        {/* The section forms are the desktop ones; .applicant-shell gives them their field styles, .pt-form the phone look (PT_AProfileEdit). */}
        <div className="applicant-shell pt-form !min-h-0 !bg-transparent pb-1">
          {open === "summary" ? (
            <SummaryForm value={profile.professionalSummary} onCancel={close} onSave={(v) => save({ professionalSummary: v })} />
          ) : open === "experience" ? (
            <Experience resume items={profile.employmentHistory} adding={adding} onStartAdd={() => setAdding(true)} onCancelAdd={() => setAdding(false)} onSave={(list) => save({ employmentHistory: list })} />
          ) : open === "skills" ? (
            <SkillsForm value={profile.skills} onCancel={close} onSave={(v) => save({ skills: v })} />
          ) : open === "certs" ? (
            <Certifications items={profile.certifications} adding={adding} onStartAdd={() => setAdding(true)} onCancel={() => setAdding(false)} onSave={(v) => save({ certifications: v })} />
          ) : open === "prefs" ? (
            <PrefsForm profile={profile} onCancel={close} onSave={(v) => save(v)} />
          ) : open === "emergency" ? (
            <>
              <p className="mb-3 text-[13px] text-(--pt-muted)">Private. Never shown to clients; only authorised Beeliv staff can see it.</p>
              <FieldsForm
                narrow
                fields={[
                  { key: "name", label: "Name", value: profile.emergencyContact.name },
                  { key: "relationship", label: "Relationship", value: profile.emergencyContact.relationship },
                  { key: "phone", label: "Phone", value: formatPhone(profile.emergencyContact.phone), kind: "phone" },
                ]}
                onCancel={close}
                onSave={(v) => save({ emergencyContact: { ...profile.emergencyContact, ...v } })}
              />
            </>
          ) : null}
        </div>
      </PtSheet>

      <PtPhotoDialog open={photoOpen} onOpenChange={setPhotoOpen} />
    </div>
  );
}

function Completion({ title, line }: { title: string; line: string }) {
  return (
    <span className="min-w-0 flex-1">
      <b className="block text-[16px]">{title}</b>
      <span className="block text-[13.5px] leading-snug text-(--pt-muted)">{line}</span>
    </span>
  );
}

/** Change or remove the person's photo (same rules as desktop: live = Beeliv's server, preview = this browser). */
export function PtPhotoDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const photo = useApplicantPhoto();
  const live = useIsLiveApplicant();

  async function onPhoto(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) return void toast.add({ title: "Choose an image file", type: "error" });
    if (file.size > 8 * 1024 * 1024) return void toast.add({ title: "That photo is over 8 MB", type: "error" });
    if (live) {
      const problem = await uploadApplicantPhoto(file);
      toast.add(problem ? { title: problem, type: "error" } : { title: "Profile photo updated", type: "success" });
      return;
    }
    try {
      setAvatarPhoto(await readAndResize(file));
      toast.add({ title: "Profile photo updated", type: "success" });
    } catch {
      toast.add({ title: "We couldn't read that image", type: "error" });
    }
  }

  return (
    <PhotoSourceDialog
      open={open}
      onOpenChange={onOpenChange}
      onFile={(f) => void onPhoto(f)}
      currentPhoto={photo}
      onRemove={async () => {
        onOpenChange(false);
        const ok = await confirmAction({
          tone: "danger",
          title: "Remove this photo?",
          description: "Your profile will show no photo until you add a new one.",
          confirmLabel: "Remove photo",
          cancelLabel: "Keep photo",
        });
        if (!ok) return;
        if (live) {
          if (!(await removeApplicantPhoto())) return void toast.add({ title: "Your photo was not removed. Please try again.", type: "error" });
        } else chooseAvatar("f");
        toast.add({ title: "Photo removed" });
      }}
    />
  );
}

/** A section row: a link to the Edit profile page (personal and contact details) or a button that opens the section's sheet. */
function Row({ label, href, onClick, children }: { label: string; href?: string; onClick: () => void; children: ReactNode }) {
  const cls = "pt-row w-full border-x-0 border-b-0 bg-transparent text-left";
  return href ? (
    <Link href={href} aria-label={label} className={cls}>{children}</Link>
  ) : (
    <button type="button" aria-label={label} onClick={onClick} className={cls}>{children}</button>
  );
}
