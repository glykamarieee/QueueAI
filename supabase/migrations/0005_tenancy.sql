-- Tenancy, roles, configuration tables and row level security.
-- Additive: existing rows are kept and backfilled. The open policies from
-- 0001 and 0004 are removed because they let anyone edit any ticket.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated;

-- ---------------------------------------------------------------- close holes
drop policy if exists "orgs readable" on organizations;
drop policy if exists "branches readable" on branches;
drop policy if exists "services readable" on services;
drop policy if exists "tickets readable" on tickets;
drop policy if exists "tickets insert" on tickets;
drop policy if exists "tickets update" on tickets;

-- ---------------------------------------------------------------- columns
alter table organizations
  add column if not exists industry text not null default 'other',
  add column if not exists description text,
  add column if not exists timezone text not null default 'UTC',
  add column if not exists is_public boolean not null default true,
  add column if not exists status text not null default 'active' check (status in ('active', 'suspended')),
  add column if not exists phone text check (length(phone) <= 30),
  add column if not exists country text check (country ~ '^[A-Z]{2}$'),
  add column if not exists address text check (length(address) <= 300),
  add column if not exists retention_days int not null default 90 check (retention_days between 1 and 3650);

alter table branches
  add column if not exists address text,
  add column if not exists timezone text,
  add column if not exists announcement text,
  add column if not exists is_active boolean not null default true,
  add column if not exists accepting boolean not null default true,
  add column if not exists join_code text not null default substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);
create unique index if not exists branches_join_code_key on branches (join_code);
create unique index if not exists branches_id_org_key on branches (id, organization_id);

alter table services
  add column if not exists prefix text not null default 'A' check (prefix ~ '^[A-Z0-9]{1,4}$'),
  add column if not exists default_minutes numeric(6,2) not null default 5 check (default_minutes > 0 and default_minutes <= 480),
  add column if not exists capacity int check (capacity > 0),
  add column if not exists is_active boolean not null default true,
  add column if not exists is_paused boolean not null default false,
  add column if not exists priority_enabled boolean not null default true,
  add column if not exists priority_ratio int not null default 2 check (priority_ratio between 1 and 10),
  add column if not exists priority_streak int not null default 0,
  add column if not exists allow_transfer_in boolean not null default true,
  add column if not exists appointments_enabled boolean not null default false,
  add column if not exists slot_minutes int not null default 30 check (slot_minutes between 5 and 480),
  add column if not exists slot_capacity int not null default 1 check (slot_capacity between 1 and 100),
  add column if not exists lead_minutes int not null default 60 check (lead_minutes between 0 and 43200),
  add column if not exists window_days int not null default 14 check (window_days between 1 and 180),
  add column if not exists cancel_minutes int not null default 60 check (cancel_minutes between 0 and 43200),
  add column if not exists join_code text not null default substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);
create unique index if not exists services_join_code_key on services (join_code);

-- Give older services an organization and branch where one can be derived.
update services s set organization_id = b.organization_id from branches b
  where s.branch_id = b.id and s.organization_id is null;
update services s set branch_id = (
    select b.id from branches b where b.organization_id = s.organization_id order by b.created_at, b.id limit 1)
  where s.branch_id is null and s.organization_id is not null;
-- Give them their own ticket letter, so numbers of two services differ.
update services set prefix = upper(left(name, 1)) where name ~ '^[A-Za-z0-9]';

alter table services drop constraint if exists services_branch_same_org;
alter table services add constraint services_branch_same_org
  foreign key (branch_id, organization_id) references branches (id, organization_id) not valid;

alter table profiles
  add column if not exists first_name text,
  add column if not exists last_name text,
  add column if not exists phone text check (length(phone) <= 30),
  add column if not exists country text check (country ~ '^[A-Z]{2}$'),
  add column if not exists home_organization_id uuid references organizations(id) on delete set null,
  add column if not exists status text not null default 'active' check (status in ('active', 'suspended')),
  add column if not exists notify_in_app boolean not null default true,
  add column if not exists notify_browser boolean not null default false;
-- Accounts made before the sign-up trigger existed have no profile yet.
insert into profiles (id, email) select id, email from auth.users on conflict (id) do nothing;

-- ---------------------------------------------------------------- new tables
-- What each role may do. Changed only by migrations, never by the app.
create table role_permissions (
  role text not null check (role in ('owner', 'admin', 'manager', 'staff', 'analyst')),
  permission text not null,
  primary key (role, permission)
);
insert into role_permissions (role, permission)
select r.role, unnest(r.permissions) from (values
  ('owner', array['queue.operate', 'tickets.view', 'reports.view', 'branch.manage', 'branches.create', 'priority.review', 'team.view', 'team.manage',
    'admins.manage', 'audit.view', 'organization.manage', 'knowledge.manage']),
  ('admin', array['queue.operate', 'tickets.view', 'reports.view', 'branch.manage', 'branches.create', 'priority.review', 'team.view', 'team.manage',
    'audit.view', 'organization.manage', 'knowledge.manage']),
  ('manager', array['queue.operate', 'tickets.view', 'reports.view', 'branch.manage', 'priority.review', 'team.view']),
  ('staff', array['queue.operate', 'tickets.view']),
  ('analyst', array['reports.view', 'audit.view'])) as r(role, permissions);

create table organization_memberships (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'admin', 'manager', 'staff', 'analyst')),
  branch_id uuid,
  -- Permissions an owner has taken away from this one person.
  withheld text[] not null default '{}',
  created_at timestamptz not null default now(),
  unique (organization_id, user_id),
  foreign key (branch_id, organization_id) references branches (id, organization_id),
  check (branch_id is null or role not in ('owner', 'admin'))
);
create index on organization_memberships (user_id);

create table invitations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  email text not null,
  role text not null check (role in ('owner', 'admin', 'manager', 'staff', 'analyst')),
  branch_id uuid,
  token_hash text not null unique,
  invited_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_at timestamptz,
  revoked_at timestamptz,
  foreign key (branch_id, organization_id) references branches (id, organization_id),
  check (branch_id is null or role not in ('owner', 'admin'))
);
create index on invitations (organization_id);

create table platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table counters (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  branch_id uuid not null,
  name text not null check (length(name) between 1 and 60),
  is_active boolean not null default true,
  operator_id uuid references auth.users(id) on delete set null,
  opened_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (branch_id, organization_id) references branches (id, organization_id) on delete cascade,
  unique (branch_id, name),
  unique (id, branch_id)
);
create unique index counters_one_per_operator on counters (operator_id) where operator_id is not null;

create table counter_services (
  counter_id uuid not null references counters(id) on delete cascade,
  service_id uuid not null references services(id) on delete cascade,
  primary key (counter_id, service_id)
);
create index on counter_services (service_id);

-- When a counter has people here, only they may open it. Empty means any staff.
create table counter_staff (
  counter_id uuid not null references counters(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  primary key (counter_id, user_id)
);
create index on counter_staff (user_id);

-- Each organization decides which groups get priority and what proof it needs.
create table priority_categories (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  name text not null check (length(name) between 2 and 60),
  instructions text check (length(instructions) <= 300),
  requires_proof boolean not null default false,
  valid_days int not null default 365 check (valid_days between 1 and 3650),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (organization_id, name),
  unique (id, organization_id)
);

create table business_hours (
  branch_id uuid not null references branches(id) on delete cascade,
  weekday int not null check (weekday between 0 and 6), -- 0 is Sunday
  opens time not null,
  closes time not null,
  primary key (branch_id, weekday),
  check (closes > opens)
);

create table holidays (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references branches(id) on delete cascade,
  day date not null,
  name text not null check (length(name) between 1 and 80),
  unique (branch_id, day)
);

create table audit_logs (
  id bigint generated always as identity primary key,
  organization_id uuid references organizations(id) on delete cascade,
  actor_id uuid,
  action text not null,
  entity text not null,
  entity_id text,
  details jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index on audit_logs (organization_id, created_at desc);

create table private.rate_limits (
  key text primary key,
  window_start timestamptz not null,
  hits int not null
);

-- ---------------------------------------------------------------- helpers
-- The one permission check. The role comes from organization_memberships and is
-- never taken from the client. p_branch null means "the whole organization",
-- which branch-limited members do not pass.
create function private.can(p_org uuid, p_permission text, p_branch uuid default null)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from organization_memberships m
    join role_permissions r on r.role = m.role and r.permission = p_permission
    join profiles p on p.id = m.user_id and p.status = 'active'
    where m.organization_id = p_org and m.user_id = auth.uid() and not (p_permission = any (m.withheld))
      and (m.branch_id is null or m.branch_id = p_branch))
$$;

create function private.is_member(p_org uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from organization_memberships m join profiles p on p.id = m.user_id and p.status = 'active'
    where m.organization_id = p_org and m.user_id = auth.uid())
$$;

create function private.is_platform_admin()
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from platform_admins a join profiles p on p.id = a.user_id and p.status = 'active' where a.user_id = auth.uid())
$$;

create function private.can_edit_branch(p_branch uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from branches b where b.id = p_branch
    and private.can(b.organization_id, 'branch.manage', b.id))
$$;

create function private.sees_branch(p_branch uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from branches b join organization_memberships m on m.organization_id = b.organization_id
    join profiles p on p.id = m.user_id and p.status = 'active'
    where b.id = p_branch and m.user_id = auth.uid() and (m.branch_id is null or m.branch_id = b.id))
$$;

create function private.works_at(p_user uuid, p_org uuid, p_branch uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from organization_memberships where user_id = p_user and organization_id = p_org
    and role <> 'analyst' and (branch_id is null or branch_id = p_branch))
$$;

create function private.fail(p_code text) returns void language plpgsql as $$
begin
  raise exception '%', p_code using errcode = 'P0001';
end $$;

create function private.hit(p_key text, p_max int, p_seconds int)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare n int;
begin
  insert into private.rate_limits as r (key, window_start, hits) values (p_key, clock_timestamp(), 1)
  on conflict (key) do update set
    hits = case when r.window_start < clock_timestamp() - make_interval(secs => p_seconds) then 1 else r.hits + 1 end,
    window_start = case when r.window_start < clock_timestamp() - make_interval(secs => p_seconds)
      then clock_timestamp() else r.window_start end
  returning hits into n;
  if n > p_max then perform private.fail('RATE_LIMITED'); end if;
  if random() < 0.01 then
    delete from private.rate_limits where window_start < now() - interval '1 day';
  end if;
end $$;

create function private.audit(p_org uuid, p_action text, p_entity text, p_id text, p_details jsonb default '{}')
returns void language sql security definer set search_path = public, pg_temp as $$
  insert into audit_logs (organization_id, actor_id, action, entity, entity_id, details)
  values (p_org, auth.uid(), p_action, p_entity, p_id, coalesce(p_details, '{}'))
$$;

-- Records which fields changed on configuration tables. Queue bookkeeping
-- columns are ignored so calling a ticket does not flood the log.
create function private.audit_row() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  o jsonb := case when tg_op = 'INSERT' then '{}' else to_jsonb(old) end;
  n jsonb := case when tg_op = 'DELETE' then '{}' else to_jsonb(new) end;
  r jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  diff jsonb;
  org uuid;
begin
  if tg_op = 'UPDATE' then
    select jsonb_object_agg(key, value) into diff from jsonb_each(n)
      where value is distinct from o -> key
        and key not in ('priority_streak', 'operator_id', 'opened_at', 'join_code');
    if diff is null then return null; end if;
  else
    diff := jsonb_strip_nulls(jsonb_build_object('name', r -> 'name', 'role', r -> 'role', 'day', r -> 'day'));
  end if;
  org := case when tg_table_name = 'organizations' then (r ->> 'id')::uuid else (r ->> 'organization_id')::uuid end;
  if org is null then select organization_id into org from branches where id = (r ->> 'branch_id')::uuid; end if;
  -- The parent may be going away in the same cascade.
  if exists (select 1 from organizations where id = org) then
    perform private.audit(org, lower(tg_op), tg_table_name, r ->> 'id', diff);
  end if;
  return null;
end $$;

create trigger audit after insert or update on organizations for each row execute function private.audit_row();
create trigger audit after insert or update or delete on branches for each row execute function private.audit_row();
create trigger audit after insert or update or delete on services for each row execute function private.audit_row();
create trigger audit after insert or update or delete on counters for each row execute function private.audit_row();
create trigger audit after insert or update or delete on organization_memberships for each row execute function private.audit_row();
create trigger audit after insert or update on priority_categories for each row execute function private.audit_row();
create trigger audit after insert or update or delete on holidays for each row execute function private.audit_row();

-- Holds an organization registration until the owner confirms their email.
create table private.organization_registrations (
  user_id uuid primary key references auth.users(id) on delete cascade,
  details jsonb not null,
  created_at timestamptz not null default now()
);

-- Copies names from sign-up. The details come from the person signing up, so
-- they can never set a role: everyone starts as a customer.
create or replace function handle_new_user()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}');
  f text := nullif(left(trim(m ->> 'first_name'), 60), '');
  l text := nullif(left(trim(m ->> 'last_name'), 60), '');
begin
  insert into profiles (id, email, first_name, last_name, full_name, home_organization_id)
  values (new.id, new.email, f, l, coalesce(nullif(concat_ws(' ', f, l), ''), nullif(left(trim(m ->> 'full_name'), 100), '')),
    (select id from organizations where id::text = m ->> 'organization_id' and is_public and status = 'active'))
  on conflict (id) do nothing;
  if jsonb_typeof(m -> 'organization') = 'object' and length((m -> 'organization')::text) < 6000 then
    insert into private.organization_registrations (user_id, details) values (new.id, m -> 'organization');
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------- access
-- Signed-out visitors get no table access at all. Public pages use the
-- functions in 0006, which return only what a customer may see.
revoke all on organizations, branches, services, tickets, profiles, organization_memberships, invitations,
  platform_admins, counters, counter_services, counter_staff, priority_categories, role_permissions, business_hours, holidays, audit_logs from anon, authenticated;

alter table organization_memberships enable row level security;
alter table invitations enable row level security;
alter table platform_admins enable row level security;
alter table counters enable row level security;
alter table counter_services enable row level security;
alter table counter_staff enable row level security;
alter table priority_categories enable row level security;
alter table role_permissions enable row level security;
alter table business_hours enable row level security;
alter table holidays enable row level security;
alter table audit_logs enable row level security;

grant select on organizations, branches, services, profiles, organization_memberships, counters, counter_services, counter_staff,
  priority_categories, role_permissions, business_hours, holidays, audit_logs to authenticated;
grant select (id, organization_id, email, role, branch_id, created_at, expires_at, accepted_at, revoked_at)
  on invitations to authenticated;

grant update (name, industry, description, timezone, is_public, retention_days, phone, country, address) on organizations to authenticated;
grant insert (organization_id, name, address, timezone, announcement, is_active, accepting) on branches to authenticated;
grant update (name, address, timezone, announcement, is_active, accepting) on branches to authenticated;
grant insert (organization_id, branch_id, name, description, prefix, default_minutes, capacity, is_active,
  priority_enabled, priority_ratio, allow_transfer_in, appointments_enabled, slot_minutes, slot_capacity,
  lead_minutes, window_days, cancel_minutes) on services to authenticated;
grant update (name, description, prefix, default_minutes, capacity, is_active, priority_enabled, priority_ratio,
  allow_transfer_in, appointments_enabled, slot_minutes, slot_capacity, lead_minutes, window_days, cancel_minutes)
  on services to authenticated;
grant insert (organization_id, branch_id, name, is_active) on counters to authenticated;
grant update (name, is_active) on counters to authenticated;
grant insert, delete on counter_services, counter_staff to authenticated;
grant insert (organization_id, name, instructions, requires_proof, valid_days, is_active) on priority_categories to authenticated;
grant update (name, instructions, requires_proof, valid_days, is_active) on priority_categories to authenticated;
grant insert, update, delete on business_hours, holidays to authenticated;
-- The old profiles.role column stays for history but nobody can write it.
grant update (first_name, last_name, full_name, phone, country, notify_in_app, notify_browser) on profiles to authenticated;

create policy "members read" on organizations for select to authenticated using (private.is_member(id));
create policy "admins update" on organizations for update to authenticated
  using (private.can(id, 'organization.manage')) with check (private.can(id, 'organization.manage'));

create policy "members read" on branches for select to authenticated using (private.sees_branch(id));
create policy "admins insert" on branches for insert to authenticated
  with check (private.can(organization_id, 'branches.create'));
create policy "managers update" on branches for update to authenticated
  using (private.can(organization_id, 'branch.manage', id))
  with check (private.can(organization_id, 'branch.manage', id));

create policy "members read" on services for select to authenticated using (private.sees_branch(branch_id));
create policy "managers insert" on services for insert to authenticated
  with check (branch_id is not null and private.can(organization_id, 'branch.manage', branch_id));
create policy "managers update" on services for update to authenticated
  using (private.can(organization_id, 'branch.manage', branch_id))
  with check (private.can(organization_id, 'branch.manage', branch_id));

create policy "members read" on counters for select to authenticated using (private.sees_branch(branch_id));
create policy "managers insert" on counters for insert to authenticated
  with check (private.can(organization_id, 'branch.manage', branch_id));
create policy "managers update" on counters for update to authenticated
  using (private.can(organization_id, 'branch.manage', branch_id))
  with check (private.can(organization_id, 'branch.manage', branch_id));

create policy "members read" on counter_services for select to authenticated
  using (exists (select 1 from counters c where c.id = counter_id));
create policy "managers insert" on counter_services for insert to authenticated
  with check (exists (select 1 from counters c join services s on s.branch_id = c.branch_id
    where c.id = counter_id and s.id = service_id and private.can_edit_branch(c.branch_id)));
create policy "managers delete" on counter_services for delete to authenticated
  using (exists (select 1 from counters c where c.id = counter_id and private.can_edit_branch(c.branch_id)));

create policy "members read" on counter_staff for select to authenticated using (exists (select 1 from counters c where c.id = counter_id));
create policy "managers insert" on counter_staff for insert to authenticated with check (exists (select 1 from counters c
  where c.id = counter_id and private.can_edit_branch(c.branch_id) and private.works_at(counter_staff.user_id, c.organization_id, c.branch_id)));
create policy "managers delete" on counter_staff for delete to authenticated
  using (exists (select 1 from counters c where c.id = counter_id and private.can_edit_branch(c.branch_id)));
create policy "read" on role_permissions for select to authenticated using (true);
create policy "members read" on priority_categories for select to authenticated using (private.is_member(organization_id));
create policy "admins insert" on priority_categories for insert to authenticated with check (private.can(organization_id, 'organization.manage'));
create policy "admins update" on priority_categories for update to authenticated
  using (private.can(organization_id, 'organization.manage')) with check (private.can(organization_id, 'organization.manage'));
create policy "members read" on business_hours for select to authenticated using (private.sees_branch(branch_id));
create policy "managers write" on business_hours for all to authenticated
  using (private.can_edit_branch(branch_id)) with check (private.can_edit_branch(branch_id));
create policy "members read" on holidays for select to authenticated using (private.sees_branch(branch_id));
create policy "managers write" on holidays for all to authenticated
  using (private.can_edit_branch(branch_id)) with check (private.can_edit_branch(branch_id));

create policy "own or admin read" on organization_memberships for select to authenticated
  using (user_id = auth.uid() or private.can(organization_id, 'team.manage'));
create policy "admins read" on invitations for select to authenticated
  using (private.can(organization_id, 'team.manage'));
create policy "auditors read" on audit_logs for select to authenticated
  using (private.can(organization_id, 'audit.view') or (action like 'platform\_%' and private.is_platform_admin()));

-- One row of platform-wide settings, managed by platform admins.
create table platform_settings (
  id boolean primary key default true check (id),
  organization_signup boolean not null default true,
  announcement text check (length(announcement) <= 300)
);
insert into platform_settings default values;
revoke all on platform_settings from anon, authenticated;
alter table platform_settings enable row level security;
grant select on platform_settings to anon, authenticated;
create policy "read" on platform_settings for select to anon, authenticated using (true);

-- ---------------------------------------------------------------- organization setup
create function create_organization(p_name text, p_industry text, p_timezone text, p_branch text, p_services jsonb,
  p_phone text default null, p_country text default null, p_address text default null)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  org uuid; br uuid; v_slug text; s jsonb;
begin
  if uid is null then perform private.fail('NOT_SIGNED_IN'); end if;
  if length(trim(coalesce(p_name, ''))) not between 2 and 80 or length(trim(coalesce(p_branch, ''))) not between 1 and 80
    or jsonb_typeof(p_services) is distinct from 'array' or jsonb_array_length(p_services) not between 1 and 20
    or not exists (select 1 from pg_timezone_names where name = p_timezone) then
    perform private.fail('INVALID_INPUT');
  end if;
  if not exists (select 1 from auth.users u join profiles p on p.id = u.id where u.id = uid and u.email_confirmed_at is not null and p.status = 'active') then
    perform private.fail('EMAIL_NOT_CONFIRMED');
  end if;
  if not (select organization_signup from platform_settings) then perform private.fail('SIGNUP_CLOSED'); end if;
  perform private.hit('create_org:' || uid, 5, 86400);
  v_slug := trim(both '-' from regexp_replace(lower(p_name), '[^a-z0-9]+', '-', 'g'));
  v_slug := left(coalesce(nullif(v_slug, ''), 'org'), 40) || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 5);
  insert into organizations (name, slug, industry, timezone, phone, country, address)
    values (trim(p_name), v_slug, left(p_industry, 40), p_timezone, nullif(left(trim(p_phone), 30), ''), upper(nullif(trim(p_country), '')), nullif(left(trim(p_address), 300), ''))
    returning id into org;
  insert into organization_memberships (organization_id, user_id, role) values (org, uid, 'owner');
  insert into branches (organization_id, name, address) values (org, trim(p_branch), nullif(left(trim(p_address), 300), '')) returning id into br;
  -- Common starting groups. The organization can rename, remove or add its own.
  insert into priority_categories (organization_id, name) values (org, 'Person with disability'), (org, 'Senior citizen'), (org, 'Pregnant person');
  insert into business_hours select br, d, '08:00', '17:00' from generate_series(1, 5) d;
  insert into counters (organization_id, branch_id, name) values (org, br, 'Counter 1'), (org, br, 'Counter 2');
  for s in select * from jsonb_array_elements(p_services) loop
    insert into services (organization_id, branch_id, name, prefix, default_minutes, appointments_enabled)
    values (org, br, left(trim(s ->> 'name'), 80), upper(s ->> 'prefix'), (s ->> 'minutes')::numeric,
      coalesce((s ->> 'appointments')::boolean, false));
  end loop;
  return v_slug;
end $$;

-- A new code makes every printed copy of the old one stop working.
create function rotate_join_code(p_kind text, p_id uuid)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare org uuid; br uuid; code text := substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);
begin
  if p_kind = 'branch' then select organization_id, id into org, br from branches where id = p_id;
  elsif p_kind = 'service' then select organization_id, branch_id into org, br from services where id = p_id;
  end if;
  if not private.can(org, 'branch.manage', br) then perform private.fail('NOT_ALLOWED'); end if;
  if p_kind = 'branch' then update branches set join_code = code where id = p_id;
  else update services set join_code = code where id = p_id; end if;
  perform private.audit(org, 'replace_qr', p_kind, p_id::text);
  return code;
end $$;

-- ---------------------------------------------------------------- team
-- Only owners manage owners and admins. Admins manage everyone below them.
create function private.require_team_admin(p_org uuid, p_target_role text)
returns void language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not private.can(p_org, case when p_target_role in ('owner', 'admin') then 'admins.manage' else 'team.manage' end) then
    perform private.fail('NOT_ALLOWED');
  end if;
end $$;

-- Branch-limited managers see only the people who work in their branch.
create function org_members(p_org uuid)
returns table (user_id uuid, email text, full_name text, role text, branch_id uuid, withheld text[], status text, created_at timestamptz)
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare br uuid := (select m.branch_id from organization_memberships m where m.organization_id = p_org and m.user_id = auth.uid());
begin
  if not private.can(p_org, 'team.view', br) then perform private.fail('NOT_ALLOWED'); end if;
  return query select m.user_id, p.email, p.full_name, m.role, m.branch_id, m.withheld, p.status, m.created_at
    from organization_memberships m left join profiles p on p.id = m.user_id
    where m.organization_id = p_org and (br is null or m.branch_id = br) order by m.created_at;
end $$;

create function create_invitation(p_org uuid, p_email text, p_role text, p_branch uuid default null)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''); inv uuid;
begin
  perform private.require_team_admin(p_org, p_role);
  if p_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or p_role not in ('owner', 'admin', 'manager', 'staff', 'analyst') then
    perform private.fail('INVALID_INPUT');
  end if;
  perform private.hit('invite:' || p_org, 50, 86400);
  update invitations set revoked_at = now() where organization_id = p_org and email = lower(p_email)
    and accepted_at is null and revoked_at is null;
  insert into invitations (organization_id, email, role, branch_id, token_hash, invited_by)
    values (p_org, lower(p_email), p_role, case when p_role in ('owner', 'admin') then null else p_branch end,
      encode(sha256(token::bytea), 'hex'), auth.uid()) returning id into inv;
  perform private.audit(p_org, 'invite', 'invitations', inv::text, jsonb_build_object('role', p_role));
  return token;
end $$;

create function revoke_invitation(p_id uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare i invitations;
begin
  select * into i from invitations where id = p_id;
  perform private.require_team_admin(i.organization_id, i.role);
  update invitations set revoked_at = now() where id = p_id and accepted_at is null and revoked_at is null;
  perform private.audit(i.organization_id, 'revoke_invite', 'invitations', p_id::text);
end $$;

create function invitation_preview(p_token text)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('organization', o.name, 'role', i.role, 'email', i.email,
    'valid', i.accepted_at is null and i.revoked_at is null and i.expires_at > now())
  from invitations i join organizations o on o.id = i.organization_id
  where i.token_hash = encode(sha256(p_token::bytea), 'hex')
$$;

create function accept_invitation(p_token text)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare i invitations; v_slug text; v_email text;
begin
  if auth.uid() is null then perform private.fail('NOT_SIGNED_IN'); end if;
  select * into i from invitations where token_hash = encode(sha256(p_token::bytea), 'hex') for update;
  if i.id is null or i.accepted_at is not null or i.revoked_at is not null or i.expires_at < now() then
    perform private.fail('INVITE_INVALID');
  end if;
  select lower(u.email) into v_email from auth.users u join profiles p on p.id = u.id and p.status = 'active'
    where u.id = auth.uid() and u.email_confirmed_at is not null;
  if v_email is distinct from i.email then perform private.fail('INVITE_OTHER_EMAIL'); end if;
  -- An existing member keeps their role: an invitation cannot demote anyone.
  insert into organization_memberships (organization_id, user_id, role, branch_id)
    values (i.organization_id, auth.uid(), i.role, i.branch_id)
    on conflict (organization_id, user_id) do nothing;
  update invitations set accepted_at = now() where id = i.id;
  select slug into v_slug from organizations where id = i.organization_id;
  return v_slug;
end $$;

create function private.guard_last_owner(p_org uuid, p_user uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform 1 from organizations where id = p_org for update; -- serialize owner changes
  if exists (select 1 from organization_memberships where organization_id = p_org and user_id = p_user and role = 'owner')
    and not exists (select 1 from organization_memberships where organization_id = p_org and user_id <> p_user and role = 'owner') then
    perform private.fail('LAST_OWNER');
  end if;
end $$;

create function set_member_role(p_org uuid, p_user uuid, p_role text, p_branch uuid default null,
  p_withheld text[] default '{}')
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare current_role_ text;
begin
  select role into current_role_ from organization_memberships where organization_id = p_org and user_id = p_user;
  if current_role_ is null then perform private.fail('NOT_FOUND'); end if;
  perform private.require_team_admin(p_org, current_role_);
  perform private.require_team_admin(p_org, p_role);
  if p_role <> 'owner' then perform private.guard_last_owner(p_org, p_user); end if;
  -- Owners always keep every permission.
  update organization_memberships set role = p_role, branch_id = case when p_role in ('owner', 'admin') then null else p_branch end,
    withheld = case when p_role = 'owner' then '{}' else coalesce(p_withheld, '{}') end
    where organization_id = p_org and user_id = p_user;
end $$;

create function remove_member(p_org uuid, p_user uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare current_role_ text;
begin
  select role into current_role_ from organization_memberships where organization_id = p_org and user_id = p_user;
  if current_role_ is null then perform private.fail('NOT_FOUND'); end if;
  if p_user <> auth.uid() then perform private.require_team_admin(p_org, current_role_); end if; -- anyone may leave
  perform private.guard_last_owner(p_org, p_user);
  update counters set operator_id = null, opened_at = null where organization_id = p_org and operator_id = p_user;
  delete from organization_memberships where organization_id = p_org and user_id = p_user;
end $$;
