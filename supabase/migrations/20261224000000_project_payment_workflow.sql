-- Project receipts remain in the canonical payments ledger. This link does not
-- change historical invoice or advance documents.
alter table public.payments add column if not exists project_id uuid references public.projects(id) on delete restrict;
alter table public.payments add column if not exists project_payment_type text
  check (project_payment_type in ('ADVANCE', 'SETTLEMENT'));
alter table public.advance_orders add column if not exists document_snapshot jsonb;
create index if not exists idx_payments_project_active on public.payments(project_id, payment_date)
  where reversed_at is null;

create or replace function public.record_project_payment_atomic(
  p_project_id uuid, p_customer_id uuid, p_invoice_id uuid, p_payment_type text,
  p_amount_paise bigint, p_payment_mode text, p_payment_date date,
  p_reference_note text, p_idempotency_key text
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_project public.projects%rowtype;
  v_invoice public.invoices%rowtype;
  v_payment_id uuid;
  v_existing_payment public.payments%rowtype;
  v_advance public.advance_orders%rowtype;
  v_received bigint;
  v_number integer;
begin
  if not public.is_authorized_financial_caller() then raise exception 'Financial administrator access required'; end if;
  if p_idempotency_key is null or length(p_idempotency_key) < 8 then raise exception 'Request key is required'; end if;
  perform pg_advisory_xact_lock(hashtextextended('project-payment:' || p_project_id::text, 0));
  select * into v_existing_payment from public.payments where idempotency_key = 'project:' || p_idempotency_key;
  if found then
    if v_existing_payment.project_id is distinct from p_project_id
       or v_existing_payment.customer_id is distinct from p_customer_id
       or v_existing_payment.invoice_id is distinct from p_invoice_id
       or v_existing_payment.project_payment_type is distinct from p_payment_type
       or v_existing_payment.amount_paise is distinct from p_amount_paise
       or v_existing_payment.payment_mode is distinct from p_payment_mode
       or v_existing_payment.payment_date is distinct from p_payment_date
       or v_existing_payment.reversed_at is not null then
      raise exception 'Request key belongs to a different or reversed payment';
    end if;
    return v_existing_payment.id;
  end if;
  select * into v_project from public.projects where id = p_project_id for update;
  if not found or v_project.customer_id is distinct from p_customer_id then raise exception 'Project does not belong to customer'; end if;
  if v_project.status = 'CANCELLED' then raise exception 'Cannot collect for a cancelled project'; end if;
  if v_project.agreed_value_paise <= 0 then raise exception 'Set a positive project value before recording a project payment'; end if;
  if p_payment_type not in ('ADVANCE', 'SETTLEMENT') then raise exception 'Choose Advance or Settlement'; end if;
  if p_amount_paise is null or p_amount_paise <= 0 then raise exception 'Amount must be positive'; end if;
  if p_payment_mode not in ('BANK_TRANSFER', 'CASH') then raise exception 'Unsupported payment method'; end if;
  if p_payment_date is null then raise exception 'Payment date is required'; end if;
  if p_invoice_id is not null then
    select * into v_invoice from public.invoices where id = p_invoice_id for update;
    if not found or v_invoice.project_id is distinct from p_project_id or v_invoice.customer_id is distinct from p_customer_id then
      raise exception 'Invoice does not belong to selected project and customer';
    end if;
    if v_invoice.invoice_type <> 'TAX_INVOICE' then raise exception 'Select an eligible standard project invoice'; end if;
    if p_payment_type = 'ADVANCE' then raise exception 'Select an existing advance workflow for an advance'; end if;
  end if;
  select coalesce(sum(amount_paise), 0) into v_received from public.payments
    where project_id = p_project_id and reversed_at is null;
  -- Include historical invoice and advance receipts that predate project_id.
  v_received := v_received + coalesce((select sum(p.amount_paise) from public.payments p
    where p.project_id is null and p.reversed_at is null and
      (exists (select 1 from public.invoices i where i.id = p.invoice_id and i.project_id = p_project_id)
       or exists (select 1 from public.advance_instalments ai join public.advance_orders a on a.id = ai.advance_id
         where ai.payment_id = p.id and a.project_id = p_project_id))), 0);
  if v_project.agreed_value_paise > 0 and v_received + p_amount_paise > v_project.agreed_value_paise then
    raise exception 'Payment exceeds remaining project value';
  end if;
  if p_invoice_id is not null and p_amount_paise > v_invoice.balance_paise then
    raise exception 'Payment exceeds invoice outstanding balance';
  end if;
  v_payment_id := public.record_payment_atomic(p_invoice_id, p_customer_id, v_project.business_division,
    p_amount_paise, p_payment_mode, p_payment_date, p_reference_note,
    case when p_payment_type = 'ADVANCE' then 'ADVANCE_DEPOSIT'
         when p_invoice_id is not null then 'DIRECT_INVOICE' else 'ADVANCE_SETTLEMENT' end,
    'project:' || p_idempotency_key);
  update public.payments set project_id = p_project_id, project_payment_type = p_payment_type where id = v_payment_id;
  if p_payment_type = 'ADVANCE' then
    select * into v_advance from public.advance_orders
      where project_id = p_project_id and status <> 'CANCELLED' and invoice_id is null
      order by created_at desc limit 1 for update;
    if not found then
      perform pg_advisory_xact_lock(hashtextextended('public.advance-number-sequence', 0));
      insert into public.advance_orders(advance_number, customer_id, project_id, business_division,
        total_order_value_paise, received_paise, balance_paise, status, document_snapshot)
      values ('ADV-' || lpad(nextval('public.adv_code_seq')::text, 4, '0'), p_customer_id,
        p_project_id, v_project.business_division, v_project.agreed_value_paise, 0,
        v_project.agreed_value_paise, 'OPEN',
        jsonb_build_object('company', (select to_jsonb(s) from public.agency_settings s limit 1),
          'customer', (select to_jsonb(c) from public.customers c where c.id = p_customer_id),
          'project_name', v_project.name, 'project_code', v_project.code,
          'initial_amount_paise', p_amount_paise, 'initial_received_date', p_payment_date)) returning * into v_advance;
    end if;
    select coalesce(max(instalment_number), 0) + 1 into v_number from public.advance_instalments where advance_id = v_advance.id;
    insert into public.advance_instalments(advance_id, instalment_number, amount_paise, due_date,
      status, paid_date, payment_mode, payment_id)
    values (v_advance.id, v_number, p_amount_paise, p_payment_date, 'PAID', p_payment_date, p_payment_mode, v_payment_id);
    update public.advance_orders set received_paise = received_paise + p_amount_paise,
      balance_paise = greatest(0, total_order_value_paise - received_paise - p_amount_paise),
      status = case when total_order_value_paise <= received_paise + p_amount_paise then 'SETTLED' else 'PARTLY_PAID' end,
      updated_at = timezone('utc', now()) where id = v_advance.id;
  end if;
  insert into public.audit_logs(actor_id, actor_email, action, entity_type, entity_id, metadata)
  values (auth.uid(), coalesce((select email from public.admin_profiles where id = auth.uid()), 'authenticated administrator'),
    'RECORD_PROJECT_PAYMENT', 'PAYMENT', v_payment_id::text,
    jsonb_build_object('project_id', p_project_id, 'payment_type', p_payment_type, 'amount_paise', p_amount_paise));
  if v_received + p_amount_paise = v_project.agreed_value_paise then
    begin
      perform public.auto_issue_final_project_invoice_atomic(p_project_id);
    exception when others then
      insert into public.audit_logs(actor_id, actor_email, action, entity_type, entity_id, metadata)
      values (auth.uid(), coalesce((select email from public.admin_profiles where id = auth.uid()), 'authenticated administrator'),
        'AUTO_FINAL_INVOICE_PENDING', 'PROJECT', p_project_id::text,
        jsonb_build_object('payment_id', v_payment_id, 'reason', sqlerrm));
    end;
  end if;
  return v_payment_id;
end $$;

-- Issue the last project invoice from the ordinary invoice renderer, then assign
-- money already received. No payment or receipt is inserted by this operation.
create or replace function public.create_project_reconciled_invoice_atomic(
  p_invoice jsonb, p_items jsonb, p_splits jsonb, p_advance_id uuid,
  p_actor_id uuid, p_idempotency_key uuid
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_project public.projects%rowtype;
  v_invoice public.invoices%rowtype;
  v_advance record;
  v_payment public.payments%rowtype;
  v_result jsonb;
  v_project_id uuid;
  v_prior_total bigint;
  v_prior_outstanding bigint;
  v_receipts bigint;
  v_advance_available bigint;
  v_settlement_available bigint;
  v_to_apply bigint;
  v_actor_email text;
begin
  if not public.is_active_admin() or p_actor_id is distinct from auth.uid() then
    raise exception 'Administrator access required';
  end if;
  if p_idempotency_key is null then raise exception 'Invoice request key is required'; end if;
  v_project_id := nullif(p_invoice->>'project_id', '')::uuid;
  if v_project_id is null or p_invoice->>'invoice_type' <> 'TAX_INVOICE'
     or coalesce((p_invoice->>'is_draft')::boolean, false)
     or coalesce((p_invoice->>'gst_enabled')::boolean, false)
     or coalesce((p_invoice->>'total_tax_paise')::bigint, 0) <> 0
     or coalesce((p_invoice->>'advance_applied_paise')::bigint, 0) <> 0
     or p_advance_id is not null or p_splits <> '[]'::jsonb then
    raise exception 'Final reconciliation requires an issued project invoice without new receipts';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('project-payment:' || v_project_id::text, 0));
  select i.* into v_invoice from public.invoice_creation_requests req
    join public.invoices i on i.id = req.invoice_id
    where req.idempotency_key = p_idempotency_key and req.actor_admin_id = p_actor_id;
  if found then
    if v_invoice.project_id is distinct from v_project_id then raise exception 'Invoice request key belongs to another project'; end if;
    return jsonb_build_object('invoice_id', v_invoice.id, 'invoice_number', v_invoice.invoice_number, 'replayed', true);
  end if;
  select * into v_project from public.projects where id = v_project_id for update;
  if not found or v_project.customer_id is distinct from nullif(p_invoice->>'customer_id', '')::uuid
     or v_project.business_division is distinct from p_invoice->>'business_division' then
    raise exception 'Invoice project, customer and division must match';
  end if;
  if v_project.agreed_value_paise <= 0 then raise exception 'Project value must be positive'; end if;

  -- A credit note or refunded project needs an accountant to settle its earlier documents first.
  if exists (select 1 from public.invoices where project_id = v_project_id and status not in ('DRAFT','CANCELLED') and invoice_type = 'CREDIT')
     or exists (select 1 from public.refunds r join public.invoices i on i.id = r.invoice_id
       where i.project_id = v_project_id and r.status = 'PROCESSED' and r.refund_mode <> 'CREDIT_NOTE') then
    raise exception 'Resolve the existing credit or refund before final project reconciliation';
  end if;
  select coalesce(sum(total_paise), 0), coalesce(sum(balance_paise), 0)
    into v_prior_total, v_prior_outstanding from public.invoices
    where project_id = v_project_id and status not in ('DRAFT','CANCELLED') and invoice_type <> 'ADVANCE_INVOICE';
  if v_prior_outstanding <> 0 then raise exception 'Settle earlier issued invoices before the final invoice'; end if;
  if v_prior_total >= v_project.agreed_value_paise then raise exception 'Project value is already fully invoiced'; end if;
  if (p_invoice->>'total_paise')::bigint <> v_project.agreed_value_paise - v_prior_total then
    raise exception 'Final invoice total must equal the uninvoiced project value, including the selected tax treatment';
  end if;
  select coalesce(sum(p.amount_paise), 0) into v_receipts from public.payments p
    where p.reversed_at is null and
      (p.project_id = v_project_id
       or exists (select 1 from public.invoices i where i.id = p.invoice_id and i.project_id = v_project_id)
       or exists (select 1 from public.advance_instalments ai join public.advance_orders a on a.id = ai.advance_id
         where ai.payment_id = p.id and a.project_id = v_project_id));
  if v_receipts <> v_project.agreed_value_paise then
    raise exception 'Record the complete project collection before final reconciliation';
  end if;
  select coalesce(sum(a.received_paise - coalesce(alloc.applied_paise, 0)), 0)
    into v_advance_available from public.advance_orders a
    left join lateral (select sum(amount_paise) as applied_paise from public.advance_allocations where advance_id = a.id) alloc on true
    where a.project_id = v_project_id and a.status <> 'CANCELLED';
  select coalesce(sum(amount_paise), 0) into v_settlement_available from public.payments
    where project_id = v_project_id and project_payment_type = 'SETTLEMENT'
      and invoice_id is null and reversed_at is null;
  if v_advance_available + v_settlement_available <> v_project.agreed_value_paise - v_prior_total then
    raise exception 'Unallocated advances and settlements do not match the final invoice';
  end if;

  v_result := public.create_invoice_with_issued_number_atomic(
    p_invoice, p_items, '[]'::jsonb, null, p_actor_id, p_idempotency_key);
  select * into v_invoice from public.invoices where id = (v_result->>'invoice_id')::uuid for update;
  if not found then raise exception 'Issued invoice could not be loaded'; end if;
  select email into v_actor_email from public.admin_profiles where id = p_actor_id;
  for v_advance in
    select a.id, a.received_paise - coalesce(alloc.applied_paise, 0) as available
    from public.advance_orders a
    left join lateral (select sum(amount_paise) as applied_paise from public.advance_allocations where advance_id = a.id) alloc on true
    where a.project_id = v_project_id and a.status <> 'CANCELLED'
    order by a.created_at, a.id
  loop
    if v_advance.available > 0 then
      v_to_apply := least(v_advance.available, v_invoice.balance_paise);
      if v_to_apply <= 0 then raise exception 'Final invoice allocation exceeded its balance'; end if;
      perform public.allocate_advance_to_invoice_atomic(v_advance.id, v_invoice.id, v_to_apply,
        v_actor_email, 'final-invoice:' || p_idempotency_key::text || ':advance:' || v_advance.id::text);
      select * into v_invoice from public.invoices where id = v_invoice.id for update;
    end if;
  end loop;
  for v_payment in select * from public.payments
    where project_id = v_project_id and project_payment_type = 'SETTLEMENT'
      and invoice_id is null and reversed_at is null
    order by payment_date, created_at, id for update
  loop
    if v_payment.amount_paise > v_invoice.balance_paise then raise exception 'Settlement exceeds final invoice balance'; end if;
    update public.payments set invoice_id = v_invoice.id, allocation_type = 'DIRECT_INVOICE'
      where id = v_payment.id;
    update public.invoices set paid_paise = paid_paise + v_payment.amount_paise,
      balance_paise = balance_paise - v_payment.amount_paise,
      status = case when balance_paise = v_payment.amount_paise then 'PAID' else 'PART_PAID' end,
      updated_at = timezone('utc', now()) where id = v_invoice.id;
    select * into v_invoice from public.invoices where id = v_invoice.id for update;
  end loop;
  if v_invoice.balance_paise <> 0 then raise exception 'Final invoice did not reconcile'; end if;
  insert into public.audit_logs(actor_id, actor_email, action, entity_type, entity_id, metadata)
  values (p_actor_id, coalesce(v_actor_email, 'authenticated administrator'),
    'RECONCILE_PROJECT_INVOICE', 'INVOICE', v_invoice.id::text,
    jsonb_build_object('project_id', v_project_id, 'prior_invoiced_paise', v_prior_total,
      'applied_advance_paise', v_advance_available, 'linked_settlement_paise', v_settlement_available));
  return v_result;
end $$;
revoke all on function public.create_project_reconciled_invoice_atomic(jsonb,jsonb,jsonb,uuid,uuid,uuid) from public, anon;
grant execute on function public.create_project_reconciled_invoice_atomic(jsonb,jsonb,jsonb,uuid,uuid,uuid) to authenticated;

create or replace function public.auto_issue_final_project_invoice_atomic(p_project_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_project public.projects%rowtype;
  v_invoice public.invoices%rowtype;
  v_payment public.payments%rowtype;
  v_advance record;
  v_company jsonb;
  v_customer jsonb;
  v_receipts bigint;
  v_prior_total bigint;
  v_uninvoiced bigint;
  v_apply bigint;
  v_issue_date date := timezone('Asia/Kolkata', now())::date;
  v_request_key uuid;
  v_invoice_id uuid;
  v_result jsonb;
  v_actor_email text;
  v_invoice_payload jsonb;
  v_items jsonb;
begin
  if not public.is_authorized_financial_caller() or auth.uid() is null then
    raise exception 'Financial administrator access required';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('project-payment:' || p_project_id::text, 0));
  select * into v_project from public.projects where id = p_project_id for update;
  if not found or v_project.agreed_value_paise <= 0 then return null; end if;
  if exists (select 1 from public.refunds r join public.invoices i on i.id = r.invoice_id
       where i.project_id = p_project_id and r.status = 'PROCESSED' and r.refund_mode <> 'CREDIT_NOTE')
     or exists (select 1 from public.invoices where project_id = p_project_id
       and status not in ('DRAFT','CANCELLED') and invoice_type in ('CREDIT','EMI')) then
    return null;
  end if;
  select coalesce(sum(p.amount_paise), 0) into v_receipts from public.payments p
    where p.reversed_at is null and
      (p.project_id = p_project_id
       or exists (select 1 from public.invoices i where i.id = p.invoice_id and i.project_id = p_project_id)
       or exists (select 1 from public.advance_instalments ai join public.advance_orders a on a.id = ai.advance_id
         where ai.payment_id = p.id and a.project_id = p_project_id));
  if v_receipts <> v_project.agreed_value_paise then return null; end if;
  select email into v_actor_email from public.admin_profiles where id = auth.uid();

  -- Apply earlier unassigned cash to issued invoices before computing the
  -- uninvoiced remainder. Each settlement remains the same payment row.
  for v_invoice in select * from public.invoices
    where project_id = p_project_id and status not in ('DRAFT','CANCELLED') and invoice_type <> 'ADVANCE_INVOICE'
    order by issue_date, id for update
  loop
    if v_invoice.balance_paise > 0 then
      for v_payment in select * from public.payments
        where project_id = p_project_id and project_payment_type = 'SETTLEMENT'
          and invoice_id is null and reversed_at is null
        order by payment_date, created_at, id for update
      loop
        if v_payment.amount_paise <= v_invoice.balance_paise then
          update public.payments set invoice_id = v_invoice.id, allocation_type = 'DIRECT_INVOICE'
            where id = v_payment.id;
          update public.invoices set paid_paise = paid_paise + v_payment.amount_paise,
            balance_paise = balance_paise - v_payment.amount_paise,
            status = case when balance_paise = v_payment.amount_paise then 'PAID' else 'PART_PAID' end,
            updated_at = timezone('utc', now()) where id = v_invoice.id;
          select * into v_invoice from public.invoices where id = v_invoice.id for update;
        end if;
      end loop;
      for v_advance in
        select a.id, a.received_paise - coalesce(alloc.applied_paise, 0) as available
        from public.advance_orders a
        left join lateral (select sum(amount_paise) as applied_paise from public.advance_allocations where advance_id = a.id) alloc on true
        where a.project_id = p_project_id and a.status <> 'CANCELLED'
        order by a.created_at, a.id
      loop
        v_apply := least(v_advance.available, v_invoice.balance_paise);
        if v_apply > 0 then
          perform public.allocate_advance_to_invoice_atomic(v_advance.id, v_invoice.id, v_apply,
            v_actor_email, 'auto-project:' || p_project_id::text || ':invoice:' || v_invoice.id::text || ':advance:' || v_advance.id::text);
          select * into v_invoice from public.invoices where id = v_invoice.id for update;
        end if;
      end loop;
      if v_invoice.balance_paise <> 0 then return null; end if;
    end if;
  end loop;
  select coalesce(sum(total_paise), 0) into v_prior_total from public.invoices
    where project_id = p_project_id and status not in ('DRAFT','CANCELLED') and invoice_type <> 'ADVANCE_INVOICE';
  v_uninvoiced := v_project.agreed_value_paise - v_prior_total;
  if v_uninvoiced < 0 then return null; end if;
  if v_uninvoiced = 0 then
    select id into v_invoice_id from public.invoices
      where project_id = p_project_id and status = 'PAID' and invoice_type <> 'ADVANCE_INVOICE'
      order by issue_date desc, id desc limit 1;
    return v_invoice_id;
  end if;

  select to_jsonb(s) into v_company from public.agency_settings s limit 1;
  select to_jsonb(c) into v_customer from public.customers c where c.id = v_project.customer_id;
  if v_company is null or v_customer is null then raise exception 'Invoice company or customer snapshot is unavailable'; end if;
  v_request_key := md5('phase6-auto-final:' || p_project_id::text)::uuid;
  v_invoice_payload := jsonb_build_object(
    'customer_id', v_project.customer_id, 'project_id', p_project_id,
    'business_division', v_project.business_division, 'invoice_type', 'TAX_INVOICE',
    'subtotal_paise', v_uninvoiced, 'discount_type', null, 'discount_value', 0,
    'discount_paise', 0, 'gst_enabled', false, 'gst_type', null, 'gst_rate_percent', 0,
    'cgst_paise', 0, 'sgst_paise', 0, 'igst_paise', 0, 'total_tax_paise', 0,
    'total_paise', v_uninvoiced, 'advance_applied_paise', 0, 'is_draft', false,
    'issue_date', v_issue_date, 'due_date', v_issue_date,
    'company_snapshot', jsonb_build_object(
      'documentFormatVersion', 'CENEXA_A4_RECTANGULAR_V1',
      'companyName', coalesce(v_company->>'company_name', v_company->>'agency_name', 'Cenexa Systems'),
      'legalName', coalesce(v_company->>'legal_name', v_company->>'company_name', v_company->>'agency_name'),
      'address', concat_ws(', ', v_company->>'address_line1', v_company->>'address_city', v_company->>'address_state', v_company->>'address_pincode'),
      'email', coalesce(v_company->>'billing_email', v_company->>'support_email', ''),
      'phone', coalesce(v_company->>'phone', ''), 'gstin', coalesce(v_company->>'gstin', ''),
      'bankAccountHolder', coalesce(v_company->>'bank_account_holder', ''),
      'bankName', coalesce(v_company->>'bank_name', ''),
      'accountNumber', coalesce(v_company->>'account_number', ''),
      'ifscCode', coalesce(v_company->>'ifsc_code', ''), 'upiId', coalesce(v_company->>'upi_id', '')),
    'customer_snapshot', jsonb_build_object(
      'code', coalesce(v_customer->>'code', ''), 'companyName', v_customer->>'company_name',
      'contactPerson', coalesce(v_customer->>'contact_person', ''),
      'phone', coalesce(v_customer->>'phone', ''), 'email', coalesce(v_customer->>'email', ''),
      'billingAddress', coalesce(v_customer->>'billing_address', ''),
      'gstin', coalesce(v_customer->>'gstin', '')),
    'notes', 'Final project invoice. Existing recorded payments are applied without additional collection.');
  v_items := jsonb_build_array(jsonb_build_object(
    'description', v_project.name, 'rate_paise', v_uninvoiced, 'quantity', 1,
    'amount_paise', v_uninvoiced, 'discount_type', 'NONE', 'discount_value', 0,
    'discount_paise', 0, 'billing_timeline', 'ONE_TIME'));
  v_result := public.create_project_reconciled_invoice_atomic(v_invoice_payload, v_items,
    '[]'::jsonb, null, auth.uid(), v_request_key);
  return (v_result->>'invoice_id')::uuid;
end $$;
revoke all on function public.auto_issue_final_project_invoice_atomic(uuid) from public, anon, authenticated;

create or replace function public.get_final_settlement_payment_ids(p_project_ids uuid[])
returns table(payment_id uuid) language sql stable security definer set search_path = public as $$
  with receipts as (
    select p.id, p.amount_paise, p.project_payment_type, p.payment_date, p.created_at,
      coalesce(p.project_id, i.project_id, advance_link.project_id) as project_id
    from public.payments p
    left join public.invoices i on i.id = p.invoice_id
    left join lateral (
      select a.project_id from public.advance_instalments ai
      join public.advance_orders a on a.id = ai.advance_id
      where ai.payment_id = p.id limit 1
    ) advance_link on true
    where p.reversed_at is null
  ), ranked as (
    select r.*, sum(r.amount_paise) over (partition by r.project_id) as gross_received,
      row_number() over (partition by r.project_id order by r.payment_date desc, r.created_at desc, r.id desc) as position
    from receipts r where r.project_id = any(p_project_ids)
  ), cash_refunds as (
    select i.project_id, sum(r.refund_amount_paise) as amount_paise
    from public.refunds r join public.invoices i on i.id = r.invoice_id
    where i.project_id = any(p_project_ids) and r.status = 'PROCESSED' and r.refund_mode <> 'CREDIT_NOTE'
    group by i.project_id
  )
  select ranked.id from ranked join public.projects pr on pr.id = ranked.project_id
    left join cash_refunds cr on cr.project_id = ranked.project_id
    where ranked.position = 1 and ranked.project_payment_type = 'SETTLEMENT'
      and ranked.gross_received - coalesce(cr.amount_paise, 0) = pr.agreed_value_paise
      and public.is_authorized_financial_caller();
$$;
revoke all on function public.get_final_settlement_payment_ids(uuid[]) from public, anon;
grant execute on function public.get_final_settlement_payment_ids(uuid[]) to authenticated;
revoke all on function public.record_project_payment_atomic(uuid,uuid,uuid,text,bigint,text,date,text,text) from public, anon;
grant execute on function public.record_project_payment_atomic(uuid,uuid,uuid,text,bigint,text,date,text,text) to authenticated;

create or replace function public.edit_payment_atomic(
  p_payment_id uuid, p_amount_paise bigint, p_payment_mode text,
  p_payment_date date, p_reference_note text, p_reason text
) returns void language plpgsql security definer set search_path = public as $$
declare
  v_payment public.payments%rowtype;
  v_invoice public.invoices%rowtype;
  v_advance public.advance_orders%rowtype;
  v_inst public.advance_instalments%rowtype;
  v_paid bigint;
  v_balance bigint;
  v_allocated bigint;
  v_project_value bigint;
  v_project_received bigint;
begin
  if not public.is_authorized_financial_caller() then raise exception 'Financial administrator access required'; end if;
  if p_amount_paise is null or p_amount_paise <= 0 then raise exception 'Amount must be positive'; end if;
  if p_payment_mode not in ('BANK_TRANSFER', 'CASH') or p_payment_date is null then raise exception 'Valid method and date are required'; end if;
  if length(btrim(coalesce(p_reason, ''))) < 12 then raise exception 'A correction reason of at least 12 characters is required'; end if;
  select * into v_payment from public.payments where id = p_payment_id for update;
  if not found or v_payment.reversed_at is not null then raise exception 'Active payment not found'; end if;
  if v_payment.allocation_type in ('CREDIT_INSTALLMENT', 'EMI_INSTALLMENT') then raise exception 'Scheduled credit or EMI receipts need their dedicated correction workflow'; end if;
  if v_payment.project_id is not null then
    perform pg_advisory_xact_lock(hashtextextended('project-payment:' || v_payment.project_id::text, 0));
    select agreed_value_paise into v_project_value from public.projects where id = v_payment.project_id for update;
    select coalesce(sum(amount_paise), 0) into v_project_received from public.payments
      where project_id = v_payment.project_id and reversed_at is null;
    v_project_received := v_project_received + coalesce((select sum(p.amount_paise) from public.payments p
      where p.project_id is null and p.reversed_at is null and
        (exists (select 1 from public.invoices i where i.id = p.invoice_id and i.project_id = v_payment.project_id)
         or exists (select 1 from public.advance_instalments ai join public.advance_orders a on a.id = ai.advance_id
           where ai.payment_id = p.id and a.project_id = v_payment.project_id))), 0);
    if v_project_value > 0 and v_project_received - v_payment.amount_paise + p_amount_paise > v_project_value then
      raise exception 'Correction exceeds project value';
    end if;
  end if;
  if v_payment.invoice_id is not null then
    select * into v_invoice from public.invoices where id = v_payment.invoice_id for update;
    if not found or v_invoice.status in ('DRAFT','CANCELLED','REFUNDED') then raise exception 'Linked invoice cannot be corrected'; end if;
    v_paid := v_invoice.paid_paise - v_payment.amount_paise + p_amount_paise;
    v_balance := v_invoice.total_paise - v_paid - coalesce(v_invoice.advance_applied_paise, 0);
    if v_paid < 0 or v_balance < 0 then raise exception 'Correction exceeds invoice balance'; end if;
    update public.invoices set paid_paise = v_paid, balance_paise = v_balance,
      status = case when v_balance = 0 then 'PAID' when v_paid > 0 or coalesce(advance_applied_paise, 0) > 0 then 'PART_PAID' else 'PENDING' end,
      updated_at = timezone('utc', now()) where id = v_invoice.id;
  end if;
  select * into v_inst from public.advance_instalments where payment_id = p_payment_id for update;
  if found then
    select * into v_advance from public.advance_orders where id = v_inst.advance_id for update;
    if not found or v_advance.status = 'CANCELLED' or v_advance.invoice_id is not null then
      raise exception 'Linked advance schedule needs its dedicated correction workflow';
    end if;
    select coalesce(sum(amount_paise), 0) into v_allocated from public.advance_allocations where advance_id = v_advance.id;
    v_paid := v_advance.received_paise - v_payment.amount_paise + p_amount_paise;
    if v_paid < v_allocated or v_paid > v_advance.total_order_value_paise then
      raise exception 'Correction conflicts with advance allocations or project value';
    end if;
    update public.advance_instalments set amount_paise = p_amount_paise,
      paid_date = p_payment_date, due_date = p_payment_date, payment_mode = p_payment_mode where id = v_inst.id;
    update public.advance_orders set received_paise = v_paid,
      balance_paise = total_order_value_paise - v_paid,
      status = case when v_paid = 0 then 'OPEN' when v_paid = total_order_value_paise then 'SETTLED' else 'PARTLY_PAID' end,
      updated_at = timezone('utc', now()) where id = v_advance.id;
  end if;
  update public.payments set amount_paise = p_amount_paise, payment_mode = p_payment_mode,
    payment_date = p_payment_date, reference_note = nullif(btrim(p_reference_note), '')
    where id = p_payment_id;
  insert into public.audit_logs(actor_id, actor_email, action, entity_type, entity_id, metadata)
  values (auth.uid(), coalesce((select email from public.admin_profiles where id = auth.uid()), 'authenticated administrator'),
    'EDIT_PAYMENT', 'PAYMENT', p_payment_id::text,
    jsonb_build_object('reason', btrim(p_reason), 'previous_amount_paise', v_payment.amount_paise,
      'new_amount_paise', p_amount_paise, 'previous_method', v_payment.payment_mode,
      'new_method', p_payment_mode, 'previous_date', v_payment.payment_date, 'new_date', p_payment_date));
  if v_payment.project_id is not null and v_project_value > 0
     and v_project_received - v_payment.amount_paise + p_amount_paise = v_project_value then
    begin
      perform public.auto_issue_final_project_invoice_atomic(v_payment.project_id);
    exception when others then
      insert into public.audit_logs(actor_id, actor_email, action, entity_type, entity_id, metadata)
      values (auth.uid(), coalesce((select email from public.admin_profiles where id = auth.uid()), 'authenticated administrator'),
        'AUTO_FINAL_INVOICE_PENDING', 'PROJECT', v_payment.project_id::text,
        jsonb_build_object('payment_id', p_payment_id, 'reason', sqlerrm));
    end;
  end if;
end $$;
revoke all on function public.edit_payment_atomic(uuid,bigint,text,date,text,text) from public, anon;
grant execute on function public.edit_payment_atomic(uuid,bigint,text,date,text,text) to authenticated;

create or replace function public.edit_expense_atomic(
  p_expense_id uuid, p_patch jsonb, p_reason text
) returns void language plpgsql security definer set search_path = public as $$
declare
  v_expense public.company_expenses%rowtype;
  v_project public.projects%rowtype;
  v_status text;
  v_amount bigint;
  v_division text;
  v_customer_id uuid;
  v_project_id uuid;
  v_web numeric;
  v_mkt numeric;
begin
  if not public.is_authorized_financial_caller() then raise exception 'Financial administrator access required'; end if;
  if length(btrim(coalesce(p_reason, ''))) < 12 then raise exception 'A correction reason of at least 12 characters is required'; end if;
  select * into v_expense from public.company_expenses where id = p_expense_id for update;
  if not found or v_expense.payment_status = 'REVERSED' then raise exception 'Active expense not found'; end if;
  if v_expense.is_recurring or v_expense.payment_status = 'PART_PAID' then
    raise exception 'Recurring or partially paid expenses require their dedicated correction workflow';
  end if;
  v_status := p_patch->>'payment_status';
  v_amount := (p_patch->>'amount_paise')::bigint;
  v_division := p_patch->>'business_division';
  v_customer_id := nullif(p_patch->>'customer_id', '')::uuid;
  v_project_id := nullif(p_patch->>'project_id', '')::uuid;
  v_web := coalesce((p_patch->>'shared_web_dev_percent')::numeric, 0);
  v_mkt := coalesce((p_patch->>'shared_digital_mkt_percent')::numeric, 0);
  if v_amount <= 0 or v_amount is null then raise exception 'Amount must be positive'; end if;
  if v_status not in ('PAID','INCURRED_UNPAID') or v_division not in ('WEB_DEV','DIGITAL_MKT','SHARED') then
    raise exception 'Invalid expense status or division';
  end if;
  if p_patch->>'payment_mode' not in ('BANK_TRANSFER','CASH') then raise exception 'Unsupported payment method'; end if;
  if v_division = 'SHARED' and (v_web < 0 or v_mkt < 0 or v_web + v_mkt <> 100) then
    raise exception 'Shared percentages must add to 100';
  end if;
  if v_customer_id is not null and not exists (select 1 from public.customers where id = v_customer_id) then
    raise exception 'Customer not found';
  end if;
  if v_project_id is not null then
    select * into v_project from public.projects where id = v_project_id;
    if not found or (v_customer_id is not null and v_project.customer_id <> v_customer_id) then
      raise exception 'Project does not belong to customer';
    end if;
    v_customer_id := v_project.customer_id;
  end if;
  update public.company_expenses set
    category = p_patch->>'category', business_division = v_division,
    vendor_name = btrim(p_patch->>'vendor_name'), amount_paise = v_amount,
    payment_mode = p_patch->>'payment_mode', payment_status = v_status,
    paid_paise = case when v_status = 'PAID' then v_amount else 0 end,
    expense_date = (p_patch->>'expense_date')::date,
    customer_id = v_customer_id, project_id = v_project_id,
    reference_number = nullif(btrim(p_patch->>'reference_number'), ''),
    shared_web_dev_percent = case when v_division = 'SHARED' then v_web else 0 end,
    shared_digital_mkt_percent = case when v_division = 'SHARED' then v_mkt else 0 end,
    receipt_path = coalesce(nullif(p_patch->>'receipt_path', ''), receipt_path),
    notes = nullif(btrim(p_patch->>'notes'), '')
    where id = p_expense_id;
  insert into public.audit_logs(actor_id, actor_email, action, entity_type, entity_id, metadata)
  values (auth.uid(), coalesce((select email from public.admin_profiles where id = auth.uid()), 'authenticated administrator'),
    'EDIT_EXPENSE', 'EXPENSE', p_expense_id::text,
    jsonb_build_object('reason', btrim(p_reason), 'previous_amount_paise', v_expense.amount_paise,
      'new_amount_paise', v_amount, 'previous_status', v_expense.payment_status, 'new_status', v_status,
      'previous_paid_paise', v_expense.paid_paise));
end $$;
revoke all on function public.edit_expense_atomic(uuid,jsonb,text) from public, anon;
grant execute on function public.edit_expense_atomic(uuid,jsonb,text) to authenticated;

create or replace function public.cancel_expense_atomic(p_expense_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare v_expense public.company_expenses%rowtype;
begin
  if not public.is_authorized_financial_caller() then raise exception 'Financial administrator access required'; end if;
  if length(btrim(coalesce(p_reason, ''))) < 12 then raise exception 'A correction reason of at least 12 characters is required'; end if;
  select * into v_expense from public.company_expenses where id = p_expense_id for update;
  if not found then raise exception 'Expense not found'; end if;
  if v_expense.payment_status = 'REVERSED' then return; end if;
  update public.company_expenses set payment_status = 'REVERSED' where id = p_expense_id;
  update public.recurring_expense_schedules set status = 'PAUSED', updated_at = timezone('utc', now())
    where expense_template_id = p_expense_id and status = 'ACTIVE';
  insert into public.audit_logs(actor_id, actor_email, action, entity_type, entity_id, metadata)
  values (auth.uid(), coalesce((select email from public.admin_profiles where id = auth.uid()), 'authenticated administrator'),
    'CANCEL_EXPENSE', 'EXPENSE', p_expense_id::text,
    jsonb_build_object('reason', btrim(p_reason), 'amount_paise', v_expense.amount_paise,
      'paid_paise', v_expense.paid_paise, 'previous_status', v_expense.payment_status,
      'preserved_expense_row', true));
end $$;
revoke all on function public.cancel_expense_atomic(uuid,text) from public, anon;
grant execute on function public.cancel_expense_atomic(uuid,text) to authenticated;

-- Retire new refunds without changing historical rows or their cash outflows.
create or replace function public.reject_new_refund()
returns trigger language plpgsql set search_path = public as $$
begin
  raise exception 'The active Refunds workflow is retired. Use an authorized accounting correction.';
end $$;
drop trigger if exists refunds_retired_insert_guard on public.refunds;
create trigger refunds_retired_insert_guard before insert on public.refunds
for each row execute function public.reject_new_refund();
do $$
declare v_function record;
begin
  for v_function in select p.oid::regprocedure as signature from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in
      ('process_refund_atomic', 'process_advance_refund_atomic',
       'process_refund_idempotent', 'process_advance_refund_idempotent') loop
    execute format('revoke all on function %s from authenticated, anon, public', v_function.signature);
  end loop;
end $$;
