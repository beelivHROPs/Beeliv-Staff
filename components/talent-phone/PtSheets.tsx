"use client";

/**
 * Phone sheets for Find jobs (lead 2026-12-23: the old desktop-style Job alert / Filters sheets replaced with the
 * Admin phone sheet pattern, PaSheet values). Same data and stores as the desktop controls; desktop never renders these.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { toast } from "@/components/ui/toast";
import { setJobAlert, useJobAlert, type AlertFreq } from "@/components/applicant/jobs/alert-store";
import { DATE_POSTED_OPTIONS, LOCATIONS, OPTION_GROUPS, type JobFilters, type ListKey } from "@/components/applicant/jobs/filters";

const X = <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>;
const BACK = <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>;
const CHEV = <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#9a929c" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>;
const TICK = <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--pt-violet)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10" /></svg>;

export function PtSheet({ title, open, onClose, onBack, children, foot }: { title: string; open: boolean; onClose: () => void; onBack?: () => void; children: ReactNode; foot?: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const back = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const html = document.documentElement;
    const was = html.style.overflow;
    html.style.overflow = "hidden";
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("keydown", key);
      html.style.overflow = was;
      back?.focus?.();
    };
  }, [open, onClose]);
  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div className="pt pt-sheet-wrap">
      <div className="pt-sheet-dim" onClick={onClose} aria-hidden="true" />
      <div ref={panel} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} className="pt-sheet">
        <span className="pt-sheet-grab" aria-hidden="true" />
        <div className="pt-sheet-head">
          {onBack ? <button type="button" className="pt-sheet-x" aria-label="Back" onClick={onBack}>{BACK}</button> : null}
          <b>{title}</b>
          <button type="button" className="pt-sheet-x" aria-label="Close" onClick={onClose}>{X}</button>
        </div>
        <div className="pt-sheet-body">{children}</div>
        {foot ? <div className="pt-sheet-foot">{foot}</div> : null}
      </div>
    </div>,
    document.body,
  );
}

export function PtSheetRow({ title, sub, selected, onClick, trailing }: { title: ReactNode; sub?: ReactNode; selected?: boolean; onClick?: () => void; trailing?: ReactNode }) {
  return (
    <button type="button" className="pt-sheet-row" aria-pressed={selected} onClick={onClick}>
      <span className="min-w-0 flex-1">{title}{sub ? <span className="pt-sheet-sub">{sub}</span> : null}</span>
      {trailing ?? (selected === undefined ? CHEV : selected ? TICK : null)}
    </button>
  );
}

/* ---------------- Filters ---------------- */

type Group = "loc" | "posted" | ListKey;
const anyOf = (v: string[]) => (v.length ? v.join(", ") : "Any");

export function PtFiltersSheet({ open, onClose, filters, setFilters, onReset, resultCount }: {
  open: boolean;
  onClose: () => void;
  filters: JobFilters;
  setFilters: (fn: (f: JobFilters) => JobFilters) => void;
  onReset: () => void;
  resultCount: number;
}) {
  const [group, setGroup] = useState<Group | null>(null);
  const close = () => { setGroup(null); onClose(); };
  const posted = DATE_POSTED_OPTIONS.find((o) => o.value === filters.posted)?.label ?? "Any time";
  const opt = OPTION_GROUPS.find((g) => g.key === group);
  const title = group === "loc" ? "Location" : group === "posted" ? "Date posted" : opt ? opt.title : "Filters";
  const toggle = (key: ListKey, value: string) => setFilters((f) => ({ ...f, [key]: f[key].includes(value) ? f[key].filter((v) => v !== value) : [...f[key], value] }));
  const show = (
    <button type="button" className="pt-pbtn" onClick={close}>Show {resultCount} role{resultCount === 1 ? "" : "s"}</button>
  );

  return (
    <PtSheet
      title={title}
      open={open}
      onClose={close}
      onBack={group ? () => setGroup(null) : undefined}
      foot={group ? show : <><button type="button" className="pt-gbtn h-12! flex-none px-5!" onClick={onReset}>Reset</button>{show}</>}
    >
      {group === null ? (
        <>
          <PtSheetRow title="Location" sub={filters.loc || "All locations"} onClick={() => setGroup("loc")} />
          {OPTION_GROUPS.map((g) => <PtSheetRow key={g.key} title={g.title} sub={anyOf(filters[g.key])} onClick={() => setGroup(g.key)} />)}
          <PtSheetRow title="Date posted" sub={posted} onClick={() => setGroup("posted")} />
        </>
      ) : group === "loc" ? (
        [{ value: "", label: "All locations" }, ...LOCATIONS.map((l) => ({ value: l, label: l }))].map((o) => (
          <PtSheetRow key={o.value} title={o.label} selected={filters.loc === o.value} onClick={() => setFilters((f) => ({ ...f, loc: o.value }))} />
        ))
      ) : group === "posted" ? (
        DATE_POSTED_OPTIONS.map((o) => (
          <PtSheetRow key={o.value} title={o.label} selected={filters.posted === o.value} onClick={() => setFilters((f) => ({ ...f, posted: o.value }))} />
        ))
      ) : opt ? (
        opt.options.map((o) => <PtSheetRow key={o.value} title={o.value} selected={filters[opt.key].includes(o.value)} onClick={() => toggle(opt.key, o.value)} />)
      ) : null}
    </PtSheet>
  );
}

/* ---------------- Job alert ---------------- */

const FREQS: { f: AlertFreq; sub: string }[] = [
  { f: "Instant", sub: "As soon as a matching role opens" },
  { f: "Daily", sub: "One email a day" },
  { f: "Weekly", sub: "One email a week" },
];

export function PtAlertSheet({ open, onClose, criteria, matchCount }: { open: boolean; onClose: () => void; criteria: string[]; matchCount: number }) {
  const alert = useJobAlert();
  const [picked, setFreq] = useState<AlertFreq | null>(null);
  const freq = picked ?? alert.freq;
  const done = () => { setFreq(null); onClose(); };

  const save = () => {
    setJobAlert({ ...alert, on: true, freq });
    toast.add({ title: `Alert ${alert.on ? "saved" : "created"}. We'll email new matches ${freq === "Instant" ? "as they open" : freq.toLowerCase()}.`, type: "success" });
    done();
  };

  return (
    <PtSheet title="Job alert" open={open} onClose={done} foot={<button type="button" className="pt-pbtn" onClick={save}>{alert.on ? "Save alert" : "Create alert"}</button>}>
      {alert.on ? (
        <PtSheetRow
          title="Alert is on"
          sub={`${matchCount} role${matchCount === 1 ? "" : "s"} match now`}
          trailing={
            <span
              role="switch"
              aria-checked="true"
              aria-label="Turn job alert off"
              className="pt-switch"
              onClick={(e) => { e.stopPropagation(); setJobAlert({ ...alert, on: false }); toast.add({ title: "Job alert turned off" }); done(); }}
            />
          }
        />
      ) : (
        <p className="m-0 pt-1 pb-1 text-[14px] leading-[1.45] text-(--pt-muted)">We&apos;ll email you when a role that matches your search opens. You can stop these at any time.</p>
      )}
      <span className="pt-sheet-cap">Alert me about</span>
      <div className="flex flex-wrap gap-2 py-2">
        {(criteria.length ? criteria : ["Any role", "Any location"]).map((c) => <span key={c} className="pt-crit">{c}</span>)}
      </div>
      <span className="text-[12.5px] text-(--pt-soft)">Change the search or filters to change this.</span>
      <span className="pt-sheet-cap">How often</span>
      <div role="radiogroup" aria-label="How often" className="flex flex-col gap-2 pt-1.5 pb-1">
        {FREQS.map(({ f, sub }) => (
          <label key={f} className={`pt-opt${freq === f ? " on" : ""}`}>
            <input type="radio" name="pt-alert-freq" checked={freq === f} onChange={() => setFreq(f)} />
            <span className="min-w-0 flex-1"><b>{f}</b><span>{sub}</span></span>
          </label>
        ))}
      </div>
    </PtSheet>
  );
}
