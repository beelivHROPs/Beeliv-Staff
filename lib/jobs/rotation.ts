/**
 * Weekly rotation for the Applicant Home "Roles for you" cards (same rule as the website homepage).
 *
 * - Open jobs posted in the last 7 days always come first (newest first), so new jobs show up straight away.
 * - The remaining slots rotate through the older open jobs: the window moves on every week
 *   (Monday 00:00 Lagos time), so every open job gets its turn on Home.
 * - Same jobs + same week = same cards, so Home does not reshuffle on every visit.
 */
const DAY = 86_400_000;
const WEEK = 7 * DAY;
const LAGOS_OFFSET = 60 * 60 * 1000; // Africa/Lagos is UTC+1 all year (no daylight saving)
const MONDAY_SHIFT = 3 * DAY; // 1970-01-01 was a Thursday; shift so weeks start on Monday

export function weekNumber(nowMs: number): number {
  return Math.floor((nowMs + LAGOS_OFFSET + MONDAY_SHIFT) / WEEK);
}

type Rotatable = { id: string; daysAgo: number; closed?: boolean };

/** The `count` featured open jobs for this week. */
export function weeklyFeatured<T extends Rotatable>(jobs: T[], nowMs: number, count = 4): T[] {
  const newestFirst = jobs.filter((j) => !j.closed).sort((a, b) => a.daysAgo - b.daysAgo);
  const fresh = newestFirst.filter((j) => j.daysAgo <= 7).slice(0, count);
  const older = newestFirst.filter((j) => j.daysAgo > 7);
  if (fresh.length >= count || older.length === 0) return fresh.concat(older).slice(0, count);
  const start = (weekNumber(nowMs) * (count - fresh.length)) % older.length;
  const rotated = older.slice(start).concat(older.slice(0, start));
  return fresh.concat(rotated).slice(0, count);
}

/** All jobs, with this week's featured ones moved to the front (the rest keep their order). */
export function withWeeklyFeaturedFirst<T extends Rotatable>(jobs: T[], nowMs: number, count = 4): T[] {
  const featured = weeklyFeatured(jobs, nowMs, count);
  const ids = new Set(featured.map((j) => j.id));
  return featured.concat(jobs.filter((j) => !ids.has(j.id)));
}
