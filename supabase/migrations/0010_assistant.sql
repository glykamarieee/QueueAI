-- Lets the branch page show the assistant only where it can answer something.
create function has_public_knowledge(p_code text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from branches b join organizations o on o.id = b.organization_id
    join knowledge_documents d on d.organization_id = o.id and d.is_public
    where b.join_code = p_code and b.is_active and o.status = 'active')
$$;
revoke all on function has_public_knowledge(text) from public, anon, authenticated;
grant execute on function has_public_knowledge(text) to anon, authenticated;
