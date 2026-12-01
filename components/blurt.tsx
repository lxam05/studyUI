"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, ArrowUpRight, Check, Loader2, MessageSquare, RotateCcw, Trash2 } from "lucide-react";
import clsx from "clsx";
import { toast } from "sonner";
import { undoToast } from "./undo-toast";
import { useModule } from "./module-context";
import { checkBlurt, useBridge } from "@/lib/claude";
import { itemHref, itemShort } from "@/lib/content";
import { useComposer, useStudy, useView } from "@/lib/store";
import type { Blurt as BlurtT, BlurtGap } from "@/lib/types";

const EASE = [0.16, 1, 0.3, 1] as const;
const KIND: Record<BlurtGap["kind"], { label: string; fg: string; bg: string }> = {
  missing: { label: "Missing", fg: "var(--bad)", bg: "var(--bad-soft)" },
  mixed_up: { label: "Mixed up", fg: "var(--warn)", bg: "var(--warn-soft)" },
  vague: { label: "A bit vague", fg: "var(--muted)", bg: "var(--sunken)" },
};

/** Write down everything you know about a topic from memory, then see what's missing. */
export function Blurt({ slug }: { slug: string }) {
  const { lectures, items } = useModule();
  const bridge = useBridge((s) => s.status);
  const allBlurts = useStudy((s) => s.blurts);
  const past = useMemo(() => (allBlurts ?? []).filter((b) => b.slug === slug).slice().reverse(), [allBlurts, slug]);
  const setView = useView((s) => s.set);

  const [topic, setTopic] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shownId, setShownId] = useState<string | null>(null);
  const shown = past.find((b) => b.id === shownId);

  useEffect(() => {
    setView({ screen: "blurt", itemId: undefined, page: undefined, quizId: undefined });
    return () => setView({ screen: "workspace" });
  }, [setView]);

  const canSend = text.trim().length > 0 && (topic.trim().length > 0 || picked.length > 0) && bridge === "connected" && !busy;
  const topicName = topic.trim() || picked.map((id) => lectures.find((l) => l.id === id)?.title).filter(Boolean).join(", ");

  async function send() {
    if (!canSend) return;
    setBusy(true);
    setError(null);
    const b: BlurtT = { id: "b" + Date.now().toString(36), slug, topic: topicName, lectureIds: picked, text, createdAt: Date.now() };
    try {
      b.feedback = await checkBlurt({ slug, topic: topicName, lectureIds: picked, text });
      useStudy.getState().saveBlurt(b);
      setShownId(b.id);
      setText("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  // ⌘↵ sends
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        send();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const again = (b: BlurtT) => {
    setTopic(b.lectureIds.length ? "" : b.topic);
    setPicked(b.lectureIds);
    setText("");
    setShownId(null);
  };

  const askClaude = (b: BlurtT, g: BlurtGap) => {
    useComposer.getState().set({
      draft: `In my blurt about ${b.topic} I wrote "${g.yourWords || "nothing about this"}". ${g.gap} Can you walk me through it in my words?`,
    });
    useStudy.getState().set({ claudeOpen: true });
  };

  const words = text.trim() ? text.trim().split(/\s+/).length : 0;

  return (
    <div className="scroll-thin dot-paper h-full overflow-y-auto">
      <div className="mx-auto max-w-[720px] px-6 pb-32 pt-8">
        <div className="flex items-center gap-3">
          <Link href={`/m/${slug}`} className="icon-btn press" aria-label="Back">
            <ArrowLeft size={16} />
          </Link>
          <div className="min-w-0 flex-1">
            <div className="label">Blurt</div>
            <div className="truncate text-[15px] font-medium tracking-[-0.02em]">Write down everything you know, then see the gaps</div>
          </div>
        </div>

        <AnimatePresence mode="wait">
          {shown?.feedback ? (
            <Feedback key={shown.id} b={shown} slug={slug} onAgain={() => again(shown)} onNew={() => setShownId(null)} onAsk={(g) => askClaude(shown, g)} itemsShort={(id) => {
              const it = items.find((i) => i.id === id);
              return it ? itemShort(it) : null;
            }} />
          ) : (
            <motion.div
              key="write"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0, transition: { duration: 0.26, ease: EASE } }}
              exit={{ opacity: 0, y: -6, transition: { duration: 0.12 } }}
              className="card mt-6 overflow-hidden shadow-[var(--shadow-2)]"
            >
              <div className="px-6 pb-5 pt-5">
                <div className="text-[12.5px] font-medium text-ink-2">Topic</div>
                <input
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder={picked.length ? "Optional: narrow it down, e.g. just the handshake" : "e.g. Public key encryption"}
                  className="mt-2 block h-10 w-full rounded-[11px] border border-line bg-surface-2 px-3.5 text-[14px] outline-none placeholder:text-faint focus:border-line-2"
                />
                <div className="mt-3 text-[11.5px] text-faint">Pick lectures so Claude checks you against those slides</div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {lectures.map((l) => {
                    const on = picked.includes(l.id);
                    return (
                      <button
                        key={l.id}
                        onClick={() => setPicked((p) => (on ? p.filter((x) => x !== l.id) : [...p, l.id].slice(-4)))}
                        className={clsx(
                          "press inline-flex h-7 max-w-[240px] items-center gap-1.5 rounded-full border px-2.5 text-[12px] transition-colors",
                          on ? "border-ink bg-ink text-bg" : "border-line bg-surface text-ink-2 hover:border-line-2",
                        )}
                        title={l.title}
                      >
                        <span className={clsx("font-mono text-[10px]", on ? "text-bg/70" : "text-faint")}>{itemShort(l)}</span>
                        <span className="truncate">{l.title}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-5 flex items-baseline justify-between">
                  <span className="text-[12.5px] font-medium text-ink-2">Everything you know, from memory</span>
                  <span className="num font-mono text-[11px] text-faint">{words} words</span>
                </div>
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  autoFocus
                  placeholder="No notes, no slides. Just dump it all out however it comes to you. Messy is fine."
                  className="mt-2 block min-h-[240px] w-full resize-none rounded-[11px] border border-line bg-surface-2 px-3.5 py-3 text-[14px] leading-relaxed outline-none placeholder:text-faint focus:border-line-2 [field-sizing:content]"
                />
                {error && <div className="mt-3 rounded-[10px] bg-bad-soft px-3 py-2 text-[12.5px] text-bad">{error}</div>}
              </div>
              <div className="flex items-center justify-between border-t border-line bg-surface-2 px-6 py-3">
                <span className="text-[11.5px] text-muted">
                  {bridge === "connected" ? "Claude compares it with the slides and explains gaps in your words" : "Connect Claude to check your blurt"}
                </span>
                <button className="btn btn-primary press" disabled={!canSend} onClick={send}>
                  {busy ? <Loader2 size={14} className="animate-spin" /> : null}
                  {busy ? "Reading it…" : "Find my gaps"}
                  {!busy && <span className="kbd ml-1">⌘↵</span>}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {past.length > 0 && (
          <div className="mt-10">
            <div className="label px-1 pb-2">Past blurts</div>
            <div className="flex flex-col gap-1">
              {past.map((b) => (
                <div key={b.id} className={clsx("group flex items-center gap-3 rounded-[10px] px-3 py-2 transition-colors hover:bg-surface", b.id === shownId && "bg-surface ring-1 ring-line")}>
                  <button className="min-w-0 flex-1 text-left" onClick={() => setShownId(b.id)}>
                    <div className="truncate text-[13px] text-ink">{b.topic}</div>
                    <div className="text-[11px] text-faint">
                      {new Date(b.createdAt).toLocaleDateString(undefined, { day: "numeric", month: "short" })} · {b.feedback?.gaps.length ?? 0} gaps
                    </div>
                  </button>
                  <button
                    className="icon-btn press size-7 opacity-0 group-hover:opacity-100"
                    aria-label="Delete blurt"
                    onClick={() => {
                      useStudy.getState().removeBlurt(b.id);
                      if (shownId === b.id) setShownId(null);
                      undoToast("Blurt deleted", () => useStudy.getState().saveBlurt(b));
                    }}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Feedback({
  b, slug, onAgain, onNew, onAsk, itemsShort,
}: {
  b: BlurtT;
  slug: string;
  onAgain: () => void;
  onNew: () => void;
  onAsk: (g: BlurtGap) => void;
  itemsShort: (id: string) => string | null;
}) {
  const f = b.feedback!;
  const [showText, setShowText] = useState(false);
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0, transition: { duration: 0.26, ease: EASE } }}
      exit={{ opacity: 0, y: -6, transition: { duration: 0.12 } }}
      className="mt-6"
    >
      <div className="flex items-end justify-between gap-3 px-1">
        <div className="min-w-0">
          <div className="label">Your blurt on</div>
          <div className="mt-1 truncate text-[20px] font-medium tracking-[-0.025em]">{b.topic}</div>
        </div>
        <div className="flex shrink-0 gap-1.5">
          <button className="btn press" onClick={onAgain}>
            <RotateCcw size={13} /> Blurt it again
          </button>
          <button className="btn btn-ghost press" onClick={onNew}>
            New topic
          </button>
        </div>
      </div>

      {f.solid.length > 0 && (
        <div className="card mt-4 px-5 py-4">
          <div className="label" style={{ color: "var(--good)" }}>What you&apos;ve got</div>
          <ul className="mt-2 flex flex-col gap-1.5">
            {f.solid.map((s, i) => (
              <li key={i} className="flex gap-2 text-[13.5px] leading-relaxed text-ink-2">
                <Check size={14} className="mt-[3px] shrink-0 text-good" /> {s}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-4 flex flex-col gap-3">
        {f.gaps.map((g, i) => {
          const k = KIND[g.kind] ?? KIND.missing;
          const short = g.lectureId ? itemsShort(g.lectureId) : null;
          return (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0, transition: { duration: 0.24, ease: EASE, delay: 0.04 * i } }}
              className="card overflow-hidden"
            >
              <div className="px-5 pb-4 pt-4">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11.5px] font-medium" style={{ color: k.fg, background: k.bg }}>
                    <span className="size-1.5 rounded-full" style={{ background: k.fg }} />
                    {k.label}
                  </span>
                  {short && (
                    <Link
                      href={itemHref(slug, { id: g.lectureId, kind: "lecture" }, g.page || undefined)}
                      className="ml-auto inline-flex items-center gap-1 font-mono text-[11px] text-muted hover:text-ink"
                    >
                      {short}{g.page ? ` p.${g.page}` : ""} <ArrowUpRight size={11} />
                    </Link>
                  )}
                </div>
                {g.yourWords && (
                  <div className="mt-3 border-l-2 border-line-2 pl-3 text-[13px] italic text-muted">You wrote “{g.yourWords}”</div>
                )}
                <p className="mt-3 text-[14.5px] leading-relaxed text-ink">{g.gap}</p>
                <p className="mt-2 text-[13.5px] leading-relaxed text-ink-2">{g.fix}</p>
              </div>
              <div className="flex justify-end border-t border-line bg-surface-2 px-3 py-1.5">
                <button className="btn btn-ghost press h-7 text-[12px]" onClick={() => onAsk(g)}>
                  <MessageSquare size={12} /> Talk it through with Claude
                </button>
              </div>
            </motion.div>
          );
        })}
        {f.gaps.length === 0 && <div className="card px-5 py-4 text-[13.5px] text-ink-2">No real gaps against the slides. Nice.</div>}
      </div>

      {f.next && (
        <div className="mt-4 rounded-[12px] border border-line bg-surface px-5 py-3.5">
          <div className="label">Revise next</div>
          <p className="mt-1 text-[14px] leading-relaxed text-ink">{f.next}</p>
        </div>
      )}

      <button className="mt-4 px-1 text-[12px] text-muted hover:text-ink" onClick={() => setShowText((x) => !x)}>
        {showText ? "Hide" : "Show"} what you wrote
      </button>
      {showText && <div className="mt-2 whitespace-pre-wrap rounded-[12px] border border-line bg-surface px-5 py-4 text-[13.5px] leading-relaxed text-ink-2">{b.text}</div>}
    </motion.div>
  );
}
