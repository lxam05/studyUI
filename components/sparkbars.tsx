"use client";
import { memo } from "react";

/** One bar per page: height = time spent, accent = where you are now. */
export const Sparkbars = memo(function Sparkbars({
  count,
  values,
  current,
  height = 44,
  onPick,
  cap = 90,
}: {
  count: number;
  values: Record<number, number>;
  current?: number;
  height?: number;
  onPick?: (page: number) => void;
  cap?: number;
}) {
  if (!count) return <div style={{ height }} className="flex items-end"><div className="h-px w-full bg-line" /></div>;
  return (
    <div className="flex items-end gap-[2px]" style={{ height }}>
      {Array.from({ length: count }, (_, i) => {
        const p = i + 1;
        const v = values[p] ?? 0;
        const seen = v >= 3;
        const hgt = seen ? Math.max(0.22, Math.min(1, Math.sqrt(v / cap))) : 0.08;
        const isCur = current === p;
        return (
          <button
            key={p}
            type="button"
            tabIndex={onPick ? 0 : -1}
            aria-label={`Page ${p}`}
            title={`p.${p}${seen ? ` · ${fmtSecs(v)}` : ""}`}
            onClick={onPick ? (e) => (e.stopPropagation(), onPick(p)) : undefined}
            className="group relative flex h-full min-w-0 flex-1 items-end"
            style={{ cursor: onPick ? "pointer" : "inherit" }}
          >
            <span
              className="block w-full rounded-[2px] transition-[height,background-color] duration-300"
              style={{
                height: `${hgt * 100}%`,
                background: isCur ? "var(--accent)" : seen ? "var(--ink)" : "var(--line-2)",
                opacity: isCur ? 1 : seen ? 0.78 : 1,
              }}
            />
          </button>
        );
      })}
    </div>
  );
});

export function fmtSecs(s: number) {
  if (s < 60) return `${Math.round(s)}s`;
  const m = Math.round(s / 60);
  return m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${m % 60}m`;
}
