"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUp, Check, Copy, CornerDownRight, FileText, History, ListChecks, MessageSquare, Plus, Quote, Square, Trash2, X } from "lucide-react";
import clsx from "clsx";
import { toast } from "sonner";
import { useModule } from "./module-context";
import { Markdown } from "./markdown";
import { ClaudeMark } from "./icons";
import { getNotes, getPages, itemHref, itemShort } from "@/lib/content";
import { streamChat, useBridge } from "@/lib/claude";
import { useComposer, useStudy, useView, type SavedChat } from "@/lib/store";
import type { ChatAction, ChatMsg, Question } from "@/lib/types";

const EASE_OUT = [0.16, 1, 0.3, 1] as const;
const DEFAULT_WIDTH = 400;
const MIN_WIDTH = 320;
// Never squeeze the sidebar and reading area below this much room.
const clampWidth = (w: number) => Math.round(Math.min(Math.max(MIN_WIDTH, w), Math.max(MIN_WIDTH, Math.min(900, window.innerWidth - 520))));
const TOOL_LABEL: Record<string, string> = {
  open_page: "Finding the right page",
  read_pages: "Reading the slides",
  search_module: "Searching the module",
  create_quiz: "Writing your questions",
  create_note: "Pinning a note",
};

export function ClaudePanel({ slug }: { slug: string }) {
  const router = useRouter();
  const { mod, items, item } = useModule();
  const open = useStudy((s) => s.claudeOpen);
  const chat = useStudy((s) => s.chats[slug]);
  const messages = chat?.messages ?? [];
  const { pushMsg, patchMsg, setSession, newChat, openChat, addQuiz, addNote } = useStudy.getState();
  const [showHistory, setShowHistory] = useState(false);
  const status = useBridge((s) => s.status);
  const check = useBridge((s) => s.check);
  const view = useView();
  const composer = useComposer();

  const savedWidth = useStudy((s) => s.claudeWidth) ?? DEFAULT_WIDTH;
  const [dragWidth, setDragWidth] = useState<number | null>(null);
  const width = dragWidth ?? savedWidth;
  const [busy, setBusy] = useState(false);
  const [tool, setTool] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  // What each chat session has already been sent, so an unchanged view isn't resent.
  // Forgotten on reload, which just means the next message sends everything again.
  const sentView = useRef(new Map<string, string>());
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    check();
    const t = setInterval(() => useBridge.getState().status !== "connected" && check(), 6000);
    return () => clearInterval(t);
  }, [check]);

  const current = item(view.itemId);
  const where =
    view.screen === "quiz"
      ? "Quiz"
      : view.screen === "blurt"
        ? "Blurt"
        : current
        ? `${itemShort(current)} · ${view.mode === "notes" ? "notes" : `p.${view.page ?? 1}`}`
        : "Workspace";

  const scrollDown = useCallback(() => {
    requestAnimationFrame(() => listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" }));
  }, []);

  const applyAction = useCallback(
    (a: ChatAction) => {
      if (a.kind === "open_page") {
        const it = items.find((i) => i.id === a.lectureId);
        if (it) router.push(itemHref(slug, it, a.page as number) + `&t=${Date.now()}`);
      } else if (a.kind === "create_quiz") {
        addQuiz({
          id: a.id as string,
          slug,
          title: a.title as string,
          summary: a.summary as string,
          questions: a.questions as Question[],
          createdAt: Date.now(),
          attempts: [],
        });
        toast(`Quiz ready · ${(a.questions as Question[]).length} questions`, {
          description: a.title as string,
          action: { label: "Take it", onClick: () => router.push(`/m/${slug}/quiz/${a.id}`) },
        });
      } else if (a.kind === "create_note") {
        addNote({
          id: a.id as string,
          slug,
          title: a.title as string,
          markdown: a.markdown as string,
          lectureId: a.lectureId as string,
          page: a.page as number | undefined,
          createdAt: Date.now(),
        });
        toast("Pinned to workspace", { description: a.title as string });
      }
    },
    [items, router, slug, addQuiz, addNote],
  );

  const buildContext = useCallback(async (sessionId?: string) => {
    const v = useView.getState();
    const it = items.find((i) => i.id === v.itemId);
    const viewKey = [v.screen, it?.id, v.mode, v.page, v.quizId, v.quizIndex].join("|");
    const lastSent = sessionId ? sentView.current.get(sessionId) : undefined;
    // Claude already has this exact view from an earlier message in this chat.
    const unchanged = lastSent === viewKey;
    let pageText: string | undefined;
    let notesExcerpt: string | undefined;
    let quiz: string | undefined;
    if (it && !unchanged) {
      if (v.mode !== "notes" && it.pageCount) pageText = (await getPages(slug, it))[(v.page ?? 1) - 1];
      // On a PDF slide the slide text is enough; Claude can read other slides itself.
      if (!pageText) {
        const n = await getNotes(slug, it);
        if (n) notesExcerpt = n.length > 14000 ? n.slice(0, 14000) + "\n…" : n;
      }
    }
    if (v.screen === "quiz" && v.quizId && !unchanged) {
      const q = useStudy.getState().quizzes.find((x) => x.id === v.quizId);
      const qi = q?.questions[v.quizIndex ?? 0];
      if (q && qi) quiz = `Quiz "${q.title}", question ${(v.quizIndex ?? 0) + 1}/${q.questions.length}: ${qi.prompt} (tests ${qi.lectureId}${qi.page ? ` p.${qi.page}` : ""}). Don't reveal the answer unless they've already submitted.`;
    }
    return {
      origin: window.location.origin,
      module: mod && {
        slug: mod.slug,
        code: mod.code,
        title: mod.title,
        items: mod.items.map(({ id, kind, number, title, pageCount }) => ({ id, kind, number, title, pageCount })),
      },
      view: {
        screen: v.screen,
        lectureId: it?.id,
        lectureTitle: it?.title,
        page: v.page,
        pageCount: it?.pageCount,
        mode: v.mode,
        pageText,
        notesExcerpt,
        quiz,
      },
      // Tells the bridge to skip the contents list and, if unchanged, the page itself.
      repeat: { contents: !!lastSent, view: unchanged },
      viewKey,
    };
  }, [items, mod, slug]);

  const send = useCallback(
    async (text: string, quote?: string, quoteFrom?: string) => {
      if (!text.trim() || busy) return;
      if (useBridge.getState().status !== "connected") {
        await check();
        if (useBridge.getState().status !== "connected") return toast("Claude isn’t connected", { description: "Run npm run claude:install in the studyUI folder." });
      }
      const v = useView.getState();
      const it = items.find((i) => i.id === v.itemId);
      const whereNow = v.screen === "quiz" ? "Quiz" : v.screen === "blurt" ? "Blurt" : it ? `${itemShort(it)}${v.mode === "notes" ? " · notes" : ` · p.${v.page ?? 1}`}` : "Workspace";
      pushMsg(slug, { id: crypto.randomUUID(), role: "user", text, quote, quoteFrom, where: whereNow });
      const aid = crypto.randomUUID();
      pushMsg(slug, { id: aid, role: "assistant", text: "", actions: [] });
      composer.set({ draft: "", quote: undefined, quoteFrom: undefined });
      setBusy(true);
      scrollDown();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      const message = (quote ? `The student highlighted this (from ${quoteFrom || "the screen"}):\n"""${quote}"""\n\n` : "") + text;
      const sessionId = useStudy.getState().chats[slug]?.sessionId;
      const context = await buildContext(sessionId);
      try {
        await streamChat(
          { message, context, sessionId },
          (e) => {
            if (e.type === "text") {
              setTool(null);
              patchMsg(slug, aid, (m) => ({ ...m, text: m.text + e.delta }));
              scrollDown();
            } else if (e.type === "turn") {
              patchMsg(slug, aid, (m) => (m.text && !m.text.endsWith("\n\n") ? { ...m, text: m.text + "\n\n" } : m));
            } else if (e.type === "tool") setTool(e.name);
            else if (e.type === "action") {
              patchMsg(slug, aid, (m) => ({ ...m, actions: [...(m.actions ?? []), e.action as ChatAction] }));
              applyAction(e.action as ChatAction);
            } else if (e.type === "done") {
              if (e.sessionId) setSession(slug, e.sessionId);
              // Only count the view as sent once Claude actually received it.
              if (e.sessionId && !e.error) sentView.current.set(e.sessionId, context.viewKey);
              if (e.error) patchMsg(slug, aid, (m) => ({ ...m, error: e.error }));
            } else if (e.type === "error") patchMsg(slug, aid, (m) => ({ ...m, error: e.message }));
          },
          ctrl.signal,
        );
      } catch (err) {
        if (!ctrl.signal.aborted) patchMsg(slug, aid, (m) => ({ ...m, error: String((err as Error).message ?? err) }));
      } finally {
        setBusy(false);
        setTool(null);
        abortRef.current = null;
        scrollDown();
      }
    },
    [busy, check, items, slug, pushMsg, patchMsg, composer, scrollDown, buildContext, applyAction, setSession],
  );

  // Other parts of the app can queue a message.
  useEffect(() => {
    if (composer.autoSend && open) {
      const t = composer.autoSend;
      composer.set({ autoSend: undefined });
      send(t, composer.quote, composer.quoteFrom);
    }
  }, [composer.autoSend, open, send, composer]);

  // Highlight text anywhere it's marked quotable (slides, notes, chat, quizzes)
  // and it's attached to the next message as a reference. Unhighlighting removes
  // it again, unless you've already clicked or typed in the composer to use it.
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    let fromSelection: string | null = null; // the quote this effect attached, if still unclaimed
    const onSel = () => {
      clearTimeout(t);
      t = setTimeout(() => {
        const sel = window.getSelection();
        const text = sel?.toString().replace(/\s+/g, " ").trim() ?? "";
        const { quote, set } = useComposer.getState();
        if (!sel || sel.isCollapsed || text.length < 2) {
          if (fromSelection && quote === fromSelection && !document.activeElement?.closest("[data-composer]"))
            set({ quote: undefined, quoteFrom: undefined });
          fromSelection = null;
          return;
        }
        const node = sel.anchorNode instanceof Element ? sel.anchorNode : sel.anchorNode?.parentElement;
        if (!node || node.closest("[data-composer]")) return;
        const src = node.closest<HTMLElement>("[data-quote-source]");
        if (!src) return;
        let from = src.dataset.quoteSource ?? "";
        const page = node.closest<HTMLElement>("[data-page]")?.dataset.page;
        if (page && src.dataset.quotePages !== undefined) from = `${from} p.${page}`;
        if (node.closest('[data-role="user"]')) from = "your message";
        fromSelection = text.slice(0, 2000);
        set({ quote: fromSelection, quoteFrom: from });
      }, 220);
    };
    // Clicking or typing in the composer means you're using the quote, so keep it.
    const claim = (e: Event) => {
      if ((e.target as Element | null)?.closest?.("[data-composer]")) fromSelection = null;
    };
    document.addEventListener("selectionchange", onSel);
    document.addEventListener("pointerdown", claim, true);
    document.addEventListener("keydown", claim, true);
    return () => {
      clearTimeout(t);
      document.removeEventListener("selectionchange", onSel);
      document.removeEventListener("pointerdown", claim, true);
      document.removeEventListener("keydown", claim, true);
    };
  }, []);

  // Drag the left edge to resize. Double-click it to go back to the default width.
  const onResizeDown = (e: React.PointerEvent) => {
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDragWidth(width);
  };
  const onResizeMove = (e: React.PointerEvent) => {
    if (dragWidth === null) return;
    setDragWidth(clampWidth(window.innerWidth - e.clientX));
  };
  const onResizeUp = () => {
    if (dragWidth !== null) useStudy.getState().set({ claudeWidth: dragWidth });
    setDragWidth(null);
  };

  useEffect(() => {
    if (open && composer.draft) inputRef.current?.focus();
  }, [open, composer.draft, composer.quote]);

  useEffect(() => {
    if (open) listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [open]);

  const suggestions = current
    ? [
        { t: "Explain this slide simply", icon: FileText },
        { t: "I don't get this part. Walk me through it one step at a time.", label: "Walk me through this", icon: CornerDownRight },
        { t: `Quiz me on ${current.title}`, icon: ListChecks },
      ]
    : [
        { t: "What should I study next?", icon: CornerDownRight },
        { t: "Make me a mock exam covering lectures 2 to 6", label: "Mock exam: L02–L06", icon: ListChecks },
        { t: "Summarise the key exam topics across the module", label: "Key exam topics", icon: FileText },
      ];

  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.aside
          key="claude"
          initial={{ width: 0, opacity: 0 }}
          animate={{ width, opacity: 1, transition: dragWidth !== null ? { duration: 0 } : { duration: 0.25, ease: EASE_OUT } }}
          exit={{ width: 0, opacity: 0, transition: { duration: 0.14, ease: [0.7, 0, 0.84, 0] } }}
          className="relative z-20 h-full shrink-0 overflow-hidden border-l border-line bg-surface"
        >
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize Claude panel"
            title="Drag to resize · double-click to reset"
            onPointerDown={onResizeDown}
            onPointerMove={onResizeMove}
            onPointerUp={onResizeUp}
            onPointerCancel={onResizeUp}
            onDoubleClick={() => useStudy.getState().set({ claudeWidth: DEFAULT_WIDTH })}
            className={clsx(
              "absolute inset-y-0 left-0 z-10 w-1.5 cursor-col-resize touch-none transition-colors hover:bg-line-2",
              dragWidth !== null && "bg-line-2",
            )}
          />
          <div className="relative flex h-full flex-col" style={{ width }}>
            {/* Header */}
            <div className="flex h-14 shrink-0 items-center gap-2.5 border-b border-line px-4">
              <ClaudeMark className="size-[18px] text-[#d97757]" />
              <div className="text-[14px] font-medium tracking-[-0.015em]">Claude</div>
              <StatusPill status={status} />
              <div className="ml-auto flex items-center">
                <button
                  className={clsx("icon-btn press", showHistory && "bg-sunken text-ink")}
                  title="Past chats"
                  aria-expanded={showHistory}
                  onClick={() => setShowHistory((x) => !x)}
                >
                  <History size={15} />
                </button>
                <button
                  className="icon-btn press"
                  title="New chat"
                  onClick={() => {
                    if (busy) abortRef.current?.abort();
                    const hadMessages = !!useStudy.getState().chats[slug]?.messages.length;
                    newChat(slug);
                    setShowHistory(false);
                    if (hadMessages)
                      toast("Started a new chat", {
                        description: "The last one is saved under past chats.",
                        action: {
                          label: "Undo",
                          onClick: () => {
                            const last = useStudy.getState().chatHistory[slug]?.[0];
                            if (last) openChat(slug, last.id);
                          },
                        },
                      });
                  }}
                >
                  <Plus size={16} />
                </button>
                <button className="icon-btn press" title="Close (⌘J)" onClick={() => useStudy.getState().set({ claudeOpen: false })}>
                  <X size={16} />
                </button>
              </div>
            </div>

            <AnimatePresence>
              {showHistory && (
                <ChatHistory
                  slug={slug}
                  onPick={(id) => {
                    if (busy) abortRef.current?.abort();
                    openChat(slug, id);
                    setShowHistory(false);
                    requestAnimationFrame(() => listRef.current?.scrollTo({ top: listRef.current.scrollHeight }));
                  }}
                  onClose={() => setShowHistory(false)}
                />
              )}
            </AnimatePresence>

            {/* Messages */}
            <div ref={listRef} data-quote-source="Claude's reply" className="scroll-thin min-h-0 flex-1 overflow-y-auto px-4 py-5">
              {status === "offline" && <ConnectCard onRetry={check} />}
              {messages.length === 0 && status !== "offline" && (
                <div className="pt-6">
                  <div className="text-[22px] font-medium leading-tight tracking-[-0.03em]">
                    Ask about anything
                    <br />
                    <span className="text-muted">on your screen.</span>
                  </div>
                  <p className="mt-3 text-[13px] leading-relaxed text-muted">
                    Claude sees the lecture and page you&apos;re on. It can take you to a slide, pin explanations, and build quizzes onto your workspace.
                  </p>
                </div>
              )}
              <div className="flex flex-col gap-5">
                {messages.map((m, i) => (
                  <Message
                    key={m.id}
                    m={m}
                    slug={slug}
                    live={busy && i === messages.length - 1}
                    tool={busy && i === messages.length - 1 ? tool : null}
                    onOpen={(href) => router.push(href)}
                  />
                ))}
              </div>
            </div>

            {/* Composer */}
            <div className="shrink-0 px-3 pb-3">
              {messages.length === 0 && status !== "offline" && (
                <div className="mb-2 flex flex-col gap-1.5">
                  {suggestions.map((s, i) => (
                    <motion.button
                      key={s.t}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0, transition: { delay: 0.04 * i, duration: 0.22, ease: EASE_OUT } }}
                      className="press flex items-center gap-2.5 rounded-[10px] border border-line bg-surface-2 px-3 py-2 text-left text-[13px] text-ink-2 hover:border-line-2 hover:text-ink"
                      onClick={() => send(s.t)}
                    >
                      <s.icon size={14} className="shrink-0 text-muted" />
                      {s.label ?? s.t}
                    </motion.button>
                  ))}
                </div>
              )}
              <div data-composer className="rounded-[14px] border border-line bg-surface-2 shadow-[var(--shadow-1)] transition-colors focus-within:border-line-2">
                <div className="flex items-center gap-1.5 px-3 pt-2.5">
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-1.5 py-[3px] font-mono text-[10.5px] tracking-[0.02em] text-muted">
                    <span className="size-1.5 rounded-full bg-accent" />
                    {where}
                  </span>
                </div>
                <AnimatePresence initial={false}>
                  {composer.quote && (
                    <motion.div
                      key={composer.quote}
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto", transition: { duration: 0.2, ease: EASE_OUT } }}
                      exit={{ opacity: 0, height: 0, transition: { duration: 0.12 } }}
                      className="overflow-hidden px-3 pt-2"
                    >
                      <div className="flex items-start gap-2 rounded-[10px] border border-line bg-surface px-2.5 py-2">
                        <Quote size={12} className="mt-[3px] shrink-0 text-muted" />
                        <div className="min-w-0 flex-1">
                          <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-faint">Referencing {composer.quoteFrom}</div>
                          <div className="mt-0.5 line-clamp-2 text-[12.5px] leading-snug text-ink-2">{composer.quote}</div>
                        </div>
                        <button
                          className="shrink-0 rounded p-0.5 text-muted hover:bg-sunken hover:text-ink"
                          onClick={() => composer.set({ quote: undefined, quoteFrom: undefined })}
                          aria-label="Remove reference"
                        >
                          <X size={12} />
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
                <textarea
                  ref={inputRef}
                  value={composer.draft}
                  onChange={(e) => composer.set({ draft: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      send(composer.draft, composer.quote, composer.quoteFrom);
                    }
                  }}
                  rows={2}
                  placeholder={current ? "Ask about this page…" : "Ask Claude…"}
                  className="block max-h-48 min-h-[52px] w-full resize-none bg-transparent px-3 py-2 text-[13.5px] leading-relaxed outline-none placeholder:text-faint [field-sizing:content]"
                />
                <div className="flex items-center justify-between px-2 pb-2">
                  <span className="pl-1.5 text-[11px] text-faint">
                    <span className="kbd">↵</span> send · <span className="kbd">⇧↵</span> new line
                  </span>
                  {busy ? (
                    <button className="grid size-8 place-items-center rounded-[9px] bg-ink text-bg press" onClick={() => abortRef.current?.abort()} aria-label="Stop">
                      <Square size={11} fill="currentColor" />
                    </button>
                  ) : (
                    <button
                      className={clsx(
                        "press grid size-8 place-items-center rounded-[9px]",
                        composer.draft.trim() ? "bg-accent text-white" : "bg-sunken text-faint",
                      )}
                      disabled={!composer.draft.trim()}
                      onClick={() => send(composer.draft, composer.quote, composer.quoteFrom)}
                      aria-label="Send"
                    >
                      <ArrowUp size={15} />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}

function StatusPill({ status }: { status: string }) {
  // Connected is the normal state, so there's nothing to say.
  if (status === "connected") return null;
  const s =
    status === "checking"
        ? { c: "var(--faint)", t: "Checking" }
        : { c: "var(--bad)", t: "Not connected" };
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-line px-2 py-[3px] text-[11px] text-muted">
      <span className="size-1.5 rounded-full" style={{ background: s.c }} />
      {s.t}
    </span>
  );
}

function ConnectCard({ onRetry }: { onRetry: () => void }) {
  const [copied, setCopied] = useState(false);
  const cmd = "npm run claude:install";
  return (
    <div className="card mb-5 overflow-hidden">
      <div className="border-b border-line px-4 py-3">
        <div className="label">Connect Claude</div>
        <div className="mt-1.5 text-[15px] font-medium tracking-[-0.02em]">Use your Claude subscription</div>
        <p className="mt-1 text-[12.5px] leading-relaxed text-muted">
          A small bridge on your Mac signs in with your Claude Code login. No API key, nothing billed per token.
        </p>
      </div>
      <ol className="space-y-3 px-4 py-3 text-[12.5px] text-ink-2">
        <li className="flex gap-3">
          <span className="num mt-px font-mono text-[11px] text-faint">01</span>
          <span>
            Signed in to Claude Code? If not, run <code className="rounded bg-sunken px-1 font-mono text-[11.5px]">claude</code> then{" "}
            <code className="rounded bg-sunken px-1 font-mono text-[11.5px]">/login</code>.
          </span>
        </li>
        <li className="flex gap-3">
          <span className="num mt-px font-mono text-[11px] text-faint">02</span>
          <div className="min-w-0 flex-1">
            In the <span className="font-medium text-ink">studyUI</span> folder, run once. It then starts at login in the background:
            <button
              className="press mt-2 flex w-full items-center justify-between rounded-[9px] border border-line bg-sunken px-3 py-2 font-mono text-[12px] text-ink"
              onClick={() => {
                navigator.clipboard.writeText(cmd);
                setCopied(true);
                setTimeout(() => setCopied(false), 1400);
              }}
            >
              {cmd}
              {copied ? <Check size={13} className="text-good" /> : <Copy size={13} className="text-muted" />}
            </button>
          </div>
        </li>
        {typeof window !== "undefined" && window.location.protocol === "https:" && (
          <li className="flex gap-3">
            <span className="num mt-px font-mono text-[11px] text-faint">03</span>
            <span>
              Chrome will ask to let this site <span className="font-medium text-ink">access other apps and services on this device</span>. Click{" "}
              <span className="font-medium text-ink">Allow</span>. If you dismissed it, use the site settings icon left of the address bar.
            </span>
          </li>
        )}
      </ol>
      <div className="flex items-center justify-between border-t border-line bg-surface-2 px-4 py-2.5">
        <span className="text-[11.5px] text-muted">Checking every few seconds</span>
        <button className="btn press h-7 text-[12px]" onClick={onRetry}>
          Check now
        </button>
      </div>
    </div>
  );
}

function Message({
  m,
  slug,
  live,
  tool,
  onOpen,
}: {
  m: ChatMsg;
  slug: string;
  live: boolean;
  tool: string | null;
  onOpen: (href: string) => void;
}) {
  const { items } = useModule();
  if (m.role === "user")
    return (
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0, transition: { duration: 0.2, ease: EASE_OUT } }}
        data-role="user"
        className="ml-8 flex flex-col items-end gap-1"
      >
        {m.quote && (
          <div className="max-w-full border-r-2 border-line-2 pr-2 text-right">
            {m.quoteFrom && <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-faint">{m.quoteFrom}</div>}
            <div className="line-clamp-2 text-[12px] italic text-muted">“{m.quote}”</div>
          </div>
        )}
        <div className="rounded-[12px] rounded-br-[4px] bg-sunken px-3 py-2 text-[13.5px] leading-relaxed whitespace-pre-wrap">{m.text}</div>
        {m.where && <div className="font-mono text-[10px] tracking-[0.04em] text-faint">{m.where}</div>}
      </motion.div>
    );
  return (
    <div className="flex flex-col gap-2">
      {m.text && <Markdown source={m.text} slug={slug} items={items} obsidian={false} className="prose-notes prose-chat" />}
      {live && (tool || !m.text) && (
        <div className="thinking-shimmer text-[12.5px] font-medium">{tool ? `${TOOL_LABEL[tool] ?? tool}…` : "Thinking…"}</div>
      )}
      {m.actions?.map((a, i) => <ActionChip key={i} a={a} slug={slug} onOpen={onOpen} />)}
      {m.error && <div className="rounded-[10px] border border-bad/20 bg-bad-soft px-3 py-2 text-[12.5px] text-bad">{m.error}</div>}
    </div>
  );
}

function ActionChip({ a, slug, onOpen }: { a: ChatAction; slug: string; onOpen: (href: string) => void }) {
  const { item } = useModule();
  const it = item(a.lectureId as string);
  if (a.kind === "open_page" && it)
    return (
      <button
        onClick={() => onOpen(itemHref(slug, it, a.page as number) + `&t=${Date.now()}`)}
        className="press flex items-center gap-2.5 rounded-[10px] border border-line bg-surface-2 px-3 py-2 text-left hover:border-line-2"
      >
        <span className="grid size-7 shrink-0 place-items-center rounded-[7px] bg-accent-soft font-mono text-[10px] text-accent">p.{String(a.page)}</span>
        <span className="min-w-0">
          <span className="block text-[12.5px] font-medium">
            {itemShort(it)} · {it.title}
          </span>
          <span className="block truncate text-[11.5px] text-muted">{String(a.reason ?? "")}</span>
        </span>
      </button>
    );
  if (a.kind === "create_quiz")
    return (
      <button
        onClick={() => onOpen(`/m/${slug}/quiz/${a.id}`)}
        className="press flex items-center gap-3 rounded-[12px] border border-line bg-surface px-3 py-2.5 text-left shadow-[var(--shadow-1)] hover:border-line-2"
      >
        <span className="grid size-8 shrink-0 place-items-center rounded-[8px] bg-ink text-bg">
          <ListChecks size={15} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="label block text-[9.5px]">Quiz · {(a.questions as unknown[]).length} questions</span>
          <span className="block truncate text-[13px] font-medium">{String(a.title)}</span>
        </span>
        <span className="text-[12px] font-medium text-accent">Take →</span>
      </button>
    );
  if (a.kind === "create_note")
    return (
      <div className="flex items-center gap-2 rounded-[10px] border border-dashed border-line-2 px-3 py-2 text-[12px] text-muted">
        <FileText size={13} /> Pinned “{String(a.title)}” to the workspace
      </div>
    );
  return null;
}

/* ─── Past chats ─────────────────────────────────────────────────── */

const chatTitle = (c: SavedChat) => c.messages.find((m) => m.role === "user")?.text.replace(/\s+/g, " ").trim() || "Untitled chat";

function ago(at: number) {
  const mins = Math.round((Date.now() - at) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(at).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

function ChatHistory({ slug, onPick, onClose }: { slug: string; onPick: (id: string) => void; onClose: () => void }) {
  const history = useStudy((s) => s.chatHistory[slug]);
  const { mod } = useModule();
  const list = history ?? [];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <motion.div
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0, transition: { duration: 0.2, ease: EASE_OUT } }}
      exit={{ opacity: 0, y: -4, transition: { duration: 0.12 } }}
      className="absolute inset-x-0 bottom-0 top-14 z-20 flex flex-col bg-surface"
    >
      <div className="flex items-baseline justify-between px-4 pb-2 pt-4">
        <div className="text-[13px] font-medium tracking-[-0.01em]">Past chats</div>
        <div className="label">{mod?.title}</div>
      </div>
      {list.length === 0 ? (
        <div className="px-4 pt-6 text-[13px] leading-relaxed text-muted">
          No past chats in this module yet. When you start a new chat, the one you were in is kept here.
        </div>
      ) : (
        <div className="scroll-thin min-h-0 flex-1 overflow-y-auto px-2 pb-3">
          {list.map((c) => (
            <div key={c.id} className="group relative">
              <button
                onClick={() => onPick(c.id)}
                className="press flex w-full items-start gap-2.5 rounded-[10px] px-2.5 py-2.5 pr-9 text-left hover:bg-sunken"
              >
                <MessageSquare size={14} className="mt-[3px] shrink-0 text-faint" />
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 text-[13px] leading-snug text-ink">{chatTitle(c)}</span>
                  <span className="mt-0.5 block font-mono text-[10.5px] text-faint">
                    {ago(c.at)} · {c.messages.filter((m) => m.role === "user").length} messages
                  </span>
                </span>
              </button>
              <button
                className="absolute right-1.5 top-2 rounded-md p-1.5 text-faint opacity-0 transition-opacity hover:bg-surface hover:text-ink group-hover:opacity-100 focus-visible:opacity-100"
                aria-label="Delete chat"
                title="Delete chat"
                onClick={() => {
                  useStudy.getState().deleteChat(slug, c.id);
                  toast("Chat deleted", {
                    description: chatTitle(c).slice(0, 60),
                    action: {
                      label: "Undo",
                      onClick: () => useStudy.setState((s) => ({ chatHistory: { ...s.chatHistory, [slug]: [c, ...(s.chatHistory[slug] ?? [])].sort((a, b) => b.at - a.at) } })),
                    },
                  });
                }}
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))}
        </div>
      )}
    </motion.div>
  );
}
