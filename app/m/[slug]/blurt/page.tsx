"use client";
import { use } from "react";
import { Blurt } from "@/components/blurt";
import { useModule } from "@/components/module-context";

export default function BlurtPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const { mod } = useModule();
  if (!mod) return <div className="dot-paper h-full" />;
  return <Blurt key={slug} slug={slug} />;
}
