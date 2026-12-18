import { RotateCcw, Search } from 'lucide-react';
import {
  EstadoRegistro,
  Grupo,
  Profile,
  RegistrosFilter,
  Sede,
} from '../../types/pp';

interface RegistrosFilterBarProps {
  filters: RegistrosFilter;
  onChange: (next: RegistrosFilter) => void;
  estudiantes: Profile[];
  sedes: Sede[];
  grupos: Grupo[];
  hideEstudianteSelect?: boolean;
}

const ESTADOS: Array<EstadoRegistro | 'Todos'> = [
  'Todos',
  'Pendiente',
  'Aprobado',
  'Observado',
  'Rechazado',
];

export function RegistrosFilterBar({
  filters,
  onChange,
  estudiantes,
  sedes,
  grupos,
  hideEstudianteSelect = false,
}: RegistrosFilterBarProps) {
  const hasActiveFilters =
    filters.search !== '' ||
    filters.estudianteId !== '' ||
    filters.grupoId !== '' ||
    filters.sedeId !== '' ||
    filters.estado !== 'Todos' ||
    filters.fechaDesde !== '' ||
    filters.fechaHasta !== '';

  const resetFilters = () =>
    onChange({
      search: '',
      estudianteId: '',
      grupoId: '',
      sedeId: '',
      estado: 'Todos',
      fechaDesde: '',
      fechaHasta: '',
    });

  return (
    <div className="rounded-xl border border-slate-800/90 bg-[#111827] p-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <div className="relative sm:col-span-2 lg:col-span-2">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
            aria-hidden="true"
          />
          <input
            type="text"
            value={filters.search}
            onChange={(e) => onChange({ ...filters, search: e.target.value })}
            placeholder="Buscar por tarea, estudiante o sede..."
            className="h-10 w-full rounded-lg border border-slate-700/80 bg-[#0B1120] pl-9 pr-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>

        {!hideEstudianteSelect && (
          <div>
            <select
              aria-label="Filtrar por estudiante"
              value={filters.estudianteId}
              onChange={(e) =>
                onChange({ ...filters, estudianteId: e.target.value })
              }
              className="h-10 w-full rounded-lg border border-slate-700/80 bg-[#0B1120] px-3 text-sm text-slate-100 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              <option value="">Todos los estudiantes</option>
              {estudiantes.map((est) => (
                <option key={est.id} value={est.id}>
                  {est.nombre}
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <select
            aria-label="Filtrar por grupo"
            value={filters.grupoId}
            onChange={(e) => onChange({ ...filters, grupoId: e.target.value })}
            className="h-10 w-full rounded-lg border border-slate-700/80 bg-[#0B1120] px-3 text-sm text-slate-100 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            <option value="">Todos los grupos</option>
            {grupos.map((g) => (
              <option key={g.id} value={g.id}>
                {g.nombre}
              </option>
            ))}
          </select>
        </div>

        <div>
          <select
            aria-label="Filtrar por sede"
            value={filters.sedeId}
            onChange={(e) => onChange({ ...filters, sedeId: e.target.value })}
            className="h-10 w-full rounded-lg border border-slate-700/80 bg-[#0B1120] px-3 text-sm text-slate-100 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            <option value="">Todas las sedes</option>
            {sedes.map((sede) => (
              <option key={sede.id} value={sede.id}>
                {sede.nombre}
              </option>
            ))}
          </select>
        </div>

        <div>
          <select
            aria-label="Filtrar por estado"
            value={filters.estado}
            onChange={(e) =>
              onChange({
                ...filters,
                estado: e.target.value as EstadoRegistro | 'Todos',
              })
            }
            className="h-10 w-full rounded-lg border border-slate-700/80 bg-[#0B1120] px-3 text-sm text-slate-100 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            {ESTADOS.map((estado) => (
              <option key={estado} value={estado}>
                Estado: {estado}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-3">
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-xs text-slate-400">
            <span>Desde</span>
            <input
              type="date"
              value={filters.fechaDesde}
              onChange={(e) =>
                onChange({ ...filters, fechaDesde: e.target.value })
              }
              className="h-9 rounded-lg border border-slate-700/80 bg-[#0B1120] px-2.5 text-xs text-slate-100 focus:border-blue-500 focus:outline-none"
            />
          </label>
          <label className="flex items-center gap-2 text-xs text-slate-400">
            <span>Hasta</span>
            <input
              type="date"
              value={filters.fechaHasta}
              onChange={(e) =>
                onChange({ ...filters, fechaHasta: e.target.value })
              }
              className="h-9 rounded-lg border border-slate-700/80 bg-[#0B1120] px-2.5 text-xs text-slate-100 focus:border-blue-500 focus:outline-none"
            />
          </label>
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-800/70 px-3 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Limpiar filtros</span>
          </button>
        )}
      </div>
    </div>
  );
}
