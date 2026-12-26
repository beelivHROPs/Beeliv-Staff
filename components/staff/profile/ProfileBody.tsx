"use client";

import { saveProfile, useApplicantStore } from "@/lib/applicant/service";
import { PhotoSourceDialog } from "@/components/shared/PhotoSourceDialog";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRight, Camera, Check, Files, LockKeyhole, Pencil, Plus, Settings } from "@/components/applicant/icons";
import { ActionPill, Facts, HERO_SURFACE, HeroDeco, PANEL, Panel, Ring, Sk, confirmAction } from "../kit";
import { PhoneInput } from "@/components/applicant/form-fields";
import { formatPhone, isValidPhone } from "@/lib/phone/phone";
import { useFlagInvalid } from "@/components/applicant/form-feedback";
import { toast } from "@/components/ui/toast";
import { chooseAvatar, readAndResize, setAvatarPhoto, useAvatarState } from "@/lib/applicant/avatar";
import { dayMonth } from "@/lib/staff/format";
import { staffMode } from "@/lib/staff/mode";
import { useCurrentAssignment, usePersonalDetails, useSensitiveStatus, useStaffProfile } from "@/lib/staff/hooks";
import { updateStaffContact } from "@/lib/staff/service";
import type { AccountStatus, StaffAssignment, StaffProfile } from "@/lib/staff/types";
import { ErrorPanel } from "../ErrorPanel";
import { StaffAvatar } from "../StaffAvatar";
import { withStaffPreloader } from "../StaffPreloader";
import { AccessibilityCard, BankCard, EducationCard, EmploymentCard, NextOfKinCard, NinCard, PersonalDetailsCard, openProfileSection } from "./DetailsSections";
import { ProfileSkeleton } from "./ProfileSkeleton";
import { useIsPhone, PtBackTop, PtChip, PtIcon, PtBell } from "@/components/talent-phone/kit";
import type { StaffSensitiveStatus } from "@/lib/staff/types";
import { errorMessage } from "@/lib/shared/error-messages";
import { getOwnProfilePhotoState, sendLiveStaffDocument, type OwnPhotoState } from "@/lib/staff/document-transport";
import { compressPhoto, settleOwnPhoto, setRecentOwnPhoto, useOwnPhoto } from "@/lib/staff/own-photo";

/**
 * Staff Profile (brief section 13). Fields are split three ways:
 *  - EDITABLE          - you can change it here (the card has an Edit pill)
 *  - MANAGED BY BEELIV - read-only, marked with a small lock
 *  - SENSITIVE         - NIN / bank / next of kin / physical challenge: WRITE-ONLY.
 *                        The person adds them here; afterwards only the masked
 *                        status from the backend is shown (DetailsSections.tsx).
 * Which fields fall in which group is a UI default; the backend/RLS decides
 * the real permissions (docs/contracts/staff-personal-details.md).
 *
 * Layout: one rich hero (photo, name, role, status), then facts as quiet rows in
 * white cards. The "add your details" sections live in DetailsSections.tsx.
 */

const STATUS_LABEL: Record<AccountStatus, [string, "ok" | "info" | "mute"]> = {
  active: ["Active", "ok"],
  onboarding: ["Setting up", "info"],
  "invitation-required": ["Invitation needed", "mute"],
  "invitation-expired": ["Invitation expired", "mute"],
  suspended: ["Suspended", "mute"],
  deactivated: ["No longer active", "mute"],
};

type Kind = "editable" | "managed";

/** A fact row: label (with a small lock when only Beeliv can change it) and value. */
function rowOf(label: string, value: ReactNode, kind: Kind): [string, ReactNode] {
  return [
    label,
    <span key={label} className="inline-flex items-center justify-end gap-1.5">
      {value || <span className="font-medium text-(--ap-faint)">Not added</span>}
      {kind === "managed" ? (
        <>
          <LockKeyhole className="size-3.5 shrink-0 text-(--ap-faint)" aria-hidden="true" />
          <span className="sr-only">Managed by Beeliv</span>
        </>
      ) : null}
    </span>,
  ];
}

const GRID = "grid grid-cols-2 gap-x-5 gap-y-4 max-[640px]:grid-cols-1";

/**
 * Profile photo upload. Same account as the Applicant side, so the photo is
 * shared across both (lib/applicant/avatar.ts). PROTOTYPE: kept on this
 * device only; who else can see it (HR/Ops, the assigned outlet) is an RBAC
 * decision for the backend - see docs/architecture/rbac.md (TBD).
 */
function PhotoControl({ name, avatarUrl, onLight = false }: { name: string; avatarUrl?: string | null; onLight?: boolean }) {
  return staffMode() === "mock" ? <PrototypePhotoControl name={name} avatarUrl={avatarUrl} onLight={onLight} /> : <LivePhotoControl name={name} onLight={onLight} />;
}

const PHOTO_NOTE: Record<OwnPhotoState, string> = {
  none: "Add a clear photo of your face.",
  checking: "Saved. It shows everywhere in a few seconds.",
  "waiting-approval": "This is your photo on Beeliv.",
  approved: "This is your photo on Beeliv.",
  "needs-new": "Please choose a different photo.",
};

/**
 * LIVE profile photo = a DP (lead 2026-11-28: like WhatsApp; no approval). Shows at once everywhere (lib/staff/own-photo.ts)
 * while it uploads and passes the automatic virus scan in the background. A new photo replaces the old one.
 */
function LivePhotoControl({ name, onLight = false }: { name: string; onLight?: boolean }) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<OwnPhotoState | null>(null);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const url = useOwnPhoto();

  useEffect(() => {
    let live = true;
    let timer: number | undefined;
    void getOwnProfilePhotoState()
      .then((st) => {
        if (!live) return;
        setState(st);
        // While the scan runs, look again shortly; once it is clean, switch every avatar to the server copy.
        if (st === "checking") timer = window.setTimeout(() => setAttempt((n) => n + 1), 5_000);
        else if (st !== "none") settleOwnPhoto();
      })
      .catch(() => live && setState("none"));
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [attempt]);

  async function onPhoto(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) return void toast.add({ title: "Choose a photo", type: "error" });
    if (file.size > 20_000_000) return void toast.add({ title: "That photo is too large", description: "Choose a photo under 20 MB.", type: "error" });
    // Compress first (small square JPEG), show it at once everywhere, then upload in the background.
    const compressed = await compressPhoto(file).catch(() => null);
    if (!compressed) return void toast.add({ title: "We couldn't read that photo", description: "Try a JPG or PNG.", type: "error" });
    const small = await readAndResize(compressed).catch(() => null);
    if (small) setRecentOwnPhoto(small);
    setBusy(true);
    try {
      await sendLiveStaffDocument("profile-photo", compressed);
      setState("checking");
      toast.add({ title: "Profile photo updated", type: "success" });
      setAttempt((n) => n + 1);
    } catch (e) {
      toast.add({ title: "We couldn't upload your photo", description: errorMessage(e, "Please try again."), type: "error" });
      settleOwnPhoto();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex shrink-0 flex-col items-center gap-2">
      <div className="relative">
        <StaffAvatar name={name} photoUrl={url} size={onLight ? 92 : 96} phone={onLight} />
        {onLight ? <PhonePhotoBadge label={url ? "Change photo" : "Add photo"} disabled={busy} onClick={() => setOpen(true)} /> : (
        <button
          type="button"
          title={url ? "Change photo" : "Add photo"}
          disabled={busy}
          onClick={() => setOpen(true)}
          className="absolute -right-1 -bottom-1 flex size-11 cursor-pointer items-center justify-center rounded-full border-[3px] border-white bg-(--staff-fill,#5b45bf) text-white shadow-[0_4px_10px_rgba(37,0,68,0.25)] transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-60"
        >
          <Camera className="size-[18px]" aria-hidden="true" />
          <span className="sr-only">{url ? "Change photo" : "Add photo"}</span>
        </button>
        )}
        <PhotoSourceDialog open={open} onOpenChange={setOpen} onFile={(f) => void onPhoto(f)} currentPhoto={url} />
      </div>
      {state && !url ? <p className={`max-w-[200px] text-center text-[12.5px] leading-snug ${onLight ? "text-[#625a64]" : "text-white/85"}`}>{busy ? "Uploading..." : PHOTO_NOTE[state]}</p> : null}
    </div>
  );
}

/**
 * Phones (lead 2026-12-27): the applicant profile's photo control, not the camera button. The whole photo is the
 * button, with a small white pen badge on its corner.
 */
function PhonePhotoBadge({ label, onClick, disabled = false }: { label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-label={label} className="absolute inset-0 rounded-full border-0 bg-transparent p-0 disabled:opacity-60">
      <span className="absolute right-0.5 bottom-0.5 grid size-8 place-items-center rounded-full bg-white text-(--pt-violet,#4f3aa8) shadow-[0_2px_6px_rgba(31,26,32,.18)]" aria-hidden="true">{PtIcon.pen(16)}</span>
    </button>
  );
}

function PrototypePhotoControl({ name, avatarUrl, onLight = false }: { name: string; avatarUrl?: string | null; onLight?: boolean }) {
  const [open, setOpen] = useState(false);
  // The photo from the application journey is the one shown (shared store); only "Change photo" is offered here.
  const { photo } = useAvatarState();

  async function onPhoto(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.add({ title: "Choose an image file", type: "error" });
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      toast.add({ title: "That photo is over 8 MB", type: "error" });
      return;
    }
    try {
      setAvatarPhoto(await readAndResize(file));
      toast.add({ title: "Profile photo updated", type: "success" });
    } catch {
      toast.add({ title: "We couldn't read that image", type: "error" });
    }
  }

  async function removePhoto() {
    const ok = await confirmAction({
      tone: "danger",
      title: "Remove your photo?",
      description: "Your profile will show your initials until you add a new one.",
      confirmLabel: "Remove photo",
      cancelLabel: "Keep it",
    });
    if (!ok) return;
    chooseAvatar("f");
    toast.add({ title: "Photo removed" });
  }

  return (
    <div className="flex shrink-0 flex-col items-center gap-2">
      <div className="relative">
        <StaffAvatar name={name} photoUrl={photo ?? avatarUrl} size={onLight ? 92 : 96} phone={onLight} />
        {onLight ? <PhonePhotoBadge label={photo ?? avatarUrl ? "Change photo" : "Add photo"} onClick={() => setOpen(true)} /> : (
        <button
          type="button"
          title="Change photo"
          onClick={() => setOpen(true)}
          className="absolute -right-1 -bottom-1 flex size-11 cursor-pointer items-center justify-center rounded-full border-[3px] border-white bg-(--staff-fill,#5b45bf) text-white shadow-[0_4px_10px_rgba(37,0,68,0.25)] transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <Camera className="size-[18px]" aria-hidden="true" />
          <span className="sr-only">Change photo</span>
        </button>
        )}
        <PhotoSourceDialog open={open} onOpenChange={setOpen} onFile={(f) => void onPhoto(f)} currentPhoto={photo ?? avatarUrl ?? null} />
      </div>
      {photo ? (
        <button type="button" onClick={() => void removePhoto()} className={`inline-flex min-h-11 items-center rounded-full px-3 text-[14px] font-semibold underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:outline-none ${onLight ? "text-[#625a64] focus-visible:ring-[#4f3aa8]" : "text-white/90 focus-visible:ring-white"}`}>
          Remove photo
        </button>
      ) : null}
    </div>
  );
}

export function ProfileBody() {
  const { data: staffProfile, status, retry } = useStaffProfile();
  // One Talent person: contact details given in the application fill in whatever the Staff record does not hold yet.
  const talent = useApplicantStore().profile;
  const personal = usePersonalDetails();
  const sensitive = useSensitiveStatus();
  const assignment = useCurrentAssignment();
  // Live mode never borrows from the Applicant store (it is preview data there): only what the server returned is shown.
  const live = staffMode() === "live";
  const phone = useIsPhone();
  const profile = staffProfile ? (live ? staffProfile : { ...staffProfile, preferredName: staffProfile.preferredName !== null ? staffProfile.preferredName : talent.preferredName || null, phone: staffProfile.phone !== null ? staffProfile.phone : talent.phone || null }) : staffProfile;
  if (status === "loading") return <ProfileSkeleton />;
  if (status === "error" || !profile)
    return (
      <div className="mx-auto w-full max-w-[760px] pt-2">
        <h1 className="sr-only">Profile</h1>
        <ErrorPanel title="We couldn't load your profile" retry={retry} />
      </div>
    );

  const fullName = `${profile.firstName} ${profile.lastName}`;
  const a = assignment.data ?? null;
  // What is still missing (the same checks as each section's own "Add"): drives the hero ring and "To finish".
  const todo = sensitive.data && personal.data ? (() => {
    const items = [
      { id: "identity", title: "Identity (NIN)", sub: "Encrypted · only Beeliv HR sees it", done: sensitive.data.nin.state !== "empty" },
      { id: "banking", title: "Bank details", sub: "So you get paid on time", done: sensitive.data.bank.state !== "empty" },
      { id: "personal", title: "Personal details", sub: "Birthday, address, state of origin", done: [personal.data.sex, personal.data.birthday, personal.data.homeAddress, personal.data.stateOfOrigin].some((v) => !!v) },
      { id: "accessibility", title: "Physical challenge", sub: "Private · only Beeliv HR", done: sensitive.data.accessibility.state !== "empty" },
    ];
    return { total: items.length, done: items.filter((i) => i.done).length, left: items.filter((i) => !i.done) };
  })() : null;
  const [statusText, statusTone] = STATUS_LABEL[profile.accountStatus];
  // Phones: the artifact page (PT_SProfile); every desktop section is a row that opens it in a sheet.
  if (phone) return <PtStaffProfile profile={profile} fullName={fullName} role={a ? [a.role, a.client.name].filter(Boolean).join(" · ") : profile.roleLabel} todo={todo} sensitive={sensitive.data ?? null} personal={personal} sensitiveLoad={sensitive} />;

  return (
    <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-5 pt-2 pb-2">
      {/* Prototype DK_SProfile: full name, role line, chips, and how complete the profile is. */}
      <section aria-label="Your profile" className={`${HERO_SURFACE} flex items-center gap-4 p-5 min-[768px]:gap-6 min-[768px]:p-7`}>
        <HeroDeco />
        <PhotoControl name={fullName} avatarUrl={profile.avatarUrl} />
        <div className="min-w-0 flex-1 leading-snug">
          <h1 className="text-[26px] leading-tight font-bold wrap-anywhere min-[768px]:text-[32px]">{fullName}</h1>
          <p className="text-[16px] text-white/85">{a ? [a.role, a.department, a.client.name].filter(Boolean).join(" · ") : profile.roleLabel}</p>
          <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[14px] font-semibold">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/16 px-3 py-1">
              <span className={`size-2 rounded-full ${statusTone === "ok" ? "bg-[#7fe0a8]" : "bg-[#e8d9a8]"}`} aria-hidden="true" />
              {statusText}
            </span>
            <span className="rounded-full bg-white/16 px-3 py-1 tabular-nums">{profile.staffId}</span>
            {a?.startDate ? <span className="rounded-full bg-white/16 px-3 py-1 tabular-nums">Since {new Date(`${a.startDate}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}</span> : null}
          </div>
        </div>
        {todo ? (
          <div className="hidden items-center gap-4 border-l border-white/15 pl-7 min-[1000px]:flex">
            <Ring value={todo.done / todo.total} size={88} stroke={8} track="rgba(255,255,255,.18)" arc="#e8d9a8" label={`${Math.round((todo.done / todo.total) * 100)}% done`}>
              <span className="text-center leading-none">
                <b className="block text-[20px] tabular-nums">{Math.round((todo.done / todo.total) * 100)}%</b>
                <span className="text-[11px] text-white/75">done</span>
              </span>
            </Ring>
            <p className="max-w-[190px] leading-snug">
              <b className="block text-[17px]">{todo.left.length ? "Finish your profile" : "Profile complete"}</b>
              <span className="text-[13.5px] text-white/80">{todo.left.length ? `${todo.left.length} ${todo.left.length === 1 ? "thing" : "things"} left so Beeliv can pay and support you` : "Thank you. Everything Beeliv needs is here."}</span>
            </p>
          </div>
        ) : null}
      </section>

      <p className="-mt-2 flex items-center gap-1.5 px-1 text-[14px] text-(--ap-muted)">
        <LockKeyhole className="size-3.5 shrink-0" aria-hidden="true" /> A lock means only Beeliv can change it. Everything else you can edit here.
      </p>

      <div className="flex flex-col gap-5 min-[1000px]:grid min-[1000px]:grid-cols-[minmax(0,1fr)_380px] min-[1000px]:items-start">
        <div className="flex min-w-0 flex-col gap-5">
          <PersonalCard profile={profile} fullName={fullName} />
          <PersonalDetailsCard load={personal} />
          <AssignmentCard />
          <EmploymentCard />
          <EducationCard load={personal} />
          <NextOfKinCard load={sensitive} />
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          {todo && todo.left.length ? (
            <section aria-labelledby="to-finish" className={`${PANEL} overflow-hidden max-[999px]:hidden`}>
              <h2 id="to-finish" className="px-6 pt-5 pb-3 text-[18px] font-bold text-(--ap-ink)">
                To finish <span className="text-[13px] font-semibold text-(--ap-muted)">{todo.left.length}</span>
              </h2>
              <ul className="m-0 list-none p-0">
                {todo.left.map((i) => (
                  <li key={i.id} className="flex items-center gap-3.5 border-t border-(--ap-line-2) px-6 py-3.5">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-(--ap-tint) text-(--ap-violet)">
                      <LockKeyhole className="size-[18px]" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1 leading-snug">
                      <b className="block text-[15px] text-(--ap-ink)">{i.title}</b>
                      <span className="text-[13px] text-(--ap-muted)">{i.sub}</span>
                    </span>
                    <button type="button" onClick={() => openProfileSection(i.id)} className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-(--ap-line) px-4 text-[14px] font-extrabold text-(--ap-ink) hover:bg-(--ap-tint-soft)">
                      <Plus className="size-4" aria-hidden="true" />
                      Add
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          <NinCard load={sensitive} />
          <BankCard load={sensitive} />
          <AccessibilityCard load={sensitive} />
          <Panel title="Agreements & consents">
            <p className="text-[16px] text-(--ap-ink-2)">Agreements you accept are recorded against your account. Review or respond to them in Documents.</p>
            <ActionPill href="/staff/documents" icon={Files} variant="outline" compact className="mt-4">
              Open Documents
            </ActionPill>
          </Panel>
          <Panel title="Account">
            <Facts rows={[rowOf("Beeliv staff ID", profile.staffId, "managed"), rowOf("Sign-in email", profile.email, "managed")]} />
            <p className="mt-3 text-[14px] text-(--ap-muted)">{live ? "Shared across your Beeliv account. Change your password in Settings; to change your email, contact Beeliv HR." : "Shared across your Beeliv account. Change it in Settings."}</p>
            <ActionPill href="/staff/settings" icon={Settings} variant="outline" compact className="mt-4">
              Account &amp; security
            </ActionPill>
          </Panel>
        </div>
      </div>
    </div>
  );
}

/* ---------- Personal & Contact (the editable section) ---------- */

function PersonalCard({ profile, fullName }: { profile: StaffProfile; fullName: string }) {
  const [editing, setEditing] = useState(false);
  // Live: preferred name / phone have no save endpoint yet (updateStaffContact is not served), so no Edit that would only fail.
  const live = staffMode() === "live";
  return (
    <Panel
      title="Personal & contact"
      aside={
        editing || live ? undefined : (
          <ActionPill variant="outline" compact arrow={false} icon={Pencil} onClick={() => setEditing(true)} ariaLabel="Edit personal and contact details">
            Edit
          </ActionPill>
        )
      }
    >
      {editing && !live ? (
        <PersonalForm profile={profile} onDone={() => setEditing(false)} />
      ) : (
        <>
          <Facts
            rows={[
              rowOf("Full name", fullName, "managed"),
              rowOf("Preferred name", profile.preferredName, live ? "managed" : "editable"),
              rowOf("Phone", profile.phone ? formatPhone(profile.phone) : profile.phone, live ? "managed" : "editable"),
              rowOf("Email", profile.email, "managed"),
            ]}
          />
          {live ? <p className="mt-3 text-[14px] text-(--ap-muted)">To change these, contact Beeliv HR.</p> : null}
        </>
      )}
    </Panel>
  );
}

function PersonalForm({ profile, onDone }: { profile: StaffProfile; onDone: () => void }) {
  const [preferred, setPreferred] = useState(profile.preferredName ?? "");
  const [phone, setPhone] = useState(profile.phone ?? "");
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const flag = useFlagInvalid(formRef);
  // Empty is allowed; a partly typed number is not.
  const valid = phone === "" || isValidPhone(phone);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!valid) {
      setTried(true);
      flag();
      return;
    }
    setBusy(true);
    try {
      // An empty box is a real choice (no preferred name / no phone), not "fall back to the application". The application profile is the same person, so it is updated too.
      await withStaffPreloader("save", async () => {
        await updateStaffContact({ preferredName: preferred.trim(), phone });
        await saveProfile({ preferredName: preferred.trim(), phone });
      });
      toast.add({ title: "Profile updated", type: "success" });
      onDone();
    } catch (e) {
      toast.add({ title: "We couldn't save your changes", description: errorMessage(e), type: "error" });
      setBusy(false);
    }
  }

  return (
    <form ref={formRef} onSubmit={save} noValidate>
      <div className={GRID}>
        <div className="flex min-w-0 flex-col gap-1.5">
          <label htmlFor="sp-preferred" className="text-sm font-semibold text-(--ap-ink-2)">Preferred name</label>
          <input id="sp-preferred" className="ap-input" value={preferred} maxLength={40} onChange={(e) => setPreferred(e.target.value)} placeholder="How you'd like to be greeted" />
        </div>
        <div data-ap-field className="flex min-w-0 flex-col gap-1.5">
          <label htmlFor="sp-phone" className="text-sm font-semibold text-(--ap-ink-2)">Phone</label>
          <PhoneInput id="sp-phone" value={phone} onChange={setPhone} invalid={tried && !valid} />
        </div>
      </div>
      <p className="mt-3 text-[14px] text-(--ap-muted)">Your legal name and sign-in email are managed by Beeliv and can&apos;t be changed here.</p>
      <div className="mt-4 flex flex-col gap-2.5 min-[768px]:flex-row">
        <ActionPill type="submit" variant="dark" loading={busy} icon={Check} fit className="max-[767px]:w-full">
          Save
        </ActionPill>
        <ActionPill variant="outline" disabled={busy} arrow={false} fit onClick={onDone} className="max-[767px]:w-full">
          Cancel
        </ActionPill>
      </div>
    </form>
  );
}

/* ---------- Employment / assignment (read-only, from the current assignment) ---------- */

function AssignmentCard() {
  const { data: a, status, retry } = useCurrentAssignment();
  return (
    <Panel
      title="Employment & assignment"
      aside={
        a ? (
          <Link href="/staff/assignment" className="inline-flex min-h-11 items-center gap-1.5 text-[14px] font-bold whitespace-nowrap text-(--ap-violet)">
            View details <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        ) : undefined
      }
    >
      {status === "loading" ? (
        <Sk className="h-[120px]" />
      ) : status === "error" ? (
        <ErrorPanel title="We couldn't load your assignment" retry={retry} />
      ) : !a ? (
        <p className="text-[16px] text-(--ap-muted)">No assignment yet. When Beeliv confirms where you&apos;ll work, it appears here.</p>
      ) : (
        <AssignmentFields a={a} />
      )}
    </Panel>
  );
}

function AssignmentFields({ a }: { a: StaffAssignment }) {
  return (
    <Facts
      rows={[
        rowOf("Client", a.client.name, "managed"),
        rowOf("Outlet", a.outlet.name, "managed"),
        rowOf("Role", a.role, "managed"),
        rowOf("Department", a.department, "managed"),
        rowOf("Start date", `${dayMonth(a.startDate)} ${a.startDate.slice(0, 4)}`, "managed"),
      ]}
    />
  );
}


/* ---------- Phone (artifact PT_SProfile) ---------- */

type PtSection = "contact" | "personal" | "assignment" | "employment" | "education" | "kin" | "nin" | "bank" | "access" | "account";
const PT_TITLE: Record<PtSection, string> = {
  contact: "Personal & contact",
  personal: "Personal details",
  assignment: "Employment & assignment",
  employment: "Work history",
  education: "Education",
  kin: "Next of kin",
  nin: "Identity (NIN)",
  bank: "Bank details",
  access: "Physical challenge",
  account: "Account",
};
const ico = (d: ReactNode) => (
  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
);
const ROW_ICON: Record<PtSection, ReactNode> = {
  contact: ico(<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />),
  personal: PtIcon.user(19),
  assignment: PtIcon.bag(19),
  employment: PtIcon.cal(19),
  education: PtIcon.award(19),
  kin: ico(<><circle cx="9" cy="8" r="3" /><path d="M3 20c.6-3.4 3-5.5 6-5.5s5.4 2.1 6 5.5" /><path d="M16 4.5a3 3 0 0 1 0 6M18 14.8c1.6.8 2.7 2.6 3 5.2" /></>),
  nin: ico(<><rect x="3" y="5" width="18" height="14" rx="2.5" /><circle cx="9" cy="11" r="2" /><path d="M6 16c.5-1.5 1.6-2.2 3-2.2s2.5.7 3 2.2M15 10h3M15 13.5h3" /></>),
  bank: ico(<><rect x="3" y="6" width="18" height="13" rx="2.5" /><path d="M3 10h18M7 15h3" /></>),
  access: ico(<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />),
  account: PtIcon.user(19),
};

/** Completion ring, same as the applicant Profile (#efdff6 track, violet arc). */
function PtRing({ percent }: { percent: number }) {
  const r = 24;
  const c = 2 * Math.PI * r;
  return (
    <span className="relative grid size-[60px] flex-none place-items-center" aria-hidden="true">
      <svg width="60" height="60" viewBox="0 0 60 60" className="absolute inset-0 -rotate-90">
        <circle cx="30" cy="30" r={r} fill="none" stroke="#e2dcf6" strokeWidth="6" />
        <circle cx="30" cy="30" r={r} fill="none" stroke="#4f3aa8" strokeWidth="6" strokeLinecap="round" strokeDasharray={`${(c * percent) / 100} ${c}`} />
      </svg>
      <b className="relative text-[14px] text-(--pt-ink)">{percent}%</b>
    </span>
  );
}
const TODO_TARGET: Record<string, PtSection> = { identity: "nin", banking: "bank", personal: "personal", accessibility: "access", "next-of-kin": "kin" };

function PtStaffProfile({ profile, fullName, role, todo, sensitive, personal, sensitiveLoad }: {
  profile: StaffProfile;
  fullName: string;
  role: string;
  todo: { total: number; done: number; left: { id: string; title: string; sub: string }[] } | null;
  sensitive: StaffSensitiveStatus | null;
  personal: ReturnType<typeof usePersonalDetails>;
  sensitiveLoad: ReturnType<typeof useSensitiveStatus>;
}) {
  const [open, setOpen] = useState<PtSection | null>(null);
  // Onboarding links (/staff/profile#identity, #banking, #personal, #next-of-kin) open that form straight away.
  useEffect(() => {
    const go = () => {
      const target = TODO_TARGET[window.location.hash.slice(1)];
      if (target) setOpen(target);
    };
    go();
    window.addEventListener("hashchange", go);
    return () => window.removeEventListener("hashchange", go);
  }, []);
  // Lead 2026-12-26: the same structure as the applicant Profile (PT_AProfile): a completion ring, then one card of
  // rows with an icon tile, name, grey line and an Add chip only where something is still missing.
  const has = (st?: string) => (st ? st !== "empty" : undefined);
  const personalMissing = !!todo && todo.left.some((t) => t.id === "personal");
  const rows: { id: PtSection; sub: string; done?: boolean }[] = [
    { id: "contact", sub: [profile.preferredName, profile.phone ? formatPhone(profile.phone) : null].filter(Boolean).join(" · ") || "Preferred name and phone" },
    { id: "personal", sub: "Birthday, address, state of origin", done: todo ? !personalMissing : undefined },
    { id: "assignment", sub: role || "Your role and outlet" },
    { id: "employment", sub: "Current and previous jobs" },
    { id: "education", sub: "Schools and qualifications" },
    { id: "kin", sub: sensitive?.nextOfKin.maskedName ?? "Who we call in an emergency", done: has(sensitive?.nextOfKin.state) },
    { id: "nin", sub: sensitive?.nin.masked ?? "Encrypted · only Beeliv HR sees it", done: has(sensitive?.nin.state) },
    { id: "bank", sub: sensitive?.bank.maskedAccount ?? "So you get paid on time", done: has(sensitive?.bank.state) },
    { id: "access", sub: "Private · only Beeliv HR", done: has(sensitive?.accessibility.state) },
  ];
  const tracked = rows.filter((r) => r.done !== undefined);
  const missing = tracked.filter((r) => !r.done);
  const percent = tracked.length ? Math.round(((tracked.length - missing.length) / tracked.length) * 100) : 100;

  if (open) {
    return (
      <div className="pt">
        <div className="pt-top">
          <button type="button" className="pt-rb" aria-label="Back" onClick={() => setOpen(null)}>{PtIcon.back(18)}</button>
          <div className="pt-tt">{PT_TITLE[open]}</div>
          <PtBell />
        </div>
        <div className="pt-body pt-staff-sheet applicant-shell pt-form !bg-transparent" style={{ gap: 14 }}>
          {open === "contact" ? <PersonalCard profile={profile} fullName={fullName} /> : null}
          {open === "personal" ? <PersonalDetailsCard load={personal} /> : null}
          {open === "assignment" ? <AssignmentCard /> : null}
          {open === "employment" ? <EmploymentCard /> : null}
          {open === "education" ? <EducationCard load={personal} /> : null}
          {open === "kin" ? <NextOfKinCard load={sensitiveLoad} /> : null}
          {open === "nin" ? <NinCard load={sensitiveLoad} /> : null}
          {open === "bank" ? <BankCard load={sensitiveLoad} /> : null}
          {open === "access" ? <AccessibilityCard load={sensitiveLoad} /> : null}
        </div>
      </div>
    );
  }

  return (
    <div className="pt">
      <PtBackTop title="Profile" href="/staff/more" />
      <div className="pt-body" style={{ gap: 14 }}>
        <div className="flex flex-col items-center gap-1 text-center">
          {/* Photo upload (lead 2026-12-27: "add it back"): the round camera button on the photo. */}
          <PhotoControl name={fullName} avatarUrl={profile.avatarUrl} onLight />
          <h1 className="mt-2 font-(family-name:--font-phone-serif)! text-[25px] leading-tight font-semibold">{fullName}</h1>
          {role ? <span className="text-[14px] text-[#625a64]">{role}</span> : null}
          {profile.staffId ? <span className="mt-1.5"><PtChip tone="in">{profile.staffId}</PtChip></span> : null}
        </div>


        <div className="pt-card">
          <div className="pt-kv"><span>Phone</span><b>{profile.phone ? formatPhone(profile.phone) : "Not added"}</b></div>
          <div className="pt-kv"><span>Email</span><b className="min-w-0 truncate">{profile.email}</b></div>
          <div className="pt-kv"><span>Emergency contact</span><b>{sensitive?.nextOfKin.maskedName ?? "Not added"}</b></div>
        </div>


        {/* Lead 2026-12-27: the profile lists what to add (personal, next of kin, NIN, bank...). Settings and Sign out
            live in More. Each row opens its form; onboarding links open the right one directly. */}
        {/* Completion: the ring and the next thing to add; tapping opens it. */}
        {sensitive ? (
          missing.length ? (
            <button type="button" onClick={() => setOpen(missing[0].id)} className="pt-card flex w-full items-center gap-3.5 border-0 p-3.5 text-left text-(--pt-ink)">
              <PtRing percent={percent} />
              <span className="min-w-0 flex-1">
                <b className="block text-[16px]">Profile {percent}% complete</b>
                <span className="block text-[13.5px] leading-snug text-(--pt-muted)">Add your {PT_TITLE[missing[0].id].toLowerCase()}{missing.length > 1 ? ` and ${missing.length - 1} more` : ""}</span>
              </span>
            </button>
          ) : (
            <div className="pt-card flex items-center gap-3.5 p-3.5">
              <PtRing percent={100} />
              <span className="min-w-0 flex-1">
                <b className="block text-[16px]">Your profile is complete</b>
                <span className="block text-[13.5px] leading-snug text-(--pt-muted)">Beeliv HR has everything it needs.</span>
              </span>
            </div>
          )
        ) : null}

        <div className="pt-card overflow-hidden">
          {rows.map((r) => (
            <button key={r.id} type="button" className="pt-row w-full border-x-0 border-b-0 bg-transparent text-left" onClick={() => setOpen(r.id)} aria-label={`${PT_TITLE[r.id]}${r.done === false ? ": not added yet" : ""}`}>
              <span className="pt-ic">{ROW_ICON[r.id]}</span>
              <span className="min-w-0 flex-1"><span className="pt-nm">{PT_TITLE[r.id]}</span><span className="pt-sub truncate">{r.sub}</span></span>
              {r.done === false ? <PtChip tone="wn">Add</PtChip> : <span className="text-[#a39ba6]">{PtIcon.chev(16)}</span>}
            </button>
          ))}
        </div>
        <p className="m-0 px-1 text-[13px] leading-[1.45] text-(--pt-muted)">Tap a section to add or change it. Only Beeliv HR sees your NIN and bank details.</p>
      </div>

    </div>
  );
}
