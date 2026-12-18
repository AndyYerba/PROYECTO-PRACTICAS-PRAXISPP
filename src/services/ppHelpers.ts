import {
  AppDatabase,
  Asignacion,
  Grupo,
  Profile,
  RegistroHoras,
  RegistrosFilter,
  Sede,
  StudentProgressSummary,
} from '../types/pp';

export function calculateHoursBetween(horaEntrada: string, horaSalida: string): number {
  if (!horaEntrada || !horaSalida) return 0;
  const [h1, m1] = horaEntrada.split(':').map(Number);
  const [h2, m2] = horaSalida.split(':').map(Number);
  if (Number.isNaN(h1) || Number.isNaN(m1) || Number.isNaN(h2) || Number.isNaN(m2)) {
    return 0;
  }
  const startMinutes = h1 * 60 + m1;
  const endMinutes = h2 * 60 + m2;
  const diff = endMinutes - startMinutes;
  if (diff <= 0) return 0;
  return Math.round((diff / 60) * 100) / 100;
}

export function formatHours(hours: number): string {
  const rounded = Math.round(hours * 100) / 100;
  return Number.isInteger(rounded) ? `${rounded} hs` : `${rounded.toFixed(1)} hs`;
}

export function formatDateEs(isoDate: string): string {
  if (!isoDate) return '—';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function getTodayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

export function isValidHttpUrl(url: string): boolean {
  if (!url.trim()) return true;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function daysBetweenIso(fromIso: string, toIso: string): number {
  const from = new Date(`${fromIso}T00:00:00`);
  const to = new Date(`${toIso}T00:00:00`);
  const diffMs = to.getTime() - from.getTime();
  return Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
}

export interface ScopedWorkspace {
  grupos: Grupo[];
  grupoIds: Set<string>;
  docentesACargo: Profile[];
  coordinadores: Profile[];
  estudiantes: Profile[];
  asignaciones: Asignacion[];
  sedes: Sede[];
  registros: RegistroHoras[];
}

export function getScopedWorkspace(
  db: AppDatabase,
  actor: Profile
): ScopedWorkspace {
  if (actor.rol === 'docente') {
    const grupos = db.grupos.filter((g) => g.docente_id === actor.id);
    const grupoIds = new Set(grupos.map((g) => g.id));
    const asignaciones = db.asignaciones.filter((a) => grupoIds.has(a.grupo_id));
    const estIds = new Set(asignaciones.map((a) => a.estudiante_id));
    const coordIds = new Set(
      db.grupo_coordinadores
        .filter((gc) => grupoIds.has(gc.grupo_id))
        .map((gc) => gc.coordinador_id)
    );
    const estudiantes = db.profiles.filter(
      (p) => p.rol === 'estudiante' && estIds.has(p.id)
    );
    const coordinadores = db.profiles.filter(
      (p) => p.rol === 'coordinador' && coordIds.has(p.id)
    );
    const sedes = db.sedes.filter((s) => s.docente_id === actor.id);
    const registros = db.registros_horas.filter((r) =>
      estIds.has(r.estudiante_id)
    );

    return {
      grupos,
      grupoIds,
      docentesACargo: [actor],
      coordinadores,
      estudiantes,
      asignaciones,
      sedes,
      registros,
    };
  }

  if (actor.rol === 'coordinador') {
    const myGroupIds = new Set(
      db.grupo_coordinadores
        .filter((gc) => gc.coordinador_id === actor.id)
        .map((gc) => gc.grupo_id)
    );
    const grupos = db.grupos.filter((g) => myGroupIds.has(g.id));
    const ownerDocenteIds = new Set(grupos.map((g) => g.docente_id));
    const docentesACargo = db.profiles.filter((p) => ownerDocenteIds.has(p.id));
    const asignaciones = db.asignaciones.filter((a) =>
      myGroupIds.has(a.grupo_id)
    );
    const estIds = new Set(asignaciones.map((a) => a.estudiante_id));
    const coordIds = new Set(
      db.grupo_coordinadores
        .filter((gc) => myGroupIds.has(gc.grupo_id))
        .map((gc) => gc.coordinador_id)
    );
    const estudiantes = db.profiles.filter(
      (p) => p.rol === 'estudiante' && estIds.has(p.id)
    );
    const coordinadores = db.profiles.filter(
      (p) => p.rol === 'coordinador' && coordIds.has(p.id)
    );
    const sedes = db.sedes.filter((s) => ownerDocenteIds.has(s.docente_id));
    const registros = db.registros_horas.filter((r) =>
      estIds.has(r.estudiante_id)
    );

    return {
      grupos,
      grupoIds: myGroupIds,
      docentesACargo,
      coordinadores,
      estudiantes,
      asignaciones,
      sedes,
      registros,
    };
  }

  return {
    grupos: [],
    grupoIds: new Set(),
    docentesACargo: [],
    coordinadores: [],
    estudiantes: [],
    asignaciones: [],
    sedes: [],
    registros: [],
  };
}

export function computeStudentSummary(
  db: AppDatabase,
  estudianteId: string
): StudentProgressSummary | null {
  const estudiante = db.profiles.find(
    (p) => p.id === estudianteId && p.rol === 'estudiante'
  );
  if (!estudiante) return null;

  const asignacion =
    db.asignaciones.find((a) => a.estudiante_id === estudiante.id) || null;
  const grupo = asignacion
    ? db.grupos.find((g) => g.id === asignacion.grupo_id) || null
    : null;
  const sede =
    asignacion && asignacion.sede_id
      ? db.sedes.find((s) => s.id === asignacion.sede_id) || null
      : null;
  const docente = asignacion
    ? db.profiles.find((p) => p.id === asignacion.docente_id) || null
    : null;

  const coordIds = grupo
    ? new Set(
        db.grupo_coordinadores
          .filter((gc) => gc.grupo_id === grupo.id)
          .map((gc) => gc.coordinador_id)
      )
    : new Set<string>();
  const coordinadores = db.profiles.filter(
    (p) => p.rol === 'coordinador' && coordIds.has(p.id)
  );

  const registros = db.registros_horas.filter(
    (r) => r.estudiante_id === estudiante.id
  );

  let horasAprobadas = 0;
  let horasPendientes = 0;
  let horasObservadas = 0;
  let horasRechazadas = 0;

  for (const reg of registros) {
    if (reg.estado === 'Aprobado') horasAprobadas += reg.horas_calculadas;
    else if (reg.estado === 'Pendiente') horasPendientes += reg.horas_calculadas;
    else if (reg.estado === 'Observado') horasObservadas += reg.horas_calculadas;
    else if (reg.estado === 'Rechazado') horasRechazadas += reg.horas_calculadas;
  }

  horasAprobadas = Math.round(horasAprobadas * 100) / 100;
  horasPendientes = Math.round(horasPendientes * 100) / 100;
  horasObservadas = Math.round(horasObservadas * 100) / 100;
  horasRechazadas = Math.round(horasRechazadas * 100) / 100;

  const meta = Math.max(1, estudiante.meta_horas);
  const horasRestantes = Math.max(0, Math.round((meta - horasAprobadas) * 100) / 100);
  const porcentajeAvance = Math.min(
    100,
    Math.round((horasAprobadas / meta) * 1000) / 10
  );

  const sortedFechas = registros
    .map((r) => r.fecha)
    .sort((a, b) => b.localeCompare(a));
  const ultimoRegistroFecha = sortedFechas[0] || null;
  const today = getTodayIso();
  const diasSinCargar = ultimoRegistroFecha
    ? daysBetweenIso(ultimoRegistroFecha, today)
    : asignacion
      ? daysBetweenIso(asignacion.fecha_inicio, today)
      : null;

  const alertaInactividad =
    diasSinCargar !== null && diasSinCargar >= 7 && horasRestantes > 0;
  const alertaAtraso =
    porcentajeAvance < 15 &&
    horasRestantes > 0 &&
    (diasSinCargar === null || diasSinCargar >= 5);

  return {
    estudiante,
    grupo,
    sede,
    docente,
    coordinadores,
    asignacion,
    horasAprobadas,
    horasPendientes,
    horasObservadas,
    horasRechazadas,
    horasRestantes,
    porcentajeAvance,
    cantidadRegistros: registros.length,
    ultimoRegistroFecha,
    diasSinCargar,
    alertaAtraso,
    alertaInactividad,
  };
}

export function filterRegistros(
  registros: RegistroHoras[],
  db: AppDatabase,
  filters: RegistrosFilter
): RegistroHoras[] {
  const searchLower = filters.search.trim().toLowerCase();

  return registros
    .filter((reg) => {
      if (filters.estudianteId && reg.estudiante_id !== filters.estudianteId) {
        return false;
      }
      if (filters.sedeId && reg.sede_id !== filters.sedeId) {
        return false;
      }
      if (filters.estado !== 'Todos' && reg.estado !== filters.estado) {
        return false;
      }
      if (filters.fechaDesde && reg.fecha < filters.fechaDesde) {
        return false;
      }
      if (filters.fechaHasta && reg.fecha > filters.fechaHasta) {
        return false;
      }

      if (filters.grupoId) {
        const asig = db.asignaciones.find(
          (a) => a.estudiante_id === reg.estudiante_id
        );
        if (!asig || asig.grupo_id !== filters.grupoId) {
          return false;
        }
      }

      const est = db.profiles.find((p) => p.id === reg.estudiante_id);
      if (searchLower) {
        const sede = db.sedes.find((s) => s.id === reg.sede_id);
        const haystack = [
          est?.nombre || '',
          est?.curso || '',
          sede?.nombre || '',
          reg.tareas,
          reg.comentario_coordinador || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(searchLower)) return false;
      }

      return true;
    })
    .sort((a, b) => {
      const dateCmp = b.fecha.localeCompare(a.fecha);
      if (dateCmp !== 0) return dateCmp;
      return b.creado_en.localeCompare(a.creado_en);
    });
}
