import { useMemo, useState } from 'react';
import {
  Check,
  ExternalLink,
  MessageSquareWarning,
  X,
} from 'lucide-react';
import { DraggableTableScroll } from '../../components/ui/DraggableTableScroll';
import { RegistrosFilterBar } from '../../components/ui/RegistrosFilterBar';
import { StatusBadge } from '../../components/ui/StatusBadge';
import {
  filterRegistros,
  formatDateEs,
  formatHours,
  getScopedWorkspace,
} from '../../services/ppHelpers';
import {
  AppDatabase,
  Profile,
  RegistroHoras,
  RegistrosFilter,
} from '../../types/pp';

interface CoordinatorReviewViewProps {
  db: AppDatabase;
  actor: Profile;
  onApprove: (registroId: string) => void;
  onOpenFeedbackModal: (
    registro: RegistroHoras,
    action: 'Observado' | 'Rechazado'
  ) => void;
}

export function CoordinatorReviewView({
  db,
  actor,
  onApprove,
  onOpenFeedbackModal,
}: CoordinatorReviewViewProps) {
  const scope = useMemo(() => getScopedWorkspace(db, actor), [db, actor]);

  const [filters, setFilters] = useState<RegistrosFilter>({
    search: '',
    estudianteId: '',
    grupoId: '',
    sedeId: '',
    estado: 'Pendiente',
    fechaDesde: '',
    fechaHasta: '',
  });

  const filteredRegistros = useMemo(
    () => filterRegistros(scope.registros, db, filters),
    [scope.registros, db, filters]
  );

  if (scope.grupos.length === 0) {
    return (
      <section className="rounded-xl border border-slate-800/90 bg-[#111827] px-6 py-12 text-center">
        <p className="text-sm font-medium text-slate-300">
          No hay grupos asignados para revisar jornadas.
        </p>
        <p className="mt-1 text-xs text-slate-500">
          {actor.rol === 'docente'
            ? 'Creá un grupo e incorporá alumnos para comenzar a supervisar sus horas.'
            : 'Un docente debe agregarte a un grupo para visualizar y confirmar horas.'}
        </p>
      </section>
    );
  }

  return (
    <div className="space-y-4">
      <RegistrosFilterBar
        filters={filters}
        onChange={setFilters}
        estudiantes={scope.estudiantes}
        sedes={scope.sedes}
        grupos={scope.grupos}
      />

      <section className="rounded-xl border border-slate-800/90 bg-[#111827]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/90 px-4 py-3.5 sm:px-6">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-100">
              Panel de confirmación de horas
            </h2>
            <p className="mt-0.5 text-xs text-slate-400 tabular-nums">
              {filteredRegistros.length}{' '}
              {filteredRegistros.length === 1
                ? 'jornada encontrada'
                : 'jornadas encontradas'}
            </p>
          </div>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setFilters((f) => ({ ...f, estado: 'Pendiente' }))}
              className={`h-8 rounded-lg px-3 text-xs font-medium transition-colors ${
                filters.estado === 'Pendiente'
                  ? 'border border-amber-500/35 bg-amber-500/20 text-amber-300'
                  : 'border border-slate-800 bg-[#0B1120] text-slate-400 hover:text-slate-200'
              }`}
            >
              Pendientes (
              {scope.registros.filter((r) => r.estado === 'Pendiente').length})
            </button>
            <button
              type="button"
              onClick={() => setFilters((f) => ({ ...f, estado: 'Todos' }))}
              className={`h-8 rounded-lg px-3 text-xs font-medium transition-colors ${
                filters.estado === 'Todos'
                  ? 'border border-slate-700 bg-slate-800 text-slate-100'
                  : 'border border-slate-800 bg-[#0B1120] text-slate-400 hover:text-slate-200'
              }`}
            >
              Todos ({scope.registros.length})
            </button>
          </div>
        </div>

        {filteredRegistros.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-300">
              No hay jornadas para revisar con estos filtros.
            </p>
            <button
              type="button"
              onClick={() =>
                setFilters({
                  search: '',
                  estudianteId: '',
                  grupoId: '',
                  sedeId: '',
                  estado: 'Todos',
                  fechaDesde: '',
                  fechaHasta: '',
                })
              }
              className="mt-3 h-9 rounded-lg border border-slate-700 bg-slate-800 px-3.5 text-xs font-medium text-slate-200"
            >
              Mostrar todos los estados
            </button>
          </div>
        ) : (
          <>
            <DraggableTableScroll className="hidden lg:block">
              <table className="w-full min-w-[920px] text-left text-sm">
                <thead className="sticky top-0 z-10 bg-[#111827]">
                  <tr className="border-b border-slate-800/90 text-xs font-medium text-slate-400">
                    <th className="px-6 py-3">Fecha y Horario</th>
                    <th className="px-4 py-3">Estudiante</th>
                    <th className="px-4 py-3">Sede</th>
                    <th className="px-4 py-3 text-right">Horas</th>
                    <th className="px-4 py-3">Tareas y evidencia</th>
                    <th className="px-4 py-3">Estado</th>
                    <th className="px-6 py-3 text-right">Validación</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {filteredRegistros.map((reg) => {
                    const est = db.profiles.find(
                      (p) => p.id === reg.estudiante_id
                    );
                    const asig = scope.asignaciones.find(
                      (a) => a.estudiante_id === reg.estudiante_id
                    );
                    const grupo = asig
                      ? scope.grupos.find((g) => g.id === asig.grupo_id)
                      : null;
                    const sede = db.sedes.find((s) => s.id === reg.sede_id);
                    return (
                      <tr
                        key={reg.id}
                        className="align-top transition-colors hover:bg-slate-800/30"
                      >
                        <td className="whitespace-nowrap px-6 py-3.5">
                          <p className="font-mono-tabular text-xs font-medium text-slate-100">
                            {formatDateEs(reg.fecha)}
                          </p>
                          <p className="mt-0.5 font-mono-tabular text-xs text-slate-400">
                            {reg.hora_entrada} – {reg.hora_salida}
                          </p>
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="text-xs font-medium text-slate-100">
                            {est?.nombre || 'Estudiante'}
                          </p>
                          <p className="text-xs text-slate-400">
                            {grupo?.nombre || est?.curso}
                          </p>
                        </td>
                        <td className="max-w-[170px] px-4 py-3.5 text-xs text-slate-300">
                          <span className="line-clamp-2">
                            {sede?.nombre || 'Sede'}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono-tabular text-xs font-semibold text-slate-100">
                          {formatHours(reg.horas_calculadas)}
                        </td>
                        <td className="max-w-md px-4 py-3.5">
                          <p className="text-xs leading-relaxed text-slate-200">
                            {reg.tareas}
                          </p>
                          {reg.evidencia_url && (
                            <a
                              href={reg.evidencia_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-blue-400 hover:underline"
                            >
                              <ExternalLink className="h-3 w-3" />
                              <span>Evidencia</span>
                            </a>
                          )}
                          {reg.comentario_coordinador && (
                            <p className="mt-1.5 rounded-md border border-slate-700/80 bg-[#0B1120] px-2.5 py-1.5 text-xs text-slate-300">
                              <strong className="text-slate-200">Motivo:</strong>{' '}
                              {reg.comentario_coordinador}
                            </p>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <StatusBadge estado={reg.estado} />
                        </td>
                        <td className="whitespace-nowrap px-6 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onApprove(reg.id)}
                              disabled={reg.estado === 'Aprobado'}
                              title="Aprobar jornada"
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-2.5 text-xs font-medium text-emerald-300 transition-colors hover:bg-emerald-500/25 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <Check className="h-3.5 w-3.5" />
                              <span>Aprobar</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onOpenFeedbackModal(reg, 'Observado')
                              }
                              title="Observar jornada (requiere comentario)"
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-orange-500/35 bg-orange-500/15 px-2.5 text-xs font-medium text-orange-300 transition-colors hover:bg-orange-500/25"
                            >
                              <MessageSquareWarning className="h-3.5 w-3.5" />
                              <span>Observar</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onOpenFeedbackModal(reg, 'Rechazado')
                              }
                              disabled={reg.estado === 'Rechazado'}
                              title="Rechazar jornada (requiere motivo)"
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-rose-500/35 bg-rose-500/15 px-2.5 text-xs font-medium text-rose-300 transition-colors hover:bg-rose-500/25 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <X className="h-3.5 w-3.5" />
                              <span>Rechazar</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </DraggableTableScroll>

            <div className="divide-y divide-slate-800/80 lg:hidden">
              {filteredRegistros.map((reg) => {
                const est = db.profiles.find((p) => p.id === reg.estudiante_id);
                const sede = db.sedes.find((s) => s.id === reg.sede_id);
                return (
                  <div key={reg.id} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-medium text-slate-100">
                          {est?.nombre}
                        </p>
                        <p className="text-xs text-slate-400">
                          {sede?.nombre}
                        </p>
                        <p className="mt-0.5 font-mono-tabular text-xs text-slate-300">
                          {formatDateEs(reg.fecha)} · {reg.hora_entrada}–
                          {reg.hora_salida} ·{' '}
                          <strong className="text-blue-300">
                            {formatHours(reg.horas_calculadas)}
                          </strong>
                        </p>
                      </div>
                      <StatusBadge estado={reg.estado} />
                    </div>

                    <p className="text-xs leading-relaxed text-slate-200">
                      {reg.tareas}
                    </p>

                    {reg.evidencia_url && (
                      <a
                        href={reg.evidencia_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-blue-400"
                      >
                        <ExternalLink className="h-3 w-3" />
                        <span>Ver evidencia adjunta</span>
                      </a>
                    )}

                    {reg.comentario_coordinador && (
                      <p className="rounded-lg border border-slate-700/80 bg-[#0B1120] p-2.5 text-xs text-slate-300">
                        <strong className="text-slate-100">Motivo:</strong>{' '}
                        {reg.comentario_coordinador}
                      </p>
                    )}

                    <div className="grid grid-cols-3 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onApprove(reg.id)}
                        disabled={reg.estado === 'Aprobado'}
                        className="flex h-9 items-center justify-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/15 text-xs font-medium text-emerald-300 disabled:opacity-40"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>Aprobar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenFeedbackModal(reg, 'Observado')}
                        className="flex h-9 items-center justify-center gap-1 rounded-lg border border-orange-500/35 bg-orange-500/15 text-xs font-medium text-orange-300"
                      >
                        <MessageSquareWarning className="h-3.5 w-3.5" />
                        <span>Observar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenFeedbackModal(reg, 'Rechazado')}
                        disabled={reg.estado === 'Rechazado'}
                        className="flex h-9 items-center justify-center gap-1 rounded-lg border border-rose-500/35 bg-rose-500/15 text-xs font-medium text-rose-300 disabled:opacity-40"
                      >
                        <X className="h-3.5 w-3.5" />
                        <span>Rechazar</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
