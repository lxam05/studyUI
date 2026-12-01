"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, Loader2, RotateCcw, Sparkles } from "lucide-react";
import clsx from "clsx";
import { useModule } from "./module-context";
import { Markdown } from "./markdown";
import { gradeAnswer, useBridge } from "@/lib/claude";
import { itemHref, itemShort } from "@/lib/content";
import { useComposer, useStudy, useView } from "@/lib/store";
import type { Attempt, Confidence, Item, Quiz, Response, Verdict } from "@/lib/types";

const EASE = [0.16, 1, 0.3, 1] as const;
const CONF = ["Guessing", "Unsure", "Fairly sure", "Certain"] as const;
const VERDICT: Record<Verdict, { label: string; fg: string; bg: string }> = {
  correct: { label: "Held", fg: "var(--good)", bg: "var(--good-soft)" },
  partial: { label: "Shaky", fg: "var(--warn)", bg: "var(--warn-soft)" },
  incorrect: { label: "Gap", fg: "var(--bad)", bg: "var(--bad-soft)" },
};

const blank = (): Response => ({ answer: "", thinking: "", confidence: null });

export function QuizRunner({ slug, quiz }: { slug: string; quiz: Quiz }) {
  const router = useRouter();
  const { items } = useModule();
  const saveAttempt = useStudy((s) => s.saveAttempt);
  const setView = useView((s) => s.set);
  const bridge = useBridge((s) => s.status);

  // Resume an unfinished attempt, otherwise start fresh.
  const [attemptIndex, setAttemptIndex] = useState(() => {
    const last = quiz.attempts.at(-1);
    return last && !last.done ? quiz.attempts.length - 1 : quiz.attempts.length;
  });
  const [attempt, setAttempt] = useState<Attempt>(() => {
    const last = quiz.attempts.at(-1);
    return last && !last.done ? last : { at: Date.now(), done: false, responses: quiz.questions.map(blank) };
  });
  const firstOpen = attempt.responses.findIndex((r) => !r.verdict);
  const [index, setIndex] = useState(firstOpen < 0 ? 0 : firstOpen);
  const [grading, setGrading] = useState(false);
  const [gradeError, setGradeError] = useState<string | null>(null);
  const [showSummary, setShowSummary] = useState(attempt.done);

  const q = quiz.questions[index];
  const r = attempt.responses[index] ?? blank();
  const revealed = !!r.verdict || r.gradedBy === "self";
  const src = items.find((i) => i.id === q?.lectureId);

  useEffect(() => {
    setView({ screen: "quiz", quizId: quiz.id, quizIndex: index, itemId: undefined, page: undefined });
  }, [quiz.id, index, setView]);
  useEffect(() => () => setView({ screen: "workspace", quizId: undefined }), [setView]);

  const commit = (next: Attempt) => {
    setAttempt(next);
    saveAttempt(quiz.id, next, attemptIndex);
  };
  const patch = (p: Partial<Response>) => {
    const responses = [...attempt.responses];
    responses[index] = { ...r, ...p };
    commit({ ...attempt, responses });
  };

  async function submit() {
    if (!q) return;
    setGradeError(null);
    if (q.kind === "mcq") {
      const ok = r.choice === q.answerIndex;
      return patch({ verdict: ok ? "correct" : "incorrect", gradedBy: "auto", answer: q.options?.[r.choice ?? -1] ?? "" });
    }
    if (bridge !== "connected") return patch({ gradedBy: "self" });
    setGrading(true);
    try {
      const g = await gradeAnswer({
        prompt: q.prompt,
        modelAnswer: q.modelAnswer,
        answer: r.answer,
        thinking: r.thinking,
        confidence: r.confidence === null ? "not given" : CONF[r.confidence],
      });
      patch({ verdict: g.verdict, review: { summary: g.summary, gotRight: g.gotRight, gap: g.gap, fix: g.fix }, misconception: g.misconception, gradedBy: "claude" });
    } catch (e) {
      setGradeError(String((e as Error).message));
      patch({ gradedBy: "self" });
    } finally {
      setGrading(false);
    }
  }

  const next = () => {
    if (index < quiz.questions.length - 1) setIndex(index + 1);
    else {
      commit({ ...attempt, done: true });
      setShowSummary(true);
    }
  };

  const canSubmit = q?.kind === "mcq" ? r.choice !== undefined : r.answer.trim().length > 0;

  // Keyboard: 1-4 to pick, ⌘↵ to submit / continue
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement).closest("textarea,input");
      if (!typing && q?.kind === "mcq" && !revealed && /^[1-4]$/.test(e.key)) patch({ choice: Number(e.key) - 1 });
      if (e.key === "Enter" && (e.metaKey || e.ctrlKey || (!typing && q?.kind === "mcq"))) {
        e.preventDefault();
        if (revealed) next();
        else if (canSubmit && !grading) submit();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (showSummary)
    return (
      <Summary
        slug={slug}
        quiz={quiz}
        attempt={attempt}
        onRetake={() => {
          const fresh: Attempt = { at: Date.now(), done: false, responses: quiz.questions.map(blank) };
          setAttemptIndex(quiz.attempts.length);
          setAttempt(fresh);
          saveAttempt(quiz.id, fresh, quiz.attempts.length);
          setIndex(0);
          setShowSummary(false);
        }}
        onReview={(i) => {
          setIndex(i);
          setShowSummary(false);
        }}
      />
    );

  if (!q) return null;

  return (
    <div className="scroll-thin dot-paper h-full overflow-y-auto">
      <div className="mx-auto max-w-[720px] px-6 pb-32 pt-8">
        <div className="flex items-center gap-3">
          <Link href={`/m/${slug}`} className="icon-btn press" aria-label="Back">
            <ArrowLeft size={16} />
          </Link>
          <div className="min-w-0 flex-1">
            <div className="label">Quiz</div>
            <div className="truncate text-[15px] font-medium tracking-[-0.02em]">{quiz.title}</div>
          </div>
          <div className="num font-mono text-[12px] text-muted">
            {String(index + 1).padStart(2, "0")} / {String(quiz.questions.length).padStart(2, "0")}
          </div>
        </div>

        {/* Progress */}
        <div className="mt-5 flex gap-1">
          {quiz.questions.map((_, i) => {
            const v = attempt.responses[i]?.verdict;
            return (
              <button
                key={i}
                onClick={() => setIndex(i)}
                aria-label={`Question ${i + 1}`}
                className="group h-5 flex-1 py-2"
              >
                <span
                  className="block h-1 rounded-full transition-colors duration-200"
                  style={{ background: v ? VERDICT[v].fg : i === index ? "var(--ink)" : "var(--line-2)" }}
                />
              </button>
            );
          })}
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={index}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0, transition: { duration: 0.26, ease: EASE } }}
            exit={{ opacity: 0, y: -6, transition: { duration: 0.12, ease: [0.7, 0, 0.84, 0] } }}
            data-quote-source="quiz question"
            className="card mt-4 overflow-hidden shadow-[var(--shadow-2)]"
          >
            <div className="px-6 pb-5 pt-5">
              <div className="flex items-center gap-2">
                <span className="label">{q.kind === "mcq" ? "Choose one" : "Explain"}</span>
                {src && <span className="font-mono text-[10.5px] text-faint">· {itemShort(src)} {src.title}</span>}
              </div>
              <Markdown source={q.prompt} slug={slug} items={items} obsidian={false} className="prose-notes mt-3 !text-[17px] !leading-[1.5] !text-ink [&_p]:tracking-[-0.012em]" />

              {/* Answer */}
              <div className="mt-5">
                {q.kind === "mcq" ? (
                  <div className="flex flex-col gap-2">
                    {q.options?.map((o, i) => {
                      const chosen = r.choice === i;
                      const right = revealed && i === q.answerIndex;
                      const wrong = revealed && chosen && i !== q.answerIndex;
                      return (
                        <button
                          key={i}
                          disabled={revealed}
                          onClick={() => patch({ choice: i })}
                          className={clsx(
                            "press flex items-start gap-3 rounded-[11px] border px-3.5 py-3 text-left text-[14px] transition-colors",
                            right
                              ? "border-good/30 bg-good-soft"
                              : wrong
                                ? "border-bad/30 bg-bad-soft"
                                : chosen
                                  ? "border-ink bg-surface-2"
                                  : "border-line bg-surface hover:border-line-2 hover:bg-surface-2",
                            revealed && !right && !wrong && "opacity-55",
                          )}
                        >
                          <span
                            className={clsx(
                              "mt-px grid size-5 shrink-0 place-items-center rounded-[6px] border font-mono text-[10.5px]",
                              chosen ? "border-ink bg-ink text-bg" : "border-line-2 text-muted",
                              right && "!border-good !bg-good !text-white",
                              wrong && "!border-bad !bg-bad !text-white",
                            )}
                          >
                            {right ? <Check size={11} strokeWidth={3} /> : i + 1}
                          </span>
                          <Markdown source={o} slug={slug} items={items} obsidian={false} className="prose-notes prose-chat !text-[14px] !text-ink" />
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <textarea
                    value={r.answer}
                    disabled={revealed}
                    onChange={(e) => patch({ answer: e.target.value })}
                    placeholder="Your answer…"
                    rows={4}
                    className="block w-full resize-none rounded-[11px] border border-line bg-surface-2 px-3.5 py-3 text-[14px] leading-relaxed outline-none transition-colors placeholder:text-faint focus:border-line-2 disabled:opacity-70 [field-sizing:content] min-h-[110px]"
                  />
                )}
              </div>

              {/* Confidence + thinking (the probe) */}
              {!revealed && (
                <div className="mt-5 grid gap-4">
                  <div>
                    <div className="mb-2 flex items-baseline justify-between">
                      <span className="text-[12.5px] font-medium text-ink-2">How sure are you?</span>
                      <span className="text-[11.5px] text-faint">Confident mistakes are the ones worth finding</span>
                    </div>
                    <div className="grid grid-cols-4 gap-1 rounded-[11px] border border-line bg-sunken p-1">
                      {CONF.map((c, i) => (
                        <button
                          key={c}
                          onClick={() => patch({ confidence: i as Confidence })}
                          className={clsx(
                            "press h-8 rounded-[8px] text-[12.5px] font-medium transition-colors",
                            r.confidence === i ? "bg-surface text-ink shadow-[var(--shadow-1)] ring-1 ring-line" : "text-muted hover:text-ink-2",
                          )}
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="mb-2 text-[12.5px] font-medium text-ink-2">
                      Think out loud <span className="font-normal text-faint">· optional</span>
                    </div>
                    <textarea
                      value={r.thinking}
                      onChange={(e) => patch({ thinking: e.target.value })}
                      placeholder="What are you weighing up? What feels uncertain?"
                      className="block min-h-[44px] w-full resize-none rounded-[11px] border border-line bg-surface px-3.5 py-2.5 text-[13.5px] leading-relaxed outline-none placeholder:text-faint focus:border-line-2 [field-sizing:content]"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Reveal */}
            <AnimatePresence initial={false}>
              {revealed && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1, transition: { duration: 0.3, ease: EASE } }}
                  className="overflow-hidden border-t border-line bg-surface-2"
                >
                  <div className="px-6 py-5">
                    {r.verdict ? (
                      <div className="flex items-center gap-2">
                        <motion.span
                          initial={{ scale: 0.6 }}
                          animate={{ scale: [0.6, 1.15, 1], transition: { duration: 0.26 } }}
                          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-medium"
                          style={{ color: VERDICT[r.verdict].fg, background: VERDICT[r.verdict].bg }}
                        >
                          <span className="size-1.5 rounded-full" style={{ background: VERDICT[r.verdict].fg }} />
                          {VERDICT[r.verdict].label}
                        </motion.span>
                        {r.confidence !== null && r.confidence >= 2 && r.verdict === "incorrect" && (
                          <span className="text-[12px] text-bad">You were {CONF[r.confidence].toLowerCase()}: likely a misconception</span>
                        )}
                        {r.gradedBy === "claude" && <span className="ml-auto text-[11px] text-faint">Graded by Claude</span>}
                      </div>
                    ) : (
                      <SelfGrade onGrade={(v) => patch({ verdict: v })} error={gradeError} />
                    )}
                    <Review r={r} slug={slug} items={items} />
                    <div className="mt-4 rounded-[11px] border border-line bg-surface px-4 py-3">
                      <div className="label mb-1.5">Model answer</div>
                      <Markdown source={q.modelAnswer} slug={slug} items={items} obsidian={false} className="prose-notes prose-chat !text-[13.5px]" />
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="flex items-center justify-between gap-3 border-t border-line px-6 py-3.5">
              {src && q.page ? (
                <button
                  className="btn btn-ghost press -ml-2 text-[12.5px]"
                  onClick={() => router.push(itemHref(slug, src, q.page) + `&t=${Date.now()}`)}
                  title={revealed ? undefined : "Peek at the slide this tests"}
                >
                  {itemShort(src)} p.{q.page} <ArrowUpRight size={13} />
                </button>
              ) : (
                <span />
              )}
              <div className="flex items-center gap-2">
                {revealed && r.verdict && r.verdict !== "correct" && (
                  <button
                    className="btn press"
                    onClick={() => {
                      useStudy.getState().set({ claudeOpen: true });
                      useComposer.getState().set({
                        autoSend: `I got this ${r.verdict === "partial" ? "partly" : ""} wrong. Question: ${q.prompt}\nMy answer: ${r.answer || q.options?.[r.choice ?? -1] || "(blank)"}\nMy thinking: ${r.thinking || "(none)"}\nExplain where I went wrong in simple, everyday words, one step at a time.`,
                      });
                    }}
                  >
                    <Sparkles size={14} /> Repair with Claude
                  </button>
                )}
                {revealed ? (
                  r.verdict && (
                    <button className="btn btn-primary press" onClick={next}>
                      {index < quiz.questions.length - 1 ? "Next" : "See results"} <ArrowRight size={14} />
                    </button>
                  )
                ) : (
                  <motion.button
                    layout
                    className="btn btn-accent press min-w-[96px] justify-center"
                    disabled={!canSubmit || grading}
                    onClick={submit}
                    aria-busy={grading}
                  >
                    {grading ? (
                      <>
                        <Loader2 size={14} className="animate-spin" /> Grading
                      </>
                    ) : (
                      <>
                        Submit <span className="ml-1 font-mono text-[10.5px] opacity-70">⌘↵</span>
                      </>
                    )}
                  </motion.button>
                )}
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

function SelfGrade({ onGrade, error }: { onGrade: (v: Verdict) => void; error: string | null }) {
  return (
    <div>
      <div className="text-[13px] text-ink-2">
        {error ? "Claude couldn’t grade this one. " : "Claude isn’t connected, so mark yourself: "}
        compare with the model answer below.
      </div>
      <div className="mt-2.5 flex gap-2">
        {(["correct", "partial", "incorrect"] as Verdict[]).map((v) => (
          <button key={v} className="btn press" onClick={() => onGrade(v)} style={{ color: VERDICT[v].fg }}>
            <span className="size-1.5 rounded-full" style={{ background: VERDICT[v].fg }} />
            {v === "correct" ? "Got it" : v === "partial" ? "Partly" : "Missed it"}
          </button>
        ))}
      </div>
    </div>
  );
}

function Summary({
  slug,
  quiz,
  attempt,
  onRetake,
  onReview,
}: {
  slug: string;
  quiz: Quiz;
  attempt: Attempt;
  onRetake: () => void;
  onReview: (i: number) => void;
}) {
  const { item } = useModule();
  const router = useRouter();
  const rs = attempt.responses;
  const score = rs.reduce((s, r) => s + (r.verdict === "correct" ? 1 : r.verdict === "partial" ? 0.5 : 0), 0);
  const pct = Math.round((score / quiz.questions.length) * 100);
  const confidentWrong = rs.filter((r) => r.verdict === "incorrect" && (r.confidence ?? 0) >= 2).length;

  const byLecture = useMemo(() => {
    const m = new Map<string, { n: number; s: number }>();
    quiz.questions.forEach((q, i) => {
      const e = m.get(q.lectureId) ?? { n: 0, s: 0 };
      const v = rs[i]?.verdict;
      e.n++;
      e.s += v === "correct" ? 1 : v === "partial" ? 0.5 : 0;
      m.set(q.lectureId, e);
    });
    return [...m.entries()];
  }, [quiz, rs]);

  const gaps = quiz.questions.map((q, i) => ({ q, r: rs[i], i })).filter((x) => x.r?.verdict && x.r.verdict !== "correct");

  return (
    <div className="scroll-thin dot-paper h-full overflow-y-auto">
      <div className="mx-auto max-w-[820px] px-6 pb-32 pt-8">
        <div className="flex items-center gap-3">
          <Link href={`/m/${slug}`} className="icon-btn press" aria-label="Back">
            <ArrowLeft size={16} />
          </Link>
          <div className="label">Results · {quiz.title}</div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0, transition: { duration: 0.3, ease: EASE } }}
          className="mt-6 grid grid-cols-3 gap-4"
        >
          <div className="card col-span-1 flex flex-col justify-between p-5">
            <div className="text-[12.5px] text-muted">Understanding held</div>
            <div className="mt-10 flex items-end gap-2">
              <span className="num text-[64px] font-medium leading-[0.85] tracking-[-0.055em]">{pct}%</span>
              <motion.svg viewBox="0 0 24 24" className="mb-1 size-6 text-good" initial="a" animate="b">
                <motion.path
                  d="M5 12.5l4.5 4.5L19 7.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2.4}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  variants={{ a: { pathLength: 0 }, b: { pathLength: 1, transition: { delay: 0.25, duration: 0.18, ease: "easeOut" } } }}
                />
              </motion.svg>
            </div>
          </div>
          <div className="card p-5">
            <div className="text-[12.5px] text-muted">Score</div>
            <div className="mt-10 num text-[40px] font-medium leading-none tracking-[-0.05em]">
              {score % 1 ? score.toFixed(1) : score}
              <span className="text-[18px] text-faint"> / {quiz.questions.length}</span>
            </div>
          </div>
          <div className="card p-5">
            <div className="text-[12.5px] text-muted">Confident but wrong</div>
            <div className="mt-10 num text-[40px] font-medium leading-none tracking-[-0.05em]" style={{ color: confidentWrong ? "var(--bad)" : undefined }}>
              {confidentWrong}
            </div>
          </div>
        </motion.div>

        <div className="card mt-4 overflow-hidden">
          <div className="label border-b border-line px-5 py-3">By lecture</div>
          {byLecture.map(([id, e]) => {
            const l = item(id);
            const p = e.s / e.n;
            return (
              <div key={id} className="flex items-center gap-4 border-b border-line px-5 py-3 last:border-0">
                <span className="w-10 font-mono text-[11px] text-muted">{l ? itemShort(l) : id}</span>
                <span className="min-w-0 flex-1 truncate text-[13.5px]">{l?.title}</span>
                <div className="h-1.5 w-40 overflow-hidden rounded-full bg-sunken">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${p * 100}%`, transition: { duration: 0.5, ease: EASE, delay: 0.1 } }}
                    className="h-full rounded-full"
                    style={{ background: p >= 0.75 ? "var(--good)" : p >= 0.4 ? "var(--warn)" : "var(--bad)" }}
                  />
                </div>
                <span className="num w-12 text-right text-[12px] text-muted">
                  {e.s}/{e.n}
                </span>
              </div>
            );
          })}
        </div>

        {gaps.length > 0 && (
          <div className="card mt-4 overflow-hidden">
            <div className="label border-b border-line px-5 py-3">Worth revisiting</div>
            {gaps.map(({ q, r, i }) => {
              const l = item(q.lectureId);
              return (
                <div key={i} className="flex items-start gap-3 border-b border-line px-5 py-3.5 last:border-0">
                  <span
                    className="mt-1.5 size-1.5 shrink-0 rounded-full"
                    style={{ background: r.verdict ? VERDICT[r.verdict].fg : undefined }}
                  />
                  <button className="min-w-0 flex-1 text-left" onClick={() => onReview(i)}>
                    <div className="line-clamp-2 text-[13.5px] text-ink">{q.prompt}</div>
                    {r.misconception && <div className="mt-0.5 text-[12px] text-muted">{r.misconception}</div>}
                  </button>
                  {l && q.page && (
                    <button
                      className="btn btn-ghost press h-7 shrink-0 text-[12px]"
                      onClick={() => router.push(itemHref(slug, l, q.page) + `&t=${Date.now()}`)}
                    >
                      {itemShort(l)} p.{q.page} <ArrowUpRight size={12} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <div className="mt-6 flex items-center justify-end gap-2">
          <button className="btn press" onClick={onRetake}>
            <RotateCcw size={14} /> Retake
          </button>
          {gaps.length > 0 && (
            <button
              className="btn btn-primary press"
              onClick={() => {
                useStudy.getState().set({ claudeOpen: true });
                useComposer.getState().set({
                  autoSend:
                    `I just finished the quiz "${quiz.title}" and scored ${pct}%. These are the questions I missed or half-got:\n` +
                    gaps.map(({ q, r }) => `- ${q.prompt} (my answer: ${r.answer || q.options?.[r.choice ?? -1] || "blank"}; confidence: ${r.confidence === null ? "?" : CONF[r.confidence]}${r.misconception ? `; misconception: ${r.misconception}` : ""})`).join("\n") +
                    `\nTeach me the gaps one step at a time, then make a short follow-up quiz on just these.`,
                });
              }}
            >
              <Sparkles size={14} /> Fix my gaps with Claude
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// Claude's grade, split into parts so it reads at a glance instead of as one block.
function Review({ r, slug, items }: { r: Response; slug: string; items: Item[] }) {
  const parts = r.review
    ? [
        { label: "What you got right", text: r.review.gotRight, tone: "var(--good)" },
        { label: "Where it went wrong", text: r.review.gap, tone: "var(--bad)" },
        { label: "The fix", text: r.review.fix, tone: "var(--accent)" },
        { label: "The mix-up", text: r.misconception, tone: "var(--warn)" },
      ].filter((p) => p.text?.trim())
    : [];
  const md = (source: string, className: string) => (
    <Markdown source={source} slug={slug} items={items} obsidian={false} className={`prose-notes prose-chat ${className}`} />
  );
  if (!r.review)
    return (
      <>
        {r.feedback && md(r.feedback, "mt-3 !text-[14px] !text-ink-2")}
        {r.misconception && (
          <div className="mt-2 text-[13px] text-muted">
            <span className="label">Misconception</span>
            {md(r.misconception, "!text-[13px] !text-muted")}
          </div>
        )}
      </>
    );
  return (
    <div className="mt-3">
      {r.review.summary && md(r.review.summary, "!text-[14.5px] !text-ink")}
      {parts.length > 0 && (
        <div className="mt-3 flex flex-col gap-2.5">
          {parts.map((p) => (
            <div key={p.label} className="border-l-2 pl-3" style={{ borderColor: p.tone }}>
              <div className="label mb-0.5" style={{ color: p.tone }}>
                {p.label}
              </div>
              {md(p.text ?? "", "!text-[13.5px] !text-ink-2")}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
