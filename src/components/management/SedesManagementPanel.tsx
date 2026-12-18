import { useState } from 'react';
import { Building2, Pencil, Plus, Trash2 } from 'lucide-react';
import { DraggableTableScroll } from '../ui/DraggableTableScroll';
import { Modal } from '../ui/Modal';
import { AppDatabase, Profile, Sede } from '../../types/pp';

interface SedesManagementPanelProps {
  db: AppDatabase;
  sedes: Sede[];
  docentesACargo: Profile[];
  canCreate: boolean;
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
}

export function SedesManagementPanel({
  db,
  sedes,
  docentesACargo,
  canCreate,
  onUpsertSede,
  onDeleteSede,
}: SedesManagementPanelProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSede, setEditingSede] = useState<Sede | null>(null);
  const [nombre, setNombre] = useState('');
  const [referente, setReferente] = useState('');
  const [cupo, setCupo] = useState('5');
  const [direccion, setDireccion] = useState('');
  const [activa, setActiva] = useState(true);
  const [docenteId, setDocenteId] = useState(docentesACargo[0]?.id || '');
  const [error, setError] = useState<string | null>(null);

  const openNew = () => {
    setEditingSede(null);
    setNombre('');
    setReferente('');
    setCupo('5');
    setDireccion('');
    setActiva(true);
    setDocenteId(docentesACargo[0]?.id || '');
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (sede: Sede) => {
    setEditingSede(sede);
    setNombre(sede.nombre);
    setReferente(sede.referente);
    setCupo(String(sede.cupo));
    setDireccion(sede.direccion);
    setActiva(sede.activa);
    setDocenteId(sede.docente_id);
    setError(null);
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (nombre.trim().length < 3) {
      setError('Ingresá el nombre de la sede o empresa.');
      return;
    }
    if (referente.trim().length < 3) {
      setError('Ingresá el referente en sede.');
      return;
    }
    if (direccion.trim().length < 4) {
      setError('Ingresá la dirección.');
      return;
    }
    const cupoNum = Number(cupo);
    if (Number.isNaN(cupoNum) || cupoNum < 1) {
      setError('El cupo debe ser al menos 1.');
      return;
    }

    onUpsertSede({
      id: editingSede?.id,
      docente_id: docenteId || docentesACargo[0]?.id,
      nombre,
      referente,
      cupo: cupoNum,
      direccion,
      activa,
    });
    setModalOpen(false);
  };

  return (
    <section className="rounded-xl border border-slate-800/90 bg-[#111827]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/90 px-5 py-4">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-100">
            Sedes, Empresas y Proyectos
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Espacios habilitados para que los estudiantes realicen sus prácticas.
          </p>
        </div>

        {canCreate && (
          <button
            type="button"
            onClick={openNew}
            className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-600 px-3.5 text-xs font-medium text-white transition-colors hover:bg-blue-500"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Nueva sede</span>
          </button>
        )}
      </div>

      {sedes.length === 0 ? (
        <div className="px-6 py-12 text-center">
          <Building2
            className="mx-auto h-8 w-8 text-slate-600"
            aria-hidden="true"
          />
          <p className="mt-2 text-sm font-medium text-slate-300">
            Todavía no hay sedes registradas.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {canCreate
              ? 'Agregá la primera sede o empresa para asignarla a tus estudiantes.'
              : 'Necesitás estar asignado a un grupo por un docente para gestionar sedes.'}
          </p>
        </div>
      ) : (
        <DraggableTableScroll>
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead className="sticky top-0 z-10 bg-[#111827]">
              <tr className="border-b border-slate-800/90 text-xs font-medium text-slate-400">
                <th className="px-6 py-3">Sede / Empresa</th>
                <th className="px-4 py-3">Referente</th>
                <th className="px-4 py-3">Dirección</th>
                <th className="px-4 py-3 text-right">Cupos</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-6 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {sedes.map((sede) => {
                const ocupados = db.asignaciones.filter(
                  (a) => a.sede_id === sede.id
                ).length;
                return (
                  <tr key={sede.id} className="hover:bg-slate-800/30">
                    <td className="px-6 py-3.5 font-medium text-slate-100">
                      {sede.nombre}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-300">
                      {sede.referente}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-400">
                      {sede.direccion}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono-tabular text-xs text-slate-200">
                      {ocupados} / {sede.cupo}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-xs">
                      <span
                        className={
                          sede.activa ? 'text-emerald-400' : 'text-slate-500'
                        }
                      >
                        {sede.activa ? 'Activa' : 'Inactiva'}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-6 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(sede)}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-700 bg-[#0B1120] px-2.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          <span>Editar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteSede(sede.id)}
                          aria-label={`Eliminar ${sede.nombre}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </DraggableTableScroll>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingSede ? 'Editar sede / proyecto' : 'Nueva sede / proyecto'}
      >
        <form onSubmit={handleSave} className="space-y-4" noValidate>
          {error && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
              {error}
            </div>
          )}

          {docentesACargo.length > 1 && !editingSede && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Docente propietario de la sede
              </label>
              <select
                value={docenteId}
                onChange={(e) => setDocenteId(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
              >
                {docentesACargo.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.nombre}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Nombre de la empresa, institución o proyecto
            </label>
            <input
              type="text"
              required
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Referente en sede
              </label>
              <input
                type="text"
                required
                value={referente}
                onChange={(e) => setReferente(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Cupo máximo de estudiantes
              </label>
              <input
                type="number"
                min={1}
                required
                value={cupo}
                onChange={(e) => setCupo(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Dirección
            </label>
            <input
              type="text"
              required
              value={direccion}
              onChange={(e) => setDireccion(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-200">
            <input
              type="checkbox"
              checked={activa}
              onChange={(e) => setActiva(e.target.checked)}
              className="h-4 w-4 accent-blue-500"
            />
            <span>Sede habilitada para recibir estudiantes</span>
          </label>

          <div className="flex justify-end gap-2 border-t border-slate-800 pt-4">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="h-10 rounded-lg border border-slate-700 px-4 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="h-10 rounded-lg bg-blue-600 px-4 text-xs font-medium text-white hover:bg-blue-500"
            >
              Guardar sede
            </button>
          </div>
        </form>
      </Modal>
    </section>
  );
}
