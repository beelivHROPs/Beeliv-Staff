/**
 * "Download your data" as a readable page (lead 2026-12-23: the raw code file was not for people). A single HTML file
 * in plain words: headings, label and value rows, dates written out, Yes/No for switches, no internal ids. It opens in
 * any browser and can be printed or saved as a PDF. Built only from what the person already sees in their account.
 */

const SKIP = new Set(["id", "applicantId", "vacancyId", "applicationId", "userId", "stage", "staffEntitlement", "avatarUrl", "photoUrl"]);

const LABEL: Record<string, string> = {
  fullName: "Full name", preferredName: "Preferred name", whatsapp: "WhatsApp", dateOfBirth: "Date of birth", lga: "LGA",
  emergencyContact: "Emergency contact", professionalSummary: "About me", employmentHistory: "Work experience",
  preferredLocations: "Preferred locations", willingShifts: "Willing to work shifts", willingWeekendsHolidays: "Willing to work weekends and holidays",
  expectedSalary: "Expected salary", twofa: "Two-step sign-in", marketing: "News from Beeliv", visible: "Show me in the talent pool",
  share: "Share verified documents", large: "Larger text", motion: "Reduce motion", jobAlert: "Job alerts", on: "On", freq: "How often",
  paused: "Account paused", lifecycle: "Status", submittedAt: "Applied", updatedAt: "Last update", employmentType: "Type",
  form: "What you sent", yearsExperience: "Years of experience", earliestStart: "Earliest start", preferredLocation: "Preferred location",
  willingWeekends: "Willing to work weekends", willingHolidays: "Willing to work holidays", fileName: "File", uploadedOn: "Uploaded", scheduledAt: "Date and time",
};

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const label = (k: string) => LABEL[k] ?? k.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (c) => c.toUpperCase()).replace(/ ([A-Z])/g, (_, c: string) => ` ${c.toLowerCase()}`);
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}(T|$)/.test(v);
const fmtDate = (v: string) => {
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return v;
  const day = d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  return v.length > 10 ? `${day}, ${d.toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit" })}` : day;
};

const empty = (v: unknown): boolean =>
  v === null || v === undefined || v === "" || (Array.isArray(v) && v.length === 0) || (typeof v === "object" && !Array.isArray(v) && Object.values(v as object).every(empty));

function value(v: unknown): string {
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (typeof v === "number") return String(v);
  if (typeof v === "string") {
    if (isDate(v)) return esc(fmtDate(v));
    // Status words stored as "under_review" read as "Under review".
    if (/^[a-z]+([_-][a-z]+)*$/.test(v)) return esc(v.replace(/[_-]/g, " ").replace(/^./, (c) => c.toUpperCase()));
    return esc(v);
  }
  if (Array.isArray(v)) {
    if (v.every((x) => typeof x !== "object")) return v.map((x) => value(x)).join(", ");
    return v.map((x) => `<div class="sub">${rows(x as Record<string, unknown>)}</div>`).join("");
  }
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    // Skills: { Bar: ["Cocktails"], ... } -> "Bar: Cocktails"
    if (Object.values(o).every((x) => Array.isArray(x) && x.every((y) => typeof y === "string")))
      return Object.entries(o).filter(([, x]) => (x as string[]).length).map(([k, x]) => `<b>${esc(k)}:</b> ${esc((x as string[]).join(", "))}`).join("<br>");
    return `<div class="sub">${rows(o)}</div>`;
  }
  return "";
}

function rows(o: Record<string, unknown>): string {
  return Object.entries(o)
    .filter(([k, v]) => !SKIP.has(k) && !/Id$/.test(k) && !empty(v))
    .map(([k, v]) => `<div class="row"><span>${esc(label(k))}</span><div>${value(v)}</div></div>`)
    .join("");
}

const section = (title: string, body: string) => (body ? `<section><h2>${esc(title)}</h2><div class="card">${body}</div></section>` : "");

export type ExportInput = {
  name: string;
  profile: Record<string, unknown>;
  settings: Record<string, unknown>;
  applications: Record<string, unknown>[];
  documents: Record<string, unknown>[];
  interviews: Record<string, unknown>[];
};

export function buildDataPage(d: ExportInput): string {
  const today = fmtDate(new Date().toISOString().slice(0, 10));
  const list = (items: Record<string, unknown>[], head: (x: Record<string, unknown>) => string) =>
    items.map((x) => `<div class="item"><h3>${esc(head(x))}</h3>${rows(x)}</div>`).join("");
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Your Beeliv data · ${esc(today)}</title>
<style>
body{margin:0;background:#faf6ee;color:#1f1a20;font:16px/1.5 Karla,system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:720px;margin:0 auto;padding:28px 18px 48px}
.brand{font-size:12px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#7a5d1e}
h1{font:600 32px/1.15 Lora,Georgia,serif;margin:6px 0 6px}
.lede{color:#625a64;margin:0 0 22px}
h2{font:600 21px/1.2 Lora,Georgia,serif;margin:26px 0 10px}
.card{background:#fff;border-radius:20px;padding:4px 18px;box-shadow:0 1px 2px rgba(28,18,40,.05),0 12px 26px -14px rgba(28,18,40,.2)}
.row{display:flex;gap:14px;padding:11px 0;border-top:1px solid #f3f0f5}
.card>.row:first-child,.item>.row:first-of-type{border-top:0}
.row>span{flex:none;width:38%;color:#625a64;font-size:15px}
.row>div{flex:1;min-width:0;font-weight:600;overflow-wrap:anywhere}
.sub{font-weight:500}.sub .row{padding:4px 0;border:0}.sub .row>span{width:45%}
.item{padding:12px 0;border-top:1px solid #f3f0f5}.item:first-child{border-top:0}
h3{margin:0 0 4px;font-size:17px}
footer{margin-top:28px;color:#625a64;font-size:14px}
@media print{body{background:#fff}.card{box-shadow:none;border:1px solid #eee}}
</style></head><body><main>
<div class="brand">Beeliv Hospitality</div>
<h1>Your Beeliv data</h1>
<p class="lede">Prepared for ${esc(d.name || "you")} on ${esc(today)}. Your uploaded files are listed by name; you can download them from Documents in the app.</p>
${section("Your details", rows(d.profile))}
${section("Your settings", rows(d.settings))}
${section("Your applications", list(d.applications, (a) => [a.role, a.company].filter(Boolean).join(" at ") || "Application"))}
${section("Your documents", list(d.documents, (x) => String(x.name ?? x.category ?? "Document")))}
${section("Your interviews", list(d.interviews, (x) => String(x.title ?? x.role ?? "Interview")))}
<footer>To print or save this as a PDF, use your browser's Print or Share option. Questions about your data: hello@beeliv.co</footer>
</main></body></html>`;
}
