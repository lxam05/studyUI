"use client";
import { useEffect, useState } from "react";
import { useParams, usePathname } from "next/navigation";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { Toaster } from "sonner";
import { ModuleProvider } from "./module-context";
import { Sidebar } from "./sidebar";
import { ClaudePanel } from "./claude-panel";
import { CommandMenu } from "./command-menu";
import { ClaudeMark } from "./icons";
import { Pomodoro, creditStudy } from "./pomodoro";
import { Workspace } from "./workspace";
import { TodoCard, useTodo } from "./todo";
import { useStudy } from "@/lib/store";

export function Shell({ children }: { children: React.ReactNode }) {
  const param = useParams().slug;
  const lastModule = useStudy((s) => s.lastModule);
  const slug = param ? String(param) : (lastModule ?? "infosec");
  const onWorkspace = usePathname() === `/m/${slug}`;
  const theme = useStudy((s) => s.theme);
  const claudeOpen = useStudy((s) => s.claudeOpen);
  const [cmd, setCmd] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => setHydrated(true), []);
  useEffect(() => {
    if (!param || useStudy.getState().lastModule === String(param)) return;
    creditStudy(); // timer time so far belongs to the module you're leaving
    useStudy.getState().set({ lastModule: String(param) });
  }, [param]);
  useEffect(() => {
    if (theme === "system") document.documentElement.removeAttribute("data-theme");
    else document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") (e.preventDefault(), setCmd((x) => !x));
      if ((e.metaKey || e.ctrlKey) && e.key === ";") {
        e.preventDefault();
        useTodo.getState().set({ open: !useTodo.getState().open });
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        useStudy.getState().set({ claudeOpen: !useStudy.getState().claudeOpen });
      }
    };
    const onSearch = () => setCmd(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("study:search", onSearch);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("study:search", onSearch);
    };
  }, []);

  if (!hydrated) return <div className="h-screen bg-bg" />;

  return (
    <MotionConfig reducedMotion="user">
      <ModuleProvider slug={slug}>
        <div className="flex h-screen overflow-hidden bg-bg">
          <Sidebar slug={slug} />
          <main className="relative min-w-0 flex-1">
            {onWorkspace && <Workspace slug={slug} />}
            {children}
          </main>
          <ClaudePanel slug={slug} />
        </div>
        <AnimatePresence>
          {!claudeOpen && (
            <motion.button
              key="fab"
              initial={{ opacity: 0, scale: 0.9, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0, transition: { duration: 0.22, ease: [0.16, 1, 0.3, 1] } }}
              exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.1 } }}
              onClick={() => useStudy.getState().set({ claudeOpen: true })}
              className="press fixed bottom-5 right-5 z-30 flex h-11 items-center gap-2 rounded-full border border-line bg-surface pl-3.5 pr-4 text-[13px] font-medium shadow-[var(--shadow-lift)]"
            >
              <ClaudeMark className="size-4 text-[#d97757]" /> Ask Claude <span className="kbd ml-1">⌘J</span>
            </motion.button>
          )}
        </AnimatePresence>
        <Pomodoro />
        <TodoCard />
        <CommandMenu slug={slug} open={cmd} onClose={() => setCmd(false)} />
        <Toaster position="bottom-left" duration={2500} visibleToasts={3} gap={10} />
      </ModuleProvider>
    </MotionConfig>
  );
}

