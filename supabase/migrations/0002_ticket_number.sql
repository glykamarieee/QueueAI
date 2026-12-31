-- Auto-increment ticket number per service
create or replace function set_ticket_number()
returns trigger as $$
begin
  select coalesce(max(number),0)+1 into new.number from tickets where service_id = new.service_id;
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_ticket_number on tickets;
create trigger trg_ticket_number before insert on tickets
for each row execute function set_ticket_number();
