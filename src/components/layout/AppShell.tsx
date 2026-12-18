import { useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  FileSpreadsheet,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  RotateCcw,
  Users,
  X,
} from 'lucide-react';
import { AppViewId } from '../../services/authService';
import { Profile, RolUsuario } from '../../types/pp';

interface NavItem {
  id: AppViewId;
  label: string;
  icon: typeof LayoutDashboard;
  badgeCount?: number;
}

export interface SidebarStudentItem {
  id: string;
  nombre: string;
  curso: string;
  hasAlert: boolean;
}

interface AppShellProps {
  user: Profile;
  activeView: AppViewId;
  onSelectView: (view: AppViewId) => void;
  onLogout: () => void;
  onResetDemo: () => void;
  pendingReviewCount?: number;
  observedStudentCount?: number;
  teacherAssignedStudents?: SidebarStudentItem[];
  selectedTeacherStudentId?: string | null;
  onSelectTeacherStudent?: (studentId: string | null) => void;
  headerAction?: React.ReactNode;
  children: React.ReactNode;
}

const ROLE_LABELS: Record<RolUsuario, string> = {
  estudiante: 'Estudiante',
  docente: 'Docente · Administrador',
  coordinador: 'Coordinador de Grupo',
};

const VIEW_TITLES: Record<AppViewId, string> = {
  'estudiante-panel': 'Mi Panel de Prácticas',
  'docente-seguimiento': 'Estudiantes Asignados',
  'docente-grupos': 'Grupos, Coordinadores y Alumnos',
  'docente-revision': 'Confirmación de Horas',
  'docente-sedes': 'Sedes y Empresas',
  'docente-reportes': 'Reportes y Exportación',
  'coord-resumen': 'Resumen del Grupo',
  'coord-revision': 'Confirmación de Horas',
  'coord-gestion': 'Alumnos, Sedes y Equipo',
  'coord-reportes': 'Reportes y Exportación',
};

export function AppShell({
  user,
  activeView,
  onSelectView,
  onLogout,
  onResetDemo,
  pendingReviewCount = 0,
  observedStudentCount = 0,
  teacherAssignedStudents = [],
  selectedTeacherStudentId = null,
  onSelectTeacherStudent,
  headerAction,
  children,
}: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [studentsExpanded, setStudentsExpanded] = useState(true);

  const navItemsByRole: Record<RolUsuario, NavItem[]> = {
    estudiante: [
      {
        id: 'estudiante-panel',
        label: 'Mi Panel y Bitácora',
        icon: ClipboardList,
        badgeCount: observedStudentCount,
      },
    ],
    docente: [
      {
        id: 'docente-seguimiento',
        label: 'Estudiantes Asignados',
        icon: Users,
        badgeCount: teacherAssignedStudents.length,
      },
      {
        id: 'docente-grupos',
        label: 'Grupos y Miembros',
        icon: FolderKanban,
      },
      {
        id: 'docente-revision',
        label: 'Confirmación de Horas',
        icon: CheckCircle2,
        badgeCount: pendingReviewCount,
      },
      {
        id: 'docente-sedes',
        label: 'Sedes y Empresas',
        icon: Building2,
      },
      {
        id: 'docente-reportes',
        label: 'Reportes y Exportación',
        icon: FileSpreadsheet,
      },
    ],
    coordinador: [
      {
        id: 'coord-resumen',
        label: 'Resumen del Grupo',
        icon: LayoutDashboard,
      },
      {
        id: 'coord-revision',
        label: 'Confirmación de Horas',
        icon: CheckCircle2,
        badgeCount: pendingReviewCount,
      },
      {
        id: 'coord-gestion',
        label: 'Alumnos, Sedes y Equipo',
        icon: Users,
      },
      {
        id: 'coord-reportes',
        label: 'Reportes y Exportación',
        icon: FileSpreadsheet,
      },
    ],
  };

  const navItems = navItemsByRole[user.rol];

  const handleNavClick = (view: AppViewId) => {
    if (view === 'docente-seguimiento') {
      onSelectTeacherStudent?.(null);
      setStudentsExpanded((prev) =>
        activeView === 'docente-seguimiento' &&
        selectedTeacherStudentId === null
          ? !prev
          : true
      );
    }
    onSelectView(view);
    setMobileMenuOpen(false);
  };

  const handleStudentSubItemClick = (studentId: string) => {
    onSelectTeacherStudent?.(studentId);
    onSelectView('docente-seguimiento');
    setMobileMenuOpen(false);
  };

  const selectedStudentName =
    user.rol === 'docente' &&
    activeView === 'docente-seguimiento' &&
    selectedTeacherStudentId
      ? teacherAssignedStudents.find((s) => s.id === selectedTeacherStudentId)
          ?.nombre || null
      : null;

  const renderNavItems = (isMobile: boolean) =>
    navItems.map((item) => {
      const Icon = item.icon;
      const isTeacherStudentsDropdown =
        user.rol === 'docente' && item.id === 'docente-seguimiento';
      const isActive =
        activeView === item.id &&
        (!isTeacherStudentsDropdown || selectedTeacherStudentId === null);

      return (
        <div key={item.id} className="space-y-1">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => handleNavClick(item.id)}
              className={`flex ${isMobile ? 'h-11' : 'h-10'} min-w-0 flex-1 items-center justify-between gap-2 rounded-lg px-3 text-left text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-blue-600/15 text-blue-300'
                  : 'text-slate-300 hover:bg-slate-800/70 hover:text-slate-100'
              }`}
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </span>
              {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                <span
                  className={`font-mono-tabular shrink-0 rounded-md px-1.5 py-0.5 text-xs font-semibold ${
                    isTeacherStudentsDropdown
                      ? 'bg-slate-800 text-slate-300'
                      : 'bg-amber-500/15 text-amber-300'
                  }`}
                >
                  {item.badgeCount}
                </span>
              )}
            </button>

            {isTeacherStudentsDropdown && (
              <button
                type="button"
                onClick={() => setStudentsExpanded((prev) => !prev)}
                aria-expanded={studentsExpanded}
                aria-label={
                  studentsExpanded
                    ? 'Contraer lista de estudiantes asignados'
                    : 'Desplegar lista de estudiantes asignados'
                }
                className={`flex ${
                  isMobile ? 'h-11 w-10' : 'h-10 w-8'
                } shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800/70 hover:text-slate-100`}
              >
                {studentsExpanded ? (
                  <ChevronDown className="h-4 w-4" />
                ) : (
                  <ChevronRight className="h-4 w-4" />
                )}
              </button>
            )}
          </div>

          {isTeacherStudentsDropdown && studentsExpanded && (
            <div className="ml-3 space-y-0.5 border-l border-slate-800 pl-2.5">
              {teacherAssignedStudents.length === 0 ? (
                <p className="px-2.5 py-1.5 text-xs text-slate-500">
                  Sin estudiantes asignados
                </p>
              ) : (
                teacherAssignedStudents.map((est) => {
                  const isSelected =
                    activeView === 'docente-seguimiento' &&
                    selectedTeacherStudentId === est.id;
                  return (
                    <button
                      key={est.id}
                      type="button"
                      onClick={() => handleStudentSubItemClick(est.id)}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                        isSelected
                          ? 'bg-blue-600/15 font-medium text-blue-300'
                          : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-100'
                      }`}
                    >
                      <span className="truncate">{est.nombre}</span>
                      {est.hasAlert && (
                        <AlertTriangle
                          className="h-3.5 w-3.5 shrink-0 text-amber-400"
                          aria-label="Requiere atención"
                        />
                      )}
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>
      );
    });

  return (
    <div className="min-h-screen bg-[#0B1120] text-slate-100 lg:flex">
      <aside className="no-print hidden w-64 shrink-0 flex-col border-r border-slate-800/90 bg-[#0F172A] lg:flex">
        <div className="flex h-16 items-center gap-2.5 border-b border-slate-800/90 px-5">
          <CheckSquare className="h-5 w-5 text-blue-400" aria-hidden="true" />
          <span className="font-display text-lg font-bold tracking-tight text-slate-100 whitespace-nowrap">
            PraxisPP
          </span>
        </div>

        <nav
          className="flex-1 space-y-1 overflow-y-auto p-3"
          aria-label="Navegación principal"
        >
          {renderNavItems(false)}
        </nav>

        <div className="border-t border-slate-800/90 p-4">
          <div className="mb-3">
            <p className="truncate text-sm font-medium text-slate-100">
              {user.nombre}
            </p>
            <p className="truncate text-xs text-slate-400">
              {ROLE_LABELS[user.rol]}
            </p>
            <p className="mt-0.5 truncate font-mono-tabular text-xs text-slate-500">
              {user.email}
            </p>
          </div>
          <div className="flex flex-col gap-1.5">
            <button
              type="button"
              onClick={onResetDemo}
              className="flex h-9 w-full items-center gap-2 rounded-lg px-2.5 text-xs font-medium text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-200"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Restaurar datos demo</span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="flex h-9 w-full items-center gap-2 rounded-lg px-2.5 text-xs font-medium text-rose-300 transition-colors hover:bg-rose-500/10"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Cerrar sesión</span>
            </button>
          </div>
        </div>
      </aside>

      {mobileMenuOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menú de navegación"
        >
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative flex w-72 max-w-[82vw] flex-col border-r border-slate-800 bg-[#0F172A]">
            <div className="flex h-14 items-center justify-between border-b border-slate-800 px-4">
              <div className="flex items-center gap-2">
                <CheckSquare className="h-5 w-5 text-blue-400" />
                <span className="font-display text-base font-bold text-slate-100">
                  PraxisPP
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Cerrar menú"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav className="flex-1 space-y-1 overflow-y-auto p-3">
              {renderNavItems(true)}
            </nav>

            <div className="border-t border-slate-800 p-4">
              <p className="text-sm font-medium text-slate-100">{user.nombre}</p>
              <p className="text-xs text-slate-400">{ROLE_LABELS[user.rol]}</p>
              <div className="mt-3 flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onResetDemo();
                    setMobileMenuOpen(false);
                  }}
                  className="flex h-10 items-center gap-2 rounded-lg px-2.5 text-xs font-medium text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Restaurar datos demo</span>
                </button>
                <button
                  type="button"
                  onClick={onLogout}
                  className="flex h-10 items-center gap-2 rounded-lg px-2.5 text-xs font-medium text-rose-300 hover:bg-rose-500/10"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Cerrar sesión</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-slate-800/90 bg-[#0B1120]/95 px-4 backdrop-blur-xs sm:h-16 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir menú"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-800 bg-[#111827] text-slate-200 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <span className="hidden sm:inline">{ROLE_LABELS[user.rol]}</span>
                <span
                  className="hidden text-slate-600 sm:inline"
                  aria-hidden="true"
                >
                  /
                </span>
                <span className="truncate font-display text-sm font-semibold text-slate-100 sm:text-base">
                  {selectedStudentName
                    ? `${VIEW_TITLES[activeView]} / ${selectedStudentName}`
                    : VIEW_TITLES[activeView]}
                </span>
              </div>
            </div>
          </div>

          {headerAction && <div className="shrink-0">{headerAction}</div>}
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
