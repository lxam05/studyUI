"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Attempt, Blurt, ChatMsg, Item, Note, Quiz } from "./types";

type Progress = { pages: Record<number, number>; last: number; at?: number };
type Chat = { sessionId?: string; messages: ChatMsg[] };
/** A chat you've moved away from. `at` is when its last message was sent. */
export type SavedChat = Chat & { id: string; at: number };
const HISTORY_LIMIT = 40;

/** Local calendar day, e.g. "2026-11-30". Study time is logged per day for the dashboard. */
export const dayKey = (t: number | Date = Date.now()) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
/** Seconds on each page, per item, per day: log[day][slug/itemId][page]. */
export type DayLog = Record<string, Record<string, Record<number, number>>>;
/** A finished pomodoro focus session. */
export type FocusSession = { at: number; mins: number };
/** Seconds the focus timer ran, per module, per day: study[day][slug]. This is "time studied". */
export type StudyLog = Record<string, Record<string, number>>;

/** Keep the chat you're leaving, newest first, unless it's empty. */
const archive = (history: SavedChat[] = [], chat?: Chat): SavedChat[] =>
  chat?.messages.length ? [{ ...chat, id: crypto.randomUUID(), at: Date.now() }, ...history].slice(0, HISTORY_LIMIT) : history;

interface StudyState {
  theme: "system" | "light" | "dark";
  sidebarCollapsed: boolean;
  claudeOpen: boolean;
  claudeWidth: number; // px, dragged from the panel's left edge
  progress: Record<string, Progress>; // key: slug/itemId
  quizzes: Quiz[];
  notes: Note[];
  blurts?: Blurt[];
  positions: Record<string, { x: number; y: number }>; // key: slug|nodeId, relative to the module's lecture grid
  chats: Record<string, Chat>; // the open chat per module
  chatHistory: Record<string, SavedChat[]>;
  uploads: Record<string, Item[]>;
  log: DayLog;
  focus: FocusSession[];
  study: StudyLog;
  lastModule?: string; // the module the sidebar keeps open on pages that aren't in one
  moduleOpen?: Record<string, boolean>; // sidebar modules you've expanded or collapsed by hand

  set: (p: Partial<StudyState>) => void;
  tick: (key: string, page: number, secs: number) => void;
  setLast: (key: string, page: number) => void;
  addQuiz: (q: Quiz) => void;
  removeQuiz: (id: string) => void;
  restoreQuiz: (q: Quiz) => void;
  saveAttempt: (quizId: string, a: Attempt, index: number) => void;
  addNote: (n: Note) => void;
  saveBlurt: (b: Blurt) => void;
  removeBlurt: (id: string) => void;
  removeNote: (id: string) => void;
  setPosition: (id: string, pos: { x: number; y: number }) => void;
  resetPositions: (ids: string[]) => void;
  pushMsg: (slug: string, m: ChatMsg) => void;
  patchMsg: (slug: string, id: string, f: (m: ChatMsg) => ChatMsg) => void;
  setSession: (slug: string, sessionId?: string) => void;
  newChat: (slug: string) => void;
  openChat: (slug: string, id: string) => void;
  deleteChat: (slug: string, id: string) => void;
  addUpload: (slug: string, item: Item) => void;
  addFocus: (f: FocusSession) => void;
  /** Credit focus-timer time between two timestamps to a module, split at midnight. */
  addStudy: (slug: string, from: number, to: number) => void;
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
      chatHistory: {},
      uploads: {},
      log: {},
      focus: [],
      study: {},

      set: (p) => set(p),
      tick: (key, page, secs) =>
        set((s) => {
          const cur = s.progress[key] ?? { pages: {}, last: page };
          const d = dayKey();
          const day = s.log[d] ?? {};
          const pages = day[key] ?? {};
          return {
            log: { ...s.log, [d]: { ...day, [key]: { ...pages, [page]: (pages[page] ?? 0) + secs } } },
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
      saveBlurt: (b) => set((s) => ({ blurts: [...(s.blurts ?? []).filter((x) => x.id !== b.id), b].slice(-60) })),
      removeBlurt: (id) => set((s) => ({ blurts: (s.blurts ?? []).filter((b) => b.id !== id) })),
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
      newChat: (slug) =>
        set((s) => ({
          chats: { ...s.chats, [slug]: { messages: [] } },
          chatHistory: { ...s.chatHistory, [slug]: archive(s.chatHistory[slug], s.chats[slug]) },
        })),
      openChat: (slug, id) =>
        set((s) => {
          const history = s.chatHistory[slug] ?? [];
          const pick = history.find((c) => c.id === id);
          if (!pick) return {};
          const rest = archive(history.filter((c) => c.id !== id), s.chats[slug]);
          return { chats: { ...s.chats, [slug]: { sessionId: pick.sessionId, messages: pick.messages } }, chatHistory: { ...s.chatHistory, [slug]: rest } };
        }),
      deleteChat: (slug, id) =>
        set((s) => ({ chatHistory: { ...s.chatHistory, [slug]: (s.chatHistory[slug] ?? []).filter((c) => c.id !== id) } })),
      addUpload: (slug, item) => set((s) => ({ uploads: { ...s.uploads, [slug]: [...(s.uploads[slug] ?? []), item] } })),
      addFocus: (f) => set((s) => ({ focus: [...(s.focus ?? []), f] })),
      addStudy: (slug, from, to) =>
        set((s) => {
          if (to <= from) return {};
          const study = { ...(s.study ?? {}) };
          let t = from;
          while (t < to) {
            const midnight = new Date(t);
            midnight.setHours(24, 0, 0, 0);
            const end = Math.min(to, midnight.getTime());
            const d = dayKey(t);
            const day = { ...(study[d] ?? {}) };
            day[slug] = (day[slug] ?? 0) + (end - t) / 1000;
            study[d] = day;
            t = end;
          }
          return { study };
        }),
    }),
    {
      name: "study-v1",
      version: 4,
      // v2: every module shares one workspace, so card positions are keyed by module.
      // v3: study time is logged per day. Time from before then has no dates, so it
      //     lands on the day each lecture was last opened.
      // v4: time studied comes from the focus timer, not time on slides. Days logged
      //     before then keep their slide time so the history isn't wiped.
      migrate: (old, version) => {
        const st = old as Partial<StudyState>;
        if (version < 2 && st.positions)
          st.positions = Object.fromEntries(Object.entries(st.positions).map(([k, v]) => [`infosec|${k}`, v]));
        if (version < 3) {
          const log: DayLog = {};
          for (const [key, p] of Object.entries(st.progress ?? {})) {
            if (!p.at || !Object.keys(p.pages).length) continue;
            const d = dayKey(p.at);
            (log[d] ??= {})[key] = { ...p.pages };
          }
          st.log = log;
          st.focus = [];
        }
        if (version < 4) {
          const study: StudyLog = {};
          for (const [d, items] of Object.entries(st.log ?? {}))
            for (const [key, pages] of Object.entries(items)) {
              const slug = key.split("/")[0];
              const secs = Object.values(pages).reduce((a, b) => a + b, 0);
              if (secs > 0) (study[d] ??= {})[slug] = (study[d][slug] ?? 0) + secs;
            }
          st.study = study;
        }
        return st as StudyState;
      },
    },
  ),
);

/** What's on screen right now. Not persisted; Claude reads it with every message. */
interface ViewState {
  screen: "workspace" | "lecture" | "exam" | "quiz" | "blurt";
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
