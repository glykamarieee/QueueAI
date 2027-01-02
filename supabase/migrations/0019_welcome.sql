-- Remembers on the account, not in the browser, whether someone has seen the welcome and the guide.
-- Empty means not yet. People change only their own row ("profiles self update").
alter table profiles
  add column if not exists welcome text check (welcome in ('done', 'skipped')),
  add column if not exists guide text check (guide in ('done', 'skipped'));
-- Everyone who already has an account knows their way around.
update profiles set welcome = 'done' where welcome is null;
grant update (welcome, guide) on profiles to authenticated;

alter function private.fail(text) set search_path = '';
