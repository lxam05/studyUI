"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useRef } from "react";
import { LayoutDashboard, LayoutGrid, Moon, PanelLeft, Search, Sun, Upload, Monitor } from "lucide-react";
import { HugeiconsIcon } from "@hugeicons/react";
import { CheckListIcon, DashboardSquare01Icon, GridViewIcon, PencilEdit02Icon } from "@hugeicons/core-free-icons";
import BranchedMenu, { type BranchedMenuChild, type BranchedMenuItem } from "./branched-menu";
import clsx from "clsx";
import { toast } from "sonner";
import { useModule, useModules } from "./module-context";
import { StudyLogo } from "./icons";
import { DOCK_ID, PomodoroToggle, usePomo } from "./pomodoro";
import { TodoToggle } from "./todo";
import { SEEN_SECS, itemHref, itemShort } from "@/lib/content";
import { progressKey, useStudy } from "@/lib/store";
import { idbPut } from "@/lib/idb";
import type { Item, ModuleData } from "@/lib/types";

export function Sidebar({ slug }: { slug: string }) {
  const { lectures } = useModule();
  const mods = useModules();
  const path = usePathname();
  const router = useRouter();
  const collapsed = useStudy((s) => s.sidebarCollapsed);
  const progress = useStudy((s) => s.progress);
  const allQuizzes = useStudy((s) => s.quizzes);
  const theme = useStudy((s) => s.theme);
  const timerDocked = usePomo((s) => s.docked && s.visible);
  const dockHover = usePomo((s) => s.dockHover);
  const fileRef = useRef<HTMLInputElement>(null);

  const pct = (mSlug: string, it: Item) => {
    if (!it.pageCount) return null;
    const p = progress[progressKey(mSlug, it.id)]?.pages ?? {};
    return Object.values(p).filter((v) => v >= SEEN_SECS).length / it.pageCount;
  };

  // Share of a whole module's slides you've seen.
  const modulePct = (m: ModuleData) => {
    let seen = 0, total = 0;
    for (const it of m.items) {
      if (it.kind !== "lecture" || !it.pageCount) continue;
      total += it.pageCount;
      seen += Object.values(progress[progressKey(m.slug, it.id)]?.pages ?? {}).filter((v) => v >= SEEN_SECS).length;
    }
    return total ? seen / total : 0;
  };

  const moduleOpen = useStudy((s) => s.moduleOpen) ?? {};
  // One module open at a time: opening one folds the rest.
  const toggleModule = (m: string, open: boolean) =>
    useStudy.getState().set({
      moduleOpen: open
        ? Object.fromEntries(mods.map((x) => [x.slug, x.slug === m]))
        : { ...(useStudy.getState().moduleOpen ?? {}), [m]: false },
    });

  // Everything listed under a module, so the same list works for any module, open or not.
  const moduleLinks = (m: ModuleData) => {
    const rows: { group: "Lectures" | "Practice"; href: string; title: string; icon: BranchedMenuChild["icon"]; active: boolean; pct: number | null }[] = [];
    for (const l of m.items.filter((i) => i.kind === "lecture")) {
      const href = itemHref(m.slug, l);
      rows.push({ group: "Lectures", href, title: l.title, active: path === href.split("?")[0], pct: pct(m.slug, l),
        icon: <span className="grid w-4 place-items-center font-mono text-[10px] text-faint">{itemShort(l).replace(/^[LW]/, "")}</span> });
    }
    rows.push({ group: "Practice", href: `/m/${m.slug}/blurt`, title: "Blurt what you know", active: path === `/m/${m.slug}/blurt`, pct: null, icon: PencilEdit02Icon });
    for (const e of m.items.filter((i) => i.kind === "exam")) {
      const href = itemHref(m.slug, e);
      rows.push({ group: "Practice", href, title: e.title, active: path === href, pct: null,
        icon: <span className="grid w-4 place-items-center font-mono text-[9px] text-faint">{itemShort(e).slice(0, 4)}</span> });
    }
    allQuizzes
      .filter((q) => q.slug === m.slug)
      .slice(-6)
      .reverse()
      .forEach((q) => {
        const href = `/m/${m.slug}/quiz/${q.id}`;
        rows.push({ group: "Practice", href, title: q.title, active: path === href, pct: null, icon: CheckListIcon });
      });
    return rows;
  };

  async function onUpload(file: File) {
    const id = "u" + Date.now().toString(36);
    const t = toast.loading(`Reading ${file.name}…`);
    try {
      const pdfjs = await import("pdfjs-dist");
      pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
      const buf = await file.arrayBuffer();
      const doc = await pdfjs.getDocument({ data: buf.slice(0) }).promise;
      const pages: string[] = [];
      for (let i = 1; i <= doc.numPages; i++) {
        const tc = await (await doc.getPage(i)).getTextContent();
        pages.push(tc.items.map((x) => ("str" in x ? x.str + (x.hasEOL ? "\n" : " ") : "")).join("").trim());
      }
      await idbPut(`pdf:${slug}/${id}`, new Blob([buf], { type: "application/pdf" }));
      await idbPut(`pages:${slug}/${id}`, pages);
      const number = Math.max(0, ...lectures.map((l) => l.number)) + 1;
      const item: Item = {
        id, kind: "lecture", name: file.name, title: file.name.replace(/\.pdf$/i, "").replace(/[-_]+/g, " "),
        number, pdf: file.name, pageCount: doc.numPages, tags: [], covers: [], objectives: [], uploaded: true,
      };
      useStudy.getState().addUpload(slug, item);
      toast.success("Added to the module", { id: t, description: `${item.title} · ${doc.numPages} pages` });
      router.push(itemHref(slug, item));
    } catch (e) {
      toast.error("Couldn’t read that PDF", { id: t, description: String((e as Error).message) });
    }
  }

  // The menu: Dashboard on its own, then each module folding open to its overview,
  // lectures and practice. Values are the hrefs, so the active row follows the URL.
  const menuItems: BranchedMenuItem[] = [
    { value: "/m/dashboard", label: <span className="flex items-center gap-2"><HugeiconsIcon icon={DashboardSquare01Icon} size={15} strokeWidth={1.8} /> Dashboard</span> },
    ...mods.map((m): BranchedMenuItem => {
      const done = modulePct(m);
      return {
        value: m.slug,
        label: (
          <span className="flex min-w-0 items-center gap-2 pr-1">
            <span className="min-w-0 flex-1">
              <span className="block truncate leading-tight">{m.title}</span>
              <span className="block font-mono text-[9.5px] font-normal tracking-[0.04em] text-faint">{m.code}</span>
            </span>
            {done > 0 && <Ring value={done} />}
          </span>
        ),
        children: [
          { value: `/m/${m.slug}`, label: "Overview", icon: GridViewIcon },
          ...moduleLinks(m).map((l, k, all) => ({
            group: k === 0 || l.group !== all[k - 1].group ? l.group : undefined,
            value: l.href,
            label: l.title,
            title: l.title,
            icon: l.icon,
            suffix: l.pct !== null && l.pct > 0 ? <Ring value={l.pct} /> : undefined,
          })),
        ],
      };
    }),
  ];
  const openSections = mods.flatMap((m, i) => ((moduleOpen[m.slug] ?? m.slug === slug) ? [i + 1] : []));
  const allValues = menuItems.flatMap((it) => (it.children ? it.children.map((c) => c.value) : [it.value!]));
  const activeValue = allValues.find((v) => v.split("?")[0] === path) ?? "";

  if (collapsed)
    return (
      <aside className="flex w-14 shrink-0 flex-col items-center gap-2 border-r border-line bg-bg py-3">
        <button className="icon-btn press" onClick={() => useStudy.getState().set({ sidebarCollapsed: false })} aria-label="Expand sidebar">
          <PanelLeft size={16} />
        </button>
        <Link href="/m/dashboard" className={clsx("icon-btn press", path === "/m/dashboard" && "bg-sunken text-ink")} aria-label="Dashboard">
          <LayoutDashboard size={16} />
        </Link>
        <Link href={`/m/${slug}`} className={clsx("icon-btn press", path === `/m/${slug}` && "bg-sunken text-ink")} aria-label="Workspace">
          <LayoutGrid size={16} />
        </Link>
        <div className="mt-auto flex flex-col gap-1">
          <TodoToggle />
          <PomodoroToggle />
        </div>
      </aside>
    );

  return (
    <aside className="flex w-[248px] shrink-0 flex-col border-r border-line bg-bg">
      <div className="flex h-14 items-center gap-2 px-3">
        {/* The focus timer can be dragged here and snaps in place of the Study card. */}
        <div
          id={DOCK_ID}
          className={clsx(
            "relative min-w-0 flex-1 rounded-[10px] transition-shadow duration-150",
            dockHover && "bg-sunken shadow-[inset_0_0_0_1.5px_var(--line-2)]",
          )}
        >
          <Link
            href={`/m/${slug}`}
            className={clsx("press flex items-center gap-2.5 rounded-[10px] px-2 py-1.5 text-left hover:bg-sunken", (timerDocked || dockHover) && "invisible")}
            tabIndex={timerDocked ? -1 : undefined}
          >
            <StudyLogo className="size-6 shrink-0" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-medium leading-tight tracking-[-0.01em]">Study</span>
              <span className="block font-mono text-[10px] tracking-[0.04em] text-muted">{mods[0]?.term ?? "Workspace"}</span>
            </span>
          </Link>
          {dockHover && <span className="label pointer-events-none absolute inset-0 grid place-items-center">Drop to snap</span>}
        </div>
        <button className="icon-btn press" onClick={() => useStudy.getState().set({ sidebarCollapsed: true })} aria-label="Collapse sidebar">
          <PanelLeft size={15} />
        </button>
      </div>

      <div className="px-3 pb-2">
        <button
          onClick={() => window.dispatchEvent(new Event("study:search"))}
          className="press flex h-8 w-full items-center gap-2 rounded-[9px] border border-line bg-surface px-2.5 text-[12.5px] text-muted shadow-[var(--shadow-1)] hover:border-line-2"
        >
          <Search size={13} /> Search slides
          <span className="ml-auto flex gap-0.5">
            <span className="kbd">⌘</span>
            <span className="kbd">K</span>
          </span>
        </button>
      </div>

      <div className="scroll-thin flex min-h-0 flex-1 flex-col overflow-y-auto px-3 pb-4 pt-2">
        <div className="label flex items-center justify-between px-0.5 pb-1">
          Modules <span className="num">{mods.length}</span>
        </div>
        <BranchedMenu
          className="branched-menu--fill"
          items={menuItems}
          open={openSections}
          active={activeValue}
          onToggle={(i, isOpen) => {
            const m = mods[i - 1];
            if (m) toggleModule(m.slug, isOpen);
          }}
          onSelect={(value) => router.push(value)}
          color="var(--ink)"
          accentColor="var(--ink)"
          lineColor="var(--line-2)"
          width={224}
          rowHeight={32}
          indent={34}
          trunk={10}
          radius={8}
          lineWidth={1.5}
          fontSize={13}
        />
      </div>

      <div className="flex items-center gap-1 border-t border-line p-3">
        <input ref={fileRef} type="file" accept="application/pdf" hidden onChange={(e) => e.target.files?.[0] && onUpload(e.target.files[0])} />
        <button className="btn btn-ghost press flex-1 justify-start" onClick={() => fileRef.current?.click()}>
          <Upload size={14} /> Upload lecture PDF
        </button>
        <TodoToggle />
        <PomodoroToggle />
        <button
          className="icon-btn press"
          aria-label="Theme"
          title={`Theme: ${theme}`}
          onClick={() => useStudy.getState().set({ theme: theme === "system" ? "light" : theme === "light" ? "dark" : "system" })}
        >
          {theme === "light" ? <Sun size={15} /> : theme === "dark" ? <Moon size={15} /> : <Monitor size={15} />}
        </button>
      </div>
    </aside>
  );
}

function Ring({ value }: { value: number }) {
  const r = 5.5, c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 14 14" className="size-3.5 shrink-0 -rotate-90" aria-label={`${Math.round(value * 100)}% seen`}>
      <circle cx="7" cy="7" r={r} fill="none" stroke="var(--line-2)" strokeWidth="2" />
      <circle cx="7" cy="7" r={r} fill="none" stroke={value >= 0.999 ? "var(--good)" : "var(--ink-2)"} strokeWidth="2" strokeDasharray={`${c * value} ${c}`} strokeLinecap="round" />
    </svg>
  );
}
