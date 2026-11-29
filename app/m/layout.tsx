import { Shell } from "@/components/shell";

// One shell for every module, so the sidebar, Claude and the workspace stay
// mounted (and can animate) while you move between modules.
export default function ModulesLayout({ children }: { children: React.ReactNode }) {
  return <Shell>{children}</Shell>;
}
