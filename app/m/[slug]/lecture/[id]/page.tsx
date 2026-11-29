"use client";
import { Suspense, use } from "react";
import { Reader } from "@/components/reader";
import { useModule } from "@/components/module-context";

export default function LecturePage({ params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = use(params);
  const { item, mod } = useModule();
  const it = item(id);
  if (!mod) return <div className="h-full bg-canvas" />;
  if (!it) return <div className="grid h-full place-items-center text-sm text-muted">That lecture isn’t in this module.</div>;
  return (
    <Suspense>
      <Reader key={it.id} slug={slug} item={it} />
    </Suspense>
  );
}
