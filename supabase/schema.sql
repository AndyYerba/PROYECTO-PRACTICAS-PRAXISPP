-- Esquema Relacional para Supabase / PostgreSQL
-- Sistema de Gestión y Seguimiento de Prácticas Profesionalizantes (PraxisPP)

create extension if not exists "pgcrypto";

create type public.rol_usuario as enum ('estudiante', 'docente', 'coordinador');
create type public.estado_registro as enum ('Pendiente', 'Aprobado', 'Observado', 'Rechazado');

-- 1. Perfiles / usuarios (enlazada a auth.users en Supabase)
create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  email text not null unique,
  rol public.rol_usuario not null default 'estudiante',
  curso text,
  meta_horas numeric(6,2) not null default 200.00 check (meta_horas > 0),
  activo boolean not null default true,
  created_at timestamptz not null default now()
);

-- 2. Grupos creados por el Docente (administrador principal)
create table public.grupos (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  descripcion text,
  docente_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- 3. Coordinadores asignados a cada grupo (múltiples coordinadores por grupo)
create table public.grupo_coordinadores (
  id uuid primary key default gen_random_uuid(),
  grupo_id uuid not null references public.grupos(id) on delete cascade,
  coordinador_id uuid not null references public.profiles(id) on delete cascade,
  agregado_en timestamptz not null default now(),
  unique (grupo_id, coordinador_id)
);

-- 4. Sedes / empresas / proyectos administradas por el Docente y sus Coordinadores
create table public.sedes (
  id uuid primary key default gen_random_uuid(),
  docente_id uuid not null references public.profiles(id) on delete cascade,
  nombre text not null,
  referente text not null,
  cupo integer not null default 5 check (cupo >= 1),
  direccion text not null,
  activa boolean not null default true,
  created_at timestamptz not null default now()
);

-- 5. Asignaciones (estudiante vinculado a un grupo, docente y opcionalmente a una sede)
create table public.asignaciones (
  id uuid primary key default gen_random_uuid(),
  grupo_id uuid not null references public.grupos(id) on delete cascade,
  estudiante_id uuid not null references public.profiles(id) on delete cascade,
  docente_id uuid not null references public.profiles(id) on delete cascade,
  sede_id uuid references public.sedes(id) on delete set null,
  fecha_inicio date not null default current_date,
  unique (estudiante_id)
);

-- 6. Registros diarios de horas (bitácora)
create table public.registros_horas (
  id uuid primary key default gen_random_uuid(),
  estudiante_id uuid not null references public.profiles(id) on delete cascade,
  sede_id uuid not null references public.sedes(id) on delete restrict,
  fecha date not null,
  hora_entrada time not null,
  hora_salida time not null,
  horas_calculadas numeric(5,2) not null check (horas_calculadas > 0),
  tareas text not null check (char_length(trim(tareas)) >= 10),
  evidencia_url text,
  estado public.estado_registro not null default 'Pendiente',
  comentario_coordinador text,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  constraint chk_horario_valido check (hora_salida > hora_entrada)
);

create index idx_grupos_docente on public.grupos(docente_id);
create index idx_grupo_coord_grupo on public.grupo_coordinadores(grupo_id);
create index idx_grupo_coord_user on public.grupo_coordinadores(coordinador_id);
create index idx_sedes_docente on public.sedes(docente_id);
create index idx_asignaciones_grupo on public.asignaciones(grupo_id);
create index idx_asignaciones_docente on public.asignaciones(docente_id);
create index idx_registros_estudiante on public.registros_horas(estudiante_id);
create index idx_registros_estado on public.registros_horas(estado);
create index idx_registros_fecha on public.registros_horas(fecha desc);

alter table public.profiles enable row level security;
alter table public.grupos enable row level security;
alter table public.grupo_coordinadores enable row level security;
alter table public.sedes enable row level security;
alter table public.asignaciones enable row level security;
alter table public.registros_horas enable row level security;
