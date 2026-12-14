-- Calendar-year scoped, concurrency-safe numbering for newly issued invoices.
-- Existing issued references remain unchanged. The current legacy sequence is
-- retained as a 2026 high-water mark so previously allocated numbers are not reused.

create table if not exists public.invoice_number_sequences (
  invoice_year integer primary key check (invoice_year between 2000 and 9999),
  last_sequence bigint not null check (last_sequence between 0 and 999999),
  updated_at timestamptz not null default timezone('utc', now())
);
alter table public.invoice_number_sequences enable row level security;
revoke all on public.invoice_number_sequences from public, anon, authenticated;

-- Seed each year from every historical issued/cancelled INV-YYYY-NNNNNN row.
-- Cancelled document numbers remain reserved because their rows are retained.
insert into public.invoice_number_sequences(invoice_year, last_sequence)
select substring(invoice_number from '^INV-([0-9]{4})-')::integer,
       max((substring(invoice_number from '([0-9]{6})$'))::bigint)
  from public.invoices
 where invoice_number ~ '^INV-[0-9]{4}-[0-9]{6}$'
 group by substring(invoice_number from '^INV-([0-9]{4})-')::integer
on conflict (invoice_year) do update
  set last_sequence = greatest(public.invoice_number_sequences.last_sequence, excluded.last_sequence),
      updated_at = timezone('utc', now());

-- Keep any numbers already allocated by the legacy global sequence reserved
-- for the active calendar year. Future years start from their own history.
do $$
declare
  v_sequence_value bigint;
  v_year integer := extract(year from current_date)::integer;
  v_historical_max bigint;
begin
  select last_value into v_sequence_value from public.inv_code_seq;
  select coalesce(max((substring(invoice_number from '([0-9]{6})$'))::bigint), 0)
    into v_historical_max
    from public.invoices
   where invoice_number ~ ('^INV-' || v_year::text || '-[0-9]{6}$');
  insert into public.invoice_number_sequences(invoice_year, last_sequence)
       values (v_year, greatest(v_sequence_value, v_historical_max))
  on conflict (invoice_year) do update
       set last_sequence = greatest(public.invoice_number_sequences.last_sequence,
                                    excluded.last_sequence),
           updated_at = timezone('utc', now());
end;
$$;

create or replace function public.next_issued_invoice_number(p_year integer)
returns text
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_sequence bigint;
begin
  if p_year < 2000 or p_year > 9999 then raise exception 'Invoice year is invalid'; end if;
  insert into public.invoice_number_sequences(invoice_year, last_sequence)
       values (p_year, 1)
  on conflict (invoice_year) do update
       set last_sequence = public.invoice_number_sequences.last_sequence + 1,
           updated_at = timezone('utc', now())
       where public.invoice_number_sequences.last_sequence < 999999
  returning last_sequence into v_sequence;
  if v_sequence is null then raise exception 'Invoice number limit reached for calendar year %', p_year; end if;
  return 'INV-' || p_year::text || '-' || lpad(v_sequence::text, 6, '0');
end;
$$;
revoke all on function public.next_issued_invoice_number(integer) from public, anon, authenticated;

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
  v_payload jsonb;
  v_result jsonb;
  v_invoice public.invoices%rowtype;
  v_invoice_id uuid;
  v_invoice_number text;
begin
  if p_idempotency_key is null then raise exception 'Invoice request key is required'; end if;
  v_payload := p_invoice || jsonb_build_object('invoice_number', 'DRAFT-' || p_idempotency_key::text);
  v_result := public.create_invoice_atomic(v_payload, p_items, p_splits, p_advance_id, p_actor_id, p_idempotency_key);
  v_invoice_id := nullif(v_result->>'invoice_id', '')::uuid;
  if v_invoice_id is null then raise exception 'Atomic invoice creation returned no invoice'; end if;

  select * into v_invoice from public.invoices where id = v_invoice_id for update;
  if not found then raise exception 'Created invoice could not be locked'; end if;

  if v_invoice.status <> 'DRAFT' and v_invoice.invoice_number like 'DRAFT-%' then
    v_invoice_number := public.next_issued_invoice_number(extract(year from v_invoice.issue_date)::integer);
    update public.invoices
       set invoice_number = v_invoice_number, updated_at = timezone('utc', now())
     where id = v_invoice_id;
    update public.audit_logs
       set metadata = jsonb_set(coalesce(metadata, '{}'::jsonb), '{invoice_number}', to_jsonb(v_invoice_number), true)
     where entity_type = 'INVOICE'
       and entity_id = v_invoice_id::text
       and action = 'ISSUE_INVOICE';
  end if;

  select * into v_invoice from public.invoices where id = v_invoice_id;
  return jsonb_build_object('invoice_id', v_invoice_id, 'invoice_number', v_invoice.invoice_number,
    'replayed', coalesce((v_result->>'replayed')::boolean, false));
end;
$$;

revoke all on function public.create_invoice_with_issued_number_atomic(jsonb,jsonb,jsonb,uuid,uuid,uuid) from public, anon;
grant execute on function public.create_invoice_with_issued_number_atomic(jsonb,jsonb,jsonb,uuid,uuid,uuid) to authenticated;
-- Prevent direct authenticated callers from bypassing unified issuance numbering.
revoke all on function public.create_invoice_atomic(jsonb,jsonb,jsonb,uuid,uuid,uuid) from public, anon, authenticated;

create or replace function public.issue_draft_invoice_atomic(
  p_invoice_id uuid,
  p_actor_id uuid
) returns jsonb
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
  if not public.is_active_admin() or p_actor_id is distinct from auth.uid() then
    raise exception 'Administrator access required';
  end if;
  select * into v_invoice from public.invoices where id = p_invoice_id for update;
  if not found then raise exception 'Invoice not found'; end if;
  if v_invoice.status <> 'DRAFT' then
    return jsonb_build_object('invoice_id', v_invoice.id, 'invoice_number', v_invoice.invoice_number,
      'status', v_invoice.status, 'replayed', true);
  end if;
  if v_invoice.invoice_type in ('CREDIT', 'EMI') then
    raise exception 'Standalone credit and EMI invoices cannot be issued';
  end if;

  v_invoice_number := public.next_issued_invoice_number(extract(year from v_invoice.issue_date)::integer);
  v_next_status := case when v_invoice.balance_paise <= 0 then 'PAID' when v_invoice.paid_paise > 0 then 'PART_PAID' else 'PENDING' end;
  update public.invoices
     set invoice_number = v_invoice_number, status = v_next_status, updated_at = timezone('utc', now())
   where id = v_invoice.id;

  select email into v_actor_email from public.admin_profiles where id = p_actor_id;
  insert into public.audit_logs(actor_id, actor_email, action, entity_type, entity_id, metadata)
    values (p_actor_id, coalesce(v_actor_email, 'authenticated administrator'), 'ISSUE_INVOICE', 'INVOICE', v_invoice.id::text,
      jsonb_build_object('invoice_number', v_invoice_number, 'previous_status', 'DRAFT', 'resulting_status', v_next_status));
  return jsonb_build_object('invoice_id', v_invoice.id, 'invoice_number', v_invoice_number,
    'status', v_next_status, 'replayed', false);
end;
$$;

revoke all on function public.issue_draft_invoice_atomic(uuid,uuid) from public, anon;
grant execute on function public.issue_draft_invoice_atomic(uuid,uuid) to authenticated;

-- Recurring agreements may still have active obligations. Keep their historical
-- occurrence workflow but leave generated records as drafts with no issued number.
-- Issuance then goes through issue_draft_invoice_atomic and the same year ledger.
create or replace function public.invoice_from_billing_occurrence(p_occurrence_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_occ public.billing_occurrences%rowtype;
  v_agreement public.commercial_agreements%rowtype;
  v_customer public.customers%rowtype;
  v_invoice_id uuid;
  v_draft_number text;
  v_division text;
begin
  if not public.is_authorized_financial_caller() then raise exception 'Financial administrator access required'; end if;
  select * into v_occ from public.billing_occurrences where id = p_occurrence_id for update;
  if not found then raise exception 'Billing occurrence not found'; end if;
  if v_occ.invoice_id is not null then return v_occ.invoice_id; end if;
  if v_occ.state <> 'ELIGIBLE' then raise exception 'Only eligible occurrences can be invoiced'; end if;
  select * into v_agreement from public.commercial_agreements where id = v_occ.agreement_id;
  if not found then raise exception 'Commercial agreement not found'; end if;
  select * into v_customer from public.customers where id = v_occ.customer_id;
  v_division := v_agreement.business_division;
  v_draft_number := 'DRAFT-OCC-' || p_occurrence_id::text;
  insert into public.invoices(
    invoice_number, customer_id, business_division, invoice_type, status,
    subtotal_paise, total_paise, balance_paise, issue_date, due_date,
    agreement_id, customer_snapshot, notes
  )
  values (
    v_draft_number, v_occ.customer_id, v_division, 'TAX_INVOICE', 'DRAFT',
    v_occ.amount_paise, v_occ.amount_paise, v_occ.amount_paise, current_date, v_occ.due_date,
    v_agreement.id,
    jsonb_build_object(
      'companyName', v_customer.company_name,
      'contactPerson', v_customer.contact_person,
      'phone', v_customer.phone,
      'email', v_customer.email,
      'billingAddress', v_customer.billing_address,
      'gstin', v_customer.gstin
    ),
    'Draft generated from commercial billing occurrence ' || v_occ.trigger_key
  )
  returning id into v_invoice_id;
  insert into public.invoice_items(invoice_id, service_id, occurrence_id, description, rate_paise, quantity, billing_timeline, start_date, end_date, amount_paise)
  values (v_invoice_id, null, p_occurrence_id, 'Commercial billing: ' || v_occ.trigger_key, v_occ.amount_paise, 1, 'ONE_TIME', v_occ.service_period_start, v_occ.service_period_end, v_occ.amount_paise);
  update public.billing_occurrences set state = 'INVOICED', invoice_id = v_invoice_id, generated_at = timezone('utc', now()) where id = p_occurrence_id;
  return v_invoice_id;
end;
$$;
revoke all on function public.invoice_from_billing_occurrence(uuid) from public, anon;
grant execute on function public.invoice_from_billing_occurrence(uuid) to authenticated;
