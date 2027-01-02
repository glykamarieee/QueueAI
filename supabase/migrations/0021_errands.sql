-- Errand mode, "I need more time", and a log of who opens priority documents.
alter table organizations add column if not exists errand_enabled boolean not null default true,
  add column if not exists more_time_enabled boolean not null default true,
  add column if not exists more_time_people int not null default 3 check (more_time_people between 1 and 10);
grant update (errand_enabled, more_time_enabled, more_time_people) on organizations to authenticated;
alter table tickets add column if not exists away_minutes int check (away_minutes in (5, 10, 20, 30)),
  add column if not exists head_back_notified boolean not null default false;
grant select (away_minutes, head_back_notified) on tickets to authenticated;
create index if not exists tickets_away_idx on tickets (service_id) where status = 'waiting' and away_minutes is not null and not head_back_notified;

-- Tells people on an errand to come back once the early end of their estimate is within the time they need.
-- The line is only checked when it moves, so half a visit is taken off: a little early is better than too late.
create function private.heads_back(p_service uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare w tickets; a int; e jsonb;
begin
  for w in select * from tickets where service_id = p_service and status = 'waiting' and away_minutes is not null and not head_back_notified
      order by id for update skip locked loop
    a := private.tickets_ahead(w.id);
    e := private.estimate(p_service, a);
    if a > 0 and (e ->> 'low')::int - (e ->> 'service_seconds')::int / (2 * greatest((e ->> 'open_counters')::int, 1)) > w.away_minutes * 60 then continue; end if;
    update tickets set head_back_notified = true where id = w.id;
    insert into notifications (user_id, ticket_id, title, body, href)
      select p.id, w.id, 'Head back now: ' || w.label, 'Your turn is about ' || w.away_minutes || ' minutes away.', '/t/' || w.access_token
      from profiles p where p.id = w.customer_id and p.notify_near;
    insert into push_messages (device_id, title, body, path)
      select id, 'Head back now: ' || w.label, 'Your turn is about ' || w.away_minutes || ' minutes away.', '/t/' || w.access_token from push_devices where ticket_id = w.id;
  end loop;
end $$;

-- The line got shorter, a visit ended, or another counter opened. Errors here never block staff.
create function private.line_moved() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare s uuid;
begin
  begin
    if tg_table_name = 'tickets' then perform private.heads_back(old.service_id);
    else for s in select distinct t.service_id from tickets t where t.branch_id = new.branch_id and t.status = 'waiting' and t.away_minutes is not null and not t.head_back_notified loop
      perform private.heads_back(s); end loop;
    end if;
  exception when others then raise warning 'errand alert: %', sqlerrm;
  end;
  return null;
end $$;
create trigger tickets_line_moved after update of status on tickets for each row
  when (old.status in ('waiting', 'called', 'serving') and new.status is distinct from old.status and new.status <> 'serving') execute function private.line_moved();
create trigger counters_line_moved after update of operator_id on counters for each row
  when (new.operator_id is not null and old.operator_id is distinct from new.operator_id) execute function private.line_moved();

-- p_minutes is how long the customer needs to come back. Null means they are back.
create function set_away(p_token text, p_minutes int default null) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare t tickets;
begin
  select * into t from tickets where access_token = p_token for update;
  if t.id is null then perform private.fail('NOT_FOUND'); end if;
  if t.status <> 'waiting' then perform private.fail('WRONG_STATE'); end if;
  perform private.hit('away:' || t.id, 30, 3600);
  if p_minutes is not null then
    if p_minutes not in (5, 10, 20, 30) then perform private.fail('INVALID_INPUT'); end if;
    if not (select errand_enabled from organizations where id = t.organization_id) then perform private.fail('NOT_ALLOWED'); end if;
    if (private.estimate(t.service_id, private.tickets_ahead(t.id)) ->> 'low')::int <= p_minutes * 60 then perform private.fail('TOO_CLOSE'); end if;
  end if;
  update tickets set away_minutes = p_minutes, head_back_notified = false where id = t.id returning * into t;
  perform private.log_ticket(t, case when p_minutes is null then 'back' else 'away' end, 'waiting', jsonb_build_object('minutes', p_minutes));
end $$;

-- Lets the next few people in the same lane go first. Twice per ticket at most.
create function more_time(p_token text) returns int
language plpgsql security definer set search_path = public, pg_temp as $$
declare t tickets; o organizations; spot timestamptz; n int;
begin
  -- Same lock order as staff actions: service, then ticket.
  perform 1 from services where id = (select service_id from tickets where access_token = p_token) for update;
  select * into t from tickets where access_token = p_token for update;
  if t.id is null then perform private.fail('NOT_FOUND'); end if;
  if t.status <> 'waiting' then perform private.fail('WRONG_STATE'); end if;
  select * into o from organizations where id = t.organization_id;
  if not o.more_time_enabled or t.more_time_count >= 2 then perform private.fail('NOT_ALLOWED'); end if;
  select max(sort_at), count(*) into spot, n from (select w.sort_at from tickets w where w.service_id = t.service_id and w.status = 'waiting'
    and (w.priority <> 'standard') = (t.priority <> 'standard') and (w.sort_at, w.id) > (t.sort_at, t.id) order by w.sort_at, w.id limit o.more_time_people) x;
  if n = 0 then perform private.fail('NOBODY_BEHIND'); end if;
  update tickets set sort_at = spot + interval '1 microsecond', more_time_count = more_time_count + 1, near_notified = false, head_back_notified = false
    where id = t.id returning * into t;
  perform private.log_ticket(t, 'more_time', 'waiting', jsonb_build_object('people', n));
  return n;
end $$;

-- Same function as in 0006, with what the two features above need.
create or replace function ticket_public(p_token text) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('label', t.label, 'status', t.status, 'priority', t.priority,
    'priority_requested', t.priority = 'standard' and t.priority_category_id is not null and s.priority_enabled, 'service', s.name,
    'service_code', s.join_code, 'branch', b.name, 'branch_code', b.join_code, 'organization', o.name,
    'announcement', b.announcement, 'service_paused', s.is_paused, 'counter', c.name, 'joined_at', t.created_at,
    'called_at', t.called_at, 'call_count', t.call_count, 'finished_at', t.finished_at, 'timezone', private.branch_tz(b.id),
    'ahead', a.n, 'estimate', case when t.status = 'waiting' then private.estimate(s.id, a.n) end,
    'priority_ratio', s.priority_ratio, 'priority_enabled', s.priority_enabled,
    'errands', o.errand_enabled, 'away', t.away_minutes, 'head_back', t.head_back_notified,
    'more_time', case when o.more_time_enabled and t.status = 'waiting' and t.more_time_count < 2 then o.more_time_people end,
    'behind', case when t.status = 'waiting' then (select count(*) from tickets w where w.service_id = t.service_id and w.status = 'waiting'
      and (w.priority <> 'standard') = (t.priority <> 'standard') and (w.sort_at, w.id) > (t.sort_at, t.id)) end,
    'rated', exists (select 1 from feedback f where f.ticket_id = t.id), 'as_of', now())
  from tickets t join services s on s.id = t.service_id join branches b on b.id = t.branch_id
    join organizations o on o.id = t.organization_id left join counters c on c.id = t.counter_id,
    lateral (select case when t.status = 'waiting' then private.tickets_ahead(t.id) end n) a
  where t.access_token = p_token and t.created_at > now() - interval '30 days'
$$;

-- Opening a customer's proof goes through here first, so it is always in the activity log. Customers opening their own are not logged.
create function open_proof(p_path text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare r customer_priority_requests;
begin
  select q.* into r from customer_documents d join customer_priority_requests q on q.id = d.request_id where d.path = p_path;
  if r.id is null or not (r.customer_id = auth.uid() or private.can_review(r.organization_id)) then perform private.fail('NOT_FOUND'); end if;
  if r.customer_id is distinct from auth.uid() then perform private.audit(r.organization_id, 'open', 'customer_documents', r.id::text); end if;
end $$;

revoke all on function set_away(text, int), more_time(text), open_proof(text) from public, anon, authenticated;
revoke all on function private.heads_back(uuid), private.line_moved() from public, anon, authenticated;
grant execute on function set_away(text, int), more_time(text) to anon, authenticated;
grant execute on function open_proof(text) to authenticated;
