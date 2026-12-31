-- QueueAI initial schema (free-tier Supabase)
create extension if not exists "pgcrypto";

create table if not exists organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text unique not null,
  created_at timestamptz default now()
);

create table if not exists branches (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references organizations(id) on delete cascade,
  name text not null,
  created_at timestamptz default now()
);

create table if not exists services (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references organizations(id) on delete cascade,
  branch_id uuid references branches(id) on delete cascade,
  name text not null,
  description text,
  created_at timestamptz default now()
);

create table if not exists tickets (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references organizations(id) on delete cascade,
  service_id uuid references services(id) on delete cascade,
  number int not null,
  status text not null default 'waiting',
  created_at timestamptz default now()
);

alter table organizations enable row level security;
alter table branches enable row level security;
alter table services enable row level security;
alter table tickets enable row level security;

create policy "orgs readable" on organizations for select using (true);
create policy "branches readable" on branches for select using (true);
create policy "services readable" on services for select using (true);
create policy "tickets readable" on tickets for select using (true);
