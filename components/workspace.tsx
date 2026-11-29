"use client";
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Background,
  BackgroundVariant,
  Handle,
  Position,
  ReactFlow,
  ReactFlowProvider,
  applyNodeChanges,
  useReactFlow,
  type Edge,
  type Node,
  type NodeChange,
  type NodeProps,
} from "@xyflow/react";
import { motion } from "motion/react";
import { ArrowUpRight, ChevronDown, Maximize, Minus, Plus, Sparkles, Wand2 } from "lucide-react";
import clsx from "clsx";
import { toast } from "sonner";
import { useModule } from "./module-context";
import { Markdown } from "./markdown";
import { Sparkbars, fmtSecs } from "./sparkbars";
import { SEEN_SECS, itemHref, itemLabel, itemShort } from "@/lib/content";
import { progressKey, useComposer, useStudy, useView } from "@/lib/store";
import type { Item, Note, Quiz, Verdict } from "@/lib/types";

const COLS = 4;
const COL = 312;
const ROW = 292;
const CARD_W = 280;
const FIT = { padding: 0.06, maxZoom: 1, nodes: [{ id: "spacer" }, { id: "label:lectures" }, { id: "item:l00" }, { id: "item:l03" }, { id: "item:l08" }] };

type LectureData = { item: Item; slug: string; recent: boolean };
type ExamData = { item: Item; slug: string };
type QuizData = { quiz: Quiz; slug: string };
type NoteData = { note: Note; slug: string };
type LabelData = { text: string; sub?: string };

export function Workspace({ slug }: { slug: string }) {
  return (
    <ReactFlowProvider>
      <Canvas slug={slug} />
    </ReactFlowProvider>
  );
}

function Canvas({ slug }: { slug: string }) {
  const router = useRouter();
  const { lectures, exams, item } = useModule();
  const allQuizzes = useStudy((s) => s.quizzes);
  const allNotes = useStudy((s) => s.notes);
  const quizzes = useMemo(() => allQuizzes.filter((q) => q.slug === slug), [allQuizzes, slug]);
  const notes = useMemo(() => allNotes.filter((n) => n.slug === slug), [allNotes, slug]);
  const positions = useStudy((s) => s.positions);
  const progress = useStudy((s) => s.progress);
  const setView = useView((s) => s.set);
  const [hover, setHover] = useState<string | null>(null);
  const flow = useReactFlow();

  useEffect(() => setView({ screen: "workspace", itemId: undefined, page: undefined, quizId: undefined }), [setView]);

  const recentId = useMemo(() => {
    let best: string | undefined, at = 0;
    for (const l of lectures) {
      const p = progress[progressKey(slug, l.id)];
      if (p?.at && p.at > at) {
        at = p.at;
        best = l.id;
      }
    }
    return best;
  }, [lectures, progress, slug]);

  const computed = useMemo<Node[]>(() => {
    const out: Node[] = [];
    const pos = (id: string, x: number, y: number) => positions[id] ?? { x, y };
    // Room for the overview panel that floats above the canvas.
    out.push({ id: "spacer", type: "spacer", position: { x: 0, y: -230 }, data: {}, draggable: false, selectable: false, focusable: false });
    out.push({ id: "label:lectures", type: "label", position: pos("label:lectures", 0, -60), data: { text: "Lectures", sub: `${lectures.length} decks · double-click to open` }, draggable: false, selectable: false });
    lectures.forEach((l, i) => {
      out.push({
        id: `item:${l.id}`,
        type: "lecture",
        position: pos(`item:${l.id}`, (i % COLS) * COL, Math.floor(i / COLS) * ROW),
        data: { item: l, slug, recent: l.id === recentId } satisfies LectureData,
      });
    });
    const py = Math.ceil(lectures.length / COLS) * ROW + 110;
    out.push({ id: "label:practice", type: "label", position: pos("label:practice", 0, py - 60), data: { text: "Practice", sub: "Sample exams, quizzes & notes" }, draggable: false, selectable: false });
    const practice: Node[] = [
      ...exams.map((e) => ({ id: `item:${e.id}`, type: "exam", data: { item: e, slug } satisfies ExamData })),
      ...quizzes.map((q) => ({ id: `quiz:${q.id}`, type: "quiz", data: { quiz: q, slug } satisfies QuizData })),
      ...notes.map((n) => ({ id: `note:${n.id}`, type: "note", data: { note: n, slug } satisfies NoteData })),
    ].map((n, k) => ({ ...n, position: pos(n.id, (k % COLS) * COL, py + Math.floor(k / COLS) * 280) }) as Node);
    out.push(...practice);
    return out;
  }, [lectures, exams, quizzes, notes, positions, slug, recentId]);

  const [nodes, setNodes] = useState<Node[]>(computed);
  useEffect(() => {
    setNodes((prev) => computed.map((n) => ({ ...n, selected: prev.find((p) => p.id === n.id)?.selected })));
  }, [computed]);
  const onNodesChange = useCallback((c: NodeChange[]) => setNodes((ns) => applyNodeChanges(c, ns)), []);

  const edges = useMemo<Edge[]>(() => {
    const e: Edge[] = [];
    lectures.forEach((l, i) => {
      const next = lectures[i + 1];
      if (next && i % COLS !== COLS - 1) e.push({ id: `seq:${l.id}`, source: `item:${l.id}`, target: `item:${next.id}`, className: "edge-seq", sourceHandle: "r", targetHandle: "l" });
    });
    exams.forEach((x) =>
      x.covers.forEach((c) => item(c) && e.push({ id: `ex:${x.id}:${c}`, source: `item:${x.id}`, target: `item:${c}`, sourceHandle: "t", targetHandle: "b" })),
    );
    quizzes.forEach((q) =>
      [...new Set(q.questions.map((x) => x.lectureId))].forEach(
        (c) => item(c) && e.push({ id: `qz:${q.id}:${c}`, source: `quiz:${q.id}`, target: `item:${c}`, className: "edge-quiz", sourceHandle: "t", targetHandle: "b" }),
      ),
    );
    notes.forEach((n) => item(n.lectureId) && e.push({ id: `nt:${n.id}`, source: `note:${n.id}`, target: `item:${n.lectureId}`, className: "edge-note", sourceHandle: "t", targetHandle: "b" }));
    return e.map((x) => {
      const lit = hover && (x.source === hover || x.target === hover);
      return {
        ...x,
        animated: false,
        style: hover ? { opacity: lit ? 1 : 0.18, stroke: lit ? "var(--accent)" : undefined, strokeWidth: lit ? 1.6 : undefined, transition: "opacity 150ms" } : { transition: "opacity 150ms" },
        zIndex: lit ? 1 : 0,
      };
    });
  }, [lectures, exams, quizzes, notes, item, hover]);

  const onNodesDelete = useCallback((del: Node[]) => {
    const st = useStudy.getState();
    for (const n of del) {
      if (n.type === "quiz") {
        const q = (n.data as QuizData).quiz;
        st.removeQuiz(q.id);
        toast("Quiz removed", { description: q.title, action: { label: "Undo", onClick: () => useStudy.getState().restoreQuiz(q) } });
      } else if (n.type === "note") {
        const note = (n.data as NoteData).note;
        st.removeNote(note.id);
        toast("Note removed", { description: note.title, action: { label: "Undo", onClick: () => useStudy.getState().addNote(note) } });
      }
    }
  }, []);

  return (
    <div className="relative h-full w-full">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onNodeDragStop={(_, n) => useStudy.getState().setPosition(n.id, n.position)}
        onNodesDelete={onNodesDelete}
        onBeforeDelete={async ({ nodes }) => ({ nodes: nodes.filter((n) => n.type === "quiz" || n.type === "note"), edges: [] })}
        onNodeMouseEnter={(_, n) => setHover(n.id)}
        onNodeMouseLeave={() => setHover(null)}
        onNodeDoubleClick={(_, n) => {
          if (n.type === "lecture" || n.type === "exam") router.push(itemHref(slug, (n.data as LectureData).item));
          if (n.type === "quiz") router.push(`/m/${slug}/quiz/${(n.data as QuizData).quiz.id}`);
        }}
        fitView
        fitViewOptions={FIT}
        minZoom={0.25}
        maxZoom={1.6}
        proOptions={{ hideAttribution: true }}
        deleteKeyCode={["Backspace", "Delete"]}
        panOnScroll
        zoomOnPinch
        selectionOnDrag={false}
        className="!bg-canvas"
      >
        <Background variant={BackgroundVariant.Dots} gap={18} size={1.3} color="var(--dot)" />
      </ReactFlow>

      <Overview slug={slug} />

      {/* Toolbar */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0, transition: { delay: 0.1, duration: 0.25, ease: [0.16, 1, 0.3, 1] } }}
        className="absolute bottom-5 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1 rounded-[14px] border border-line bg-surface/90 p-1.5 shadow-[var(--shadow-2)] backdrop-blur"
      >
        <button className="icon-btn press" onClick={() => flow.zoomOut({ duration: 200 })} aria-label="Zoom out">
          <Minus size={15} />
        </button>
        <button className="icon-btn press" onClick={() => flow.zoomIn({ duration: 200 })} aria-label="Zoom in">
          <Plus size={15} />
        </button>
        <button className="icon-btn press" onClick={() => flow.fitView({ ...FIT, duration: 300 })} aria-label="Fit to screen">
          <Maximize size={14} />
        </button>
        <div className="mx-1 h-5 w-px bg-line" />
        <button
          className="btn btn-ghost press"
          onClick={() => {
            const prev = useStudy.getState().positions;
            useStudy.getState().resetPositions(Object.keys(prev));
            setTimeout(() => flow.fitView({ ...FIT, duration: 300 }), 50);
            toast("Tidied the workspace", { action: { label: "Undo", onClick: () => useStudy.getState().set({ positions: prev }) } });
          }}
        >
          <Wand2 size={14} /> Tidy
        </button>
        <button
          className="btn btn-primary press"
          onClick={() => {
            useStudy.getState().set({ claudeOpen: true });
            useComposer.getState().set({ autoSend: "Make me a mock exam in the style of the tutorials, weighted towards what I've studied least." });
          }}
        >
          <Sparkles size={14} /> Mock exam
        </button>
      </motion.div>
    </div>
  );
}

/* ─── Overview strip ─────────────────────────────────────────────── */

function Overview({ slug }: { slug: string }) {
  const { mod, lectures } = useModule();
  const progress = useStudy((s) => s.progress);
  const allQuizzes = useStudy((s) => s.quizzes);
  const [open, setOpen] = useState(true);

  const stats = useMemo(() => {
    let seen = 0, total = 0, secs = 0;
    const perLecture: Record<number, number> = {};
    lectures.forEach((l, i) => {
      const p = progress[progressKey(slug, l.id)]?.pages ?? {};
      const s = Object.values(p).filter((v) => v >= SEEN_SECS).length;
      seen += s;
      total += l.pageCount;
      secs += Object.values(p).reduce((a, b) => a + b, 0);
      perLecture[i + 1] = l.pageCount ? (s / l.pageCount) * 90 : 0;
    });
    let answered = 0, correct = 0;
    const perQuiz: Record<number, number> = {};
    allQuizzes.filter((q) => q.slug === slug).forEach((q, i) => {
      const a = q.attempts.at(-1);
      const rs = a?.responses.filter((r) => r?.verdict) ?? [];
      answered += rs.length;
      const c = rs.reduce((s, r) => s + (r.verdict === "correct" ? 1 : r.verdict === "partial" ? 0.5 : 0), 0);
      correct += c;
      perQuiz[i + 1] = rs.length ? (c / rs.length) * 90 : 0;
    });
    return { seen, total, secs, answered, acc: answered ? correct / answered : null, perLecture, perQuiz, quizCount: Object.keys(perQuiz).length };
  }, [lectures, progress, allQuizzes, slug]);

  const hour = new Date().getHours();
  const greet = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  return (
    <motion.div
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0, transition: { duration: 0.28, ease: [0.16, 1, 0.3, 1] } }}
      className="pointer-events-none absolute inset-x-5 top-5 z-10 flex justify-between gap-4"
    >
      <div className="pointer-events-auto card w-full max-w-[980px] overflow-hidden bg-surface/92 shadow-[var(--shadow-2)] backdrop-blur">
        <button onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-4 px-5 py-3.5 text-left">
          <div className="min-w-0 flex-1">
            <div className="label">
              {mod?.code} · {mod?.term}
            </div>
            <div className="mt-1 text-[20px] font-medium leading-none tracking-[-0.03em]">
              {greet}. <span className="text-muted">Here&apos;s where you are in {mod?.title}.</span>
            </div>
          </div>
          <ChevronDown size={16} className={clsx("text-muted transition-transform duration-200", !open && "-rotate-90")} />
        </button>
        <motion.div
          initial={false}
          animate={{ height: open ? "auto" : 0, opacity: open ? 1 : 0 }}
          transition={{ duration: open ? 0.25 : 0.14, ease: open ? [0.16, 1, 0.3, 1] : [0.7, 0, 0.84, 0] }}
          className="overflow-hidden"
        >
          <div className="grid grid-cols-4 border-t border-line">
            <Stat label="Slides seen" value={`${stats.seen}`} unit={`/ ${stats.total}`} bars={stats.perLecture} count={lectures.length} />
            <Stat label="Time on slides" value={fmtSecs(stats.secs)} bars={stats.perLecture} count={lectures.length} dim />
            <Stat label="Questions answered" value={`${stats.answered}`} bars={stats.perQuiz} count={Math.max(stats.quizCount, 1)} dim />
            <Stat label="Accuracy" value={stats.acc === null ? "–" : `${Math.round(stats.acc * 100)}%`} bars={stats.perQuiz} count={Math.max(stats.quizCount, 1)} last />
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}

function Stat({ label, value, unit, bars, count, dim, last }: { label: string; value: string; unit?: string; bars: Record<number, number>; count: number; dim?: boolean; last?: boolean }) {
  return (
    <div className={clsx("px-5 pb-4 pt-3.5", !last && "border-r border-line")}>
      <div className="text-[12px] text-muted">{label}</div>
      <div className="mt-1.5 flex items-baseline gap-1.5">
        <span className="num text-[30px] font-medium leading-none tracking-[-0.045em]">{value}</span>
        {unit && <span className="num text-[13px] text-faint">{unit}</span>}
      </div>
      <div className={clsx("mt-3", dim && "opacity-70")}>
        <Sparkbars count={count} values={bars} height={18} />
      </div>
    </div>
  );
}

/* ─── Nodes ──────────────────────────────────────────────────────── */

function Handles() {
  return (
    <>
      <Handle id="l" type="target" position={Position.Left} />
      <Handle id="l" type="source" position={Position.Left} />
      <Handle id="r" type="source" position={Position.Right} />
      <Handle id="r" type="target" position={Position.Right} />
      <Handle id="t" type="source" position={Position.Top} />
      <Handle id="b" type="target" position={Position.Bottom} />
    </>
  );
}

const LabelNode = memo(function LabelNode({ data }: NodeProps<Node<LabelData>>) {
  return (
    <div className="pointer-events-none select-none">
      <div className="text-[13px] font-medium tracking-[-0.01em] text-ink">{data.text}</div>
      {data.sub && <div className="label mt-0.5">{data.sub}</div>}
    </div>
  );
});

const LectureNode = memo(function LectureNode({ data }: NodeProps<Node<LectureData>>) {
  const { item, slug, recent } = data;
  const router = useRouter();
  const p = useStudy((s) => s.progress[progressKey(slug, item.id)]);
  const seen = Object.values(p?.pages ?? {}).filter((v) => v >= SEEN_SECS).length;
  const secs = Object.values(p?.pages ?? {}).reduce((a, b) => a + b, 0);
  return (
    <div className="node-card card group w-[280px] p-4" style={{ width: CARD_W }}>
      <Handles />
      <div className="flex items-center justify-between">
        <span className="label">{itemLabel(item)}</span>
        {recent ? (
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.06em] text-accent">
            <span className="size-1.5 rounded-full bg-accent" /> Last read
          </span>
        ) : item.pageCount ? (
          <span className="num font-mono text-[10.5px] text-faint">{item.pageCount}p</span>
        ) : (
          <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-faint">Notes only</span>
        )}
      </div>
      <div className="mt-2 text-[15px] font-medium leading-snug tracking-[-0.02em]">{item.title}</div>
      {item.tags.length > 0 && <div className="mt-1 truncate text-[11.5px] text-muted">{item.tags.join(" · ")}</div>}
      <div className="mt-4">
        <Sparkbars
          count={item.pageCount}
          values={p?.pages ?? {}}
          current={recent ? p?.last : undefined}
          height={40}
          onPick={item.pageCount ? (pg) => router.push(itemHref(slug, item, pg) + `&t=${Date.now()}`) : undefined}
        />
      </div>
      <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
        <span className="num text-[12px] text-muted">
          {item.pageCount ? (
            <>
              <span className="text-ink">{seen}</span>/{item.pageCount} seen{secs > 0 && ` · ${fmtSecs(secs)}`}
            </>
          ) : (
            "Read the notes"
          )}
        </span>
        <button
          className="nodrag press inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[12px] font-medium text-ink-2 hover:bg-sunken hover:text-ink"
          onClick={() => router.push(itemHref(slug, item, p?.last && p.last > 1 ? p.last : undefined) + (p?.last ? `&t=${Date.now()}` : ""))}
        >
          {seen ? "Continue" : "Open"} <ArrowUpRight size={13} />
        </button>
      </div>
    </div>
  );
});

const ExamNode = memo(function ExamNode({ data }: NodeProps<Node<ExamData>>) {
  const { item, slug } = data;
  const router = useRouter();
  const { item: get } = useModule();
  return (
    <div className="node-card card w-[280px] p-4" style={{ width: CARD_W }}>
      <Handles />
      <div className="flex items-center justify-between">
        <span className="label">Sample exam · {itemShort(item)}</span>
        <span className="font-mono text-[10.5px] text-faint">{item.pageCount}p</span>
      </div>
      <div className="mt-2 text-[15px] font-medium tracking-[-0.02em]">{item.title}</div>
      <div className="mt-1 text-[11.5px] text-muted">Exam-style questions with worked answers</div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {item.covers.map((c) => {
          const l = get(c);
          return (
            l && (
              <span key={c} className="rounded-md border border-line bg-surface-2 px-1.5 py-0.5 font-mono text-[10.5px] text-ink-2" title={l.title}>
                {itemShort(l)}
              </span>
            )
          );
        })}
      </div>
      <div className="mt-3 flex items-center justify-end border-t border-line pt-3">
        <button
          className="nodrag press inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[12px] font-medium text-ink-2 hover:bg-sunken hover:text-ink"
          onClick={() => router.push(itemHref(slug, item))}
        >
          Open <ArrowUpRight size={13} />
        </button>
      </div>
    </div>
  );
});

const VERDICT_COLOR: Record<Verdict, string> = { correct: "var(--good)", partial: "var(--warn)", incorrect: "var(--bad)" };

const QuizNode = memo(function QuizNode({ data }: NodeProps<Node<QuizData>>) {
  const { quiz, slug } = data;
  const router = useRouter();
  const { item } = useModule();
  const last = quiz.attempts.at(-1);
  const graded = last?.responses.filter((r) => r?.verdict) ?? [];
  const score = graded.reduce((s, r) => s + (r.verdict === "correct" ? 1 : r.verdict === "partial" ? 0.5 : 0), 0);
  const covers = [...new Set(quiz.questions.map((q) => q.lectureId))];
  return (
    <div className="node-card card w-[280px] p-4" style={{ width: CARD_W }}>
      <Handles />
      <div className="flex items-center justify-between">
        <span className="label">Quiz · {quiz.questions.length} questions</span>
        <span className="font-mono text-[10.5px] text-faint">{new Date(quiz.createdAt).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</span>
      </div>
      <div className="mt-2 text-[15px] font-medium leading-snug tracking-[-0.02em]">{quiz.title}</div>
      <div className="mt-1 line-clamp-2 text-[12px] leading-snug text-muted">{quiz.summary}</div>
      <div className="mt-3 flex gap-[3px]">
        {quiz.questions.map((_, i) => {
          const r = last?.responses[i];
          return <span key={i} className="h-1.5 flex-1 rounded-full" style={{ background: r?.verdict ? VERDICT_COLOR[r.verdict] : "var(--line-2)" }} />;
        })}
      </div>
      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {covers.map((c) => {
          const l = item(c);
          return l && <span key={c} className="rounded-md border border-line bg-surface-2 px-1.5 py-0.5 font-mono text-[10.5px] text-ink-2">{itemShort(l)}</span>;
        })}
      </div>
      <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
        <span className="num text-[12px] text-muted">
          {last?.done ? (
            <>
              <span className="text-ink">{score % 1 ? score.toFixed(1) : score}</span>/{quiz.questions.length} last time
            </>
          ) : graded.length ? (
            `${graded.length}/${quiz.questions.length} answered`
          ) : (
            "Not taken yet"
          )}
        </span>
        <button
          className="nodrag press inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[12px] font-medium text-ink-2 hover:bg-sunken hover:text-ink"
          onClick={() => router.push(`/m/${slug}/quiz/${quiz.id}`)}
        >
          {last?.done ? "Retake" : graded.length ? "Resume" : "Take quiz"} <ArrowUpRight size={13} />
        </button>
      </div>
    </div>
  );
});

const NoteNode = memo(function NoteNode({ data, selected }: NodeProps<Node<NoteData>>) {
  const { note, slug } = data;
  const router = useRouter();
  const { item, items } = useModule();
  const l = item(note.lectureId);
  return (
    <div className="node-card card w-[280px] p-4" style={{ width: CARD_W }}>
      <Handles />
      <div className="flex items-center justify-between">
        <span className="label">
          Note{l && ` · ${itemShort(l)}`}
          {note.page && ` p.${note.page}`}
        </span>
      </div>
      <div className="mt-2 text-[14.5px] font-medium leading-snug tracking-[-0.02em]">{note.title}</div>
      <div data-quote-source="pinned note" className={clsx("nowheel relative mt-2 overflow-hidden", selected ? "scroll-thin max-h-[320px] overflow-y-auto" : "max-h-[96px]")}>
        <Markdown source={note.markdown} slug={slug} items={items} obsidian={false} className="prose-notes prose-chat !text-[12.5px]" />
        {!selected && <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-surface to-transparent" />}
      </div>
      {l && note.page && (
        <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
          <span className="text-[11.5px] text-faint">{selected ? "Delete to remove" : "Click to expand"}</span>
          <button
            className="nodrag press inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[12px] font-medium text-ink-2 hover:bg-sunken hover:text-ink"
            onClick={() => router.push(itemHref(slug, l, note.page) + `&t=${Date.now()}`)}
          >
            p.{note.page} <ArrowUpRight size={13} />
          </button>
        </div>
      )}
    </div>
  );
});

const SpacerNode = () => <div style={{ width: 20, height: 20 }} />;
const nodeTypes = { spacer: SpacerNode, lecture: LectureNode, exam: ExamNode, quiz: QuizNode, note: NoteNode, label: LabelNode };
