import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ExternalLink,
  Eye,
  FolderPlus,
  Search,
} from 'lucide-react';
import { GruposManagementPanel } from '../../components/management/GruposManagementPanel';
import { SedesManagementPanel } from '../../components/management/SedesManagementPanel';
import { DraggableTableScroll } from '../../components/ui/DraggableTableScroll';
import { KpiCard } from '../../components/ui/KpiCard';
import { Modal } from '../../components/ui/Modal';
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
  EstadoRegistro,
  Profile,
  RegistroHoras,
  RolUsuario,
  StudentProgressSummary,
} from '../../types/pp';
import { CoordinatorReportsView } from '../coordinator/CoordinatorReportsView';
import { CoordinatorReviewView } from '../coordinator/CoordinatorReviewView';

export type TeacherSubView =
  | 'seguimiento'
  | 'grupos'
  | 'revision'
  | 'sedes'
  | 'reportes';

interface TeacherDashboardProps {
  db: AppDatabase;
  teacher: Profile;
  subView: TeacherSubView;
  selectedStudentId: string | null;
  onSelectStudent: (studentId: string | null) => void;
  onChangeSubView: (view: TeacherSubView) => void;
  onReviewRegistro: (
    registroId: string,
    estado: Extract<EstadoRegistro, 'Aprobado' | 'Observado' | 'Rechazado'>,
    comentario?: string
  ) => void;
  onCreateGrupo: (input: { nombre: string; descripcion?: string }) => void;
  onUpdateGrupo: (
    grupoId: string,
    input: { nombre: string; descripcion?: string }
  ) => void;
  onDeleteGrupo: (grupoId: string) => void;
  onAddMemberByEmail: (input: {
    grupo_id: string;
    email: string;
    targetRol: Extract<RolUsuario, 'estudiante' | 'coordinador'>;
    sede_id?: string;
  }) => void;
  onCreateUserAndAddToGrupo: (input: {
    grupo_id: string;
    nombre: string;
    email: string;
    password: string;
    targetRol: Extract<RolUsuario, 'estudiante' | 'coordinador'>;
    meta_horas?: number;
    sede_id?: string;
  }) => void;
  onRemoveMemberFromGrupo: (input: {
    grupo_id: string;
    userId: string;
    rol: Extract<RolUsuario, 'estudiante' | 'coordinador'>;
  }) => void;
  onChangeMemberPassword: (targetUserId: string, newPassword: string) => void;
  onUpdateStudentAssignment: (input: {
    estudiante_id: string;
    grupo_id: string;
    sede_id: string;
    fecha_inicio: string;
    meta_horas: number;
    nombre?: string;
    activo?: boolean;
  }) => void;
  onUpdateMetaByGrupo: (grupoId: string, metaHoras: number) => void;
  onUpsertSede: (input: {
    id?: string;
    docente_id?: string;
    nombre: string;
    referente: string;
    cupo: number;
    direccion: string;
    activa: boolean;
  }) => void;
  onDeleteSede: (sedeId: string) => void;
  onNotifyExport: (kind: 'csv' | 'pdf', count: number) => void;
}

const ESTADOS_FILTRO: Array<EstadoRegistro | 'Todos'> = [
  'Todos',
  'Pendiente',
  'Aprobado',
  'Observado',
  'Rechazado',
];

export function TeacherDashboard({
  db,
  teacher,
  subView,
  selectedStudentId,
  onSelectStudent,
  onChangeSubView,
  onReviewRegistro,
  onCreateGrupo,
  onUpdateGrupo,
  onDeleteGrupo,
  onAddMemberByEmail,
  onCreateUserAndAddToGrupo,
  onRemoveMemberFromGrupo,
  onChangeMemberPassword,
  onUpdateStudentAssignment,
  onUpdateMetaByGrupo,
  onUpsertSede,
  onDeleteSede,
  onNotifyExport,
}: TeacherDashboardProps) {
  const scope = useMemo(() => getScopedWorkspace(db, teacher), [db, teacher]);

  const [selectedRegistro, setSelectedRegistro] =
    useState<RegistroHoras | null>(null);
  const [soloAlertas, setSoloAlertas] = useState(false);
  const [studentEstadoFilter, setStudentEstadoFilter] = useState<
    EstadoRegistro | 'Todos'
  >('Todos');
  const [studentSearch, setStudentSearch] = useState('');

  // Modal obligatorio para Observar/Rechazar desde Revisión
  const [feedbackModal, setFeedbackModal] = useState<{
    registro: RegistroHoras;
    action: 'Observado' | 'Rechazado';
  } | null>(null);
  const [comentario, setComentario] = useState('');
  const [comentarioError, setComentarioError] = useState<string | null>(null);

  const studentSummaries = useMemo(() => {
    return scope.estudiantes
      .slice()
      .sort((a, b) => a.nombre.localeCompare(b.nombre))
      .map((est) => computeStudentSummary(db, est.id))
      .filter((s): s is StudentProgressSummary => s !== null);
  }, [scope.estudiantes, db]);

  const selectedStudentSummary = useMemo(() => {
    if (!selectedStudentId) return null;
    if (!scope.estudiantes.some((e) => e.id === selectedStudentId)) {
      return null;
    }
    return computeStudentSummary(db, selectedStudentId);
  }, [selectedStudentId, scope.estudiantes, db]);

  const selectedStudentRegistros = useMemo(() => {
    if (!selectedStudentSummary) return [];
    const q = studentSearch.trim().toLowerCase();
    return db.registros_horas
      .filter((r) => r.estudiante_id === selectedStudentSummary.estudiante.id)
      .filter((r) =>
        studentEstadoFilter === 'Todos' ? true : r.estado === studentEstadoFilter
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
  }, [db, selectedStudentSummary, studentEstadoFilter, studentSearch]);

  const displayedSummaries = useMemo(() => {
    if (!soloAlertas) return studentSummaries;
    return studentSummaries.filter(
      (s) => s.alertaAtraso || s.alertaInactividad || !s.sede
    );
  }, [studentSummaries, soloAlertas]);

  const alertsCount = studentSummaries.filter(
    (s) => s.alertaAtraso || s.alertaInactividad || !s.sede
  ).length;

  const avgProgress =
    studentSummaries.length > 0
      ? Math.round(
          (studentSummaries.reduce((acc, s) => acc + s.porcentajeAvance, 0) /
            studentSummaries.length) *
            10
        ) / 10
      : 0;

  const totalApprovedHours = studentSummaries.reduce(
    (acc, s) => acc + s.horasAprobadas,
    0
  );

  const openFeedbackModal = (
    registro: RegistroHoras,
    action: 'Observado' | 'Rechazado'
  ) => {
    setFeedbackModal({ registro, action });
    setComentario(registro.comentario_coordinador || '');
    setComentarioError(null);
  };

  const handleSubmitFeedback = (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedbackModal) return;
    if (comentario.trim().length < 5) {
      setComentarioError(
        'El motivo o comentario es obligatorio (mínimo 5 caracteres).'
      );
      return;
    }

    onReviewRegistro(
      feedbackModal.registro.id,
      feedbackModal.action,
      comentario.trim()
    );
    setFeedbackModal(null);
    setComentario('');
  };

  return (
    <div className="space-y-6">
      {subView === 'seguimiento' && selectedStudentSummary ? (
        <div className="space-y-6">
          {/* Ficha individual del estudiante seleccionado (idéntica al panel del estudiante) */}
          <section className="rounded-xl border border-slate-800/90 bg-[#111827] p-5 sm:p-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
              <div>
                <button
                  type="button"
                  onClick={() => onSelectStudent(null)}
                  className="mb-3 inline-flex items-center gap-1.5 text-xs font-medium text-blue-400 transition-colors hover:text-blue-300"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Volver al listado general</span>
                </button>

                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="font-display text-xl font-bold tracking-tight text-slate-100 sm:text-2xl">
                    {selectedStudentSummary.estudiante.nombre}
                  </h1>
                  {(selectedStudentSummary.alertaInactividad ||
                    selectedStudentSummary.alertaAtraso) && (
                    <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-xs font-medium text-amber-300">
                      <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {selectedStudentSummary.alertaInactividad &&
                        selectedStudentSummary.diasSinCargar !== null
                          ? `Sin cargar hace ${selectedStudentSummary.diasSinCargar} días`
                          : 'Avance atrasado'}
                      </span>
                    </span>
                  )}
                </div>

                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-400">
                  <span>
                    Grupo:{' '}
                    <strong className="font-medium text-slate-200">
                      {selectedStudentSummary.grupo?.nombre || 'Sin grupo'}
                    </strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Sede:{' '}
                    <strong className="font-medium text-slate-200">
                      {selectedStudentSummary.sede?.nombre ||
                        'Sin sede asignada'}
                    </strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Última carga:{' '}
                    <strong className="font-mono-tabular font-medium text-slate-200">
                      {selectedStudentSummary.ultimoRegistroFecha
                        ? formatDateEs(selectedStudentSummary.ultimoRegistroFecha)
                        : 'Sin registros'}
                    </strong>
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onChangeSubView('grupos')}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 self-start whitespace-nowrap rounded-lg border border-slate-700 bg-[#0B1120] px-3 text-xs font-medium text-slate-200 hover:bg-slate-800"
              >
                <span>Administrar grupo y sede</span>
              </button>
            </div>

            <div className="mt-6 border-t border-slate-800/80 pt-5">
              <ProgressBar
                value={selectedStudentSummary.horasAprobadas}
                max={selectedStudentSummary.estudiante.meta_horas}
                showLabels
                heightClass="h-3"
                tone={
                  selectedStudentSummary.alertaInactividad ||
                  selectedStudentSummary.alertaAtraso
                    ? 'amber'
                    : 'blue'
                }
              />
              <p className="mt-2 text-xs text-slate-400">
                Meta establecida:{' '}
                <span className="font-mono-tabular font-medium text-slate-200">
                  {selectedStudentSummary.estudiante.meta_horas} hs
                </span>
                {selectedStudentSummary.horasRestantes === 0
                  ? ' · Meta de prácticas cumplida.'
                  : ` · Restan ${formatHours(
                      selectedStudentSummary.horasRestantes
                    )} aprobadas para completar la meta.`}
              </p>
            </div>
          </section>

          <section
            aria-label="Resumen de horas del estudiante"
            className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4"
          >
            <KpiCard
              label="Horas aprobadas"
              value={formatHours(selectedStudentSummary.horasAprobadas)}
              detail={`${selectedStudentSummary.porcentajeAvance}% de ${selectedStudentSummary.estudiante.meta_horas} hs`}
              tone="emerald"
            />
            <KpiCard
              label="Pendientes de confirmación"
              value={formatHours(selectedStudentSummary.horasPendientes)}
              detail="En espera de validación"
              tone="amber"
            />
            <KpiCard
              label="Horas observadas"
              value={formatHours(selectedStudentSummary.horasObservadas)}
              detail={
                selectedStudentSummary.horasObservadas > 0
                  ? 'Requieren corrección del estudiante'
                  : 'Sin observaciones pendientes'
              }
              tone={
                selectedStudentSummary.horasObservadas > 0 ? 'orange' : 'default'
              }
            />
            <KpiCard
              label="Restantes para meta"
              value={formatHours(selectedStudentSummary.horasRestantes)}
              detail={`Meta total: ${selectedStudentSummary.estudiante.meta_horas} hs`}
              tone="blue"
            />
          </section>

          <section className="rounded-xl border border-slate-800/90 bg-[#111827]">
            <div className="flex flex-col justify-between gap-4 border-b border-slate-800/90 p-4 sm:flex-row sm:items-center sm:px-6">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-100">
                  Envíos de horas realizados
                </h2>
                <p className="mt-0.5 text-xs text-slate-400 tabular-nums">
                  {selectedStudentRegistros.length}{' '}
                  {selectedStudentRegistros.length === 1
                    ? 'registro mostrado'
                    : 'registros mostrados'}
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
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    placeholder="Buscar en tareas..."
                    className="h-9 w-full rounded-lg border border-slate-700/80 bg-[#0B1120] pl-9 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none sm:w-52"
                  />
                </div>

                <div className="flex flex-wrap gap-1 rounded-lg border border-slate-800 bg-[#0B1120] p-1">
                  {ESTADOS_FILTRO.map((est) => (
                    <button
                      key={est}
                      type="button"
                      onClick={() => setStudentEstadoFilter(est)}
                      className={`h-7 whitespace-nowrap rounded-md px-2.5 text-xs font-medium transition-colors ${
                        studentEstadoFilter === est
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

            {selectedStudentRegistros.length === 0 ? (
              <div className="px-6 py-12 text-center text-sm text-slate-400">
                No hay envíos de horas que coincidan con este filtro.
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
                        <th className="px-4 py-3">Tareas y devolución</th>
                        <th className="px-4 py-3">Estado</th>
                        <th className="px-6 py-3 text-right">Detalle</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {selectedStudentRegistros.map((reg) => {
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
                                  <ExternalLink
                                    className="h-3 w-3"
                                    aria-hidden="true"
                                  />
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
                              <button
                                type="button"
                                onClick={() => setSelectedRegistro(reg)}
                                className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-700 bg-[#0B1120] px-2.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                <span>Leer</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </DraggableTableScroll>

                <div className="divide-y divide-slate-800/80 md:hidden">
                  {selectedStudentRegistros.map((reg) => {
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
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </section>
        </div>
      ) : subView === 'seguimiento' ? (
        <div className="space-y-6">
          {/* KPIs Generales del Docente */}
          <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <KpiCard
              label="Grupos creados"
              value={scope.grupos.length}
              detail={`${scope.coordinadores.length} coordinadores asignados`}
            />
            <KpiCard
              label="Estudiantes a cargo"
              value={studentSummaries.length}
              detail={`Avance promedio ${avgProgress}%`}
              tone="blue"
            />
            <KpiCard
              label="Horas aprobadas totales"
              value={formatHours(totalApprovedHours)}
              detail={`${scope.sedes.length} sedes registradas`}
              tone="emerald"
            />
            <KpiCard
              label="Estudiantes con alerta"
              value={alertsCount}
              detail={
                alertsCount > 0
                  ? 'Sin sede, atraso o inactividad'
                  : 'Sin retrasos detectados'
              }
              tone={alertsCount > 0 ? 'amber' : 'default'}
            />
          </section>

          {scope.grupos.length === 0 ? (
            <section className="rounded-xl border border-slate-800/90 bg-[#111827] px-6 py-12 text-center">
              <h2 className="font-display text-base font-semibold text-slate-100">
                Tu panel de docente está listo para empezar
              </h2>
              <p className="mx-auto mt-1.5 max-w-lg text-xs leading-relaxed text-slate-400">
                Todavía no tenés grupos, coordinadores ni estudiantes asignados.
                Creá tu primer grupo y luego agregá a tus estudiantes o
                coordinadores ingresando su correo electrónico (Gmail).
              </p>
              <button
                type="button"
                onClick={() => onChangeSubView('grupos')}
                className="mt-5 inline-flex h-10 items-center gap-2 rounded-lg bg-blue-600 px-4 text-xs font-medium text-white hover:bg-blue-500"
              >
                <FolderPlus className="h-4 w-4" aria-hidden="true" />
                <span>Ir a Grupos y Miembros</span>
              </button>
            </section>
          ) : (
            <section className="rounded-xl border border-slate-800/90 bg-[#111827]">
              <div className="flex flex-col justify-between gap-3 border-b border-slate-800/90 p-4 sm:flex-row sm:items-center sm:px-6">
                <div>
                  <h2 className="font-display text-base font-semibold text-slate-100">
                    Seguimiento de estudiantes asignados
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Hacé clic en un estudiante en el panel izquierdo o en
                    &ldquo;Ver ficha&rdquo; para abrir su detalle completo de
                    horas.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setSoloAlertas((v) => !v)}
                  className={`inline-flex h-9 items-center gap-2 self-start whitespace-nowrap rounded-lg border px-3 text-xs font-medium transition-colors sm:self-center ${
                    soloAlertas
                      ? 'border-amber-500/40 bg-amber-500/15 text-amber-200'
                      : 'border-slate-700 bg-[#0B1120] text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {soloAlertas
                      ? 'Mostrando solo con alertas'
                      : 'Filtrar con alertas'}
                  </span>
                </button>
              </div>

              {displayedSummaries.length === 0 ? (
                <div className="px-6 py-12 text-center">
                  <p className="text-sm font-medium text-slate-300">
                    {soloAlertas
                      ? 'No hay estudiantes con alertas activas.'
                      : 'Todavía no agregaste estudiantes a tus grupos.'}
                  </p>
                  {!soloAlertas && (
                    <button
                      type="button"
                      onClick={() => onChangeSubView('grupos')}
                      className="mt-3 h-9 rounded-lg bg-blue-600 px-3.5 text-xs font-medium text-white"
                    >
                      Agregar estudiantes a un grupo
                    </button>
                  )}
                </div>
              ) : (
                <>
                  <DraggableTableScroll className="hidden md:block">
                    <table className="w-full min-w-[900px] text-left text-sm">
                      <thead className="sticky top-0 z-10 bg-[#111827]">
                        <tr className="border-b border-slate-800/90 text-xs font-medium text-slate-400">
                          <th className="px-6 py-3">Estudiante</th>
                          <th className="px-4 py-3">Grupo / Sede</th>
                          <th className="px-4 py-3 text-right">Aprobadas</th>
                          <th className="px-4 py-3 text-right">Pendientes</th>
                          <th className="w-48 px-4 py-3">Avance a meta</th>
                          <th className="px-4 py-3">Última carga / Alerta</th>
                          <th className="px-6 py-3 text-right">Ficha</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70">
                        {displayedSummaries.map((s) => (
                          <tr
                            key={s.estudiante.id}
                            className="transition-colors hover:bg-slate-800/30"
                          >
                            <td className="px-6 py-3.5">
                              <button
                                type="button"
                                onClick={() => onSelectStudent(s.estudiante.id)}
                                className="text-left font-medium text-slate-100 hover:text-blue-300 hover:underline"
                              >
                                {s.estudiante.nombre}
                              </button>
                              <p className="font-mono-tabular text-xs text-slate-400">
                                {s.estudiante.email}
                              </p>
                            </td>
                            <td className="px-4 py-3.5 text-xs">
                              <p className="text-slate-200">
                                {s.grupo?.nombre || 'Sin grupo'}
                              </p>
                              <p className="text-slate-400">
                                {s.sede?.nombre || 'Sin sede asignada'}
                              </p>
                            </td>
                            <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono-tabular text-xs font-semibold text-emerald-400">
                              {formatHours(s.horasAprobadas)}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono-tabular text-xs text-amber-300">
                              {formatHours(s.horasPendientes)}
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="mb-1 flex items-center justify-between text-xs">
                                <span className="font-mono-tabular text-slate-300">
                                  {s.porcentajeAvance}%
                                </span>
                                <span className="font-mono-tabular text-slate-500">
                                  Meta {s.estudiante.meta_horas} hs
                                </span>
                              </div>
                              <ProgressBar
                                value={s.horasAprobadas}
                                max={s.estudiante.meta_horas}
                                heightClass="h-2"
                                tone={
                                  s.alertaAtraso || s.alertaInactividad || !s.sede
                                    ? 'amber'
                                    : 'blue'
                                }
                              />
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="space-y-1">
                                <p className="font-mono-tabular text-xs text-slate-300">
                                  {s.ultimoRegistroFecha
                                    ? formatDateEs(s.ultimoRegistroFecha)
                                    : 'Sin cargas'}
                                </p>
                                {(s.alertaInactividad ||
                                  s.alertaAtraso ||
                                  !s.sede) && (
                                  <div className="inline-flex items-center gap-1.5 rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-xs font-medium text-amber-300">
                                    <AlertTriangle
                                      className="h-3 w-3 shrink-0"
                                      aria-hidden="true"
                                    />
                                    <span>
                                      {!s.sede
                                        ? 'Sin sede asignada'
                                        : s.alertaInactividad &&
                                            s.diasSinCargar !== null
                                          ? `Sin cargar hace ${s.diasSinCargar} días`
                                          : 'Avance atrasado'}
                                    </span>
                                  </div>
                                )}
                              </div>
                            </td>
                            <td className="whitespace-nowrap px-6 py-3.5 text-right">
                              <button
                                type="button"
                                onClick={() => onSelectStudent(s.estudiante.id)}
                                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-blue-500/35 bg-blue-500/15 px-3 text-xs font-medium text-blue-300 transition-colors hover:bg-blue-500/25"
                              >
                                <Eye
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                                <span>Ver ficha</span>
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </DraggableTableScroll>

                  <div className="divide-y divide-slate-800/80 md:hidden">
                    {displayedSummaries.map((s) => (
                      <div key={s.estudiante.id} className="space-y-3 p-4">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <button
                              type="button"
                              onClick={() => onSelectStudent(s.estudiante.id)}
                              className="text-left font-medium text-slate-100 hover:text-blue-300"
                            >
                              {s.estudiante.nombre}
                            </button>
                            <p className="text-xs text-slate-400">
                              {s.grupo?.nombre} ·{' '}
                              {s.sede?.nombre || 'Sin sede'}
                            </p>
                          </div>
                          <span className="font-mono-tabular text-sm font-semibold text-emerald-400">
                            {s.porcentajeAvance}%
                          </span>
                        </div>

                        <ProgressBar
                          value={s.horasAprobadas}
                          max={s.estudiante.meta_horas}
                          showLabels
                          heightClass="h-2"
                          tone={
                            s.alertaAtraso || s.alertaInactividad
                              ? 'amber'
                              : 'blue'
                          }
                        />

                        <div className="flex items-center justify-between pt-1 text-xs text-slate-400">
                          <span>
                            Última carga:{' '}
                            <strong className="font-mono-tabular text-slate-200">
                              {s.ultimoRegistroFecha
                                ? formatDateEs(s.ultimoRegistroFecha)
                                : 'Nunca'}
                            </strong>
                          </span>
                          <button
                            type="button"
                            onClick={() => onSelectStudent(s.estudiante.id)}
                            className="font-medium text-blue-400"
                          >
                            Ver ficha completa
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </section>
          )}
        </div>
      ) : null}

      {subView === 'grupos' && (
        <GruposManagementPanel
          db={db}
          actor={teacher}
          onCreateGrupo={onCreateGrupo}
          onUpdateGrupo={onUpdateGrupo}
          onDeleteGrupo={onDeleteGrupo}
          onAddMemberByEmail={onAddMemberByEmail}
          onCreateUserAndAddToGrupo={onCreateUserAndAddToGrupo}
          onRemoveMemberFromGrupo={onRemoveMemberFromGrupo}
          onChangeMemberPassword={onChangeMemberPassword}
          onUpdateStudentAssignment={onUpdateStudentAssignment}
          onUpdateMetaByGrupo={onUpdateMetaByGrupo}
        />
      )}

      {subView === 'revision' && (
        <CoordinatorReviewView
          db={db}
          actor={teacher}
          onApprove={(id) => onReviewRegistro(id, 'Aprobado')}
          onOpenFeedbackModal={openFeedbackModal}
        />
      )}

      {subView === 'sedes' && (
        <SedesManagementPanel
          db={db}
          sedes={scope.sedes}
          docentesACargo={[teacher]}
          canCreate
          onUpsertSede={onUpsertSede}
          onDeleteSede={onDeleteSede}
        />
      )}

      {subView === 'reportes' && (
        <CoordinatorReportsView
          db={db}
          actor={teacher}
          onNotifyExport={onNotifyExport}
        />
      )}

      {/* Modal de lectura completa de jornada */}
      <Modal
        open={selectedRegistro !== null}
        onClose={() => setSelectedRegistro(null)}
        title="Detalle de jornada registrada"
      >
        {selectedRegistro && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <p className="font-medium text-slate-100">
                  {
                    db.profiles.find(
                      (p) => p.id === selectedRegistro.estudiante_id
                    )?.nombre
                  }
                </p>
                <p className="text-xs text-slate-400">
                  {
                    db.sedes.find((s) => s.id === selectedRegistro.sede_id)
                      ?.nombre
                  }
                </p>
              </div>
              <StatusBadge estado={selectedRegistro.estado} />
            </div>

            <div className="grid grid-cols-3 gap-3 rounded-lg border border-slate-800 bg-[#0B1120] p-3 text-xs">
              <div>
                <span className="text-slate-500">Fecha</span>
                <p className="mt-0.5 font-mono-tabular font-medium text-slate-100">
                  {formatDateEs(selectedRegistro.fecha)}
                </p>
              </div>
              <div>
                <span className="text-slate-500">Horario</span>
                <p className="mt-0.5 font-mono-tabular font-medium text-slate-100">
                  {selectedRegistro.hora_entrada} –{' '}
                  {selectedRegistro.hora_salida}
                </p>
              </div>
              <div>
                <span className="text-slate-500">Duración</span>
                <p className="mt-0.5 font-mono-tabular font-semibold text-blue-300">
                  {formatHours(selectedRegistro.horas_calculadas)}
                </p>
              </div>
            </div>

            <div>
              <p className="text-xs font-medium text-slate-400">
                Tareas realizadas
              </p>
              <p className="mt-1.5 rounded-lg border border-slate-800 bg-[#0B1120] p-3 text-sm leading-relaxed text-slate-200">
                {selectedRegistro.tareas}
              </p>
            </div>

            {selectedRegistro.evidencia_url && (
              <div>
                <p className="text-xs font-medium text-slate-400">
                  Evidencia adjunta
                </p>
                <a
                  href={selectedRegistro.evidencia_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-blue-400 hover:underline"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>{selectedRegistro.evidencia_url}</span>
                </a>
              </div>
            )}

            {selectedRegistro.comentario_coordinador && (
              <div>
                <p className="text-xs font-medium text-slate-400">
                  Devolución
                </p>
                <p className="mt-1 rounded-lg border border-slate-800 bg-[#0B1120] p-3 text-xs text-slate-300">
                  {selectedRegistro.comentario_coordinador}
                </p>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Modal obligatorio para Observar / Rechazar */}
      <Modal
        open={feedbackModal !== null}
        onClose={() => setFeedbackModal(null)}
        title={
          feedbackModal?.action === 'Observado'
            ? 'Observar jornada para corrección'
            : 'Rechazar jornada registrada'
        }
      >
        {feedbackModal && (
          <form onSubmit={handleSubmitFeedback} className="space-y-4" noValidate>
            <div className="rounded-lg border border-slate-800 bg-[#0B1120] p-3.5 text-xs">
              <p className="font-medium text-slate-100">
                {
                  db.profiles.find(
                    (p) => p.id === feedbackModal.registro.estudiante_id
                  )?.nombre
                }
              </p>
              <p className="mt-0.5 font-mono-tabular text-slate-400">
                {formatDateEs(feedbackModal.registro.fecha)} ·{' '}
                {feedbackModal.registro.hora_entrada}–
                {feedbackModal.registro.hora_salida} ·{' '}
                {formatHours(feedbackModal.registro.horas_calculadas)}
              </p>
              <p className="mt-2 text-slate-300">
                {feedbackModal.registro.tareas}
              </p>
            </div>

            {comentarioError && (
              <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
                {comentarioError}
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                {feedbackModal.action === 'Observado'
                  ? 'Comentario de observación (obligatorio)'
                  : 'Motivo de rechazo (obligatorio)'}
              </label>
              <textarea
                required
                rows={4}
                value={comentario}
                onChange={(e) => setComentario(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#0B1120] p-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-800 pt-4">
              <button
                type="button"
                onClick={() => setFeedbackModal(null)}
                className="h-10 rounded-lg border border-slate-700 px-4 text-xs font-medium text-slate-300 hover:bg-slate-800"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className={`h-10 rounded-lg px-4 text-xs font-medium text-white ${
                  feedbackModal.action === 'Observado'
                    ? 'bg-orange-600 hover:bg-orange-500'
                    : 'bg-rose-600 hover:bg-rose-500'
                }`}
              >
                {feedbackModal.action === 'Observado'
                  ? 'Enviar observación'
                  : 'Confirmar rechazo'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
