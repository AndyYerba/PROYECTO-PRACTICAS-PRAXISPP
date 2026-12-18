import { useMemo, useState } from 'react';
import { GruposManagementPanel } from '../../components/management/GruposManagementPanel';
import { SedesManagementPanel } from '../../components/management/SedesManagementPanel';
import { Modal } from '../../components/ui/Modal';
import {
  formatDateEs,
  formatHours,
  getScopedWorkspace,
} from '../../services/ppHelpers';
import {
  AppDatabase,
  EstadoRegistro,
  Profile,
  RegistroHoras,
  RolUsuario,
} from '../../types/pp';
import { CoordinatorOverviewView } from './CoordinatorOverviewView';
import { CoordinatorReportsView } from './CoordinatorReportsView';
import { CoordinatorReviewView } from './CoordinatorReviewView';

export type CoordinatorSubView = 'resumen' | 'revision' | 'gestion' | 'reportes';

interface CoordinatorDashboardProps {
  db: AppDatabase;
  coordinator: Profile;
  subView: CoordinatorSubView;
  onChangeSubView: (view: CoordinatorSubView) => void;
  onReviewRegistro: (
    registroId: string,
    estado: Extract<EstadoRegistro, 'Aprobado' | 'Observado' | 'Rechazado'>,
    comentario?: string
  ) => void;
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
  onNotifyExport: (kind: 'csv' | 'pdf', count: number) => void;
}

export function CoordinatorDashboard({
  db,
  coordinator,
  subView,
  onChangeSubView,
  onReviewRegistro,
  onAddMemberByEmail,
  onCreateUserAndAddToGrupo,
  onRemoveMemberFromGrupo,
  onChangeMemberPassword,
  onUpdateStudentAssignment,
  onUpdateMetaByGrupo,
  onUpsertSede,
  onDeleteSede,
  onNotifyExport,
}: CoordinatorDashboardProps) {
  const scope = useMemo(
    () => getScopedWorkspace(db, coordinator),
    [db, coordinator]
  );

  const [feedbackModal, setFeedbackModal] = useState<{
    registro: RegistroHoras;
    action: 'Observado' | 'Rechazado';
  } | null>(null);
  const [comentario, setComentario] = useState('');
  const [comentarioError, setComentarioError] = useState<string | null>(null);

  const openFeedbackModal = (
    registro: RegistroHoras,
    action: 'Observado' | 'Rechazado'
  ) => {
    setFeedbackModal({ registro, action });
    setComentario(registro.comentario_coordinador || '');
    setComentarioError(null);
  };

  const handleSubmitFeedback = (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedbackModal) return;
    if (comentario.trim().length < 5) {
      setComentarioError(
        'El motivo o comentario es obligatorio (mínimo 5 caracteres).'
      );
      return;
    }

    onReviewRegistro(
      feedbackModal.registro.id,
      feedbackModal.action,
      comentario.trim()
    );
    setFeedbackModal(null);
    setComentario('');
  };

  return (
    <>
      {subView === 'resumen' && (
        <CoordinatorOverviewView
          db={db}
          coordinator={coordinator}
          onGoToRevision={() => onChangeSubView('revision')}
          onGoToGestion={() => onChangeSubView('gestion')}
          onApproveQuick={(id) => onReviewRegistro(id, 'Aprobado')}
          onOpenFeedbackModal={openFeedbackModal}
        />
      )}

      {subView === 'revision' && (
        <CoordinatorReviewView
          db={db}
          actor={coordinator}
          onApprove={(id) => onReviewRegistro(id, 'Aprobado')}
          onOpenFeedbackModal={openFeedbackModal}
        />
      )}

      {subView === 'gestion' && (
        <div className="space-y-6">
          <GruposManagementPanel
            db={db}
            actor={coordinator}
            onAddMemberByEmail={onAddMemberByEmail}
            onCreateUserAndAddToGrupo={onCreateUserAndAddToGrupo}
            onRemoveMemberFromGrupo={onRemoveMemberFromGrupo}
            onChangeMemberPassword={onChangeMemberPassword}
            onUpdateStudentAssignment={onUpdateStudentAssignment}
            onUpdateMetaByGrupo={onUpdateMetaByGrupo}
          />
          <SedesManagementPanel
            db={db}
            sedes={scope.sedes}
            docentesACargo={scope.docentesACargo}
            canCreate={scope.docentesACargo.length > 0}
            onUpsertSede={onUpsertSede}
            onDeleteSede={onDeleteSede}
          />
        </div>
      )}

      {subView === 'reportes' && (
        <CoordinatorReportsView
          db={db}
          actor={coordinator}
          onNotifyExport={onNotifyExport}
        />
      )}

      <Modal
        open={feedbackModal !== null}
        onClose={() => setFeedbackModal(null)}
        title={
          feedbackModal?.action === 'Observado'
            ? 'Observar jornada para corrección'
            : 'Rechazar jornada registrada'
        }
        subtitle={
          feedbackModal?.action === 'Observado'
            ? 'El estudiante verá tu observación y podrá corregir y reenviar este registro.'
            : 'Indicá el motivo por el cual las horas no pueden validarse.'
        }
      >
        {feedbackModal && (
          <form onSubmit={handleSubmitFeedback} className="space-y-4" noValidate>
            <div className="rounded-lg border border-slate-800 bg-[#0B1120] p-3.5 text-xs">
              <p className="font-medium text-slate-100">
                {
                  db.profiles.find(
                    (p) => p.id === feedbackModal.registro.estudiante_id
                  )?.nombre
                }
              </p>
              <p className="mt-0.5 font-mono-tabular text-slate-400">
                {formatDateEs(feedbackModal.registro.fecha)} ·{' '}
                {feedbackModal.registro.hora_entrada}–
                {feedbackModal.registro.hora_salida} ·{' '}
                {formatHours(feedbackModal.registro.horas_calculadas)}
              </p>
              <p className="mt-2 text-slate-300">
                {feedbackModal.registro.tareas}
              </p>
            </div>

            {comentarioError && (
              <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
                {comentarioError}
              </div>
            )}

            <div>
              <label
                htmlFor="coord-motivo"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                {feedbackModal.action === 'Observado'
                  ? 'Comentario de observación (obligatorio)'
                  : 'Motivo de rechazo (obligatorio)'}
              </label>
              <textarea
                id="coord-motivo"
                required
                rows={4}
                value={comentario}
                onChange={(e) => setComentario(e.target.value)}
                placeholder={
                  feedbackModal.action === 'Observado'
                    ? 'Ej. Detallar qué módulo se probó y adjuntar el enlace al pull request o planilla.'
                    : 'Ej. La jornada supera el límite horario o corresponde a un feriado sin autorización.'
                }
                className="w-full rounded-lg border border-slate-700 bg-[#0B1120] p-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-800 pt-4">
              <button
                type="button"
                onClick={() => setFeedbackModal(null)}
                className="h-10 rounded-lg border border-slate-700 px-4 text-xs font-medium text-slate-300 hover:bg-slate-800"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className={`h-10 rounded-lg px-4 text-xs font-medium text-white ${
                  feedbackModal.action === 'Observado'
                    ? 'bg-orange-600 hover:bg-orange-500'
                    : 'bg-rose-600 hover:bg-rose-500'
                }`}
              >
                {feedbackModal.action === 'Observado'
                  ? 'Enviar observación'
                  : 'Confirmar rechazo'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
