# `supabase/`

SQL migrations and Row Level Security (RLS) policies for optional cloud sync.

- `migrations/0001_profiles_and_rls.sql`: Profiles, projects, inventory, and base RLS policies.
- `migrations/0002_hardware_scheduler_procurement.sql`: Hardware workspaces, part revisions, printers, scheduler tasks/jobs, orders, private invoices, issues, lessons, and private-by-default skill coach ratings.

Apply migrations to your Supabase project using the Supabase CLI (`supabase db push`) or the Supabase SQL Editor once your project is created. Never store service role keys or Resend SMTP passwords inside this folder.
