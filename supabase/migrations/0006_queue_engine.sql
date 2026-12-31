-- Queue engine. All ticket writes go through these functions, which check
-- permissions and lock rows. Clients have no direct write access to tickets.

drop trigger if exists trg_ticket_number on tickets;
drop function if exists set_ticket_number();

alter table tickets
  add column if not exists branch_id uuid references branches(id) on delete cascade,
  add column if not exists origin_service_id uuid references services(id) on delete cascade,
  add column if not exists label text,
  add column if not exists service_day date,
  add column if not exists customer_id uuid references auth.users(id) on delete set null,
  add column if not exists customer_name text,
  add column if not exists note text,
  add column if not exists priority text not null default 'standard'
    check (priority in ('standard', 'priority', 'appointment', 'urgent')),
  -- A group the customer asked for. It gives no priority until it is confirmed.
  add column if not exists priority_category_id uuid references priority_categories(id) on delete set null,
  add column if not exists source text not null default 'legacy'
    check (source in ('legacy', 'web', 'qr', 'kiosk', 'staff', 'appointment')),
  add column if not exists access_token text not null default replace(gen_random_uuid()::text, '-', ''),
  add column if not exists idempotency_key uuid,
  add column if not exists client_key text,
  add column if not exists sort_at timestamptz not null default clock_timestamp(),
  add column if not exists counter_id uuid references counters(id) on delete set null,
  add column if not exists served_by uuid references auth.users(id) on delete set null,
  add column if not exists first_called_at timestamptz,
  add column if not exists called_at timestamptz,
  add column if not exists started_at timestamptz,
  add column if not exists finished_at timestamptz,
  add column if not exists call_count int not null default 0,
  add column if not exists near_notified boolean not null default false,
  add column if not exists ahead_at_join int,
  add column if not exists predicted_seconds int,
  add column if not exists predicted_low int,
  add column if not exists predicted_high int,
  add column if not exists baseline_seconds int,
  add column if not exists prediction_basis text;

update tickets t set
  organization_id = coalesce(t.organization_id, s.organization_id),
  branch_id = coalesce(t.branch_id, s.branch_id),
  origin_service_id = t.service_id,
  label = coalesce(t.label, s.prefix || '-' || lpad(t.number::text, 3, '0')),
  service_day = coalesce(t.service_day, t.created_at::date),
  sort_at = t.created_at
from services s where s.id = t.service_id;

alter table tickets drop constraint if exists tickets_status_check;
alter table tickets add constraint tickets_status_check
  check (status in ('waiting', 'called', 'serving', 'paused', 'completed', 'cancelled', 'no_show')) not valid;

create unique index tickets_access_token_key on tickets (access_token);
-- Older rows may hold duplicate numbers, so they are left out.
create unique index tickets_number_key on tickets (origin_service_id, service_day, number) where source <> 'legacy';
create unique index tickets_idempotency_key on tickets (origin_service_id, idempotency_key) where idempotency_key is not null;
-- A counter can hold only one customer at a time.
create unique index tickets_one_per_counter on tickets (counter_id) where status in ('called', 'serving');
create index tickets_queue on tickets (service_id, sort_at) where status = 'waiting';
create index tickets_branch_created on tickets (branch_id, created_at desc);
create index tickets_org_created on tickets (organization_id, created_at desc);
create index tickets_customer on tickets (customer_id, created_at desc);

create table ticket_events (
  id bigint generated always as identity primary key,
  ticket_id uuid not null references tickets(id) on delete cascade,
  organization_id uuid not null references organizations(id) on delete cascade,
  branch_id uuid,
  actor_id uuid,
  action text not null,
  from_status text,
  to_status text not null,
  details jsonb not null default '{}',
  created_at timestamptz not null default clock_timestamp()
);
create index on ticket_events (ticket_id, id);

create table notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  ticket_id uuid references tickets(id) on delete cascade,
  title text not null,
  body text not null,
  href text,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index on notifications (user_id, created_at desc);

create table feedback (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null unique references tickets(id) on delete cascade,
  organization_id uuid not null references organizations(id) on delete cascade,
  branch_id uuid,
  service_id uuid,
  rating int not null check (rating between 1 and 5),
  comment text check (length(comment) <= 1000),
  created_at timestamptz not null default now()
);
create index on feedback (organization_id, created_at desc);

create table favorites (
  user_id uuid not null references auth.users(id) on delete cascade,
  branch_id uuid not null references branches(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, branch_id)
);

create table customer_priority_requests (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  customer_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  message text check (length(message) <= 500),
  reviewer_id uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  reason text check (length(reason) <= 500),
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (category_id, organization_id) references priority_categories (id, organization_id) on delete cascade
);
create unique index on customer_priority_requests (customer_id, category_id) where status = 'pending';
create index on customer_priority_requests (organization_id, status, created_at);

-- ---------------------------------------------------------------- access
revoke all on tickets, ticket_events, notifications, feedback, favorites from anon, authenticated;
alter table ticket_events enable row level security;
alter table notifications enable row level security;
alter table feedback enable row level security;
alter table favorites enable row level security;

-- access_token, client_key and idempotency_key are never readable.
grant select (id, organization_id, branch_id, service_id, origin_service_id, label, number, service_day, status, priority, priority_category_id,
  source, customer_id, customer_name, note, sort_at, counter_id, served_by, created_at, first_called_at, called_at, started_at,
  finished_at, call_count, ahead_at_join, predicted_seconds, predicted_low, predicted_high, baseline_seconds, prediction_basis)
  on tickets to authenticated;
grant select on ticket_events, notifications, feedback, favorites to authenticated;
grant update (read_at) on notifications to authenticated;
grant delete on notifications, favorites to authenticated;

create policy "branch team read" on tickets for select to authenticated
  using (private.can(organization_id, 'tickets.view', branch_id));
create policy "branch team read" on ticket_events for select to authenticated
  using (private.can(organization_id, 'tickets.view', branch_id));
create policy "own" on notifications for select to authenticated using (user_id = auth.uid());
create policy "own update" on notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own delete" on notifications for delete to authenticated using (user_id = auth.uid());
create policy "reports read" on feedback for select to authenticated
  using (private.can(organization_id, 'reports.view', branch_id));
create policy "own" on favorites for select to authenticated using (user_id = auth.uid());
create policy "own delete" on favorites for delete to authenticated using (user_id = auth.uid());

-- ---------------------------------------------------------------- time and state helpers
create function private.branch_tz(p_branch uuid) returns text
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(b.timezone, o.timezone, 'UTC') from branches b join organizations o on o.id = b.organization_id where b.id = p_branch
$$;

-- No hours configured means always open.
create function private.branch_open(p_branch uuid, p_at timestamptz default now()) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select b.is_active and b.accepting and o.status = 'active'
    and not exists (select 1 from holidays h where h.branch_id = b.id and h.day = l.ts::date)
    and (not exists (select 1 from business_hours where branch_id = b.id)
      or exists (select 1 from business_hours h where h.branch_id = b.id
        and h.weekday = extract(dow from l.ts) and l.ts::time >= h.opens and l.ts::time < h.closes))
  from branches b join organizations o on o.id = b.organization_id,
    lateral (select p_at at time zone private.branch_tz(b.id) as ts) l
  where b.id = p_branch
$$;

create function private.log_ticket(t tickets, p_action text, p_from text, p_details jsonb default '{}') returns void
language sql security definer set search_path = public, pg_temp as $$
  insert into ticket_events (ticket_id, organization_id, branch_id, actor_id, action, from_status, to_status, details)
  values (t.id, t.organization_id, t.branch_id, auth.uid(), p_action, p_from, t.status, coalesce(p_details, '{}'))
$$;

create function private.notify(t tickets, p_title text, p_body text) returns void
language sql security definer set search_path = public, pg_temp as $$
  insert into notifications (user_id, ticket_id, title, body, href)
  select p.id, t.id, p_title, p_body, '/t/' || t.access_token from profiles p
  where p.id = t.customer_id and p.notify_in_app
$$;

-- ---------------------------------------------------------------- order
-- Published rule: priority customers go first, but after `priority_ratio`
-- priority customers in a row the next regular customer is served.
-- Returns how many waiting tickets will be called before this one.
create function private.tickets_ahead(p_ticket uuid) returns int
language sql stable security definer set search_path = public, pg_temp as $$
  with t as (select t.*, s.priority_ratio r, s.priority_enabled pe, greatest(s.priority_ratio - s.priority_streak, 0) credit
             from tickets t join services s on s.id = t.service_id where t.id = p_ticket),
  q as (select w.id, w.sort_at, (t.pe and w.priority <> 'standard') pri from tickets w, t
        where w.service_id = t.service_id and w.status = 'waiting'),
  n as (select t.*, (t.pe and t.priority <> 'standard') pri,
    (select count(*) from q where q.pri and (q.sort_at, q.id) < (t.sort_at, t.id)) p_before,
    (select count(*) from q where not q.pri and (q.sort_at, q.id) < (t.sort_at, t.id)) s_before,
    (select count(*) from q where q.pri) p_all, (select count(*) from q where not q.pri) s_all from t)
  select (case
    when pri then p_before + case when p_before < credit then 0
      else least(s_all, ceil((p_before - credit + 1)::numeric / r)) end
    else s_before + least(p_all, credit + s_before * r) end)::int
  from n
$$;

-- Service speed: the last 100 completed visits within 28 days when there are
-- at least 8, otherwise the typical minutes set by the organization.
create function private.service_speed(p_service uuid)
returns table (avg_seconds numeric, sd_seconds numeric, sample int, basis text, capacity numeric, open_counters int, busy int)
language sql stable security definer set search_path = public, pg_temp as $$
  with s as (select * from services where id = p_service),
  h as (select avg(d) a, coalesce(stddev_samp(d), 0) sd, count(*)::int n from (
      select extract(epoch from finished_at - started_at) d from tickets
      where service_id = p_service and status = 'completed' and started_at > now() - interval '28 days'
        and finished_at - started_at between interval '10 seconds' and interval '4 hours'
      order by finished_at desc limit 100) x),
  c as (select c.id, c.branch_id from counters c, s where c.branch_id = s.branch_id and c.operator_id is not null and c.is_active
      and (not exists (select 1 from counter_services cs where cs.counter_id = c.id)
        or exists (select 1 from counter_services cs where cs.counter_id = c.id and cs.service_id = s.id))),
  -- A counter shared by several busy services counts as a fraction for each.
  share as (select c.id, 1.0 / greatest(1, (select count(*) from services o where o.branch_id = c.branch_id and o.is_active
      and (o.id = p_service or exists (select 1 from tickets w where w.service_id = o.id and w.status = 'waiting'))
      and (not exists (select 1 from counter_services cs where cs.counter_id = c.id)
        or exists (select 1 from counter_services cs where cs.counter_id = c.id and cs.service_id = o.id)))) f from c)
  select case when h.n >= 8 then h.a else s.default_minutes * 60 end,
    case when h.n >= 8 then h.sd else s.default_minutes * 30 end,
    h.n, case when h.n >= 8 then 'history' else 'typical' end,
    coalesce((select sum(f) from share), 0), (select count(*)::int from c),
    (select count(*)::int from tickets t where t.counter_id in (select id from c) and t.status in ('called', 'serving'))
  from s, h
$$;

create function private.estimate(p_service uuid, p_ahead int) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'seconds', round(e.w), 'low', round(greatest(0, e.w - 1.28 * e.sd)), 'high', round(e.w + 1.28 * e.sd),
    'basis', v.basis, 'sample', v.sample, 'open_counters', v.open_counters, 'service_seconds', round(v.avg_seconds))
  from private.service_speed(p_service) v,
    lateral (select p_ahead + case when v.busy >= greatest(v.open_counters, 1) then 0.5 else 0 end units,
      case when v.capacity > 0 then v.capacity else 1 end cap) k,
    lateral (select k.units * v.avg_seconds / k.cap w, sqrt(k.units) * v.sd_seconds / k.cap sd) e
$$;

-- ---------------------------------------------------------------- public reads
create function private.service_card(s services) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('code', s.join_code, 'name', s.name, 'description', s.description, 'paused', s.is_paused,
    'waiting', w.n, 'full', s.capacity is not null and w.n >= s.capacity, 'priority', s.priority_enabled,
    'priority_ratio', s.priority_ratio, 'appointments', s.appointments_enabled, 'estimate', private.estimate(s.id, w.n))
  from (select count(*)::int n from tickets where service_id = s.id and status = 'waiting') w
$$;

create function branch_public(p_code text) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('code', b.join_code, 'name', b.name, 'address', b.address, 'announcement', b.announcement,
    'organization', o.name, 'industry', o.industry, 'description', o.description, 'timezone', private.branch_tz(b.id),
    'open', private.branch_open(b.id), 'accepting', b.accepting,
    'saved', exists (select 1 from favorites f where f.branch_id = b.id and f.user_id = auth.uid()),
    'hours', coalesce((select jsonb_agg(jsonb_build_object('weekday', weekday, 'opens', to_char(opens, 'HH24:MI'),
      'closes', to_char(closes, 'HH24:MI')) order by weekday) from business_hours where branch_id = b.id), '[]'),
    'categories', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name) order by name) from priority_categories
      where organization_id = o.id and is_active), '[]'),
    'holidays', coalesce((select jsonb_agg(jsonb_build_object('day', day, 'name', name) order by day) from holidays
      where branch_id = b.id and day between current_date - 1 and current_date + 30), '[]'),
    'services', coalesce((select jsonb_agg(private.service_card(s) order by s.name) from services s
      where s.branch_id = b.id and s.is_active), '[]'), 'as_of', now())
  from branches b join organizations o on o.id = b.organization_id
  where b.join_code = p_code and b.is_active and o.status = 'active'
$$;

create function service_public(p_code text) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select private.service_card(s) || jsonb_build_object('branch', b.name, 'branch_code', b.join_code, 'organization', o.name,
    'categories', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'approved', exists (select 1 from customer_priority_requests r
        where r.customer_id = auth.uid() and r.category_id = c.id and r.status = 'approved' and r.expires_at > now())) order by c.name)
      from priority_categories c where c.organization_id = o.id and c.is_active), '[]'),
    'open', private.branch_open(b.id), 'timezone', private.branch_tz(b.id), 'slot_minutes', s.slot_minutes,
    'window_days', s.window_days, 'cancel_minutes', s.cancel_minutes)
  from services s join branches b on b.id = s.branch_id join organizations o on o.id = s.organization_id
  where s.join_code = p_code and s.is_active and b.is_active and o.status = 'active'
$$;

create function public_directory(p_query text default '', p_industry text default null)
returns table (code text, branch text, organization text, industry text, address text, open boolean, waiting int, saved boolean)
language sql stable security definer set search_path = public, pg_temp as $$
  select b.join_code, b.name, o.name, o.industry, b.address, private.branch_open(b.id),
    (select count(*)::int from tickets t where t.branch_id = b.id and t.status = 'waiting'),
    exists (select 1 from favorites f where f.branch_id = b.id and f.user_id = auth.uid())
  from branches b join organizations o on o.id = b.organization_id
  where o.is_public and o.status = 'active' and b.is_active
    and (p_industry is null or o.industry = p_industry)
    and (coalesce(trim(p_query), '') = '' or strpos(lower(concat_ws(' ', o.name, b.name, b.address)), lower(trim(p_query))) > 0)
    and exists (select 1 from services s where s.branch_id = b.id and s.is_active)
  order by o.name, b.name limit 60
$$;

-- Ticket links stop working 30 days after the visit.
create function ticket_public(p_token text) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('label', t.label, 'status', t.status, 'priority', t.priority,
    'priority_requested', t.priority = 'standard' and t.priority_category_id is not null and s.priority_enabled, 'service', s.name,
    'service_code', s.join_code, 'branch', b.name, 'branch_code', b.join_code, 'organization', o.name,
    'announcement', b.announcement, 'service_paused', s.is_paused, 'counter', c.name, 'joined_at', t.created_at,
    'called_at', t.called_at, 'call_count', t.call_count, 'finished_at', t.finished_at, 'timezone', private.branch_tz(b.id),
    'ahead', a.n, 'estimate', case when t.status = 'waiting' then private.estimate(s.id, a.n) end,
    'priority_ratio', s.priority_ratio, 'priority_enabled', s.priority_enabled,
    'rated', exists (select 1 from feedback f where f.ticket_id = t.id), 'as_of', now())
  from tickets t join services s on s.id = t.service_id join branches b on b.id = t.branch_id
    join organizations o on o.id = t.organization_id left join counters c on c.id = t.counter_id,
    lateral (select case when t.status = 'waiting' then private.tickets_ahead(t.id) end n) a
  where t.access_token = p_token and t.created_at > now() - interval '30 days'
$$;

-- Public screen. Ticket numbers only: no names, notes or priority reasons.
create function display_board(p_code text) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('branch', b.name, 'organization', o.name, 'announcement', b.announcement,
    'open', private.branch_open(b.id), 'timezone', private.branch_tz(b.id), 'as_of', now(),
    'now', coalesce((select jsonb_agg(jsonb_build_object('label', t.label, 'status', t.status, 'counter', c.name,
        'service', s.name, 'called_at', t.called_at, 'call_count', t.call_count) order by t.called_at desc)
      from tickets t join services s on s.id = t.service_id left join counters c on c.id = t.counter_id
      where t.branch_id = b.id and t.status in ('called', 'serving') and t.called_at > now() - interval '12 hours'), '[]'),
    'services', coalesce((select jsonb_agg(jsonb_build_object('name', s.name, 'paused', s.is_paused, 'waiting',
        (select count(*) from tickets t where t.service_id = s.id and t.status = 'waiting')) order by s.name)
      from services s where s.branch_id = b.id and s.is_active), '[]'))
  from branches b join organizations o on o.id = b.organization_id
  where b.join_code = p_code and b.is_active and o.status = 'active'
$$;

create function my_tickets() returns table (token text, label text, status text, service text, branch text,
  organization text, branch_code text, created_at timestamptz, ahead int, rated boolean)
language sql stable security definer set search_path = public, pg_temp as $$
  select t.access_token, t.label, t.status, s.name, b.name, o.name, b.join_code, t.created_at,
    case when t.status = 'waiting' then private.tickets_ahead(t.id) end,
    exists (select 1 from feedback f where f.ticket_id = t.id)
  from tickets t join services s on s.id = t.service_id join branches b on b.id = t.branch_id
    join organizations o on o.id = t.organization_id
  where t.customer_id = auth.uid() order by t.created_at desc limit 50
$$;

-- ---------------------------------------------------------------- joining
-- Caller must hold the service row lock.
create function private.add_ticket(s services, p_name text, p_priority text, p_note text, p_source text,
  p_customer uuid, p_idempotency uuid, p_client text, p_category uuid default null) returns tickets
language plpgsql security definer set search_path = public, pg_temp as $$
declare t tickets; d date := (now() at time zone private.branch_tz(s.branch_id))::date; n int; a int; e jsonb;
begin
  select coalesce(max(number), 0) + 1 into n from tickets where origin_service_id = s.id and service_day = d;
  insert into tickets (organization_id, branch_id, service_id, origin_service_id, number, label, service_day, status,
      customer_id, customer_name, note, priority, source, idempotency_key, client_key, created_at, priority_category_id)
    values (s.organization_id, s.branch_id, s.id, s.id, n, s.prefix || '-' || lpad(n::text, 3, '0'), d, 'waiting',
      p_customer, nullif(left(trim(p_name), 80), ''), nullif(left(trim(p_note), 300), ''), p_priority, p_source,
      p_idempotency, p_client, clock_timestamp(), p_category)
    returning * into t;
  a := private.tickets_ahead(t.id);
  e := private.estimate(s.id, a);
  -- Stored so the prediction can later be compared with what happened.
  update tickets set ahead_at_join = a, predicted_seconds = (e ->> 'seconds')::int, predicted_low = (e ->> 'low')::int,
    predicted_high = (e ->> 'high')::int, prediction_basis = e ->> 'basis', baseline_seconds = round(a * s.default_minutes * 60)
    where id = t.id returning * into t;
  perform private.log_ticket(t, 'join', null, jsonb_build_object('source', p_source));
  return t;
end $$;

create function join_queue(p_code text, p_name text default null, p_category uuid default null, p_note text default null,
  p_source text default 'web', p_idempotency uuid default null, p_client text default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare s services; t tickets; uid uuid := auth.uid(); approved boolean := false;
begin
  select * into s from services where join_code = p_code and is_active for update;
  if s.id is null or not exists (select 1 from branches b join organizations o on o.id = b.organization_id
      where b.id = s.branch_id and b.is_active and o.status = 'active') then
    perform private.fail('SERVICE_NOT_FOUND');
  end if;
  if p_source not in ('web', 'qr', 'kiosk', 'staff') 
    or (p_category is not null and not exists (select 1 from priority_categories where id = p_category and organization_id = s.organization_id and is_active)) then
    perform private.fail('INVALID_INPUT');
  end if;
  if exists (select 1 from profiles where id = uid and status <> 'active') then perform private.fail('ACCOUNT_SUSPENDED'); end if;
  if p_source = 'staff' and not private.can(s.organization_id, 'queue.operate', s.branch_id) then
    perform private.fail('NOT_ALLOWED');
  end if;
  -- A retry of the same request returns the same ticket.
  if p_idempotency is not null then
    select * into t from tickets where origin_service_id = s.id and idempotency_key = p_idempotency;
  end if;
  -- One active ticket per person per service. Kiosks and staff serve many people.
  if t.id is null and p_source in ('web', 'qr') then
    select * into t from tickets where service_id = s.id and status in ('waiting', 'called', 'serving', 'paused')
      and (customer_id = uid or (uid is null and p_client is not null and client_key = p_client)) limit 1;
  end if;
  if t.id is not null then return jsonb_build_object('token', t.access_token, 'label', t.label, 'existing', true); end if;

  if not private.branch_open(s.branch_id) then perform private.fail('BRANCH_CLOSED'); end if;
  if s.is_paused then perform private.fail('SERVICE_PAUSED'); end if;
  if s.capacity is not null and (select count(*) from tickets where service_id = s.id and status = 'waiting') >= s.capacity then
    perform private.fail('QUEUE_FULL');
  end if;
  perform private.hit('join:' || s.id, 60, 60);
  if p_source in ('web', 'qr') then perform private.hit('join_client:' || coalesce(uid::text, p_client, 'unknown'), 10, 600); end if;
  -- Choosing a group is only a request. It counts at once when staff add the
  -- ticket in person or this customer already has an approved request.
  if p_category is not null then
    approved := p_source = 'staff' or (p_source in ('web', 'qr') and exists (select 1 from customer_priority_requests r
      where r.customer_id = uid and r.category_id = p_category and r.status = 'approved' and r.expires_at > now()));
  end if;
  t := private.add_ticket(s, p_name, case when approved then 'priority' else 'standard' end, p_note, p_source,
    case when p_source in ('web', 'qr') then uid end, p_idempotency, case when p_source in ('web', 'qr') then p_client end, p_category);
  return jsonb_build_object('token', t.access_token, 'label', t.label, 'existing', false);
end $$;

create function cancel_ticket(p_token text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare t tickets; prev text;
begin
  select * into t from tickets where access_token = p_token for update;
  if t.id is null then perform private.fail('NOT_FOUND'); end if;
  if t.status not in ('waiting', 'called', 'paused') then perform private.fail('WRONG_STATE'); end if;
  prev := t.status;
  update tickets set status = 'cancelled', finished_at = now(), counter_id = null where id = t.id returning * into t;
  perform private.log_ticket(t, 'cancel', prev, '{"by": "customer"}');
end $$;

create function submit_feedback(p_token text, p_rating int, p_comment text default null) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare t tickets;
begin
  select * into t from tickets where access_token = p_token;
  if t.id is null then perform private.fail('NOT_FOUND'); end if;
  if t.status <> 'completed' or t.finished_at < now() - interval '14 days' then perform private.fail('WRONG_STATE'); end if;
  if p_rating is null or p_rating not between 1 and 5 then perform private.fail('INVALID_INPUT'); end if;
  insert into feedback (ticket_id, organization_id, branch_id, service_id, rating, comment)
    values (t.id, t.organization_id, t.branch_id, t.service_id, p_rating, nullif(left(trim(p_comment), 1000), ''))
    on conflict (ticket_id) do nothing;
  if not found then perform private.fail('ALREADY_RATED'); end if;
end $$;

create function set_favorite(p_code text, p_saved boolean) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare b uuid;
begin
  if auth.uid() is null then perform private.fail('NOT_SIGNED_IN'); end if;
  select id into b from branches where join_code = p_code;
  if b is null then perform private.fail('NOT_FOUND'); end if;
  if p_saved then insert into favorites (user_id, branch_id) values (auth.uid(), b) on conflict do nothing;
  else delete from favorites where user_id = auth.uid() and branch_id = b; end if;
end $$;

create function my_favorites() returns table (code text, branch text, organization text, open boolean)
language sql stable security definer set search_path = public, pg_temp as $$
  select b.join_code, b.name, o.name, private.branch_open(b.id) from favorites f join branches b on b.id = f.branch_id
    join organizations o on o.id = b.organization_id
  where f.user_id = auth.uid() and b.is_active and o.status = 'active' order by f.created_at desc
$$;

-- ---------------------------------------------------------------- staff
create function private.require_staff(p_org uuid, p_branch uuid) returns void
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not private.can(p_org, 'queue.operate', p_branch) then perform private.fail('NOT_ALLOWED'); end if;
  if exists (select 1 from organizations where id = p_org and status <> 'active') then perform private.fail('ORG_SUSPENDED'); end if;
end $$;

create function open_counter(p_counter uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare c counters;
begin
  select * into c from counters where id = p_counter for update;
  if c.id is null then perform private.fail('NOT_FOUND'); end if;
  perform private.require_staff(c.organization_id, c.branch_id);
  if not c.is_active then perform private.fail('WRONG_STATE'); end if;
  if exists (select 1 from counter_staff where counter_id = c.id) and not exists (select 1 from counter_staff where counter_id = c.id and user_id = auth.uid())
    and not private.can(c.organization_id, 'branch.manage', c.branch_id) then perform private.fail('COUNTER_NOT_ASSIGNED'); end if;
  if c.operator_id is not null and c.operator_id <> auth.uid() then perform private.fail('COUNTER_TAKEN'); end if;
  if exists (select 1 from tickets t join counters o on o.id = t.counter_id
      where o.operator_id = auth.uid() and o.id <> c.id and t.status in ('called', 'serving')) then
    perform private.fail('COUNTER_BUSY');
  end if;
  update counters set operator_id = null, opened_at = null where operator_id = auth.uid() and id <> c.id;
  update counters set operator_id = auth.uid(), opened_at = coalesce(opened_at, now()) where id = c.id;
  perform private.audit(c.organization_id, 'open_counter', 'counters', c.id::text);
end $$;

create function close_counter(p_counter uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare c counters;
begin
  select * into c from counters where id = p_counter for update;
  if c.id is null then perform private.fail('NOT_FOUND'); end if;
  -- Managers may close a counter that someone left open.
  if c.operator_id is distinct from auth.uid()
    and not private.can(c.organization_id, 'branch.manage', c.branch_id) then
    perform private.fail('NOT_ALLOWED');
  end if;
  if exists (select 1 from tickets where counter_id = c.id and status in ('called', 'serving')) then perform private.fail('COUNTER_BUSY'); end if;
  update counters set operator_id = null, opened_at = null where id = c.id;
  perform private.audit(c.organization_id, 'close_counter', 'counters', c.id::text);
end $$;

create function private.place_at_counter(p_ticket uuid, c counters, p_action text, p_details jsonb default '{}') returns tickets
language plpgsql security definer set search_path = public, pg_temp as $$
declare t tickets; near record;
begin
  update tickets set status = 'called', counter_id = c.id, served_by = auth.uid(), called_at = clock_timestamp(),
    first_called_at = coalesce(first_called_at, clock_timestamp()), call_count = 1
    where id = p_ticket returning * into t;
  perform private.log_ticket(t, p_action, 'waiting', p_details || jsonb_build_object('counter', c.name));
  perform private.notify(t, 'It''s your turn: ' || t.label, 'Please go to ' || c.name || '.');
  for near in select w.* from tickets w where w.service_id = t.service_id and w.status = 'waiting' and w.customer_id is not null
      and not w.near_notified and private.tickets_ahead(w.id) <= 2 loop
    update tickets set near_notified = true where id = near.id;
    perform private.notify((select x from tickets x where x.id = near.id), 'Almost your turn: ' || near.label, 'Please stay close by.');
  end loop;
  return t;
end $$;

-- Locks the counter, then every queue it serves in a fixed order. Two staff
-- pressing the button together are handled one after the other.
create function call_next(p_counter uuid) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare c counters; s services; t tickets; best tickets; best_pri boolean; pri boolean; has_std boolean;
begin
  select * into c from counters where id = p_counter for update;
  if c.id is null then perform private.fail('NOT_FOUND'); end if;
  perform private.require_staff(c.organization_id, c.branch_id);
  if c.operator_id is distinct from auth.uid() then perform private.fail('COUNTER_NOT_OPEN'); end if;
  if exists (select 1 from tickets where counter_id = c.id and status in ('called', 'serving')) then perform private.fail('COUNTER_BUSY'); end if;
  for s in select * from services x where x.branch_id = c.branch_id and x.is_active and not x.is_paused
      and (not exists (select 1 from counter_services cs where cs.counter_id = c.id)
        or exists (select 1 from counter_services cs where cs.counter_id = c.id and cs.service_id = x.id))
      order by x.id for update loop
    t := null;
    select exists (select 1 from tickets where service_id = s.id and status = 'waiting'
      and not (s.priority_enabled and priority <> 'standard')) into has_std;
    pri := s.priority_enabled and (s.priority_streak < s.priority_ratio or not has_std);
    if pri then
      select * into t from tickets where service_id = s.id and status = 'waiting' and priority <> 'standard' order by sort_at, id limit 1;
    end if;
    if t.id is null then
      pri := false;
      select * into t from tickets where service_id = s.id and status = 'waiting'
        and not (s.priority_enabled and priority <> 'standard') order by sort_at, id limit 1;
    end if;
    if t.id is not null and (best.id is null or (t.sort_at, t.id) < (best.sort_at, best.id)) then best := t; best_pri := pri; end if;
  end loop;
  if best.id is null then return null; end if;
  update services set priority_streak = case when best_pri then least(priority_streak + 1, priority_ratio) else 0 end where id = best.service_id;
  best := private.place_at_counter(best.id, c, 'call');
  return best.id;
end $$;

create function ticket_action(p_ticket uuid, p_action text, p_target uuid default null, p_reason text default null) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  t tickets; c counters; dest services; prev text; manager boolean; info jsonb := '{}';
  reason text := nullif(left(trim(p_reason), 300), '');
  allowed text[] := case p_action
    when 'recall' then array['called'] when 'start' then array['called'] when 'complete' then array['serving']
    when 'no_show' then array['called'] when 'skip' then array['called'] when 'hold' then array['called', 'serving']
    when 'resume' then array['paused'] when 'cancel' then array['waiting', 'called', 'paused']
    when 'transfer' then array['waiting', 'called', 'serving', 'paused'] when 'call' then array['waiting']
    when 'standard' then array['waiting'] when 'priority' then array['waiting'] when 'urgent' then array['waiting'] end;
begin
  if allowed is null then perform private.fail('INVALID_INPUT'); end if;
  if p_action = 'call' then select * into c from counters where id = p_target for update; end if;
  -- Same lock order as call_next: counter, services, ticket.
  perform 1 from services where id in (p_target, (select service_id from tickets where id = p_ticket)) order by id for update;
  select * into t from tickets where id = p_ticket for update;
  if t.id is null then perform private.fail('NOT_FOUND'); end if;
  perform private.require_staff(t.organization_id, t.branch_id);
  if not (t.status = any (allowed)) then perform private.fail('WRONG_STATE'); end if;
  manager := private.can(t.organization_id, 'branch.manage', t.branch_id);
  if t.status in ('called', 'serving') and not manager
    and not exists (select 1 from counters where id = t.counter_id and operator_id = auth.uid()) then
    perform private.fail('NOT_YOUR_TICKET');
  end if;
  prev := t.status;

  if p_action = 'recall' then
    if t.called_at > clock_timestamp() - interval '3 seconds' then return; end if; -- double tap
    update tickets set call_count = call_count + 1, called_at = clock_timestamp() where id = t.id returning * into t;
    perform private.notify(t, 'Second call: ' || t.label, 'Please go to the counter now.');
  elsif p_action = 'start' then
    update tickets set status = 'serving', started_at = clock_timestamp() where id = t.id returning * into t;
  elsif p_action = 'complete' then
    update tickets set status = 'completed', finished_at = clock_timestamp() where id = t.id returning * into t;
    perform private.notify(t, 'Visit complete: ' || t.label, 'Tell us how it went.');
  elsif p_action = 'no_show' then
    update tickets set status = 'no_show', finished_at = clock_timestamp() where id = t.id returning * into t;
    perform private.notify(t, 'You missed your turn: ' || t.label, 'You can join the queue again.');
  elsif p_action = 'skip' then
    update tickets set status = 'waiting', counter_id = null, served_by = null, called_at = null, sort_at = clock_timestamp()
      where id = t.id returning * into t;
    perform private.notify(t, 'Moved to the end: ' || t.label, 'You were not at the counter, so your ticket moved back.');
  elsif p_action = 'hold' then
    update tickets set status = 'paused', counter_id = null where id = t.id returning * into t;
  elsif p_action = 'resume' then
    -- sort_at is unchanged, so the customer keeps their place.
    update tickets set status = 'waiting', started_at = null, called_at = null, served_by = null where id = t.id returning * into t;
  elsif p_action = 'cancel' then
    update tickets set status = 'cancelled', finished_at = clock_timestamp(), counter_id = null where id = t.id returning * into t;
    info := '{"by": "staff"}';
  elsif p_action = 'transfer' then
    select * into dest from services where id = p_target;
    if dest.id is null or dest.organization_id <> t.organization_id or dest.id = t.service_id or not dest.is_active or not dest.allow_transfer_in
      or dest.branch_id <> t.branch_id then perform private.fail('TRANSFER_NOT_ALLOWED'); end if;
    info := jsonb_build_object('from_service', t.service_id, 'to_service', dest.id, 'to', dest.name);
    update tickets set status = 'waiting', service_id = dest.id, counter_id = null, served_by = null, called_at = null, started_at = null,
      near_notified = false where id = t.id returning * into t;
    perform private.notify(t, 'Transferred: ' || t.label, 'You are now in the queue for ' || dest.name || '. You kept your place.');
  elsif p_action = 'call' then
    -- Out of order, so a reason is required and logged.
    if reason is null then perform private.fail('REASON_REQUIRED'); end if;
    if c.id is null or c.branch_id <> t.branch_id or c.operator_id is distinct from auth.uid() then perform private.fail('COUNTER_NOT_OPEN'); end if;
    if exists (select 1 from tickets where counter_id = c.id and status in ('called', 'serving')) then perform private.fail('COUNTER_BUSY'); end if;
    perform private.place_at_counter(t.id, c, 'call_out_of_order', jsonb_build_object('reason', reason));
    return;
  else -- change priority
    if p_action = 'priority' and t.priority_category_id is null then perform private.fail('INVALID_INPUT'); end if;
    if p_action = 'urgent' and reason is null then perform private.fail('REASON_REQUIRED'); end if;
    info := jsonb_build_object('from_priority', t.priority, 'to_priority', p_action);
    update tickets set priority = p_action where id = t.id returning * into t;
  end if;
  perform private.log_ticket(t, p_action, prev, info || case when reason is null then '{}' else jsonb_build_object('reason', reason) end);
end $$;

create function set_service_paused(p_service uuid, p_paused boolean) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare s services;
begin
  select * into s from services where id = p_service for update;
  if s.id is null then perform private.fail('NOT_FOUND'); end if;
  perform private.require_staff(s.organization_id, s.branch_id);
  update services set is_paused = p_paused where id = s.id;
end $$;

-- Accepts a ticket link code or a printed number from today.
create function find_ticket(p_org uuid, p_query text) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare r uuid;
begin
  if not private.is_member(p_org) then perform private.fail('NOT_ALLOWED'); end if;
  perform private.hit('find:' || auth.uid(), 60, 60);
  select id into r from tickets t where t.organization_id = p_org
    and private.can(p_org, 'queue.operate', t.branch_id)
    and (t.access_token = p_query or (t.label = upper(trim(p_query)) and t.created_at > now() - interval '20 hours'))
    order by t.created_at desc limit 1;
  return r;
end $$;

-- ---------------------------------------------------------------- privacy
create function clear_old_customer_details(p_org uuid) returns int
language plpgsql security definer set search_path = public, pg_temp as $$
declare n int;
begin
  if not private.can(p_org, 'organization.manage') then perform private.fail('NOT_ALLOWED'); end if;
  update tickets t set customer_name = null, note = null, customer_id = null, client_key = null from organizations o
    where o.id = p_org and t.organization_id = p_org and t.created_at < now() - make_interval(days => o.retention_days)
      and (t.customer_name is not null or t.note is not null or t.customer_id is not null or t.client_key is not null);
  get diagnostics n = row_count;
  perform private.audit(p_org, 'clear_customer_details', 'tickets', null, jsonb_build_object('count', n));
  return n;
end $$;

create function delete_my_account() returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare o uuid;
begin
  if auth.uid() is null then perform private.fail('NOT_SIGNED_IN'); end if;
  for o in select organization_id from organization_memberships where user_id = auth.uid() and role = 'owner' loop
    perform private.guard_last_owner(o, auth.uid());
  end loop;
  update tickets set customer_name = null, note = null where customer_id = auth.uid();
  delete from auth.users where id = auth.uid();
end $$;

-- ---------------------------------------------------------------- live updates
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table tickets, notifications;
  end if;
end $$;
