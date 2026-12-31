-- Registration, priority verification with private proof files, and platform
-- user management.

-- ---------------------------------------------------------------- registration
create function public_organizations(p_query text default '') returns table (id uuid, name text, industry text)
language sql stable security definer set search_path = public, pg_temp as $$
  select o.id, o.name, o.industry from organizations o
  where o.is_public and o.status = 'active' and length(trim(coalesce(p_query, ''))) >= 2 and strpos(lower(o.name), lower(trim(p_query))) > 0
  order by o.name limit 8
$$;

-- Creates the workspace saved at sign-up, once the email is confirmed. Everything
-- happens in one transaction: if it fails, the registration stays and can be
-- retried. Returns the workspace address, or null when nothing is waiting.
create function complete_registration(p_services jsonb) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare d jsonb; slug text;
begin
  select details into d from private.organization_registrations where user_id = auth.uid() for update;
  if d is null then return null; end if;
  slug := create_organization(d ->> 'name', d ->> 'industry', d ->> 'timezone', 'Main branch', p_services, d ->> 'phone', d ->> 'country', d ->> 'address');
  delete from private.organization_registrations where user_id = auth.uid();
  return slug;
end $$;

create function pending_registration() returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select details from private.organization_registrations where user_id = auth.uid()
$$;

-- ---------------------------------------------------------------- priority requests
create table customer_documents (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references customer_priority_requests(id) on delete cascade,
  customer_id uuid not null references auth.users(id) on delete cascade,
  path text not null unique,
  mime_type text not null check (mime_type in ('image/jpeg', 'image/png', 'application/pdf')),
  bytes int not null check (bytes between 1 and 4194304),
  created_at timestamptz not null default now()
);
create index on customer_documents (request_id);

revoke all on customer_priority_requests, customer_documents from anon, authenticated;
alter table customer_priority_requests enable row level security;
alter table customer_documents enable row level security;
grant select on customer_priority_requests, customer_documents to authenticated;

-- Requests belong to the whole organization, so branch-limited managers review them too.
create function private.can_review(p_org uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select private.can(p_org, 'priority.review', (select branch_id from organization_memberships where organization_id = p_org and user_id = auth.uid()))
$$;

create policy "own or reviewer" on customer_priority_requests for select to authenticated
  using (customer_id = auth.uid() or private.can_review(organization_id));
create policy "own or reviewer" on customer_documents for select to authenticated
  using (customer_id = auth.uid() or exists (select 1 from customer_priority_requests r where r.id = request_id and private.can_review(r.organization_id)));

create function request_priority(p_category uuid, p_message text default null) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare c priority_categories; r uuid;
begin
  if auth.uid() is null then perform private.fail('NOT_SIGNED_IN'); end if;
  if exists (select 1 from profiles where id = auth.uid() and status <> 'active') then perform private.fail('ACCOUNT_SUSPENDED'); end if;
  select k.* into c from priority_categories k join organizations o on o.id = k.organization_id and o.status = 'active' where k.id = p_category and k.is_active;
  if c.id is null then perform private.fail('NOT_FOUND'); end if;
  perform private.hit('priority:' || auth.uid(), 10, 86400);
  if exists (select 1 from customer_priority_requests where customer_id = auth.uid() and category_id = c.id
      and (status = 'pending' or (status = 'approved' and expires_at > now()))) then perform private.fail('ALREADY_REQUESTED'); end if;
  insert into customer_priority_requests (organization_id, customer_id, category_id, message)
    values (c.organization_id, auth.uid(), c.id, nullif(left(trim(p_message), 500), '')) returning id into r;
  return r;
end $$;

create function attach_document(p_request uuid, p_path text, p_type text, p_bytes int) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not private.owns_pending_request(p_request::text) or p_path not like p_request || '/%' then perform private.fail('NOT_FOUND'); end if;
  if (select count(*) from customer_documents where request_id = p_request) >= 3 then perform private.fail('DOCUMENT_LIMIT'); end if;
  insert into customer_documents (request_id, customer_id, path, mime_type, bytes) values (p_request, auth.uid(), p_path, p_type, p_bytes);
end $$;

-- Withdrawing also removes the proof records. The app deletes the files first.
create function withdraw_priority(p_request uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  delete from customer_priority_requests where id = p_request and customer_id = auth.uid();
  if not found then perform private.fail('NOT_FOUND'); end if;
end $$;

-- Groups an organization offers, found by its id or by any branch or service code.
create function priority_options(p_org uuid default null, p_code text default null) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('id', o.id, 'organization', o.name, 'categories', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name,
      'instructions', c.instructions, 'requires_proof', c.requires_proof) order by c.name) from priority_categories c where c.organization_id = o.id and c.is_active), '[]'))
  from organizations o where o.status = 'active' and case when p_code is null then o.id = p_org and o.is_public
    else o.id in (select organization_id from branches where join_code = p_code union select organization_id from services where join_code = p_code) end
$$;

create function my_priority() returns table (id uuid, organization text, category text, requires_proof boolean, status text, reason text,
  created_at timestamptz, reviewed_at timestamptz, expires_at timestamptz, documents jsonb)
language sql stable security definer set search_path = public, pg_temp as $$
  select r.id, o.name, c.name, c.requires_proof, r.status, r.reason, r.created_at, r.reviewed_at, r.expires_at,
    coalesce((select jsonb_agg(jsonb_build_object('path', d.path, 'type', d.mime_type) order by d.created_at) from customer_documents d where d.request_id = r.id), '[]')
  from customer_priority_requests r join organizations o on o.id = r.organization_id join priority_categories c on c.id = r.category_id
  where r.customer_id = auth.uid() order by r.created_at desc limit 50
$$;

create function priority_queue(p_org uuid, p_status text default 'pending')
returns table (id uuid, status text, category text, requires_proof boolean, customer text, email text, message text, created_at timestamptz,
  reviewer text, reviewed_at timestamptz, reason text, expires_at timestamptz, documents jsonb)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not private.can_review(p_org) then perform private.fail('NOT_ALLOWED'); end if;
  return query select r.id, r.status, c.name, c.requires_proof, coalesce(p.full_name, 'Customer'), p.email, r.message, r.created_at,
    v.full_name, r.reviewed_at, r.reason, r.expires_at,
    coalesce((select jsonb_agg(jsonb_build_object('path', d.path, 'type', d.mime_type)) from customer_documents d where d.request_id = r.id), '[]')
  from customer_priority_requests r join priority_categories c on c.id = r.category_id join profiles p on p.id = r.customer_id
    left join profiles v on v.id = r.reviewer_id
  where r.organization_id = p_org and r.status = p_status order by coalesce(r.reviewed_at, r.created_at) desc limit 100;
end $$;

create function review_priority(p_request uuid, p_approve boolean, p_reason text default null) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare r customer_priority_requests; c priority_categories; why text := nullif(left(trim(p_reason), 500), '');
begin
  select * into r from customer_priority_requests where id = p_request for update;
  if r.id is null or not private.can_review(r.organization_id) then perform private.fail('NOT_FOUND'); end if;
  if r.customer_id = auth.uid() then perform private.fail('OWN_REQUEST'); end if;
  if r.status <> 'pending' then perform private.fail('WRONG_STATE'); end if;
  select * into c from priority_categories where id = r.category_id;
  if p_approve and c.requires_proof and not exists (select 1 from customer_documents where request_id = r.id) then perform private.fail('PROOF_MISSING'); end if;
  if not p_approve and why is null then perform private.fail('REASON_REQUIRED'); end if;
  update customer_priority_requests set status = case when p_approve then 'approved' else 'rejected' end, reviewer_id = auth.uid(), reviewed_at = now(),
    reason = why, expires_at = case when p_approve then now() + make_interval(days => c.valid_days) end where id = r.id;
  insert into notifications (user_id, title, body, href) values (r.customer_id,
    case when p_approve then 'Priority request approved' else 'Priority request not approved' end,
    c.name || coalesce(': ' || why, case when p_approve then ': your next tickets use the priority lane.' end), '/customer/priority');
  -- The log keeps the decision but not the customer's group.
  perform private.audit(r.organization_id, case when p_approve then 'approve_priority' else 'reject_priority' end, 'customer_priority_requests', r.id::text);
end $$;

-- ---------------------------------------------------------------- private proof files
-- Files live at <request id>/<random name>. The bucket is private and limits
-- type and size itself, whatever the browser claims.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('priority-proofs', 'priority-proofs', false, 4194304, array['image/jpeg', 'image/png', 'application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create function private.owns_pending_request(p_id text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from customer_priority_requests where id::text = p_id and customer_id = auth.uid() and status = 'pending')
$$;
create function private.can_view_proof(p_id text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from customer_priority_requests where id::text = p_id and (customer_id = auth.uid() or private.can_review(organization_id)))
$$;
create function private.owns_request(p_id text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from customer_priority_requests where id::text = p_id and customer_id = auth.uid())
$$;

create policy "queueai proof upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'priority-proofs' and private.owns_pending_request(split_part(name, '/', 1)));
create policy "queueai proof read" on storage.objects for select to authenticated
  using (bucket_id = 'priority-proofs' and private.can_view_proof(split_part(name, '/', 1)));
create policy "queueai proof delete" on storage.objects for delete to authenticated
  using (bucket_id = 'priority-proofs' and private.owns_request(split_part(name, '/', 1)));

-- ---------------------------------------------------------------- platform users
create function platform_users(p_query text default '') returns table (id uuid, email text, full_name text, status text, created_at timestamptz,
  organizations bigint, is_platform_admin boolean)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not private.is_platform_admin() then perform private.fail('NOT_ALLOWED'); end if;
  return query select p.id, p.email, p.full_name, p.status, p.created_at,
    (select count(*) from organization_memberships m where m.user_id = p.id), exists (select 1 from platform_admins a where a.user_id = p.id)
  from profiles p where coalesce(trim(p_query), '') = '' or strpos(lower(concat_ws(' ', p.email, p.full_name)), lower(trim(p_query))) > 0
  order by p.created_at desc limit 50;
end $$;

create function set_user_status(p_user uuid, p_status text, p_reason text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not private.is_platform_admin() then perform private.fail('NOT_ALLOWED'); end if;
  if length(trim(coalesce(p_reason, ''))) < 3 then perform private.fail('REASON_REQUIRED'); end if;
  if p_user = auth.uid() or exists (select 1 from platform_admins where user_id = p_user) then perform private.fail('NOT_ALLOWED'); end if;
  update profiles set status = p_status where id = p_user;
  if not found then perform private.fail('NOT_FOUND'); end if;
  if p_status = 'suspended' then update counters set operator_id = null, opened_at = null where operator_id = p_user; end if;
  perform private.audit(null, 'platform_user_' || p_status, 'profiles', p_user::text, jsonb_build_object('reason', p_reason));
end $$;

create function save_platform_settings(p_organization_signup boolean, p_announcement text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not private.is_platform_admin() then perform private.fail('NOT_ALLOWED'); end if;
  update platform_settings set organization_signup = p_organization_signup, announcement = nullif(left(trim(p_announcement), 300), '');
  perform private.audit(null, 'platform_settings', 'platform_settings', null, jsonb_build_object('organization_signup', p_organization_signup));
end $$;
