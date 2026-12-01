export type ItemKind = "lecture" | "exam";

export interface Item {
  id: string;
  kind: ItemKind;
  name: string;
  title: string;
  number: number;
  /** Compact code like "L05", "W01a", "T8" or "Lab3". */
  short?: string;
  /** Longer label like "Lecture 05", "Week 01a" or "Sample exam". */
  label?: string;
  pdf: string | null;
  pageCount: number;
  tags: string[];
  covers: string[];
  objectives: string[];
  uploaded?: boolean;
}

export interface ModuleData {
  slug: string;
  code: string;
  title: string;
  term: string;
  lecturer: string;
  assessment: string;
  items: Item[];
}

export interface Question {
  kind: "mcq" | "short";
  prompt: string;
  options?: string[];
  answerIndex?: number;
  modelAnswer: string;
  lectureId: string;
  page?: number;
}

export type Confidence = 0 | 1 | 2 | 3; // guessing, unsure, fairly sure, certain
export type Verdict = "correct" | "partial" | "incorrect";

export interface GradeReview {
  summary: string;
  gotRight: string;
  gap: string;
  fix: string;
}

export interface Response {
  answer: string;
  choice?: number;
  thinking: string;
  confidence: Confidence | null;
  verdict?: Verdict;
  feedback?: string; // older grades: one paragraph
  review?: GradeReview; // newer grades: split into parts
  misconception?: string;
  gradedBy?: "auto" | "claude" | "self";
}

export interface Attempt {
  at: number;
  responses: Response[];
  done: boolean;
}

export interface Quiz {
  id: string;
  slug: string;
  title: string;
  summary: string;
  questions: Question[];
  createdAt: number;
  attempts: Attempt[];
}

export interface Note {
  id: string;
  slug: string;
  title: string;
  markdown: string;
  lectureId: string;
  page?: number;
  createdAt: number;
}

export interface ChatAction {
  kind: "open_page" | "create_quiz" | "create_note";
  [k: string]: unknown;
}

export interface ChatMsg {
  id: string;
  role: "user" | "assistant";
  text: string;
  actions?: ChatAction[];
  quote?: string;
  quoteFrom?: string;
  where?: string;
  error?: string;
}

export interface BlurtGap {
  kind: "missing" | "mixed_up" | "vague";
  yourWords: string;
  gap: string;
  fix: string;
  lectureId: string;
  page: number;
}

export interface BlurtFeedback {
  solid: string[];
  gaps: BlurtGap[];
  next: string;
}

/** Everything you wrote down from memory about a topic, and what Claude found missing. */
export interface Blurt {
  id: string;
  slug: string;
  topic: string;
  lectureIds: string[];
  text: string;
  createdAt: number;
  feedback?: BlurtFeedback;
}
