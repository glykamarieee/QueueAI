-- Reminds the signed-in customer once about each appointment in the next 24 hours.
-- It runs when they open the app, so it needs no paid scheduler.
alter table appointments add column if not exists reminded_at timestamptz;
create function remind_me() returns int
language plpgsql security definer set search_path = public, pg_temp as $$
declare n int;
begin
  with due as (
    update appointments a set reminded_at = now()
    where a.customer_id = auth.uid() and a.status = 'booked' and a.reminded_at is null
      and a.starts_at between now() and now() + interval '24 hours'
      and exists (select 1 from profiles where id = auth.uid() and notify_in_app)
    returning a.customer_id, a.service_id, a.branch_id, a.starts_at)
  insert into notifications (user_id, title, body, href)
    select d.customer_id, 'Appointment soon', s.name || ' at ' || b.name || ', ' ||
      to_char(d.starts_at at time zone private.branch_tz(d.branch_id), 'Mon FMDD, FMHH12:MI AM') || '. Check in from 30 minutes before.', '/customer'
    from due d join services s on s.id = d.service_id join branches b on b.id = d.branch_id;
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function remind_me() from public, anon, authenticated;
grant execute on function remind_me() to authenticated;

-- A moved appointment gets a new reminder.
create function private.reset_reminder() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  if new.starts_at <> old.starts_at then new.reminded_at := null; end if;
  return new;
end $$;
create trigger appointments_reset_reminder before update of starts_at on appointments for each row execute function private.reset_reminder();
