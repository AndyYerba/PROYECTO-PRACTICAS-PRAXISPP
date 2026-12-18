/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { AppShell, SidebarStudentItem } from './components/layout/AppShell';
import { ToastContainer } from './components/ui/ToastContainer';
import { AuthPage } from './pages/AuthPage';
import {
  CoordinatorDashboard,
  CoordinatorSubView,
} from './pages/coordinator/CoordinatorDashboard';
import { StudentDashboard } from './pages/student/StudentDashboard';
import {
  TeacherDashboard,
  TeacherSubView,
} from './pages/teacher/TeacherDashboard';
import {
  AppViewId,
  clearSession,
  getDefaultViewForRole,
  isViewAllowedForRole,
  loadSession,
  loginWithCredentials,
  registerAccount,
} from './services/authService';
import {
  addMemberByEmailToGrupo,
  changeMemberPassword,
  createGrupo,
  createRegistroHoras,
  createUserAndAddToGrupo,
  deleteGrupo,
  deleteSede,
  loadDatabase,
  removeMemberFromGrupo,
  resetDemoDatabase,
  reviewRegistroHoras,
  updateGrupo,
  updateMetaByGrupo,
  updateObservedRegistro,
  updateStudentAssignmentAndMeta,
  upsertSede,
} from './services/dataService';
import { computeStudentSummary, getScopedWorkspace } from './services/ppHelpers';
import {
  AppDatabase,
  AuthSession,
  EstadoRegistro,
  RolUsuario,
  ToastMessage,
  ToastType,
} from './types/pp';

function getHashView(): AppViewId | null {
  const hash = window.location.hash.replace('#/', '').trim();
  if (!hash) return null;
  return hash as AppViewId;
}

export default function App() {
  const [db, setDb] = useState<AppDatabase>(() => loadDatabase());
  const [session, setSession] = useState<AuthSession | null>(() => loadSession());
  const [activeView, setActiveView] = useState<AppViewId>('estudiante-panel');
  const [selectedTeacherStudentId, setSelectedTeacherStudentId] = useState<
    string | null
  >(null);
  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const addToast = useCallback(
    (type: ToastType, title: string, description?: string) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, type, title, description }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const currentUser = useMemo(() => {
    if (!session) return null;
    return (
      db.profiles.find((p) => p.id === session.userId && p.activo) || null
    );
  }, [db.profiles, session]);

  // Redirección automática al dashboard del rol y protección de rutas
  useEffect(() => {
    if (!currentUser) {
      if (session) {
        clearSession();
        setSession(null);
      }
      if (window.location.hash !== '#/login') {
        window.location.hash = '#/login';
      }
      return;
    }

    const hashView = getHashView();
    if (hashView && isViewAllowedForRole(currentUser.rol, hashView)) {
      setActiveView(hashView);
    } else {
      const fallback = getDefaultViewForRole(currentUser.rol);
      setActiveView(fallback);
      window.location.hash = `#/${fallback}`;
    }
  }, [currentUser, session]);

  // Escucha cambios manuales de hash para bloquear acceso a rutas de otros roles
  useEffect(() => {
    const handleHashChange = () => {
      if (!currentUser) return;
      const requested = getHashView();
      if (!requested || !isViewAllowedForRole(currentUser.rol, requested)) {
        const allowedDefault = getDefaultViewForRole(currentUser.rol);
        setActiveView(allowedDefault);
        window.location.hash = `#/${allowedDefault}`;
        addToast(
          'warning',
          'Acceso restringido por rol',
          'No tenés permisos para acceder a la vista solicitada.'
        );
      } else {
        setActiveView(requested);
      }
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [currentUser, addToast]);

  const navigateToView = (view: AppViewId) => {
    if (!currentUser) return;
    if (!isViewAllowedForRole(currentUser.rol, view)) {
      addToast('error', 'Permiso denegado', 'Vista no autorizada para tu rol.');
      return;
    }
    setActiveView(view);
    window.location.hash = `#/${view}`;
  };

  // --- Autenticación ---
  const handleLogin = (email: string, password: string) => {
    const { user, session: newSession } = loginWithCredentials(
      db,
      email,
      password
    );
    setSession(newSession);
    setSelectedTeacherStudentId(null);
    const defaultView = getDefaultViewForRole(user.rol);
    setActiveView(defaultView);
    window.location.hash = `#/${defaultView}`;
    addToast(
      'success',
      `Bienvenido, ${user.nombre}`,
      `Sesión iniciada como ${
        user.rol === 'estudiante'
          ? 'Estudiante'
          : user.rol === 'docente'
            ? 'Docente Administrador'
            : 'Coordinador'
      }.`
    );
  };

  const handleRegister = (input: {
    nombre: string;
    email: string;
    password: string;
    rol: RolUsuario;
    curso: string;
  }) => {
    const {
      db: nextDb,
      user,
      session: newSession,
    } = registerAccount(db, input);
    setDb(nextDb);
    setSession(newSession);
    setSelectedTeacherStudentId(null);
    const defaultView = getDefaultViewForRole(user.rol);
    setActiveView(defaultView);
    window.location.hash = `#/${defaultView}`;
    addToast(
      'success',
      'Cuenta creada correctamente',
      `Ingresaste como ${user.nombre} (${user.rol}).`
    );
  };

  const handleLogout = () => {
    clearSession();
    setSession(null);
    setSelectedTeacherStudentId(null);
    setStudentModalOpen(false);
    window.location.hash = '#/login';
    addToast('info', 'Sesión cerrada', 'Podés volver a ingresar cuando quieras.');
  };

  const handleResetDemo = () => {
    const fresh = resetDemoDatabase();
    setDb(fresh);
    setSelectedTeacherStudentId(null);
    addToast(
      'info',
      'Datos de demostración restaurados',
      'Se restablecieron los grupos, sedes, coordinadores y registros iniciales.'
    );
  };

  // --- Acciones Estudiante ---
  const handleCreateRegistro = (data: {
    sede_id: string;
    fecha: string;
    hora_entrada: string;
    hora_salida: string;
    tareas: string;
    evidencia_url?: string;
  }) => {
    if (!currentUser) return;
    try {
      const next = createRegistroHoras(db, currentUser, data);
      setDb(next);
      addToast(
        'success',
        'Jornada registrada',
        'Tu carga quedó en estado Pendiente para revisión.'
      );
    } catch (err) {
      addToast(
        'error',
        'No se pudo registrar la jornada',
        err instanceof Error ? err.message : undefined
      );
    }
  };

  const handleUpdateObservedRegistro = (
    registroId: string,
    data: {
      sede_id: string;
      fecha: string;
      hora_entrada: string;
      hora_salida: string;
      tareas: string;
      evidencia_url?: string;
    }
  ) => {
    if (!currentUser) return;
    try {
      const next = updateObservedRegistro(db, currentUser, registroId, data);
      setDb(next);
      addToast(
        'success',
        'Jornada corregida y reenviada',
        'El registro volvió a estado Pendiente para nueva validación.'
      );
    } catch (err) {
      addToast(
        'error',
        'No se pudo actualizar el registro',
        err instanceof Error ? err.message : undefined
      );
    }
  };

  // --- Validación de Horas (Docente y Coordinador del grupo) ---
  const handleReviewRegistro = (
    registroId: string,
    estado: Extract<EstadoRegistro, 'Aprobado' | 'Observado' | 'Rechazado'>,
    comentario?: string
  ) => {
    if (!currentUser) return;
    try {
      const next = reviewRegistroHoras(
        db,
        currentUser,
        registroId,
        estado,
        comentario
      );
      setDb(next);
      if (estado === 'Aprobado') {
        addToast(
          'success',
          'Jornada aprobada',
          'Las horas se sumaron al progreso del estudiante.'
        );
      } else if (estado === 'Observado') {
        addToast(
          'warning',
          'Jornada observada',
          'El estudiante recibirá tu comentario para corregir y reenviar.'
        );
      } else {
        addToast(
          'info',
          'Jornada rechazada',
          'Se registró el motivo del rechazo.'
        );
      }
    } catch (err) {
      addToast(
        'error',
        'Error al validar jornada',
        err instanceof Error ? err.message : undefined
      );
    }
  };

  // --- Gestión de Grupos y Miembros ---
  const handleCreateGrupo = (input: { nombre: string; descripcion?: string }) => {
    if (!currentUser) return;
    try {
      const { db: next, grupo } = createGrupo(db, currentUser, input);
      setDb(next);
      addToast('success', 'Grupo creado', grupo.nombre);
    } catch (err) {
      addToast(
        'error',
        'No se pudo crear el grupo',
        err instanceof Error ? err.message : undefined
      );
    }
  };

  const handleUpdateGrupo = (
    grupoId: string,
    input: { nombre: string; descripcion?: string }
  ) => {
    if (!currentUser) return;
    try {
      const next = updateGrupo(db, currentUser, grupoId, input);
      setDb(next);
      addToast('success', 'Grupo actualizado', input.nombre);
    } catch (err) {
      addToast(
        'error',
        'No se pudo actualizar el grupo',
        err instanceof Error ? err.message : undefined
      );
    }
  };

  const handleDeleteGrupo = (grupoId: string) => {
    if (!currentUser) return;
    try {
      const target = db.grupos.find((g) => g.id === grupoId);
      const next = deleteGrupo(db, currentUser, grupoId);
      setDb(next);
      setSelectedTeacherStudentId(null);
      addToast('info', 'Grupo eliminado', target?.nombre);
    } catch (err) {
      addToast(
        'error',
        'No se pudo eliminar el grupo',
        err instanceof Error ? err.message : undefined
      );
    }
  };

  const handleAddMemberByEmail = (input: {
    grupo_id: string;
    email: string;
    targetRol: Extract<RolUsuario, 'estudiante' | 'coordinador'>;
    sede_id?: string;
  }) => {
    if (!currentUser) return;
    try {
      const { db: next, member } = addMemberByEmailToGrupo(
        db,
        currentUser,
        input
      );
      setDb(next);
      addToast(
        'success',
        input.targetRol === 'coordinador'
          ? 'Coordinador agregado al grupo'
          : 'Estudiante agregado al grupo',
        `${member.nombre} (${member.email})`
      );
    } catch (err) {
      addToast(
        'error',
        'No se pudo agregar al grupo',
        err instanceof Error ? err.message : undefined
      );
    }
  };

  const handleCreateUserAndAddToGrupo = (input: {
    grupo_id: string;
    nombre: string;
    email: string;
    password: string;
    targetRol: Extract<RolUsuario, 'estudiante' | 'coordinador'>;
    meta_horas?: number;
    sede_id?: string;
  }) => {
    if (!currentUser) return;
    try {
      const { db: next, createdUser } = createUserAndAddToGrupo(
        db,
        currentUser,
        input
      );
      setDb(next);
      addToast(
        'success',
        input.targetRol === 'coordinador'
          ? 'Coordinador creado y asignado'
          : 'Estudiante creado y asignado',
        `${createdUser.nombre} (${createdUser.email})`
      );
    } catch (err) {
      addToast(
        'error',
        'No se pudo crear el usuario',
        err instanceof Error ? err.message : undefined
      );
    }
  };

  const handleRemoveMemberFromGrupo = (input: {
    grupo_id: string;
    userId: string;
    rol: Extract<RolUsuario, 'estudiante' | 'coordinador'>;
  }) => {
    if (!currentUser) return;
    try {
      const target = db.profiles.find((p) => p.id === input.userId);
      const next = removeMemberFromGrupo(db, currentUser, input);
      setDb(next);
      if (selectedTeacherStudentId === input.userId) {
        setSelectedTeacherStudentId(null);
      }
      addToast(
        'info',
        'Miembro quitado del grupo',
        target ? target.nombre : undefined
      );
    } catch (err) {
      addToast(
        'error',
        'No se pudo quitar del grupo',
        err instanceof Error ? err.message : undefined
      );
    }
  };

  const handleChangeMemberPassword = (
    targetUserId: string,
    newPassword: string
  ) => {
    if (!currentUser) return;
    try {
      const target = db.profiles.find((p) => p.id === targetUserId);
      const next = changeMemberPassword(
        db,
        currentUser,
        targetUserId,
        newPassword
      );
      setDb(next);
      addToast(
        'success',
        'Contraseña actualizada',
        target ? `Se cambió la clave de ${target.nombre}.` : undefined
      );
    } catch (err) {
      addToast(
        'error',
        'No se pudo cambiar la contraseña',
        err instanceof Error ? err.message : undefined
      );
    }
  };

  const handleUpdateStudentAssignment = (input: {
    estudiante_id: string;
    grupo_id: string;
    sede_id: string;
    fecha_inicio: string;
    meta_horas: number;
    nombre?: string;
    activo?: boolean;
  }) => {
    if (!currentUser) return;
    try {
      const next = updateStudentAssignmentAndMeta(db, currentUser, input);
      setDb(next);
      addToast('success', 'Datos del estudiante actualizados', input.nombre);
    } catch (err) {
      addToast(
        'error',
        'No se pudo actualizar el estudiante',
        err instanceof Error ? err.message : undefined
      );
    }
  };

  const handleUpdateMetaByGrupo = (grupoId: string, metaHoras: number) => {
    if (!currentUser) return;
    try {
      const { db: next, affectedCount } = updateMetaByGrupo(
        db,
        currentUser,
        grupoId,
        metaHoras
      );
      setDb(next);
      addToast(
        'success',
        'Meta de horas actualizada',
        `Se aplicó ${metaHoras} hs a ${affectedCount} ${
          affectedCount === 1 ? 'estudiante' : 'estudiantes'
        }.`
      );
    } catch (err) {
      addToast(
        'error',
        'No se pudo actualizar la meta',
        err instanceof Error ? err.message : undefined
      );
    }
  };

  // --- Sedes ---
  const handleUpsertSede = (input: {
    id?: string;
    docente_id?: string;
    nombre: string;
    referente: string;
    cupo: number;
    direccion: string;
    activa: boolean;
  }) => {
    if (!currentUser) return;
    try {
      const next = upsertSede(db, currentUser, input);
      setDb(next);
      addToast(
        'success',
        input.id ? 'Sede actualizada' : 'Sede creada',
        input.nombre
      );
    } catch (err) {
      addToast(
        'error',
        'No se pudo guardar la sede',
        err instanceof Error ? err.message : undefined
      );
    }
  };

  const handleDeleteSede = (sedeId: string) => {
    if (!currentUser) return;
    try {
      const target = db.sedes.find((s) => s.id === sedeId);
      const next = deleteSede(db, currentUser, sedeId);
      setDb(next);
      addToast('info', 'Sede eliminada', target?.nombre);
    } catch (err) {
      addToast(
        'error',
        'No se pudo eliminar la sede',
        err instanceof Error ? err.message : undefined
      );
    }
  };

  const handleNotifyExport = (kind: 'csv' | 'pdf', count: number) => {
    if (kind === 'csv') {
      addToast(
        'success',
        'Reporte CSV descargado',
        `Se exportaron ${count} registros listos para abrir en Excel.`
      );
    } else {
      addToast(
        'info',
        'Vista de impresión preparada',
        'Seleccioná "Guardar como PDF" en el diálogo de impresión.'
      );
    }
  };

  const scopedWorkspace = useMemo(() => {
    if (!currentUser) return null;
    if (currentUser.rol !== 'docente' && currentUser.rol !== 'coordinador') {
      return null;
    }
    return getScopedWorkspace(db, currentUser);
  }, [db, currentUser]);

  const pendingReviewCount = useMemo(() => {
    if (!scopedWorkspace) return 0;
    return scopedWorkspace.registros.filter((r) => r.estado === 'Pendiente')
      .length;
  }, [scopedWorkspace]);

  const observedStudentCount = useMemo(() => {
    if (!currentUser || currentUser.rol !== 'estudiante') return 0;
    return db.registros_horas.filter(
      (r) => r.estudiante_id === currentUser.id && r.estado === 'Observado'
    ).length;
  }, [db.registros_horas, currentUser]);

  const teacherAssignedStudents = useMemo<SidebarStudentItem[]>(() => {
    if (!currentUser || currentUser.rol !== 'docente' || !scopedWorkspace) {
      return [];
    }
    return scopedWorkspace.estudiantes
      .map((est) => computeStudentSummary(db, est.id))
      .filter((s): s is NonNullable<typeof s> => s !== null)
      .sort((a, b) => a.estudiante.nombre.localeCompare(b.estudiante.nombre))
      .map((s) => ({
        id: s.estudiante.id,
        nombre: s.estudiante.nombre,
        curso: s.grupo?.nombre || s.estudiante.curso,
        hasAlert: s.alertaAtraso || s.alertaInactividad || !s.sede,
      }));
  }, [db, currentUser, scopedWorkspace]);

  const teacherSubView: TeacherSubView =
    activeView === 'docente-grupos'
      ? 'grupos'
      : activeView === 'docente-revision'
        ? 'revision'
        : activeView === 'docente-sedes'
          ? 'sedes'
          : activeView === 'docente-reportes'
            ? 'reportes'
            : 'seguimiento';

  const coordSubView: CoordinatorSubView =
    activeView === 'coord-revision'
      ? 'revision'
      : activeView === 'coord-gestion'
        ? 'gestion'
        : activeView === 'coord-reportes'
          ? 'reportes'
          : 'resumen';

  return (
    <>
      {!currentUser ? (
        <AuthPage onLogin={handleLogin} onRegister={handleRegister} />
      ) : (
        <AppShell
          user={currentUser}
          activeView={activeView}
          onSelectView={navigateToView}
          onLogout={handleLogout}
          onResetDemo={handleResetDemo}
          pendingReviewCount={pendingReviewCount}
          observedStudentCount={observedStudentCount}
          teacherAssignedStudents={teacherAssignedStudents}
          selectedTeacherStudentId={selectedTeacherStudentId}
          onSelectTeacherStudent={setSelectedTeacherStudentId}
          headerAction={
            currentUser.rol === 'estudiante' ? (
              <button
                type="button"
                onClick={() => setStudentModalOpen(true)}
                className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-600 px-3.5 text-xs font-medium text-white transition-colors hover:bg-blue-500"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Registrar jornada</span>
              </button>
            ) : undefined
          }
        >
          {currentUser.rol === 'estudiante' && (
            <StudentDashboard
              db={db}
              student={currentUser}
              modalOpen={studentModalOpen}
              onOpenModal={() => setStudentModalOpen(true)}
              onCloseModal={() => setStudentModalOpen(false)}
              onCreateRegistro={handleCreateRegistro}
              onUpdateObservedRegistro={handleUpdateObservedRegistro}
            />
          )}

          {currentUser.rol === 'docente' && (
            <TeacherDashboard
              db={db}
              teacher={currentUser}
              subView={teacherSubView}
              selectedStudentId={selectedTeacherStudentId}
              onSelectStudent={setSelectedTeacherStudentId}
              onChangeSubView={(view) =>
                navigateToView(
                  view === 'grupos'
                    ? 'docente-grupos'
                    : view === 'revision'
                      ? 'docente-revision'
                      : view === 'sedes'
                        ? 'docente-sedes'
                        : view === 'reportes'
                          ? 'docente-reportes'
                          : 'docente-seguimiento'
                )
              }
              onReviewRegistro={handleReviewRegistro}
              onCreateGrupo={handleCreateGrupo}
              onUpdateGrupo={handleUpdateGrupo}
              onDeleteGrupo={handleDeleteGrupo}
              onAddMemberByEmail={handleAddMemberByEmail}
              onCreateUserAndAddToGrupo={handleCreateUserAndAddToGrupo}
              onRemoveMemberFromGrupo={handleRemoveMemberFromGrupo}
              onChangeMemberPassword={handleChangeMemberPassword}
              onUpdateStudentAssignment={handleUpdateStudentAssignment}
              onUpdateMetaByGrupo={handleUpdateMetaByGrupo}
              onUpsertSede={handleUpsertSede}
              onDeleteSede={handleDeleteSede}
              onNotifyExport={handleNotifyExport}
            />
          )}

          {currentUser.rol === 'coordinador' && (
            <CoordinatorDashboard
              db={db}
              coordinator={currentUser}
              subView={coordSubView}
              onChangeSubView={(view) =>
                navigateToView(
                  view === 'revision'
                    ? 'coord-revision'
                    : view === 'gestion'
                      ? 'coord-gestion'
                      : view === 'reportes'
                        ? 'coord-reportes'
                        : 'coord-resumen'
                )
              }
              onReviewRegistro={handleReviewRegistro}
              onAddMemberByEmail={handleAddMemberByEmail}
              onCreateUserAndAddToGrupo={handleCreateUserAndAddToGrupo}
              onRemoveMemberFromGrupo={handleRemoveMemberFromGrupo}
              onChangeMemberPassword={handleChangeMemberPassword}
              onUpdateStudentAssignment={handleUpdateStudentAssignment}
              onUpdateMetaByGrupo={handleUpdateMetaByGrupo}
              onUpsertSede={handleUpsertSede}
              onDeleteSede={handleDeleteSede}
              onNotifyExport={handleNotifyExport}
            />
          )}
        </AppShell>
      )}

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
