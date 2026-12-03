-- Cenexa Group 4: billing, payments, advances, snapshots, and financial concurrency integrity.
-- Forward-only. All balance-changing operations are serialized in the database.

alter table public.payments add column if not exists idempotency_key text;
alter table public.advance_instalments add column if not exists payment_id uuid references public.payments(id) on delete set null;

alter table public.invoices
  add column if not exists company_snapshot jsonb,
  add column if not exists customer_snapshot jsonb,
  add column if not exists project_id uuid references public.projects(id) on delete set null,
  add column if not exists agreement_id uuid references public.commercial_agreements(id) on delete set null,
  add column if not exists advance_applied_paise bigint not null default 0 check (advance_applied_paise >= 0),
  add column if not exists payment_terms text,
  add column if not exists terms_and_conditions text;

alter table public.invoice_items
  add column if not exists occurrence_id uuid references public.billing_occurrences(id) on delete set null;

create table if not exists public.advance_allocations (
  id uuid primary key default gen_random_uuid(),
  advance_id uuid not null references public.advance_orders(id) on delete restrict,
  invoice_id uuid not null references public.invoices(id) on delete restrict,
  amount_paise bigint not null check (amount_paise > 0),
  actor_email text,
  idempotency_key text unique,
  allocated_at timestamptz not null default timezone('utc', now())
);

alter table public.advance_allocations enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'advance_allocations'
      and policyname = 'Active admins can manage advance allocations'
  ) then
    create policy "Active admins can manage advance allocations"
      on public.advance_allocations for all to authenticated
      using (public.is_active_admin())
      with check (public.is_active_admin());
  end if;
end $$;

create unique index if not exists payments_idempotency_key_uidx
  on public.payments(idempotency_key) where idempotency_key is not null;

do $$
declare c record;
begin
  for c in
    select conname
    from pg_constraint
    where conrelid = 'public.payments'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) like '%allocation_type%'
  loop
    execute format('alter table public.payments drop constraint %I', c.conname);
  end loop;
end $$;

alter table public.payments
  add constraint payments_allocation_type_check
  check (allocation_type in ('DIRECT_INVOICE','ADVANCE_DEPOSIT','ADVANCE_SETTLEMENT','CREDIT_INSTALLMENT','EMI_INSTALLMENT','ON_ACCOUNT'));

create unique index if not exists billing_occurrences_one_invoice_uidx
  on public.billing_occurrences(invoice_id) where invoice_id is not null;

create or replace function public.is_authorized_financial_caller()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(current_setting('request.jwt.claim.role', true), '') = 'service_role'
    or public.is_active_admin();
$$;

create or replace function public.record_payment_atomic(
  p_invoice_id uuid,
  p_customer_id uuid,
  p_business_division text,
  p_amount_paise bigint,
  p_payment_mode text,
  p_payment_date date default current_date,
  p_reference_note text default null,
  p_allocation_type text default 'DIRECT_INVOICE',
  p_idempotency_key text default null
)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_invoice public.invoices%rowtype;
  v_payment_id uuid;
  v_customer_id uuid;
  v_division text;
  v_paid bigint;
  v_balance bigint;
  v_status text;
begin
  if not public.is_authorized_financial_caller() then
    raise exception 'Financial administrator access required';
  end if;
  if p_amount_paise is null or p_amount_paise <= 0 then raise exception 'Payment amount must be positive'; end if;
  if p_idempotency_key is not null then
    select id into v_payment_id from public.payments where idempotency_key = p_idempotency_key;
    if v_payment_id is not null then return v_payment_id; end if;
  end if;

  if p_invoice_id is not null then
    select * into v_invoice from public.invoices where id = p_invoice_id for update;
    if not found then raise exception 'Target invoice not found'; end if;
    if v_invoice.status in ('DRAFT','CANCELLED','REFUNDED') then raise exception 'Cannot collect against invoice status %', v_invoice.status; end if;
    if p_amount_paise > v_invoice.balance_paise then raise exception 'Payment exceeds invoice balance'; end if;
    v_customer_id := v_invoice.customer_id;
    v_division := v_invoice.business_division;
    v_paid := v_invoice.paid_paise + p_amount_paise;
    v_balance := v_invoice.total_paise - v_paid;
    v_status := case when v_balance = 0 then 'PAID' else 'PART_PAID' end;
  else
    if p_customer_id is null then raise exception 'Customer is required for an unallocated payment'; end if;
    v_customer_id := p_customer_id;
    v_division := coalesce(p_business_division, 'WEB_DEV');
    v_paid := 0;
    v_balance := 0;
    v_status := null;
  end if;

  insert into public.payments(payment_number, invoice_id, customer_id, business_division, amount_paise, payment_mode, payment_date, reference_note, allocation_type, idempotency_key)
  values ('PAY-' || lpad(nextval('public.pay_code_seq')::text, 6, '0'), p_invoice_id, v_customer_id, v_division, p_amount_paise, p_payment_mode, coalesce(p_payment_date,current_date), p_reference_note, coalesce(p_allocation_type,'DIRECT_INVOICE'), p_idempotency_key)
  returning id into v_payment_id;

  if p_invoice_id is not null then
    update public.invoices set paid_paise = v_paid, balance_paise = v_balance, status = v_status, updated_at = timezone('utc', now()) where id = p_invoice_id;
  end if;
  return v_payment_id;
end $$;

create or replace function public.settle_advance_instalment_atomic(
  p_advance_id uuid,
  p_instalment_id uuid,
  p_payment_mode text,
  p_payment_date date default current_date,
  p_idempotency_key text default null
)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_adv public.advance_orders%rowtype;
  v_inst public.advance_instalments%rowtype;
  v_payment_id uuid;
  v_received bigint;
  v_balance bigint;
begin
  if not public.is_authorized_financial_caller() then raise exception 'Financial administrator access required'; end if;
  select * into v_adv from public.advance_orders where id = p_advance_id for update;
  if not found then raise exception 'Advance order not found'; end if;
  select * into v_inst from public.advance_instalments where id = p_instalment_id and advance_order_id = p_advance_id for update;
  if not found then raise exception 'Advance instalment not found'; end if;
  if v_inst.status = 'PAID' then raise exception 'Advance instalment is already paid'; end if;
  v_payment_id := public.record_payment_atomic(null, v_adv.customer_id, v_adv.business_division, v_inst.amount_paise, p_payment_mode, p_payment_date, 'Advance instalment #' || v_inst.instalment_number, 'ADVANCE_DEPOSIT', p_idempotency_key);
  update public.advance_instalments set status = 'PAID', paid_date = coalesce(p_payment_date,current_date), payment_id = v_payment_id where id = p_instalment_id;
  v_received := v_adv.received_paise + v_inst.amount_paise;
  v_balance := greatest(0, v_adv.total_order_value_paise - v_received);
  update public.advance_orders set received_paise = v_received, balance_paise = v_balance, status = case when v_balance = 0 then 'SETTLED' else 'PARTIALLY_PAID' end, updated_at = timezone('utc', now()) where id = p_advance_id;
  return v_payment_id;
end $$;

create or replace function public.allocate_advance_to_invoice_atomic(
  p_advance_id uuid,
  p_invoice_id uuid,
  p_amount_paise bigint,
  p_actor_email text default null,
  p_idempotency_key text default null
)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_adv public.advance_orders%rowtype;
  v_inv public.invoices%rowtype;
  v_already_allocated bigint;
  v_available_advance bigint;
  v_alloc_id uuid;
  v_new_balance bigint;
  v_new_status text;
begin
  if not public.is_authorized_financial_caller() then raise exception 'Financial administrator access required'; end if;
  if p_amount_paise is null or p_amount_paise <= 0 then raise exception 'Allocation amount must be positive'; end if;
  if p_idempotency_key is not null then
    select id into v_alloc_id from public.advance_allocations where idempotency_key = p_idempotency_key;
    if v_alloc_id is not null then return v_alloc_id; end if;
  end if;

  select * into v_adv from public.advance_orders where id = p_advance_id for update;
  if not found then raise exception 'Advance order not found'; end if;
  select * into v_inv from public.invoices where id = p_invoice_id for update;
  if not found then raise exception 'Invoice not found'; end if;
  if v_inv.customer_id <> v_adv.customer_id then raise exception 'Advance and invoice belong to different customers'; end if;
  if v_inv.status in ('DRAFT','CANCELLED','REFUNDED') then raise exception 'Cannot allocate advance to % invoice', v_inv.status; end if;

  select coalesce(sum(amount_paise), 0) into v_already_allocated from public.advance_allocations where advance_id = p_advance_id;
  v_available_advance := greatest(0, v_adv.received_paise - v_already_allocated);
  if p_amount_paise > v_available_advance then
    raise exception 'Allocation exceeds unallocated advance balance (%)', v_available_advance;
  end if;
  if p_amount_paise > v_inv.balance_paise then
    raise exception 'Allocation exceeds invoice remaining balance (%)', v_inv.balance_paise;
  end if;

  insert into public.advance_allocations(advance_id, invoice_id, amount_paise, actor_email, idempotency_key)
  values (p_advance_id, p_invoice_id, p_amount_paise, p_actor_email, p_idempotency_key)
  returning id into v_alloc_id;

  -- Advance allocation reduces invoice balance WITHOUT creating a duplicate cash collection in payments
  v_new_balance := greatest(0, v_inv.balance_paise - p_amount_paise);
  v_new_status := case when v_new_balance = 0 then 'PAID' else 'PART_PAID' end;
  update public.invoices
  set advance_applied_paise = coalesce(advance_applied_paise, 0) + p_amount_paise,
      balance_paise = v_new_balance,
      status = v_new_status,
      updated_at = timezone('utc', now())
  where id = p_invoice_id;

  return v_alloc_id;
end $$;

create or replace function public.process_refund_atomic(
  p_invoice_id uuid,
  p_amount_paise bigint,
  p_refund_mode text,
  p_reason text
)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_invoice public.invoices%rowtype;
  v_refund_id uuid;
  v_paid bigint;
  v_new_balance bigint;
begin
  if not public.is_authorized_financial_caller() then raise exception 'Financial administrator access required'; end if;
  if p_amount_paise is null or p_amount_paise <= 0 then raise exception 'Refund amount must be positive'; end if;
  select * into v_invoice from public.invoices where id = p_invoice_id for update;
  if not found then raise exception 'Target invoice not found'; end if;
  if p_amount_paise > v_invoice.paid_paise then raise exception 'Refund exceeds collected amount'; end if;
  insert into public.refunds(refund_number, invoice_id, customer_id, business_division, refund_amount_paise, refund_mode, reason, status, processed_at)
  values ('RFD-' || lpad(nextval('public.ref_code_seq')::text, 6, '0'), p_invoice_id, v_invoice.customer_id, v_invoice.business_division, p_amount_paise, p_refund_mode, p_reason, 'PROCESSED', timezone('utc', now()))
  returning id into v_refund_id;
  v_paid := v_invoice.paid_paise - p_amount_paise;
  v_new_balance := greatest(0, v_invoice.total_paise - v_paid - coalesce(v_invoice.advance_applied_paise, 0));
  update public.invoices set paid_paise = v_paid, balance_paise = v_new_balance, status = case when v_paid = 0 then 'REFUNDED' else 'PART_PAID' end, updated_at = timezone('utc', now()) where id = p_invoice_id;
  return v_refund_id;
end $$;

create or replace function public.invoice_from_billing_occurrence(p_occurrence_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_occ public.billing_occurrences%rowtype;
  v_agreement public.commercial_agreements%rowtype;
  v_customer public.customers%rowtype;
  v_invoice_id uuid;
  v_invoice_number text;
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
  v_invoice_number := 'INV-' || extract(year from current_date)::text || '-' || lpad(nextval('public.inv_code_seq')::text, 6, '0');
  insert into public.invoices(
    invoice_number, customer_id, business_division, invoice_type, status,
    subtotal_paise, total_paise, balance_paise, issue_date, due_date,
    agreement_id, customer_snapshot, notes
  )
  values (
    v_invoice_number, v_occ.customer_id, v_division, 'TAX_INVOICE', 'DRAFT',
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
end $$;

create or replace function public.cancel_invoice_atomic(p_invoice_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_inv public.invoices%rowtype;
begin
  if not public.is_authorized_financial_caller() then raise exception 'Financial administrator access required'; end if;
  select * into v_inv from public.invoices where id = p_invoice_id for update;
  if not found then raise exception 'Invoice not found'; end if;
  if v_inv.paid_paise > 0 or coalesce(v_inv.advance_applied_paise, 0) > 0 then
    raise exception 'Cannot cancel an invoice with recorded payments or advance allocations; issue a refund or credit note instead';
  end if;
  update public.invoices set status = 'CANCELLED', balance_paise = 0, updated_at = timezone('utc', now()) where id = p_invoice_id;
  update public.billing_occurrences set state = 'ELIGIBLE', invoice_id = null, generated_at = null where invoice_id = p_invoice_id;
end $$;

grant execute on function public.is_authorized_financial_caller() to authenticated;
grant execute on function public.record_payment_atomic(uuid,uuid,text,bigint,text,date,text,text,text) to authenticated;
grant execute on function public.settle_advance_instalment_atomic(uuid,uuid,text,date,text) to authenticated;
grant execute on function public.allocate_advance_to_invoice_atomic(uuid,uuid,bigint,text,text) to authenticated;
grant execute on function public.process_refund_atomic(uuid,bigint,text,text) to authenticated;
grant execute on function public.invoice_from_billing_occurrence(uuid) to authenticated;
grant execute on function public.cancel_invoice_atomic(uuid) to authenticated;
