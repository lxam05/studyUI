"use client";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, X } from "lucide-react";
import clsx from "clsx";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { undoToast } from "./undo-toast";

const EASE = [0.16, 1, 0.3, 1] as const;

interface Task {
  id: string;
  text: string;
  done: boolean;
}

interface TodoState {
  open: boolean;
  tasks: Task[];
  set: (p: Partial<Omit<TodoState, "set">>) => void;
}

export const useTodo = create<TodoState>()(
  persist((set) => ({ open: false, tasks: [], set: (p) => set(p) }), {
    name: "study-todo",
    partialize: (s) => ({ tasks: s.tasks }), // always starts closed
  }),
);

const setTasks = (fn: (t: Task[]) => Task[]) => useTodo.getState().set({ tasks: fn(useTodo.getState().tasks) });

/** The to-do card: a small popup over the page, like the search menu. */
export function TodoCard() {
  const { open, tasks, set } = useTodo();
  const [text, setText] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const close = () => set({ open: false });

  useEffect(() => {
    if (open) setTimeout(() => input.current?.focus(), 0);
    else setText("");
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const add = () => {
    const t = text.trim();
    if (!t) return;
    setTasks((all) => [{ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), text: t, done: false }, ...all]);
    setText("");
  };
  const toggle = (id: string) => setTasks((all) => all.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  const remove = (id: string) => {
    const before = useTodo.getState().tasks;
    setTasks((all) => all.filter((t) => t.id !== id));
    undoToast("Task deleted", () => useTodo.getState().set({ tasks: before }));
  };
  const clearDone = () => {
    const before = useTodo.getState().tasks;
    const n = before.filter((t) => t.done).length;
    setTasks((all) => all.filter((t) => !t.done));
    undoToast(`Cleared ${n} done`, () => useTodo.getState().set({ tasks: before }));
  };

  // Open tasks first, finished ones sink to the bottom.
  const sorted = [...tasks.filter((t) => !t.done), ...tasks.filter((t) => t.done)];
  const left = tasks.length - tasks.filter((t) => t.done).length;
  const doneCount = tasks.length - left;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-start justify-center pt-[14vh]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { duration: 0.12 } }}
          exit={{ opacity: 0, transition: { duration: 0.08 } }}
          style={{ background: "var(--scrim)" }}
          onMouseDown={close}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.98, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0, transition: { duration: 0.16, ease: EASE } }}
            exit={{ opacity: 0, scale: 0.99, transition: { duration: 0.08 } }}
            onMouseDown={(e) => e.stopPropagation()}
            className="card w-[440px] max-w-[92vw] overflow-hidden shadow-[var(--shadow-lift)]"
            role="dialog"
            aria-label="To-do"
          >
            <div className="flex items-center justify-between px-4 pb-1 pt-3.5">
              <span className="label">To-do</span>
              <span className="kbd">esc</span>
            </div>

            <div className="px-4">
              <input
                ref={input}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && add()}
                placeholder="Add a task…"
                className="h-11 w-full border-b border-line bg-transparent text-[14px] outline-none placeholder:text-faint"
              />
            </div>

            <div className="scroll-thin max-h-[48vh] overflow-y-auto px-2 py-1.5">
              {tasks.length === 0 && <div className="px-2 py-8 text-center text-[13px] text-faint">Nothing to do.</div>}
              <AnimatePresence initial={false}>
                {sorted.map((t) => (
                  <motion.div
                    key={t.id}
                    layout
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto", transition: { duration: 0.18, ease: EASE } }}
                    exit={{ opacity: 0, height: 0, transition: { duration: 0.12 } }}
                    transition={{ layout: { duration: 0.22, ease: EASE } }}
                    className="overflow-hidden"
                  >
                    <div className="group flex items-center gap-3 rounded-[9px] px-2 py-2 hover:bg-sunken">
                      <button
                        onClick={() => toggle(t.id)}
                        aria-label={t.done ? "Mark not done" : "Mark done"}
                        className={clsx(
                          "press grid size-[18px] shrink-0 place-items-center rounded-full border",
                          t.done ? "border-ink bg-ink text-bg" : "border-line-2 hover:border-muted",
                        )}
                      >
                        {t.done && <Check size={11} strokeWidth={3} />}
                      </button>
                      <span
                        onClick={() => toggle(t.id)}
                        className={clsx(
                          "min-w-0 flex-1 cursor-default break-words text-[13.5px] transition-colors",
                          t.done ? "text-faint line-through" : "text-ink",
                        )}
                      >
                        {t.text}
                      </span>
                      <button
                        onClick={() => remove(t.id)}
                        aria-label="Delete task"
                        className="press grid size-6 shrink-0 place-items-center rounded-[7px] text-faint opacity-0 hover:bg-surface hover:text-ink focus-visible:opacity-100 group-hover:opacity-100"
                      >
                        <X size={13} />
                      </button>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>

            {tasks.length > 0 && (
              <div className="flex h-10 items-center justify-between border-t border-line px-4">
                <span className="label num">{left} left</span>
                {doneCount > 0 && (
                  <button onClick={clearDone} className="press text-[12px] text-muted hover:text-ink">
                    Clear done
                  </button>
                )}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Sidebar button that opens the card. Shows how many are left. */
export function TodoToggle() {
  const left = useTodo((s) => s.tasks.filter((t) => !t.done).length);
  return (
    <button
      className="press relative grid size-8 shrink-0 place-items-center rounded-[9px] text-muted hover:bg-sunken hover:text-ink"
      onClick={() => useTodo.getState().set({ open: true })}
      aria-label="To-do"
      title="To-do (⌘;)"
    >
      <svg viewBox="0 0 16 16" className="size-[15px]" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <rect x="2" y="2" width="12" height="12" rx="3.5" />
        <path d="M5.5 8.2l1.7 1.6L10.6 6.3" />
      </svg>
      {left > 0 && <span className="absolute right-1 top-1 size-1.5 rounded-full bg-ink" />}
    </button>
  );
}
