import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ExternalLink,
  Info,
  Pencil,
  Plus,
  Search,
} from 'lucide-react';
import { DraggableTableScroll } from '../../components/ui/DraggableTableScroll';
import { KpiCard } from '../../components/ui/KpiCard';
import { ProgressBar } from '../../components/ui/ProgressBar';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { RegistroJornadaModal } from '../../components/student/RegistroJornadaModal';
import {
  computeStudentSummary,
  formatDateEs,
  formatHours,
} from '../../services/ppHelpers';
import {
  AppDatabase,
  EstadoRegistro,
  Profile,
  RegistroHoras,
} from '../../types/pp';

interface StudentDashboardProps {
  db: AppDatabase;
  student: Profile;
  modalOpen: boolean;
  onOpenModal: () => void;
  onCloseModal: () => void;
  onCreateRegistro: (data: {
    sede_id: string;
    fecha: string;
    hora_entrada: string;
    hora_salida: string;
    tareas: string;
    evidencia_url?: string;
  }) => void;
  onUpdateObservedRegistro: (
    registroId: string,
    data: {
      sede_id: string;
      fecha: string;
      hora_entrada: string;
      hora_salida: string;
      tareas: string;
      evidencia_url?: string;
    }
  ) => void;
}

const ESTADOS_FILTRO: Array<EstadoRegistro | 'Todos'> = [
  'Todos',
  'Pendiente',
  'Aprobado',
  'Observado',
  'Rechazado',
];

export function StudentDashboard({
  db,
  student,
  modalOpen,
  onOpenModal,
  onCloseModal,
  onCreateRegistro,
  onUpdateObservedRegistro,
}: StudentDashboardProps) {
  const [estadoFilter, setEstadoFilter] = useState<EstadoRegistro | 'Todos'>(
    'Todos'
  );
  const [search, setSearch] = useState('');
  const [editingRegistro, setEditingRegistro] = useState<RegistroHoras | null>(
    null
  );

  const summary = useMemo(
    () => computeStudentSummary(db, student.id),
    [db, student.id]
  );

  // Sedes disponibles para el estudiante: solo las del docente de su grupo
  const availableSedes = useMemo(() => {
    if (!summary?.asignacion) return [];
    return db.sedes.filter(
      (s) => s.docente_id === summary.asignacion?.docente_id
    );
  }, [db.sedes, summary]);

  const canLogHours = Boolean(
    summary?.asignacion &&
      (summary.sede || availableSedes.some((s) => s.activa))
  );

  const misRegistros = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.registros_horas
      .filter((r) => r.estudiante_id === student.id)
      .filter((r) =>
        estadoFilter === 'Todos' ? true : r.estado === estadoFilter
      )
      .filter((r) => {
        if (!q) return true;
        const sedeNombre =
          db.sedes.find((s) => s.id === r.sede_id)?.nombre || '';
        return (
          r.tareas.toLowerCase().includes(q) ||
          sedeNombre.toLowerCase().includes(q) ||
          (r.comentario_coordinador || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const cmp = b.fecha.localeCompare(a.fecha);
        return cmp !== 0 ? cmp : b.creado_en.localeCompare(a.creado_en);
      });
  }, [db, student.id, estadoFilter, search]);

  const observedCount = useMemo(
    () =>
      db.registros_horas.filter(
        (r) => r.estudiante_id === student.id && r.estado === 'Observado'
      ).length,
    [db, student.id]
  );

  const handleEditObserved = (reg: RegistroHoras) => {
    setEditingRegistro(reg);
    onOpenModal();
  };

  const handleCloseModal = () => {
    setEditingRegistro(null);
    onCloseModal();
  };

  const handleSubmitForm = (data: {
    sede_id: string;
    fecha: string;
    hora_entrada: string;
    hora_salida: string;
    tareas: string;
    evidencia_url?: string;
  }) => {
    if (editingRegistro) {
      onUpdateObservedRegistro(editingRegistro.id, data);
    } else {
      onCreateRegistro(data);
    }
    setEditingRegistro(null);
    onCloseModal();
  };

  if (!summary) return null;

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-800/90 bg-[#111827] p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <h1 className="font-display text-xl font-bold tracking-tight text-slate-100 sm:text-2xl">
              {student.nombre}
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-400">
              <span>
                Grupo:{' '}
                <strong className="font-medium text-slate-200">
                  {summary.grupo?.nombre || 'Sin grupo asignado'}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Sede:{' '}
                <strong className="font-medium text-slate-200">
                  {summary.sede?.nombre || 'Pendiente de asignación'}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Docente:{' '}
                <strong className="font-medium text-slate-200">
                  {summary.docente?.nombre || 'Sin asignar'}
                </strong>
              </span>
              {summary.coordinadores.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    Coordinación:{' '}
                    <strong className="font-medium text-slate-200">
                      {summary.coordinadores.map((c) => c.nombre).join(', ')}
                    </strong>
                  </span>
                </>
              )}
            </div>
          </div>

          <button
            type="button"
            disabled={!canLogHours}
            onClick={() => {
              setEditingRegistro(null);
              onOpenModal();
            }}
            className="inline-flex h-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-blue-600 px-4 text-sm font-medium text-white transition-colors hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Cargar jornada</span>
          </button>
        </div>

        <div className="mt-6 border-t border-slate-800/80 pt-5">
          <ProgressBar
            value={summary.horasAprobadas}
            max={student.meta_horas}
            showLabels
            heightClass="h-3"
          />
          <p className="mt-2 text-xs text-slate-400">
            Meta institucional establecida:{' '}
            <span className="font-mono-tabular font-medium text-slate-200">
              {student.meta_horas} hs
            </span>
            {summary.horasRestantes === 0
              ? ' · Meta de prácticas cumplida.'
              : ` · Te faltan ${formatHours(summary.horasRestantes)} aprobadas para completar la meta.`}
          </p>
        </div>
      </section>

      {!summary.asignacion && (
        <div className="flex items-start gap-3 rounded-xl border border-blue-500/30 bg-blue-500/10 p-4">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-blue-400" aria-hidden="true" />
          <div>
            <p className="text-sm font-medium text-blue-200">
              Aún no estás incorporado a ningún grupo
            </p>
            <p className="mt-0.5 text-xs text-blue-200/80">
              Compartile tu correo (<span className="font-mono-tabular">{student.email}</span>) a tu
              docente o coordinador para que te agregue a un grupo y te asigne una sede.
            </p>
          </div>
        </div>
      )}

      {observedCount > 0 && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-orange-500/30 bg-orange-500/10 p-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <AlertCircle
              className="mt-0.5 h-5 w-5 shrink-0 text-orange-400"
              aria-hidden="true"
            />
            <div>
              <p className="text-sm font-medium text-orange-200">
                Tenés {observedCount}{' '}
                {observedCount === 1
                  ? 'jornada observada'
                  : 'jornadas observadas'}
              </p>
              <p className="mt-0.5 text-xs text-orange-200/80">
                Revisá el comentario indicado y usá &ldquo;Editar y reenviar&rdquo;
                para volver a enviarla a validación.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setEstadoFilter('Observado')}
            className="h-9 shrink-0 self-start whitespace-nowrap rounded-lg border border-orange-400/40 bg-orange-500/15 px-3 text-xs font-medium text-orange-200 transition-colors hover:bg-orange-500/25 sm:self-center"
          >
            Ver observadas
          </button>
        </div>
      )}

      <section
        aria-label="Indicadores personales de horas"
        className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4"
      >
        <KpiCard
          label="Horas aprobadas"
          value={formatHours(summary.horasAprobadas)}
          detail={`${summary.porcentajeAvance}% de ${student.meta_horas} hs`}
          tone="emerald"
        />
        <KpiCard
          label="Pendientes de confirmación"
          value={formatHours(summary.horasPendientes)}
          detail="En revisión"
          tone="amber"
        />
        <KpiCard
          label="Horas observadas"
          value={formatHours(summary.horasObservadas)}
          detail={
            observedCount > 0
              ? 'Requieren corrección y reenvío'
              : 'Sin observaciones pendientes'
          }
          tone={observedCount > 0 ? 'orange' : 'default'}
        />
        <KpiCard
          label="Restantes para meta"
          value={formatHours(summary.horasRestantes)}
          detail={`Meta total: ${student.meta_horas} hs`}
          tone="blue"
        />
      </section>

      <section className="rounded-xl border border-slate-800/90 bg-[#111827]">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-800/90 p-4 sm:flex-row sm:items-center sm:px-6">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-100">
              Historial de jornadas registradas
            </h2>
            <p className="mt-0.5 text-xs text-slate-400 tabular-nums">
              {misRegistros.length}{' '}
              {misRegistros.length === 1 ? 'registro mostrado' : 'registros mostrados'}
            </p>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                aria-hidden="true"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar en tareas..."
                className="h-9 w-full rounded-lg border border-slate-700/80 bg-[#0B1120] pl-9 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none sm:w-52"
              />
            </div>

            <div className="flex flex-wrap gap-1 rounded-lg border border-slate-800 bg-[#0B1120] p-1">
              {ESTADOS_FILTRO.map((est) => (
                <button
                  key={est}
                  type="button"
                  onClick={() => setEstadoFilter(est)}
                  className={`h-7 whitespace-nowrap rounded-md px-2.5 text-xs font-medium transition-colors ${
                    estadoFilter === est
                      ? 'bg-slate-800 text-slate-100'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {est}
                </button>
              ))}
            </div>
          </div>
        </div>

        {misRegistros.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-300">
              No hay jornadas para mostrar con este filtro.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {canLogHours
                ? 'Registrá tu primera jornada diaria o limpiá los filtros activos.'
                : 'Cuando te asignen a un grupo con sede habilitada podrás cargar tus jornadas.'}
            </p>
          </div>
        ) : (
          <>
            <DraggableTableScroll className="hidden md:block">
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead className="sticky top-0 z-10 bg-[#111827]">
                  <tr className="border-b border-slate-800/90 text-xs font-medium text-slate-400">
                    <th className="px-6 py-3">Fecha</th>
                    <th className="px-4 py-3">Horario</th>
                    <th className="px-4 py-3 text-right">Horas</th>
                    <th className="px-4 py-3">Sede</th>
                    <th className="px-4 py-3">Tareas realizadas y devolución</th>
                    <th className="px-4 py-3">Estado</th>
                    <th className="px-6 py-3 text-right">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {misRegistros.map((reg) => {
                    const sede = db.sedes.find((s) => s.id === reg.sede_id);
                    return (
                      <tr
                        key={reg.id}
                        className="align-top transition-colors hover:bg-slate-800/30"
                      >
                        <td className="whitespace-nowrap px-6 py-3.5 font-mono-tabular text-xs text-slate-200">
                          {formatDateEs(reg.fecha)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 font-mono-tabular text-xs text-slate-400">
                          {reg.hora_entrada} – {reg.hora_salida}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono-tabular text-xs font-semibold text-slate-100">
                          {formatHours(reg.horas_calculadas)}
                        </td>
                        <td className="max-w-[180px] px-4 py-3.5 text-xs text-slate-300">
                          <span className="line-clamp-2">
                            {sede?.nombre || 'Sede'}
                          </span>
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
                              className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-blue-400 hover:text-blue-300 hover:underline"
                            >
                              <ExternalLink className="h-3 w-3" aria-hidden="true" />
                              <span>Ver evidencia adjunta</span>
                            </a>
                          )}
                          {reg.comentario_coordinador && (
                            <div className="mt-2 rounded-lg border border-slate-700/80 bg-[#0B1120] px-3 py-2 text-xs text-slate-300">
                              <span className="font-semibold text-slate-200">
                                Devolución:{' '}
                              </span>
                              {reg.comentario_coordinador}
                            </div>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <StatusBadge estado={reg.estado} />
                        </td>
                        <td className="whitespace-nowrap px-6 py-3.5 text-right">
                          {reg.estado === 'Observado' ? (
                            <button
                              type="button"
                              onClick={() => handleEditObserved(reg)}
                              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-orange-500/40 bg-orange-500/15 px-3 text-xs font-medium text-orange-200 transition-colors hover:bg-orange-500/25"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Editar y reenviar</span>
                            </button>
                          ) : (
                            <span className="text-xs text-slate-600">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </DraggableTableScroll>

            <div className="divide-y divide-slate-800/80 md:hidden">
              {misRegistros.map((reg) => {
                const sede = db.sedes.find((s) => s.id === reg.sede_id);
                return (
                  <div key={reg.id} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-mono-tabular text-sm font-semibold text-slate-100">
                          {formatDateEs(reg.fecha)}{' '}
                          <span className="text-slate-500" aria-hidden="true">
                            ·
                          </span>{' '}
                          <span className="text-blue-300">
                            {formatHours(reg.horas_calculadas)}
                          </span>
                        </p>
                        <p className="mt-0.5 text-xs text-slate-400">
                          <span className="font-mono-tabular">
                            {reg.hora_entrada} – {reg.hora_salida}
                          </span>
                          {' · '}
                          <span>{sede?.nombre || 'Sede'}</span>
                        </p>
                      </div>
                      <StatusBadge estado={reg.estado} />
                    </div>

                    <p className="text-sm leading-relaxed text-slate-200">
                      {reg.tareas}
                    </p>

                    {reg.evidencia_url && (
                      <a
                        href={reg.evidencia_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-400"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>Ver evidencia adjunta</span>
                      </a>
                    )}

                    {reg.comentario_coordinador && (
                      <div className="rounded-lg border border-slate-700/80 bg-[#0B1120] p-3 text-xs text-slate-300">
                        <span className="font-semibold text-slate-100">
                          Devolución:{' '}
                        </span>
                        {reg.comentario_coordinador}
                      </div>
                    )}

                    {reg.estado === 'Observado' && (
                      <button
                        type="button"
                        onClick={() => handleEditObserved(reg)}
                        className="flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-orange-500/40 bg-orange-500/15 text-xs font-medium text-orange-200"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>Editar y reenviar jornada</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>

      <RegistroJornadaModal
        open={modalOpen}
        onClose={handleCloseModal}
        sedes={availableSedes}
        defaultSedeId={
          summary.sede?.id || availableSedes.find((s) => s.activa)?.id || ''
        }
        editingRegistro={editingRegistro}
        onSubmit={handleSubmitForm}
      />
    </div>
  );
}
