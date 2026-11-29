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

export function ModuleProvider({ slug, children }: { slug: string; children: React.ReactNode }) {
  const [mod, setMod] = useState<ModuleData | null>(null);
  const uploads = useStudy((s) => s.uploads[slug]);
  useEffect(() => {
    fetch(`/modules/${slug}/module.json`).then((r) => r.json()).then(setMod).catch(() => setMod(null));
  }, [slug]);

  const value = useMemo<Ctx>(() => {
    const items = [...(mod?.items ?? []), ...(uploads ?? [])];
    return {
      mod: mod ? { ...mod, items } : null,
      items,
      lectures: items.filter((i) => i.kind === "lecture"),
      exams: items.filter((i) => i.kind === "exam"),
      item: (id) => items.find((i) => i.id === id),
    };
  }, [mod, uploads]);

  return <ModuleCtx.Provider value={value}>{children}</ModuleCtx.Provider>;
}

export const useModule = () => useContext(ModuleCtx);
