"use client";

/**
 * Phone SOPs & training list (artifact PT_Sops): violet "continue" card with a read ring, topic tiles
 * (tap to narrow), one row of status pills, then the SOP rows. Training courses follow in their own
 * card so nothing on desktop is missing on the phone. Search opens a field under the header.
 */
import Link from "next/link";
import { useMemo, useState } from "react";
import { PtIcon } from "@/components/talent-phone/kit";
import { dueLabel } from "@/lib/staff/format";
import { SOP_KIND_LABEL, byDue, continueItem, readSummary, sopStatus } from "@/lib/staff/sops/derive";
import type { SopItem, SopStatus } from "@/lib/staff/sops/types";
import type { TrainingAssignment } from "@/lib/staff/types";

const KIND_TILE: Record<SopItem["kind"], { bg: string; fg: string }> = {
  video: { bg: "#fde7dc", fg: "#8a3b12" },
  document: { bg: "#e0edf7", fg: "#1f5f8b" },
  page: { bg: "#dcf1e4", fg: "#1d6b3f" },
};
const TOPIC_TINT = [
  { bg: "#f6ecd9", fg: "#7a5d1e" },
  { bg: "#e6e0f6", fg: "#4f3aa8" },
  { bg: "#dcf1e4", fg: "#1d6b3f" },
  { bg: "#e0edf7", fg: "#1f5f8b" },
  { bg: "#fde7dc", fg: "#8a3b12" },
];
const STATUS_LINE: Record<SopStatus, { dot: string; text: string }> = {
  new: { dot: "#c9a24a", text: "New · not started" },
  "sign-off": { dot: "#4f3aa8", text: "In progress · needs your sign-off" },
  read: { dot: "#1d6b3f", text: "Completed" },
};
const FILTERS: { key: SopStatus; label: string }[] = [
  { key: "new", label: "Assigned" },
  { key: "sign-off", label: "In progress" },
  { key: "read", label: "Completed" },
];
const LIST = "/staff/sops-training";
const href = (id: string) => `${LIST}/${encodeURIComponent(id)}`;

export function PtSops({ items, training }: { items: SopItem[]; training: TrainingAssignment[] }) {
  const [searching, setSearching] = useState(false);
  const [q, setQ] = useState("");
  const [topic, setTopic] = useState<string | null>(null);
  const counts = useMemo(() => ({ new: 0, "sign-off": 0, read: 0, ...Object.fromEntries(FILTERS.map((f) => [f.key, items.filter((s) => sopStatus(s) === f.key).length])) }) as Record<SopStatus, number>, [items]);
  // Start on the first pill that has something in it.
  const [status, setStatus] = useState<SopStatus>(() => FILTERS.find((f) => items.some((s) => sopStatus(s) === f.key))?.key ?? "new");

  const topics = useMemo(() => {
    const m = new Map<string, number>();
    items.forEach((s) => m.set(s.category, (m.get(s.category) ?? 0) + 1));
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [items]);
  const needle = q.trim().toLowerCase();
  const shown = items
    .filter((s) => (needle ? `${s.title} ${s.category}`.toLowerCase().includes(needle) : sopStatus(s) === status) && (!topic || s.category === topic))
    .sort(byDue);
  const next = continueItem(items);
  const sum = readSummary(items);

  return (
    <div className="pt">
      <div className="pt-top">
        <Link href="/staff/more" className="pt-rb" aria-label="Back">{PtIcon.back(18)}</Link>
        <h1 className="pt-tt m-0">SOPs &amp; training</h1>
        <button type="button" className="pt-rb" aria-label={searching ? "Close search" : "Search"} aria-expanded={searching} onClick={() => { setSearching((v) => !v); setQ(""); }}>
          {searching ? <span aria-hidden="true" className="text-[20px] leading-none">×</span> : PtIcon.search(18)}
        </button>
      </div>
      <div className="pt-body" style={{ gap: 14 }}>
        {searching ? (
          <input autoFocus type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search SOPs" aria-label="Search SOPs" className="h-12 w-full rounded-2xl border border-[#e6e0ea] bg-white px-4 text-[15px] outline-none focus:border-[#4f3aa8]" />
        ) : null}

        {items.length === 0 && training.length === 0 ? (
          <div className="flex flex-col items-center gap-2.5 px-6 py-16 text-center">
            <span className="flex size-16 items-center justify-center rounded-[20px] bg-[#e2dcf6] text-[#4f3aa8]">{PtIcon.doc(28)}</span>
            <b className="text-[18px]">Nothing to read yet</b>
            <span className="text-[15px] text-[#625a64]">SOPs and training Beeliv assigns to you will show here.</span>
          </div>
        ) : null}

        {!needle && next ? <ContinueCard item={next.item} resumed={next.resumed} read={sum.read} total={sum.total} /> : null}

        {!needle && topics.length > 1 ? (
          <section className="flex flex-col gap-1.5">
            <h2 className="pt-h2">Topics</h2>
            <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pt-0.5 pb-3 [scrollbar-width:none]" style={{ scrollSnapType: "x mandatory", scrollPaddingInline: 16 }}>
              {topics.map(([name, n], i) => {
                const t = TOPIC_TINT[i % TOPIC_TINT.length];
                const on = topic === name;
                return (
                  <button key={name} type="button" data-pt-tile="" aria-pressed={on} onClick={() => setTopic(on ? null : name)} className="flex w-[132px] flex-none flex-col gap-[18px] rounded-[22px] p-3.5 text-left" style={{ background: t.bg, scrollSnapAlign: "start", boxShadow: on ? `inset 0 0 0 2px ${t.fg}` : undefined }}>
                    <span className="flex size-9 items-center justify-center rounded-xl bg-white" style={{ color: t.fg }}>{PtIcon.doc(18)}</span>
                    <span>
                      <b className="block truncate text-[15.5px]">{name}</b>
                      <span className="text-[13px] text-[#4a434c]">{n} {n === 1 ? "SOP" : "SOPs"}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        ) : null}

        {items.length > 0 ? (
          <>
            {!needle ? (
              <div role="group" aria-label="Show" className="flex gap-2 overflow-x-auto [scrollbar-width:none]">
                {FILTERS.map((f) => (
                  <button key={f.key} type="button" aria-pressed={status === f.key} onClick={() => setStatus(f.key)} className={`flex h-10 flex-none items-center rounded-full px-4 text-[14px] font-bold ${status === f.key ? "bg-[#2c1f6e] text-white" : "bg-white text-[#4a434c] shadow-[0_1px_2px_rgba(28,18,40,.06),0_4px_10px_-6px_rgba(28,18,40,.16)]"}`}>
                    {f.label} {counts[f.key]}
                  </button>
                ))}
              </div>
            ) : null}
            {shown.length === 0 ? (
              <div className="pt-card px-4 py-6 text-center text-[14.5px] text-[#625a64]">{needle ? "No SOPs match your search." : topic ? `Nothing here in ${topic}.` : "Nothing here right now."}</div>
            ) : (
              <div className="pt-card overflow-hidden">
                {shown.map((s, i) => <SopRow key={s.id} item={s} first={i === 0} />)}
              </div>
            )}
          </>
        ) : null}

        {!needle && training.length > 0 ? (
          <section className="flex flex-col gap-1.5">
            <h2 className="pt-h2">Training courses</h2>
            <div className="pt-card overflow-hidden">
              {training.map((t, i) => (
                <Link key={t.id} href={href(t.id)} className={`flex min-h-[72px] items-center gap-3.5 px-4 py-2.5 ${i ? "border-t border-[#f3f0f5]" : ""}`}>
                  <span className="flex size-11 flex-none items-center justify-center rounded-[14px] bg-[#e6e0f6] text-[#4f3aa8]">{PtIcon.award(22)}</span>
                  <span className="min-w-0 flex-1 leading-snug">
                    <b className="block truncate text-[15.5px]">{t.training.title}</b>
                    <span className="block text-[13px] text-[#625a64]">{[t.training.durationMinutes ? `${t.training.durationMinutes} min` : null, t.dueDate && t.status !== "completed" ? dueLabel(t.dueDate) : null].filter(Boolean).join(" · ") || "Training"}</span>
                    <span className="flex items-center gap-1.5 text-[13px] font-bold text-[#4a434c]">
                      <span className="size-2 rounded-full" style={{ background: t.status === "completed" ? "#1d6b3f" : t.status === "in-progress" ? "#4f3aa8" : "#c9a24a" }} />
                      {t.status === "completed" ? "Completed" : t.status === "in-progress" ? `In progress · ${t.progress}%` : "Not started"}
                    </span>
                  </span>
                  <span className="text-[#a39ba6]">{PtIcon.chev(18)}</span>
                </Link>
              ))}
            </div>
          </section>
        ) : null}
        {items.length > 0 || training.length > 0 ? <p className="m-0 px-1 text-[13px] leading-[1.45] text-(--pt-muted)">Tap an SOP or training to open it. Use search to find one by name.</p> : null}
      </div>
    </div>
  );
}

function ContinueCard({ item, resumed, read, total }: { item: SopItem; resumed: boolean; read: number; total: number }) {
  const C = 2 * Math.PI * 26;
  const frac = total ? read / total : 0;
  return (
    <Link href={href(item.id)} className="relative flex flex-col gap-3.5 overflow-hidden rounded-[26px] bg-[#5a44bb] p-5 text-white shadow-[0_20px_36px_-20px_#4f3aa8]">
      <span aria-hidden="true" className="absolute -top-[60px] -right-[50px] size-[200px] rounded-full border-[1.5px] border-white/15" />
      <span aria-hidden="true" className="absolute -top-5 -right-2.5 size-[120px] rounded-full border-[1.5px] border-white/10" />
      <span className="relative flex items-start gap-3">
        <span className="min-w-0 flex-1">
          <span className="text-[11.5px] font-extrabold tracking-[.08em] text-[#e9d7a6] uppercase">{resumed ? "Continue where you left off" : "Up next"}</span>
          <span className="mt-2 block"><b className="text-[34px] leading-none text-white!">{read}</b><span className="text-[14px] text-white/80!"> of {total} read</span></span>
          <b className="mt-2.5 block text-[19px] leading-snug text-white!">{item.title}</b>
          <span className="mt-0.5 block text-[13.5px] text-white/80!">
            {item.category}
            {item.needsSignOff && !item.signedOff ? " · needs your sign-off" : ""}
            {item.dueDate ? ` · ${dueLabel(item.dueDate)}` : ""}
          </span>
        </span>
        <span className="relative size-16 flex-none">
          <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true">
            <circle cx="32" cy="32" r="26" fill="none" stroke="rgba(255,255,255,.14)" strokeWidth="6" />
            <circle cx="32" cy="32" r="26" fill="none" stroke="#e9d7a6" strokeWidth="6" strokeLinecap="round" strokeDasharray={`${(frac * C).toFixed(1)} ${C.toFixed(1)}`} transform="rotate(-90 32 32)" />
          </svg>
          <b className="absolute inset-0 flex items-center justify-center text-[15px] text-white!">{read}/{total}</b>
        </span>
      </span>
      <span className="relative flex h-[50px] items-center justify-center rounded-full bg-white text-[15.5px] font-extrabold text-[#4f3aa8]">{resumed ? "Continue reading" : "Start reading"}</span>
    </Link>
  );
}

function SopRow({ item, first }: { item: SopItem; first: boolean }) {
  const t = KIND_TILE[item.kind];
  const st = STATUS_LINE[sopStatus(item)];
  const meta = [item.kind === "document" && item.file ? "PDF" : item.kind === "page" ? "Link" : SOP_KIND_LABEL[item.kind], item.minutes ? `${item.minutes} min` : null, item.dueDate ? dueLabel(item.dueDate) : "no due date"].filter(Boolean).join(" · ");
  return (
    <Link href={href(item.id)} className={`flex min-h-[72px] items-center gap-3.5 px-4 py-2.5 ${first ? "" : "border-t border-[#f3f0f5]"}`}>
      <span className="pt-tone flex size-11 flex-none items-center justify-center rounded-[14px]" style={{ background: t.bg, color: t.fg, ["--tf" as string]: t.fg }}>{item.kind === "video" ? PtIcon.video(22) : item.kind === "page" ? PtIcon.eye(22) : PtIcon.doc(22)}</span>
      <span className="min-w-0 flex-1 leading-snug">
        <b className="block truncate text-[15.5px]">{item.title}</b>
        <span className="block text-[13px] text-[#625a64]">{meta}</span>
        <span className="flex items-center gap-1.5 text-[13px] font-bold text-[#4a434c]"><span className="size-2 rounded-full" style={{ background: st.dot }} />{st.text}</span>
      </span>
      <span className="text-[#a39ba6]">{PtIcon.chev(18)}</span>
    </Link>
  );
}
