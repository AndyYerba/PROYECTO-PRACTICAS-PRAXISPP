import { useMemo, useState } from 'react';
import {
  FolderPlus,
  KeyRound,
  MailPlus,
  Pencil,
  SlidersHorizontal,
  Trash2,
  UserMinus,
  UserPlus,
} from 'lucide-react';
import { DraggableTableScroll } from '../ui/DraggableTableScroll';
import { Modal } from '../ui/Modal';
import { getScopedWorkspace, getTodayIso } from '../../services/ppHelpers';
import { AppDatabase, Grupo, Profile, RolUsuario } from '../../types/pp';

interface GruposManagementPanelProps {
  db: AppDatabase;
  actor: Profile;
  onCreateGrupo?: (input: { nombre: string; descripcion?: string }) => void;
  onUpdateGrupo?: (
    grupoId: string,
    input: { nombre: string; descripcion?: string }
  ) => void;
  onDeleteGrupo?: (grupoId: string) => void;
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
    curso?: string;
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
}

export function GruposManagementPanel({
  db,
  actor,
  onCreateGrupo,
  onUpdateGrupo,
  onDeleteGrupo,
  onAddMemberByEmail,
  onCreateUserAndAddToGrupo,
  onRemoveMemberFromGrupo,
  onChangeMemberPassword,
  onUpdateStudentAssignment,
  onUpdateMetaByGrupo,
}: GruposManagementPanelProps) {
  const isDocente = actor.rol === 'docente';
  const scope = useMemo(() => getScopedWorkspace(db, actor), [db, actor]);

  const [selectedGrupoFilter, setSelectedGrupoFilter] = useState<string>('TODOS');

  // Modal Grupo (Docente)
  const [grupoModalOpen, setGrupoModalOpen] = useState(false);
  const [editingGrupo, setEditingGrupo] = useState<Grupo | null>(null);
  const [gNombre, setGNombre] = useState('');
  const [gDesc, setGDesc] = useState('');
  const [gError, setGError] = useState<string | null>(null);

  // Modal Agregar Miembro (Por Gmail existente O Creando nueva cuenta)
  const [memberModalOpen, setMemberModalOpen] = useState(false);
  const [memberMode, setMemberMode] = useState<'email' | 'new'>('email');
  const [memberTargetRol, setMemberTargetRol] = useState<
    'estudiante' | 'coordinador'
  >('estudiante');
  const [memberGrupoId, setMemberGrupoId] = useState('');
  const [memberEmail, setMemberEmail] = useState('');
  const [memberNombre, setMemberNombre] = useState('');
  const [memberPassword, setMemberPassword] = useState('Demo1234!');
  const [memberMeta, setMemberMeta] = useState('200');
  const [memberSedeId, setMemberSedeId] = useState('');
  const [memberError, setMemberError] = useState<string | null>(null);

  // Modal Cambiar Contraseña
  const [passModalUser, setPassModalUser] = useState<Profile | null>(null);
  const [newPass, setNewPass] = useState('');
  const [passError, setPassError] = useState<string | null>(null);

  // Modal Editar Estudiante (Sede, Grupo, Meta)
  const [editStudent, setEditStudent] = useState<Profile | null>(null);
  const [stNombre, setStNombre] = useState('');
  const [stGrupoId, setStGrupoId] = useState('');
  const [stSedeId, setStSedeId] = useState('');
  const [stFechaInicio, setStFechaInicio] = useState(getTodayIso());
  const [stMeta, setStMeta] = useState('200');
  const [stActivo, setStActivo] = useState(true);

  // Modal Meta por Grupo
  const [metaGrupoModalOpen, setMetaGrupoModalOpen] = useState(false);
  const [metaTargetGrupoId, setMetaTargetGrupoId] = useState('TODOS');
  const [metaTargetHours, setMetaTargetHours] = useState('200');

  const activeGrupoFilter =
    selectedGrupoFilter !== 'TODOS' &&
    scope.grupos.some((g) => g.id === selectedGrupoFilter)
      ? selectedGrupoFilter
      : 'TODOS';

  const filteredCoordinatorsWithGroup = useMemo(() => {
    const links = db.grupo_coordinadores.filter((gc) =>
      activeGrupoFilter === 'TODOS'
        ? scope.grupoIds.has(gc.grupo_id)
        : gc.grupo_id === activeGrupoFilter
    );
    return links
      .map((link) => {
        const coord = db.profiles.find((p) => p.id === link.coordinador_id);
        const grupo = scope.grupos.find((g) => g.id === link.grupo_id);
        if (!coord || !grupo) return null;
        return { link, coord, grupo };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => a.coord.nombre.localeCompare(b.coord.nombre));
  }, [db.grupo_coordinadores, db.profiles, activeGrupoFilter, scope]);

  const filteredStudentsWithGroup = useMemo(() => {
    const asigs = scope.asignaciones.filter((a) =>
      activeGrupoFilter === 'TODOS' ? true : a.grupo_id === activeGrupoFilter
    );
    return asigs
      .map((asig) => {
        const est = db.profiles.find((p) => p.id === asig.estudiante_id);
        const grupo = scope.grupos.find((g) => g.id === asig.grupo_id);
        const sede = asig.sede_id
          ? db.sedes.find((s) => s.id === asig.sede_id) || null
          : null;
        if (!est || !grupo) return null;
        return { asig, est, grupo, sede };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => a.est.nombre.localeCompare(b.est.nombre));
  }, [scope, activeGrupoFilter, db.profiles, db.sedes]);

  const openNewGrupoModal = () => {
    setEditingGrupo(null);
    setGNombre('');
    setGDesc('');
    setGError(null);
    setGrupoModalOpen(true);
  };

  const openEditGrupoModal = (grupo: Grupo) => {
    setEditingGrupo(grupo);
    setGNombre(grupo.nombre);
    setGDesc(grupo.descripcion || '');
    setGError(null);
    setGrupoModalOpen(true);
  };

  const handleSaveGrupo = (e: React.FormEvent) => {
    e.preventDefault();
    setGError(null);
    if (gNombre.trim().length < 2) {
      setGError('Ingresá un nombre para el grupo (mínimo 2 caracteres).');
      return;
    }
    try {
      if (editingGrupo) {
        onUpdateGrupo?.(editingGrupo.id, { nombre: gNombre, descripcion: gDesc });
      } else {
        onCreateGrupo?.({ nombre: gNombre, descripcion: gDesc });
      }
      setGrupoModalOpen(false);
    } catch (err) {
      setGError(err instanceof Error ? err.message : 'Error al guardar grupo.');
    }
  };

  const openAddMemberModal = (
    targetRol: 'estudiante' | 'coordinador',
    mode: 'email' | 'new' = 'email'
  ) => {
    const defaultGrupo =
      activeGrupoFilter !== 'TODOS'
        ? activeGrupoFilter
        : scope.grupos[0]?.id || '';
    setMemberTargetRol(targetRol);
    setMemberMode(mode);
    setMemberGrupoId(defaultGrupo);
    setMemberEmail('');
    setMemberNombre('');
    setMemberPassword('Demo1234!');
    setMemberMeta('200');
    setMemberSedeId('');
    setMemberError(null);
    setMemberModalOpen(true);
  };

  const handleSaveMember = (e: React.FormEvent) => {
    e.preventDefault();
    setMemberError(null);

    if (!memberGrupoId) {
      setMemberError('Primero debés seleccionar un grupo.');
      return;
    }

    try {
      if (memberMode === 'email') {
        onAddMemberByEmail({
          grupo_id: memberGrupoId,
          email: memberEmail,
          targetRol: memberTargetRol,
          sede_id: memberTargetRol === 'estudiante' ? memberSedeId : undefined,
        });
      } else {
        onCreateUserAndAddToGrupo({
          grupo_id: memberGrupoId,
          nombre: memberNombre,
          email: memberEmail,
          password: memberPassword,
          targetRol: memberTargetRol,
          meta_horas: Number(memberMeta) || 200,
          sede_id: memberTargetRol === 'estudiante' ? memberSedeId : undefined,
        });
      }
      setMemberModalOpen(false);
    } catch (err) {
      setMemberError(
        err instanceof Error ? err.message : 'No se pudo agregar al grupo.'
      );
    }
  };

  const openChangePasswordModal = (user: Profile) => {
    setPassModalUser(user);
    setNewPass('');
    setPassError(null);
  };

  const handleSavePassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!passModalUser) return;
    setPassError(null);
    if (newPass.trim().length < 6) {
      setPassError('La contraseña debe tener al menos 6 caracteres.');
      return;
    }
    try {
      onChangeMemberPassword(passModalUser.id, newPass);
      setPassModalUser(null);
    } catch (err) {
      setPassError(
        err instanceof Error ? err.message : 'No se pudo actualizar.'
      );
    }
  };

  const openEditStudentModal = (
    est: Profile,
    grupoId: string,
    sedeId: string,
    fechaInicio: string
  ) => {
    setEditStudent(est);
    setStNombre(est.nombre);
    setStGrupoId(grupoId);
    setStSedeId(sedeId);
    setStFechaInicio(fechaInicio || getTodayIso());
    setStMeta(String(est.meta_horas));
    setStActivo(est.activo);
  };

  const handleSaveStudentEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editStudent) return;
    onUpdateStudentAssignment({
      estudiante_id: editStudent.id,
      grupo_id: stGrupoId,
      sede_id: stSedeId,
      fecha_inicio: stFechaInicio,
      meta_horas: Number(stMeta) || 200,
      nombre: stNombre,
      activo: stActivo,
    });
    setEditStudent(null);
  };

  const handleSaveMetaGrupo = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(metaTargetHours);
    if (Number.isNaN(num) || num <= 0) return;
    onUpdateMetaByGrupo(metaTargetGrupoId, num);
    setMetaGrupoModalOpen(false);
  };

  const hasGrupos = scope.grupos.length > 0;

  return (
    <div className="space-y-6">
      {/* Sección de Grupos */}
      <section className="rounded-xl border border-slate-800/90 bg-[#111827] p-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-100">
              {isDocente ? 'Mis Grupos de Prácticas' : 'Grupos Asignados'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              {isDocente
                ? 'Creá grupos primero para organizar y vincular estudiantes y coordinadores por correo.'
                : 'Grupos bajo tu coordinación y docentes responsables.'}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {hasGrupos && (
              <button
                type="button"
                onClick={() => setMetaGrupoModalOpen(true)}
                className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-[#0B1120] px-3 text-xs font-medium text-slate-200 hover:bg-slate-800"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>Meta por grupo</span>
              </button>
            )}
            {isDocente && (
              <button
                type="button"
                onClick={openNewGrupoModal}
                className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-600 px-3.5 text-xs font-medium text-white hover:bg-blue-500"
              >
                <FolderPlus className="h-3.5 w-3.5" />
                <span>Nuevo grupo</span>
              </button>
            )}
          </div>
        </div>

        {!hasGrupos ? (
          <div className="mt-5 rounded-xl border border-slate-800 bg-[#0B1120] px-6 py-10 text-center">
            <p className="text-sm font-medium text-slate-200">
              {isDocente
                ? 'Aún no creaste ningún grupo.'
                : 'Todavía no fuiste asignado a ningún grupo.'}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              {isDocente
                ? 'Para poder agregar estudiantes y coordinadores por su correo electrónico, primero creá un grupo.'
                : `Pedile a tu docente que te agregue a un grupo usando tu correo (${actor.email}).`}
            </p>
            {isDocente && (
              <button
                type="button"
                onClick={openNewGrupoModal}
                className="mt-4 inline-flex h-10 items-center gap-2 rounded-lg bg-blue-600 px-4 text-xs font-medium text-white hover:bg-blue-500"
              >
                <FolderPlus className="h-4 w-4" />
                <span>Crear primer grupo</span>
              </button>
            )}
          </div>
        ) : (
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSelectedGrupoFilter('TODOS')}
              className={`h-9 rounded-lg border px-3 text-xs font-medium transition-colors ${
                activeGrupoFilter === 'TODOS'
                  ? 'border-blue-500/60 bg-blue-600/15 text-blue-300'
                  : 'border-slate-800 bg-[#0B1120] text-slate-400 hover:text-slate-200'
              }`}
            >
              Todos los grupos ({scope.grupos.length})
            </button>

            {scope.grupos.map((g) => {
              const estCount = scope.asignaciones.filter(
                (a) => a.grupo_id === g.id
              ).length;
              const coordCount = db.grupo_coordinadores.filter(
                (gc) => gc.grupo_id === g.id
              ).length;
              const isSelected = activeGrupoFilter === g.id;
              return (
                <div
                  key={g.id}
                  className={`inline-flex items-center gap-1 rounded-lg border p-1 transition-colors ${
                    isSelected
                      ? 'border-blue-500/60 bg-blue-600/15'
                      : 'border-slate-800 bg-[#0B1120]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedGrupoFilter(g.id)}
                    className={`px-2.5 py-1 text-xs font-medium ${
                      isSelected ? 'text-blue-200' : 'text-slate-300'
                    }`}
                  >
                    {g.nombre}{' '}
                    <span className="font-mono-tabular text-slate-500">
                      · {estCount} est / {coordCount} coord
                    </span>
                  </button>
                  {isDocente && (
                    <>
                      <button
                        type="button"
                        onClick={() => openEditGrupoModal(g)}
                        aria-label={`Editar ${g.nombre}`}
                        className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteGrupo?.(g.id)}
                        aria-label={`Eliminar ${g.nombre}`}
                        className="rounded p-1 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {hasGrupos && (
        <>
          {/* Tabla de Coordinadores del Grupo */}
          <section className="rounded-xl border border-slate-800/90 bg-[#111827]">
            <div className="flex flex-col justify-between gap-3 border-b border-slate-800/90 px-5 py-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-100">
                  Coordinadores del grupo
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Puede haber varios coordinadores por grupo. Agregalos ingresando
                  su correo o creando una cuenta nueva.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => openAddMemberModal('coordinador', 'email')}
                  className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-[#0B1120] px-3 text-xs font-medium text-slate-200 hover:bg-slate-800"
                >
                  <MailPlus className="h-3.5 w-3.5" />
                  <span>Agregar por Gmail</span>
                </button>
                <button
                  type="button"
                  onClick={() => openAddMemberModal('coordinador', 'new')}
                  className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-600 px-3 text-xs font-medium text-white hover:bg-blue-500"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>Nuevo coordinador</span>
                </button>
              </div>
            </div>

            {filteredCoordinatorsWithGroup.length === 0 ? (
              <div className="px-6 py-10 text-center text-xs text-slate-400">
                No hay coordinadores asignados en este filtro todavía.
              </div>
            ) : (
              <DraggableTableScroll>
                <table className="w-full min-w-[740px] text-left text-sm">
                  <thead className="sticky top-0 z-10 bg-[#111827]">
                    <tr className="border-b border-slate-800/90 text-xs font-medium text-slate-400">
                      <th className="px-6 py-3">Coordinador</th>
                      <th className="px-4 py-3">Correo (Gmail)</th>
                      <th className="px-4 py-3">Grupo asignado</th>
                      <th className="px-4 py-3">Estado</th>
                      <th className="px-6 py-3 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {filteredCoordinatorsWithGroup.map(
                      ({ link, coord, grupo }) => (
                        <tr key={link.id} className="hover:bg-slate-800/30">
                          <td className="px-6 py-3.5 font-medium text-slate-100">
                            {coord.nombre}
                            {coord.id === actor.id && (
                              <span className="ml-2 text-xs font-normal text-blue-400">
                                (Vos)
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3.5 font-mono-tabular text-xs text-slate-300">
                            {coord.email}
                          </td>
                          <td className="px-4 py-3.5 text-xs text-slate-300">
                            {grupo.nombre}
                          </td>
                          <td className="px-4 py-3.5 text-xs">
                            <span
                              className={
                                coord.activo
                                  ? 'text-emerald-400'
                                  : 'text-slate-500'
                              }
                            >
                              {coord.activo ? 'Activo' : 'Inactivo'}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-6 py-3.5 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openChangePasswordModal(coord)}
                                className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-700 bg-[#0B1120] px-2.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
                              >
                                <KeyRound className="h-3.5 w-3.5" />
                                <span>Contraseña</span>
                              </button>
                              {!(
                                actor.rol === 'coordinador' &&
                                coord.id === actor.id
                              ) && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onRemoveMemberFromGrupo({
                                      grupo_id: grupo.id,
                                      userId: coord.id,
                                      rol: 'coordinador',
                                    })
                                  }
                                  title="Quitar coordinador de este grupo"
                                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 text-xs font-medium text-rose-300 hover:bg-rose-500/20"
                                >
                                  <UserMinus className="h-3.5 w-3.5" />
                                  <span>Quitar</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      )
                    )}
                  </tbody>
                </table>
              </DraggableTableScroll>
            )}
          </section>

          {/* Tabla de Estudiantes del Grupo */}
          <section className="rounded-xl border border-slate-800/90 bg-[#111827]">
            <div className="flex flex-col justify-between gap-3 border-b border-slate-800/90 px-5 py-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-100">
                  Estudiantes del grupo
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Vinculá estudiantes existentes por Gmail o creá alumnos nuevos,
                  asignales sede y gestioná sus contraseñas.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => openAddMemberModal('estudiante', 'email')}
                  className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-[#0B1120] px-3 text-xs font-medium text-slate-200 hover:bg-slate-800"
                >
                  <MailPlus className="h-3.5 w-3.5" />
                  <span>Agregar por Gmail</span>
                </button>
                <button
                  type="button"
                  onClick={() => openAddMemberModal('estudiante', 'new')}
                  className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-600 px-3 text-xs font-medium text-white hover:bg-blue-500"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>Nuevo estudiante</span>
                </button>
              </div>
            </div>

            {filteredStudentsWithGroup.length === 0 ? (
              <div className="px-6 py-10 text-center text-xs text-slate-400">
                No hay estudiantes cargados en este grupo todavía.
              </div>
            ) : (
              <DraggableTableScroll>
                <table className="w-full min-w-[880px] text-left text-sm">
                  <thead className="sticky top-0 z-10 bg-[#111827]">
                    <tr className="border-b border-slate-800/90 text-xs font-medium text-slate-400">
                      <th className="px-6 py-3">Estudiante</th>
                      <th className="px-4 py-3">Correo (Gmail)</th>
                      <th className="px-4 py-3">Grupo</th>
                      <th className="px-4 py-3">Sede asignada</th>
                      <th className="px-4 py-3 text-right">Meta</th>
                      <th className="px-6 py-3 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {filteredStudentsWithGroup.map(
                      ({ asig, est, grupo, sede }) => (
                        <tr key={est.id} className="hover:bg-slate-800/30">
                          <td className="px-6 py-3.5 font-medium text-slate-100">
                            {est.nombre}
                          </td>
                          <td className="px-4 py-3.5 font-mono-tabular text-xs text-slate-300">
                            {est.email}
                          </td>
                          <td className="px-4 py-3.5 text-xs text-slate-300">
                            {grupo.nombre}
                          </td>
                          <td className="px-4 py-3.5 text-xs">
                            {sede ? (
                              <span className="text-slate-200">
                                {sede.nombre}
                              </span>
                            ) : (
                              <span className="text-amber-300">
                                Sin sede asignada
                              </span>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono-tabular text-xs font-semibold text-slate-200">
                            {est.meta_horas} hs
                          </td>
                          <td className="whitespace-nowrap px-6 py-3.5 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  openEditStudentModal(
                                    est,
                                    grupo.id,
                                    asig.sede_id,
                                    asig.fecha_inicio
                                  )
                                }
                                className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-700 bg-[#0B1120] px-2.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                                <span>Sede / Meta</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => openChangePasswordModal(est)}
                                className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-700 bg-[#0B1120] px-2.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
                              >
                                <KeyRound className="h-3.5 w-3.5" />
                                <span>Contraseña</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onRemoveMemberFromGrupo({
                                    grupo_id: grupo.id,
                                    userId: est.id,
                                    rol: 'estudiante',
                                  })
                                }
                                title="Quitar estudiante del grupo"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20"
                              >
                                <UserMinus className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    )}
                  </tbody>
                </table>
              </DraggableTableScroll>
            )}
          </section>
        </>
      )}

      {/* Modal Crear/Editar Grupo */}
      <Modal
        open={grupoModalOpen}
        onClose={() => setGrupoModalOpen(false)}
        title={editingGrupo ? 'Editar grupo' : 'Crear nuevo grupo'}
        subtitle="Los grupos organizan a tus estudiantes y coordinadores asignados."
      >
        <form onSubmit={handleSaveGrupo} className="space-y-4" noValidate>
          {gError && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
              {gError}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Nombre del grupo
            </label>
            <input
              type="text"
              required
              value={gNombre}
              onChange={(e) => setGNombre(e.target.value)}
              placeholder="Ej. Grupo 6° 1ª Informática"
              className="h-10 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Descripción (opcional)
            </label>
            <input
              type="text"
              value={gDesc}
              onChange={(e) => setGDesc(e.target.value)}
              placeholder="Ej. Prácticas de desarrollo y soporte técnico"
              className="h-10 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-800 pt-4">
            <button
              type="button"
              onClick={() => setGrupoModalOpen(false)}
              className="h-10 rounded-lg border border-slate-700 px-4 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="h-10 rounded-lg bg-blue-600 px-4 text-xs font-medium text-white hover:bg-blue-500"
            >
              {editingGrupo ? 'Guardar cambios' : 'Crear grupo'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Agregar Miembro (Por Gmail o Nuevo Usuario) */}
      <Modal
        open={memberModalOpen}
        onClose={() => setMemberModalOpen(false)}
        title={
          memberTargetRol === 'coordinador'
            ? 'Agregar coordinador al grupo'
            : 'Agregar estudiante al grupo'
        }
        subtitle="Vinculá una cuenta existente ingresando su correo o creá un usuario nuevo."
      >
        <div className="mb-4 grid grid-cols-2 gap-1 rounded-lg border border-slate-800 bg-[#0B1120] p-1">
          <button
            type="button"
            onClick={() => {
              setMemberMode('email');
              setMemberError(null);
            }}
            className={`h-9 rounded-md text-xs font-medium transition-colors ${
              memberMode === 'email'
                ? 'bg-slate-800 text-slate-100'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Agregar por Gmail existente
          </button>
          <button
            type="button"
            onClick={() => {
              setMemberMode('new');
              setMemberError(null);
            }}
            className={`h-9 rounded-md text-xs font-medium transition-colors ${
              memberMode === 'new'
                ? 'bg-slate-800 text-slate-100'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Crear usuario nuevo
          </button>
        </div>

        <form onSubmit={handleSaveMember} className="space-y-4" noValidate>
          {memberError && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
              {memberError}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Grupo destino
            </label>
            <select
              value={memberGrupoId}
              onChange={(e) => setMemberGrupoId(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
            >
              {scope.grupos.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.nombre}
                </option>
              ))}
            </select>
          </div>

          {memberMode === 'new' && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Nombre y apellido
              </label>
              <input
                type="text"
                required
                value={memberNombre}
                onChange={(e) => setMemberNombre(e.target.value)}
                placeholder="Ej. Julieta Paredes"
                className="h-10 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Correo electrónico (Gmail / institucional)
            </label>
            <input
              type="email"
              required
              value={memberEmail}
              onChange={(e) => setMemberEmail(e.target.value)}
              placeholder="persona@gmail.com"
              className="h-10 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
            />
          </div>

          {memberMode === 'new' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Contraseña inicial
                </label>
                <input
                  type="text"
                  required
                  value={memberPassword}
                  onChange={(e) => setMemberPassword(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
                />
              </div>

              {memberTargetRol === 'estudiante' && (
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Meta de horas
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={memberMeta}
                    onChange={(e) => setMemberMeta(e.target.value)}
                    className="h-10 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              )}
            </div>
          )}

          {memberTargetRol === 'estudiante' && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Sede asignada (opcional)
              </label>
              <select
                value={memberSedeId}
                onChange={(e) => setMemberSedeId(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
              >
                <option value="">Asignar sede más tarde</option>
                {scope.sedes
                  .filter((s) => s.activa)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nombre}
                    </option>
                  ))}
              </select>
            </div>
          )}

          <div className="flex justify-end gap-2 border-t border-slate-800 pt-4">
            <button
              type="button"
              onClick={() => setMemberModalOpen(false)}
              className="h-10 rounded-lg border border-slate-700 px-4 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="h-10 rounded-lg bg-blue-600 px-4 text-xs font-medium text-white hover:bg-blue-500"
            >
              {memberMode === 'email' ? 'Agregar al grupo' : 'Crear y agregar'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Cambiar Contraseña */}
      <Modal
        open={passModalUser !== null}
        onClose={() => setPassModalUser(null)}
        title="Cambiar contraseña"
        subtitle={
          passModalUser
            ? `Usuario: ${passModalUser.nombre} (${passModalUser.email})`
            : undefined
        }
      >
        <form onSubmit={handleSavePassword} className="space-y-4" noValidate>
          {passError && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
              {passError}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Nueva contraseña (mínimo 6 caracteres)
            </label>
            <input
              type="text"
              required
              value={newPass}
              onChange={(e) => setNewPass(e.target.value)}
              placeholder="Ingresá la nueva contraseña"
              className="h-10 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-800 pt-4">
            <button
              type="button"
              onClick={() => setPassModalUser(null)}
              className="h-10 rounded-lg border border-slate-700 px-4 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="h-10 rounded-lg bg-blue-600 px-4 text-xs font-medium text-white hover:bg-blue-500"
            >
              Guardar contraseña
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Editar Estudiante (Sede, Grupo, Meta) */}
      <Modal
        open={editStudent !== null}
        onClose={() => setEditStudent(null)}
        title="Configurar estudiante"
        subtitle={editStudent?.email}
      >
        <form onSubmit={handleSaveStudentEdit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Nombre y apellido
            </label>
            <input
              type="text"
              required
              value={stNombre}
              onChange={(e) => setStNombre(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Grupo
              </label>
              <select
                value={stGrupoId}
                onChange={(e) => setStGrupoId(e.target.value)}
                disabled={!isDocente}
                className="h-10 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 text-sm text-slate-100 focus:border-blue-500 focus:outline-none disabled:opacity-60"
              >
                {scope.grupos.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.nombre}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Meta individual de horas
              </label>
              <input
                type="number"
                min={1}
                required
                value={stMeta}
                onChange={(e) => setStMeta(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Sede / Empresa asignada
            </label>
            <select
              value={stSedeId}
              onChange={(e) => setStSedeId(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
            >
              <option value="">Sin sede asignada</option>
              {scope.sedes
                .filter((s) => s.activa || s.id === stSedeId)
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nombre}
                  </option>
                ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Fecha de inicio
              </label>
              <input
                type="date"
                value={stFechaInicio}
                onChange={(e) => setStFechaInicio(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 pt-6 text-sm text-slate-200">
              <input
                type="checkbox"
                checked={stActivo}
                onChange={(e) => setStActivo(e.target.checked)}
                className="h-4 w-4 accent-blue-500"
              />
              <span>Cuenta activa</span>
            </label>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-800 pt-4">
            <button
              type="button"
              onClick={() => setEditStudent(null)}
              className="h-10 rounded-lg border border-slate-700 px-4 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="h-10 rounded-lg bg-blue-600 px-4 text-xs font-medium text-white hover:bg-blue-500"
            >
              Guardar cambios
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Meta por Grupo */}
      <Modal
        open={metaGrupoModalOpen}
        onClose={() => setMetaGrupoModalOpen(false)}
        title="Configurar meta de horas por grupo"
        subtitle="Actualizá la meta total de horas para todo un grupo o todos tus estudiantes."
      >
        <form onSubmit={handleSaveMetaGrupo} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Grupo
            </label>
            <select
              value={metaTargetGrupoId}
              onChange={(e) => setMetaTargetGrupoId(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
            >
              <option value="TODOS">Todos mis grupos</option>
              {scope.grupos.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.nombre}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Nueva meta total de horas
            </label>
            <input
              type="number"
              min={1}
              required
              value={metaTargetHours}
              onChange={(e) => setMetaTargetHours(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-800 pt-4">
            <button
              type="button"
              onClick={() => setMetaGrupoModalOpen(false)}
              className="h-10 rounded-lg border border-slate-700 px-4 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="h-10 rounded-lg bg-blue-600 px-4 text-xs font-medium text-white hover:bg-blue-500"
            >
              Aplicar meta
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
