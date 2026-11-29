export function ClaudeMark({ className }: { className?: string }) {
  // A simple radiating asterisk to mark the Claude panel.
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
      {Array.from({ length: 8 }, (_, i) => {
        const a = (i * Math.PI) / 4;
        const r1 = 3, r2 = i % 2 ? 8.5 : 10.5;
        return <line key={i} x1={12 + r1 * Math.cos(a)} y1={12 + r1 * Math.sin(a)} x2={12 + r2 * Math.cos(a)} y2={12 + r2 * Math.sin(a)} />;
      })}
    </svg>
  );
}

export function StudyLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <rect x="1" y="1" width="22" height="22" rx="6.5" fill="var(--ink)" />
      {[7, 12, 17].map((x) => [7, 12, 17].map((y) => (
        <circle key={`${x}${y}`} cx={x} cy={y} r={x === 17 && y === 7 ? 2 : 1.1} fill={x === 17 && y === 7 ? "var(--accent)" : "var(--bg)"} />
      )))}
    </svg>
  );
}
