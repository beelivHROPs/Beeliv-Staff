"use client";

/**
 * Desktop list top for the Client and Staff apps (lead 2026-11-28: "add this [Admin Jobs] filter
 * structure to the other apps"). Same look as components/admin/vacancies/VacanciesList.tsx:
 *
 *   ONE rounded bar:  [leading dropdown] | search | Filter pill | Find
 *   "Quick:" status chips with counts under it.
 *
 * Presentation only: every value and onChange is the screen's own state / URL param, so filter
 * logic, counts and URLs are untouched. Desktop only (render inside a `max-[767px]:hidden` block);
 * phones keep their own approved controls. Colours come from each app's CSS (`.cl-*` in
 * app/client/client.css, `.st-*` in app/staff/staff.css), picked by `kit`.
 */
import { useRef, type FormEvent, type ReactNode } from "react";
import { Search, X } from "@/components/applicant/icons";
import { SelectMenu, type SelectOption } from "@/components/applicant/SelectMenu";
import { FiltersButton } from "@/components/admin/standard/FiltersButton";

export type ListKit = "cl" | "st";

export interface LeadingSelect {
  label: string;
  icon: ReactNode;
  value: string;
  options: SelectOption[];
  onChange: (v: string) => void;
}

export function ListSearchBar({
  kit,
  label,
  leading,
  search,
  middle,
  filter,
}: {
  kit: ListKit;
  /** Accessible name of the bar, e.g. "Find staff". */
  label: string;
  leading?: LeadingSelect;
  /** Live search (the screen filters as you type). "Find" applies it and leaves the field. */
  search?: { value: string; onChange: (v: string) => void; label: string; placeholder: string };
  /** Shown in the middle when the list has no search (e.g. the selected period). */
  middle?: ReactNode;
  /** The page's other dropdowns, inside the Filter panel. */
  filter?: { active: number; resultCount?: number; onClear?: () => void; children: ReactNode | ((ctx: { sheet: boolean }) => ReactNode) };
}) {
  const input = useRef<HTMLInputElement>(null);
  const onFind = (e: FormEvent) => {
    e.preventDefault();
    input.current?.blur();
  };
  return (
    <form role="search" aria-label={label} onSubmit={onFind} className={`${kit}-sbar`}>
      {leading ? (
        <div className={`${kit}-sbar-lead`}>
          <SelectMenu variant="bare" label={leading.label} icon={leading.icon} value={leading.value} options={leading.options} onChange={leading.onChange} className="font-medium text-(--ap-ink-2)!" />
        </div>
      ) : null}
      {search ? (
        <label className={`${kit}-sbar-q`}>
          <Search className="size-[18px] shrink-0" aria-hidden="true" />
          <span className="sr-only">{search.label}</span>
          <input ref={input} type="search" value={search.value} onChange={(e) => search.onChange(e.target.value)} placeholder={search.placeholder} autoComplete="off" className="[&::-webkit-search-cancel-button]:hidden" />
          {search.value ? (
            <button type="button" aria-label="Clear search" onClick={() => search.onChange("")} className={`${kit}-sbar-x`}>
              <X className="size-4" aria-hidden="true" />
            </button>
          ) : null}
        </label>
      ) : (
        <div className={`${kit}-sbar-mid`}>{middle}</div>
      )}
      {filter || search ? (
        <div className={`${kit}-sbar-actions`}>
          {filter ? (
            <FiltersButton active={filter.active} resultCount={filter.resultCount} onClear={filter.onClear} triggerLabel="Filter" triggerClassName={`${kit}-sbar-fbtn`}>
              {filter.children}
            </FiltersButton>
          ) : null}
          {search ? (
            <button type="submit" className={`${kit}-sbar-find`}>
              Find
            </button>
          ) : null}
        </div>
      ) : null}
    </form>
  );
}

export interface QuickOption<K extends string> {
  key: K;
  label: string;
  count?: number;
}

/** "Quick:" status chips: the chosen one solid brand colour, the others white with a border. */
export function QuickChips<K extends string>({ kit, label, options, value, onChange, className = "" }: { kit: ListKit; label: string; options: QuickOption<K>[]; value: K; onChange: (k: K) => void; className?: string }) {
  return (
    <div role="group" aria-label={label} className={`${kit}-quick ap-scrollbar-none ${className}`}>
      <small aria-hidden="true">Quick:</small>
      {options.map((o) => {
        const on = o.key === value;
        return (
          <button key={o.key} type="button" aria-pressed={on} onClick={() => onChange(o.key)} className={`${kit}-qc`}>
            {o.label}
            {o.count !== undefined ? <b>{o.count}</b> : null}
          </button>
        );
      })}
    </div>
  );
}
