-- Allow anyone (including anon) to join a queue (insert ticket)
create policy "tickets insert" on tickets for insert with check (true);
-- Allow anon/authenticated to read tickets (already exists, but ensure)
-- Allow staff to update ticket status (for now allow all authenticated)
create policy "tickets update" on tickets for update using (true);
