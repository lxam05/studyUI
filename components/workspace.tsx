"use client";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, LayoutGrid, Maximize, Minus, Plus, Sparkles, Wand2 } from "lucide-react";
import clsx from "clsx";
import { toast } from "sonner";
import { useModule, useModules } from "./module-context";
import { Markdown } from "./markdown";
import { Sparkbars, fmtSecs } from "./sparkbars";
import { SEEN_SECS, itemHref, itemLabel, itemShort } from "@/lib/content";
import { progressKey, useComposer, useStudy, useView } from "@/lib/store";
import type { Item, ModuleData, Note, Quiz, Verdict } from "@/lib/types";

const COLS = 4;
const COL = 312;
const ROW = 292;
const CARD_W = 280;
const REGION_W = (COLS - 1) * COL + CARD_W; // an open module's width
const GAP = 140; // between modules
const GRID_Y = 250; // lecture cards start this far below a module's title card
const TOP = 76; // room for the overview bar floating above the canvas
const EASE = "cubic-bezier(0.16, 1, 0.3, 1)";

type LectureData = { item: Item; slug: string; recent: boolean };
type ExamData = { item: Item; slug: string; items: Item[] };
type QuizData = { quiz: Quiz; slug: string; items: Item[] };
type NoteData = { note: Note; slug: string; items: Item[] };
type LabelData = { text: string; sub?: string };
type ModuleNodeData = { mod: ModuleData; open: boolean };

export function Workspace({ slug }: { slug: string }) {
  return (
    <ReactFlowProvider>
      <Canvas slug={slug} />
    </ReactFlowProvider>
  );
}

/** Where each module sits: the open one is a full grid, the rest are a single title card. */
function layoutModules(mods: ModuleData[], slug: string) {
  const origin: Record<string, number> = {};
  let x = 0;
  for (const m of mods) {
    origin[m.slug] = x;
    x += (m.slug === slug ? REGION_W : CARD_W) + GAP;
  }
  return origin;
}

function Canvas({ slug }: { slug: string }) {
  const router = useRouter();
  const mods = useModules();
  const allQuizzes = useStudy((s) => s.quizzes);
  const allNotes = useStudy((s) => s.notes);
  const positions = useStudy((s) => s.positions);
  const progress = useStudy((s) => s.progress);
  const setView = useView((s) => s.set);
  const [hover, setHover] = useState<string | null>(null);
  const [settling, setSettling] = useState(false);
  const flow = useReactFlow();
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => setView({ screen: "workspace", itemId: undefined, page: undefined, quizId: undefined }), [setView]);

  const origin = useMemo(() => layoutModules(mods, slug), [mods, slug]);

  const computed = useMemo<Node[]>(() => {
    const out: Node[] = [];
    for (const m of mods) {
      const ox = origin[m.slug];
      const open = m.slug === slug;
      const k = (id: string) => `${m.slug}|${id}`;
      const pos = (id: string, x: number, y: number) => {
        const p = positions[k(id)] ?? { x, y };
        return { x: ox + p.x, y: GRID_Y + p.y };
      };
      // Closed modules keep their cards tucked behind the title card, so opening
      // one drops them out into the grid and closing folds them back in.
      const tuck = { x: ox, y: 24 };
      let n = 0;
      const child = (node: Omit<Node, "position">, at: { x: number; y: number }): Node => {
        const i = n++;
        return {
          ...node,
          position: open ? at : tuck,
          className: open ? undefined : "ws-tuck",
          draggable: open,
          selectable: open,
          deletable: open,
          focusable: open,
          zIndex: open ? 1 : 0,
          style: { transitionDelay: open ? `${Math.min(i * 16, 360)}ms` : "0ms" },
        };
      };

      out.push({
        id: k("module"),
        type: "module",
        position: { x: ox, y: 0 },
        data: { mod: m, open } satisfies ModuleNodeData,
        draggable: false,
        selectable: false,
        zIndex: 2,
      });

      const lectures = m.items.filter((i) => i.kind === "lecture");
      const exams = m.items.filter((i) => i.kind === "exam");
      const quizzes = allQuizzes.filter((q) => q.slug === m.slug);
      const notes = allNotes.filter((x) => x.slug === m.slug);

      let recentId: string | undefined, at = 0;
      for (const l of lectures) {
        const p = progress[progressKey(m.slug, l.id)];
        if (p?.at && p.at > at) {
          at = p.at;
          recentId = l.id;
        }
      }

      out.push(child({ id: k("label:lectures"), type: "label", data: { text: "Lectures", sub: `${lectures.length} decks · double-click to open` } satisfies LabelData }, { x: ox, y: GRID_Y - 56 }));
      lectures.forEach((l, i) =>
        out.push(child({ id: k(`item:${l.id}`), type: "lecture", data: { item: l, slug: m.slug, recent: l.id === recentId } satisfies LectureData }, pos(`item:${l.id}`, (i % COLS) * COL, Math.floor(i / COLS) * ROW))),
      );
      const py = Math.ceil(lectures.length / COLS) * ROW + 110;
      const practice = [
        ...exams.map((e) => ({ id: `item:${e.id}`, type: "exam", data: { item: e, slug: m.slug, items: m.items } satisfies ExamData })),
        ...quizzes.map((q) => ({ id: `quiz:${q.id}`, type: "quiz", data: { quiz: q, slug: m.slug, items: m.items } satisfies QuizData })),
        ...notes.map((x) => ({ id: `note:${x.id}`, type: "note", data: { note: x, slug: m.slug, items: m.items } satisfies NoteData })),
      ];
      if (practice.length)
        out.push(child({ id: k("label:practice"), type: "label", data: { text: "Practice", sub: "Tutorials, labs, quizzes & notes" } satisfies LabelData }, { x: ox, y: GRID_Y + py - 56 }));
      practice.forEach((p, j) => out.push(child({ ...p, id: k(p.id) }, pos(p.id, (j % COLS) * COL, py + Math.floor(j / COLS) * 280))));
    }
    return out;
  }, [mods, origin, slug, allQuizzes, allNotes, positions, progress]);

  const [nodes, setNodes] = useState<Node[]>(computed);
  useEffect(() => {
    setNodes((prev) => computed.map((n) => ({ ...n, selected: n.selectable ? prev.find((p) => p.id === n.id)?.selected : false })));
  }, [computed]);
  const onNodesChange = useCallback((c: NodeChange[]) => setNodes((ns) => applyNodeChanges(c, ns)), []);

  // Edges only for the open module; the others are folded away.
  const edges = useMemo<Edge[]>(() => {
    const m = mods.find((x) => x.slug === slug);
    if (!m) return [];
    const k = (id: string) => `${slug}|${id}`;
    const has = (id: string) => m.items.some((i) => i.id === id);
    const lectures = m.items.filter((i) => i.kind === "lecture");
    const e: Edge[] = [];
    lectures.forEach((l, i) => {
      const next = lectures[i + 1];
      if (next && i % COLS !== COLS - 1) e.push({ id: `seq:${l.id}`, source: k(`item:${l.id}`), target: k(`item:${next.id}`), className: "edge-seq", sourceHandle: "r", targetHandle: "l" });
    });
    m.items
      .filter((i) => i.kind === "exam")
      .forEach((x) => x.covers.forEach((c) => has(c) && e.push({ id: `ex:${x.id}:${c}`, source: k(`item:${x.id}`), target: k(`item:${c}`), sourceHandle: "t", targetHandle: "b" })));
    allQuizzes
      .filter((q) => q.slug === slug)
      .forEach((q) =>
        [...new Set(q.questions.map((x) => x.lectureId))].forEach(
          (c) => has(c) && e.push({ id: `qz:${q.id}:${c}`, source: k(`quiz:${q.id}`), target: k(`item:${c}`), className: "edge-quiz", sourceHandle: "t", targetHandle: "b" }),
        ),
      );
    allNotes
      .filter((n) => n.slug === slug)
      .forEach((n) => has(n.lectureId) && e.push({ id: `nt:${n.id}`, source: k(`note:${n.id}`), target: k(`item:${n.lectureId}`), className: "edge-note", sourceHandle: "t", targetHandle: "b" }));
    return e.map((x) => {
      const lit = hover && (x.source === hover || x.target === hover);
      return {
        ...x,
        animated: false,
        style: hover ? { opacity: lit ? 1 : 0.18, stroke: lit ? "var(--accent)" : undefined, strokeWidth: lit ? 1.6 : undefined, transition: "opacity 150ms" } : { transition: "opacity 150ms" },
        zIndex: lit ? 1 : 0,
      };
    });
  }, [mods, slug, allQuizzes, allNotes, hover]);

  /** Glide the camera to a module: its full width in view, title card at the top. */
  const focus = useCallback(
    (s: string, duration: number) => {
      const box = wrap.current?.getBoundingClientRect();
      if (!box || origin[s] === undefined) return;
      const pad = 56;
      const zoom = Math.max(0.35, Math.min(1, (box.width - 2 * pad) / REGION_W));
      const x = pad + Math.max(0, (box.width - 2 * pad - REGION_W * zoom) / 2) - origin[s] * zoom;
      flow.setViewport({ x, y: TOP, zoom }, { duration });
    },
    [flow, origin],
  );

  /** Zoom out until every module fits below the overview bar. */
  const showAll = useCallback(() => {
    const box = wrap.current?.getBoundingClientRect();
    if (!box) return;
    const b = flow.getNodesBounds(flow.getNodes().filter((n) => !n.className?.includes("ws-tuck")));
    const pad = 48;
    const zoom = Math.max(0.15, Math.min(1, (box.width - 2 * pad) / b.width, (box.height - TOP - 90) / b.height));
    flow.setViewport({ x: (box.width - b.width * zoom) / 2 - b.x * zoom, y: TOP - b.y * zoom, zoom }, { duration: 450 });
  }, [flow]);

  // Switching modules: fold the old one, drop the new one open, and pan across.
  const focused = useRef<string | null>(null);
  useEffect(() => {
    if (!mods.length || origin[slug] === undefined || focused.current === slug) return;
    const first = focused.current === null;
    focused.current = slug;
    if (first) {
      requestAnimationFrame(() => focus(slug, 0));
      return;
    }
    setSettling(true);
    focus(slug, 750);
    const t = setTimeout(() => setSettling(false), 700);
    return () => clearTimeout(t);
  }, [mods.length, origin, slug, focus]);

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
    <div ref={wrap} className={clsx("relative h-full w-full", settling && "ws-settling")}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onNodeDragStop={(_, n) => {
          const s = n.id.split("|")[0];
          useStudy.getState().setPosition(n.id, { x: n.position.x - origin[s], y: n.position.y - GRID_Y });
        }}
        onNodesDelete={onNodesDelete}
        onBeforeDelete={async ({ nodes }) => ({ nodes: nodes.filter((n) => n.type === "quiz" || n.type === "note"), edges: [] })}
        onNodeMouseEnter={(_, n) => setHover(n.id)}
        onNodeMouseLeave={() => setHover(null)}
        onNodeClick={(_, n) => {
          if (n.type === "module") {
            const s = (n.data as ModuleNodeData).mod.slug;
            if (s === slug) focus(s, 400);
            else router.push(`/m/${s}`);
          }
        }}
        onNodeDoubleClick={(_, n) => {
          if (n.type === "lecture" || n.type === "exam") router.push(itemHref((n.data as LectureData).slug, (n.data as LectureData).item));
          if (n.type === "quiz") router.push(`/m/${(n.data as QuizData).slug}/quiz/${(n.data as QuizData).quiz.id}`);
        }}
        minZoom={0.15}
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
        <button className="icon-btn press" onClick={() => focus(slug, 300)} aria-label="Back to this module" title="Back to this module">
          <Maximize size={14} />
        </button>
        <button className="icon-btn press" onClick={showAll} aria-label="See every module" title="See every module">
          <LayoutGrid size={14} />
        </button>
        <div className="mx-1 h-5 w-px bg-line" />
        <button
          className="btn btn-ghost press"
          onClick={() => {
            const prev = useStudy.getState().positions;
            useStudy.getState().resetPositions(Object.keys(prev).filter((key) => key.startsWith(`${slug}|`)));
            toast("Tidied this module", { action: { label: "Undo", onClick: () => useStudy.getState().set({ positions: prev }) } });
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

/* ─── Overview bar ───────────────────────────────────────────────── */

function Overview({ slug }: { slug: string }) {
  const { mod, lectures } = useModule();
  const progress = useStudy((s) => s.progress);
  const allQuizzes = useStudy((s) => s.quizzes);

  const stats = useMemo(() => {
    let seen = 0, total = 0, secs = 0;
    lectures.forEach((l) => {
      const p = progress[progressKey(slug, l.id)]?.pages ?? {};
      seen += Object.values(p).filter((v) => v >= SEEN_SECS).length;
      total += l.pageCount;
      secs += Object.values(p).reduce((a, b) => a + b, 0);
    });
    let answered = 0, correct = 0;
    allQuizzes.filter((q) => q.slug === slug).forEach((q) => {
      const rs = q.attempts.at(-1)?.responses.filter((r) => r?.verdict) ?? [];
      answered += rs.length;
      correct += rs.reduce((s, r) => s + (r.verdict === "correct" ? 1 : r.verdict === "partial" ? 0.5 : 0), 0);
    });
    return { seen, total, secs, answered, acc: answered ? correct / answered : null };
  }, [lectures, progress, allQuizzes, slug]);

  const hour = new Date().getHours();
  const greet = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  return (
    <motion.div
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0, transition: { duration: 0.28, ease: [0.16, 1, 0.3, 1] } }}
      className="pointer-events-none absolute inset-x-5 top-4 z-10 flex"
    >
      <div className="pointer-events-auto card flex min-w-0 max-w-full items-center gap-4 bg-surface/92 py-2 pl-4 pr-2 shadow-[var(--shadow-2)] backdrop-blur">
        <div className="flex min-w-0 items-baseline gap-1 whitespace-nowrap text-[13.5px] font-medium tracking-[-0.015em]">
          <span className="shrink-0">{greet}.</span>
          <span className="min-w-0 truncate text-muted">Here&apos;s where you are in</span>
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={mod?.slug}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0, transition: { duration: 0.22, ease: [0.16, 1, 0.3, 1] } }}
              exit={{ opacity: 0, y: -6, transition: { duration: 0.12 } }}
              className="shrink-0"
            >
              {mod?.title}
            </motion.span>
          </AnimatePresence>
        </div>
        <div className="flex shrink-0 items-center gap-px rounded-[10px] bg-sunken p-0.5">
          <Stat label="slides seen" value={`${stats.seen}`} unit={`/${stats.total}`} />
          <Stat label="on slides" value={fmtSecs(stats.secs)} />
          <Stat label="answered" value={`${stats.answered}`} />
          <Stat label="accuracy" value={stats.acc === null ? "–" : `${Math.round(stats.acc * 100)}%`} />
        </div>
      </div>
    </motion.div>
  );
}

function Stat({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div className="flex items-baseline gap-1 rounded-[8px] bg-surface px-2.5 py-1">
      <span className="num text-[13px] font-medium tracking-[-0.02em]">{value}</span>
      {unit && <span className="num -ml-0.5 text-[11px] text-faint">{unit}</span>}
      <span className="text-[11px] text-muted">{label}</span>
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

const ModuleNode = memo(function ModuleNode({ data }: NodeProps<Node<ModuleNodeData>>) {
  const { mod, open } = data;
  const progress = useStudy((s) => s.progress);
  const lectures = mod.items.filter((i) => i.kind === "lecture");
  const practice = mod.items.length - lectures.length;
  // One bar per lecture: how much of its deck you've seen.
  const bars = Object.fromEntries(
    lectures.map((l, i) => {
      const p = progress[progressKey(mod.slug, l.id)]?.pages ?? {};
      const seen = Object.values(p).filter((v) => v >= SEEN_SECS).length;
      return [i + 1, l.pageCount ? (seen / l.pageCount) * 100 : 0];
    }),
  );
  return (
    <div
      className={clsx("node-card card cursor-pointer overflow-hidden p-4", !open && "hover:border-line-2")}
      style={{ width: open ? REGION_W : CARD_W, transition: `width 520ms ${EASE}, border-color 150ms` }}
    >
      <div className="flex items-start gap-6">
        <div className="min-w-0 flex-1">
          <div className="label flex items-center gap-2">
            {mod.code} · {mod.term}
            {open && <span className="inline-flex items-center gap-1 text-accent"><span className="size-1.5 rounded-full bg-accent" /> Open</span>}
          </div>
          <div className={clsx("mt-1.5 font-medium leading-tight tracking-[-0.025em] transition-[font-size] duration-300", open ? "text-[22px]" : "text-[16px]")}>{mod.title}</div>
          <div className="mt-1 truncate text-[12px] text-muted">
            {open ? [mod.lecturer, mod.assessment].filter(Boolean).join(" · ") : `${lectures.length} lectures${practice ? ` · ${practice} practice` : ""}`}
          </div>
        </div>
        {!open && <ArrowUpRight size={15} className="mt-0.5 shrink-0 text-faint" />}
      </div>
      <div className="mt-3.5 flex gap-[3px]" title="Slides seen, one bar per lecture">
        {lectures.map((l, i) => (
          <span key={l.id} className="h-1.5 flex-1 overflow-hidden rounded-full bg-line-2">
            <span className="block h-full rounded-full bg-ink-2" style={{ width: `${bars[i + 1]}%` }} />
          </span>
        ))}
      </div>
    </div>
  );
});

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
  const { item, slug, items } = data;
  const router = useRouter();
  const get = (id: string) => items.find((i) => i.id === id);
  const shown = item.covers.slice(0, 6);
  return (
    <div className="node-card card w-[280px] p-4" style={{ width: CARD_W }}>
      <Handles />
      <div className="flex items-center justify-between">
        <span className="label">{itemLabel(item)}</span>
        <span className="font-mono text-[10.5px] text-faint">{item.pageCount ? `${item.pageCount}p` : "Notes"}</span>
      </div>
      <div className="mt-2 text-[15px] font-medium tracking-[-0.02em]">{item.title}</div>
      {item.tags.length > 0 && <div className="mt-1 truncate text-[11.5px] text-muted">{item.tags.join(" · ")}</div>}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {item.covers.length > shown.length && <span className="order-last font-mono text-[10.5px] leading-[22px] text-faint">+{item.covers.length - shown.length}</span>}
        {shown.map((c) => {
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
  const { quiz, slug, items } = data;
  const router = useRouter();
  const item = (id: string) => items.find((i) => i.id === id);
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
  const { note, slug, items } = data;
  const router = useRouter();
  const item = (id: string) => items.find((i) => i.id === id);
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

const nodeTypes = { module: ModuleNode, lecture: LectureNode, exam: ExamNode, quiz: QuizNode, note: NoteNode, label: LabelNode };
