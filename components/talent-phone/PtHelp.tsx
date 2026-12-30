"use client";

/**
 * Stage 3 phone Help & support (design sheet PT_AHelp): back + centred title, no bottom bar;
 *   the tinted Beeliv team card, one full-width "Message Beeliv" button (opens the support chat; no icon, locked rule),
 *   "Quick answers" = one card of question rows (34px tile, question, chevron) that open the answer in a sheet.
 * Added (desktop parity, not on the sheet): a "Contact Beeliv" card with the published phone, email and office, and a
 * link to open messages. The team card promises no reply time (HelpBody: no unconfirmed timelines).
 */
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { FAQS, type Faq } from "@/components/applicant/HelpBody";
import { supportChat, useSupportChat } from "@/lib/shared/support-chat";
import { CONTACT_INFO } from "@/lib/public-site/contact-content";
import { PtAvatar, PtBell, PtIcon } from "./kit";
import { PtSheet } from "./PtSheets";

const i = (d: ReactNode, s = 19) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
);
const Q = i(<><circle cx="12" cy="12" r="8" /><path d="M9.8 9.5a2.3 2.3 0 0 1 4.4.8c0 1.6-2.2 2-2.2 3.4M12 16.5v.3" /></>);
const PHONE = i(<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />);
const MAIL = i(<><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></>);
const PIN = i(<><path d="M12 21s-6-5.3-6-10a6 6 0 0 1 12 0c0 4.7-6 10-6 10z" /><circle cx="12" cy="11" r="2.2" /></>);

/** The shared row tile (pt-ic: 40px, neutral). */
function Tile({ children }: { children: ReactNode }) {
  return <span className="pt-ic">{children}</span>;
}

export function PtHelp({ faqs = FAQS, home = "/applicant/more", team = "Beeliv recruitment team", tint = "#f6eefa" }: { faqs?: Faq[]; home?: string; team?: string; tint?: string } = {}) {
  const router = useRouter();
  const chat = useSupportChat();
  const open = (chat.items ?? []).filter((c) => c.status !== "closed").length;
  const [faq, setFaq] = useState<Faq | null>(null);

  return (
    <div className="pt">
      <div className="pt-top">
        <button type="button" className="pt-rb" aria-label="Back" onClick={() => (window.history.length > 1 ? router.back() : router.push(home))}>{PtIcon.back(18)}</button>
        <div className="min-w-0 flex-1 truncate text-center text-[17px] font-bold">Help &amp; support</div>
        <PtBell />
      </div>
      <div className="pt-body" style={{ gap: 14 }}>
        <div data-pt-team="" className="flex items-center gap-3 rounded-[22px] p-4" style={{ background: tint }}>
          <PtAvatar size={52} />
          <span className="min-w-0 flex-1">
            <span className="block text-[11.5px] font-bold tracking-[.08em] text-[#9a7b3a] uppercase">{team}</span>
            <b className="mt-0.5 block text-[16px]">Message us here</b>
            <span className="block text-[13px] text-(--pt-muted)">Our reply comes back in the same chat.</span>
          </span>
        </div>
        <button type="button" onClick={() => supportChat.openNew()} className="pt-pbtn w-full">Message Beeliv</button>
        {open ? (
          <button type="button" onClick={() => supportChat.openHome()} className="-mt-1 self-center border-0 bg-transparent p-0 text-[14px] font-bold text-(--pt-violet)">
            {open} open {open === 1 ? "message" : "messages"} · View
          </button>
        ) : null}

        <section className="flex flex-col gap-1.5">
          <h2 className="m-0 text-[16px] font-bold">Quick answers</h2>
          <div className="pt-card overflow-hidden">
            {faqs.map((f) => (
              <button key={f.q} type="button" onClick={() => setFaq(f)} className="pt-row w-full border-x-0 border-b-0 bg-transparent text-left">
                <Tile>{Q}</Tile>
                <span className="pt-nm min-w-0 flex-1" style={{ whiteSpace: "normal" }}>{f.q}</span>
                {PtIcon.chev(16)}
              </button>
            ))}
          </div>
        </section>

        <section className="flex flex-col gap-1.5">
          <h2 className="m-0 text-[16px] font-bold">Contact Beeliv</h2>
          <div className="pt-card overflow-hidden">
            <a href={CONTACT_INFO.phone.href} className="pt-row">
              <Tile>{PHONE}</Tile>
              <span className="min-w-0 flex-1"><span className="pt-sub">Call us</span><span className="pt-nm">{CONTACT_INFO.phone.value}</span></span>
              {PtIcon.chev(16)}
            </a>
            <a href={CONTACT_INFO.email.href} className="pt-row">
              <Tile>{MAIL}</Tile>
              <span className="min-w-0 flex-1"><span className="pt-sub">Email us</span><span className="pt-nm">{CONTACT_INFO.email.value}</span></span>
              {PtIcon.chev(16)}
            </a>
            <div className="pt-row">
              <Tile>{PIN}</Tile>
              <span className="min-w-0 flex-1"><span className="pt-sub">Office</span><span className="pt-nm">{CONTACT_INFO.office.city}</span></span>
            </div>
          </div>
        </section>
      </div>

      <PtSheet title={faq?.q ?? ""} open={faq !== null} onClose={() => setFaq(null)}>
        <div className="applicant-shell pt-form !min-h-0 !bg-transparent pb-2 text-[15px] leading-[1.6] text-(--pt-ink-2) [&_a]:font-bold [&_a]:text-(--pt-violet)">
          {faq?.a}
        </div>
      </PtSheet>
    </div>
  );
}
