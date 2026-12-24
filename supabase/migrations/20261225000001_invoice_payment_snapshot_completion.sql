-- Fill only optional payment fields on newly inserted invoice snapshots.
-- Existing invoice snapshots are immutable and are never rewritten.
create or replace function public.complete_new_invoice_company_payment_snapshot()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_branch text;
  v_gpay text;
begin
  if new.company_snapshot is null then return new; end if;
  select bank_branch, gpay_number into v_branch, v_gpay
    from public.agency_settings
   order by id
   limit 1;
  if coalesce(new.company_snapshot->>'bankBranch', '') = '' and coalesce(v_branch, '') <> '' then
    new.company_snapshot := jsonb_set(new.company_snapshot, '{bankBranch}', to_jsonb(v_branch));
  end if;
  if coalesce(new.company_snapshot->>'gpayNumber', '') = '' and coalesce(v_gpay, '') <> '' then
    new.company_snapshot := jsonb_set(new.company_snapshot, '{gpayNumber}', to_jsonb(v_gpay));
  end if;
  return new;
end;
$$;

drop trigger if exists complete_new_invoice_company_payment_snapshot on public.invoices;
create trigger complete_new_invoice_company_payment_snapshot
before insert on public.invoices
for each row execute function public.complete_new_invoice_company_payment_snapshot();

revoke all on function public.complete_new_invoice_company_payment_snapshot() from public, anon, authenticated;
