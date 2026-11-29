"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { FileText, LayoutGrid, ListChecks, Search } from "lucide-react";
import clsx from "clsx";
import { useModule } from "./module-context";
import { getPages, itemHref, itemShort } from "@/lib/content";
import { useStudy } from "@/lib/store";

type Result = { key: string; title: string; sub?: string; href: string; icon: "lecture" | "quiz" | "page" | "home" };

export function CommandMenu({ slug, open, onClose }: { slug: string; open: boolean; onClose: () => void }) {
  const router = useRouter();
  const { items } = useModule();
  const allQuizzes = useStudy((s) => s.quizzes);
  const quizzes = useMemo(() => allQuizzes.filter((q) => q.slug === slug), [allQuizzes, slug]);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const [pages, setPages] = useState<Record<string, string[]>>({});
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setQ("");
    setSel(0);
    setTimeout(() => input.current?.focus(), 0);
    Promise.all(items.map(async (i) => [i.id, await getPages(slug, i)] as const)).then((all) => setPages(Object.fromEntries(all)));
  }, [open, items, slug]);

  const results = useMemo<Result[]>(() => {
    const s = q.trim().toLowerCase();
    const base: Result[] = [
      { key: "home", title: "Workspace", href: `/m/${slug}`, icon: "home" },
      ...items.map((i) => ({ key: i.id, title: i.title, sub: itemShort(i), href: itemHref(slug, i), icon: "lecture" as const })),
      ...quizzes.map((x) => ({ key: x.id, title: x.title, sub: "Quiz", href: `/m/${slug}/quiz/${x.id}`, icon: "quiz" as const })),
    ];
    if (!s) return base.slice(0, 9);
    const named = base.filter((r) => r.title.toLowerCase().includes(s) || r.sub?.toLowerCase().includes(s));
    const hits: Result[] = [];
    if (s.length > 2)
      for (const it of items) {
        (pages[it.id] ?? []).forEach((t, idx) => {
          const at = t.toLowerCase().indexOf(s);
          if (at < 0 || hits.length > 30) return;
          const snip = t.slice(Math.max(0, at - 30), at + 70).replace(/\s+/g, " ");
          hits.push({ key: `${it.id}-${idx}`, title: snip, sub: `${itemShort(it)} · p.${idx + 1}`, href: itemHref(slug, it, idx + 1) + `&t=${Date.now()}`, icon: "page" });
        });
      }
    return [...named, ...hits].slice(0, 40);
  }, [q, items, quizzes, pages, slug]);

  const go = (r?: Result) => {
    if (!r) return;
    onClose();
    router.push(r.href);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-start justify-center pt-[14vh]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { duration: 0.12 } }}
          exit={{ opacity: 0, transition: { duration: 0.08 } }}
          style={{ background: "var(--scrim)" }}
          onMouseDown={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.98, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0, transition: { duration: 0.14, ease: [0.16, 1, 0.3, 1] } }}
            exit={{ opacity: 0, scale: 0.99, transition: { duration: 0.08 } }}
            onMouseDown={(e) => e.stopPropagation()}
            className="card w-[600px] max-w-[92vw] overflow-hidden shadow-[var(--shadow-lift)]"
          >
            <div className="flex items-center gap-3 border-b border-line px-4">
              <Search size={16} className="text-muted" />
              <input
                ref={input}
                value={q}
                onChange={(e) => (setQ(e.target.value), setSel(0))}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") (e.preventDefault(), setSel((x) => Math.min(results.length - 1, x + 1)));
                  if (e.key === "ArrowUp") (e.preventDefault(), setSel((x) => Math.max(0, x - 1)));
                  if (e.key === "Enter") go(results[sel]);
                  if (e.key === "Escape") onClose();
                }}
                placeholder="Jump to a lecture, or search every slide…"
                className="h-12 flex-1 bg-transparent text-[14px] outline-none placeholder:text-faint"
              />
              <span className="kbd">esc</span>
            </div>
            <div className="scroll-thin max-h-[52vh] overflow-y-auto p-1.5">
              {results.length === 0 && <div className="px-3 py-8 text-center text-[13px] text-muted">Nothing matches “{q}”.</div>}
              {results.map((r, i) => (
                <button
                  key={r.key}
                  onMouseMove={() => setSel(i)}
                  onClick={() => go(r)}
                  className={clsx("flex w-full items-center gap-3 rounded-[9px] px-3 py-2 text-left", i === sel && "bg-sunken")}
                >
                  <span className="text-muted">
                    {r.icon === "home" ? <LayoutGrid size={15} /> : r.icon === "quiz" ? <ListChecks size={15} /> : r.icon === "page" ? <Search size={14} /> : <FileText size={15} />}
                  </span>
                  <span className={clsx("min-w-0 flex-1 truncate text-[13px]", r.icon === "page" ? "text-ink-2" : "font-medium")}>{r.title}</span>
                  {r.sub && <span className="shrink-0 font-mono text-[10.5px] text-faint">{r.sub}</span>}
                </button>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
