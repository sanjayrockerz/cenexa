-- Fix enum/text RPC dispatch and preserve retry identity after automatic allocation.
-- Requests describe the original intent; later audited invoice linkage does not
-- change that intent. Historical payments and document snapshots are not rewritten.
set local lock_timeout='5s';
set local statement_timeout='90s';
create table if not exists public.project_payment_requests (
  idempotency_key text primary key,
  actor_admin_id uuid references public.admin_profiles(id) on delete restrict,
  request_hash text not null,
  payment_id uuid not null unique references public.payments(id) on delete restrict,
  created_at timestamptz not null default timezone('utc',now())
);
alter table public.project_payment_requests enable row level security;
revoke all on public.project_payment_requests from public,anon,authenticated;
create index if not exists idx_project_payment_requests_actor on public.project_payment_requests(actor_admin_id);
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
  v_request public.project_payment_requests%rowtype;
  v_request_hash text;
begin
  if not public.is_authorized_financial_caller() then raise exception 'Financial administrator access required'; end if;
  if p_idempotency_key is null or length(p_idempotency_key) < 8 then raise exception 'Request key is required'; end if;
  perform pg_advisory_xact_lock(hashtextextended('project-payment-request:' || p_idempotency_key, 0));
  perform pg_advisory_xact_lock(hashtextextended('project-payment:' || p_project_id::text, 0));
  v_request_hash := md5(jsonb_build_object('project_id',p_project_id,'customer_id',p_customer_id,
    'invoice_id',p_invoice_id,'payment_type',p_payment_type,'amount_paise',p_amount_paise,
    'payment_mode',p_payment_mode,'payment_date',p_payment_date,
    'reference_note',nullif(btrim(p_reference_note),''))::text);
  select * into v_request from public.project_payment_requests where idempotency_key=p_idempotency_key for update;
  if found then
    if v_request.actor_admin_id is distinct from auth.uid() or v_request.request_hash <> v_request_hash then
      raise exception 'Request key is bound to different payment details or administrator';
    end if;
    if not exists(select 1 from public.payments where id=v_request.payment_id and reversed_at is null) then
      raise exception 'Previously recorded payment is reversed or unavailable';
    end if;
    return v_request.payment_id;
  end if;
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
    insert into public.project_payment_requests(idempotency_key,actor_admin_id,request_hash,payment_id)
      values(p_idempotency_key,auth.uid(),v_request_hash,v_existing_payment.id);
    return v_existing_payment.id;
  end if;
  select * into v_project from public.projects where id = p_project_id for update;
  if not found or v_project.customer_id is distinct from p_customer_id then raise exception 'Project does not belong to customer'; end if;
  if v_project.status = 'CANCELLED' then raise exception 'Cannot collect for a cancelled project'; end if;
  if v_project.agreed_value_paise <= 0 then raise exception 'Set a positive project value before recording a project payment'; end if;
  if p_payment_type is null or p_payment_type not in ('ADVANCE', 'SETTLEMENT') then raise exception 'Choose Advance or Settlement'; end if;
  if p_amount_paise is null or p_amount_paise <= 0 then raise exception 'Amount must be positive'; end if;
  if p_payment_mode is null or p_payment_mode not in ('BANK_TRANSFER', 'CASH') then raise exception 'Unsupported payment method'; end if;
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
  v_payment_id := public.record_payment_atomic(p_invoice_id, p_customer_id, v_project.business_division::text,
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
  insert into public.project_payment_requests(idempotency_key,actor_admin_id,request_hash,payment_id)
    values(p_idempotency_key,auth.uid(),v_request_hash,v_payment_id);
  return v_payment_id;
end $$;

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
     or v_project.business_division::text is distinct from p_invoice->>'business_division' then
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
revoke all on function public.record_project_payment_atomic(uuid,uuid,uuid,text,bigint,text,date,text,text) from public,anon;
grant execute on function public.record_project_payment_atomic(uuid,uuid,uuid,text,bigint,text,date,text,text) to authenticated;
revoke all on function public.create_project_reconciled_invoice_atomic(jsonb,jsonb,jsonb,uuid,uuid,uuid) from public,anon;
grant execute on function public.create_project_reconciled_invoice_atomic(jsonb,jsonb,jsonb,uuid,uuid,uuid) to authenticated;
notify pgrst,'reload schema';
