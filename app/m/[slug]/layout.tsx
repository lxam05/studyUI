import { Shell } from "@/components/shell";

export default async function ModuleLayout({ children, params }: { children: React.ReactNode; params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <Shell slug={slug}>{children}</Shell>;
}
