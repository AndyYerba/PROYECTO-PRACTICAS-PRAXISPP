interface ProgressBarProps {
  value: number;
  max: number;
  showLabels?: boolean;
  heightClass?: string;
  tone?: 'blue' | 'emerald' | 'amber';
}

export function ProgressBar({
  value,
  max,
  showLabels = false,
  heightClass = 'h-2.5',
  tone = 'blue',
}: ProgressBarProps) {
  const safeMax = Math.max(1, max);
  const pct = Math.min(100, Math.max(0, Math.round((value / safeMax) * 1000) / 10));

  const fillClass =
    pct >= 100 || tone === 'emerald'
      ? 'bg-emerald-500'
      : tone === 'amber'
        ? 'bg-amber-500'
        : 'bg-blue-500';

  return (
    <div className="w-full">
      {showLabels && (
        <div className="mb-2 flex items-baseline justify-between gap-3 text-xs">
          <span className="font-medium text-slate-300 tabular-nums">
            {value} / {safeMax} hs aprobadas
          </span>
          <span className="font-mono-tabular font-semibold text-slate-100">
            {pct}%
          </span>
        </div>
      )}
      <div
        className={`w-full overflow-hidden rounded-full bg-slate-800 ${heightClass}`}
        role="progressbar"
        aria-valuenow={Math.round(pct)}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={`h-full rounded-full transition-all duration-300 ${fillClass}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
