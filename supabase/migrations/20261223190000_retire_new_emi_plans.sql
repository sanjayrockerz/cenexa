-- Retire creation of new EMI plans while keeping historical plans and settlement APIs.
-- This migration does not update or delete existing financial rows.

create or replace function public.reject_new_emi_plan()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  raise exception 'New EMI plans are retired. Record settlement against the existing invoice through Payments.';
end;
$$;
revoke all on function public.reject_new_emi_plan() from public, anon, authenticated;

drop trigger if exists retire_new_emi_plan_insert on public.emi_plans;
create trigger retire_new_emi_plan_insert
before insert on public.emi_plans
for each row execute function public.reject_new_emi_plan();

create or replace function public.reject_new_emi_invoice()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if tg_op = 'INSERT' and new.invoice_type = 'EMI' then
    raise exception 'New EMI invoices are retired. Issue a standard tax invoice instead.';
  elsif tg_op = 'UPDATE' and new.invoice_type = 'EMI' and old.invoice_type <> 'EMI' then
    raise exception 'New EMI invoices are retired. Issue a standard tax invoice instead.';
  end if;
  return new;
end;
$$;
revoke all on function public.reject_new_emi_invoice() from public, anon, authenticated;

drop trigger if exists retire_new_emi_invoice on public.invoices;
create trigger retire_new_emi_invoice
before insert or update of invoice_type on public.invoices
for each row execute function public.reject_new_emi_invoice();
