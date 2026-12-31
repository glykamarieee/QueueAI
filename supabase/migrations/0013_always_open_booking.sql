-- A branch with no opening hours is always open for the queue. Booking now agrees:
-- it offers times through the whole day instead of none.
create or replace function private.slots(s services, p_day date) returns table (starts_at timestamptz, remaining int)
language sql stable security definer set search_path = public, pg_temp as $$
  select x.at, s.slot_capacity - (select count(*)::int from appointments a
      where a.service_id = s.id and a.starts_at = x.at and a.status in ('booked', 'checked_in'))
  from (select h.opens::interval opens, h.closes::interval closes from business_hours h
          where h.branch_id = s.branch_id and h.weekday = extract(dow from p_day)
        union all
        select interval '0', interval '24 hours' where not exists (select 1 from business_hours where branch_id = s.branch_id)) h,
    lateral generate_series(p_day + h.opens, p_day + h.closes - make_interval(mins => s.slot_minutes),
      make_interval(mins => s.slot_minutes)) g(local),
    lateral (select g.local at time zone private.branch_tz(s.branch_id) at) x
  where not exists (select 1 from holidays where branch_id = s.branch_id and day = p_day)
    and x.at >= now() + make_interval(mins => s.lead_minutes) and x.at <= now() + make_interval(days => s.window_days)
$$;
