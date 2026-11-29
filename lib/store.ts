"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Attempt, ChatMsg, Item, Note, Quiz } from "./types";

type Progress = { pages: Record<number, number>; last: number; at?: number };

interface StudyState {
  theme: "system" | "light" | "dark";
  sidebarCollapsed: boolean;
  claudeOpen: boolean;
  claudeWidth: number; // px, dragged from the panel's left edge
  progress: Record<string, Progress>; // key: slug/itemId
  quizzes: Quiz[];
  notes: Note[];
  positions: Record<string, { x: number; y: number }>;
  chats: Record<string, { sessionId?: string; messages: ChatMsg[] }>;
  uploads: Record<string, Item[]>;

  set: (p: Partial<StudyState>) => void;
  tick: (key: string, page: number, secs: number) => void;
  setLast: (key: string, page: number) => void;
  addQuiz: (q: Quiz) => void;
  removeQuiz: (id: string) => void;
  restoreQuiz: (q: Quiz) => void;
  saveAttempt: (quizId: string, a: Attempt, index: number) => void;
  addNote: (n: Note) => void;
  removeNote: (id: string) => void;
  setPosition: (id: string, pos: { x: number; y: number }) => void;
  resetPositions: (ids: string[]) => void;
  pushMsg: (slug: string, m: ChatMsg) => void;
  patchMsg: (slug: string, id: string, f: (m: ChatMsg) => ChatMsg) => void;
  setSession: (slug: string, sessionId?: string) => void;
  newChat: (slug: string) => void;
  addUpload: (slug: string, item: Item) => void;
}

export const useStudy = create<StudyState>()(
  persist(
    (set) => ({
      theme: "system",
      sidebarCollapsed: false,
      claudeOpen: true,
      claudeWidth: 400,
      progress: {},
      quizzes: [],
      notes: [],
      positions: {},
      chats: {},
      uploads: {},

      set: (p) => set(p),
      tick: (key, page, secs) =>
        set((s) => {
          const cur = s.progress[key] ?? { pages: {}, last: page };
          return {
            progress: {
              ...s.progress,
              [key]: { last: page, at: Date.now(), pages: { ...cur.pages, [page]: (cur.pages[page] ?? 0) + secs } },
            },
          };
        }),
      setLast: (key, page) =>
        set((s) => ({ progress: { ...s.progress, [key]: { pages: s.progress[key]?.pages ?? {}, last: page, at: Date.now() } } })),
      addQuiz: (q) => set((s) => ({ quizzes: [...s.quizzes.filter((x) => x.id !== q.id), q] })),
      removeQuiz: (id) => set((s) => ({ quizzes: s.quizzes.filter((q) => q.id !== id) })),
      restoreQuiz: (q) => set((s) => ({ quizzes: [...s.quizzes, q] })),
      saveAttempt: (quizId, a, index) =>
        set((s) => ({
          quizzes: s.quizzes.map((q) => {
            if (q.id !== quizId) return q;
            const attempts = [...q.attempts];
            attempts[index] = a;
            return { ...q, attempts };
          }),
        })),
      addNote: (n) => set((s) => ({ notes: [...s.notes.filter((x) => x.id !== n.id), n] })),
      removeNote: (id) => set((s) => ({ notes: s.notes.filter((n) => n.id !== id) })),
      setPosition: (id, pos) => set((s) => ({ positions: { ...s.positions, [id]: pos } })),
      resetPositions: (ids) =>
        set((s) => {
          const positions = { ...s.positions };
          ids.forEach((i) => delete positions[i]);
          return { positions };
        }),
      pushMsg: (slug, m) =>
        set((s) => {
          const c = s.chats[slug] ?? { messages: [] };
          return { chats: { ...s.chats, [slug]: { ...c, messages: [...c.messages, m] } } };
        }),
      patchMsg: (slug, id, f) =>
        set((s) => {
          const c = s.chats[slug];
          if (!c) return {};
          return { chats: { ...s.chats, [slug]: { ...c, messages: c.messages.map((m) => (m.id === id ? f(m) : m)) } } };
        }),
      setSession: (slug, sessionId) =>
        set((s) => ({ chats: { ...s.chats, [slug]: { messages: s.chats[slug]?.messages ?? [], sessionId } } })),
      newChat: (slug) => set((s) => ({ chats: { ...s.chats, [slug]: { messages: [] } } })),
      addUpload: (slug, item) => set((s) => ({ uploads: { ...s.uploads, [slug]: [...(s.uploads[slug] ?? []), item] } })),
    }),
    { name: "study-v1", version: 1 },
  ),
);

/** What's on screen right now. Not persisted; Claude reads it with every message. */
interface ViewState {
  screen: "workspace" | "lecture" | "exam" | "quiz";
  itemId?: string;
  page?: number;
  mode?: "slides" | "split" | "notes";
  quizId?: string;
  quizIndex?: number;
  selection?: string;
  set: (p: Partial<Omit<ViewState, "set">>) => void;
}
export const useView = create<ViewState>()((set) => ({ screen: "workspace", set: (p) => set(p) }));

/** Composer bridge: anything can drop a prompt into the Claude panel. */
interface ComposerState {
  draft: string;
  quote?: string;
  quoteFrom?: string; // where the highlighted text came from, e.g. "L03 p.12"
  autoSend?: string;
  set: (p: Partial<Omit<ComposerState, "set">>) => void;
}
export const useComposer = create<ComposerState>()((set) => ({ draft: "", set: (p) => set(p) }));

export const progressKey = (slug: string, id: string) => `${slug}/${id}`;
