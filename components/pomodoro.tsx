"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { EyeOff, Minus, Pause, Play, Plus, RotateCcw, SkipForward } from "lucide-react";
import clsx from "clsx";
import { toast } from "sonner";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { useStudy } from "@/lib/store";

type Mode = "focus" | "short" | "long";
const MINUTES: Record<Mode, number> = { focus: 25, short: 5, long: 15 };
const LABEL: Record<Mode, string> = { focus: "Focus", short: "Short break", long: "Long break" };
const SHORT_LABEL: Record<Mode, string> = { focus: "Focus", short: "Short", long: "Long" };
const STEP = 5;
const MAX: Record<Mode, number> = { focus: 120, short: 30, long: 60 };
const EASE = [0.16, 1, 0.3, 1] as const;

interface PomoState {
  visible: boolean;
  pos: { x: number; y: number } | null; // top-left in px; null = default spot
  mode: Mode;
  endsAt: number | null; // running when set
  left: number; // ms remaining while paused
  done: number; // focus sessions completed today-ish
  mins: Record<Mode, number>; // your chosen length for each mode
  countedTo: number | null; // focus time up to here is already logged as study time
  docked: boolean; // snapped into the sidebar header, where the Study card is
  dockHover: boolean; // being dragged over the dock right now
  set: (p: Partial<Omit<PomoState, "set">>) => void;
}

export const usePomo = create<PomoState>()(
  persist(
    (set) => ({
      visible: true,
      pos: null,
      mode: "focus",
      endsAt: null,
      left: MINUTES.focus * 60_000,
      done: 0,
      mins: MINUTES,
      countedTo: null,
      docked: false,
      dockHover: false,
      set: (p) => set(p),
    }),
    { name: "study-pomodoro", partialize: (s) => ({ ...s, dockHover: false }) },
  ),
);

/* ─── Sound: a soft two-note bell, synthesised so there's nothing to load ─── */
let ctx: AudioContext | null = null;
function audio() {
  if (!ctx) ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}
function bell(ac: AudioContext, freq: number, at: number, gain: number, nodes: OscillatorNode[]) {
  const out = ac.createGain();
  out.gain.setValueAtTime(0, at);
  out.gain.linearRampToValueAtTime(gain, at + 0.012);
  out.gain.exponentialRampToValueAtTime(0.0001, at + 2.2);
  const lp = ac.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 3200;
  out.connect(lp).connect(ac.destination);
  // Fundamental plus a quiet inharmonic partial gives a small glass-bell tone.
  for (const [mult, g] of [[1, 1], [2.76, 0.18], [5.4, 0.05]] as const) {
    const o = ac.createOscillator();
    const og = ac.createGain();
    o.type = "sine";
    o.frequency.value = freq * mult;
    og.gain.value = g;
    o.connect(og).connect(out);
    o.start(at);
    o.stop(at + 2.3);
    nodes.push(o);
  }
}
/** Schedule the chime `delay` seconds from now on the audio clock, which keeps
 *  exact time even when the tab is in the background. Returns a cancel function
 *  that only cancels if it hasn't started ringing yet. */
export function chime(delay = 0) {
  try {
    const ac = audio();
    const t = ac.currentTime + Math.max(0.02, delay);
    const nodes: OscillatorNode[] = [];
    bell(ac, 1046.5, t, 0.06, nodes); // C6
    bell(ac, 1568, t + 0.16, 0.045, nodes); // G6
    return () => {
      if (ac.currentTime < t - 0.15) nodes.forEach((n) => n.stop());
    };
  } catch {
    return () => {};
  }
}

/** Log the focus time the running timer has covered since it was last counted.
 *  Time studied is time on the focus timer, wherever you are, credited to the
 *  module you last had open. Breaks and a paused timer don't count. */
export function creditStudy(now = Date.now()) {
  const p = usePomo.getState();
  if (p.mode !== "focus" || p.endsAt === null) return;
  const to = Math.min(now, p.endsAt);
  if (p.countedTo === null || p.countedTo === undefined) return p.set({ countedTo: to });
  if (to <= p.countedTo) return;
  const st = useStudy.getState();
  st.addStudy(st.lastModule ?? "infosec", p.countedTo, to);
  p.set({ countedTo: to });
}

/** The sidebar header marks where the timer can snap with this id. */
export const DOCK_ID = "timer-dock";
const DOCK_PILL = 36; // px, height of the timer when docked
const DOCK_SNAP = 20; // px of slack around the dock that still counts as dropping on it
const dockRect = () => document.getElementById(DOCK_ID)?.getBoundingClientRect() ?? null;
const overDock = (x: number, y: number) => {
  const r = dockRect();
  return !!r && x >= r.left - DOCK_SNAP && x <= r.right + DOCK_SNAP && y >= r.top - DOCK_SNAP && y <= r.bottom + DOCK_SNAP;
};

const fmt = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

export function Pomodoro() {
  const { visible, pos, mode, endsAt, left, done, docked, set } = usePomo();
  const sidebarCollapsed = useStudy((s) => s.sidebarCollapsed);
  const mins = usePomo((s) => s.mins) ?? MINUTES;
  const [now, setNow] = useState(() => Date.now());
  const [open, setOpen] = useState(false);
  const [drag, setDrag] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ x: number; y: number; dx: number; dy: number; moved: boolean } | null>(null);
  const [livePos, setLivePos] = useState(pos);
  const [dock, setDock] = useState<DOMRect | null>(null);
  const isDocked = docked && !!dock;

  // Find the dock in the sidebar. It's gone while the sidebar is collapsed,
  // and then the timer floats where it last was.
  useLayoutEffect(() => {
    if (!docked) return setDock(null);
    const measure = () => setDock(dockRect());
    measure();
    const raf = requestAnimationFrame(measure); // once the sidebar has laid out
    window.addEventListener("resize", measure);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", measure);
    };
  }, [docked, sidebarCollapsed, visible]);

  const running = endsAt !== null;
  const remaining = running ? endsAt - now : left;
  const total = mins[mode] * 60_000;
  const progress = 1 - remaining / total;

  useEffect(() => setLivePos(pos), [pos]);

  // Tick while running, and handle completion (also on reload after it ended).
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [running]);

  // Log study time as it goes, so a closed tab or a crash loses at most half a minute.
  useEffect(() => {
    if (!running || mode !== "focus") return;
    const t = setInterval(() => creditStudy(), 30_000);
    const onHide = () => document.visibilityState === "hidden" && creditStudy();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onHide);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onHide);
    };
  }, [running, mode]);

  // The chime is scheduled ahead on the audio clock; pausing or resetting cancels it.
  useEffect(() => {
    if (endsAt === null) return;
    return chime((endsAt - Date.now()) / 1000);
  }, [endsAt]);

  useEffect(() => {
    if (!running || remaining > 0) return;
    const wasFocus = mode === "focus";
    creditStudy(endsAt ?? Date.now());
    const nextDone = wasFocus ? done + 1 : done;
    const next: Mode = wasFocus ? (nextDone % 4 === 0 ? "long" : "short") : "focus";
    if (wasFocus) useStudy.getState().addFocus({ at: endsAt ?? Date.now(), mins: mins.focus });
    set({ endsAt: null, mode: next, left: mins[next] * 60_000, done: nextDone });
    toast(wasFocus ? "Focus session done" : "Break's over", {
      description: wasFocus ? `Take ${mins[next]} minutes.` : "Back to it.",
    });
  }, [running, remaining, mode, done, set, mins, endsAt]);

  // Countdown in the tab title while running.
  useEffect(() => {
    if (!running) return;
    const base = document.title.replace(/^\d\d:\d\d · /, "");
    document.title = `${fmt(remaining)} · ${base}`;
    return () => {
      document.title = document.title.replace(/^\d\d:\d\d · /, "");
    };
  }, [running, remaining]);

  // Keep it on screen if the window shrinks.
  useEffect(() => {
    const onResize = () => {
      const { pos: p, docked: d } = usePomo.getState();
      if (p && !d) set({ pos: clamp(p, box.current) });
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [set]);

  const start = () => {
    audio(); // unlock sound on a user gesture so the chime can play later
    const t = Date.now();
    set({ endsAt: t + left, countedTo: t });
    setNow(Date.now());
  };
  const pause = () => {
    creditStudy();
    set({ endsAt: null, left: Math.max(0, (endsAt ?? 0) - Date.now()) });
  };
  const reset = () => {
    creditStudy();
    set({ endsAt: null, left: mins[mode] * 60_000 });
  };
  const pick = (m: Mode) => {
    creditStudy();
    set({ mode: m, endsAt: null, left: mins[m] * 60_000 });
  };

  // ±5 minutes on the current mode. A running or paused timer keeps its progress
  // and just gains or loses the time; it never drops below one minute left.
  const cur = mins[mode];
  const canDown = cur > STEP && remaining - STEP * 60_000 >= 60_000;
  const canUp = cur < MAX[mode];
  const adjust = (dir: 1 | -1) => {
    if (dir === 1 ? !canUp : !canDown) return;
    const delta = dir * STEP * 60_000;
    const nextMins = { ...mins, [mode]: cur + dir * STEP };
    creditStudy();
    if (running) set({ mins: nextMins, endsAt: endsAt! + delta });
    else set({ mins: nextMins, left: left + delta });
  };
  const skip = () => {
    const next: Mode = mode === "focus" ? "short" : "focus";
    pick(next);
  };

  // Direct manipulation: move 1:1 with the pointer.
  const onPointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("button")) return;
    e.preventDefault(); // no text selection while dragging
    const r = box.current!.getBoundingClientRect();
    dragRef.current = { x: e.clientX, y: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, moved: false };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    if (!d.moved) {
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 4) return; // a click, not a drag
      d.moved = true;
      setDrag(true);
      setOpen(false);
      if (usePomo.getState().docked) set({ docked: false }); // pulled out of the dock
    }
    setLivePos(clamp({ x: e.clientX - d.dx, y: e.clientY - d.dy }, box.current));
    const over = overDock(e.clientX, e.clientY);
    if (over !== usePomo.getState().dockHover) set({ dockHover: over });
  };
  const onPointerUp = () => {
    const d = dragRef.current;
    dragRef.current = null;
    setDrag(false);
    if (d?.moved && usePomo.getState().dockHover) set({ docked: true, dockHover: false });
    else if (d?.moved && livePos) set({ pos: livePos, dockHover: false });
    else if (d && !d.moved) setOpen((o) => !o);
  };

  const style = isDocked
    ? { left: dock.left, top: dock.top + (dock.height - DOCK_PILL) / 2, width: dock.width }
    : livePos
      ? { left: livePos.x, top: livePos.y }
      : { left: 264, bottom: 60 };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="pomo"
          ref={box}
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: drag ? 1.04 : 1, rotate: drag ? -1.5 : 0, transition: { duration: drag ? 0.15 : 0.22, ease: EASE } }}
          exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.12, ease: [0.7, 0, 0.84, 0] } }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          style={{ ...style, position: "fixed", touchAction: "none", boxShadow: drag ? "var(--shadow-lift)" : isDocked ? "var(--shadow-1)" : "var(--shadow-2)" }}
          className={clsx(
            "z-40 select-none overflow-hidden border border-line bg-surface/95 backdrop-blur",
            isDocked ? "rounded-[10px]" : "rounded-[16px]",
            drag ? "cursor-grabbing bg-surface-2" : "cursor-grab",
          )}
          aria-label="Pomodoro timer"
        >
          {/* Pill */}
          {/* Docked, it's a little smaller to fit where the Study card goes. */}
          <div className={clsx("flex items-center", isDocked ? "h-[34px] gap-2 pl-2.5 pr-1" : "h-11 gap-2.5 pl-3 pr-1.5")}>
            <Ring progress={running || left < total ? progress : 0} running={running} />
            <span className={clsx("num font-mono font-medium tracking-[-0.02em] text-ink", isDocked ? "text-[13px]" : "text-[14px]")}>{fmt(remaining)}</span>
            <span className={clsx("truncate text-muted", isDocked ? "text-[11.5px]" : "text-[12px]")}>{LABEL[mode]}</span>
            <button
              className={clsx(
                "press grid shrink-0 place-items-center text-ink-2 hover:bg-sunken hover:text-ink",
                isDocked ? "ml-auto size-7 rounded-[8px]" : "ml-1 size-8 rounded-[10px]",
              )}
              onClick={running ? pause : start}
              aria-label={running ? "Pause" : "Start"}
            >
              {running ? <Pause size={14} fill="currentColor" strokeWidth={0} /> : <Play size={14} fill="currentColor" strokeWidth={0} />}
            </button>
          </div>

          {/* Expanded controls */}
          <motion.div
            initial={false}
            animate={{ height: open ? "auto" : 0, opacity: open ? 1 : 0 }}
            transition={{ duration: open ? 0.22 : 0.12, ease: open ? EASE : [0.7, 0, 0.84, 0] }}
            className="overflow-hidden"
          >
            <div className="border-t border-line px-2 pb-2 pt-2">
              <div className="grid grid-cols-3 gap-0.5 rounded-[10px] bg-sunken p-0.5">
                {(Object.keys(MINUTES) as Mode[]).map((m) => (
                  <button
                    key={m}
                    onClick={() => pick(m)}
                    className={clsx(
                      "h-7 rounded-[8px] text-[11.5px] font-medium transition-colors",
                      mode === m ? "bg-surface text-ink shadow-[var(--shadow-1)] ring-1 ring-line" : "text-muted hover:text-ink-2",
                    )}
                  >
                    {SHORT_LABEL[m]}
                  </button>
                ))}
              </div>
              <div className="mt-1.5 flex items-center justify-between rounded-[10px] border border-line px-1 py-1">
                <button className="icon-btn press size-7" onClick={() => adjust(-1)} disabled={!canDown} aria-label="5 minutes less" title="−5 min">
                  <Minus size={13} />
                </button>
                <span className="num font-mono text-[12.5px] text-ink">
                  {cur}
                  <span className="text-faint"> min</span>
                </span>
                <button className="icon-btn press size-7" onClick={() => adjust(1)} disabled={!canUp} aria-label="5 minutes more" title="+5 min">
                  <Plus size={13} />
                </button>
              </div>
              <div className="mt-1.5 flex items-center">
                <span className="label pl-1.5">{done} done</span>
                <div className="ml-auto flex">
                  <button className="icon-btn press size-7" onClick={reset} aria-label="Reset" title="Reset">
                    <RotateCcw size={13} />
                  </button>
                  <button className="icon-btn press size-7" onClick={skip} aria-label="Skip" title="Skip">
                    <SkipForward size={13} />
                  </button>
                  <button
                    className="icon-btn press size-7"
                    onClick={() => {
                      set({ visible: false });
                      toast("Timer hidden", {
                        description: running ? "Still running in the background. Bring it back from the sidebar." : "Bring it back from the sidebar.",
                        action: { label: "Undo", onClick: () => usePomo.getState().set({ visible: true }) },
                      });
                    }}
                    aria-label="Hide timer"
                    title="Hide"
                  >
                    <EyeOff size={13} />
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Ring({ progress, running }: { progress: number; running: boolean }) {
  const r = 7, c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 18 18" className="size-[18px] shrink-0 -rotate-90" aria-hidden>
      <circle cx="9" cy="9" r={r} fill="none" stroke="var(--line-2)" strokeWidth="2" />
      <circle
        cx="9"
        cy="9"
        r={r}
        fill="none"
        stroke={running ? "var(--ink)" : "var(--muted)"}
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray={`${c * Math.min(1, Math.max(0, progress))} ${c}`}
        style={{ transition: "stroke-dasharray 250ms linear" }}
      />
    </svg>
  );
}

function clamp(p: { x: number; y: number }, el: HTMLElement | null) {
  const w = el?.offsetWidth ?? 200, h = el?.offsetHeight ?? 44, m = 8;
  return { x: Math.min(Math.max(m, p.x), window.innerWidth - w - m), y: Math.min(Math.max(m, p.y), window.innerHeight - h - m) };
}

/** Sidebar toggle. Hidden means hidden: no countdown here either. */
export function PomodoroToggle() {
  const { visible, set } = usePomo();
  return (
    <button
      className={clsx("press grid size-8 shrink-0 place-items-center rounded-[9px] text-muted hover:bg-sunken hover:text-ink", visible && "text-ink")}
      onClick={() => set({ visible: !visible })}
      aria-label={visible ? "Hide timer" : "Show timer"}
      title={visible ? "Hide timer" : "Show timer"}
    >
      <TimerIcon />
    </button>
  );
}

function TimerIcon() {
  return (
    <svg viewBox="0 0 16 16" className="size-[15px]" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden>
      <circle cx="8" cy="9" r="5.5" />
      <path d="M8 6.5V9l1.6 1.2M6.5 1.75h3" />
    </svg>
  );
}
