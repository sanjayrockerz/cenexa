-- Assign the approved financial-year number only to invoices issued after this migration.
-- Existing issued and cancelled references remain immutable.
create table if not exists public.invoice_financial_year_sequences (
  financial_year_start integer primary key check (financial_year_start between 2000 and 9998),
  last_sequence integer not null check (last_sequence between 0 and 999),
  updated_at timestamptz not null default timezone('utc', now())
);
alter table public.invoice_financial_year_sequences enable row level security;
revoke all on public.invoice_financial_year_sequences from public, anon, authenticated;
-- Reserve any references in this format that predate the new allocator.
insert into public.invoice_financial_year_sequences(financial_year_start, last_sequence)
select 2000 + substring(invoice_number from '^CEN/INV/([0-9]{2})')::integer,
       max(substring(invoice_number from '/([0-9]{3})$')::integer)
  from public.invoices
 where invoice_number ~ '^CEN/INV/[0-9]{4}/[0-9]{3}$'
 group by substring(invoice_number from '^CEN/INV/([0-9]{2})')::integer
on conflict (financial_year_start) do update
  set last_sequence = greatest(public.invoice_financial_year_sequences.last_sequence, excluded.last_sequence),
      updated_at = timezone('utc', now());

create or replace function public.next_financial_year_invoice_number(p_issue_date date)
returns text
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_year integer := extract(year from p_issue_date)::integer;
  v_month integer := extract(month from p_issue_date)::integer;
  v_fy_start integer;
  v_sequence integer;
begin
  if p_issue_date is null then raise exception 'Invoice date is required'; end if;
  v_fy_start := v_year - case when v_month < 4 then 1 else 0 end;
  if v_fy_start < 2000 or v_fy_start > 9998 then raise exception 'Invoice financial year is invalid'; end if;
  insert into public.invoice_financial_year_sequences(financial_year_start, last_sequence)
       values (v_fy_start, 1)
  on conflict (financial_year_start) do update
       set last_sequence = public.invoice_financial_year_sequences.last_sequence + 1,
           updated_at = timezone('utc', now())
       where public.invoice_financial_year_sequences.last_sequence < 999
  returning last_sequence into v_sequence;
  if v_sequence is null then raise exception 'Invoice number limit reached for financial year'; end if;
  return 'CEN/INV/' || right(v_fy_start::text, 2) || right((v_fy_start + 1)::text, 2) || '/' || lpad(v_sequence::text, 3, '0');
end;
$$;
revoke all on function public.next_financial_year_invoice_number(date) from public, anon, authenticated;

create or replace function public.create_invoice_with_issued_number_atomic(
  p_invoice jsonb,
  p_items jsonb,
  p_splits jsonb,
  p_advance_id uuid,
  p_actor_id uuid,
  p_idempotency_key uuid
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing uuid;
  v_invoice public.invoices%rowtype;
  v_result jsonb;
  v_payload jsonb;
  v_invoice_id uuid;
  v_invoice_number text;
begin
  if not public.is_active_admin() or p_actor_id is distinct from auth.uid() then
    raise exception 'Administrator access required';
  end if;
  if p_idempotency_key is null then raise exception 'Invoice request key is required'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_actor_id::text || ':' || p_idempotency_key::text, 0));
  select invoice_id into v_existing from public.invoice_creation_requests
    where idempotency_key = p_idempotency_key and actor_admin_id = p_actor_id;
  if v_existing is not null then
    select * into v_invoice from public.invoices where id = v_existing;
    if not found then raise exception 'Previously created invoice could not be loaded'; end if;
    return jsonb_build_object('invoice_id', v_invoice.id, 'invoice_number', v_invoice.invoice_number, 'replayed', true);
  end if;
  if coalesce((p_invoice->>'is_draft')::boolean, false) then
    v_invoice_number := 'DRAFT-' || p_idempotency_key::text;
  else
    if nullif(p_invoice->>'issue_date', '') is null then raise exception 'Invoice date is required'; end if;
    v_invoice_number := public.next_financial_year_invoice_number((p_invoice->>'issue_date')::date);
  end if;
  v_payload := p_invoice || jsonb_build_object('invoice_number', v_invoice_number);
  v_result := public.create_invoice_atomic(v_payload, p_items, p_splits, p_advance_id, p_actor_id, p_idempotency_key);
  v_invoice_id := nullif(v_result->>'invoice_id', '')::uuid;
  if v_invoice_id is null then raise exception 'Atomic invoice creation returned no invoice'; end if;
  select * into v_invoice from public.invoices where id = v_invoice_id;
  if not found then raise exception 'Created invoice could not be loaded'; end if;
  return jsonb_build_object('invoice_id', v_invoice.id, 'invoice_number', v_invoice.invoice_number,
    'replayed', coalesce((v_result->>'replayed')::boolean, false));
end;
$$;
revoke all on function public.create_invoice_with_issued_number_atomic(jsonb,jsonb,jsonb,uuid,uuid,uuid) from public, anon;
grant execute on function public.create_invoice_with_issued_number_atomic(jsonb,jsonb,jsonb,uuid,uuid,uuid) to authenticated;

create or replace function public.issue_draft_invoice_atomic(p_invoice_id uuid, p_actor_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_invoice public.invoices%rowtype;
  v_invoice_number text;
  v_next_status text;
  v_actor_email text;
begin
  if not public.is_active_admin() or p_actor_id is distinct from auth.uid() then raise exception 'Administrator access required'; end if;
  select * into v_invoice from public.invoices where id = p_invoice_id for update;
  if not found then raise exception 'Invoice not found'; end if;
  if v_invoice.status <> 'DRAFT' then
    return jsonb_build_object('invoice_id', v_invoice.id, 'invoice_number', v_invoice.invoice_number, 'status', v_invoice.status, 'replayed', true);
  end if;
  if v_invoice.invoice_type in ('CREDIT', 'EMI') then raise exception 'Standalone credit and EMI invoices cannot be issued'; end if;
  v_invoice_number := public.next_financial_year_invoice_number(v_invoice.issue_date);
  v_next_status := case when v_invoice.balance_paise <= 0 then 'PAID' when v_invoice.paid_paise > 0 then 'PART_PAID' else 'PENDING' end;
  update public.invoices set invoice_number = v_invoice_number, status = v_next_status, updated_at = timezone('utc', now()) where id = v_invoice.id;
  select email into v_actor_email from public.admin_profiles where id = p_actor_id;
  insert into public.audit_logs(actor_id, actor_email, action, entity_type, entity_id, metadata)
    values (p_actor_id, coalesce(v_actor_email, 'authenticated administrator'), 'ISSUE_INVOICE', 'INVOICE', v_invoice.id::text,
      jsonb_build_object('invoice_number', v_invoice_number, 'previous_status', 'DRAFT', 'resulting_status', v_next_status));
  return jsonb_build_object('invoice_id', v_invoice.id, 'invoice_number', v_invoice_number, 'status', v_next_status, 'replayed', false);
end;
$$;
revoke all on function public.issue_draft_invoice_atomic(uuid,uuid) from public, anon;
grant execute on function public.issue_draft_invoice_atomic(uuid,uuid) to authenticated;
notify pgrst, 'reload schema';
