"use client";

import { useEffect, useRef, useState } from "react";
import { Award, FileText, IdCard, Image as ImageIcon, LockKeyhole, Upload, type LucideIcon } from "@/components/applicant/icons";
import { DocumentPreviewDialog } from "@/components/shared/documents/DocumentPreview";
import { intakeFile } from "@/components/shared/documents/intake";
import { applicantFileKey } from "@/lib/demo-files/keys";
import { useDemoFileMeta, useDemoFilesEnabled } from "@/lib/demo-files/hooks";
import type { UploadSlot } from "@/lib/applicant/uploads/types";
import { UploadSlotField } from "./UploadSlot";
import { formatBytes } from "@/lib/demo-files/store";
import { replaceDocumentFile, uploadApplicationDocument, useApplicantStore } from "@/lib/applicant/service";
import { documentTypeOf } from "@/lib/applicant/reference-data";
import type { ApplicantDocument, ApplyFormData, DocumentTypeKey } from "@/lib/applicant/types";
import { FieldError } from "@/components/applicant/form-feedback";
import { CHIP, LINK_CLS, Note, STROKE, SubHead } from "./parts";

/**
 * Documents the applicant uploads ONCE and reuses on every application
 * (wireframe DOCS.slice(0,3); Module 1 §3 "Application Documents"). The
 * ID row is Module 1 §3's "Valid ID" — a copy of an ID document FILE, with
 * the NIN slip as the accepted example; no NIN NUMBER is typed or displayed
 * anywhere in this flow.
 */
export const REUSABLE_DOCS: { name: string; short: string; icon: LucideIcon; docType: DocumentTypeKey; hint?: string }[] = [
  { name: "CV", short: "CV", icon: FileText, docType: "cv" },
  { name: "Passport photograph", short: "passport photo", icon: ImageIcon, docType: "passport-photo" },
  { name: "Valid ID", short: "valid ID", icon: IdCard, docType: "valid-id", hint: "e.g. NIN slip" },
];

/** Which of the three reusable uploads an admin-set document name means (CV, passport photograph, valid ID), if any. */
export function reusableTypeOf(name: string): DocumentTypeKey | undefined {
  const n = name.toLowerCase();
  if (/\bcv\b|curriculum|r[eé]sum[eé]/.test(n)) return "cv";
  if (/passport/.test(n)) return "passport-photo";
  if (/\bid\b|identification|\bnin\b/.test(n)) return "valid-id";
  return undefined;
}

export type JobDocs = { atApplication: string[]; afterSelection: string[] };

/**
 * Lead 2026-12-29, follow the job: only the reusable uploads this job lists (CV / photo / ID), then any other document it
 * set, and what comes later. No list at all (older records) keeps the standard three (see applyDocuments).
 */
export function docsForJob(required: JobDocs | undefined) {
  const at = required?.atApplication ?? [];
  return {
    reusable: required ? REUSABLE_DOCS.filter((d) => at.some((n) => reusableTypeOf(n) === d.docType)) : REUSABLE_DOCS,
    extras: at.filter((n) => !reusableTypeOf(n)),
    later: required?.afterSelection ?? [],
  };
}

const ACCEPT = ".pdf,.jpg,.jpeg,.png";
/** Wireframe fakeUpload(): the mock "upload" settles after 1.3s. */
const FAKE_UPLOAD_MS = 1300;

/** Matches by checklist type, so records saved under an older name (e.g. "NIN slip") still count as the "Valid ID". */
export function findReusableDoc(documents: ApplicantDocument[], name: string): ApplicantDocument | undefined {
  const want = REUSABLE_DOCS.find((d) => d.name === name)?.docType;
  return documents.find(
    (d) =>
      d.category === "application" &&
      (want ? documentTypeOf(d)?.key === want : d.name === name) &&
      d.fileName &&
      d.status !== "action-required",
  );
}

type Phase = { fileName: string; state: "uploading" | "done" };

/** `.upl` row. On phones (≤640px) it re-flows into the wireframe's 3-column grid. */
function UploadRow({
  icon: Icon,
  title,
  detail,
  status,
  progress,
  action,
}: {
  icon: LucideIcon;
  title: string;
  detail: string;
  status: React.ReactNode;
  progress?: boolean;
  action?: React.ReactNode;
}) {
  const [filled, setFilled] = useState(false);
  useEffect(() => {
    if (!progress) return;
    const id = requestAnimationFrame(() => setFilled(true));
    return () => cancelAnimationFrame(id);
  }, [progress]);

  return (
    <div className="flex items-center gap-3 border-t border-(--ap-line-2) py-3 first:border-t-0 max-[640px]:grid max-[640px]:grid-cols-[40px_minmax(0,1fr)_auto] max-[640px]:gap-x-3 max-[640px]:gap-y-0.5">
      <span className="flex size-10 shrink-0 items-center justify-center text-(--ap-ink-2) max-[640px]:row-span-2">
        <Icon className="size-5" strokeWidth={STROKE} aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1 max-[640px]:col-start-2">
        <b className="block text-[14px]">{title}</b>
        <span className="ap-sm block truncate">{detail}</span>
        {progress ? (
          <div className="mt-1.5 h-1 overflow-hidden rounded-[2px] bg-(--ap-line-2)" aria-hidden="true">
            <i className="ap-fill block h-full bg-(--ap-violet) transition-[width] duration-[1200ms] ease-in-out" style={{ width: filled ? "100%" : "0%" }} />
          </div>
        ) : null}
      </div>
      <span className="flex shrink-0 items-center max-[640px]:col-start-2 max-[640px]:row-start-2 max-[640px]:justify-self-start" aria-live="polite">
        {status}
      </span>
      {action ? <span className="ml-2.5 flex shrink-0 items-center max-[640px]:col-start-3 max-[640px]:row-span-2 max-[640px]:row-start-1 max-[640px]:ml-0">{action}</span> : null}
    </div>
  );
}

/** `.drop` dropzone — click to browse or drag a file onto it. */
function DropZone({ title, onFile, error }: { title: string; onFile: (file: File) => void; error?: string }) {
  const [over, setOver] = useState(false);
  return (
    <div data-ap-field>
    <label
      data-ap-invalid={error ? true : undefined}
      className={`ap-drop relative ${over ? "ap-drop-over !border-(--ap-violet) !bg-(--ap-tint)" : ""} focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-(--ap-violet)`}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const f = e.dataTransfer.files?.[0];
        if (f) onFile(f);
      }}
    >
      <Upload className="size-6.5 text-(--ap-violet)" strokeWidth={STROKE} aria-hidden="true" />
      <b className="text-[15px]">{title}</b>
      <span className="text-[13px] text-(--ap-muted)">
        Drag a file here or <u>browse</u> · PDF, JPG or PNG up to 5 MB
      </span>
      <input
        type="file"
        accept={ACCEPT}
        className="absolute size-px opacity-0"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFile(f);
          e.target.value = "";
        }}
      />
    </label>
    <FieldError>{error}</FieldError>
    </div>
  );
}

function ReplaceLink({ label, onFile }: { label: string; onFile: (file: File) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <button type="button" className={LINK_CLS} onClick={() => ref.current?.click()} aria-label={`Replace ${label}`}>
        Replace
      </button>
      <input
        ref={ref}
        type="file"
        accept={ACCEPT}
        className="hidden"
        tabIndex={-1}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFile(f);
          e.target.value = "";
        }}
      />
    </>
  );
}

/** Demo only: opens the real file the person picked, when one is stored for this document. */
function ViewLink({ fileKey, label, ownerName, onReplaced }: { fileKey: string; label: string; ownerName: string; onReplaced: (name: string, size: string) => void }) {
  const meta = useDemoFileMeta(fileKey);
  const [open, setOpen] = useState(false);
  if (!meta) return null;
  return (
    <>
      <button type="button" className={LINK_CLS} onClick={() => setOpen(true)} aria-label={`View ${label}`}>
        View
      </button>
      {open ? (
        <DocumentPreviewDialog fileKey={fileKey} title={label} ownerName={ownerName} label={label} canReplace onClose={() => setOpen(false)} onReplaced={(m) => onReplaced(m.name, formatBytes(m.size))} />
      ) : null}
    </>
  );
}

const statusChip = (p: Phase | undefined) =>
  p?.state === "uploading" ? <span className={CHIP.info}>Uploading</span> : <span className={CHIP.ok}>Uploaded</span>;

export function StepDocuments({
  applicationId,
  required,
  showErrors = false,
  phone = false,
}: {
  applicationId: string;
  /** The job's own documents, as the admin set them on the vacancy. Nothing else is asked for or mentioned. */
  required: JobDocs | undefined;
  form?: ApplyFormData;
  set?: unknown;
  /** After a failed Submit: flag the required documents that are still missing. */
  showErrors?: boolean;
  /** Phone layout (design sheet PT_ApplyDocs). Desktop is unchanged when false. */
  phone?: boolean;
}) {
  const store = useApplicantStore();
  const ownerName = store.profile.fullName;
  const [phases, setPhases] = useState<Record<string, Phase>>({});
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  /** Wireframe fakeUpload(): shows the progress row, then settles and records the file through the mock service. */
  async function fakeUpload(key: string, file: File, fileKey: string, label: string, commit: (size: string | null) => void) {
    const size = await intakeFile(file, fileKey, ownerName, label);
    if (size === false) return;
    setPhases((p) => ({ ...p, [key]: { fileName: file.name, state: "uploading" } }));
    const t = window.setTimeout(() => {
      commit(size);
      setPhases((p) => ({ ...p, [key]: { fileName: file.name, state: "done" } }));
    }, FAKE_UPLOAD_MS);
    timers.current.push(t);
  }

  const demo = useDemoFilesEnabled();
  const { reusable, extras, later } = docsForJob(required);
  const provided = reusable.map((d) => ({ ...d, doc: findReusableDoc(store.documents, d.name) }));
  const missing = provided.filter((d) => !d.doc);
  const existing = provided.filter((d) => d.doc);

  /** Another document the admin asked for (not CV, photo or ID): uploaded to this application only. Prototype only. */
  function extraRow(name: string) {
    const doc = store.documents.find((d) => d.name === name && d.usedInApplicationIds.includes(applicationId));
    const id = doc?.id ?? `doc-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${applicationId}`;
    const key = applicantFileKey({ id, docType: "professional-certificate" });
    const upload = (file: File) =>
      void fakeUpload(name, file, key, name, (size) => {
        if (doc) replaceDocumentFile(doc.id, file.name, size);
        else uploadApplicationDocument({ id, name, fileName: file.name, size, applicationId, docType: "professional-certificate" });
      });
    const fileName = phases[name]?.fileName ?? doc?.fileName;
    if (!fileName) return phone ? <PhoneDrop key={name} title={name} onFile={upload} /> : <DropZone key={name} title={name} onFile={upload} />;
    const actions =
      phases[name]?.state === "uploading" ? null : (
        <>
          <ViewLink fileKey={key} label={name} ownerName={ownerName} onReplaced={(n, sz) => (doc ? void replaceDocumentFile(doc.id, n, sz) : undefined)} />
          <ReplaceLink label={name} onFile={upload} />
        </>
      );
    return <UploadRow key={name} icon={Award} title={name} detail={fileName} progress={!!phases[name]} status={statusChip(phases[name])} action={actions} />;
  }

  const slot = (d: (typeof provided)[number]) => (
    <UploadSlotField
      key={d.name}
      phone={phone}
      slot={d.docType as UploadSlot}
      title={d.hint && !d.doc && !phone ? `${d.name} (${d.hint})` : d.name}
      icon={d.icon}
      existing={
        d.doc
          ? {
              fileName: d.doc.fileName ?? "",
              detail: [d.doc.fileName, d.doc.size].filter(Boolean).join(" · "),
              verified: d.doc.status === "verified",
              extra: <ViewLink fileKey={applicantFileKey(d.doc)} label={d.name} ownerName={ownerName} onReplaced={(n, sz) => void replaceDocumentFile(d.doc!.id, n, sz)} />,
            }
          : undefined
      }
      error={!d.doc && showErrors ? `Upload your ${d.name.toLowerCase() === "cv" ? "CV" : d.name.toLowerCase()} to submit.` : undefined}
    />
  );

  const extrasBlock = extras.length ? (
    demo ? (
      extras.map(extraRow)
    ) : (
      <Note icon={LockKeyhole} className="mt-1">
        {joinNames(extras)} can&apos;t be uploaded here yet. You can add {extras.length > 1 ? "them" : "it"} later.
      </Note>
    )
  ) : null;
  const laterNote = later.length ? `${joinNames(later)} ${later.length > 1 ? "are" : "is"} only requested later, if you reach that stage.` : "";

  if (phone) {
    return (
      <div className="flex flex-col gap-3.5">
        {existing.length ? <div className="pt-card overflow-hidden">{existing.map(slot)}</div> : null}
        {missing.length || extras.length ? (
          <section className="flex flex-col gap-2.5">
            <h2 className="pt-h2 m-0">Needed for this role</h2>
            {missing.map(slot)}
            {extrasBlock}
          </section>
        ) : null}
        {!existing.length && !missing.length && !extras.length ? <p className="pt-card m-0 px-4 py-3.5 text-[14.5px] text-[#3f3a48]">This role doesn&apos;t need any documents to apply.</p> : null}
        {laterNote ? (
          <p className="m-0 flex items-start gap-2.5 rounded-2xl bg-[#e0edf7] px-3.5 py-3 text-[13.5px] leading-[1.4] text-[#3f3a48]">
            <LockKeyhole className="mt-px size-4.5 flex-none text-[#1f5f8b]" strokeWidth={2} aria-hidden="true" />
            <span>{laterNote}</span>
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div>
      {existing.length > 0 ? (
        <>
          <SubHead>Already provided</SubHead>
          <div className="flex flex-col">{existing.map(slot)}</div>
        </>
      ) : null}

      {missing.length || extras.length ? (
        <>
          <SubHead className={existing.length ? "mt-5.5" : ""}>Needed for this role</SubHead>
          <div className="flex flex-col">
            {missing.map(slot)}
            {extrasBlock}
          </div>
        </>
      ) : null}

      {!existing.length && !missing.length && !extras.length ? <p className="m-0 text-[15px] text-(--ap-ink-2)">This role doesn&apos;t need any documents to apply.</p> : null}
      {laterNote ? (
        <Note icon={LockKeyhole} className="mt-4">
          {laterNote}
        </Note>
      ) : null}
    </div>
  );
}

const joinNames = (xs: string[]) => (xs.length < 2 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

/** Phone drop box for a document that is not one of the three reusable uploads (design sheet PT_ApplyDocs). */
function PhoneDrop({ title, onFile }: { title: string; onFile: (file: File) => void }) {
  return (
    <label className="relative flex cursor-pointer flex-col items-center gap-1.5 rounded-[20px] border-[1.5px] border-dashed border-(--pt-violet) bg-[#f6eefa] px-4 py-[22px] text-center text-(--pt-violet) focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-(--pt-violet)">
      <Upload className="size-6" strokeWidth={2} aria-hidden="true" />
      <b className="text-[15px]">Upload {title.charAt(0).toLowerCase() + title.slice(1)}</b>
      <span className="text-[12.5px] text-[#625a64]">PDF, JPG or PNG up to 5 MB</span>
      <input
        type="file"
        accept={ACCEPT}
        className="absolute size-px opacity-0"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFile(f);
          e.target.value = "";
        }}
      />
    </label>
  );
}
