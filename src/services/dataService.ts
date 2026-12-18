import { createSeedDatabase } from '../data/seedData';
import {
  AppDatabase,
  Asignacion,
  EstadoRegistro,
  Grupo,
  GrupoCoordinador,
  Profile,
  RegistroHoras,
  RolUsuario,
  Sede,
} from '../types/pp';
import {
  calculateHoursBetween,
  getScopedWorkspace,
  getTodayIso,
  isValidEmail,
} from './ppHelpers';

const DB_STORAGE_KEY = 'praxispp_db_v2';

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function loadDatabase(): AppDatabase {
  try {
    const raw = localStorage.getItem(DB_STORAGE_KEY);
    if (!raw) {
      const seed = createSeedDatabase();
      localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw) as AppDatabase;
    if (
      !parsed ||
      !Array.isArray(parsed.profiles) ||
      !Array.isArray(parsed.grupos) ||
      !Array.isArray(parsed.grupo_coordinadores) ||
      !Array.isArray(parsed.sedes) ||
      !Array.isArray(parsed.asignaciones) ||
      !Array.isArray(parsed.registros_horas)
    ) {
      const seed = createSeedDatabase();
      localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    return parsed;
  } catch {
    const seed = createSeedDatabase();
    localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(seed));
    return seed;
  }
}

export function saveDatabase(db: AppDatabase): void {
  localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
}

export function resetDemoDatabase(): AppDatabase {
  const seed = createSeedDatabase();
  saveDatabase(seed);
  return seed;
}

// --- Operaciones de Bitácora (Estudiante) ---

export function createRegistroHoras(
  db: AppDatabase,
  actor: Profile,
  input: {
    sede_id: string;
    fecha: string;
    hora_entrada: string;
    hora_salida: string;
    tareas: string;
    evidencia_url?: string;
  }
): AppDatabase {
  if (actor.rol !== 'estudiante') {
    throw new Error('Solo los estudiantes pueden registrar sus jornadas diarias.');
  }
  const horas = calculateHoursBetween(input.hora_entrada, input.hora_salida);
  if (horas <= 0) {
    throw new Error('La hora de salida debe ser posterior a la hora de entrada.');
  }

  const nuevo: RegistroHoras = {
    id: generateId('reg'),
    estudiante_id: actor.id,
    sede_id: input.sede_id,
    fecha: input.fecha,
    hora_entrada: input.hora_entrada,
    hora_salida: input.hora_salida,
    horas_calculadas: horas,
    tareas: input.tareas.trim(),
    evidencia_url: input.evidencia_url?.trim() || undefined,
    estado: 'Pendiente',
    creado_en: new Date().toISOString(),
  };

  const next: AppDatabase = {
    ...db,
    registros_horas: [nuevo, ...db.registros_horas],
  };
  saveDatabase(next);
  return next;
}

export function updateObservedRegistro(
  db: AppDatabase,
  actor: Profile,
  registroId: string,
  input: {
    sede_id: string;
    fecha: string;
    hora_entrada: string;
    hora_salida: string;
    tareas: string;
    evidencia_url?: string;
  }
): AppDatabase {
  if (actor.rol !== 'estudiante') {
    throw new Error('Acción no permitida para tu rol.');
  }
  const existing = db.registros_horas.find((r) => r.id === registroId);
  if (!existing || existing.estudiante_id !== actor.id) {
    throw new Error('Registro no encontrado.');
  }
  if (existing.estado !== 'Observado') {
    throw new Error('Solo podés editar y reenviar registros en estado Observado.');
  }

  const horas = calculateHoursBetween(input.hora_entrada, input.hora_salida);
  if (horas <= 0) {
    throw new Error('La hora de salida debe ser posterior a la hora de entrada.');
  }

  const next: AppDatabase = {
    ...db,
    registros_horas: db.registros_horas.map((r) =>
      r.id === registroId
        ? {
            ...r,
            sede_id: input.sede_id,
            fecha: input.fecha,
            hora_entrada: input.hora_entrada,
            hora_salida: input.hora_salida,
            horas_calculadas: horas,
            tareas: input.tareas.trim(),
            evidencia_url: input.evidencia_url?.trim() || undefined,
            estado: 'Pendiente',
            comentario_coordinador: existing.comentario_coordinador,
          }
        : r
    ),
  };
  saveDatabase(next);
  return next;
}

// Validación de horas (Coordinador de su grupo o Docente administrador)
export function reviewRegistroHoras(
  db: AppDatabase,
  actor: Profile,
  registroId: string,
  nuevoEstado: Extract<EstadoRegistro, 'Aprobado' | 'Observado' | 'Rechazado'>,
  comentario?: string
): AppDatabase {
  if (actor.rol !== 'coordinador' && actor.rol !== 'docente') {
    throw new Error(
      'Permiso denegado: no tenés autorización para validar horas.'
    );
  }

  const target = db.registros_horas.find((r) => r.id === registroId);
  if (!target) {
    throw new Error('Registro de horas no encontrado.');
  }

  const scope = getScopedWorkspace(db, actor);
  const canManageStudent = scope.estudiantes.some(
    (e) => e.id === target.estudiante_id
  );
  if (!canManageStudent) {
    throw new Error(
      'Permiso denegado: este estudiante no pertenece a ninguno de tus grupos.'
    );
  }

  if (
    (nuevoEstado === 'Observado' || nuevoEstado === 'Rechazado') &&
    (!comentario || comentario.trim().length < 5)
  ) {
    throw new Error(
      `Debés ingresar un motivo o comentario obligatorio (mínimo 5 caracteres) al ${
        nuevoEstado === 'Observado' ? 'observar' : 'rechazar'
      } una jornada.`
    );
  }

  const next: AppDatabase = {
    ...db,
    registros_horas: db.registros_horas.map((r) =>
      r.id === registroId
        ? {
            ...r,
            estado: nuevoEstado,
            comentario_coordinador:
              nuevoEstado === 'Aprobado'
                ? comentario?.trim() || undefined
                : comentario?.trim(),
          }
        : r
    ),
  };
  saveDatabase(next);
  return next;
}

// --- Gestión de Grupos (Exclusivo Docente) ---

export function createGrupo(
  db: AppDatabase,
  actor: Profile,
  input: { nombre: string; descripcion?: string }
): { db: AppDatabase; grupo: Grupo } {
  if (actor.rol !== 'docente') {
    throw new Error('Solo el Docente puede crear nuevos grupos.');
  }
  const nombre = input.nombre.trim();
  if (nombre.length < 2) {
    throw new Error('Ingresá un nombre para el grupo.');
  }

  const grupo: Grupo = {
    id: generateId('grp'),
    nombre,
    descripcion: input.descripcion?.trim() || undefined,
    docente_id: actor.id,
    created_at: new Date().toISOString(),
  };

  const next: AppDatabase = {
    ...db,
    grupos: [...db.grupos, grupo],
  };
  saveDatabase(next);
  return { db: next, grupo };
}

export function updateGrupo(
  db: AppDatabase,
  actor: Profile,
  grupoId: string,
  input: { nombre: string; descripcion?: string }
): AppDatabase {
  if (actor.rol !== 'docente') {
    throw new Error('Solo el Docente puede editar grupos.');
  }
  const existing = db.grupos.find((g) => g.id === grupoId);
  if (!existing || existing.docente_id !== actor.id) {
    throw new Error('Grupo no encontrado o sin permisos.');
  }
  const nombre = input.nombre.trim();
  if (nombre.length < 2) {
    throw new Error('Ingresá un nombre válido para el grupo.');
  }

  const next: AppDatabase = {
    ...db,
    grupos: db.grupos.map((g) =>
      g.id === grupoId
        ? { ...g, nombre, descripcion: input.descripcion?.trim() || undefined }
        : g
    ),
  };
  saveDatabase(next);
  return next;
}

export function deleteGrupo(
  db: AppDatabase,
  actor: Profile,
  grupoId: string
): AppDatabase {
  if (actor.rol !== 'docente') {
    throw new Error('Solo el Docente puede eliminar grupos.');
  }
  const existing = db.grupos.find((g) => g.id === grupoId);
  if (!existing || existing.docente_id !== actor.id) {
    throw new Error('Grupo no encontrado o sin permisos.');
  }

  const next: AppDatabase = {
    ...db,
    grupos: db.grupos.filter((g) => g.id !== grupoId),
    grupo_coordinadores: db.grupo_coordinadores.filter(
      (gc) => gc.grupo_id !== grupoId
    ),
    asignaciones: db.asignaciones.filter((a) => a.grupo_id !== grupoId),
  };
  saveDatabase(next);
  return next;
}

// --- Incorporación de Estudiantes y Coordinadores a un Grupo (Docente o Coordinador del Grupo) ---

function assertCanManageGrupo(
  db: AppDatabase,
  actor: Profile,
  grupoId: string
): Grupo {
  const grupo = db.grupos.find((g) => g.id === grupoId);
  if (!grupo) {
    throw new Error('El grupo seleccionado no existe.');
  }
  if (actor.rol === 'docente') {
    if (grupo.docente_id !== actor.id) {
      throw new Error('No tenés permisos sobre este grupo.');
    }
    return grupo;
  }
  if (actor.rol === 'coordinador') {
    const isMember = db.grupo_coordinadores.some(
      (gc) => gc.grupo_id === grupoId && gc.coordinador_id === actor.id
    );
    if (!isMember) {
      throw new Error('No estás asignado como coordinador de este grupo.');
    }
    return grupo;
  }
  throw new Error('Permiso denegado.');
}

export function addMemberByEmailToGrupo(
  db: AppDatabase,
  actor: Profile,
  input: {
    grupo_id: string;
    email: string;
    targetRol: Extract<RolUsuario, 'estudiante' | 'coordinador'>;
    sede_id?: string;
  }
): { db: AppDatabase; member: Profile } {
  const grupo = assertCanManageGrupo(db, actor, input.grupo_id);
  const cleanEmail = input.email.trim().toLowerCase();
  if (!isValidEmail(cleanEmail)) {
    throw new Error('Ingresá un correo electrónico (Gmail/email) válido.');
  }

  const targetUser = db.profiles.find(
    (p) => p.email.toLowerCase() === cleanEmail
  );
  if (!targetUser) {
    throw new Error(
      `No existe ninguna cuenta con el correo ${cleanEmail}. Podés usar la opción "Crear usuario nuevo" para darlo de alta ahora mismo.`
    );
  }
  if (targetUser.rol !== input.targetRol) {
    throw new Error(
      `El correo ${cleanEmail} corresponde a una cuenta con rol "${targetUser.rol}", no "${input.targetRol}".`
    );
  }

  if (input.targetRol === 'coordinador') {
    const alreadyInGroup = db.grupo_coordinadores.some(
      (gc) =>
        gc.grupo_id === grupo.id && gc.coordinador_id === targetUser.id
    );
    if (alreadyInGroup) {
      throw new Error(
        `${targetUser.nombre} ya forma parte de los coordinadores de ${grupo.nombre}.`
      );
    }
    const newLink: GrupoCoordinador = {
      id: generateId('gc'),
      grupo_id: grupo.id,
      coordinador_id: targetUser.id,
      agregado_en: new Date().toISOString(),
    };
    const next: AppDatabase = {
      ...db,
      grupo_coordinadores: [...db.grupo_coordinadores, newLink],
    };
    saveDatabase(next);
    return { db: next, member: targetUser };
  }

  // targetRol === 'estudiante'
  const existingAsig = db.asignaciones.find(
    (a) => a.estudiante_id === targetUser.id
  );
  if (existingAsig) {
    if (existingAsig.docente_id !== grupo.docente_id) {
      throw new Error(
        `${targetUser.nombre} ya se encuentra asignado a otro docente.`
      );
    }
    if (existingAsig.grupo_id === grupo.id) {
      throw new Error(
        `${targetUser.nombre} ya está asignado a ${grupo.nombre}.`
      );
    }
    // Mover a este grupo del mismo docente
    const next: AppDatabase = {
      ...db,
      asignaciones: db.asignaciones.map((a) =>
        a.id === existingAsig.id
          ? {
              ...a,
              grupo_id: grupo.id,
              sede_id: input.sede_id !== undefined ? input.sede_id : a.sede_id,
            }
          : a
      ),
    };
    saveDatabase(next);
    return { db: next, member: targetUser };
  }

  const newAsig: Asignacion = {
    id: generateId('asig'),
    grupo_id: grupo.id,
    estudiante_id: targetUser.id,
    docente_id: grupo.docente_id,
    sede_id: input.sede_id || '',
    fecha_inicio: getTodayIso(),
  };

  const next: AppDatabase = {
    ...db,
    asignaciones: [...db.asignaciones, newAsig],
  };
  saveDatabase(next);
  return { db: next, member: targetUser };
}

export function createUserAndAddToGrupo(
  db: AppDatabase,
  actor: Profile,
  input: {
    grupo_id: string;
    nombre: string;
    email: string;
    password: string;
    targetRol: Extract<RolUsuario, 'estudiante' | 'coordinador'>;
    curso?: string;
    meta_horas?: number;
    sede_id?: string;
  }
): { db: AppDatabase; createdUser: Profile } {
  const grupo = assertCanManageGrupo(db, actor, input.grupo_id);
  const nombre = input.nombre.trim();
  const cleanEmail = input.email.trim().toLowerCase();

  if (nombre.length < 3) {
    throw new Error('Ingresá nombre y apellido completo (mínimo 3 caracteres).');
  }
  if (!isValidEmail(cleanEmail)) {
    throw new Error('Ingresá un correo electrónico válido.');
  }
  if (input.password.trim().length < 6) {
    throw new Error('La contraseña inicial debe tener al menos 6 caracteres.');
  }
  if (db.profiles.some((p) => p.email.toLowerCase() === cleanEmail)) {
    throw new Error(
      `Ya existe una cuenta registrada con ${cleanEmail}. Usá "Agregar por Gmail" para vincularla al grupo.`
    );
  }

  const createdUser: Profile = {
    id: generateId('usr'),
    nombre,
    email: cleanEmail,
    passwordHash: input.password.trim(),
    rol: input.targetRol,
    curso: input.curso?.trim() || grupo.nombre,
    meta_horas:
      input.targetRol === 'estudiante'
        ? Math.max(1, Number(input.meta_horas) || 200)
        : 200,
    activo: true,
    created_at: new Date().toISOString(),
  };

  let nextDb: AppDatabase = {
    ...db,
    profiles: [...db.profiles, createdUser],
  };

  if (input.targetRol === 'coordinador') {
    nextDb = {
      ...nextDb,
      grupo_coordinadores: [
        ...nextDb.grupo_coordinadores,
        {
          id: generateId('gc'),
          grupo_id: grupo.id,
          coordinador_id: createdUser.id,
          agregado_en: new Date().toISOString(),
        },
      ],
    };
  } else {
    nextDb = {
      ...nextDb,
      asignaciones: [
        ...nextDb.asignaciones,
        {
          id: generateId('asig'),
          grupo_id: grupo.id,
          estudiante_id: createdUser.id,
          docente_id: grupo.docente_id,
          sede_id: input.sede_id || '',
          fecha_inicio: getTodayIso(),
        },
      ],
    };
  }

  saveDatabase(nextDb);
  return { db: nextDb, createdUser };
}

export function removeMemberFromGrupo(
  db: AppDatabase,
  actor: Profile,
  input: {
    grupo_id: string;
    userId: string;
    rol: Extract<RolUsuario, 'estudiante' | 'coordinador'>;
  }
): AppDatabase {
  assertCanManageGrupo(db, actor, input.grupo_id);

  if (input.rol === 'coordinador') {
    if (actor.rol === 'coordinador' && actor.id === input.userId) {
      throw new Error('No podés quitarte a vos mismo del grupo.');
    }
    const next: AppDatabase = {
      ...db,
      grupo_coordinadores: db.grupo_coordinadores.filter(
        (gc) =>
          !(gc.grupo_id === input.grupo_id && gc.coordinador_id === input.userId)
      ),
    };
    saveDatabase(next);
    return next;
  }

  const next: AppDatabase = {
    ...db,
    asignaciones: db.asignaciones.filter(
      (a) => !(a.grupo_id === input.grupo_id && a.estudiante_id === input.userId)
    ),
  };
  saveDatabase(next);
  return next;
}

export function changeMemberPassword(
  db: AppDatabase,
  actor: Profile,
  targetUserId: string,
  newPassword: string
): AppDatabase {
  if (actor.rol !== 'docente' && actor.rol !== 'coordinador') {
    throw new Error('Permiso denegado.');
  }
  if (newPassword.trim().length < 6) {
    throw new Error('La nueva contraseña debe tener al menos 6 caracteres.');
  }

  const scope = getScopedWorkspace(db, actor);
  const canManage =
    scope.estudiantes.some((e) => e.id === targetUserId) ||
    scope.coordinadores.some((c) => c.id === targetUserId);

  if (!canManage) {
    throw new Error(
      'No tenés permisos para cambiar la contraseña de este usuario.'
    );
  }

  const next: AppDatabase = {
    ...db,
    profiles: db.profiles.map((p) =>
      p.id === targetUserId ? { ...p, passwordHash: newPassword.trim() } : p
    ),
  };
  saveDatabase(next);
  return next;
}

export function updateStudentAssignmentAndMeta(
  db: AppDatabase,
  actor: Profile,
  input: {
    estudiante_id: string;
    grupo_id: string;
    sede_id: string;
    fecha_inicio: string;
    meta_horas: number;
    curso?: string;
    nombre?: string;
    activo?: boolean;
  }
): AppDatabase {
  const grupo = assertCanManageGrupo(db, actor, input.grupo_id);
  const scope = getScopedWorkspace(db, actor);

  const isManagedStudent = scope.estudiantes.some(
    (e) => e.id === input.estudiante_id
  );
  if (!isManagedStudent) {
    throw new Error('Este estudiante no pertenece a tus grupos.');
  }

  const nextProfiles = db.profiles.map((p) => {
    if (p.id !== input.estudiante_id) return p;
    return {
      ...p,
      nombre: input.nombre?.trim() || p.nombre,
      curso: input.curso !== undefined ? input.curso.trim() : p.curso,
      meta_horas: Math.max(1, Number(input.meta_horas) || p.meta_horas),
      activo: input.activo !== undefined ? input.activo : p.activo,
    };
  });

  const existingAsig = db.asignaciones.find(
    (a) => a.estudiante_id === input.estudiante_id
  );
  const nextAsignaciones = existingAsig
    ? db.asignaciones.map((a) =>
        a.id === existingAsig.id
          ? {
              ...a,
              grupo_id: grupo.id,
              docente_id: grupo.docente_id,
              sede_id: input.sede_id,
              fecha_inicio: input.fecha_inicio || a.fecha_inicio,
            }
          : a
      )
    : [
        ...db.asignaciones,
        {
          id: generateId('asig'),
          grupo_id: grupo.id,
          estudiante_id: input.estudiante_id,
          docente_id: grupo.docente_id,
          sede_id: input.sede_id,
          fecha_inicio: input.fecha_inicio || getTodayIso(),
        },
      ];

  const next: AppDatabase = {
    ...db,
    profiles: nextProfiles,
    asignaciones: nextAsignaciones,
  };
  saveDatabase(next);
  return next;
}

export function updateMetaByGrupo(
  db: AppDatabase,
  actor: Profile,
  grupoId: string,
  metaHoras: number
): { db: AppDatabase; affectedCount: number } {
  if (actor.rol !== 'docente' && actor.rol !== 'coordinador') {
    throw new Error('Permiso denegado.');
  }
  const scope = getScopedWorkspace(db, actor);
  const validMeta = Math.max(1, Number(metaHoras) || 200);

  const targetStudentIds = new Set(
    scope.asignaciones
      .filter((a) => (grupoId === 'TODOS' ? true : a.grupo_id === grupoId))
      .map((a) => a.estudiante_id)
  );

  let affectedCount = 0;
  const nextProfiles = db.profiles.map((p) => {
    if (p.rol === 'estudiante' && targetStudentIds.has(p.id)) {
      affectedCount += 1;
      return { ...p, meta_horas: validMeta };
    }
    return p;
  });

  const next = { ...db, profiles: nextProfiles };
  saveDatabase(next);
  return { db: next, affectedCount };
}

// --- Sedes (Docente y Coordinador asignado) ---

export function upsertSede(
  db: AppDatabase,
  actor: Profile,
  input: {
    id?: string;
    docente_id?: string;
    nombre: string;
    referente: string;
    cupo: number;
    direccion: string;
    activa: boolean;
  }
): AppDatabase {
  if (actor.rol !== 'docente' && actor.rol !== 'coordinador') {
    throw new Error('Permiso denegado.');
  }

  const scope = getScopedWorkspace(db, actor);
  if (actor.rol === 'coordinador' && scope.docentesACargo.length === 0) {
    throw new Error(
      'Debés estar asignado a un grupo por un docente para poder gestionar sedes.'
    );
  }

  const ownerDocenteId =
    actor.rol === 'docente'
      ? actor.id
      : input.docente_id &&
          scope.docentesACargo.some((d) => d.id === input.docente_id)
        ? input.docente_id
        : scope.docentesACargo[0].id;

  if (input.id) {
    const existing = db.sedes.find((s) => s.id === input.id);
    if (!existing) throw new Error('Sede no encontrada.');
    if (!scope.sedes.some((s) => s.id === input.id)) {
      throw new Error('No tenés permisos para editar esta sede.');
    }

    const next: AppDatabase = {
      ...db,
      sedes: db.sedes.map((s) =>
        s.id === input.id
          ? {
              ...s,
              nombre: input.nombre.trim(),
              referente: input.referente.trim(),
              cupo: Math.max(1, Number(input.cupo) || 1),
              direccion: input.direccion.trim(),
              activa: input.activa,
            }
          : s
      ),
    };
    saveDatabase(next);
    return next;
  }

  const created: Sede = {
    id: generateId('sede'),
    docente_id: ownerDocenteId,
    nombre: input.nombre.trim(),
    referente: input.referente.trim(),
    cupo: Math.max(1, Number(input.cupo) || 1),
    direccion: input.direccion.trim(),
    activa: input.activa,
  };
  const next: AppDatabase = {
    ...db,
    sedes: [...db.sedes, created],
  };
  saveDatabase(next);
  return next;
}

export function deleteSede(
  db: AppDatabase,
  actor: Profile,
  sedeId: string
): AppDatabase {
  if (actor.rol !== 'docente' && actor.rol !== 'coordinador') {
    throw new Error('Permiso denegado.');
  }
  const scope = getScopedWorkspace(db, actor);
  if (!scope.sedes.some((s) => s.id === sedeId)) {
    throw new Error('No tenés permisos para eliminar esta sede.');
  }

  const hasAsignaciones = db.asignaciones.some((a) => a.sede_id === sedeId);
  const hasRegistros = db.registros_horas.some((r) => r.sede_id === sedeId);
  if (hasAsignaciones || hasRegistros) {
    throw new Error(
      'Esta sede tiene estudiantes asignados o jornadas registradas. Podés desactivarla desde Editar en lugar de eliminarla.'
    );
  }
  const next: AppDatabase = {
    ...db,
    sedes: db.sedes.filter((s) => s.id !== sedeId),
  };
  saveDatabase(next);
  return next;
}
