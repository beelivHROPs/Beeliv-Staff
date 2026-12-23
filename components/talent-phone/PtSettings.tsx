"use client";

/**
 * Stage 3 phone Settings (design sheet PT_ASettings): back + centred "Settings", no bottom bar;
 *   a card of switch rows (name, grey line, switch), then a card of tile rows (40px tile, name, chevron) ending in Sign out.
 * Rows the sheet doesn't show are the real settings desktop has (privacy, text size, motion, data, pause, delete), in the
 * same card and row style. "Application updates" is always sent, so it reads "Always on" instead of a switch.
 * Every action is SettingsBody's own handler, passed in, so phone and desktop behave the same.
 */
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import type { SettingKey } from "@/lib/applicant/settings";
import { PtIcon } from "./kit";

type Props = {
  settings: Record<SettingKey, boolean>;
  jobAlertOn: boolean;
  email: string;
  live: boolean;
  paused: boolean;
  busy: boolean;
  onToggle: (k: SettingKey) => void;
  onJobAlert: () => void;
  onDownload: () => void;
  onPause: () => void;
  onDelete: () => void;
  onPassword: () => void;
  onSignOut: () => void;
};

const i = (d: ReactNode) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
);
const LOCK = i(<><rect x="6" y="11" width="12" height="9" rx="2" /><path d="M9 11V8a3 3 0 0 1 6 0v3" /></>);
const DOWN = i(<><path d="M12 4v11M7 10l5 5 5-5" /><path d="M5 20h14" /></>);
const PAUSE = i(<><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></>);
const BIN = i(<><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></>);
const DOOR = i(<><path d="M6 20V5a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v15" /><path d="M4 20h16" /><circle cx="14" cy="12" r=".8" /></>);

function SwitchRow({ name, sub, on, onClick, disabled }: { name: string; sub: string; on: boolean; onClick: () => void; disabled?: boolean }) {
  return (
    <div className="pt-row">
      <span className="min-w-0 flex-1">
        <span className="pt-nm" style={{ whiteSpace: "normal" }}>{name}</span>
        <span className="pt-sub" style={{ whiteSpace: "normal" }}>{sub}</span>
      </span>
      <button type="button" role="switch" aria-checked={on} aria-label={name} disabled={disabled} onClick={onClick} className="pt-switch disabled:opacity-45" />
    </div>
  );
}

/** Shared row: neutral pt-ic tile; rose (pt-ic ro) only for the account-ending actions. */
function TileRow({ icon, danger, name, sub, onClick, disabled }: { icon: ReactNode; danger?: boolean; name: string; sub?: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="pt-row w-full border-x-0 border-b-0 bg-transparent text-left disabled:opacity-60">
      <span className={`pt-ic${danger ? " ro" : ""}`}>{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="pt-nm">{name}</span>
        {sub ? <span className="pt-sub" style={{ whiteSpace: "normal" }}>{sub}</span> : null}
      </span>
      {PtIcon.chev(16)}
    </button>
  );
}

export function PtSettings(p: Props) {
  const router = useRouter();
  return (
    <div className="pt">
      <div className="pt-top">
        <button type="button" className="pt-rb" aria-label="Back" onClick={() => (window.history.length > 1 ? router.back() : router.push("/applicant/more"))}>{PtIcon.back(18)}</button>
        <div className="min-w-0 flex-1 truncate text-center text-[17px] font-bold">Settings</div>
        <span className="w-10 flex-none" aria-hidden="true" />
      </div>
      <div className="pt-body" style={{ gap: 14 }}>
        <div className="pt-card overflow-hidden">
          <SwitchRow name="New jobs for me" sub="Job alerts by email. You can stop these at any time." on={p.jobAlertOn} onClick={p.onJobAlert} />
          <div className="pt-row">
            <span className="min-w-0 flex-1">
              <span className="pt-nm" style={{ whiteSpace: "normal" }}>Application updates</span>
              <span className="pt-sub" style={{ whiteSpace: "normal" }}>Interviews, offers and documents. Always sent.</span>
            </span>
            <span className="flex-none text-[13px] font-bold text-(--pt-muted)">Always on</span>
          </div>
          <SwitchRow name="News from Beeliv" sub="Training days, job fairs and tips, about twice a month" on={p.settings.marketing} onClick={() => p.onToggle("marketing")} />
        </div>

        <div className="pt-card overflow-hidden">
          <SwitchRow name="Show me in the talent pool" sub="Beeliv can suggest you for roles you haven't applied to" on={p.settings.visible} onClick={() => p.onToggle("visible")} />
          <SwitchRow name="Share verified documents" sub="Only with employers for roles you apply to" on={p.settings.share} onClick={() => p.onToggle("share")} />
          <SwitchRow name="Larger text" sub="Make text bigger across the app" on={p.settings.large} onClick={() => p.onToggle("large")} />
          <SwitchRow name="Reduce motion" sub="Turn off animations" on={p.settings.motion} onClick={() => p.onToggle("motion")} />
        </div>

        <div className="pt-card overflow-hidden">
          <TileRow icon={LOCK} name="Change password" sub={p.email ? `Signed in as ${p.email}` : undefined} onClick={p.onPassword} />
          <TileRow icon={DOWN} name="Download your data" sub="Your profile, applications and documents" onClick={p.onDownload} />
          <TileRow icon={PAUSE} name={p.paused ? "Unpause my account" : "Pause my account"} sub={p.paused ? "Your profile is hidden and job alerts are stopped" : "Hide your profile and stop job alerts"} onClick={p.onPause} disabled={p.busy} />
          <TileRow icon={BIN} danger name="Delete account" sub="Active applications are withdrawn" onClick={p.onDelete} disabled={p.busy} />
          <TileRow icon={DOOR} danger name="Sign out" onClick={p.onSignOut} />
        </div>
      </div>
    </div>
  );
}
