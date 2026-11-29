"use client";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useStudy } from "@/lib/store";
import type { Item, ModuleData } from "@/lib/types";

interface Ctx {
  mod: ModuleData | null;
  items: Item[];
  lectures: Item[];
  exams: Item[];
  item: (id?: string) => Item | undefined;
}
const ModuleCtx = createContext<Ctx>({ mod: null, items: [], lectures: [], exams: [], item: () => undefined });
/** Every module, in sidebar order, with this browser's uploads merged in. */
const ModulesCtx = createContext<ModuleData[]>([]);

export function ModuleProvider({ slug, children }: { slug: string; children: React.ReactNode }) {
  const [mods, setMods] = useState<ModuleData[]>([]);
  const uploads = useStudy((s) => s.uploads);

  // Loaded once: the shell stays mounted while you move between modules.
  useEffect(() => {
    fetch("/modules/index.json")
      .then((r) => r.json())
      .then((idx: { slug: string }[]) => Promise.all(idx.map((m) => fetch(`/modules/${m.slug}/module.json`).then((r) => r.json()))))
      .then(setMods)
      .catch(() => setMods([]));
  }, []);

  const all = useMemo(() => mods.map((m) => ({ ...m, items: [...m.items, ...(uploads[m.slug] ?? [])] })), [mods, uploads]);

  const value = useMemo<Ctx>(() => {
    const mod = all.find((m) => m.slug === slug) ?? null;
    const items = mod?.items ?? [];
    return {
      mod,
      items,
      lectures: items.filter((i) => i.kind === "lecture"),
      exams: items.filter((i) => i.kind === "exam"),
      item: (id) => items.find((i) => i.id === id),
    };
  }, [all, slug]);

  return (
    <ModulesCtx.Provider value={all}>
      <ModuleCtx.Provider value={value}>{children}</ModuleCtx.Provider>
    </ModulesCtx.Provider>
  );
}

export const useModule = () => useContext(ModuleCtx);
export const useModules = () => useContext(ModulesCtx);
