-- Each organization decides how early "Almost your turn" is sent. It was always 2 people before.
alter table organizations add column if not exists near_count int not null default 2 check (near_count between 1 and 20);
grant update (near_count) on organizations to authenticated;

-- Same function as in 0012. Only the number of people ahead now comes from the organization.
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
  for near in select w.* from tickets w where w.service_id = t.service_id and w.status = 'waiting' and w.customer_id is not null
      and not w.near_notified and private.tickets_ahead(w.id) <= early loop
    update tickets set near_notified = true where id = near.id;
    insert into notifications (user_id, ticket_id, title, body, href)
      select p.id, near.id, 'Almost your turn: ' || near.label, 'Please stay close by.', '/t/' || near.access_token
      from profiles p where p.id = near.customer_id and p.notify_near;
  end loop;
  return t;
end $$;
