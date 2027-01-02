-- Messages from the Contact and Report pages. Anyone can send one. Only the platform administrator can read them.
create table contact_messages (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('contact', 'report')),
  topic text not null check (length(topic) between 1 and 60),
  message text not null check (length(message) between 3 and 2000),
  name text check (length(name) <= 80), email text check (length(email) <= 254), place text check (length(place) <= 160),
  done boolean not null default false,
  created_at timestamptz not null default now()
);
create index on contact_messages (created_at desc);
revoke all on contact_messages from anon, authenticated;
alter table contact_messages enable row level security;
grant select, update (done), delete on contact_messages to authenticated;
create policy "platform reads" on contact_messages for select to authenticated using (private.is_platform_admin());
create policy "platform marks" on contact_messages for update to authenticated using (private.is_platform_admin()) with check (private.is_platform_admin());
create policy "platform deletes" on contact_messages for delete to authenticated using (private.is_platform_admin());

create function send_message(p_kind text, p_topic text, p_message text, p_name text default null, p_email text default null, p_place text default null, p_client text default null) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare mail text := nullif(trim(p_email), ''); body text := trim(p_message);
begin
  if p_kind is null or p_kind not in ('contact', 'report') or coalesce(length(trim(p_topic)), 0) not between 1 and 60 or coalesce(length(body), 0) not between 3 and 2000
    or length(p_name) > 80 or length(p_place) > 160 or length(mail) > 254 or mail !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
    or (p_kind = 'contact' and mail is null) then perform private.fail('INVALID_INPUT'); end if;
  perform private.hit('message_client:' || coalesce(auth.uid()::text, left(p_client, 64), 'unknown'), 5, 3600);
  perform private.hit('message:all', 100, 3600);
  insert into contact_messages (kind, topic, message, name, email, place)
    values (p_kind, trim(p_topic), body, nullif(trim(p_name), ''), mail, nullif(trim(p_place), ''));
  insert into notifications (user_id, title, body, href)
    select user_id, case p_kind when 'report' then 'New problem report' else 'New message' end, trim(p_topic), '/platform?tab=messages' from platform_admins;
end $$;
revoke all on function send_message(text, text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function send_message(text, text, text, text, text, text, text) to anon, authenticated;
