import { AlertCircle, CheckCircle2, Clock, XCircle } from 'lucide-react';
import { EstadoRegistro } from '../../types/pp';

interface StatusBadgeProps {
  estado: EstadoRegistro;
}

const STATUS_STYLES: Record<
  EstadoRegistro,
  {
    wrapper: string;
    icon: typeof Clock;
  }
> = {
  Pendiente: {
    wrapper: 'bg-amber-500/10 text-amber-300 border-amber-500/25',
    icon: Clock,
  },
  Aprobado: {
    wrapper: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/25',
    icon: CheckCircle2,
  },
  Observado: {
    wrapper: 'bg-orange-500/10 text-orange-300 border-orange-500/25',
    icon: AlertCircle,
  },
  Rechazado: {
    wrapper: 'bg-rose-500/10 text-rose-300 border-rose-500/25',
    icon: XCircle,
  },
};

export function StatusBadge({ estado }: StatusBadgeProps) {
  const config = STATUS_STYLES[estado];
  const Icon = config.icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 py-1 text-xs font-medium ${config.wrapper}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{estado}</span>
    </span>
  );
}
