-- Search by meaning next to search by words. The numbers come from a small open model that runs inside Supabase.
create extension if not exists vector with schema extensions;
alter table knowledge_chunks add column if not exists embedding extensions.vector;
alter table knowledge_chunks add constraint knowledge_chunks_embedding_size check (embedding is null or extensions.vector_dims(embedding) = 384);
-- An organization has at most 50 documents, so comparing all its parts is fast and exact. No extra index is needed.

create function parts_to_index(p_org uuid) returns table (id uuid, content text)
language plpgsql stable security definer set search_path = public, pg_temp as $$
#variable_conflict use_column
begin
  if not private.can(p_org, 'knowledge.manage') then perform private.fail('NOT_ALLOWED'); end if;
  return query select c.id, d.title || E'\n' || c.content from knowledge_chunks c join knowledge_documents d on d.id = c.document_id
    where c.organization_id = p_org and c.embedding is null order by d.created_at, c.position limit 8;
end $$;
create function save_embedding(p_org uuid, p_id uuid, p_vector real[]) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not private.can(p_org, 'knowledge.manage') then perform private.fail('NOT_ALLOWED'); end if;
  if coalesce(array_length(p_vector, 1), 0) <> 384 then perform private.fail('INVALID_INPUT'); end if;
  update knowledge_chunks set embedding = p_vector::extensions.vector where id = p_id and organization_id = p_org;
end $$;

-- As before, plus p_vector: the meaning of the question. Without it, only words count.
-- 0.795 was measured: the right part scored 0.806 or more for every sample question, unrelated questions stayed below 0.786.
drop function search_knowledge(text, text, uuid, text);
create function search_knowledge(p_query text, p_code text default null, p_org uuid default null, p_client text default null, p_vector real[] default null)
returns table (chunk_id uuid, title text, content text, score real)
language plpgsql security definer set search_path = public, pg_temp as $$
declare org uuid; q tsquery; only_public boolean := p_org is null; v extensions.vector; floor_at constant float := 0.795;
begin
  if p_org is not null then
    if not private.is_member(p_org) then perform private.fail('NOT_ALLOWED'); end if;
    org := p_org;
  else
    select b.organization_id into org from branches b join organizations o on o.id = b.organization_id
      where b.join_code = p_code and b.is_active and o.status = 'active';
  end if;
  if org is null then perform private.fail('NOT_FOUND'); end if;
  perform private.hit('ask:' || org, 120, 60);
  perform private.hit('ask_client:' || coalesce(auth.uid()::text, p_client, 'unknown'), 15, 60);
  select string_agg(quote_literal(lexeme), ' | ')::tsquery into q from unnest(to_tsvector('english', left(p_query, 500)));
  if array_length(p_vector, 1) = 384 then v := p_vector::extensions.vector; end if;
  if q is null and v is null then return; end if;
  return query
    with c as (select k.id, d.title, k.content, k.search, k.embedding from knowledge_chunks k join knowledge_documents d on d.id = k.document_id
        where k.organization_id = org and (d.is_public or not only_public)),
      w as (select c.id, ts_rank_cd(c.search, q, 1)::float r from c where q is not null and c.search @@ q order by 2 desc, 1 limit 5),
      m as (select x.id, x.s from (select c.id, 1 - (c.embedding operator(extensions.<=>) v) s from c where v is not null and c.embedding is not null) x where x.s >= floor_at order by 2 desc, 1 limit 5)
    -- Each side is scaled to its own best match, so a part found by both comes first.
    select c.id, c.title, c.content, (coalesce(w.r / nullif((select max(r) from w), 0), 0) + coalesce((m.s - floor_at + 0.01) / ((select max(s) from m) - floor_at + 0.01), 0))::real
      from c left join w on w.id = c.id left join m on m.id = c.id where w.id is not null or m.id is not null order by 4 desc, 1 limit 5;
end $$;
revoke all on function parts_to_index(uuid), save_embedding(uuid, uuid, real[]), search_knowledge(text, text, uuid, text, real[]) from public, anon, authenticated;
grant execute on function parts_to_index(uuid), save_embedding(uuid, uuid, real[]) to authenticated;
grant execute on function search_knowledge(text, text, uuid, text, real[]) to anon, authenticated;
-- Members never need the raw numbers.
revoke select on knowledge_chunks from authenticated;
grant select (id, document_id, organization_id, position, content, search) on knowledge_chunks to authenticated;
create function parts_left(p_org uuid) returns int
language sql stable security definer set search_path = public, pg_temp as $$ select count(*)::int from knowledge_chunks where organization_id = p_org and embedding is null and private.can(p_org, 'knowledge.manage') $$;
revoke all on function parts_left(uuid) from public, anon, authenticated;
grant execute on function parts_left(uuid) to authenticated;
