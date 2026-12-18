import { useEffect, useState } from 'react';
import { Clock, ExternalLink } from 'lucide-react';
import { Modal } from '../ui/Modal';
import {
  calculateHoursBetween,
  formatHours,
  getTodayIso,
  isValidHttpUrl,
} from '../../services/ppHelpers';
import { RegistroHoras, Sede } from '../../types/pp';

interface RegistroJornadaModalProps {
  open: boolean;
  onClose: () => void;
  sedes: Sede[];
  defaultSedeId: string;
  editingRegistro: RegistroHoras | null;
  onSubmit: (data: {
    sede_id: string;
    fecha: string;
    hora_entrada: string;
    hora_salida: string;
    tareas: string;
    evidencia_url?: string;
  }) => void;
}

export function RegistroJornadaModal({
  open,
  onClose,
  sedes,
  defaultSedeId,
  editingRegistro,
  onSubmit,
}: RegistroJornadaModalProps) {
  const activeSedes = sedes.filter(
    (s) => s.activa || s.id === defaultSedeId || s.id === editingRegistro?.sede_id
  );

  const [sedeId, setSedeId] = useState(defaultSedeId);
  const [fecha, setFecha] = useState(getTodayIso());
  const [horaEntrada, setHoraEntrada] = useState('08:30');
  const [horaSalida, setHoraSalida] = useState('13:00');
  const [tareas, setTareas] = useState('');
  const [evidenciaUrl, setEvidenciaUrl] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingRegistro) {
      setSedeId(editingRegistro.sede_id);
      setFecha(editingRegistro.fecha);
      setHoraEntrada(editingRegistro.hora_entrada);
      setHoraSalida(editingRegistro.hora_salida);
      setTareas(editingRegistro.tareas);
      setEvidenciaUrl(editingRegistro.evidencia_url || '');
    } else {
      setSedeId(defaultSedeId || activeSedes[0]?.id || '');
      setFecha(getTodayIso());
      setHoraEntrada('08:30');
      setHoraSalida('13:00');
      setTareas('');
      setEvidenciaUrl('');
    }
  }, [open, editingRegistro, defaultSedeId]);

  const horasCalculadas = calculateHoursBetween(horaEntrada, horaSalida);
  const horarioInvalido = Boolean(horaEntrada && horaSalida && horasCalculadas <= 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!sedeId) {
      setError('Seleccioná una sede o proyecto.');
      return;
    }
    if (!fecha) {
      setError('Indicá la fecha de la jornada.');
      return;
    }
    if (horasCalculadas <= 0) {
      setError(
        'La hora de salida debe ser posterior a la hora de entrada (no se permiten horas negativas ni nulas).'
      );
      return;
    }
    if (tareas.trim().length < 10) {
      setError(
        'Ingresá una descripción detallada de las tareas realizadas (mínimo 10 caracteres).'
      );
      return;
    }
    if (!isValidHttpUrl(evidenciaUrl)) {
      setError(
        'El enlace de evidencia debe ser una URL válida que comience con http:// o https://'
      );
      return;
    }

    onSubmit({
      sede_id: sedeId,
      fecha,
      hora_entrada: horaEntrada,
      hora_salida: horaSalida,
      tareas: tareas.trim(),
      evidencia_url: evidenciaUrl.trim() || undefined,
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        editingRegistro
          ? 'Corregir y reenviar jornada observada'
          : 'Registrar jornada diaria'
      }
      subtitle={
        editingRegistro
          ? 'Actualizá los datos solicitados por Coordinación para una nueva revisión.'
          : 'Completá el detalle de tu práctica realizada en la sede.'
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {editingRegistro?.comentario_coordinador && (
          <div className="rounded-lg border border-orange-500/30 bg-orange-500/10 p-3.5">
            <p className="text-xs font-semibold text-orange-300">
              Observación de Coordinación
            </p>
            <p className="mt-1 text-sm text-orange-100">
              {editingRegistro.comentario_coordinador}
            </p>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-300"
          >
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="reg-fecha"
              className="mb-1.5 block text-xs font-medium text-slate-300"
            >
              Fecha de la jornada
            </label>
            <input
              id="reg-fecha"
              type="date"
              required
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
              className="h-11 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 text-sm text-slate-100 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          <div>
            <label
              htmlFor="reg-sede"
              className="mb-1.5 block text-xs font-medium text-slate-300"
            >
              Sede / Proyecto asignado
            </label>
            <select
              id="reg-sede"
              required
              value={sedeId}
              onChange={(e) => setSedeId(e.target.value)}
              className="h-11 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 text-sm text-slate-100 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              {activeSedes.length === 0 ? (
                <option value="">Sin sedes disponibles</option>
              ) : (
                activeSedes.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nombre}
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div>
            <label
              htmlFor="reg-entrada"
              className="mb-1.5 block text-xs font-medium text-slate-300"
            >
              Hora de entrada
            </label>
            <input
              id="reg-entrada"
              type="time"
              required
              value={horaEntrada}
              onChange={(e) => setHoraEntrada(e.target.value)}
              className="h-11 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 text-sm text-slate-100 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          <div>
            <label
              htmlFor="reg-salida"
              className="mb-1.5 block text-xs font-medium text-slate-300"
            >
              Hora de salida
            </label>
            <input
              id="reg-salida"
              type="time"
              required
              value={horaSalida}
              onChange={(e) => setHoraSalida(e.target.value)}
              className="h-11 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 text-sm text-slate-100 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          <div className="col-span-2 sm:col-span-1">
            <span className="mb-1.5 block text-xs font-medium text-slate-300">
              Total calculado
            </span>
            <div
              className={`flex h-11 items-center gap-2 rounded-lg border px-3 font-mono-tabular text-sm font-semibold ${
                horarioInvalido
                  ? 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                  : 'border-slate-700 bg-[#0B1120] text-emerald-300'
              }`}
            >
              <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {horarioInvalido ? 'Horario inválido' : formatHours(horasCalculadas)}
              </span>
            </div>
          </div>
        </div>

        <div>
          <label
            htmlFor="reg-tareas"
            className="mb-1.5 block text-xs font-medium text-slate-300"
          >
            Descripción detallada de tareas realizadas (obligatorio)
          </label>
          <textarea
            id="reg-tareas"
            required
            rows={4}
            value={tareas}
            onChange={(e) => setTareas(e.target.value)}
            placeholder="Describí las actividades técnicas, herramientas utilizadas y resultados de la jornada..."
            className="w-full rounded-lg border border-slate-700 bg-[#0B1120] p-3 text-sm leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
          <p className="mt-1 text-right text-xs text-slate-500 tabular-nums">
            {tareas.trim().length} caracteres
          </p>
        </div>

        <div>
          <label
            htmlFor="reg-evidencia"
            className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-300"
          >
            <ExternalLink className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span>Evidencia o constancia (URL opcional)</span>
          </label>
          <input
            id="reg-evidencia"
            type="url"
            value={evidenciaUrl}
            onChange={(e) => setEvidenciaUrl(e.target.value)}
            placeholder="https://drive.google.com/... o https://github.com/..."
            className="h-11 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>

        <div className="flex flex-col-reverse gap-2.5 border-t border-slate-800 pt-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="h-11 rounded-lg border border-slate-700 bg-transparent px-4 text-sm font-medium text-slate-300 transition-colors hover:bg-slate-800"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={horarioInvalido}
            className="h-11 rounded-lg bg-blue-600 px-5 text-sm font-medium text-white transition-colors hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {editingRegistro ? 'Guardar y reenviar a revisión' : 'Registrar jornada'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
