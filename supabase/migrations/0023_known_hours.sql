-- The model knows only the hours it has seen. For any other hour, such as a new evening shift,
-- its guess could be far off. It now uses the nearest hour it knows.
alter table private.turn_models add column hours int[];

-- The same day and time when that hour is known, otherwise the middle of the nearest known hour. 23:00 and 0:00 are neighbors.
create function private.known_hour(p_at timestamp, p_hours int[]) returns timestamp
language sql immutable set search_path = public, pg_temp as $$
  select case when p_hours is null or extract(hour from p_at)::int = any (p_hours) then p_at
    else date_trunc('day', p_at) + make_interval(hours => (select h from unnest(p_hours) h
      order by least(abs(h - extract(hour from p_at)::int), 24 - abs(h - extract(hour from p_at)::int)), h limit 1), mins => 30) end
$$;
revoke all on function private.known_hour(timestamp, int[]) from public, anon, authenticated;

create or replace function private.train_turns(p_service uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare x float8[]; y float8[]; n int; cut int; w float8[]; g float8; e float8 := 0; fe float8 := 0; q float8[] := '{}'; lo float8; hi float8; hh int[];
begin
  select array_agg(v.x order by v.at), array_agg(v.wait order by v.at), count(*), array_agg(v.hour) into x, y, n, hh from (
    select t.created_at at, extract(epoch from t.first_called_at - t.created_at) / 60 wait,
      extract(hour from t.created_at at time zone private.branch_tz(t.branch_id))::int as hour,
      private.turn_inputs(t.formula_seconds / 60.0, t.ahead_at_join, t.created_at at time zone private.branch_tz(t.branch_id)) x
    from tickets t where t.service_id = p_service and t.origin_service_id = p_service and t.source <> 'legacy' and t.first_called_at is not null
      and t.status in ('serving', 'completed', 'no_show') and t.ahead_at_join > 0 and t.formula_seconds > 0 and t.more_time_count = 0
      and t.created_at > now() - interval '180 days' and t.first_called_at - t.created_at < interval '6 hours'
    order by t.created_at desc limit 1000) v;
  if n < 100 then
    update private.turn_models set pending = 0, active = false, visits = n, trained_at = now() where service_id = p_service;
    return;
  end if;
  cut := floor(n * 0.8);
  w := private.turn_fit(x, y, cut);
  for i in cut + 1..n loop
    g := private.turn_guess(w, array[x[i][1], x[i][2], x[i][3], x[i][4], x[i][5]]);
    e := e + abs(y[i] - g); fe := fe + abs(y[i] - x[i][1]);
    q := q || (y[i] - g) / sqrt(x[i][1] + 1);
  end loop;
  e := e / (n - cut); fe := fe / (n - cut);
  select percentile_cont(0.1) within group (order by v), percentile_cont(0.9) within group (order by v) into lo, hi from unnest(q) v;
  -- It has to be at least 5% better, then it learns from the newest visits too.
  update private.turn_models set pending = 0, active = e < 0.95 * fe, weights = private.turn_fit(x, y, n), visits = n, tested = n - cut,
    error_minutes = e, formula_error_minutes = fe, low_factor = least(lo, 0), high_factor = greatest(hi, 0),
    hours = (select array_agg(c.h order by c.h) from (select h from unnest(hh) h group by h having count(*) >= 5) c), trained_at = now() where service_id = p_service;
end $$;

create or replace function private.estimate(p_service uuid, p_ahead int) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'seconds', round(case when l.ok then l.g * 60 else e.w end),
    'low', round(greatest(0, case when l.ok then (l.g + m.low_factor * l.s) * 60 else e.w - 1.28 * e.sd end)),
    'high', round(case when l.ok then (l.g + m.high_factor * l.s) * 60 else e.w + 1.28 * e.sd end),
    'basis', case when l.ok then 'learned' else v.basis end, 'sample', case when l.ok then m.visits else v.sample end,
    'open_counters', v.open_counters, 'service_seconds', round(v.avg_seconds), 'formula', round(e.w))
  from private.service_speed(p_service) v
    join services sv on sv.id = p_service left join private.turn_models m on m.service_id = p_service and m.active,
    lateral (select p_ahead + case when v.busy >= greatest(v.open_counters, 1) then 0.5 else 0 end units,
      case when v.capacity > 0 then v.capacity else 1 end cap) k,
    lateral (select k.units * v.avg_seconds / k.cap w, sqrt(k.units) * v.sd_seconds / k.cap sd) e,
    lateral (select m.service_id is not null and p_ahead > 0 and v.open_counters > 0 ok, sqrt(e.w / 60 + 1) s,
      private.turn_guess(m.weights, private.turn_inputs((e.w / 60)::float8, p_ahead, private.known_hour(now() at time zone private.branch_tz(sv.branch_id), m.hours))) g) l
$$;
