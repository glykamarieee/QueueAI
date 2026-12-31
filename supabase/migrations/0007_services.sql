-- Appointments, knowledge base, analytics and platform administration.

-- ---------------------------------------------------------------- appointments
create table appointments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  branch_id uuid not null references branches(id) on delete cascade,
  service_id uuid not null references services(id) on delete cascade,
  customer_id uuid not null references auth.users(id) on delete cascade,
  starts_at timestamptz not null,
  seat int not null check (seat > 0),
  status text not null default 'booked' check (status in ('booked', 'checked_in', 'cancelled', 'no_show')),
  note text check (length(note) <= 300),
  ticket_id uuid references tickets(id) on delete set null,
  created_at timestamptz not null default now()
);
-- The database itself refuses a second booking of the same seat in a slot.
create unique index appointments_seat on appointments (service_id, starts_at, seat) where status in ('booked', 'checked_in');
create unique index appointments_once on appointments (service_id, starts_at, customer_id) where status in ('booked', 'checked_in');
create index on appointments (branch_id, starts_at);
create index on appointments (customer_id, starts_at);

revoke all on appointments from anon, authenticated;
alter table appointments enable row level security;
grant select on appointments to authenticated;
create policy "own or branch team" on appointments for select to authenticated using (customer_id = auth.uid()
  or private.has_role(organization_id, array['owner', 'admin', 'manager', 'staff'], branch_id));

create function private.slots(s services, p_day date) returns table (starts_at timestamptz, remaining int)
language sql stable security definer set search_path = public, pg_temp as $$
  select x.at, s.slot_capacity - (select count(*)::int from appointments a
      where a.service_id = s.id and a.starts_at = x.at and a.status in ('booked', 'checked_in'))
  from business_hours h,
    lateral generate_series(p_day + h.opens, p_day + h.closes - make_interval(mins => s.slot_minutes),
      make_interval(mins => s.slot_minutes)) g(local),
    lateral (select g.local at time zone private.branch_tz(s.branch_id) at) x
  where h.branch_id = s.branch_id and h.weekday = extract(dow from p_day)
    and not exists (select 1 from holidays where branch_id = s.branch_id and day = p_day)
    and x.at >= now() + make_interval(mins => s.lead_minutes) and x.at <= now() + make_interval(days => s.window_days)
$$;

create function appointment_slots(p_code text, p_day date) returns table (starts_at timestamptz, remaining int)
language sql stable security definer set search_path = public, pg_temp as $$
  select x.* from services s join branches b on b.id = s.branch_id join organizations o on o.id = s.organization_id,
    lateral private.slots(s, p_day) x
  where s.join_code = p_code and s.is_active and s.appointments_enabled and b.is_active and o.status = 'active'
  order by 1
$$;

create function private.take_seat(s services, p_starts_at timestamptz) returns int
language plpgsql security definer set search_path = public, pg_temp as $$
declare seat_ int;
begin
  if not exists (select 1 from private.slots(s, (p_starts_at at time zone private.branch_tz(s.branch_id))::date) x where x.starts_at = p_starts_at) then
    perform private.fail('SLOT_UNAVAILABLE');
  end if;
  select g into seat_ from generate_series(1, s.slot_capacity) g where not exists (select 1 from appointments a
    where a.service_id = s.id and a.starts_at = p_starts_at and a.seat = g and a.status in ('booked', 'checked_in')) order by g limit 1;
  if seat_ is null then perform private.fail('SLOT_TAKEN'); end if;
  return seat_;
end $$;

create function book_appointment(p_code text, p_starts_at timestamptz, p_note text default null) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare s services; r uuid;
begin
  if auth.uid() is null then perform private.fail('NOT_SIGNED_IN'); end if;
  select * into s from services where join_code = p_code and is_active and appointments_enabled for update;
  if s.id is null or not exists (select 1 from branches b join organizations o on o.id = b.organization_id
      where b.id = s.branch_id and b.is_active and o.status = 'active') then perform private.fail('SERVICE_NOT_FOUND'); end if;
  perform private.hit('book:' || auth.uid(), 20, 3600);
  if exists (select 1 from appointments where service_id = s.id and starts_at = p_starts_at and customer_id = auth.uid()
      and status in ('booked', 'checked_in')) then perform private.fail('ALREADY_BOOKED'); end if;
  insert into appointments (organization_id, branch_id, service_id, customer_id, starts_at, seat, note)
    values (s.organization_id, s.branch_id, s.id, auth.uid(), p_starts_at, private.take_seat(s, p_starts_at), nullif(left(trim(p_note), 300), ''))
    returning id into r;
  return r;
end $$;

create function change_appointment(p_id uuid, p_starts_at timestamptz default null) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare a appointments; s services; team boolean;
begin
  select * into s from services where id = (select service_id from appointments where id = p_id) for update;
  select * into a from appointments where id = p_id for update;
  team := private.has_role(a.organization_id, array['owner', 'admin', 'manager', 'staff'], a.branch_id);
  if a.id is null or not (a.customer_id = auth.uid() or team) then perform private.fail('NOT_FOUND'); end if;
  if a.status <> 'booked' then perform private.fail('WRONG_STATE'); end if;
  if not team and a.starts_at < now() + make_interval(mins => s.cancel_minutes) then perform private.fail('TOO_LATE'); end if;
  if p_starts_at is null then
    update appointments set status = 'cancelled' where id = a.id;
  elsif p_starts_at <> a.starts_at then
    update appointments set seat = private.take_seat(s, p_starts_at), starts_at = p_starts_at where id = a.id;
  end if;
  if team and a.customer_id is distinct from auth.uid() then
    perform private.audit(a.organization_id, case when p_starts_at is null then 'cancel' else 'reschedule' end, 'appointments', a.id::text);
    insert into notifications (user_id, title, body, href) select p.id,
      case when p_starts_at is null then 'Appointment cancelled' else 'Appointment moved' end, s.name || ' was changed by the branch.', '/customer'
      from profiles p where p.id = a.customer_id and p.notify_in_app;
  end if;
end $$;

-- Checking in puts the customer in the live queue in the priority lane.
create function check_in_appointment(p_id uuid) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare a appointments; s services; t tickets; team boolean;
begin
  select * into s from services where id = (select service_id from appointments where id = p_id) for update;
  select * into a from appointments where id = p_id for update;
  team := private.has_role(a.organization_id, array['owner', 'admin', 'manager', 'staff'], a.branch_id);
  if a.id is null or not (a.customer_id = auth.uid() or team) then perform private.fail('NOT_FOUND'); end if;
  if a.status <> 'booked' then perform private.fail('WRONG_STATE'); end if;
  if not team and now() not between a.starts_at - interval '30 minutes' and a.starts_at + interval '15 minutes' then
    perform private.fail('CHECK_IN_WINDOW');
  end if;
  if not private.branch_open(s.branch_id) then perform private.fail('BRANCH_CLOSED'); end if;
  t := private.add_ticket(s, (select full_name from profiles where id = a.customer_id), 'appointment', a.note, 'appointment', a.customer_id, null, null);
  update appointments set status = 'checked_in', ticket_id = t.id where id = a.id;
  return t.access_token;
end $$;

create function mark_appointment_missed(p_id uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare a appointments;
begin
  select * into a from appointments where id = p_id for update;
  if a.id is null then perform private.fail('NOT_FOUND'); end if;
  perform private.require_staff(a.organization_id, a.branch_id);
  if a.status <> 'booked' or a.starts_at > now() then perform private.fail('WRONG_STATE'); end if;
  update appointments set status = 'no_show' where id = a.id;
end $$;

create function my_appointments() returns table (id uuid, service text, service_code text, branch text, organization text,
  timezone text, starts_at timestamptz, status text, can_change boolean, can_check_in boolean)
language sql stable security definer set search_path = public, pg_temp as $$
  select a.id, s.name, s.join_code, b.name, o.name, private.branch_tz(b.id), a.starts_at, a.status,
    a.status = 'booked' and a.starts_at >= now() + make_interval(mins => s.cancel_minutes),
    a.status = 'booked' and now() between a.starts_at - interval '30 minutes' and a.starts_at + interval '15 minutes'
  from appointments a join services s on s.id = a.service_id join branches b on b.id = a.branch_id join organizations o on o.id = a.organization_id
  where a.customer_id = auth.uid() and a.starts_at > now() - interval '30 days' order by a.starts_at desc limit 50
$$;

create function branch_appointments(p_branch uuid, p_day date) returns table (id uuid, starts_at timestamptz, status text,
  service text, customer text, note text)
language sql stable security definer set search_path = public, pg_temp as $$
  select a.id, a.starts_at, a.status, s.name, coalesce(p.full_name, 'Customer'), a.note
  from appointments a join services s on s.id = a.service_id left join profiles p on p.id = a.customer_id
  where a.branch_id = p_branch and (a.starts_at at time zone private.branch_tz(p_branch))::date = p_day
    and private.has_role(a.organization_id, array['owner', 'admin', 'manager', 'staff'], a.branch_id)
  order by a.starts_at, s.name
$$;

-- ---------------------------------------------------------------- knowledge base
create table knowledge_documents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  title text not null check (length(title) between 1 and 160),
  source text not null check (source in ('text', 'txt', 'pdf', 'docx')),
  is_public boolean not null default false,
  characters int not null default 0,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  indexed_at timestamptz not null default now()
);
create index on knowledge_documents (organization_id);
create table knowledge_chunks (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references knowledge_documents(id) on delete cascade,
  organization_id uuid not null references organizations(id) on delete cascade,
  position int not null,
  content text not null,
  search tsvector generated always as (to_tsvector('english', content)) stored
);
create index on knowledge_chunks using gin (search);
create index on knowledge_chunks (organization_id);
create index on knowledge_chunks (document_id);

revoke all on knowledge_documents, knowledge_chunks from anon, authenticated;
alter table knowledge_documents enable row level security;
alter table knowledge_chunks enable row level security;
grant select on knowledge_documents, knowledge_chunks to authenticated;
grant update (title, is_public), delete on knowledge_documents to authenticated;
create policy "members read" on knowledge_documents for select to authenticated using (private.is_member(organization_id));
create policy "admins update" on knowledge_documents for update to authenticated
  using (private.has_role(organization_id, array['owner', 'admin'])) with check (private.has_role(organization_id, array['owner', 'admin']));
create policy "admins delete" on knowledge_documents for delete to authenticated using (private.has_role(organization_id, array['owner', 'admin']));
create policy "members read" on knowledge_chunks for select to authenticated using (private.is_member(organization_id));

create function save_document(p_org uuid, p_title text, p_source text, p_public boolean, p_chunks text[], p_id uuid default null) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare d uuid := p_id; total int;
begin
  if not private.has_role(p_org, array['owner', 'admin']) then perform private.fail('NOT_ALLOWED'); end if;
  select coalesce(sum(length(c)), 0) into total from unnest(p_chunks) c;
  if coalesce(array_length(p_chunks, 1), 0) not between 1 and 600 or total > 600000 then perform private.fail('DOCUMENT_TOO_LARGE'); end if;
  if d is null then
    -- Keeps one organization from using up the free database.
    if (select count(*) from knowledge_documents where organization_id = p_org) >= 50 then perform private.fail('DOCUMENT_LIMIT'); end if;
    insert into knowledge_documents (organization_id, title, source, is_public, characters, created_by)
      values (p_org, left(trim(p_title), 160), p_source, p_public, total, auth.uid()) returning id into d;
  else
    update knowledge_documents set characters = total, source = p_source, indexed_at = now() where id = d and organization_id = p_org;
    if not found then perform private.fail('NOT_FOUND'); end if;
    delete from knowledge_chunks where document_id = d;
  end if;
  insert into knowledge_chunks (document_id, organization_id, position, content) select d, p_org, i, c from unnest(p_chunks) with ordinality u(c, i);
  perform private.audit(p_org, case when p_id is null then 'add' else 'reindex' end, 'knowledge_documents', d::text, jsonb_build_object('title', p_title));
  return d;
end $$;

-- Customers (p_code) see public documents only. Members (p_org) see all of
-- their own organization's documents and nothing else.
create function search_knowledge(p_query text, p_code text default null, p_org uuid default null, p_client text default null)
returns table (chunk_id uuid, title text, content text, score real)
language plpgsql security definer set search_path = public, pg_temp as $$
declare org uuid; q tsquery; only_public boolean := p_org is null;
begin
  if p_org is not null then
    if not private.is_member(p_org) then perform private.fail('NOT_ALLOWED'); end if;
    org := p_org;
  else
    select b.organization_id into org from branches b join organizations o on o.id = b.organization_id
      where b.join_code = p_code and b.is_active and o.status = 'active';
  end if;
  if org is null then perform private.fail('NOT_FOUND'); end if;
  perform private.hit('ask:' || org, 120, 60);
  perform private.hit('ask_client:' || coalesce(auth.uid()::text, p_client, 'unknown'), 15, 60);
  -- Match any word of the question and rank passages that match more of them.
  select string_agg(quote_literal(lexeme), ' | ')::tsquery into q from unnest(to_tsvector('english', left(p_query, 500)));
  if q is null then return; end if;
  return query select c.id, d.title, c.content, ts_rank_cd(c.search, q, 1) from knowledge_chunks c
    join knowledge_documents d on d.id = c.document_id
    where c.organization_id = org and c.search @@ q and (d.is_public or not only_public) order by 4 desc, c.id limit 5;
end $$;

-- Who asked and which method answered. Question text is not stored.
create table assistant_log (
  id bigint generated always as identity primary key,
  organization_id uuid not null references organizations(id) on delete cascade,
  audience text not null check (audience in ('customer', 'team')),
  method text not null check (method in ('model', 'search', 'none')),
  model text, sources int not null default 0,
  created_at timestamptz not null default now()
);
create index on assistant_log (organization_id, created_at desc);
revoke all on assistant_log from anon, authenticated;
alter table assistant_log enable row level security;
grant select on assistant_log to authenticated;
create policy "admins read" on assistant_log for select to authenticated using (private.has_role(organization_id, array['owner', 'admin']));

create function log_assistant(p_method text, p_model text, p_sources int, p_code text default null, p_org uuid default null) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare org uuid;
begin
  if p_org is not null then
    if not private.is_member(p_org) then perform private.fail('NOT_ALLOWED'); end if;
    org := p_org;
  else select organization_id into org from branches where join_code = p_code; end if;
  if org is null then perform private.fail('NOT_FOUND'); end if;
  perform private.hit('asklog:' || org, 120, 60);
  insert into assistant_log (organization_id, audience, method, model, sources)
    values (org, case when p_org is null then 'customer' else 'team' end, p_method, left(p_model, 80), p_sources);
end $$;

-- ---------------------------------------------------------------- analytics
-- A branch-limited member always gets their own branch.
create function private.report_branch(p_org uuid, p_branch uuid) returns uuid
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare m memberships;
begin
  select * into m from memberships where organization_id = p_org and user_id = auth.uid();
  if m.id is null or m.role not in ('owner', 'admin', 'manager', 'analyst') then perform private.fail('NOT_ALLOWED'); end if;
  if m.branch_id is not null and p_branch is not null and p_branch <> m.branch_id then perform private.fail('NOT_ALLOWED'); end if;
  return coalesce(m.branch_id, p_branch);
end $$;

create function org_metrics(p_org uuid, p_from date, p_to date, p_branch uuid default null, p_service uuid default null) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare br uuid := private.report_branch(p_org, p_branch); r jsonb;
begin
  if p_to < p_from or p_to - p_from > 366 then perform private.fail('INVALID_INPUT'); end if;
  with t as materialized (
    select x.*, s.name service_name, b.name branch_name, x.created_at at time zone private.branch_tz(x.branch_id) local_at,
      extract(epoch from x.first_called_at - x.created_at) wait,
      case when x.status = 'completed' then extract(epoch from x.finished_at - x.started_at) end dur
    from tickets x join services s on s.id = x.service_id join branches b on b.id = x.branch_id
    where x.organization_id = p_org and x.source <> 'legacy' and x.service_day between p_from and p_to
      and (br is null or x.branch_id = br) and (p_service is null or x.service_id = p_service)),
  f as (select fb.* from feedback fb join t on t.id = fb.ticket_id),
  p as (select * from t where wait is not null and status = 'completed' and call_count > 0 and predicted_seconds is not null)
  select jsonb_build_object(
    'joined', count(*), 'completed', count(*) filter (where status = 'completed'), 'cancelled', count(*) filter (where status = 'cancelled'),
    'no_show', count(*) filter (where status = 'no_show'),
    'active', count(*) filter (where status in ('waiting', 'called', 'serving', 'paused')),
    'wait_avg', avg(wait), 'wait_p50', percentile_cont(0.5) within group (order by wait), 'wait_p90', percentile_cont(0.9) within group (order by wait),
    'service_avg', avg(dur),
    'by_day', (select coalesce(jsonb_agg(to_jsonb(d) order by d.day), '[]') from (select g::date as day, count(t.id) joined,
        count(t.id) filter (where status = 'completed') completed, avg(wait) wait
      from generate_series(p_from, p_to, interval '1 day') g left join t on t.service_day = g::date group by 1) d),
    'by_hour', (select coalesce(jsonb_agg(to_jsonb(h)), '[]') from (select extract(dow from local_at)::int weekday, extract(hour from local_at)::int "hour",
      count(*) n from t group by 1, 2) h),
    'by_service', (select coalesce(jsonb_agg(to_jsonb(x) order by x.joined desc), '[]') from (select service_name name, count(*) joined,
      count(*) filter (where status = 'completed') completed, avg(wait) wait, avg(dur) service, count(*) filter (where status = 'no_show') no_show
      from t group by service_id, service_name) x),
    'by_branch', (select coalesce(jsonb_agg(to_jsonb(x) order by x.joined desc), '[]') from (select branch_name name, count(*) joined,
      count(*) filter (where status = 'completed') completed, avg(wait) wait, avg(dur) service, count(*) filter (where status = 'no_show') no_show
      from t group by branch_id, branch_name) x),
    'by_staff', (select coalesce(jsonb_agg(to_jsonb(x) order by x.completed desc), '[]') from (select coalesce(pr.full_name, 'Team member') name,
      count(*) filter (where status = 'completed') completed, avg(dur) service, coalesce(sum(dur), 0) busy
      from t join profiles pr on pr.id = t.served_by group by pr.id, pr.full_name) x),
    'fairness', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (select case when priority = 'standard' then 'standard' else 'priority' end lane,
      count(*) n, avg(wait) wait, percentile_cont(0.9) within group (order by wait) p90 from t where wait is not null group by 1) x),
    'feedback', (select jsonb_build_object('n', count(*), 'avg', avg(rating), 'counts',
      (select coalesce(jsonb_object_agg(rating, n), '{}') from (select rating, count(*) n from f group by rating) c)) from f),
    'accuracy', (select jsonb_build_object('n', count(*), 'mae', avg(abs(predicted_seconds - wait)), 'baseline_mae', avg(abs(baseline_seconds - wait)),
      'in_range', avg((wait between predicted_low and predicted_high)::int),
      'recent_mae', avg(abs(predicted_seconds - wait)) filter (where service_day > p_to - 7),
      'earlier_mae', avg(abs(predicted_seconds - wait)) filter (where service_day <= p_to - 7)) from p),
    'as_of', now()) into r from t;
  return r;
end $$;

-- Joins per hour for forecasting, in branch time. Only days with data appear.
create function hourly_arrivals(p_org uuid, p_branch uuid default null, p_service uuid default null, p_days int default 84)
returns table (day date, "hour" int, n int)
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare br uuid := private.report_branch(p_org, p_branch);
begin
  return query select t.service_day, extract(hour from t.created_at at time zone private.branch_tz(t.branch_id))::int, count(*)::int
    from tickets t where t.organization_id = p_org and t.source <> 'legacy' and (br is null or t.branch_id = br)
      and (p_service is null or t.service_id = p_service) and t.service_day > current_date - least(p_days, 366)
    group by 1, 2 order by 1, 2;
end $$;

-- Live state per service, for health, bottlenecks and the simulator.
create function live_operations(p_org uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not private.is_member(p_org) then perform private.fail('NOT_ALLOWED'); end if;
  return (select coalesce(jsonb_agg(to_jsonb(x) order by x.branch, x.name), '[]') from (
    select s.id, s.name, s.branch_id, b.name branch, s.is_paused paused, private.branch_open(b.id) "open", s.capacity as max_waiting,
      v.avg_seconds, v.sd_seconds, v.sample, v.basis, v.capacity, v.open_counters,
      (select count(*)::int from tickets t where t.service_id = s.id and t.status = 'waiting') waiting,
      (select coalesce(extract(epoch from now() - min(created_at)), 0)::int from tickets t where t.service_id = s.id and t.status = 'waiting') longest_wait,
      (select count(*)::int from tickets t where t.origin_service_id = s.id and t.created_at > now() - interval '1 hour') joined_hour,
      (select count(*)::int from tickets t where t.service_id = s.id and t.status = 'completed' and t.finished_at > now() - interval '1 hour') completed_hour
    from services s join branches b on b.id = s.branch_id, lateral private.service_speed(s.id) v
    where s.organization_id = p_org and s.is_active and b.is_active
      and private.has_role(p_org, array['owner', 'admin', 'manager', 'staff', 'analyst'], b.id)) x);
end $$;

-- Quieter times for customers: average joins per hour over the last 8 weeks.
create function busy_hours(p_code text) returns table (weekday int, "hour" int, average numeric, days int)
language sql stable security definer set search_path = public, pg_temp as $$
  with b as (select id from branches where join_code = p_code and is_active),
  t as (select service_day d, extract(hour from t.created_at at time zone private.branch_tz(b.id))::int h from tickets t, b
    where t.branch_id = b.id and t.source <> 'legacy' and t.service_day between current_date - 56 and current_date - 1),
  days as (select extract(dow from d)::int w, count(distinct d)::int n from t group by 1)
  select extract(dow from t.d)::int, t.h, round(count(*)::numeric / days.n, 1), days.n from t
    join days on days.w = extract(dow from t.d) group by 1, 2, days.n having days.n >= 2
$$;

-- ---------------------------------------------------------------- support and platform
create table support_requests (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  created_by uuid references auth.users(id) on delete set null,
  subject text not null check (length(subject) between 3 and 120),
  message text not null check (length(message) between 3 and 2000),
  status text not null default 'open' check (status in ('open', 'answered', 'closed')),
  reply text check (length(reply) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on support_requests (organization_id);
revoke all on support_requests from anon, authenticated;
alter table support_requests enable row level security;
grant select on support_requests to authenticated;
grant insert (organization_id, subject, message) on support_requests to authenticated;
alter table support_requests alter column created_by set default auth.uid();
create policy "admins and platform read" on support_requests for select to authenticated
  using (private.has_role(organization_id, array['owner', 'admin']) or private.is_platform_admin());
create policy "admins ask" on support_requests for insert to authenticated with check (private.has_role(organization_id, array['owner', 'admin']));

create function answer_support(p_id uuid, p_reply text, p_close boolean default false) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare s support_requests;
begin
  if not private.is_platform_admin() then perform private.fail('NOT_ALLOWED'); end if;
  update support_requests set reply = coalesce(nullif(trim(p_reply), ''), reply), updated_at = now(),
    status = case when p_close then 'closed' else 'answered' end where id = p_id returning * into s;
  if s.id is null then perform private.fail('NOT_FOUND'); end if;
  perform private.audit(s.organization_id, 'answer_support', 'support_requests', s.id::text);
end $$;

-- Counts only. Platform admins cannot open tickets, names or feedback.
create function platform_overview() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not private.is_platform_admin() then perform private.fail('NOT_ALLOWED'); end if;
  return jsonb_build_object('users', (select count(*) from profiles), 'database_bytes', pg_database_size(current_database()),
    'tickets_day', (select count(*) from tickets where created_at > now() - interval '1 day'),
    'organizations', (select coalesce(jsonb_agg(to_jsonb(x) order by x.tickets_week desc, x.name), '[]') from (
      select o.id, o.name, o.industry, o.status, o.created_at,
        (select count(*) from memberships where organization_id = o.id) members,
        (select count(*) from branches where organization_id = o.id) branches,
        (select count(*) from tickets where organization_id = o.id and created_at > now() - interval '7 days') tickets_week,
        (select round(avg((status = 'cancelled')::int) * 100) from tickets where organization_id = o.id and created_at > now() - interval '7 days') cancelled_percent
      from organizations o) x),
    'throttled', (select coalesce(jsonb_agg(jsonb_build_object('kind', kind, 'n', n)), '[]') from (
      select split_part(key, ':', 1) kind, count(*) n from private.rate_limits
      where window_start > now() - interval '1 hour' and hits >= case split_part(key, ':', 1) when 'join' then 55 when 'join_client' then 9 when 'ask_client' then 14 else 1000 end
      group by 1) k), 'as_of', now());
end $$;

create function set_organization_status(p_org uuid, p_status text, p_reason text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not private.is_platform_admin() then perform private.fail('NOT_ALLOWED'); end if;
  if length(trim(coalesce(p_reason, ''))) < 3 then perform private.fail('REASON_REQUIRED'); end if;
  update organizations set status = p_status where id = p_org;
  if not found then perform private.fail('NOT_FOUND'); end if;
  perform private.audit(p_org, 'platform_' || p_status, 'organizations', p_org::text, jsonb_build_object('reason', p_reason));
end $$;

create function am_platform_admin() returns boolean
language sql stable security definer set search_path = public, pg_temp as $$ select private.is_platform_admin() $$;

create function copy_branch(p_branch uuid, p_name text) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare b branches; n uuid;
begin
  select * into b from branches where id = p_branch;
  if not private.has_role(b.organization_id, array['owner', 'admin']) then perform private.fail('NOT_ALLOWED'); end if;
  if length(trim(coalesce(p_name, ''))) not between 1 and 80 then perform private.fail('INVALID_INPUT'); end if;
  insert into branches (organization_id, name, timezone) values (b.organization_id, trim(p_name), b.timezone) returning id into n;
  insert into business_hours select n, weekday, opens, closes from business_hours where branch_id = b.id;
  insert into holidays (branch_id, day, name) select n, day, name from holidays where branch_id = b.id and day >= current_date;
  insert into counters (organization_id, branch_id, name) select organization_id, n, name from counters where branch_id = b.id and is_active;
  insert into services (organization_id, branch_id, name, description, prefix, default_minutes, capacity, priority_enabled, priority_ratio,
      allow_transfer_in, appointments_enabled, slot_minutes, slot_capacity, lead_minutes, window_days, cancel_minutes)
    select organization_id, n, name, description, prefix, default_minutes, capacity, priority_enabled, priority_ratio,
      allow_transfer_in, appointments_enabled, slot_minutes, slot_capacity, lead_minutes, window_days, cancel_minutes
    from services where branch_id = b.id and is_active;
  return n;
end $$;

-- ---------------------------------------------------------------- function access
-- Functions are callable by everyone by default, so close all, then open by name.
do $$
declare f record;
  anyone text[] := array['branch_public', 'service_public', 'public_directory', 'ticket_public', 'display_board', 'join_queue',
    'cancel_ticket', 'submit_feedback', 'invitation_preview', 'appointment_slots', 'search_knowledge', 'log_assistant', 'busy_hours'];
  signed_in text[] := array['create_organization', 'rotate_join_code', 'org_members', 'create_invitation', 'revoke_invitation',
    'accept_invitation', 'set_member_role', 'remove_member', 'my_tickets', 'set_favorite', 'my_favorites', 'open_counter', 'close_counter',
    'call_next', 'ticket_action', 'set_service_paused', 'find_ticket', 'clear_old_customer_details', 'delete_my_account',
    'book_appointment', 'change_appointment', 'check_in_appointment', 'mark_appointment_missed', 'my_appointments', 'branch_appointments',
    'save_document', 'org_metrics', 'hourly_arrivals', 'live_operations', 'answer_support', 'platform_overview',
    'set_organization_status', 'am_platform_admin', 'copy_branch'];
begin
  for f in select p.oid::regprocedure sig, n.nspname, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'private' or (n.nspname = 'public' and p.proname = any (anyone || signed_in || array['handle_new_user'])) loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    if f.nspname = 'public' and f.proname = any (anyone) then execute format('grant execute on function %s to anon, authenticated', f.sig);
    elsif f.nspname = 'public' and f.proname = any (signed_in) then execute format('grant execute on function %s to authenticated', f.sig);
    -- Row policies run as the caller, so these checks must stay callable.
    elsif f.nspname = 'private' and f.proname = any (array['has_role', 'is_member', 'is_platform_admin', 'can_edit_branch', 'sees_branch']) then
      execute format('grant execute on function %s to authenticated', f.sig);
    end if;
  end loop;
end $$;
