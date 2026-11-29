"use client";
import { idbGet } from "./idb";
import type { Item } from "./types";

/** A page counts as seen after this much dwell time, so scrolling past doesn't. */
export const SEEN_SECS = 3;

const pageCache = new Map<string, Promise<string[]>>();
const noteCache = new Map<string, Promise<string>>();

export function getPages(slug: string, item: Item): Promise<string[]> {
  const key = `${slug}/${item.id}`;
  if (!pageCache.has(key)) {
    const p = item.uploaded
      ? idbGet<string[]>(`pages:${key}`).then((x) => x ?? [])
      : item.pageCount
        ? fetch(`/modules/${slug}/pages/${item.id}.json`).then((r) => (r.ok ? r.json() : []))
        : Promise.resolve([]);
    pageCache.set(key, p);
  }
  return pageCache.get(key)!;
}

export function getNotes(slug: string, item: Item): Promise<string> {
  const key = `${slug}/${item.id}`;
  if (!noteCache.has(key)) {
    const p = item.uploaded
      ? Promise.resolve("")
      : fetch(`/modules/${slug}/notes/${item.id}.md`).then((r) => (r.ok ? r.text() : ""));
    noteCache.set(key, p);
  }
  return noteCache.get(key)!;
}

export async function pdfSource(slug: string, item: Item): Promise<string | null> {
  if (item.uploaded) {
    const blob = await idbGet<Blob>(`pdf:${slug}/${item.id}`);
    return blob ? URL.createObjectURL(blob) : null;
  }
  return item.pdf ? `/modules/${slug}/pdfs/${encodeURIComponent(item.pdf)}` : null;
}

export const itemHref = (slug: string, item: Pick<Item, "id" | "kind">, page?: number) =>
  `/m/${slug}/${item.kind === "exam" ? "exam" : "lecture"}/${item.id}${page ? `?page=${page}` : ""}`;

export const itemLabel = (item: Pick<Item, "kind" | "number" | "uploaded" | "label">) =>
  item.uploaded ? "Upload" : item.label ?? (item.kind === "exam" ? `Tutorial ${item.number}` : `Lecture ${String(item.number).padStart(2, "0")}`);

export const itemShort = (item: Pick<Item, "kind" | "number" | "short">) =>
  item.short ?? (item.kind === "exam" ? `T${item.number}` : `L${String(item.number).padStart(2, "0")}`);
