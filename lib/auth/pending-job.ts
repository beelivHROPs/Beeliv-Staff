/**
 * The job a person was applying for when they signed up (lead 2026-12-23: "it didn't save as draft or continue there
 * when I log in"). Sign-up deliberately sends no job to the server, and the emailed confirmation link carries none, so
 * the browser remembers ONLY the public job id for 7 days. After the email is confirmed, Log in returns to that job's
 * apply page (/login?job=id, which the login page validates: unknown or closed jobs show a plain message).
 */
const KEY = "beeliv:pending-job";
const TTL_MS = 7 * 24 * 60 * 60 * 1000;
const SAFE_ID = /^[A-Za-z0-9_-]{1,128}$/;

export function savePendingJob(jobId: string | null | undefined): void {
  if (!jobId || !SAFE_ID.test(jobId)) return;
  try { window.localStorage.setItem(KEY, JSON.stringify({ id: jobId, at: Date.now() })); } catch { /* storage blocked: nothing to remember */ }
}

export function readPendingJob(): string | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as { id?: unknown; at?: unknown };
    if (typeof v.id !== "string" || !SAFE_ID.test(v.id) || typeof v.at !== "number" || Date.now() - v.at > TTL_MS) {
      window.localStorage.removeItem(KEY);
      return null;
    }
    return v.id;
  } catch {
    return null;
  }
}

export function clearPendingJob(): void {
  try { window.localStorage.removeItem(KEY); } catch { /* ignore */ }
}

/** Log in link that returns to the remembered job, when there is one. */
export function loginHrefWithPendingJob(loginRoute: string): string {
  const id = readPendingJob();
  return id ? `${loginRoute}?job=${encodeURIComponent(id)}` : loginRoute;
}
