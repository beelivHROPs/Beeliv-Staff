"use client";

/**
 * Documents on phones (design sheet PT_ADocuments; lead 2026-12-23). Back + centred title, cards of rows
 * (coloured tile, name, one grey line, status chip). Tapping a row opens its actions in the phone sheet.
 * Same data and actions as the desktop page (DocumentsBody / LiveDocuments): nothing the desktop can do is lost.
 * Desktop never renders this.
 */
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "@/components/ui/toast";
import { DocumentPreviewDialog } from "@/components/shared/documents/DocumentPreview";
import { intakeFile } from "@/components/shared/documents/intake";
import { applicantFileKey } from "@/lib/demo-files/keys";
import { useDemoFileMeta, useDemoFilesEnabled } from "@/lib/demo-files/hooks";
import { downloadDemoFile, formatBytes } from "@/lib/demo-files/store";
import { DOCUMENT_TYPES, documentTypeOf, type DocumentTypeInfo } from "@/lib/applicant/reference-data";
import { addOptionalDocument, fulfilPreEmploymentDocument, replaceDocumentFile, useApplicantStore, useIsLiveApplicant } from "@/lib/applicant/service";
import { formatDate, formatDueLabel } from "@/lib/applicant/time";
import type { ApplicantDocument, DocumentTypeKey } from "@/lib/applicant/types";
import type { UploadSlot } from "@/lib/applicant/uploads/types";
import { SlotReplace } from "@/components/applicant/apply/UploadSlot";
import { confirmAction } from "@/components/applicant/ConfirmDialog";
import { documentStatus } from "@/components/applicant/document-meta";
import { RefreshCw } from "@/components/applicant/icons";
import { PtBell, PtChip, PtIcon, type PtTone } from "./kit";
import { PtSheet, PtSheetRow } from "./PtSheets";

const SHIELD = (s = 20) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z" /></svg>;
const ACCEPT = ".pdf,.jpg,.jpeg,.png";
const newDocId = (type: string) => `doc-${type}-${Date.now()}`;

type TileTone = "ok" | "in" | "wn";

function toneOf(d: Pick<ApplicantDocument, "status">): PtTone {
  return d.status === "verified" ? "ok" : d.status === "pending-review" ? "in" : "wn";
}

/** One row of the design: tile, name, grey line, chip. A button so the whole row opens its actions. */
function Row({ tone, icon, name, sub, chip, chipTone, onClick, id }: { tone: TileTone; icon: ReactNode; name: string; sub: string; chip: string; chipTone: PtTone; onClick: () => void; id?: string }) {
  return (
    <button type="button" id={id} onClick={onClick} className="pt-row w-full scroll-mt-24 border-x-0 border-b-0 bg-transparent text-left" data-tone={tone}>
      <span className="pt-ic">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="pt-nm">{name}</span>
        <span className="pt-sub">{sub}</span>
      </span>
      <PtChip tone={chipTone}>{chip}</PtChip>
    </button>
  );
}

function Top({ title }: { title: string }) {
  return (
    <div className="pt-top">
      <h1 className="pt-h1 min-w-0 flex-1">{title}</h1>
      <PtBell />
    </div>
  );
}

/** Dashed upload box (phone apply design): tap to choose a file. */
function DropBox({ label, onFile }: { label: string; onFile: (f: File) => void }) {
  return (
    <label className="relative flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl border-2 border-dashed border-[#cdb3da] bg-[#fbf7fd] px-4 py-6 text-center">
      <span className="text-(--pt-violet)">{PtIcon.upload(24)}</span>
      <b className="text-[15px]">{label}</b>
      <span className="text-[13px] text-(--pt-muted)">PDF, JPG or PNG up to 5 MB</span>
      <input type="file" accept={ACCEPT} className="absolute size-px opacity-0" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onFile(f); }} />
    </label>
  );
}

/* ------------------------------------------------------------------ */

export function PtDocuments() {
  const live = useIsLiveApplicant();
  return live ? <LiveDocs /> : <DemoDocs />;
}

/* ---------- Real applicant: the CV, photo and ID kept on Beeliv's server ---------- */

type Current = { fileName: string; size: number; review: string } | null;
const LIVE_ROWS: { slot: UploadSlot; name: string }[] = [
  { slot: "cv", name: "CV" },
  { slot: "passport-photo", name: "Passport photograph" },
  { slot: "valid-id", name: "Valid ID (e.g. NIN slip)" },
];
const LIVE_REVIEW: Record<string, { chip: string; tone: PtTone; line: string }> = {
  verified: { chip: "Verified", tone: "ok", line: "Verified by Beeliv" },
  pending: { chip: "In review", tone: "in", line: "Waiting for Beeliv to check" },
  not_requested: { chip: "Saved", tone: "mu", line: "Saved" },
  resubmission_required: { chip: "New copy", tone: "wn", line: "Beeliv asked for a new copy" },
  rejected: { chip: "Not accepted", tone: "ro", line: "Upload a new copy" },
};
const kb = (n: number) => (n < 1_000_000 ? `${Math.max(1, Math.round(n / 1000))} KB` : `${(n / 1_000_000).toFixed(1)} MB`);

function LiveDocs() {
  const [current, setCurrent] = useState<Record<string, Current> | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/api/applicant/documents/summary", { method: "POST", credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json" }, body: "{}" })
      .then((r) => r.json())
      .then((j: { ok?: boolean; items?: { slot: string; current: Current }[] }) => {
        if (!alive) return;
        const out: Record<string, Current> = {};
        for (const i of j?.ok === true && Array.isArray(j.items) ? j.items : []) out[i.slot] = i.current ? { fileName: i.current.fileName, size: i.current.size, review: i.current.review } : null;
        setCurrent(out);
      })
      .catch(() => alive && setCurrent({}));
    return () => { alive = false; };
  }, []);

  return (
    <div className="pt">
      <Top title="Documents" />
      <div className="pt-body">
        {current === null ? (
          <div className="pt-card p-5 text-[14px] text-(--pt-muted)" role="status">Loading your documents...</div>
        ) : (
          <div className="pt-card overflow-hidden">
            {LIVE_ROWS.map(({ slot, name }) => {
              const c = current[slot];
              const r = c ? LIVE_REVIEW[c.review] ?? LIVE_REVIEW.not_requested : null;
              return (
                <SlotReplace
                  key={slot}
                  slot={slot}
                  verified={c?.review === "verified"}
                  render={(p) => (
                    <div className="border-t border-(--pt-line) first:border-t-0">
                      <Row
                        tone={!c ? "wn" : c.review === "verified" ? "ok" : "in"}
                        icon={!c ? PtIcon.upload(18) : c.review === "verified" ? SHIELD(18) : PtIcon.doc(18)}
                        name={name}
                        sub={c ? [c.fileName, kb(c.size)].join(" · ") : "Not added yet · tap to upload"}
                        chip={r ? r.chip : "To upload"}
                        chipTone={r ? r.tone : "wn"}
                        onClick={() => !p.busy && p.replace()}
                      />
                      {p.input}
                      {p.status ? <div className="grid px-3.5 pb-3 [&:not(:has(>div))]:p-0">{p.status}</div> : null}
                    </div>
                  )}
                />
              );
            })}
          </div>
        )}
        <p className="m-0 px-1 text-[13px] leading-[1.45] text-(--pt-muted)">Saved privately with Beeliv and checked for viruses. Only Beeliv&apos;s team can open them. Tap a document to replace it.</p>
      </div>
    </div>
  );
}

/* ---------- Sample mode: the full document list (same as desktop) ---------- */

function DemoDocs() {
  const store = useApplicantStore();
  const requested = store.documents.filter((d) => d.category === "pre-employment" && d.forApplicationId && d.status === "action-required");
  const applicationDocs = store.documents.filter((d) => !requested.includes(d));
  const sentBack = applicationDocs.filter((d) => d.status === "action-required");
  const onFile = applicationDocs.filter((d) => d.status !== "action-required");
  const docApps = store.applications.filter((a) => a.lifecycle === "submitted" && a.stage === 3);
  const [adding, setAdding] = useState(false);
  const [checklist, setChecklist] = useState(false);
  const [view, setView] = useState<"todo" | "onfile">("todo");

  // Deep links (#doc-<id>) from a notification or the application page.
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (!id) return;
    const t = window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: "center" }), 250);
    return () => window.clearTimeout(t);
  }, []);

  if (store.documents.length === 0) {
    return (
      <div className="pt">
        <Top title="Documents" />
        <div className="pt-body">
          <div className="pt-card flex flex-col items-center gap-3 px-5 py-8 text-center">
            <span className="pt-ic">{PtIcon.doc(18)}</span>
            <b className="text-[16px]">No documents yet</b>
            <span className="text-[14px] text-(--pt-muted)">Your CV, photo and ID live here once you add them. You upload each one once and reuse it on every application.</span>
            <Link href="/applicant/jobs" className="pt-pbtn mt-1">Find a role to apply for</Link>
            <Link href="/applicant/profile" className="text-[14px] font-bold text-(--pt-violet)">Complete my profile</Link>
          </div>
        </div>
      </div>
    );
  }

  const todoCount = requested.length + sentBack.length + docApps.length;
  const showTodo = view === "todo" && todoCount > 0;
  return (
    <div className="pt">
      <Top title="Documents" />
      <div className="pt-body">
        <div className="pt-seg" role="group" aria-label="Documents">
          <button type="button" aria-pressed={showTodo} onClick={() => setView("todo")}>To do {todoCount}</button>
          <button type="button" aria-pressed={!showTodo} onClick={() => setView("onfile")}>On file {onFile.length}</button>
        </div>
        {showTodo ? (
          <div className="pt-card overflow-hidden">
            {requested.map((r) => {
              const app = store.applications.find((a) => a.id === r.forApplicationId);
              return <RequestRow key={r.id} doc={r} forLabel={app ? `${app.role} · ${app.company}` : ""} />;
            })}
            {sentBack.map((d) => <ResubmitRow key={d.id} doc={d} />)}
            {docApps.map((a) => (
              <Link key={a.id} href={`/applicant/applications/${a.id}/documentation`} className="pt-row">
                <span className="pt-ic">{PtIcon.pen(18)}</span>
                <span className="min-w-0 flex-1">
                  <span className="pt-nm">Documentation form</span>
                  <span className="pt-sub">{a.role} · {a.company}</span>
                </span>
                <PtChip tone="wn">To do</PtChip>
              </Link>
            ))}
          </div>
        ) : onFile.length ? (
          <div className="pt-card overflow-hidden">{onFile.map((d) => <OnFileRow key={d.id} doc={d} />)}</div>
        ) : (
          <div className="pt-card px-5 py-6 text-center text-[14px] text-(--pt-muted)">Add your CV, a passport photograph and a valid ID. They are saved once and reused on every application.</div>
        )}
        <p className="m-0 px-1 text-[13px] leading-[1.45] text-(--pt-muted)">
          Saved once and reused on every application. Only verified files are shared with employers.{" "}
          <button type="button" className="font-bold text-(--pt-violet)" onClick={() => setChecklist(true)}>See the checklist</button>
        </p>
        <button type="button" className="pt-gbtn self-start" onClick={() => setAdding(true)}>Upload a document</button>
      </div>

      <AddSheet open={adding} onClose={() => setAdding(false)} />
      <ChecklistSheet open={checklist} onClose={() => setChecklist(false)} documents={store.documents} />
    </div>
  );
}

/** Requested by Beeliv (pre-employment): upload a file, or add two references. */
function RequestRow({ doc: r, forLabel }: { doc: ApplicantDocument; forLabel: string }) {
  const [open, setOpen] = useState(false);
  const ownerName = useApplicantStore().profile.fullName;
  const [refs, setRefs] = useState({ n1: "", c1: "", n2: "", c2: "" });
  const [tried, setTried] = useState(false);
  const ready = refs.n1.trim() && refs.c1.trim() && refs.n2.trim() && refs.c2.trim();

  async function accept(file: File) {
    const size = await intakeFile(file, applicantFileKey(r), ownerName, r.name);
    if (size === false) return;
    void fulfilPreEmploymentDocument(r.id, file.name, size);
    toast.add({ title: "Submitted. Beeliv will review it within 1 working day.", type: "success" });
    setOpen(false);
  }
  const field = (k: keyof typeof refs, label: string, placeholder: string, err: string) => (
    <label className="flex flex-col gap-1.5">
      <span className="text-[14px] font-bold text-(--pt-ink-2)">{label}</span>
      <input value={refs[k]} onChange={(e) => setRefs({ ...refs, [k]: e.target.value })} placeholder={placeholder} aria-invalid={tried && !refs[k].trim() ? true : undefined} className="h-12 rounded-xl border border-[#e6e0ea] bg-white px-3.5 text-base text-(--pt-ink) outline-none focus:border-(--pt-violet)" />
      {tried && !refs[k].trim() ? <span className="text-[13px] text-[#b4232f]">{err}</span> : null}
    </label>
  );

  return (
    <>
      <Row
        id={`doc-${r.id}`}
        tone="wn"
        icon={PtIcon.upload(18)}
        name={r.name}
        sub={[forLabel ? `Needed for ${forLabel.split(" · ")[0]}` : "", r.due ? formatDueLabel(r.due) : ""].filter(Boolean).join(" · ") || "Requested by Beeliv"}
        chip={r.isReferenceForm ? "To add" : "To upload"}
        chipTone="wn"
        onClick={() => setOpen(true)}
      />
      <PtSheet
        title={r.name}
        open={open}
        onClose={() => setOpen(false)}
        foot={r.isReferenceForm ? <button type="button" className="pt-pbtn" onClick={() => { if (!ready) return setTried(true); void fulfilPreEmploymentDocument(r.id, "Two references added"); toast.add({ title: "References saved", type: "success" }); setOpen(false); }}>Save references</button> : undefined}
      >
        <div className="flex flex-col gap-3.5 pb-1">
          {forLabel ? <p className="m-0 text-[14px] text-(--pt-muted)">For {forLabel}{r.due ? ` · ${formatDueLabel(r.due).toLowerCase()}` : ""}</p> : null}
          {r.description ? <p className="m-0 text-[14.5px] leading-[1.45] text-(--pt-ink-2)">{r.description}</p> : null}
          {r.hasTemplate ? <PtSheetRow title="Download the template" sub="Fill it in, sign it, then upload it here" onClick={() => toast.add({ title: "Guarantor form template downloaded", type: "success" })} /> : null}
          {r.isReferenceForm ? (
            <>
              <b className="text-[16px]">Reference 1</b>
              {field("n1", "Name and role", "e.g. Tunde A., Restaurant Manager", "Enter your first reference's name and role.")}
              {field("c1", "Phone or email", "How Beeliv can reach them", "Enter a phone number or email for reference 1.")}
              <b className="mt-1 text-[16px]">Reference 2</b>
              {field("n2", "Name and role", "e.g. Amaka O., Head Chef", "Enter your second reference's name and role.")}
              {field("c2", "Phone or email", "How Beeliv can reach them", "Enter a phone number or email for reference 2.")}
            </>
          ) : (
            <DropBox label={`Upload ${r.name.toLowerCase()}`} onFile={(f) => void accept(f)} />
          )}
        </div>
      </PtSheet>
    </>
  );
}

/** Beeliv asked for a new copy: HR's reason, the date, one upload. */
function ResubmitRow({ doc: d }: { doc: ApplicantDocument }) {
  const [open, setOpen] = useState(false);
  const ownerName = useApplicantStore().profile.fullName;
  async function accept(file: File) {
    const size = await intakeFile(file, applicantFileKey(d), ownerName, d.name);
    if (size === false) return;
    void fulfilPreEmploymentDocument(d.id, file.name, size);
    toast.add({ title: "Sent. Beeliv will review it within 1 working day.", type: "success" });
    setOpen(false);
  }
  return (
    <>
      <Row id={`doc-${d.id}`} tone="wn" icon={PtIcon.upload(18)} name={d.name} sub="Beeliv asked for a new copy" chip="To upload" chipTone="wn" onClick={() => setOpen(true)} />
      <PtSheet title={d.name} open={open} onClose={() => setOpen(false)}>
        <div className="flex flex-col gap-3.5 pb-1">
          {d.resubmission ? (
            <div className="rounded-2xl bg-[#fff4d6] p-3.5">
              <span className="block text-[12.5px] font-bold text-[#7a5d1e]">Asked on {formatDate(d.resubmission.requestedAt)}</span>
              <p className="m-0 mt-1 text-[14.5px] leading-[1.45] text-(--pt-ink)">{d.resubmission.reason}</p>
            </div>
          ) : null}
          <DropBox label="Upload a new file" onFile={(f) => void accept(f)} />
        </div>
      </PtSheet>
    </>
  );
}

/** A document on file: View, Download, Replace. The three application files replace through the real upload adapter. */
function OnFileRow({ doc: d }: { doc: ApplicantDocument }) {
  const typeKey = documentTypeOf(d)?.key;
  const slot = typeKey === "cv" || typeKey === "passport-photo" || typeKey === "valid-id" ? typeKey : null;
  const ok = d.status === "verified";
  const replaceRef = useRef<HTMLInputElement>(null);
  const demo = useDemoFilesEnabled();
  const ownerName = useApplicantStore().profile.fullName;
  const fileKey = applicantFileKey(d);
  const legacyReplace = () => {
    if (!ok) return replaceRef.current?.click();
    confirmAction({ tone: "caution", icon: RefreshCw, title: `Replace your verified ${d.name}?`, description: "Choose the new file on the next step.", points: ["The new file goes back to review before it's shared with employers."], confirmLabel: "Choose new file", onConfirm: () => replaceRef.current?.click() });
  };
  const legacyInput = (
    <input
      ref={replaceRef}
      type="file"
      accept={ACCEPT}
      className="sr-only"
      tabIndex={-1}
      aria-hidden="true"
      onChange={(e) => {
        const f = e.target.files?.[0];
        e.target.value = "";
        if (!f) return;
        if (!demo) return void toast.add({ title: `${f.name} selected`, description: `Replacing your ${d.name} isn't connected in this preview. Nothing was changed.` });
        void intakeFile(f, fileKey, ownerName, d.name).then((size) => {
          if (size === false) return;
          void replaceDocumentFile(d.id, f.name, size);
          toast.add({ title: `${d.name} replaced. Beeliv will review it within 1 working day.`, type: "success" });
        });
      }}
    />
  );
  return slot ? <SlotReplace slot={slot} verified={ok} render={(p) => <OnFileView doc={d} p={p} />} /> : <OnFileView doc={d} p={{ replace: legacyReplace, busy: false, input: legacyInput, status: null }} />;
}

function OnFileView({ doc: d, p }: { doc: ApplicantDocument; p: { replace: () => void; busy: boolean; input: ReactNode; status: ReactNode } }) {
  const [open, setOpen] = useState(false);
  const [viewing, setViewing] = useState(false);
  const fileKey = applicantFileKey(d);
  const meta = useDemoFileMeta(fileKey);
  const demo = useDemoFilesEnabled();
  const ownerName = useApplicantStore().profile.fullName;
  const ok = d.status === "verified";
  const status = documentStatus(d);
  const example = documentTypeOf(d)?.key === "valid-id" && d.description ? d.description : null;
  const used = d.usedInApplicationIds.length;
  const line = ok ? "Checked by Beeliv" : [d.fileName, d.uploadedOn ? formatDate(d.uploadedOn) : null].filter(Boolean).join(" · ") || "Waiting for Beeliv to check";
  return (
    <div className="border-t border-(--pt-line) first:border-t-0">
      <Row id={`doc-${d.id}`} tone={ok ? "ok" : "in"} icon={ok ? SHIELD(18) : PtIcon.doc(18)} name={example ? `${d.name} · ${example}` : d.name} sub={line} chip={status.label} chipTone={toneOf(d)} onClick={() => setOpen(true)} />
      {p.input}
      {p.status ? <div className="grid px-3.5 pb-3 [&:not(:has(>div))]:p-0">{p.status}</div> : null}
      <PtSheet title={d.name} open={open} onClose={() => setOpen(false)}>
        <p className="m-0 pb-1 text-[13.5px] text-(--pt-muted)">
          {[d.fileName, d.size, d.uploadedOn ? formatDate(d.uploadedOn) : null].filter(Boolean).join(" · ")}
          <span className="block">{used ? `Used in ${used} application${used === 1 ? "" : "s"} · reused automatically` : "Not used yet · reused automatically"}</span>
        </p>
        <PtSheetRow title="View" onClick={() => { setOpen(false); if (meta) setViewing(true); else toast.add({ title: "Opens a secure preview", description: demo ? "This sample has no file. Replace it with a real one to try the preview." : undefined }); }} />
        <PtSheetRow
          title="Download"
          onClick={() => {
            setOpen(false);
            if (meta) void downloadDemoFile(fileKey).then((done) => done || toast.add({ title: "We couldn't open this document", description: "Please try again in a moment.", type: "error" }));
            else toast.add({ title: `Downloads ${d.fileName ?? d.name}`, description: demo ? "This sample has no file. Replace it with a real one to try the download." : "File storage isn't connected in this preview." });
          }}
        />
        <PtSheetRow title="Replace" sub={ok ? "The new file goes back to review" : undefined} onClick={() => { setOpen(false); if (!p.busy) p.replace(); }} />
      </PtSheet>
      {viewing && meta ? <DocumentPreviewDialog fileKey={fileKey} title={d.name} ownerName={ownerName} label={d.name} canReplace onReplaced={(m) => void replaceDocumentFile(d.id, m.name, formatBytes(m.size))} onClose={() => setViewing(false)} /> : null}
    </div>
  );
}

/** "Upload a document": pick one of the optional types, then the file. */
function AddSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ownerName = useApplicantStore().profile.fullName;
  const options = DOCUMENT_TYPES.filter((t) => t.selfAdd);
  async function accept(info: DocumentTypeInfo, file: File) {
    const id = newDocId(info.key);
    const size = await intakeFile(file, applicantFileKey({ id, docType: info.key as DocumentTypeKey }), ownerName, info.label);
    if (size === false) return;
    void addOptionalDocument(info.key, file.name, size, id);
    toast.add({ title: `${info.label} added. Beeliv will review it within 1 working day.`, type: "success" });
    onClose();
  }
  return (
    <PtSheet title="Upload a document" open={open} onClose={onClose}>
      <p className="m-0 pb-1 text-[14px] text-(--pt-muted)">Choose what you are adding. PDF, JPG or PNG up to 5 MB.</p>
      {options.map((t) => (
        <label key={t.key} className="pt-sheet-row relative">
          <span className="pt-ic">{PtIcon.upload(18)}</span>
          <span className="min-w-0 flex-1">{t.label}<span className="pt-sheet-sub">{t.example ? t.example.charAt(0).toUpperCase() + t.example.slice(1) : t.required}</span></span>
          <span className="text-[#9a929c]">{PtIcon.chev(18)}</span>
          <input type="file" accept={ACCEPT} className="absolute size-px opacity-0" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void accept(t, f); }} />
        </label>
      ))}
    </PtSheet>
  );
}

const RANK = { verified: 2, "pending-review": 1, "action-required": 0 } as const;

/** Module 1 §3 checklist: every type, whether it is needed, and its status. */
function ChecklistSheet({ open, onClose, documents }: { open: boolean; onClose: () => void; documents: ApplicantDocument[] }) {
  const rows = DOCUMENT_TYPES.map((t) => ({ t, best: documents.filter((d) => documentTypeOf(d)?.key === t.key).sort((a, b) => RANK[b.status] - RANK[a.status])[0] }));
  return (
    <PtSheet title="Document checklist" open={open} onClose={onClose}>
      <p className="m-0 pb-1 text-[14px] text-(--pt-muted)">You don&apos;t need everything to apply. Pre-employment documents are only requested once you reach that stage.</p>
      {(["application", "pre-employment"] as const).map((cat) => (
        <div key={cat}>
          <span className="pt-sheet-cap">{cat === "application" ? "Application documents" : "Pre-employment documents"}</span>
          {rows.filter((r) => r.t.category === cat).map(({ t, best }) => {
            const s = best ? documentStatus(best) : null;
            return (
              <div key={t.key} className="pt-sheet-row cursor-default">
                <span className="min-w-0 flex-1">{t.label}<span className="pt-sheet-sub">{t.required}</span></span>
                {s && best ? <PtChip tone={toneOf(best)}>{s.label}</PtChip> : <span className="text-[13px] text-(--pt-muted)">Not yet</span>}
              </div>
            );
          })}
        </div>
      ))}
    </PtSheet>
  );
}
