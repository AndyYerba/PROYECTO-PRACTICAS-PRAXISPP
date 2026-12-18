import { StudentProgressSummary } from '../types/pp';
import { formatDateEs } from './ppHelpers';

function escapeCsvField(value: string | number): string {
  const str = String(value ?? '');
  if (str.includes(';') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportConsolidatedCsv(
  summaries: StudentProgressSummary[],
  filenamePrefix = 'reporte_practicas_profesionalizantes'
): void {
  const headers = [
    'Estudiante',
    'Email',
    'Grupo',
    'Sede / Empresa',
    'Docente Responsable',
    'Coordinadores',
    'Meta (hs)',
    'Horas Aprobadas',
    'Horas Pendientes',
    'Horas Observadas',
    'Horas Rechazadas',
    'Horas Restantes',
    'Avance (%)',
    'Última Carga',
    'Estado General',
  ];

  const rows = summaries.map((s) => {
    const estadoGeneral =
      s.porcentajeAvance >= 100
        ? 'Meta Cumplida'
        : s.alertaInactividad || s.alertaAtraso
          ? 'Requiere Seguimiento'
          : 'En Curso';

    return [
      s.estudiante.nombre,
      s.estudiante.email,
      s.grupo?.nombre || s.estudiante.curso || 'Sin grupo',
      s.sede?.nombre || 'Sin sede asignada',
      s.docente?.nombre || 'Sin asignar',
      s.coordinadores.map((c) => c.nombre).join(', ') || 'Sin coordinador',
      s.estudiante.meta_horas,
      s.horasAprobadas,
      s.horasPendientes,
      s.horasObservadas,
      s.horasRechazadas,
      s.horasRestantes,
      `${s.porcentajeAvance}%`,
      s.ultimoRegistroFecha ? formatDateEs(s.ultimoRegistroFecha) : 'Sin registros',
      estadoGeneral,
    ]
      .map(escapeCsvField)
      .join(';');
  });

  const csvContent = '\uFEFF' + [headers.join(';'), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  const dateStamp = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.setAttribute('download', `${filenamePrefix}_${dateStamp}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function triggerPrintableReport(): void {
  window.print();
}
