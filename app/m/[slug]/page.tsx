"use client";
import { use } from "react";
import { Workspace } from "@/components/workspace";
import { useModule } from "@/components/module-context";

export default function WorkspacePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const { mod } = useModule();
  if (!mod) return <div className="dot-paper h-full" />;
  return <Workspace slug={slug} />;
}
