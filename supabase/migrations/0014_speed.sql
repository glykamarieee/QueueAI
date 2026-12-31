-- Speed only. Nobody can see or change anything different after this file.
-- 1. Access rules look up the signed-in person once per query instead of once per row.
alter policy "profiles self read" on profiles using ((select auth.uid()) = id);
alter policy "profiles self update" on profiles using ((select auth.uid()) = id);
alter policy "own or admin read" on organization_memberships
  using (user_id = (select auth.uid()) or private.can(organization_id, 'team.manage'));
alter policy "own" on notifications using (user_id = (select auth.uid()));
alter policy "own update" on notifications using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
alter policy "own delete" on notifications using (user_id = (select auth.uid()));
alter policy "own" on favorites using (user_id = (select auth.uid()));
alter policy "own delete" on favorites using (user_id = (select auth.uid()));
alter policy "own or branch team" on appointments
  using (customer_id = (select auth.uid()) or private.can(organization_id, 'queue.operate', branch_id));
alter policy "own or reviewer" on customer_priority_requests
  using (customer_id = (select auth.uid()) or private.can_review(organization_id));
alter policy "own or reviewer" on customer_documents
  using (customer_id = (select auth.uid()) or exists (select 1 from customer_priority_requests r where r.id = request_id and private.can_review(r.organization_id)));

-- 2. Links between tables that had no index.
create index if not exists branches_organization_idx on branches (organization_id);
create index if not exists services_organization_idx on services (organization_id);
create index if not exists services_branch_idx on services (branch_id, organization_id);
create index if not exists counters_organization_idx on counters (organization_id);
create index if not exists counters_branch_idx on counters (branch_id, organization_id);
create index if not exists profiles_home_organization_idx on profiles (home_organization_id);
create index if not exists memberships_branch_idx on organization_memberships (branch_id, organization_id);
create index if not exists invitations_invited_by_idx on invitations (invited_by);
create index if not exists invitations_branch_idx on invitations (branch_id, organization_id);
create index if not exists tickets_priority_category_idx on tickets (priority_category_id);
create index if not exists tickets_served_by_idx on tickets (served_by);
create index if not exists ticket_events_organization_idx on ticket_events (organization_id);
create index if not exists notifications_ticket_idx on notifications (ticket_id);
create index if not exists favorites_branch_idx on favorites (branch_id);
create index if not exists priority_requests_reviewer_idx on customer_priority_requests (reviewer_id);
create index if not exists priority_requests_category_idx on customer_priority_requests (category_id, organization_id);
create index if not exists appointments_organization_idx on appointments (organization_id);
create index if not exists appointments_ticket_idx on appointments (ticket_id);
create index if not exists knowledge_documents_created_by_idx on knowledge_documents (created_by);
create index if not exists support_requests_created_by_idx on support_requests (created_by);
create index if not exists customer_documents_customer_idx on customer_documents (customer_id);
