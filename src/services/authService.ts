import { AppDatabase, AuthSession, Profile, RolUsuario } from '../types/pp';
import { saveDatabase } from './dataService';
import { isValidEmail } from './ppHelpers';

const SESSION_STORAGE_KEY = 'praxispp_session_v2';

export function loadSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (!parsed?.userId || !parsed?.rol) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveSession(session: AuthSession): void {
  localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
}

export function clearSession(): void {
  localStorage.removeItem(SESSION_STORAGE_KEY);
}

export function loginWithCredentials(
  db: AppDatabase,
  email: string,
  password: string
): { user: Profile; session: AuthSession } {
  const normalizedEmail = email.trim().toLowerCase();
  if (!isValidEmail(normalizedEmail)) {
    throw new Error('Ingresá un correo electrónico con formato válido.');
  }
  if (!password || password.length < 6) {
    throw new Error('La contraseña debe tener al menos 6 caracteres.');
  }

  const user = db.profiles.find(
    (p) => p.email.toLowerCase() === normalizedEmail
  );
  if (!user) {
    throw new Error('No existe una cuenta registrada con ese correo electrónico.');
  }
  if (!user.activo) {
    throw new Error('Tu cuenta se encuentra inactiva. Contactá a tu docente.');
  }
  if (user.passwordHash !== password) {
    throw new Error('La contraseña ingresada es incorrecta.');
  }

  const session: AuthSession = {
    userId: user.id,
    rol: user.rol,
    loginAt: new Date().toISOString(),
  };
  saveSession(session);
  return { user, session };
}

export function registerAccount(
  db: AppDatabase,
  input: {
    nombre: string;
    email: string;
    password: string;
    rol: RolUsuario;
    curso: string;
  }
): { db: AppDatabase; user: Profile; session: AuthSession } {
  const nombre = input.nombre.trim();
  const email = input.email.trim().toLowerCase();
  const curso = input.curso.trim();

  if (nombre.length < 3) {
    throw new Error('Ingresá tu nombre y apellido completo.');
  }
  if (!isValidEmail(email)) {
    throw new Error('Ingresá un correo electrónico válido.');
  }
  if (input.password.length < 6) {
    throw new Error('La contraseña debe tener al menos 6 caracteres.');
  }

  const exists = db.profiles.some((p) => p.email.toLowerCase() === email);
  if (exists) {
    throw new Error('Ese correo electrónico ya se encuentra registrado.');
  }

  // Al registrarse un docente o coordinador nuevo, comienza vacío (sin grupos, alumnos ni sedes).
  const newUser: Profile = {
    id: `usr-${Date.now().toString(36)}`,
    nombre,
    email,
    passwordHash: input.password,
    rol: input.rol,
    curso:
      curso ||
      (input.rol === 'docente'
        ? 'Docente Responsable'
        : input.rol === 'coordinador'
          ? 'Coordinador de Grupo'
          : 'Sin grupo asignado'),
    meta_horas: 200,
    activo: true,
    created_at: new Date().toISOString(),
  };

  const nextDb: AppDatabase = {
    ...db,
    profiles: [...db.profiles, newUser],
  };
  saveDatabase(nextDb);

  const session: AuthSession = {
    userId: newUser.id,
    rol: newUser.rol,
    loginAt: new Date().toISOString(),
  };
  saveSession(session);

  return { db: nextDb, user: newUser, session };
}

export type AppViewId =
  | 'estudiante-panel'
  | 'docente-seguimiento'
  | 'docente-grupos'
  | 'docente-revision'
  | 'docente-sedes'
  | 'docente-reportes'
  | 'coord-resumen'
  | 'coord-revision'
  | 'coord-gestion'
  | 'coord-reportes';

const ROLE_ALLOWED_VIEWS: Record<RolUsuario, AppViewId[]> = {
  estudiante: ['estudiante-panel'],
  docente: [
    'docente-seguimiento',
    'docente-grupos',
    'docente-revision',
    'docente-sedes',
    'docente-reportes',
  ],
  coordinador: [
    'coord-resumen',
    'coord-revision',
    'coord-gestion',
    'coord-reportes',
  ],
};

export function getDefaultViewForRole(rol: RolUsuario): AppViewId {
  return ROLE_ALLOWED_VIEWS[rol][0];
}

export function isViewAllowedForRole(rol: RolUsuario, view: AppViewId): boolean {
  return ROLE_ALLOWED_VIEWS[rol].includes(view);
}
