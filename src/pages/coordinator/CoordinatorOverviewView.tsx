import { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  MessageSquareWarning,
  Users,
  X,
} from 'lucide-react';
import { KpiCard } from '../../components/ui/KpiCard';
import { ProgressBar } from '../../components/ui/ProgressBar';
import { StatusBadge } from '../../components/ui/StatusBadge';
import {
  computeStudentSummary,
  formatDateEs,
  formatHours,
  getScopedWorkspace,
} from '../../services/ppHelpers';
import {
  AppDatabase,
  Profile,
  RegistroHoras,
  StudentProgressSummary,
} from '../../types/pp';

interface CoordinatorOverviewViewProps {
  db: AppDatabase;
  coordinator: Profile;
  onGoToRevision: () => void;
  onGoToGestion: () => void;
  onApproveQuick: (registroId: string) => void;
  onOpenFeedbackModal: (
    registro: RegistroHoras,
    action: 'Observado' | 'Rechazado'
  ) => void;
}

export function CoordinatorOverviewView({
  db,
  coordinator,
  onGoToRevision,
  onGoToGestion,
  onApproveQuick,
  onOpenFeedbackModal,
}: CoordinatorOverviewViewProps) {
  const scope = useMemo(
    () => getScopedWorkspace(db, coordinator),
    [db, coordinator]
  );

  // Estado vacío si el coordinador recién se creó y ningún docente lo agregó a un grupo
  if (scope.grupos.length === 0) {
    return (
      <section className="rounded-xl border border-slate-800/90 bg-[#111827] px-6 py-14 text-center">
        <Users
          className="mx-auto h-10 w-10 text-slate-500"
          aria-hidden="true"
        />
        <h1 className="mt-4 font-display text-lg font-semibold text-slate-100">
          Todavía no tenés un docente ni alumnos a cargo
        </h1>
        <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-slate-400">
          Tu cuenta de coordinador está lista, pero aún no fuiste asignado a
          ningún grupo. Pedile al docente responsable que te agregue a un grupo
          ingresando tu correo electrónico:{' '}
          <strong className="font-mono-tabular text-slate-200">
            {coordinator.email}
          </strong>
          .
        </p>
      </section>
    );
  }

  const totalHorasAprobadas = scope.registros
    .filter((r) => r.estado === 'Aprobado')
    .reduce((acc, r) => acc + r.horas_calculadas, 0);

  const revisados = scope.registros.filter(
    (r) =>
      r.estado === 'Aprobado' ||
      r.estado === 'Observado' ||
      r.estado === 'Rechazado'
  );
  const aprobadosCount = revisados.filter((r) => r.estado === 'Aprobado').length;
  const tasaAprobacion =
    revisados.length > 0
      ? Math.round((aprobadosCount / revisados.length) * 100)
      : 100;

  const pendientes = scope.registros
    .filter((r) => r.estado === 'Pendiente')
    .sort((a, b) => b.fecha.localeCompare(a.fecha));

  const summaries = scope.estudiantes
    .map((e) => computeStudentSummary(db, e.id))
    .filter((s): s is StudentProgressSummary => s !== null);

  const estudiantesConAlerta = summaries.filter(
    (s) => s.alertaAtraso || s.alertaInactividad || !s.sede
  );

  return (
    <div className="space-y-6">
      {/* Encabezado de contexto: Docente a cargo y Grupos asignados */}
      <section className="rounded-xl border border-slate-800/90 bg-[#111827] p-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-medium text-slate-400">
              Docente a cargo
            </p>
            <h1 className="mt-1 font-display text-lg font-semibold text-slate-100">
              {scope.docentesACargo.map((d) => d.nombre).join(' · ')}
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              Grupos asignados:{' '}
              <strong className="font-medium text-slate-200">
                {scope.grupos.map((g) => g.nombre).join(', ')}
              </strong>
              {' · '}
              <span className="font-mono-tabular">
                {scope.estudiantes.length}{' '}
                {scope.estudiantes.length === 1
                  ? 'alumno a cargo'
                  : 'alumnos a cargo'}
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={onGoToGestion}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 self-start whitespace-nowrap rounded-lg border border-slate-700 bg-[#0B1120] px-3.5 text-xs font-medium text-slate-200 hover:bg-slate-800 sm:self-center"
          >
            <span>Gestionar alumnos y sedes</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* KPIs del Grupo */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <KpiCard
          label="Alumnos a cargo"
          value={scope.estudiantes.length}
          detail={`En ${scope.grupos.length} ${
            scope.grupos.length === 1 ? 'grupo' : 'grupos'
          }`}
        />
        <KpiCard
          label="Horas aprobadas"
          value={formatHours(totalHorasAprobadas)}
          detail={`${aprobadosCount} jornadas validadas`}
          tone="emerald"
        />
        <KpiCard
          label="Tasa de aprobación"
          value={`${tasaAprobacion}%`}
          detail={`${revisados.length} registros evaluados`}
          tone="blue"
        />
        <KpiCard
          label="Por revisar"
          value={pendientes.length}
          detail={`${scope.sedes.filter((s) => s.activa).length} sedes activas`}
          tone={pendientes.length > 0 ? 'amber' : 'default'}
        />
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Cola rápida de confirmación */}
        <section className="rounded-xl border border-slate-800/90 bg-[#111827] lg:col-span-7">
          <div className="flex items-center justify-between gap-3 border-b border-slate-800/90 px-5 py-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-100">
                Jornadas pendientes de confirmación
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Validá rápidamente las horas cargadas por tus alumnos.
              </p>
            </div>
            <button
              type="button"
              onClick={onGoToRevision}
              className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-[#0B1120] px-3 text-xs font-medium text-slate-200 hover:bg-slate-800"
            >
              <span>Ver panel completo</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {pendientes.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-medium text-slate-300">
                No hay jornadas pendientes de confirmación.
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Todas las cargas recientes de tus grupos ya fueron evaluadas.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-800/80">
              {pendientes.slice(0, 5).map((reg) => {
                const est = db.profiles.find((p) => p.id === reg.estudiante_id);
                const sede = db.sedes.find((s) => s.id === reg.sede_id);
                return (
                  <div key={reg.id} className="space-y-3 p-4 sm:px-5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-medium text-slate-100">
                          {est?.nombre || 'Estudiante'}
                        </p>
                        <p className="mt-0.5 font-mono-tabular text-xs text-slate-400">
                          {formatDateEs(reg.fecha)} · {reg.hora_entrada}–
                          {reg.hora_salida} (
                          <strong className="text-slate-200">
                            {formatHours(reg.horas_calculadas)}
                          </strong>
                          ) · {sede?.nombre}
                        </p>
                      </div>
                      <StatusBadge estado={reg.estado} />
                    </div>

                    <p className="text-xs leading-relaxed text-slate-300">
                      {reg.tareas}
                    </p>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onApproveQuick(reg.id)}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-600/20 px-3 text-xs font-medium text-emerald-300 transition-colors hover:bg-emerald-600/30"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>Aprobar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenFeedbackModal(reg, 'Observado')}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-orange-500/35 bg-orange-500/15 px-3 text-xs font-medium text-orange-300 transition-colors hover:bg-orange-500/25"
                      >
                        <MessageSquareWarning className="h-3.5 w-3.5" />
                        <span>Observar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenFeedbackModal(reg, 'Rechazado')}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-rose-500/35 bg-rose-500/15 px-3 text-xs font-medium text-rose-300 transition-colors hover:bg-rose-500/25"
                      >
                        <X className="h-3.5 w-3.5" />
                        <span>Rechazar</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Alumnos a cargo / Alertas */}
        <section className="rounded-xl border border-slate-800/90 bg-[#111827] lg:col-span-5">
          <div className="flex items-center justify-between gap-3 border-b border-slate-800/90 px-5 py-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-100">
                Seguimiento de alumnos a cargo
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Estado de avance y alertas de tus grupos.
              </p>
            </div>
            <button
              type="button"
              onClick={onGoToGestion}
              className="whitespace-nowrap text-xs font-medium text-blue-400 hover:text-blue-300"
            >
              Ver equipo
            </button>
          </div>

          {summaries.length === 0 ? (
            <div className="px-6 py-12 text-center text-xs text-slate-400">
              Todavía no hay alumnos cargados en tus grupos.
            </div>
          ) : (
            <div className="divide-y divide-slate-800/80">
              {(estudiantesConAlerta.length > 0
                ? estudiantesConAlerta
                : summaries
              ).map((s) => (
                <div key={s.estudiante.id} className="space-y-2 p-4 sm:px-5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium text-slate-100">
                        {s.estudiante.nombre}
                      </p>
                      <p className="text-xs text-slate-400">
                        {s.grupo?.nombre} ·{' '}
                        {s.sede?.nombre || 'Sin sede asignada'}
                      </p>
                    </div>
                    {(s.alertaInactividad || s.alertaAtraso || !s.sede) && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-xs font-medium text-amber-300">
                        <AlertTriangle className="h-3 w-3" />
                        <span>
                          {!s.sede
                            ? 'Sin sede'
                            : s.alertaInactividad && s.diasSinCargar !== null
                              ? `${s.diasSinCargar} días s/carga`
                              : 'Atrasado'}
                        </span>
                      </span>
                    )}
                  </div>
                  <ProgressBar
                    value={s.horasAprobadas}
                    max={s.estudiante.meta_horas}
                    showLabels
                    heightClass="h-1.5"
                    tone={
                      s.alertaInactividad || s.alertaAtraso ? 'amber' : 'blue'
                    }
                  />
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
