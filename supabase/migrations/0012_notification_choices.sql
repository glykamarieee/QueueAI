-- Customers choose which notifications they get:
--   notify_in_app        called, missed, moved, transferred, finished
--   notify_near          almost your turn
--   notify_appointments  reminders and changes made by the branch
alter table profiles
  add column if not exists notify_near boolean not null default true,
  add column if not exists notify_appointments boolean not null default true;
-- Anyone who had turned everything off keeps everything off.
update profiles set notify_near = false, notify_appointments = false where not notify_in_app;
grant update (notify_near, notify_appointments) on profiles to authenticated;

-- Same functions as before. Only the setting they check has changed.
create or replace function private.place_at_counter(p_ticket uuid, c counters, p_action text, p_details jsonb default '{}') returns tickets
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
    insert into notifications (user_id, ticket_id, title, body, href)
      select p.id, near.id, 'Almost your turn: ' || near.label, 'Please stay close by.', '/t/' || near.access_token
      from profiles p where p.id = near.customer_id and p.notify_near;
  end loop;
  return t;
end $$;

create or replace function change_appointment(p_id uuid, p_starts_at timestamptz default null) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare a appointments; s services; team boolean;
begin
  select * into s from services where id = (select service_id from appointments where id = p_id) for update;
  select * into a from appointments where id = p_id for update;
  team := private.can(a.organization_id, 'queue.operate', a.branch_id);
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
      from profiles p where p.id = a.customer_id and p.notify_appointments;
  end if;
end $$;

create or replace function remind_me() returns int
language plpgsql security definer set search_path = public, pg_temp as $$
declare n int;
begin
  with due as (
    update appointments a set reminded_at = now()
    where a.customer_id = auth.uid() and a.status = 'booked' and a.reminded_at is null
      and a.starts_at between now() and now() + interval '24 hours'
      and exists (select 1 from profiles where id = auth.uid() and notify_appointments)
    returning a.customer_id, a.service_id, a.branch_id, a.starts_at)
  insert into notifications (user_id, title, body, href)
    select d.customer_id, 'Appointment soon', s.name || ' at ' || b.name || ', ' ||
      to_char(d.starts_at at time zone private.branch_tz(d.branch_id), 'Mon FMDD, FMHH12:MI AM') || '. Check in from 30 minutes before.', '/customer'
    from due d join services s on s.id = d.service_id join branches b on b.id = d.branch_id;
  get diagnostics n = row_count;
  return n;
end $$;
