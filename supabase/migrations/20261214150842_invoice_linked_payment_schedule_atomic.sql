-- Invoice-linked payment schedules. The issued invoice remains the sole
-- receivable; advances and EMI rows are schedule slices of that invoice.

alter table public.advance_orders
  add column if not exists schedule_source text not null default 'STANDALONE';
alter table public.advance_orders
  drop constraint if exists advance_orders_schedule_source_check;
alter table public.advance_orders
  add constraint advance_orders_schedule_source_check
  check (schedule_source in ('STANDALONE', 'INVOICE_PAYMENT_PLAN'));

alter table public.emi_plans
  add column if not exists schedule_source text not null default 'STANDALONE';
alter table public.emi_plans
  drop constraint if exists emi_plans_schedule_source_check;
alter table public.emi_plans
  add constraint emi_plans_schedule_source_check
  check (schedule_source in ('STANDALONE', 'INVOICE_PAYMENT_PLAN'));

alter table public.emi_instalments
  add column if not exists payment_id uuid references public.payments(id) on delete set null;
create unique index if not exists emi_instalments_payment_id_unique
  on public.emi_instalments(payment_id) where payment_id is not null;
create unique index if not exists invoice_payment_plan_emi_invoice_unique
  on public.emi_plans(invoice_id)
  where schedule_source = 'INVOICE_PAYMENT_PLAN' and invoice_id is not null;
create index if not exists invoice_payment_plan_advance_invoice_idx
  on public.advance_orders(invoice_id)
  where schedule_source = 'INVOICE_PAYMENT_PLAN' and invoice_id is not null;

create table if not exists public.invoice_payment_schedule_requests (
  actor_admin_id uuid not null references public.admin_profiles(id) on delete restrict,
  idempotency_key uuid not null,
  request_hash text not null,
  invoice_id uuid not null references public.invoices(id) on delete restrict,
  advance_order_id uuid references public.advance_orders(id) on delete restrict,
  emi_plan_id uuid references public.emi_plans(id) on delete restrict,
  created_at timestamptz not null default timezone('utc', now()),
  primary key (actor_admin_id, idempotency_key)
);
alter table public.invoice_payment_schedule_requests enable row level security;
revoke all on public.invoice_payment_schedule_requests from public, anon, authenticated;

create table if not exists public.invoice_schedule_payment_requests (
  actor_admin_id uuid not null references public.admin_profiles(id) on delete restrict,
  idempotency_key uuid not null,
  request_hash text not null,
  payment_id uuid not null references public.payments(id) on delete restrict,
  created_at timestamptz not null default timezone('utc', now()),
  primary key (actor_admin_id, idempotency_key)
);
alter table public.invoice_schedule_payment_requests enable row level security;
revoke all on public.invoice_schedule_payment_requests from public, anon, authenticated;

create or replace function public.create_invoice_with_payment_schedule_atomic(
  p_invoice jsonb,
  p_items jsonb,
  p_schedule jsonb,
  p_actor_id uuid,
  p_idempotency_key uuid
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_request public.invoice_payment_schedule_requests%rowtype;
  v_invoice_result jsonb;
  v_invoice public.invoices%rowtype;
  v_invoice_number text;
  v_invoice_id uuid;
  v_advance_id uuid;
  v_emi_id uuid;
  v_advance_result jsonb;
  v_emi_result jsonb;
  v_arrangement text;
  v_advance bigint;
  v_instalment_total bigint := 0;
  v_instalment_count integer := 0;
  v_inst jsonb;
  v_instalment_id uuid;
  v_instalment_number integer := 0;
  v_previous_due date;
  v_first_due date;
  v_schedule_date date;
  v_due_ids uuid[];
  v_plan_key uuid;
  v_advance_key uuid;
  v_request_hash text;
  v_result jsonb;
  v_advance_date date;
  v_advance_payment_id uuid;
  v_advance_payment_key uuid;
  v_mode text;
  v_paid_date date;
  v_reference text;
  v_actor_email text;
begin
  if not public.is_active_admin() or p_actor_id is distinct from auth.uid() then
    raise exception 'Administrator access required';
  end if;
  if p_idempotency_key is null then raise exception 'Invoice schedule request key is required'; end if;
  if jsonb_typeof(p_invoice) <> 'object' or jsonb_typeof(p_schedule) <> 'object' then
    raise exception 'Invoice and payment schedule details are required';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_actor_id::text || ':' || p_idempotency_key::text, 0));
  v_request_hash := md5(jsonb_build_object('invoice', p_invoice, 'items', p_items, 'schedule', p_schedule)::text);
  select * into v_request from public.invoice_payment_schedule_requests
    where actor_admin_id = p_actor_id and idempotency_key = p_idempotency_key for update;
  if found then
    if v_request.request_hash <> v_request_hash then
      raise exception 'This invoice request key is already bound to different invoice or schedule details';
    end if;
    select invoice_number into v_invoice_number from public.invoices where id = v_request.invoice_id;
    return jsonb_build_object('invoice_id', v_request.invoice_id, 'invoice_number', v_invoice_number,
      'advance_id', v_request.advance_order_id, 'emi_plan_id', v_request.emi_plan_id, 'replayed', true);
  end if;

  if exists (select 1 from public.invoice_creation_requests
      where actor_admin_id = p_actor_id and idempotency_key = p_idempotency_key) then
    raise exception 'This request key has already been used for an invoice without a payment schedule';
  end if;

  v_arrangement := p_schedule->>'arrangement';
  v_advance := coalesce(nullif(p_schedule->>'advance_amount_paise','')::bigint, 0);
  if v_arrangement is null or v_arrangement not in ('FULL', 'PARTIAL', 'INSTALMENTS') then raise exception 'Payment arrangement is invalid'; end if;
  if v_advance < 0 then raise exception 'Expected advance cannot be negative'; end if;

  -- Issue the original invoice first, using the existing year-scoped numberer.
  -- Any later exception rolls this call back with the schedule in the same DB transaction.
  v_invoice_result := public.create_invoice_with_issued_number_atomic(
    p_invoice, p_items, '[]'::jsonb, null, p_actor_id, p_idempotency_key
  );
  v_invoice_id := nullif(v_invoice_result->>'invoice_id','')::uuid;
  select * into v_invoice from public.invoices where id = v_invoice_id for update;
  if v_invoice_id is null or not found then raise exception 'Issued invoice could not be loaded'; end if;
  if v_invoice.status = 'DRAFT' then raise exception 'A draft invoice cannot create a payment schedule'; end if;

  if v_arrangement = 'FULL' then
    if v_advance <> 0 or jsonb_array_length(coalesce(p_schedule->'instalments','[]'::jsonb)) <> 0 then
      raise exception 'Full payment does not accept an advance or instalment schedule';
    end if;
  elsif v_arrangement = 'PARTIAL' then
    if v_advance <= 0 or v_advance >= v_invoice.total_paise then
      raise exception 'Partial payment requires an expected advance below the invoice total';
    end if;
    if jsonb_array_length(coalesce(p_schedule->'instalments','[]'::jsonb)) <> 0 then
      raise exception 'Partial payment does not accept an EMI schedule';
    end if;
  else
    if v_advance >= v_invoice.total_paise then raise exception 'Expected advance must be less than the invoice total'; end if;
    if jsonb_typeof(p_schedule->'instalments') <> 'array' then raise exception 'Instalment schedule is required'; end if;
    v_instalment_count := jsonb_array_length(p_schedule->'instalments');
    if v_instalment_count < 2 or v_instalment_count > 36 then raise exception 'Choose between 2 and 36 instalments'; end if;
    for v_inst in select value from jsonb_array_elements(p_schedule->'instalments') loop
      if coalesce(v_inst->>'amount_paise','') !~ '^[0-9]+$' or (v_inst->>'amount_paise')::bigint <= 0 then
        raise exception 'Each instalment amount must be a positive whole-paise amount';
      end if;
      if coalesce(v_inst->>'due_date','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then raise exception 'An instalment due date is invalid'; end if;
      v_schedule_date := (v_inst->>'due_date')::date;
      if v_schedule_date < v_invoice.issue_date or (v_previous_due is not null and v_schedule_date <= v_previous_due) then
        raise exception 'Instalment due dates must be on or after the invoice date and in increasing order';
      end if;
      v_previous_due := v_schedule_date;
      if v_first_due is null then v_first_due := v_schedule_date; end if;
      v_instalment_total := v_instalment_total + (v_inst->>'amount_paise')::bigint;
    end loop;
    if v_instalment_total <> v_invoice.total_paise - v_advance then
      raise exception 'Instalment schedule must exactly equal the invoice balance after expected advance';
    end if;
  end if;

  if v_advance > 0 then
    if coalesce(p_schedule->>'advance_due_date','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
      raise exception 'Initial advance due date is invalid';
    end if;
    v_advance_date := (p_schedule->>'advance_due_date')::date;
    if v_advance_date < v_invoice.issue_date then raise exception 'Initial advance due date cannot precede the invoice date'; end if;
    if v_arrangement = 'INSTALMENTS' and v_first_due <= v_advance_date then
      raise exception 'The first instalment must be due after the initial advance';
    end if;
    v_advance_key := md5(p_idempotency_key::text || ':invoice-advance')::uuid;
    v_advance_result := public.create_advance_order_atomic(
      jsonb_build_object(
        'customer_id', v_invoice.customer_id,
        'invoice_id', v_invoice.id,
        'project_id', v_invoice.project_id,
        'agreement_id', v_invoice.agreement_id,
        'business_division', v_invoice.business_division,
        'total_order_value_paise', v_advance,
        'notes', 'Initial payment schedule for ' || v_invoice.invoice_number
      ),
      jsonb_build_array(jsonb_build_object(
        'instalment_number', 1, 'amount_paise', v_advance,
        'due_date', v_advance_date, 'status', 'PENDING'
      )),
      p_actor_id, v_advance_key
    );
    v_advance_id := nullif(v_advance_result->>'advance_id','')::uuid;
    if v_advance_id is null then raise exception 'Initial advance schedule could not be created'; end if;
    update public.advance_orders set schedule_source = 'INVOICE_PAYMENT_PLAN' where id = v_advance_id;
  end if;

  if v_arrangement = 'INSTALMENTS' then
    v_plan_key := md5(p_idempotency_key::text || ':invoice-emi')::uuid;
    v_emi_result := public.create_emi_plan_atomic(
      jsonb_build_object(
        'customer_id', v_invoice.customer_id,
        'invoice_id', v_invoice.id,
        'business_division', v_invoice.business_division,
        'total_principal_paise', v_invoice.total_paise,
        'down_payment_paise', v_advance,
        'charge_type', null,
        'charge_value', 0,
        'duration_months', v_instalment_count,
        'start_date', v_first_due
      ),
      p_actor_id, v_plan_key
    );
    v_emi_id := nullif(v_emi_result->>'emi_plan_id','')::uuid;
    if v_emi_id is null then raise exception 'Instalment plan could not be created'; end if;
    update public.emi_plans set schedule_source = 'INVOICE_PAYMENT_PLAN' where id = v_emi_id;
    select array_agg(id order by instalment_number) into v_due_ids from public.emi_instalments where emi_id = v_emi_id;
    if coalesce(array_length(v_due_ids,1),0) <> v_instalment_count then raise exception 'Instalment plan could not be reconciled'; end if;
    v_instalment_number := 0;
    for v_inst in select value from jsonb_array_elements(p_schedule->'instalments') loop
      v_instalment_number := v_instalment_number + 1;
      update public.emi_instalments
         set amount_paise = (v_inst->>'amount_paise')::bigint,
             due_date = (v_inst->>'due_date')::date
       where id = v_due_ids[v_instalment_number] and emi_id = v_emi_id and status = 'PENDING';
      if not found then raise exception 'Instalment schedule changed during creation'; end if;
    end loop;
  end if;

  if coalesce((p_schedule->>'advance_received')::boolean,false) then
    if v_advance_id is null then raise exception 'An expected advance is required before recording its receipt'; end if;
    v_mode := p_schedule->>'advance_payment_mode';
    if v_mode is null or v_mode not in ('BANK_TRANSFER','CASH') then raise exception 'Choose Bank Transfer / UPI or Cash for the received advance'; end if;
    if coalesce(p_schedule->>'advance_payment_date','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then raise exception 'Actual advance payment date is invalid'; end if;
    v_paid_date := (p_schedule->>'advance_payment_date')::date;
    v_reference := nullif(btrim(p_schedule->>'advance_payment_reference'),'');
    v_advance_payment_key := md5(p_idempotency_key::text || ':initial-advance-payment')::uuid;
    perform set_config('cenexa.invoice_schedule_authorized', txid_current()::text, true);
    v_advance_payment_id := public.record_payment_atomic(
      v_invoice.id, null, null, v_advance, v_mode, v_paid_date,
      coalesce(v_reference, 'Initial advance for ' || v_invoice.invoice_number),
      'ADVANCE_DEPOSIT', 'invoice-schedule:' || v_advance_payment_key::text
    );
    update public.advance_instalments
       set status = 'PAID', paid_date = v_paid_date, payment_mode = v_mode, payment_id = v_advance_payment_id
     where advance_id = v_advance_id and instalment_number = 1 and status = 'PENDING';
    if not found then raise exception 'Initial advance receipt could not be linked to its schedule'; end if;
    update public.advance_orders
       set received_paise = v_advance, balance_paise = 0, status = 'SETTLED', next_due_date = null,
           updated_at = timezone('utc', now())
     where id = v_advance_id and schedule_source = 'INVOICE_PAYMENT_PLAN';
  end if;

  insert into public.invoice_payment_schedule_requests(actor_admin_id,idempotency_key,request_hash,invoice_id,advance_order_id,emi_plan_id)
    values(p_actor_id,p_idempotency_key,v_request_hash,v_invoice.id,v_advance_id,v_emi_id);
  select email into v_actor_email from public.admin_profiles where id = p_actor_id;
  insert into public.audit_logs(actor_id,actor_email,action,entity_type,entity_id,metadata)
    values(p_actor_id,coalesce(v_actor_email,'authenticated administrator'),'CREATE_INVOICE_PAYMENT_SCHEDULE',
      'INVOICE',v_invoice.id::text,jsonb_build_object('invoice_number',v_invoice.invoice_number,
        'arrangement',v_arrangement,'expected_advance_paise',v_advance,
        'advance_order_id',v_advance_id,'emi_plan_id',v_emi_id,
        'instalment_count',v_instalment_count,'schedule_total_paise',v_instalment_total,
        'initial_advance_received',coalesce((p_schedule->>'advance_received')::boolean,false),
        'idempotency_key',p_idempotency_key));
  return jsonb_build_object('invoice_id',v_invoice.id,'invoice_number',v_invoice.invoice_number,
    'advance_id',v_advance_id,'emi_plan_id',v_emi_id,'replayed',false);
end;
$$;
revoke all on function public.create_invoice_with_payment_schedule_atomic(jsonb,jsonb,jsonb,uuid,uuid) from public, anon;
grant execute on function public.create_invoice_with_payment_schedule_atomic(jsonb,jsonb,jsonb,uuid,uuid) to authenticated;

create or replace function public.record_invoice_schedule_payment_atomic(
  p_schedule_type text,
  p_parent_id uuid,
  p_instalment_id uuid,
  p_amount_paise bigint,
  p_payment_mode text,
  p_payment_date date,
  p_reference_note text,
  p_actor_id uuid,
  p_idempotency_key uuid
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_invoice_id uuid;
  v_invoice public.invoices%rowtype;
  v_advance public.advance_orders%rowtype;
  v_advance_inst public.advance_instalments%rowtype;
  v_emi public.emi_plans%rowtype;
  v_emi_inst public.emi_instalments%rowtype;
  v_payment_id uuid;
  v_existing public.invoice_schedule_payment_requests%rowtype;
  v_hash text;
  v_payment_key text;
  v_allocation text;
  v_received bigint;
  v_balance bigint;
  v_actor_email text;
begin
  if not public.is_active_admin() or p_actor_id is distinct from auth.uid() then
    raise exception 'Administrator access required';
  end if;
  if p_idempotency_key is null then raise exception 'Payment request key is required'; end if;
  if p_amount_paise is null or p_amount_paise <= 0 then raise exception 'Payment amount must be positive'; end if;
  if p_payment_mode is null or p_payment_mode not in ('BANK_TRANSFER','CASH') then raise exception 'Choose Bank Transfer / UPI or Cash'; end if;
  if p_schedule_type is null or p_schedule_type not in ('ADVANCE','EMI') then raise exception 'Payment schedule type is invalid'; end if;
  if p_payment_date is null then raise exception 'Payment date is required'; end if;

  perform pg_advisory_xact_lock(hashtextextended(p_actor_id::text || ':' || p_idempotency_key::text || ':schedule-payment', 0));
  v_hash := md5(jsonb_build_object('schedule_type',p_schedule_type,'parent_id',p_parent_id,
    'instalment_id',p_instalment_id,'amount_paise',p_amount_paise,'payment_mode',p_payment_mode,
    'payment_date',p_payment_date,'reference_note',nullif(btrim(p_reference_note),''))::text);
  select * into v_existing from public.invoice_schedule_payment_requests
    where actor_admin_id=p_actor_id and idempotency_key=p_idempotency_key for update;
  if found then
    if v_existing.request_hash <> v_hash then raise exception 'This payment request key is already bound to different payment details'; end if;
    return v_existing.payment_id;
  end if;

  if p_schedule_type = 'ADVANCE' then
    select * into v_advance from public.advance_orders where id=p_parent_id for update;
    if not found or v_advance.schedule_source <> 'INVOICE_PAYMENT_PLAN' or v_advance.invoice_id is null then
      raise exception 'Invoice-linked advance schedule not found';
    end if;
    select * into v_advance_inst from public.advance_instalments where id=p_instalment_id and advance_id=p_parent_id for update;
    if not found or v_advance_inst.status='PAID' then raise exception 'Initial advance is already settled or unavailable'; end if;
    if p_amount_paise <> v_advance_inst.amount_paise then raise exception 'Record the full scheduled advance amount'; end if;
    v_invoice_id := v_advance.invoice_id;
    v_allocation := 'ADVANCE_DEPOSIT';
  else
    select * into v_emi from public.emi_plans where id=p_parent_id for update;
    if not found or v_emi.schedule_source <> 'INVOICE_PAYMENT_PLAN' or v_emi.invoice_id is null then
      raise exception 'Invoice-linked instalment plan not found';
    end if;
    select * into v_emi_inst from public.emi_instalments where id=p_instalment_id and emi_id=p_parent_id for update;
    if not found or v_emi_inst.status='PAID' then raise exception 'Instalment is already settled or unavailable'; end if;
    if p_amount_paise <> v_emi_inst.amount_paise then raise exception 'Record the full scheduled instalment amount'; end if;
    v_invoice_id := v_emi.invoice_id;
    v_allocation := 'EMI_INSTALLMENT';
  end if;

  select * into v_invoice from public.invoices where id=v_invoice_id for update;
  if not found or v_invoice.status in ('DRAFT','CANCELLED','REFUNDED') then raise exception 'Linked invoice cannot accept a payment'; end if;
  v_payment_key := 'invoice-schedule:' || p_idempotency_key::text;
  select id into v_payment_id from public.payments where idempotency_key=v_payment_key;
  if v_payment_id is not null then
    if not exists(select 1 from public.payments where id=v_payment_id and invoice_id=v_invoice_id
        and amount_paise=p_amount_paise and payment_mode=p_payment_mode and allocation_type=v_allocation) then
      raise exception 'The stored payment does not match this scheduled collection request';
    end if;
  else
    perform set_config('cenexa.invoice_schedule_authorized', txid_current()::text, true);
    v_payment_id := public.record_payment_atomic(v_invoice_id,null,null,p_amount_paise,p_payment_mode,
      p_payment_date,nullif(btrim(p_reference_note),''),v_allocation,v_payment_key);
  end if;

  if p_schedule_type = 'ADVANCE' then
    update public.advance_instalments set status='PAID',paid_date=p_payment_date,payment_mode=p_payment_mode,payment_id=v_payment_id
      where id=p_instalment_id and advance_id=p_parent_id and status<>'PAID';
    if not found then raise exception 'Advance receipt was recorded but could not be linked to the scheduled payment'; end if;
    v_received := v_advance.received_paise + p_amount_paise;
    if v_received > v_advance.total_order_value_paise then raise exception 'Advance receipt exceeds the scheduled order value'; end if;
    v_balance := v_advance.total_order_value_paise-v_received;
    update public.advance_orders set received_paise=v_received,balance_paise=v_balance,
      status=case when v_balance=0 then 'SETTLED' else 'PARTLY_PAID' end,
      next_due_date=(select min(due_date) from public.advance_instalments where advance_id=p_parent_id and status<>'PAID'),
      updated_at=timezone('utc',now()) where id=p_parent_id;
  else
    update public.emi_instalments set status='PAID',paid_date=p_payment_date,payment_id=v_payment_id
      where id=p_instalment_id and emi_id=p_parent_id and status<>'PAID';
    if not found then raise exception 'Instalment receipt was recorded but could not be linked to the scheduled payment'; end if;
    if not exists(select 1 from public.emi_instalments where emi_id=p_parent_id and status<>'PAID') then
      update public.emi_plans set status='COMPLETED' where id=p_parent_id;
    end if;
  end if;

  insert into public.invoice_schedule_payment_requests(actor_admin_id,idempotency_key,request_hash,payment_id)
    values(p_actor_id,p_idempotency_key,v_hash,v_payment_id);
  select email into v_actor_email from public.admin_profiles where id=p_actor_id;
  insert into public.audit_logs(actor_id,actor_email,action,entity_type,entity_id,metadata)
    values(p_actor_id,coalesce(v_actor_email,'authenticated administrator'),'RECORD_INVOICE_SCHEDULE_PAYMENT',
      case when p_schedule_type='ADVANCE' then 'ADVANCE_ORDER' else 'EMI_PLAN' end,p_parent_id::text,
      jsonb_build_object('invoice_id',v_invoice_id,'instalment_id',p_instalment_id,'payment_id',v_payment_id,
        'amount_paise',p_amount_paise,'payment_mode',p_payment_mode,'payment_date',p_payment_date,
        'idempotency_key',p_idempotency_key));
  return v_payment_id;
end;
$$;
revoke all on function public.record_invoice_schedule_payment_atomic(text,uuid,uuid,bigint,text,date,text,uuid,uuid) from public, anon;
grant execute on function public.record_invoice_schedule_payment_atomic(text,uuid,uuid,bigint,text,date,text,uuid,uuid) to authenticated;

-- Prevent invoice payments from bypassing the linked schedule. The only
-- callers that mark this transaction as schedule-authorized are the two
-- atomic schedule RPCs above; generic invoice payment attempts are rejected.
create or replace function public.guard_invoice_payment_schedule()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.invoice_id is not null and (
    exists (select 1 from public.advance_orders a
      where a.invoice_id = new.invoice_id and a.schedule_source = 'INVOICE_PAYMENT_PLAN')
    or exists (select 1 from public.emi_plans e
      where e.invoice_id = new.invoice_id and e.schedule_source = 'INVOICE_PAYMENT_PLAN')
  ) and current_setting('cenexa.invoice_schedule_authorized', true) is distinct from txid_current()::text then
    raise exception 'This invoice has a payment schedule. Record the receipt from its scheduled advance or instalment.';
  end if;
  return new;
end;
$$;

drop trigger if exists payments_require_invoice_schedule on public.payments;
create trigger payments_require_invoice_schedule
  before insert on public.payments
  for each row execute function public.guard_invoice_payment_schedule();
