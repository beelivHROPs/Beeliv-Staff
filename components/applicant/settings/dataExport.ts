/**
 * "Download your data" as a readable page (lead 2026-12-26: clearer structure, not a letter) (lead 2026-12-23: the raw code file was not for people). A single HTML file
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
    // A small group (emergency contact) reads as one line: "Ademola · Friends · +234 ...".
    return Object.entries(o).filter(([k, x]) => !SKIP.has(k) && !empty(x)).map(([, x]) => value(x)).join(" · ");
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
  const name = (d.name || "").trim();
  // The real Beeliv mark (same file the offer letter prints). Absolute, because the page is opened as a saved file.
  const logo = `${typeof window === "undefined" ? "https://talent.beeliv.co" : window.location.origin}/beeliv-logo-mark-hd.png`;
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Your Beeliv data · ${esc(today)}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Karla:wght@400;500;600;700&family=Lora:wght@500;600&display=swap">
<style>
/* Lead 2026-12-26: clearer hierarchy in Beeliv's design: a header, Lora headings, Karla body, one card per section,
   label ABOVE value on phones so nothing is squeezed (side by side only on wide screens). */
body{margin:0;background:#f4f1f6;color:#1f1a20;font:15px/1.55 Karla,system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:680px;margin:0 auto;padding:20px 14px 40px}
.sheet{background:#fff;border-radius:24px;padding:26px 22px 28px;box-shadow:0 1px 2px rgba(28,18,40,.05),0 16px 34px -18px rgba(28,18,40,.25)}
.head{display:flex;align-items:center;gap:12px;padding-bottom:18px;border-bottom:1px solid #eee9f1}
.mark{width:54px;height:59px;object-fit:contain;flex:none}
.org b{display:block;font:600 18px/1.2 Lora,Georgia,serif}
.org span{display:block;font-size:12.5px;color:#625a64}
.date{margin:18px 0 0;font-size:13px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#7a727c}
h1{font:600 26px/1.2 Lora,Georgia,serif;margin:6px 0 16px}
p{margin:0 0 12px;color:#3d3540}
h2{font:600 18px/1.25 Lora,Georgia,serif;margin:28px 0 10px}
.card{border:1px solid #eee9f1;border-radius:18px;padding:2px 16px}
.row{padding:12px 0;border-top:1px solid #f3f0f5}
.card>.row:first-child,.item>.row:first-of-type{border-top:0}
.row>span{display:block;font-size:12.5px;font-weight:600;letter-spacing:.02em;color:#7a727c;margin-bottom:2px}
.row>div{font-size:16px;font-weight:600;overflow-wrap:anywhere}
.sub{font-weight:500;margin-top:6px}.sub .row{padding:4px 0;border:0}
.item{padding:12px 0;border-top:1px solid #f3f0f5}.item:first-child{border-top:0}
h3{margin:0 0 2px;font-size:16px;font-weight:700}
footer{margin:18px 6px 0;color:#7a727c;font-size:13px;text-align:center}
@media (min-width:600px){.sheet{padding:36px 40px}.row{display:flex;gap:16px}.row>span{flex:none;width:36%;font-size:14px;font-weight:500;letter-spacing:0;margin:2px 0 0}.row>div{flex:1;min-width:0}}
@media print{body{background:#fff}.sheet{box-shadow:none;padding:0}footer{display:none}}
</style></head><body><main><article class="sheet">
<div class="head"><img class="mark" src="${esc(logo)}" alt="Beeliv Hospitality" width="54" height="59"><span class="org"><b>Beeliv Hospitality</b><span>Your account data</span></span></div>
<p class="date">${esc(today)}</p>
<h1>Your Beeliv data</h1>
<p>Prepared for ${esc(name || "you")}. Your uploaded files are listed by name; open them from Documents in the app.</p>
${section("Your details", rows(d.profile))}
${section("Your settings", rows(d.settings))}
${section("Your applications", list(d.applications, (a) => [a.role, a.company].filter(Boolean).join(" at ") || "Application"))}
${section("Your documents", list(d.documents, (x) => String(x.name ?? x.category ?? "Document")))}
${section("Your interviews", list(d.interviews, (x) => String(x.title ?? x.role ?? "Interview")))}
</article>
<footer>To save this as a PDF, use your browser's Print or Share option. Questions about your data: hello@beeliv.co</footer>
</main></body></html>`;
}
