import { useMemo, useState } from 'react';
import { Download, Printer, Search } from 'lucide-react';
import { DraggableTableScroll } from '../../components/ui/DraggableTableScroll';
import { ProgressBar } from '../../components/ui/ProgressBar';
import {
  exportConsolidatedCsv,
  triggerPrintableReport,
} from '../../services/exportService';
import {
  computeStudentSummary,
  formatDateEs,
  formatHours,
  getScopedWorkspace,
  getTodayIso,
} from '../../services/ppHelpers';
import { AppDatabase, Profile, StudentProgressSummary } from '../../types/pp';

interface CoordinatorReportsViewProps {
  db: AppDatabase;
  actor: Profile;
  onNotifyExport: (kind: 'csv' | 'pdf', count: number) => void;
}

export function CoordinatorReportsView({
  db,
  actor,
  onNotifyExport,
}: CoordinatorReportsViewProps) {
  const scope = useMemo(() => getScopedWorkspace(db, actor), [db, actor]);
  const [grupoFilter, setGrupoFilter] = useState('');
  const [sedeFilter, setSedeFilter] = useState('');
  const [search, setSearch] = useState('');

  const allSummaries = useMemo(() => {
    return scope.estudiantes
      .map((est) => computeStudentSummary(db, est.id))
      .filter((s): s is StudentProgressSummary => s !== null)
      .sort((a, b) => a.estudiante.nombre.localeCompare(b.estudiante.nombre));
  }, [scope.estudiantes, db]);

  const filteredSummaries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allSummaries.filter((s) => {
      if (grupoFilter && s.grupo?.id !== grupoFilter) return false;
      if (sedeFilter && s.sede?.id !== sedeFilter) return false;
      if (q) {
        const text = `${s.estudiante.nombre} ${s.grupo?.nombre || ''} ${
          s.sede?.nombre || ''
        } ${s.docente?.nombre || ''}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }, [allSummaries, grupoFilter, sedeFilter, search]);

  const totals = useMemo(() => {
    return filteredSummaries.reduce(
      (acc, s) => ({
        aprobadas: acc.aprobadas + s.horasAprobadas,
        pendientes: acc.pendientes + s.horasPendientes,
        observadas: acc.observadas + s.horasObservadas,
        meta: acc.meta + s.estudiante.meta_horas,
      }),
      { aprobadas: 0, pendientes: 0, observadas: 0, meta: 0 }
    );
  }, [filteredSummaries]);

  const handleExportCsv = () => {
    exportConsolidatedCsv(filteredSummaries);
    onNotifyExport('csv', filteredSummaries.length);
  };

  const handlePrintPdf = () => {
    onNotifyExport('pdf', filteredSummaries.length);
    setTimeout(() => {
      triggerPrintableReport();
    }, 100);
  };

  const selectedGrupoName = grupoFilter
    ? scope.grupos.find((g) => g.id === grupoFilter)?.nombre
    : null;

  return (
    <div className="space-y-6">
      <div className="hidden print-only mb-4 border-b border-slate-300 pb-4">
        <div className="flex items-baseline justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              PraxisPP — Reporte Consolidado de Prácticas Profesionalizantes
            </h1>
            <p className="mt-1 text-xs text-slate-600">
              Emisión: {formatDateEs(getTodayIso())} · Registros incluidos:{' '}
              {filteredSummaries.length} estudiantes
              {selectedGrupoName ? ` · Grupo: ${selectedGrupoName}` : ''}
            </p>
          </div>
          <p className="text-xs font-medium text-slate-700">
            Documento institucional de seguimiento horario
          </p>
        </div>
      </div>

      <section className="no-print flex flex-col justify-between gap-3 rounded-xl border border-slate-800/90 bg-[#111827] p-4 lg:flex-row lg:items-center">
        <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar estudiante, grupo o sede..."
              className="h-10 w-full rounded-lg border border-slate-700/80 bg-[#0B1120] pl-9 pr-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <select
            aria-label="Filtrar reporte por grupo"
            value={grupoFilter}
            onChange={(e) => setGrupoFilter(e.target.value)}
            className="h-10 w-full rounded-lg border border-slate-700/80 bg-[#0B1120] px-3 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
          >
            <option value="">Todos los grupos</option>
            {scope.grupos.map((g) => (
              <option key={g.id} value={g.id}>
                {g.nombre}
              </option>
            ))}
          </select>

          <select
            aria-label="Filtrar reporte por sede"
            value={sedeFilter}
            onChange={(e) => setSedeFilter(e.target.value)}
            className="h-10 w-full rounded-lg border border-slate-700/80 bg-[#0B1120] px-3 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
          >
            <option value="">Todas las sedes</option>
            {scope.sedes.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nombre}
              </option>
            ))}
          </select>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredSummaries.length === 0}
            className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-lg border border-slate-700 bg-[#0B1120] px-4 text-xs font-medium text-slate-100 transition-colors hover:bg-slate-800 disabled:opacity-50"
          >
            <Download className="h-4 w-4 text-emerald-400" aria-hidden="true" />
            <span>Exportar CSV (Excel)</span>
          </button>

          <button
            type="button"
            onClick={handlePrintPdf}
            disabled={filteredSummaries.length === 0}
            className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-lg bg-blue-600 px-4 text-xs font-medium text-white transition-colors hover:bg-blue-500 disabled:opacity-50"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span>Imprimir / PDF</span>
          </button>
        </div>
      </section>

      <section className="print-surface rounded-xl border border-slate-800/90 bg-[#111827]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/90 px-5 py-4">
          <div>
            <h2 className="print-text-dark font-display text-base font-semibold text-slate-100">
              Resumen consolidado de cumplimiento por estudiante
            </h2>
            <p className="print-text-muted mt-0.5 text-xs text-slate-400 tabular-nums">
              {filteredSummaries.length} estudiantes · Total aprobado:{' '}
              {formatHours(totals.aprobadas)} de {formatHours(totals.meta)}
            </p>
          </div>
        </div>

        {filteredSummaries.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-slate-400">
            No hay estudiantes en tus grupos que coincidan con los filtros del
            reporte.
          </div>
        ) : (
          <DraggableTableScroll>
            <table className="w-full min-w-[980px] text-left text-sm">
              <thead className="sticky top-0 z-10 bg-[#111827] print:static">
                <tr className="border-b border-slate-800/90 text-xs font-medium text-slate-400">
                  <th className="px-5 py-3">Estudiante</th>
                  <th className="px-3 py-3">Grupo</th>
                  <th className="px-3 py-3">Sede / Docente</th>
                  <th className="px-3 py-3 text-right">Meta</th>
                  <th className="px-3 py-3 text-right">Aprobadas</th>
                  <th className="px-3 py-3 text-right">Pendientes</th>
                  <th className="px-3 py-3 text-right">Observadas</th>
                  <th className="px-3 py-3 text-right">Restantes</th>
                  <th className="w-36 px-3 py-3">Cumplimiento</th>
                  <th className="px-5 py-3">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredSummaries.map((s) => {
                  const estadoText =
                    s.porcentajeAvance >= 100
                      ? 'Cumplida'
                      : s.alertaInactividad || s.alertaAtraso
                        ? 'Seguimiento'
                        : 'En curso';
                  return (
                    <tr key={s.estudiante.id} className="hover:bg-slate-800/30">
                      <td className="px-5 py-3.5">
                        <p className="print-text-dark font-medium text-slate-100">
                          {s.estudiante.nombre}
                        </p>
                        <p className="print-text-muted text-xs text-slate-400">
                          {s.estudiante.email}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-xs text-slate-300">
                        {s.grupo?.nombre || 'Sin grupo'}
                      </td>
                      <td className="px-3 py-3.5 text-xs">
                        <p className="print-text-dark text-slate-200">
                          {s.sede?.nombre || 'Sin sede asignada'}
                        </p>
                        <p className="print-text-muted text-slate-400">
                          {s.docente?.nombre || 'Sin docente'}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-right font-mono-tabular text-xs text-slate-300">
                        {s.estudiante.meta_horas} hs
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-right font-mono-tabular text-xs font-semibold text-emerald-400">
                        {formatHours(s.horasAprobadas)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-right font-mono-tabular text-xs text-amber-300">
                        {formatHours(s.horasPendientes)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-right font-mono-tabular text-xs text-orange-300">
                        {formatHours(s.horasObservadas)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-right font-mono-tabular text-xs text-slate-300">
                        {formatHours(s.horasRestantes)}
                      </td>
                      <td className="px-3 py-3.5">
                        <div className="mb-1 flex items-center justify-between text-xs">
                          <span className="font-mono-tabular font-semibold text-slate-200">
                            {s.porcentajeAvance}%
                          </span>
                        </div>
                        <div className="no-print">
                          <ProgressBar
                            value={s.horasAprobadas}
                            max={s.estudiante.meta_horas}
                            heightClass="h-1.5"
                          />
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-xs font-medium">
                        <span
                          className={
                            estadoText === 'Cumplida'
                              ? 'text-emerald-400'
                              : estadoText === 'Seguimiento'
                                ? 'text-amber-300'
                                : 'text-blue-300'
                          }
                        >
                          {estadoText}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </DraggableTableScroll>
        )}
      </section>
    </div>
  );
}
