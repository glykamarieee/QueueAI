-- Turn-time prediction that learns. Each service gets its own small model, trained in this
-- database on its own finished visits. It learns how far the queue formula is usually off, and is used
-- only while it beats the formula on the newest visits, which it has not seen. Nothing leaves the database.
alter table tickets add column if not exists formula_seconds int, add column if not exists more_time_count int not null default 0;
update tickets set formula_seconds = predicted_seconds where formula_seconds is null;
grant select (formula_seconds, more_time_count) on tickets to authenticated;
create index if not exists tickets_service_called_idx on tickets (service_id, created_at desc) where first_called_at is not null;

create table private.turn_models (
  service_id uuid primary key references services(id) on delete cascade,
  pending int not null default 0,      -- finished visits since the last training
  active boolean not null default false,
  weights float8[], visits int, tested int,
  error_minutes float8, formula_error_minutes float8, low_factor float8, high_factor float8,
  trained_at timestamptz
);
revoke all on private.turn_models from public, anon, authenticated;

-- What the model looks at: the formula's answer, people ahead, and how both change with the hour and the weekend.
create function private.turn_inputs(p_minutes float8, p_ahead float8, p_at timestamp) returns float8[]
language sql immutable set search_path = public, pg_temp as $$
  select array[p_minutes, p_ahead, p_minutes * sin(h), p_minutes * cos(h), case when extract(isodow from p_at) >= 6 then p_minutes else 0 end]
  from (select 2 * pi() * (extract(hour from p_at) + extract(minute from p_at) / 60.0) / 24 h) x
$$;

create function private.turn_guess(w float8[], x float8[]) returns float8
language sql immutable set search_path = public, pg_temp as $$
  select greatest(0, x[1] + w[1] + w[2] * x[1] + w[3] * x[2] + w[4] * x[3] + w[5] * x[4] + w[6] * x[5])
$$;

-- Ridge regression on (real wait - formula). With little evidence the weights stay near zero, which is the formula itself.
create function private.turn_fit(x float8[], y float8[], n int) returns float8[]
language plpgsql immutable set search_path = public, pg_temp as $$
declare k constant int := 5; m float8[] := array_fill(0::float8, array[k]); s float8[] := array_fill(0::float8, array[k]);
  a float8[] := array_fill(0::float8, array[k, k + 1]); z float8[] := array_fill(0::float8, array[k]); w float8[] := array_fill(0::float8, array[k + 1]);
  ym float8 := 0; r float8; f float8;
begin
  for i in 1..n loop
    ym := ym + (y[i] - x[i][1]) / n;
    for j in 1..k loop m[j] := m[j] + x[i][j] / n; end loop;
  end loop;
  for i in 1..n loop for j in 1..k loop s[j] := s[j] + (x[i][j] - m[j]) ^ 2 / n; end loop; end loop;
  for j in 1..k loop s[j] := sqrt(s[j]); end loop;
  for i in 1..n loop
    r := y[i] - x[i][1] - ym;
    for j in 1..k loop z[j] := case when s[j] > 1e-9 then (x[i][j] - m[j]) / s[j] else 0 end; end loop;
    for j in 1..k loop
      for l in 1..k loop a[j][l] := a[j][l] + z[j] * z[l]; end loop;
      a[j][k + 1] := a[j][k + 1] + z[j] * r;
    end loop;
  end loop;
  for j in 1..k loop a[j][j] := a[j][j] + 1 + 0.02 * n; end loop;
  for j in 1..k loop
    for l in j + 1..k loop
      f := a[l][j] / a[j][j];
      for c in j..k + 1 loop a[l][c] := a[l][c] - f * a[j][c]; end loop;
    end loop;
  end loop;
  w[1] := ym;
  for j in reverse k..1 loop
    f := a[j][k + 1];
    for l in j + 1..k loop f := f - a[j][l] * z[l]; end loop;
    z[j] := f / a[j][j];
    w[j + 1] := case when s[j] > 1e-9 then z[j] / s[j] else 0 end;
    w[1] := w[1] - w[j + 1] * m[j];
  end loop;
  return w;
end $$;

-- Needs 100 visits. The oldest 80% teach it and the newest 20% test it.
create function private.train_turns(p_service uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare x float8[]; y float8[]; n int; cut int; w float8[]; g float8; e float8 := 0; fe float8 := 0; q float8[] := '{}'; lo float8; hi float8;
begin
  select array_agg(v.x order by v.at), array_agg(v.wait order by v.at), count(*) into x, y, n from (
    select t.created_at at, extract(epoch from t.first_called_at - t.created_at) / 60 wait,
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
    error_minutes = e, formula_error_minutes = fe, low_factor = least(lo, 0), high_factor = greatest(hi, 0), trained_at = now() where service_id = p_service;
end $$;

-- Learns again after every 25 finished visits. A problem here never stops staff from finishing a visit.
create function private.learn_turn() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare p int;
begin
  begin
    insert into private.turn_models (service_id, pending) values (new.service_id, 1)
      on conflict (service_id) do update set pending = turn_models.pending + 1 returning pending into p;
    if p >= 25 then perform private.train_turns(new.service_id); end if;
  exception when others then raise warning 'turn model: %', sqlerrm;
  end;
  return null;
end $$;
create trigger tickets_learn after update of status on tickets for each row
  when (new.status = 'completed' and old.status <> 'completed') execute function private.learn_turn();

-- Same formula as in 0006, corrected by the model when there is a good one.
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
      private.turn_guess(m.weights, private.turn_inputs((e.w / 60)::float8, p_ahead, now() at time zone private.branch_tz(sv.branch_id))) g) l
$$;

-- Same function as in 0006. It also keeps the formula's answer, so the two can be compared.
create or replace function private.add_ticket(s services, p_name text, p_priority text, p_note text, p_source text,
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
    predicted_high = (e ->> 'high')::int, prediction_basis = e ->> 'basis', formula_seconds = (e ->> 'formula')::int, baseline_seconds = round(a * s.default_minutes * 60)
    where id = t.id returning * into t;
  perform private.log_ticket(t, 'join', null, jsonb_build_object('source', p_source));
  return t;
end $$;

-- Same report as in 0007. Visits where the customer let others go first are left out, and learned estimates are counted.
create or replace function org_metrics(p_org uuid, p_from date, p_to date, p_branch uuid default null, p_service uuid default null) returns jsonb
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
  p as (select * from t where wait is not null and status = 'completed' and call_count > 0 and predicted_seconds is not null and more_time_count = 0)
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
      count(*) filter (where t.status = 'completed') completed, avg(dur) service, coalesce(sum(dur), 0) busy
      from t join profiles pr on pr.id = t.served_by group by pr.id, pr.full_name) x),
    'fairness', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (select case when priority = 'standard' then 'standard' else 'priority' end lane,
      count(*) n, avg(wait) wait, percentile_cont(0.9) within group (order by wait) p90 from t where wait is not null group by 1) x),
    'feedback', (select jsonb_build_object('n', count(*), 'avg', avg(rating), 'counts',
      (select coalesce(jsonb_object_agg(rating, n), '{}') from (select rating, count(*) n from f group by rating) c)) from f),
    'accuracy', (select jsonb_build_object('n', count(*), 'mae', avg(abs(predicted_seconds - wait)), 'baseline_mae', avg(abs(baseline_seconds - wait)),
      'learned', count(*) filter (where prediction_basis = 'learned'), 'learned_mae', avg(abs(predicted_seconds - wait)) filter (where prediction_basis = 'learned'),
      'learned_formula_mae', avg(abs(formula_seconds - wait)) filter (where prediction_basis = 'learned'),
      'in_range', avg((wait between predicted_low and predicted_high)::int),
      'recent_mae', avg(abs(predicted_seconds - wait)) filter (where service_day > p_to - 7),
      'earlier_mae', avg(abs(predicted_seconds - wait)) filter (where service_day <= p_to - 7)) from p),
    'as_of', now()) into r from t;
  return r;
end $$;

-- What the model has learned, for people who can see reports.
create function turn_models(p_org uuid, p_branch uuid default null) returns table (service text, branch text, visits int, tested int,
  active boolean, error_seconds int, formula_error_seconds int, trained_at timestamptz)
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare br uuid := private.report_branch(p_org, p_branch);
begin
  return query select s.name, b.name, coalesce(m.visits, 0), m.tested, coalesce(m.active, false), round(m.error_minutes * 60)::int, round(m.formula_error_minutes * 60)::int, m.trained_at
    from services s join branches b on b.id = s.branch_id left join private.turn_models m on m.service_id = s.id
    where s.organization_id = p_org and s.is_active and (br is null or s.branch_id = br) order by b.name, s.name;
end $$;
revoke all on function turn_models(uuid, uuid) from public, anon, authenticated;
grant execute on function turn_models(uuid, uuid) to authenticated;
revoke all on function private.turn_inputs(float8, float8, timestamp), private.turn_guess(float8[], float8[]), private.turn_fit(float8[], float8[], int),
  private.train_turns(uuid), private.learn_turn() from public, anon, authenticated;
