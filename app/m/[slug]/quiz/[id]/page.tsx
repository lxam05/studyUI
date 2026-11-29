"use client";
import { use } from "react";
import { QuizRunner } from "@/components/quiz-runner";
import { useModule } from "@/components/module-context";
import { useStudy } from "@/lib/store";

export default function QuizPage({ params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = use(params);
  const { mod } = useModule();
  const quiz = useStudy((s) => s.quizzes.find((q) => q.id === id));
  if (!mod) return <div className="dot-paper h-full" />;
  if (!quiz) return <div className="dot-paper grid h-full place-items-center text-sm text-muted">This quiz isn’t on this device.</div>;
  return <QuizRunner key={quiz.id} slug={slug} quiz={quiz} />;
}
