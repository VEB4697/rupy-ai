-- Rupy.AI Migration 0002: Hardware workspace, revisions, scheduler, procurement, issues/lessons, private skill coach
-- Safe, additive migration extending 0001_profiles_and_rls.sql.

create table if not exists public.project_workspaces (
  project_id uuid primary key references public.projects(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  version text not null default 'v0.1.0',
  existing_paths jsonb not null default '[]'::jsonb,
  firmware_files jsonb not null default '[]'::jsonb,
  parametric_file text,
  parametric_source text,
  version_tags jsonb not null default '[]'::jsonb,
  external_cad_files jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.part_revisions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  part_name text not null,
  revision_label text not null,
  files jsonb not null default '[]'::jsonb,
  bore_diameter_mm numeric,
  reason text not null,
  author text not null,
  print_result text not null default 'unprinted' check (print_result in ('unprinted','pass','fail','needs_tuning')),
  linked_issue_id uuid,
  created_at timestamptz not null default now()
);

create table if not exists public.printers (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  model text not null,
  status text not null default 'idle' check (status in ('idle','printing','offline')),
  endpoint text,
  created_at timestamptz not null default now()
);

create table if not exists public.schedule_tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  resource text not null check (resource in ('printer','human','delivery','machine')),
  duration_hours numeric not null default 1 check (duration_hours >= 0),
  depends_on jsonb not null default '[]'::jsonb,
  status text not null default 'todo' check (status in ('todo','in_progress','done','blocked')),
  priority int not null default 2 check (priority in (1,2,3)),
  assignee text,
  earliest_start_date date,
  unattended boolean not null default false,
  linked_print_job_id uuid,
  updated_at timestamptz not null default now()
);

create table if not exists public.print_jobs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  printer_id uuid references public.printers(id) on delete set null,
  part_name text not null,
  revision_label text not null,
  material text not null,
  estimated_hours numeric not null default 1,
  estimated_grams numeric not null default 0,
  status text not null default 'queued' check (status in ('queued','printing','paused','failed','completed')),
  reprint_of_job_id uuid references public.print_jobs(id) on delete set null,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  vendor text not null,
  product_links jsonb not null default '[]'::jsonb,
  unit_price_paise bigint not null check (unit_price_paise >= 0),
  qty int not null default 1 check (qty >= 1),
  order_number text,
  courier text,
  awb text,
  status text not null default 'planned' check (status in ('planned','ordered','shipped','delivered','checked')),
  expected_date date,
  unblocks_task_ids jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- NOTE: Invoice files and shipping addresses are NEVER committed to Git or exposed publicly.
create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  filename text not null,
  vendor text not null,
  invoice_number text,
  invoice_date date not null,
  subtotal_paise bigint not null check (subtotal_paise >= 0),
  tax_paise bigint not null check (tax_paise >= 0),
  total_paise bigint not null check (total_paise >= 0),
  items_summary text,
  confirmed_by_user boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.hardware_issues (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  part_name text not null,
  revision_label text not null,
  designed_value text,
  measured_value text,
  symptom text not null,
  root_cause text,
  fix text,
  severity text not null default 'medium' check (severity in ('low','medium','high','critical')),
  stage text not null default 'reported' check (stage in ('reported','diagnosed','new_revision','reprinting','verified','closed')),
  tags jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.lessons (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  source_issue_id uuid references public.hardware_issues(id) on delete set null,
  title text not null,
  rule text not null,
  tags jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- Private by default: only owner may view or modify skill coach ratings.
create table if not exists public.skill_ratings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  skill text not null,
  rating text not null check (rating in ('learning','comfortable','confident')),
  hidden boolean not null default false,
  is_private boolean not null default true,
  unique (owner_id, skill)
);

-- Enable Row Level Security on every new table
alter table public.project_workspaces enable row level security;
alter table public.part_revisions enable row level security;
alter table public.printers enable row level security;
alter table public.schedule_tasks enable row level security;
alter table public.print_jobs enable row level security;
alter table public.orders enable row level security;
alter table public.invoices enable row level security;
alter table public.hardware_issues enable row level security;
alter table public.lessons enable row level security;
alter table public.skill_ratings enable row level security;

-- Owner-only strict policies (invoices & skill_ratings remain strictly private)
create policy "owner_rw_project_workspaces" on public.project_workspaces for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "owner_rw_part_revisions" on public.part_revisions for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "owner_rw_printers" on public.printers for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "owner_rw_schedule_tasks" on public.schedule_tasks for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "owner_rw_print_jobs" on public.print_jobs for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "owner_rw_orders" on public.orders for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "owner_private_invoices" on public.invoices for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "owner_rw_hardware_issues" on public.hardware_issues for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "owner_rw_lessons" on public.lessons for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "owner_private_skill_ratings" on public.skill_ratings for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
