"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, CalendarRange, Check, Minus, TrendingDown, TrendingUp } from "lucide-react";
import clsx from "clsx";
import { useModules } from "./module-context";
import { fmtSecs } from "./sparkbars";
import { itemHref, itemShort } from "@/lib/content";
import { dayKey, useStudy, type DayLog, type FocusSession, type StudyLog } from "@/lib/store";
import { computeStats, durationParts, earliestDay, fmtDay, parseDay, resolveRange, type Preset, type Range, type Stats } from "@/lib/stats";

const EASE = [0.16, 1, 0.3, 1] as const;
const PRESETS: { id: Preset; label: string; long: string }[] = [
  { id: "7d", label: "7D", long: "Last 7 days" },
  { id: "28d", label: "28D", long: "Last 28 days" },
  { id: "90d", label: "90D", long: "Last 90 days" },
  { id: "all", label: "All", long: "All time" },
];

const NO_LOG: DayLog = {};
const NO_FOCUS: FocusSession[] = [];
const NO_STUDY: StudyLog = {};

export function Dashboard() {
  const mods = useModules();
  const log = useStudy((s) => s.log ?? NO_LOG);
  const study = useStudy((s) => s.study ?? NO_STUDY);
  const quizzes = useStudy((s) => s.quizzes);
  const focus = useStudy((s) => s.focus ?? NO_FOCUS);
  const notes = useStudy((s) => s.notes);
  const [range, setRange] = useState<Range>({ preset: "28d" });

  const earliest = useMemo(() => earliestDay(log, study, quizzes, focus), [log, study, quizzes, focus]);
  const span = useMemo(() => resolveRange(range, earliest), [range, earliest]);
  const s = useMemo(() => computeStats(span, { log, study, quizzes, focus, notes, mods }), [span, log, study, quizzes, focus, notes, mods]);

  const preset = "preset" in range ? range.preset : null;
  const vs = preset === "all" ? null : `vs previous ${s.days} day${s.days === 1 ? "" : "s"}`;
  const headline = preset ? PRESETS.find((p) => p.id === preset)!.long : "Custom range";

  return (
    <div className="scroll-thin absolute inset-0 overflow-y-auto bg-bg">
      <div className="mx-auto flex max-w-[1180px] flex-col gap-4 px-6 pb-16 pt-8 sm:px-8">
        {/* Header + the one filter row that scopes everything below it */}
        <motion.header
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0, transition: { duration: 0.24, ease: EASE } }}
          className="flex flex-wrap items-end justify-between gap-4 pb-2"
        >
          <div className="min-w-0">
            <div className="label">Overview · every module</div>
            <h1 className="display mt-1.5 text-[30px] font-semibold">Dashboard</h1>
            <p className="mt-1.5 text-[13px] text-muted">
              {headline} · <span className="text-ink-2">{fmtDay(s.from, { day: "numeric", month: "short", year: s.from.slice(0, 4) === s.to.slice(0, 4) ? undefined : "numeric" })} – {fmtDay(s.to, { day: "numeric", month: "short", year: "numeric" })}</span>
              {vs && <> · compared with the {s.days} days before</>}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Segmented value={preset} onPick={(id) => setRange({ preset: id })} />
            <CustomRange active={!preset} span={span} onApply={(from, to) => setRange({ from, to })} />
          </div>
        </motion.header>

        <>
          {/* Hero: time studied, with the day-by-day chart under it */}
          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2" i={0}>
              <div className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5">
                <div>
                  <div className="label">Time studied</div>
                  <div className="mt-2 flex items-baseline gap-3">
                    <Duration secs={s.secs} className="text-[52px] font-semibold leading-none tracking-[-0.045em]" />
                    <Delta cur={s.secs} prev={s.prevSecs} vs={vs} />
                  </div>
                  <div className="mt-2 text-[12.5px] text-muted">
                    {fmtSecs(s.secs / s.days)} a day on average{s.weekly ? " · grouped by week" : ""}
                  </div>
                </div>
                <HatchMeter value={s.secs} prev={vs ? s.prevSecs : null} className="mt-1 w-full max-w-[220px]" caption={vs ? "This period against the last" : undefined} />
              </div>
              <StudyChart s={s} />
            </Card>

            <Card i={1} className="flex flex-col">
              <CardHead label="By module" right={<span className="num">{s.byModule.filter((m) => m.secs > 0).length} active</span>} />
              <ModuleBars s={s} />
            </Card>
          </div>

          {/* Supporting stats */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Tile
              i={2}
              label="Active days"
              value={<><Odo text={String(s.activeDays)} /><span className="text-faint">/{s.days}</span></>}
              delta={<Delta cur={s.activeDays} prev={s.prevActiveDays} vs={vs} compact />}
              meter={<HatchMeter value={s.activeDays} max={s.days} prev={vs ? s.prevActiveDays : null} />}
              foot={s.streak ? <>On a <span className="text-ink">{s.streak}-day</span> streak</> : "No streak going yet"}
            >
              {s.days <= 31 && <DayStrip days={s.dayActive} />}
            </Tile>
            <Tile
              i={3}
              label="Pages read"
              value={<Odo text={s.pages.toLocaleString()} />}
              delta={<Delta cur={s.pages} prev={s.prevPages} vs={vs} compact />}
              meter={<HatchMeter value={s.pages} prev={vs ? s.prevPages : null} />}
              foot={`Across ${s.lecturesTouched} lecture${s.lecturesTouched === 1 ? "" : "s"}`}
            />
            <Tile
              i={4}
              label="Quiz accuracy"
              value={s.accuracy === null ? <span className="text-faint">—</span> : <><Odo text={String(Math.round(s.accuracy * 100))} /><span className="text-faint">%</span></>}
              delta={s.accuracy !== null && s.prevAccuracy !== null ? <PointDelta cur={s.accuracy} prev={s.prevAccuracy} vs={vs} /> : null}
              meter={<HatchMeter value={s.accuracy ?? 0} max={1} prev={vs ? s.prevAccuracy : null} />}
              foot={
                s.answered ? (
                  <>
                    {s.answered} answered
                    {s.confidentMisses > 0 && <> · <span className="text-bad">{s.confidentMisses} confident miss{s.confidentMisses === 1 ? "" : "es"}</span></>}
                  </>
                ) : (
                  "No quiz answers in this range"
                )
              }
            />
            <Tile
              i={5}
              label="Focus sessions"
              value={<Odo text={String(s.focusCount)} />}
              delta={<Delta cur={s.focusCount} prev={s.prevFocusCount} vs={vs} compact />}
              meter={<HatchMeter value={s.focusCount} prev={vs ? s.prevFocusCount : null} />}
              foot={s.focusCount ? `${fmtSecs(s.focusMins * 60)} on the timer` : "Finish a pomodoro to log one"}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-5">
            <Card i={6} className="lg:col-span-3">
              <CardHead label="Quiz scores" right={s.attempts.length ? <span className="num">{s.attempts.length} attempt{s.attempts.length === 1 ? "" : "s"}</span> : null} />
              <QuizChart s={s} />
            </Card>
            <Card i={7} className="lg:col-span-2">
              <CardHead label="Most studied" right={<span>pages · on slides</span>} />
              <TopItems s={s} />
            </Card>
          </div>

          <Highlights s={s} i={8} />
        </>
      </div>
    </div>
  );
}

/* ─── Layout pieces ────────────────────────────────────────────────── */

/** Cards cascade in once when the dashboard opens; changing the range doesn't replay it. */
function Card({ i, className, children }: { i: number; className?: string; children: React.ReactNode }) {
  return (
    <motion.section
      variants={{
        hide: { opacity: 0, y: 10, scale: 0.99 },
        show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.28, ease: EASE, delay: i * 0.04 } },
      }}
      initial="hide"
      animate="show"
      className={clsx("card min-w-0 overflow-hidden", className)}
    >
      {children}
    </motion.section>
  );
}

function CardHead({ label, right }: { label: string; right?: React.ReactNode }) {
  return (
    <div className="flex h-11 items-center justify-between border-b border-line px-4">
      <span className="label text-ink-2">{label}</span>
      {right && <span className="label">{right}</span>}
    </div>
  );
}

function Tile({
  i, label, value, delta, meter, foot, children,
}: {
  i: number;
  label: string;
  value: React.ReactNode;
  delta?: React.ReactNode;
  meter: React.ReactNode;
  foot: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <Card i={i} className="flex flex-col gap-3 p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="label">{label}</span>
        {delta}
      </div>
      <div className="flex items-baseline text-[34px] font-semibold leading-none tracking-[-0.04em]">{value}</div>
      {meter}
      {children}
      <div className="mt-auto text-[12px] text-muted">{foot}</div>
    </Card>
  );
}

/* ─── Range controls ───────────────────────────────────────────────── */

function Segmented({ value, onPick }: { value: Preset | null; onPick: (p: Preset) => void }) {
  return (
    <div role="radiogroup" aria-label="Date range" className="flex h-9 items-center gap-0.5 rounded-[10px] border border-line bg-sunken p-[3px]">
      {PRESETS.map((p) => {
        const on = value === p.id;
        return (
          <button
            key={p.id}
            role="radio"
            aria-checked={on}
            title={p.long}
            onClick={() => onPick(p.id)}
            className={clsx("press relative h-full min-w-11 rounded-[7px] px-2.5 font-mono text-[11.5px] tracking-[0.02em]", on ? "text-ink" : "text-muted hover:text-ink")}
          >
            {on && (
              <motion.span
                layoutId="range-pill"
                transition={{ type: "spring", stiffness: 520, damping: 38, mass: 0.8 }}
                className="absolute inset-0 rounded-[7px] bg-surface shadow-[var(--shadow-1)] ring-1 ring-line"
              />
            )}
            <span className="relative">{p.label}</span>
          </button>
        );
      })}
    </div>
  );
}

function CustomRange({ active, span, onApply }: { active: boolean; span: { from: string; to: string }; onApply: (from: string, to: string) => void }) {
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(span.from);
  const [to, setTo] = useState(span.to);
  const box = useRef<HTMLDivElement>(null);
  const today = dayKey();

  useEffect(() => {
    if (!open) return;
    setFrom(span.from);
    setTo(span.to);
    const onDown = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
    // Only reseed the fields when the popover opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const ordered = !!from && !!to && from <= to;
  const days = ordered ? Math.round((new Date(to).getTime() - new Date(from).getTime()) / 86_400_000) + 1 : 0;

  return (
    <div ref={box} className="relative">
      <button
        onClick={() => setOpen((x) => !x)}
        aria-expanded={open}
        className={clsx("btn press h-9", active && "border-line-2 bg-surface-2 text-ink")}
      >
        <CalendarRange size={14} className={active ? "text-accent" : "text-muted"} />
        {active ? `${fmtDay(span.from)} – ${fmtDay(span.to)}` : "Custom"}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0, transition: { duration: 0.18, ease: EASE } }}
            exit={{ opacity: 0, scale: 0.98, y: -2, transition: { duration: 0.11, ease: [0.7, 0, 0.84, 0] } }}
            style={{ transformOrigin: "top right" }}
            className="absolute right-0 top-[calc(100%+8px)] z-30 w-[280px] rounded-[14px] border border-line bg-surface p-3 shadow-[var(--shadow-lift)]"
          >
            <div className="label px-1 pb-2">Custom range</div>
            <div className="grid grid-cols-2 gap-2">
              <DateField label="From" value={from} max={today} onChange={setFrom} />
              <DateField label="To" value={to} max={today} onChange={setTo} />
            </div>
            <div className="mt-2 flex h-5 items-center gap-1.5 px-1 text-[11.5px]">
              {ordered ? (
                <>
                  <Check size={12} strokeWidth={3} className="text-good" />
                  <span className="text-muted"><span className="num text-ink-2">{days}</span> day{days === 1 ? "" : "s"}</span>
                </>
              ) : (
                <span className="text-bad">The start has to come before the end</span>
              )}
            </div>
            <div className="mt-2 flex justify-end gap-1.5 border-t border-line pt-3">
              <button className="btn btn-ghost press" onClick={() => setOpen(false)}>Cancel</button>
              <button
                className="btn btn-primary press"
                disabled={!ordered}
                onClick={() => {
                  onApply(from, to);
                  setOpen(false);
                }}
              >
                Apply
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function DateField({ label, value, max, onChange }: { label: string; value: string; max: string; onChange: (v: string) => void }) {
  return (
    <label className="flex flex-col gap-1 rounded-[9px] border border-line bg-surface-2 px-2.5 py-1.5 focus-within:border-line-2">
      <span className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-faint">{label}</span>
      <input type="date" value={value} max={max} onChange={(e) => onChange(e.target.value)} className="num bg-transparent text-[13px] text-ink outline-none" />
    </label>
  );
}

/* ─── Figures ──────────────────────────────────────────────────────── */

/** Odometer: each digit rolls to its new value when the range changes. */
function Odo({ text }: { text: string }) {
  const chars = text.split("");
  return (
    <span className="relative inline-flex">
      <span className="sr-only">{text}</span>
      {chars.map((c, i) => {
        const k = chars.length - i; // keyed from the right, so units roll and tens appear on the left
        if (!/\d/.test(c)) return <span key={`c${k}`} aria-hidden>{c}</span>;
        return (
          <span key={`d${k}`} aria-hidden className="relative inline-block h-[1em] overflow-hidden tabular-nums leading-none">
            <span className="invisible">0</span>
            <span
              className="absolute inset-x-0 top-0 flex flex-col transition-transform duration-[450ms]"
              style={{ transform: `translateY(-${+c * 10}%)`, transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)" }}
            >
              {"0123456789".split("").map((d) => (
                <span key={d} className="h-[1em] leading-none">{d}</span>
              ))}
            </span>
          </span>
        );
      })}
    </span>
  );
}

function Duration({ secs, className }: { secs: number; className?: string }) {
  const parts = durationParts(secs);
  return (
    <span className={clsx("inline-flex items-baseline", className)}>
      {parts.map((p, i) => (
        <span key={p.u} className={clsx("inline-flex items-baseline", i > 0 && "ml-[0.18em]")}>
          <Odo text={p.v} />
          <span className="text-[0.62em] text-faint">{p.u}</span>
        </span>
      ))}
    </span>
  );
}

function Delta({ cur, prev, vs, compact }: { cur: number; prev: number; vs: string | null; compact?: boolean }) {
  if (!vs) return null;
  if (!prev && !cur) return <DeltaChip dir={0} text="—" vs={vs} compact={compact} />;
  if (!prev) return <DeltaChip dir={1} text="New" vs={vs} compact={compact} />;
  const pct = (cur - prev) / prev;
  const r = Math.abs(pct) >= 10 ? `${Math.round(pct)}×` : `${Math.abs(pct * 100).toFixed(Math.abs(pct) < 0.1 ? 1 : 0)}%`;
  return <DeltaChip dir={Math.sign(pct)} text={r} vs={vs} compact={compact} />;
}

function PointDelta({ cur, prev, vs }: { cur: number; prev: number; vs: string | null }) {
  if (!vs) return null;
  const d = Math.round((cur - prev) * 100);
  return <DeltaChip dir={Math.sign(d)} text={`${Math.abs(d)} pts`} vs={vs} compact />;
}

function DeltaChip({ dir, text, vs, compact }: { dir: number; text: string; vs: string; compact?: boolean }) {
  const Icon = dir > 0 ? TrendingUp : dir < 0 ? TrendingDown : Minus;
  return (
    <span
      title={vs}
      className={clsx(
        "inline-flex shrink-0 items-center gap-1 rounded-full font-mono text-[11px] tracking-[0.01em]",
        compact ? "h-5 px-1.5" : "h-6 px-2",
        dir > 0 ? "bg-good-soft text-good" : dir < 0 ? "bg-bad-soft text-bad" : "bg-sunken text-muted",
      )}
    >
      <Icon size={12} strokeWidth={2.25} aria-hidden />
      <span className="num">{text}</span>
      <span className="sr-only">{dir > 0 ? "up" : dir < 0 ? "down" : "no change"} {vs}</span>
    </span>
  );
}

/** Hatched fill for this period; the upright tick marks where the previous period ended. */
function HatchMeter({ value, prev, max, className, caption }: { value: number; prev: number | null; max?: number; className?: string; caption?: string }) {
  const scale = max ?? Math.max(value, prev ?? 0, 1e-9);
  const w = Math.min(1, value / scale);
  const p = prev === null ? null : Math.min(1, prev / scale);
  return (
    <div className={className}>
      <div className="relative h-[10px] rounded-[3px] bg-sunken">
        <div
          className="absolute inset-y-0 left-0 rounded-[3px] transition-[width] duration-[450ms]"
          style={{
            width: `${w * 100}%`,
            transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)",
            background: "repeating-linear-gradient(135deg, var(--ink-2) 0 2px, transparent 2px 5px)",
            opacity: 0.85,
          }}
        />
        {p !== null && p > 0 && (
          <div
            className="absolute -top-[3px] h-[16px] w-[2px] -translate-x-1/2 rounded-full bg-ink transition-[left] duration-[450ms]"
            style={{ left: `${p * 100}%`, transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)", boxShadow: "0 0 0 2px var(--surface)" }}
            title="Previous period"
          />
        )}
      </div>
      {caption && (
        <div className="mt-2 flex items-center gap-3 text-[11px] text-muted">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-3 rounded-[2px]" style={{ background: "repeating-linear-gradient(135deg, var(--ink-2) 0 1.5px, transparent 1.5px 3.5px)" }} />
            This period
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-[2px] rounded-full bg-ink" /> Last period
          </span>
        </div>
      )}
    </div>
  );
}

function DayStrip({ days }: { days: { key: string; secs: number }[] }) {
  const max = Math.max(...days.map((d) => d.secs), 1);
  return (
    <div className="flex gap-[3px]" aria-hidden>
      {days.map((d) => {
        const t = d.secs >= 60 ? 0.25 + 0.75 * Math.sqrt(d.secs / max) : 0;
        return (
          <span
            key={d.key}
            title={`${fmtDay(d.key, { weekday: "short", day: "numeric", month: "short" })} · ${d.secs ? fmtSecs(d.secs) : "nothing"}`}
            className="h-3 min-w-0 flex-1 rounded-[2px] transition-colors duration-300"
            style={{ background: t ? `color-mix(in srgb, var(--ink) ${Math.round(t * 80)}%, var(--sunken))` : "var(--sunken)" }}
          />
        );
      })}
    </div>
  );
}

/* ─── Charts ───────────────────────────────────────────────────────── */

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(el);
    setW(el.getBoundingClientRect().width);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

/** Round the axis up to a clean step of minutes or hours. */
function niceMax(secs: number) {
  const mins = secs / 60;
  const steps = [5, 10, 15, 30, 60, 90, 120, 180, 240, 360, 480, 720, 1200, 1800, 2400, 3600];
  const step = steps.find((s) => s * 4 >= mins) ?? Math.ceil(mins / 4 / 600) * 600;
  return { max: step * 4 * 60, step: step * 60 };
}
const axisLabel = (secs: number) => (secs === 0 ? "0" : secs < 3600 ? `${secs / 60}m` : `${+(secs / 3600).toFixed(1)}h`);

function StudyChart({ s }: { s: Stats }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const [grown, setGrown] = useState(false);
  const mods = useModules();
  const name = (slug: string) => mods.find((m) => m.slug === slug)?.title ?? slug;

  useEffect(() => {
    const t = requestAnimationFrame(() => requestAnimationFrame(() => setGrown(true)));
    return () => cancelAnimationFrame(t);
  }, []);

  const H = 210;
  const n = s.buckets.length;
  const { max, step } = niceMax(Math.max(...s.buckets.map((b) => b.secs), 60));
  const ticks = Array.from({ length: max / step + 1 }, (_, i) => i * step);
  const band = n ? width / n : 0;
  const barW = Math.max(2, Math.min(24, band - Math.max(2, band * 0.28)));
  const every = Math.max(1, Math.ceil(n / (width < 520 ? 5 : 8)));
  const today = dayKey();
  const bestKey = s.best && !s.weekly ? s.best.key : s.weekly ? s.buckets.reduce((b, x) => (x.secs > (b?.secs ?? 0) ? x : b), s.buckets[0])?.key : null;
  const empty = s.secs === 0;

  const label = (b: (typeof s.buckets)[number]) =>
    s.weekly ? `Week of ${fmtDay(b.from)}` : fmtDay(b.key, { weekday: "short", day: "numeric", month: "short" });
  const hb = hover !== null ? s.buckets[hover] : null;

  return (
    <div className="px-5 pb-4 pt-6">
      <div className="flex">
        {/* y axis */}
        <div className="relative w-9 shrink-0" style={{ height: H }}>
          {ticks.map((t) => (
            <span key={t} className="num absolute right-2 -translate-y-1/2 font-mono text-[10px] text-faint" style={{ top: H - (t / max) * H }}>
              {axisLabel(t)}
            </span>
          ))}
        </div>
        <div ref={ref} className="relative min-w-0 flex-1" style={{ height: H }} onPointerLeave={() => setHover(null)}>
          {ticks.map((t) => (
            <div key={t} className={clsx("absolute inset-x-0 h-px", t === 0 ? "bg-line-2" : "bg-line")} style={{ top: H - (t / max) * H }} />
          ))}
          {width > 0 &&
            s.buckets.map((b, i) => {
              const h = b.secs ? Math.max(3, (b.secs / max) * H) : 0;
              const isBest = b.key === bestKey && b.secs > 0;
              const on = hover === i;
              return (
                <button
                  key={b.key}
                  type="button"
                  aria-label={`${label(b)}: ${b.secs ? fmtSecs(b.secs) : "no study"}`}
                  onPointerEnter={() => setHover(i)}
                  onFocus={() => setHover(i)}
                  onBlur={() => setHover(null)}
                  className="group absolute bottom-0 top-0 outline-none"
                  style={{ left: i * band, width: band }}
                >
                  {on && <span className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-line-2" />}
                  <span
                    className="absolute bottom-0 left-1/2 -translate-x-1/2 rounded-t-[4px] transition-[height,background-color,opacity] duration-300"
                    style={{
                      width: barW,
                      height: grown ? h : 0,
                      transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)",
                      transitionDelay: grown && !on ? `${Math.min(i * 10, 220)}ms` : "0ms",
                      background: isBest ? "var(--accent)" : "var(--ink)",
                      opacity: isBest ? 1 : on ? 0.95 : hover !== null ? 0.4 : 0.72,
                    }}
                  />
                  {!b.secs && <span className="absolute bottom-0 left-1/2 h-[2px] -translate-x-1/2 rounded-full bg-line-2" style={{ width: Math.max(2, barW * 0.6) }} />}
                  {isBest && hover === null && (
                    <span
                      className="num pointer-events-none absolute left-1/2 -translate-x-1/2 whitespace-nowrap font-mono text-[10px] text-ink-2 transition-[bottom] duration-300"
                      style={{ bottom: (grown ? h : 0) + 6 }}
                    >
                      Best · {fmtSecs(b.secs)}
                    </span>
                  )}
                </button>
              );
            })}
          {empty && (
            <div className="pointer-events-none absolute inset-0 grid place-items-center">
              <div className="text-center">
                <div className="text-[13px] text-ink-2">No study logged in this range</div>
                <div className="mt-1 text-[12px] text-muted">Time counts while a lecture’s slides are on screen.</div>
              </div>
            </div>
          )}
          {/* tooltip */}
          <AnimatePresence>
            {hb && hover !== null && (
              <motion.div
                key="tip"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0, transition: { duration: 0.12, ease: EASE } }}
                exit={{ opacity: 0, transition: { duration: 0.08 } }}
                className="pointer-events-none absolute z-10 w-[200px] rounded-[10px] border border-line bg-surface p-2.5 shadow-[var(--shadow-2)]"
                style={{
                  left: Math.min(Math.max(hover * band + band / 2 - 100, -36), width - 200),
                  top: 4,
                }}
              >
                <div className="text-[11px] text-muted">{label(hb)}{!s.weekly && hb.key === today ? " · today" : ""}</div>
                <div className="mt-0.5 flex items-baseline justify-between">
                  <span className="num text-[16px] font-semibold tracking-[-0.02em]">{hb.secs ? fmtSecs(hb.secs) : "No study"}</span>
                  {hb.pages > 0 && <span className="num text-[11px] text-muted">{hb.pages} pages</span>}
                </div>
                {Object.keys(hb.byModule).length > 0 && (
                  <div className="mt-2 flex flex-col gap-1 border-t border-line pt-2">
                    {Object.entries(hb.byModule)
                      .sort((a, b) => b[1] - a[1])
                      .slice(0, 4)
                      .map(([slug, secs]) => (
                        <div key={slug} className="flex items-center justify-between gap-2 text-[11.5px]">
                          <span className="truncate text-ink-2">{name(slug)}</span>
                          <span className="num shrink-0 font-medium text-ink">{fmtSecs(secs)}</span>
                        </div>
                      ))}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
      {/* x axis */}
      <div className="relative ml-9 h-6">
        {width > 0 &&
          s.buckets.map((b, i) =>
            i % every === 0 || i === n - 1 ? (
              (i === n - 1 && i % every !== 0 && (n - 1) % every < every * 0.6) ? null : (
                <span
                  key={b.key}
                  className={clsx("absolute top-2 -translate-x-1/2 whitespace-nowrap font-mono text-[10px]", hover === i ? "text-ink" : "text-faint")}
                  style={{ left: i * band + band / 2 }}
                >
                  {!s.weekly && b.key === today ? "Today" : n <= 7 ? fmtDay(b.key, { weekday: "short" }) : fmtDay(b.from)}
                </span>
              )
            ) : null,
          )}
      </div>
    </div>
  );
}

function ModuleBars({ s }: { s: Stats }) {
  const max = Math.max(...s.byModule.map((m) => m.secs), 1);
  if (!s.byModule.length) return <div className="p-4 text-[12.5px] text-muted">Loading modules…</div>;
  return (
    <div className="flex flex-1 flex-col justify-center gap-1 p-2">
      {s.byModule.map((m) => (
        <Link key={m.slug} href={`/m/${m.slug}`} className="press group rounded-[10px] px-2.5 py-2 hover:bg-sunken">
          <div className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 truncate text-[13px] text-ink">{m.title}</span>
            <span className={clsx("num shrink-0 text-[12.5px] font-medium", m.secs ? "text-ink" : "text-faint")}>{m.secs ? fmtSecs(m.secs) : "—"}</span>
          </div>
          <div className="mt-1.5 flex items-center gap-2.5">
            <div className="relative h-1.5 flex-1 rounded-full bg-sunken group-hover:bg-line">
              <div
                className="absolute inset-y-0 left-0 rounded-full bg-ink-2 transition-[width] duration-[450ms]"
                style={{ width: m.secs ? `${Math.max(2, (m.secs / max) * 100)}%` : 0, transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)" }}
              />
            </div>
            <span className="w-[58px] shrink-0 text-right font-mono text-[10px] text-faint">{m.code}</span>
          </div>
        </Link>
      ))}
    </div>
  );
}

function QuizChart({ s }: { s: Stats }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const H = 180, PAD = 10;
  const pts = s.attempts;
  const t0 = parseDay(s.from) - 43_200_000, t1 = parseDay(s.to) + 43_200_000;
  const x = (at: number) => PAD + ((at - t0) / Math.max(1, t1 - t0)) * Math.max(0, width - PAD * 2);
  const y = (p: number) => PAD + (1 - p) * (H - PAD * 2);
  const line = pts.map((p, i) => `${i ? "L" : "M"}${x(p.at).toFixed(1)},${y(p.pct).toFixed(1)}`).join(" ");
  const area = pts.length > 1 ? `${line} L${x(pts[pts.length - 1].at).toFixed(1)},${H - PAD} L${x(pts[0].at).toFixed(1)},${H - PAD} Z` : "";
  const hp = hover !== null ? pts[hover] : null;

  const onMove = (e: React.PointerEvent) => {
    if (!pts.length) return;
    const r = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - r.left;
    let best = 0;
    pts.forEach((p, i) => Math.abs(x(p.at) - px) < Math.abs(x(pts[best].at) - px) && (best = i));
    setHover(best);
  };

  return (
    <div className="flex gap-0 px-4 pb-4 pt-4">
      <div className="relative w-9 shrink-0" style={{ height: H }}>
        {[1, 0.5, 0].map((t) => (
          <span key={t} className="absolute right-2 -translate-y-1/2 font-mono text-[10px] text-faint" style={{ top: y(t) }}>
            {t * 100}%
          </span>
        ))}
      </div>
      <div ref={ref} className="relative min-w-0 flex-1" style={{ height: H }} onPointerMove={onMove} onPointerLeave={() => setHover(null)}>
        {width > 0 && (
          <svg width={width} height={H} className="absolute inset-0 overflow-visible" aria-hidden>
            {[1, 0.5, 0].map((t) => (
              <line key={t} x1={0} x2={width} y1={y(t)} y2={y(t)} stroke={t === 0 ? "var(--line-2)" : "var(--line)"} strokeWidth={1} />
            ))}
            {hp && <line x1={x(hp.at)} x2={x(hp.at)} y1={0} y2={H - PAD} stroke="var(--line-2)" strokeWidth={1} />}
            {area && <path d={area} fill="var(--ink)" opacity={0.06} />}
            {pts.length > 1 && (
              <motion.path
                key={`${s.from}${s.to}${pts.length}`}
                d={line}
                fill="none"
                stroke="var(--ink-2)"
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1, transition: { duration: 0.5, ease: EASE } }}
              />
            )}
            {pts.map((p, i) => (
              <circle
                key={`${p.quizId}${p.at}`}
                cx={x(p.at)}
                cy={y(p.pct)}
                r={hover === i ? 5.5 : 4}
                fill={hover === i ? "var(--accent)" : "var(--ink)"}
                stroke="var(--surface)"
                strokeWidth={2}
                style={{ transition: "r 150ms cubic-bezier(0.16,1,0.3,1), fill 150ms" }}
              />
            ))}
          </svg>
        )}
        {!pts.length && (
          <div className="absolute inset-0 grid place-items-center text-center">
            <div>
              <div className="text-[13px] text-ink-2">No quizzes taken in this range</div>
              <div className="mt-1 text-[12px] text-muted">Ask Claude for a quiz on any lecture.</div>
            </div>
          </div>
        )}
        {hp && hover !== null && (
          <div
            className="pointer-events-none absolute z-10 w-[190px] rounded-[10px] border border-line bg-surface p-2.5 shadow-[var(--shadow-2)]"
            style={{ left: Math.min(Math.max(x(hp.at) - 95, -36), width - 190), top: y(hp.pct) > H / 2 ? 0 : H - 82 }}
          >
            <div className="truncate text-[11px] text-muted">{hp.title}</div>
            <div className="mt-0.5 flex items-baseline justify-between">
              <span className="num text-[16px] font-semibold tracking-[-0.02em]">{Math.round(hp.pct * 100)}%</span>
              <span className="num text-[11px] text-muted">{hp.answered} answered</span>
            </div>
            <div className="mt-1 text-[11px] text-faint">{new Date(hp.at).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</div>
          </div>
        )}
      </div>
    </div>
  );
}

function TopItems({ s }: { s: Stats }) {
  const mods = useModules();
  const rows = s.byItem
    .map((r) => {
      const mod = mods.find((m) => m.slug === r.slug);
      const item = mod?.items.find((i) => i.id === r.id);
      return item && mod ? { ...r, item, mod } : null;
    })
    .filter((r): r is NonNullable<typeof r> => !!r)
    .slice(0, 6);
  if (!rows.length) return <div className="grid h-[212px] place-items-center px-4 text-center text-[12.5px] text-muted">Open a lecture and it shows up here.</div>;
  const max = rows[0].secs;
  return (
    <div className="flex flex-col p-2">
      {rows.map((r) => (
        <Link key={`${r.slug}/${r.id}`} href={itemHref(r.slug, r.item)} className="press group flex items-center gap-3 rounded-[10px] px-2.5 py-2 hover:bg-sunken">
          <span className="grid h-7 w-9 shrink-0 place-items-center rounded-[7px] border border-line bg-surface-2 font-mono text-[10px] text-muted">{itemShort(r.item)}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px] text-ink">{r.item.title}</span>
            <span className="mt-1 flex items-center gap-2">
              <span className="h-1 rounded-full bg-ink-2/70 transition-[width] duration-[450ms]" style={{ width: `${Math.max(4, (r.secs / max) * 100)}%`, maxWidth: "70%", transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)" }} />
              <span className="font-mono text-[9.5px] text-faint">{r.mod.code}</span>
            </span>
          </span>
          <span className="shrink-0 text-right">
            <span className="num block text-[12.5px] font-medium">{fmtSecs(r.secs)}</span>
            <span className="num block text-[10.5px] text-muted">{r.pages} p</span>
          </span>
          <ArrowUpRight size={13} className="shrink-0 text-faint opacity-0 transition-opacity group-hover:opacity-100" />
        </Link>
      ))}
    </div>
  );
}

/** The last thing on the page: the best moments of the period. */
function Highlights({ s, i }: { s: Stats; i: number }) {
  const top = s.byModule[0]?.secs ? s.byModule[0] : null;
  const items = [
    {
      k: "Best day",
      v: s.best ? fmtSecs(s.best.secs) : "—",
      sub: s.best ? fmtDay(s.best.key, { weekday: "long", day: "numeric", month: "short" }) : "Nothing logged yet",
      accent: !!s.best,
    },
    { k: "Longest streak", v: s.longestStreak ? `${s.longestStreak} day${s.longestStreak === 1 ? "" : "s"}` : "—", sub: "Days in a row with a minute or more" },
    { k: "Top module", v: top ? fmtSecs(top.secs) : "—", sub: top ? top.title : "No module opened yet" },
    { k: "Notes written", v: String(s.notes), sub: s.notes ? "Saved from your Claude chats" : "Ask Claude to save a note" },
  ];
  return (
    <Card i={i} className="grid divide-y divide-line sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
      {items.map((x) => (
        <div key={x.k} className="relative flex flex-col gap-1 p-4">
          <span className="label flex items-center gap-1.5">
            {x.accent && <span className="size-1.5 rounded-full bg-accent" />}
            {x.k}
          </span>
          <span className="num text-[20px] font-semibold tracking-[-0.03em]">{x.v}</span>
          <span className="truncate text-[12px] text-muted">{x.sub}</span>
        </div>
      ))}
    </Card>
  );
}
