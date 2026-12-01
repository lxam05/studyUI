"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, ChevronDown, ChevronUp, MessageSquareText, Sparkles } from "lucide-react";
import clsx from "clsx";
import { PdfViewer, type PdfViewerHandle } from "./pdf-viewer";
import { Markdown, type StudyLink } from "./markdown";
import { useModule } from "./module-context";
import { Sparkbars } from "./sparkbars";
import { SEEN_SECS, getNotes, itemHref, itemLabel, itemShort, pdfSource } from "@/lib/content";
import { progressKey, useComposer, useStudy, useView } from "@/lib/store";
import type { Item } from "@/lib/types";

type Mode = "slides" | "split" | "notes";

export function Reader({ slug, item }: { slug: string; item: Item }) {
  const router = useRouter();
  const params = useSearchParams();
  const { items } = useModule();
  const key = progressKey(slug, item.id);
  const progress = useStudy((s) => s.progress[key]);
  const tick = useStudy((s) => s.tick);
  const setView = useView((s) => s.set);
  const composer = useComposer((s) => s.set);
  const openClaude = () => useStudy.getState().set({ claudeOpen: true });

  const hasPdf = !!item.pdf || !!item.uploaded;
  const [mode, setMode] = useState<Mode>(hasPdf ? "slides" : "notes");
  const [src, setSrc] = useState<string | null>(null);
  const [notes, setNotes] = useState<string>("");
  const [count, setCount] = useState(item.pageCount);
  const [page, setPage] = useState<number>(() => Number(params.get("page")) || progress?.last || 1);
  const viewer = useRef<PdfViewerHandle>(null);
  const initialPage = useRef(page);
  const [sel, setSel] = useState<{ text: string; rect: DOMRect } | null>(null);

  useEffect(() => {
    let url: string | null = null;
    pdfSource(slug, item).then((u) => {
      url = u;
      setSrc(u);
    });
    getNotes(slug, item).then(setNotes);
    return () => {
      if (url?.startsWith("blob:")) URL.revokeObjectURL(url);
    };
  }, [slug, item]);

  // Tell Claude what's on screen.
  useEffect(() => {
    setView({ screen: item.kind === "exam" ? "exam" : "lecture", itemId: item.id, page, mode, quizId: undefined });
  }, [item, page, mode, setView]);
  useEffect(() => () => setView({ screen: "workspace", itemId: undefined, page: undefined, selection: undefined }), [setView]);

  // In notes-only mode there's no PDF page on screen, so time goes to the slide the
  // notes are talking about: the last "p.N" link to this lecture above the middle of
  // the view, or the first one below it when none has been passed yet.
  const notesRef = useRef<HTMLDivElement>(null);
  const notesPage = useCallback(() => {
    const box = notesRef.current;
    if (!box) return page;
    const links = [...box.querySelectorAll<HTMLElement>("a[data-page]")];
    if (!links.length) return page;
    const mid = box.getBoundingClientRect().top + box.clientHeight * 0.4;
    let at = links[0];
    for (const l of links) {
      if (l.getBoundingClientRect().top > mid) break;
      at = l;
    }
    return Number(at.dataset.page) || page;
  }, [page]);

  // Time on page: count while the tab is visible, in the slides or the notes; flush every 5s.
  const pending = useRef<Record<number, number>>({});
  useEffect(() => {
    if (!hasPdf) return;
    const t = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      const p = mode === "notes" ? notesPage() : page;
      pending.current[p] = (pending.current[p] ?? 0) + 1;
    }, 1000);
    const f = setInterval(() => {
      for (const [p, s] of Object.entries(pending.current)) tick(key, Number(p), s);
      pending.current = {};
    }, 5000);
    return () => {
      clearInterval(t);
      clearInterval(f);
      for (const [p, s] of Object.entries(pending.current)) tick(key, Number(p), s);
      pending.current = {};
    };
  }, [page, mode, hasPdf, key, tick, notesPage]);

  const goTo = useCallback(
    (p: number, smooth = true) => {
      const n = Math.max(1, Math.min(count || 1, p));
      if (mode === "notes") {
        setMode("split");
        initialPage.current = n;
        setTimeout(() => viewer.current?.scrollToPage(n, false), 60);
      } else viewer.current?.scrollToPage(n, smooth);
    },
    [count, mode],
  );

  // Claude (or a link) navigated here with ?page=N
  const navToken = params.get("t");
  useEffect(() => {
    const p = Number(params.get("page"));
    if (p && navToken) goTo(p);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navToken]);

  // Keyboard paging
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input,textarea,[contenteditable]") || e.metaKey || e.ctrlKey) return;
      if (e.key === "ArrowRight" || e.key === "j") (e.preventDefault(), goTo(page + 1));
      if (e.key === "ArrowLeft" || e.key === "k") (e.preventDefault(), goTo(page - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goTo, page]);

  const onLink = useCallback(
    (l: StudyLink) => {
      const target = items.find((i) => i.id === l.itemId);
      if (!target) return;
      if (!l.external && l.page) return goTo(l.page);
      router.push(itemHref(slug, target, l.page || undefined) + (l.page ? `&t=${Date.now()}` : ""));
    },
    [items, goTo, router, slug],
  );

  const onSelect = useCallback(
    (text: string, rect: DOMRect | null) => {
      setSel(text && rect ? { text, rect } : null);
      setView({ selection: text || undefined });
    },
    [setView],
  );

  const ask = (prompt: string, quote?: string) => {
    openClaude();
    // Keep whatever text is already highlighted as the reference.
    composer(quote ? { draft: prompt, quote, autoSend: undefined } : { draft: prompt, autoSend: undefined });
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Header */}
      <div className="flex h-14 shrink-0 items-center gap-3 border-b border-line bg-bg/80 px-4 backdrop-blur">
        <Link href={`/m/${slug}`} className="icon-btn press" aria-label="Back to workspace">
          <ArrowLeft size={16} />
        </Link>
        <div className="min-w-0">
          <div className="label leading-none">{itemLabel(item)}</div>
          <div className="mt-1 truncate text-[14px] font-medium leading-none tracking-[-0.015em]">{item.title}</div>
        </div>

        <div className="mx-auto">
          <Segmented
            value={mode}
            onChange={(m) => {
              if (m !== "notes") initialPage.current = page;
              setMode(m);
            }}
            options={[
              { value: "slides", label: "Slides", disabled: !hasPdf },
              { value: "split", label: "Split", disabled: !hasPdf || !notes },
              { value: "notes", label: "Notes", disabled: !notes },
            ]}
          />
        </div>

        {hasPdf && mode !== "notes" && (
          <div className="flex items-center gap-1">
            <button className="icon-btn press" onClick={() => goTo(page - 1)} aria-label="Previous page">
              <ChevronUp size={16} />
            </button>
            <div className="num w-[72px] text-center text-[13px] text-ink-2">
              <span className="text-ink">{page}</span>
              <span className="text-faint"> / {count || "–"}</span>
            </div>
            <button className="icon-btn press" onClick={() => goTo(page + 1)} aria-label="Next page">
              <ChevronDown size={16} />
            </button>
          </div>
        )}
        <div className="flex items-center gap-1.5">
          <button className="btn btn-ghost press" onClick={() => ask("I don't get this part. ")}>
            <MessageSquareText size={14} /> Ask
          </button>
          <button
            className="btn press"
            onClick={() => {
              openClaude();
              composer({
                autoSend:
                  mode === "notes"
                    ? `Quiz me on ${item.title}.`
                    : `Quiz me on what I've covered in this lecture so far (up to page ${page}).`,
              });
            }}
          >
            <Sparkles size={14} /> Quiz me
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex min-h-0 flex-1">
        {hasPdf && mode !== "notes" && count > 0 && (
          <div className="hidden w-11 shrink-0 flex-col items-center border-r border-line py-4 md:flex">
            <div className="label mb-3 text-[9.5px]">p.</div>
            <div className="flex min-h-0 w-5 flex-1 flex-col gap-[2px] overflow-hidden">
              {Array.from({ length: count }, (_, i) => {
                const p = i + 1;
                const v = progress?.pages?.[p] ?? 0;
                return (
                  <button
                    key={p}
                    onClick={() => goTo(p)}
                    title={`Page ${p}`}
                    className="group flex min-h-[3px] flex-1 items-center"
                  >
                    <span
                      className="block h-full rounded-[2px] transition-[width,background-color] duration-200 group-hover:!bg-ink"
                      style={{
                        width: p === page ? "100%" : v >= SEEN_SECS ? `${40 + Math.min(60, Math.sqrt(v / 90) * 60)}%` : "30%",
                        background: p === page ? "var(--accent)" : v >= SEEN_SECS ? "var(--ink-2)" : "var(--line-2)",
                      }}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {hasPdf && mode !== "notes" && (
          <div
            data-quote-source={itemShort(item)}
            data-quote-pages
            className={clsx("relative min-w-0 bg-canvas", mode === "split" ? "w-[55%] border-r border-line" : "flex-1")}
          >
            {src && (
              <PdfViewer
                ref={viewer}
                src={src}
                initialPage={initialPage.current}
                onPage={setPage}
                onCount={setCount}
                onSelect={onSelect}
                maxWidth={mode === "split" ? 760 : 980}
              />
            )}
            <AnimatePresence>
              {sel && (
                <motion.button
                  key="ask-sel"
                  initial={{ opacity: 0, scale: 0.92, y: 4 }}
                  animate={{ opacity: 1, scale: 1, y: 0, transition: { duration: 0.18, ease: [0.16, 1, 0.3, 1] } }}
                  exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.1, ease: [0.7, 0, 0.84, 0] } }}
                  style={{ position: "fixed", left: sel.rect.left + sel.rect.width / 2, top: sel.rect.top - 44, translateX: "-50%", transformOrigin: "50% 100%" }}
                  className="btn btn-primary press z-50 shadow-[var(--shadow-lift)]"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    ask("Explain this. ");
                    setSel(null);
                  }}
                >
                  <MessageSquareText size={14} /> Ask Claude about this
                </motion.button>
              )}
            </AnimatePresence>
          </div>
        )}

        {mode !== "slides" && (
          <div ref={notesRef} data-quote-source={`${itemShort(item)} notes`} className="scroll-thin min-w-0 flex-1 overflow-y-auto">
            <div className={clsx("mx-auto px-8 pb-32 pt-10", mode === "split" ? "max-w-[640px]" : "max-w-[720px]")}>
              {!notes && <div className="skeleton h-8 w-2/3 rounded-md" />}
              <Markdown source={notes} slug={slug} items={items} current={item} className="prose-notes" onLink={onLink} />
            </div>
          </div>
        )}
      </div>

      {/* Footer: page heat for the whole lecture */}
      {hasPdf && mode !== "notes" && count > 0 && (
        <div className="flex h-11 shrink-0 items-center gap-4 border-t border-line px-4">
          <span className="label shrink-0">Coverage</span>
          <div className="min-w-0 flex-1">
            <Sparkbars count={count} values={progress?.pages ?? {}} current={page} height={20} onPick={goTo} />
          </div>
          <span className="num shrink-0 text-[12px] text-muted">
            {Object.values(progress?.pages ?? {}).filter((v) => v >= SEEN_SECS).length}/{count} seen
          </span>
        </div>
      )}
    </div>
  );
}

function Segmented<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; disabled?: boolean }[];
}) {
  return (
    <div className="relative flex rounded-[10px] border border-line bg-sunken p-[3px]">
      {options.map((o) => (
        <button
          key={o.value}
          disabled={o.disabled}
          onClick={() => onChange(o.value)}
          className={clsx(
            "relative z-[1] h-[26px] rounded-[7px] px-3 text-[12.5px] font-medium transition-colors duration-150 disabled:opacity-35",
            value === o.value ? "text-ink" : "text-muted hover:text-ink-2",
          )}
        >
          {value === o.value && (
            <motion.span
              layoutId="seg-pill"
              transition={{ type: "spring", stiffness: 520, damping: 38 }}
              className="absolute inset-0 -z-[1] rounded-[7px] border border-line bg-surface shadow-[var(--shadow-1)]"
            />
          )}
          {o.label}
        </button>
      ))}
    </div>
  );
}
