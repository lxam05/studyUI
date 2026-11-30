import { SEEN_SECS } from "./content";
import { dayKey, type DayLog, type FocusSession, type StudyLog } from "./store";
import type { ModuleData, Note, Quiz, Verdict } from "./types";

export type Preset = "7d" | "28d" | "90d" | "all";
export type Range = { preset: Preset } | { from: string; to: string };

const DAY = 86_400_000;
/** Noon on a day key, so adding days never trips over daylight saving. */
export const parseDay = (k: string) => {
  const [y, m, d] = k.split("-").map(Number);
  return new Date(y, m - 1, d, 12).getTime();
};
const addDays = (k: string, n: number) => dayKey(parseDay(k) + n * DAY);
const daysBetween = (a: string, b: string) => Math.round((parseDay(b) - parseDay(a)) / DAY);

export function resolveRange(r: Range, earliest: string): { from: string; to: string } {
  const today = dayKey();
  if ("from" in r) return r.from <= r.to ? r : { from: r.to, to: r.from };
  if (r.preset === "all") return { from: earliest < today ? earliest : addDays(today, -6), to: today };
  const n = r.preset === "7d" ? 7 : r.preset === "28d" ? 28 : 90;
  return { from: addDays(today, -(n - 1)), to: today };
}

/** Score a response the way the quiz results screen does. */
const credit = (v?: Verdict) => (v === "correct" ? 1 : v === "partial" ? 0.5 : 0);

export interface Bucket {
  key: string;
  from: string;
  to: string;
  secs: number;
  pages: number;
  byModule: Record<string, number>;
}

export interface Stats {
  from: string;
  to: string;
  days: number;
  prevFrom: string;
  prevTo: string;
  weekly: boolean;
  buckets: Bucket[];
  secs: number;
  prevSecs: number;
  activeDays: number;
  prevActiveDays: number;
  dayActive: { key: string; secs: number }[];
  streak: number;
  longestStreak: number;
  pages: number;
  prevPages: number;
  lecturesTouched: number;
  byModule: { slug: string; title: string; code: string; secs: number; pages: number }[];
  byItem: { slug: string; id: string; secs: number; pages: number }[];
  answered: number;
  prevAnswered: number;
  accuracy: number | null;
  prevAccuracy: number | null;
  confidentMisses: number;
  attempts: { at: number; quizId: string; slug: string; title: string; pct: number; answered: number }[];
  focusCount: number;
  prevFocusCount: number;
  focusMins: number;
  notes: number;
  best: { key: string; secs: number } | null;
}

/** An active day has at least a minute on the focus timer. */
const ACTIVE_SECS = 60;

export function earliestDay(log: DayLog, study: StudyLog, quizzes: Quiz[], focus: FocusSession[]) {
  let e = dayKey();
  for (const k of Object.keys(log)) if (k < e) e = k;
  for (const k of Object.keys(study)) if (k < e) e = k;
  for (const q of quizzes) for (const a of q.attempts) if (a && dayKey(a.at) < e) e = dayKey(a.at);
  for (const f of focus) if (dayKey(f.at) < e) e = dayKey(f.at);
  return e;
}

export function computeStats(
  range: { from: string; to: string },
  data: { log: DayLog; study: StudyLog; quizzes: Quiz[]; focus: FocusSession[]; notes: Note[]; mods: ModuleData[] },
): Stats {
  const { from, to } = range;
  const { log, study, quizzes, focus, notes, mods } = data;
  const days = daysBetween(from, to) + 1;
  const prevTo = addDays(from, -1);
  const prevFrom = addDays(from, -days);
  const inRange = (k: string, a = from, b = to) => k >= a && k <= b;

  const dayList = Array.from({ length: days }, (_, i) => addDays(from, i));
  // Time studied is focus-timer time (study); pages read still come from the slide log.
  const daySecs = (k: string) => Object.values(study[k] ?? {}).reduce((a, b) => a + b, 0);
  const secsIn = (a: string, b: string) => {
    const bySlug: Record<string, number> = {};
    for (const [k, mods] of Object.entries(study)) {
      if (!inRange(k, a, b)) continue;
      for (const [slug, secs] of Object.entries(mods)) bySlug[slug] = (bySlug[slug] ?? 0) + secs;
    }
    return bySlug;
  };

  // Seconds per page across a span, so a page read over two days still counts once.
  const pagesIn = (a: string, b: string) => {
    const acc: Record<string, Record<number, number>> = {};
    for (const [k, items] of Object.entries(log)) {
      if (!inRange(k, a, b)) continue;
      for (const [key, pages] of Object.entries(items)) {
        const t = (acc[key] ??= {});
        for (const [p, s] of Object.entries(pages)) t[+p] = (t[+p] ?? 0) + s;
      }
    }
    return acc;
  };
  const seenCount = (pages: Record<number, number>) => Object.values(pages).filter((s) => s >= SEEN_SECS).length;

  const cur = pagesIn(from, to);
  const prev = pagesIn(prevFrom, prevTo);

  const sumSecs = (bySlug: Record<string, number>) => Object.values(bySlug).reduce((a, b) => a + b, 0);
  const curSecs = secsIn(from, to);
  const sumPages = (acc: Record<string, Record<number, number>>) => Object.values(acc).reduce((s, p) => s + seenCount(p), 0);

  // Long spans read better as weeks than as hundreds of hairline bars.
  const weekly = days > 120;
  const buckets: Bucket[] = [];
  for (const k of dayList) {
    if (weekly && buckets.length && daysBetween(buckets[buckets.length - 1].from, k) < 7) {
      const b = buckets[buckets.length - 1];
      b.to = k;
      addDay(b, k);
    } else {
      const b: Bucket = { key: k, from: k, to: k, secs: 0, pages: 0, byModule: {} };
      addDay(b, k);
      buckets.push(b);
    }
  }
  function addDay(b: Bucket, k: string) {
    for (const pages of Object.values(log[k] ?? {})) b.pages += seenCount(pages);
    for (const [slug, s] of Object.entries(study[k] ?? {})) {
      b.secs += s;
      b.byModule[slug] = (b.byModule[slug] ?? 0) + s;
    }
  }

  const dayActive = dayList.map((k) => ({ key: k, secs: daySecs(k) }));
  const activeDays = dayActive.filter((d) => d.secs >= ACTIVE_SECS).length;
  const prevActiveDays = Array.from({ length: days }, (_, i) => addDays(prevFrom, i)).filter((k) => daySecs(k) >= ACTIVE_SECS).length;

  // Current streak counts back from today; a day you haven't studied yet doesn't break it.
  let streak = 0;
  let k = dayKey();
  if (daySecs(k) < ACTIVE_SECS) k = addDays(k, -1);
  while (daySecs(k) >= ACTIVE_SECS) {
    streak++;
    k = addDays(k, -1);
  }
  let longestStreak = 0, run = 0;
  for (const d of dayActive) {
    run = d.secs >= ACTIVE_SECS ? run + 1 : 0;
    longestStreak = Math.max(longestStreak, run);
  }

  const modSecs: Record<string, { secs: number; pages: number }> = {};
  const byItem: Stats["byItem"] = [];
  for (const [key, pages] of Object.entries(cur)) {
    const [slug, id] = key.split("/");
    const secs = Object.values(pages).reduce((a, b) => a + b, 0);
    const seen = seenCount(pages);
    (modSecs[slug] ??= { secs: 0, pages: 0 }).pages += seen;
    if (secs > 0) byItem.push({ slug, id, secs, pages: seen });
  }
  for (const [slug, secs] of Object.entries(curSecs)) (modSecs[slug] ??= { secs: 0, pages: 0 }).secs += secs;
  byItem.sort((a, b) => b.secs - a.secs);
  const byModule = mods
    .map((m) => ({ slug: m.slug, title: m.title, code: m.code, secs: modSecs[m.slug]?.secs ?? 0, pages: modSecs[m.slug]?.pages ?? 0 }))
    .sort((a, b) => b.secs - a.secs);

  // Quizzes: each graded answer counts on the day its attempt started.
  const quizIn = (a: string, b: string) => {
    let answered = 0, score = 0, misses = 0;
    const attempts: Stats["attempts"] = [];
    for (const q of quizzes)
      q.attempts.forEach((at) => {
        if (!at || !inRange(dayKey(at.at), a, b)) return;
        const graded = at.responses.filter((r) => r?.verdict);
        if (!graded.length) return;
        const s = graded.reduce((x, r) => x + credit(r.verdict), 0);
        answered += graded.length;
        score += s;
        misses += graded.filter((r) => r.verdict === "incorrect" && (r.confidence ?? 0) >= 2).length;
        attempts.push({ at: at.at, quizId: q.id, slug: q.slug, title: q.title, pct: s / graded.length, answered: graded.length });
      });
    attempts.sort((x, y) => x.at - y.at);
    return { answered, accuracy: answered ? score / answered : null, misses, attempts };
  };
  const qc = quizIn(from, to);
  const qp = quizIn(prevFrom, prevTo);

  const focusIn = (a: string, b: string) => focus.filter((f) => inRange(dayKey(f.at), a, b));
  const fc = focusIn(from, to);

  const best = dayActive.reduce<Stats["best"]>((b, d) => (d.secs >= ACTIVE_SECS && (!b || d.secs > b.secs) ? d : b), null);

  return {
    from, to, days, prevFrom, prevTo, weekly, buckets,
    secs: sumSecs(curSecs),
    prevSecs: sumSecs(secsIn(prevFrom, prevTo)),
    activeDays, prevActiveDays, dayActive, streak, longestStreak,
    pages: sumPages(cur),
    prevPages: sumPages(prev),
    lecturesTouched: byItem.filter((i) => i.pages > 0).length,
    byModule, byItem,
    answered: qc.answered,
    prevAnswered: qp.answered,
    accuracy: qc.accuracy,
    prevAccuracy: qp.accuracy,
    confidentMisses: qc.misses,
    attempts: qc.attempts,
    focusCount: fc.length,
    prevFocusCount: focusIn(prevFrom, prevTo).length,
    focusMins: fc.reduce((s, f) => s + f.mins, 0),
    notes: notes.filter((n) => inRange(dayKey(n.createdAt))).length,
    best,
  };
}

/** "3h 12m", "45m", "20s" as parts, so the units can be set quieter than the digits. */
export function durationParts(s: number): { v: string; u: string }[] {
  if (s < 60) return [{ v: String(Math.round(s)), u: "s" }];
  const m = Math.round(s / 60);
  if (m < 60) return [{ v: String(m), u: "m" }];
  return [
    { v: String(Math.floor(m / 60)), u: "h" },
    { v: String(m % 60), u: "m" },
  ];
}

export const fmtDay = (k: string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }) =>
  new Date(parseDay(k)).toLocaleDateString(undefined, opts);
