-- Alerts on a phone or computer, also when the page is closed.
-- A device belongs to a signed-in person, or to one ticket when the holder has no account.
create table push_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  ticket_id uuid references tickets(id) on delete cascade,
  endpoint text not null check (length(endpoint) between 10 and 1000),
  p256dh text not null check (length(p256dh) between 20 and 200),
  auth text not null check (length(auth) between 8 and 100),
  created_at timestamptz not null default now(),
  check ((user_id is null) <> (ticket_id is null))
);
create unique index on push_devices (endpoint) where user_id is not null;
create unique index on push_devices (ticket_id, endpoint);
create index on push_devices (user_id);

create table push_messages (
  id bigint generated always as identity primary key,
  device_id uuid not null references push_devices(id) on delete cascade,
  notification_id uuid references notifications(id) on delete cascade,
  title text not null, body text not null, path text not null,
  status text not null default 'waiting' check (status in ('waiting', 'sending', 'sent', 'failed')),
  tries int not null default 0,
  created_at timestamptz not null default now(),
  claimed_at timestamptz
);
create index on push_messages (device_id);
create index on push_messages (notification_id);
create index on push_messages (created_at) where status in ('waiting', 'sending');

-- Nobody reads or writes these directly, not even their owner.
revoke all on push_devices, push_messages from anon, authenticated;
alter table push_devices enable row level security;
alter table push_messages enable row level security;

-- What happened to the alert on the person's devices. Empty when they have none.
-- The message in the app is always there, whatever happened to the alert.
alter table notifications add column if not exists delivery text check (delivery in ('sent', 'failed'));

-- Only the fingerprint of the sender's key is kept here.
create table private.push_key (one boolean primary key default true check (one), hash text not null);
revoke all on private.push_key from public, anon, authenticated;
create function private.push_sender(p_key text) returns void
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not exists (select 1 from private.push_key where hash = encode(sha256(convert_to(coalesce(p_key, ''), 'utf8')), 'hex')) then perform private.fail('NOT_ALLOWED'); end if;
end $$;

create function save_push(p_endpoint text, p_p256dh text, p_auth text, p_ticket text default null) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare t tickets; me uuid := auth.uid(); mine boolean;
begin
  if p_ticket is not null then
    select * into t from tickets where access_token = p_ticket and status in ('waiting', 'called', 'serving', 'paused');
    if t.id is null then perform private.fail('NOT_FOUND'); end if;
  elsif me is null then perform private.fail('NOT_SIGNED_IN'); end if;
  perform private.hit('push:' || coalesce(t.id, me), 20, 3600);
  mine := me is not null and (t.id is null or t.customer_id = me);
  if mine then
    -- One browser alerts one person: the last who turned it on.
    insert into push_devices (user_id, endpoint, p256dh, auth) values (me, p_endpoint, p_p256dh, p_auth)
      on conflict (endpoint) where user_id is not null do update set user_id = me, p256dh = excluded.p256dh, auth = excluded.auth, created_at = now();
    delete from push_devices where id in (select id from push_devices where user_id = me order by created_at desc offset 5);
    return 'account';
  end if;
  insert into push_devices (ticket_id, endpoint, p256dh, auth) values (t.id, p_endpoint, p_p256dh, p_auth)
    on conflict (ticket_id, endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth, created_at = now();
  delete from push_devices where id in (select id from push_devices where ticket_id = t.id order by created_at desc offset 3);
  return 'ticket';
end $$;

-- The address of a device is a long random secret that only its browser knows.
create function drop_push(p_endpoint text) returns void
language sql security definer set search_path = public, pg_temp as $$ delete from push_devices where endpoint = p_endpoint $$;

create function test_push() returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare n uuid;
begin
  if auth.uid() is null then perform private.fail('NOT_SIGNED_IN'); end if;
  perform private.hit('push_test:' || auth.uid(), 5, 600);
  insert into notifications (user_id, title, body, href) values (auth.uid(), 'Test alert', 'Alerts work on this device.', '/account') returning id into n;
  return n;
end $$;

create function private.queue_push() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into push_messages (device_id, notification_id, title, body, path)
    select id, new.id, new.title, new.body, coalesce(new.href, '/customer') from push_devices where user_id = new.user_id;
  return null;
end $$;
create trigger notifications_push after insert on notifications for each row execute function private.queue_push();

-- As before, and also to devices that follow this one ticket.
create or replace function private.notify(t tickets, p_title text, p_body text) returns void
language sql security definer set search_path = public, pg_temp as $$
  insert into notifications (user_id, ticket_id, title, body, href)
    select p.id, t.id, p_title, p_body, '/t/' || t.access_token from profiles p where p.id = t.customer_id and p.notify_in_app;
  insert into push_messages (device_id, title, body, path)
    select id, p_title, p_body, '/t/' || t.access_token from push_devices where ticket_id = t.id
$$;

-- Same function as in 0015. "Almost your turn" now also reaches ticket holders without an account.
create or replace function private.place_at_counter(p_ticket uuid, c counters, p_action text, p_details jsonb default '{}') returns tickets
language plpgsql security definer set search_path = public, pg_temp as $$
declare t tickets; near record; early int;
begin
  update tickets set status = 'called', counter_id = c.id, served_by = auth.uid(), called_at = clock_timestamp(),
    first_called_at = coalesce(first_called_at, clock_timestamp()), call_count = 1
    where id = p_ticket returning * into t;
  perform private.log_ticket(t, p_action, 'waiting', p_details || jsonb_build_object('counter', c.name));
  perform private.notify(t, 'It''s your turn: ' || t.label, 'Please go to ' || c.name || '.');
  select near_count into early from organizations where id = t.organization_id;
  for near in select w.* from tickets w where w.service_id = t.service_id and w.status = 'waiting' and not w.near_notified
      and (w.customer_id is not null or exists (select 1 from push_devices d where d.ticket_id = w.id)) and private.tickets_ahead(w.id) <= early loop
    update tickets set near_notified = true where id = near.id;
    insert into notifications (user_id, ticket_id, title, body, href)
      select p.id, near.id, 'Almost your turn: ' || near.label, 'Please stay close by.', '/t/' || near.access_token
      from profiles p where p.id = near.customer_id and p.notify_near;
    insert into push_messages (device_id, title, body, path)
      select id, 'Almost your turn: ' || near.label, 'Please stay close by.', '/t/' || near.access_token from push_devices where ticket_id = near.id;
  end loop;
  return t;
end $$;

-- The website's sender takes a batch. A late "your turn" would mislead, so nothing older than 10 minutes is sent.
create function take_push(p_key text) returns table (id bigint, endpoint text, p256dh text, auth text, title text, body text, path text)
language plpgsql security definer set search_path = public, pg_temp as $$
#variable_conflict use_column
begin
  perform private.push_sender(p_key);
  delete from push_messages where created_at < now() - interval '1 day';
  delete from push_devices d using tickets t where t.id = d.ticket_id and t.finished_at < now() - interval '1 day';
  with late as (update push_messages set status = 'failed' where status in ('waiting', 'sending') and created_at < now() - interval '10 minutes' returning notification_id)
    update notifications n set delivery = 'failed' from late where n.id = late.notification_id and n.delivery is null;
  return query with batch as (
    select m.id from push_messages m where m.tries < 3 and (m.status = 'waiting' or (m.status = 'sending' and m.claimed_at < now() - interval '1 minute'))
      order by m.id limit 50 for update skip locked),
    claimed as (update push_messages m set status = 'sending', tries = m.tries + 1, claimed_at = now() from batch where m.id = batch.id returning m.*)
    select c.id, d.endpoint, d.p256dh, d.auth, c.title, c.body, c.path from claimed c join push_devices d on d.id = c.device_id order by c.id;
end $$;

-- p_result: sent, retry (try again soon), refused, or gone (the browser removed the device).
create function finish_push(p_key text, p_id bigint, p_result text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare m push_messages;
begin
  perform private.push_sender(p_key);
  update push_messages set status = case when p_result = 'sent' then 'sent' when p_result = 'retry' and tries < 3 then 'waiting' else 'failed' end
    where id = p_id and status = 'sending' returning * into m;
  if m.id is null then return; end if;
  if m.status = 'sent' then update notifications set delivery = 'sent' where id = m.notification_id;
  elsif m.status = 'failed' then update notifications set delivery = 'failed' where id = m.notification_id and delivery is null; end if;
  if p_result = 'gone' then delete from push_devices where id = m.device_id; end if;
end $$;

revoke all on function save_push(text, text, text, text), drop_push(text), test_push(), take_push(text), finish_push(text, bigint, text) from public, anon, authenticated;
revoke all on function private.push_sender(text), private.queue_push() from public, anon, authenticated;
grant execute on function save_push(text, text, text, text), drop_push(text) to anon, authenticated;
grant execute on function test_push(), take_push(text), finish_push(text, bigint, text) to authenticated;
