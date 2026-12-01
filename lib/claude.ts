"use client";
import { create } from "zustand";
import type { BlurtFeedback, GradeReview } from "./types";

export const BRIDGE_URL =
  (typeof window !== "undefined" && localStorage.getItem("study-bridge-url")) || "http://127.0.0.1:4517";

type Status = "checking" | "connected" | "offline";
interface BridgeState {
  status: Status;
  model?: string;
  check: () => Promise<void>;
}

export const useBridge = create<BridgeState>()((set) => ({
  status: "checking",
  check: async () => {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 1500);
      const r = await fetch(`${BRIDGE_URL}/health`, { signal: ctrl.signal });
      clearTimeout(t);
      const j = await r.json();
      set({ status: j.ok ? "connected" : "offline", model: j.model });
    } catch {
      set({ status: "offline" });
    }
  },
}));

export type BridgeEvent =
  | { type: "text"; delta: string }
  | { type: "tool"; name: string }
  | { type: "turn" }
  | { type: "action"; action: { kind: string; [k: string]: unknown } }
  | { type: "done"; sessionId?: string; error?: string }
  | { type: "error"; message: string };

export async function streamChat(
  body: { message: string; context: unknown; sessionId?: string },
  onEvent: (e: BridgeEvent) => void,
  signal?: AbortSignal,
) {
  const r = await fetch(`${BRIDGE_URL}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  if (!r.ok || !r.body) throw new Error((await r.text()) || `Bridge error ${r.status}`);
  const reader = r.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let nl;
    while ((nl = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (line) onEvent(JSON.parse(line));
    }
  }
}

export async function gradeAnswer(body: {
  prompt: string;
  modelAnswer: string;
  answer: string;
  thinking: string;
  confidence: string;
}): Promise<{ verdict: "correct" | "partial" | "incorrect"; misconception: string } & GradeReview> {
  const r = await fetch(`${BRIDGE_URL}/grade`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const j = await r.json();
  if (!r.ok || j.error) throw new Error(j.error ?? "Grading failed");
  return j;
}

export async function checkBlurt(body: { slug: string; topic: string; lectureIds: string[]; text: string }): Promise<BlurtFeedback> {
  const r = await fetch(`${BRIDGE_URL}/blurt`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...body, origin: window.location.origin }),
  });
  const j = await r.json();
  if (!r.ok || j.error) throw new Error(j.error ?? "Claude couldn’t read that");
  return j;
}
