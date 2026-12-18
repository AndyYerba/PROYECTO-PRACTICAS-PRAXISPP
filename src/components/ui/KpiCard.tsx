interface KpiCardProps {
  label: string;
  value: string | number;
  detail?: string;
  tone?: 'default' | 'emerald' | 'amber' | 'orange' | 'blue' | 'rose';
}

const TONE_VALUE_CLASS: Record<NonNullable<KpiCardProps['tone']>, string> = {
  default: 'text-slate-100',
  emerald: 'text-emerald-400',
  amber: 'text-amber-300',
  orange: 'text-orange-400',
  blue: 'text-blue-400',
  rose: 'text-rose-400',
};

export function KpiCard({
  label,
  value,
  detail,
  tone = 'default',
}: KpiCardProps) {
  return (
    <div className="rounded-xl border border-slate-800/90 bg-[#111827] p-5">
      <p className="text-xs font-medium text-slate-400">{label}</p>
      <p
        className={`mt-2 font-display text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl ${TONE_VALUE_CLASS[tone]}`}
      >
        {value}
      </p>
      {detail && <p className="mt-1.5 text-xs text-slate-400">{detail}</p>}
    </div>
  );
}
