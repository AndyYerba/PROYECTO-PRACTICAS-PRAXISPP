export type RolUsuario = 'estudiante' | 'docente' | 'coordinador';

export type EstadoRegistro = 'Pendiente' | 'Aprobado' | 'Observado' | 'Rechazado';

export interface Profile {
  id: string;
  nombre: string;
  email: string;
  passwordHash: string; // Demo authentication password storage
  rol: RolUsuario;
  curso: string;
  meta_horas: number; // Por defecto 200hs para estudiantes
  activo: boolean;
  created_at: string;
}

export interface Grupo {
  id: string;
  nombre: string;
  descripcion?: string;
  docente_id: string;
  created_at: string;
}

export interface GrupoCoordinador {
  id: string;
  grupo_id: string;
  coordinador_id: string;
  agregado_en: string;
}

export interface Sede {
  id: string;
  docente_id: string;
  nombre: string;
  referente: string;
  cupo: number;
  direccion: string;
  activa: boolean;
}

export interface Asignacion {
  id: string;
  grupo_id: string;
  estudiante_id: string;
  docente_id: string;
  sede_id: string; // Vacío '' si aún no tiene sede asignada dentro del grupo
  fecha_inicio: string; // YYYY-MM-DD
}

export interface RegistroHoras {
  id: string;
  estudiante_id: string;
  sede_id: string;
  fecha: string; // YYYY-MM-DD
  hora_entrada: string; // HH:mm
  hora_salida: string; // HH:mm
  horas_calculadas: number;
  tareas: string;
  evidencia_url?: string;
  estado: EstadoRegistro;
  comentario_coordinador?: string;
  creado_en: string;
}

export interface AuthSession {
  userId: string;
  rol: RolUsuario;
  loginAt: string;
}

export interface AppDatabase {
  profiles: Profile[];
  grupos: Grupo[];
  grupo_coordinadores: GrupoCoordinador[];
  sedes: Sede[];
  asignaciones: Asignacion[];
  registros_horas: RegistroHoras[];
}

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastMessage {
  id: string;
  type: ToastType;
  title: string;
  description?: string;
}

export interface StudentProgressSummary {
  estudiante: Profile;
  grupo: Grupo | null;
  sede: Sede | null;
  docente: Profile | null;
  coordinadores: Profile[];
  asignacion: Asignacion | null;
  horasAprobadas: number;
  horasPendientes: number;
  horasObservadas: number;
  horasRechazadas: number;
  horasRestantes: number;
  porcentajeAvance: number;
  cantidadRegistros: number;
  ultimoRegistroFecha: string | null;
  diasSinCargar: number | null;
  alertaAtraso: boolean;
  alertaInactividad: boolean;
}

export interface RegistrosFilter {
  search: string;
  estudianteId: string;
  grupoId: string;
  sedeId: string;
  estado: EstadoRegistro | 'Todos';
  fechaDesde: string;
  fechaHasta: string;
}
