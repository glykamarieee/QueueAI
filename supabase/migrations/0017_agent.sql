-- The team can ask about live queues and reports. Each lookup is logged with its name, never the question.
alter table assistant_log add column if not exists tool text;
alter table assistant_log drop constraint assistant_log_method_check;
alter table assistant_log add constraint assistant_log_method_check check (method in ('model', 'search', 'none', 'tool'));
create function log_tool(p_org uuid, p_tool text, p_model text default null) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not private.is_member(p_org) then perform private.fail('NOT_ALLOWED'); end if;
  perform private.hit('tool:' || auth.uid(), 30, 60);
  insert into assistant_log (organization_id, audience, method, model, tool) values (p_org, 'team', 'tool', left(p_model, 80), left(p_tool, 40));
end $$;
revoke all on function log_tool(uuid, text, text) from public, anon, authenticated;
grant execute on function log_tool(uuid, text, text) to authenticated;
