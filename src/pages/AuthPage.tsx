import { useState } from 'react';
import {
  ArrowRight,
  CheckSquare,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  User,
} from 'lucide-react';
import { DEMO_ACCOUNTS } from '../data/seedData';
import { RolUsuario } from '../types/pp';
import { isValidEmail } from '../services/ppHelpers';

interface AuthPageProps {
  onLogin: (email: string, password: string) => void;
  onRegister: (input: {
    nombre: string;
    email: string;
    password: string;
    rol: RolUsuario;
    curso: string;
  }) => void;
}

const ROLE_OPTIONS: Array<{
  value: RolUsuario;
  label: string;
  desc: string;
}> = [
  {
    value: 'docente',
    label: 'Docente (Administrador Principal)',
    desc: 'Comienza vacío. Crea grupos, sedes y agrega alumnos o coordinadores por correo.',
  },
  {
    value: 'coordinador',
    label: 'Coordinador de Grupo',
    desc: 'Comienza vacío. Al ser agregado a un grupo, valida horas y gestiona su equipo.',
  },
  {
    value: 'estudiante',
    label: 'Estudiante',
    desc: 'Carga diaria de horas, evidencias y seguimiento hacia la meta.',
  },
];

export function AuthPage({ onLogin, onRegister }: AuthPageProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [showPassword, setShowPassword] = useState(false);

  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);

  const [regNombre, setRegNombre] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regRol, setRegRol] = useState<RolUsuario>('docente');
  const [regCurso, setRegCurso] = useState('');
  const [regError, setRegError] = useState<string | null>(null);

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);

    if (!isValidEmail(loginEmail)) {
      setLoginError('Ingresá un correo electrónico válido.');
      return;
    }
    if (loginPassword.length < 6) {
      setLoginError('La contraseña debe tener al menos 6 caracteres.');
      return;
    }

    try {
      onLogin(loginEmail, loginPassword);
    } catch (err) {
      setLoginError(
        err instanceof Error ? err.message : 'No se pudo iniciar sesión.'
      );
    }
  };

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setRegError(null);

    if (regNombre.trim().length < 3) {
      setRegError('Ingresá tu nombre y apellido completo.');
      return;
    }
    if (!isValidEmail(regEmail)) {
      setRegError('Ingresá un correo electrónico válido.');
      return;
    }
    if (regPassword.length < 6) {
      setRegError('La contraseña debe tener al menos 6 caracteres.');
      return;
    }

    try {
      onRegister({
        nombre: regNombre,
        email: regEmail,
        password: regPassword,
        rol: regRol,
        curso: regCurso,
      });
    } catch (err) {
      setRegError(
        err instanceof Error ? err.message : 'No se pudo crear la cuenta.'
      );
    }
  };

  const handleDemoQuickLogin = (email: string, password: string) => {
    setMode('login');
    setLoginEmail(email);
    setLoginPassword(password);
    setLoginError(null);
    try {
      onLogin(email, password);
    } catch (err) {
      setLoginError(
        err instanceof Error ? err.message : 'No se pudo iniciar sesión.'
      );
    }
  };

  return (
    <div className="min-h-screen bg-[#0B1120] text-slate-100">
      <div className="mx-auto grid min-h-screen max-w-6xl grid-cols-1 items-center gap-10 px-4 py-10 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8">
        <div className="flex flex-col justify-center lg:col-span-6">
          <div className="flex items-center gap-2.5 text-sm font-semibold text-blue-400">
            <CheckSquare className="h-5 w-5" aria-hidden="true" />
            <span className="font-display tracking-tight text-slate-100">
              PraxisPP
            </span>
          </div>

          <h1 className="mt-5 font-display text-3xl font-bold tracking-tight text-slate-50 text-balance sm:text-4xl">
            Control y trazabilidad para Prácticas Profesionalizantes
          </h1>
          <p className="mt-3 max-w-xl text-base leading-relaxed text-slate-400">
            Los docentes organizan grupos, sedes, coordinadores y estudiantes.
            Cada coordinador gestiona exclusivamente sus grupos asignados y cada
            estudiante registra sus jornadas diarias.
          </p>

          <div className="mt-8 rounded-xl border border-slate-800 bg-[#111827] p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-sm font-semibold text-slate-100">
                Cuentas de prueba inmediatas
              </h2>
              <span className="text-xs text-slate-400">
                Contraseña común:{' '}
                <code className="font-mono-tabular text-slate-200">
                  Demo1234!
                </code>
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              También podés crear cuentas nuevas desde &ldquo;Crear Cuenta&rdquo;
              (comienzan vacías, sin grupos ni alumnos asignados).
            </p>

            <div className="mt-4 divide-y divide-slate-800/80 rounded-lg border border-slate-800/90 bg-[#0B1120]">
              {DEMO_ACCOUNTS.map((acc) => (
                <div
                  key={acc.rol}
                  className="flex flex-col justify-between gap-3 p-3.5 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm font-medium text-slate-100">
                      <span>{acc.label}</span>
                      <span className="text-slate-600" aria-hidden="true">
                        ·
                      </span>
                      <span className="truncate font-normal text-slate-400">
                        {acc.nombre}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-400">
                      <span className="font-mono-tabular text-slate-300">
                        {acc.email}
                      </span>
                      <span className="mx-1.5 text-slate-600" aria-hidden="true">
                        ·
                      </span>
                      <span>{acc.detalle}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDemoQuickLogin(acc.email, acc.password)}
                    className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-800/80 px-3.5 text-xs font-medium text-slate-100 transition-colors hover:border-blue-500/50 hover:bg-blue-600 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  >
                    <span>Ingresar</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="mx-auto w-full max-w-md rounded-xl border border-slate-800 bg-[#111827] p-6 sm:p-8">
            <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-800/90 bg-[#0B1120] p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setLoginError(null);
                }}
                className={`h-10 rounded-md text-sm font-medium transition-colors ${
                  mode === 'login'
                    ? 'bg-slate-800 text-slate-100'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Iniciar Sesión
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setRegError(null);
                }}
                className={`h-10 rounded-md text-sm font-medium transition-colors ${
                  mode === 'register'
                    ? 'bg-slate-800 text-slate-100'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Crear Cuenta
              </button>
            </div>

            {mode === 'login' ? (
              <form
                onSubmit={handleLoginSubmit}
                className="mt-6 space-y-4"
                noValidate
              >
                <div>
                  <h2 className="font-display text-xl font-semibold text-slate-100">
                    Bienvenido nuevamente
                  </h2>
                  <p className="mt-1 text-sm text-slate-400">
                    Ingresá con tu correo electrónico para acceder a tu panel.
                  </p>
                </div>

                {loginError && (
                  <div
                    role="alert"
                    className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-300"
                  >
                    {loginError}
                  </div>
                )}

                <div>
                  <label
                    htmlFor="login-email"
                    className="mb-1.5 block text-xs font-medium text-slate-300"
                  >
                    Correo electrónico
                  </label>
                  <div className="relative">
                    <Mail
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                      aria-hidden="true"
                    />
                    <input
                      id="login-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="usuario@gmail.com"
                      className="h-11 w-full rounded-lg border border-slate-700/90 bg-[#0B1120] pl-10 pr-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="mb-1.5 block text-xs font-medium text-slate-300"
                  >
                    Contraseña
                  </label>
                  <div className="relative">
                    <Lock
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                      aria-hidden="true"
                    />
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Mínimo 6 caracteres"
                      className="h-11 w-full rounded-lg border border-slate-700/90 bg-[#0B1120] pl-10 pr-10 text-sm text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={
                        showPassword
                          ? 'Ocultar contraseña'
                          : 'Mostrar contraseña'
                      }
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-400 hover:text-slate-200"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 text-sm font-medium text-white transition-colors hover:bg-blue-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  <span>Ingresar al sistema</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </form>
            ) : (
              <form
                onSubmit={handleRegisterSubmit}
                className="mt-6 space-y-4"
                noValidate
              >
                <div>
                  <h2 className="font-display text-xl font-semibold text-slate-100">
                    Crear nueva cuenta
                  </h2>
                  <p className="mt-1 text-sm text-slate-400">
                    Elegí tu rol para comenzar. Los docentes y coordinadores
                    nuevos inician sin grupos ni alumnos.
                  </p>
                </div>

                {regError && (
                  <div
                    role="alert"
                    className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-300"
                  >
                    {regError}
                  </div>
                )}

                <div>
                  <label
                    htmlFor="reg-nombre"
                    className="mb-1.5 block text-xs font-medium text-slate-300"
                  >
                    Nombre y apellido
                  </label>
                  <div className="relative">
                    <User
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                      aria-hidden="true"
                    />
                    <input
                      id="reg-nombre"
                      type="text"
                      required
                      value={regNombre}
                      onChange={(e) => setRegNombre(e.target.value)}
                      placeholder="Ej. Lucas Navarro"
                      className="h-11 w-full rounded-lg border border-slate-700/90 bg-[#0B1120] pl-10 pr-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-email"
                    className="mb-1.5 block text-xs font-medium text-slate-300"
                  >
                    Correo electrónico (Gmail / institucional)
                  </label>
                  <div className="relative">
                    <Mail
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                      aria-hidden="true"
                    />
                    <input
                      id="reg-email"
                      type="email"
                      required
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="lucas.navarro@gmail.com"
                      className="h-11 w-full rounded-lg border border-slate-700/90 bg-[#0B1120] pl-10 pr-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-password"
                    className="mb-1.5 block text-xs font-medium text-slate-300"
                  >
                    Contraseña
                  </label>
                  <div className="relative">
                    <Lock
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                      aria-hidden="true"
                    />
                    <input
                      id="reg-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Mínimo 6 caracteres"
                      className="h-11 w-full rounded-lg border border-slate-700/90 bg-[#0B1120] pl-10 pr-10 text-sm text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={
                        showPassword
                          ? 'Ocultar contraseña'
                          : 'Mostrar contraseña'
                      }
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-400 hover:text-slate-200"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <span className="mb-1.5 block text-xs font-medium text-slate-300">
                    Rol en el sistema
                  </span>
                  <div className="space-y-2">
                    {ROLE_OPTIONS.map((option) => {
                      const active = regRol === option.value;
                      return (
                        <label
                          key={option.value}
                          className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors ${
                            active
                              ? 'border-blue-500/70 bg-blue-500/10'
                              : 'border-slate-800 bg-[#0B1120] hover:border-slate-700'
                          }`}
                        >
                          <input
                            type="radio"
                            name="rol"
                            value={option.value}
                            checked={active}
                            onChange={() => setRegRol(option.value)}
                            className="mt-1 accent-blue-500"
                          />
                          <div>
                            <p className="text-sm font-medium text-slate-100">
                              {option.label}
                            </p>
                            <p className="text-xs text-slate-400">
                              {option.desc}
                            </p>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>

                {regRol === 'estudiante' && (
                  <div>
                    <label
                      htmlFor="reg-curso"
                      className="mb-1.5 block text-xs font-medium text-slate-300"
                    >
                      Referencia de cursada (opcional)
                    </label>
                    <input
                      id="reg-curso"
                      type="text"
                      value={regCurso}
                      onChange={(e) => setRegCurso(e.target.value)}
                      placeholder="Ej. 6° 1ª Informática"
                      className="h-11 w-full rounded-lg border border-slate-700/90 bg-[#0B1120] px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 text-sm font-medium text-white transition-colors hover:bg-blue-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  <span>Registrarme e ingresar</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
