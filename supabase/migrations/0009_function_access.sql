-- Runs last, so it covers every function above.

-- ---------------------------------------------------------------- function access
-- Functions are callable by everyone by default, so close all, then open by name.
do $$
declare f record;
  anyone text[] := array['branch_public', 'service_public', 'public_directory', 'ticket_public', 'display_board', 'join_queue',
    'cancel_ticket', 'submit_feedback', 'invitation_preview', 'appointment_slots', 'search_knowledge', 'log_assistant', 'busy_hours', 'public_organizations', 'priority_options'];
  signed_in text[] := array['create_organization', 'rotate_join_code', 'org_members', 'create_invitation', 'revoke_invitation',
    'accept_invitation', 'set_member_role', 'remove_member', 'my_tickets', 'set_favorite', 'my_favorites', 'open_counter', 'close_counter',
    'call_next', 'ticket_action', 'set_service_paused', 'find_ticket', 'clear_old_customer_details', 'delete_my_account',
    'book_appointment', 'change_appointment', 'check_in_appointment', 'mark_appointment_missed', 'my_appointments', 'branch_appointments',
    'save_document', 'org_metrics', 'hourly_arrivals', 'live_operations', 'answer_support', 'platform_overview',
    'set_organization_status', 'am_platform_admin', 'copy_branch', 'complete_registration', 'pending_registration', 'my_priority', 'request_priority',
    'withdraw_priority', 'review_priority', 'priority_queue', 'attach_document', 'platform_users', 'set_user_status', 'save_platform_settings'];
begin
  for f in select p.oid::regprocedure sig, n.nspname, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'private' or (n.nspname = 'public' and p.proname = any (anyone || signed_in || array['handle_new_user'])) loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    if f.nspname = 'public' and f.proname = any (anyone) then execute format('grant execute on function %s to anon, authenticated', f.sig);
    elsif f.nspname = 'public' and f.proname = any (signed_in) then execute format('grant execute on function %s to authenticated', f.sig);
    -- Row policies run as the caller, so these checks must stay callable.
    elsif f.nspname = 'private' and f.proname = any (array['can', 'is_member', 'works_at', 'owns_pending_request', 'can_view_proof', 'can_review', 'owns_request', 'is_platform_admin', 'can_edit_branch', 'sees_branch']) then
      execute format('grant execute on function %s to authenticated', f.sig);
    end if;
  end loop;
end $$;
