-- P1: retry-safe refund/EMI creation and transactional project mutations.
-- This is additive and leaves issued financial/history rows unchanged.

create table if not exists public.refund_request_keys (
  actor_admin_id uuid not null references public.admin_profiles(id) on delete restrict,
  idempotency_key uuid not null,
  operation text not null check (operation in ('INVOICE_REFUND', 'ADVANCE_REFUND')),
  request_hash text not null,
  refund_id uuid not null references public.refunds(id) on delete restrict,
  created_at timestamptz not null default timezone('utc'::text, now()),
  primary key (actor_admin_id, idempotency_key)
);
alter table public.refund_request_keys enable row level security;
revoke all on public.refund_request_keys from public, anon, authenticated;

create or replace function public.process_refund_idempotent(
  p_invoice_id uuid,
  p_amount_paise bigint,
  p_refund_mode text,
  p_reason text,
  p_payment_id uuid,
  p_actor_id uuid,
  p_idempotency_key uuid
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_request public.refund_request_keys%rowtype;
  v_hash text;
  v_refund_id uuid;
  v_actor_email text;
begin
  if not public.is_authorized_financial_caller() or p_actor_id is distinct from auth.uid() then
    raise exception 'Financial administrator access required';
  end if;
  if p_idempotency_key is null then raise exception 'Refund request key is required'; end if;
  if p_reason is null or length(btrim(p_reason)) < 3 then raise exception 'Refund reason is required'; end if;
  if p_amount_paise is null or p_amount_paise <= 0 then raise exception 'Refund amount must be positive'; end if;
  if exists(select 1 from public.invoices where id=p_invoice_id and invoice_type='EMI') then
    raise exception 'EMI instalment refunds require the audited EMI adjustment workflow';
  end if;

  v_hash := md5(jsonb_build_object(
    'invoice_id', p_invoice_id, 'amount_paise', p_amount_paise,
    'refund_mode', p_refund_mode, 'reason', btrim(p_reason), 'payment_id', p_payment_id
  )::text);
  perform pg_advisory_xact_lock(hashtextextended(p_actor_id::text || ':' || p_idempotency_key::text, 0));
  select * into v_request from public.refund_request_keys
    where actor_admin_id = p_actor_id and idempotency_key = p_idempotency_key for update;
  if found then
    if v_request.operation <> 'INVOICE_REFUND' or v_request.request_hash <> v_hash then
      raise exception 'This refund request key is already bound to different details';
    end if;
    return jsonb_build_object('refund_id', v_request.refund_id, 'replayed', true);
  end if;

  v_refund_id := public.process_refund_atomic(
    p_invoice_id, p_amount_paise, p_refund_mode, btrim(p_reason), p_payment_id
  );
  if v_refund_id is null then raise exception 'Refund transaction returned no record'; end if;
  insert into public.refund_request_keys(actor_admin_id, idempotency_key, operation, request_hash, refund_id)
    values (p_actor_id, p_idempotency_key, 'INVOICE_REFUND', v_hash, v_refund_id);
  select email into v_actor_email from public.admin_profiles where id = p_actor_id;
  insert into public.audit_logs(actor_id, actor_email, action, entity_type, entity_id, metadata)
    values (p_actor_id, coalesce(v_actor_email, 'authenticated administrator'), 'PROCESS_REFUND',
      'REFUND', v_refund_id::text, jsonb_build_object('amount_paise',p_amount_paise,
        'refund_mode',p_refund_mode,'payment_id',p_payment_id,'idempotency_key',p_idempotency_key));
  return jsonb_build_object('refund_id', v_refund_id, 'replayed', false);
end;
$$;
revoke all on function public.process_refund_idempotent(uuid,bigint,text,text,uuid,uuid,uuid) from public, anon;
grant execute on function public.process_refund_idempotent(uuid,bigint,text,text,uuid,uuid,uuid) to authenticated;

create or replace function public.process_advance_refund_idempotent(
  p_advance_id uuid,
  p_amount_paise bigint,
  p_refund_mode text,
  p_reason text,
  p_actor_id uuid,
  p_idempotency_key uuid
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_request public.refund_request_keys%rowtype;
  v_hash text;
  v_refund_id uuid;
  v_actor_email text;
begin
  if not public.is_authorized_financial_caller() or p_actor_id is distinct from auth.uid() then
    raise exception 'Financial administrator access required';
  end if;
  if p_idempotency_key is null then raise exception 'Refund request key is required'; end if;
  if p_reason is null or length(btrim(p_reason)) < 3 then raise exception 'Refund reason is required'; end if;
  if p_amount_paise is null or p_amount_paise <= 0 then raise exception 'Refund amount must be positive'; end if;

  v_hash := md5(jsonb_build_object(
    'advance_id', p_advance_id, 'amount_paise', p_amount_paise,
    'refund_mode', p_refund_mode, 'reason', btrim(p_reason)
  )::text);
  perform pg_advisory_xact_lock(hashtextextended(p_actor_id::text || ':' || p_idempotency_key::text, 0));
  select * into v_request from public.refund_request_keys
    where actor_admin_id = p_actor_id and idempotency_key = p_idempotency_key for update;
  if found then
    if v_request.operation <> 'ADVANCE_REFUND' or v_request.request_hash <> v_hash then
      raise exception 'This refund request key is already bound to different details';
    end if;
    return jsonb_build_object('refund_id', v_request.refund_id, 'replayed', true);
  end if;

  v_refund_id := public.process_advance_refund_atomic(
    p_advance_id, p_amount_paise, p_refund_mode, btrim(p_reason)
  );
  if v_refund_id is null then raise exception 'Advance refund transaction returned no record'; end if;
  insert into public.refund_request_keys(actor_admin_id, idempotency_key, operation, request_hash, refund_id)
    values (p_actor_id, p_idempotency_key, 'ADVANCE_REFUND', v_hash, v_refund_id);
  select email into v_actor_email from public.admin_profiles where id = p_actor_id;
  insert into public.audit_logs(actor_id, actor_email, action, entity_type, entity_id, metadata)
    values (p_actor_id, coalesce(v_actor_email, 'authenticated administrator'), 'PROCESS_ADVANCE_REFUND',
      'REFUND', v_refund_id::text, jsonb_build_object('advance_id',p_advance_id,
        'amount_paise',p_amount_paise,'idempotency_key',p_idempotency_key));
  return jsonb_build_object('refund_id', v_refund_id, 'replayed', false);
end;
$$;
revoke all on function public.process_advance_refund_idempotent(uuid,bigint,text,text,uuid,uuid) from public, anon;
grant execute on function public.process_advance_refund_idempotent(uuid,bigint,text,text,uuid,uuid) to authenticated;

create table if not exists public.emi_creation_requests (
  actor_admin_id uuid not null references public.admin_profiles(id) on delete restrict,
  idempotency_key uuid not null,
  request_hash text not null,
  emi_plan_id uuid not null unique references public.emi_plans(id) on delete restrict,
  created_at timestamptz not null default timezone('utc'::text, now()),
  primary key (actor_admin_id, idempotency_key)
);
alter table public.emi_creation_requests enable row level security;
revoke all on public.emi_creation_requests from public, anon, authenticated;

create or replace function public.create_emi_plan_atomic(
  p_plan jsonb,
  p_actor_id uuid,
  p_idempotency_key uuid
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_existing public.emi_creation_requests%rowtype;
  v_plan public.emi_plans%rowtype;
  v_invoice public.invoices%rowtype;
  v_customer_id uuid;
  v_invoice_id uuid;
  v_division text;
  v_invoice_balance bigint;
  v_principal bigint;
  v_down bigint;
  v_charge_value numeric(10,2);
  v_charge_type text;
  v_charge bigint := 0;
  v_financed bigint;
  v_months integer;
  v_start date;
  v_base bigint;
  v_due bigint;
  v_month_start date;
  v_due_date date;
  v_last_day integer;
  v_idx integer;
  v_hash text;
  v_actor_email text;
begin
  if not public.is_active_admin() or p_actor_id is distinct from auth.uid() then
    raise exception 'Administrator access required';
  end if;
  if p_idempotency_key is null then raise exception 'EMI request key is required'; end if;
  if jsonb_typeof(p_plan) <> 'object' then raise exception 'EMI plan details are invalid'; end if;

  v_hash := md5(p_plan::text);
  perform pg_advisory_xact_lock(hashtextextended(p_actor_id::text || ':' || p_idempotency_key::text, 0));
  select * into v_existing from public.emi_creation_requests
    where actor_admin_id = p_actor_id and idempotency_key = p_idempotency_key for update;
  if found then
    if v_existing.request_hash <> v_hash then raise exception 'This EMI request key is already bound to different details'; end if;
    return jsonb_build_object('emi_plan_id',v_existing.emi_plan_id,'replayed',true);
  end if;

  v_customer_id := nullif(p_plan->>'customer_id','')::uuid;
  v_invoice_id := nullif(p_plan->>'invoice_id','')::uuid;
  v_division := p_plan->>'business_division';
  v_principal := (p_plan->>'total_principal_paise')::bigint;
  v_down := coalesce((p_plan->>'down_payment_paise')::bigint,0);
  v_charge_type := nullif(p_plan->>'charge_type','');
  v_charge_value := coalesce((p_plan->>'charge_value')::numeric,0);
  v_months := (p_plan->>'duration_months')::integer;
  v_start := (p_plan->>'start_date')::date;
  if v_customer_id is null or not exists (select 1 from public.customers where id=v_customer_id and status='ACTIVE') then
    raise exception 'Selected customer is not active';
  end if;
  if v_division not in ('WEB_DEV','DIGITAL_MKT') then raise exception 'EMI business division is invalid'; end if;
  if v_principal is null or v_principal <= 0 or v_down < 0 or v_down > v_principal then raise exception 'EMI principal or down payment is invalid'; end if;
  if v_months < 2 or v_months > 36 then raise exception 'EMI term must be between 2 and 36 months'; end if;
  if v_charge_value < 0 then raise exception 'EMI charge cannot be negative'; end if;
  if v_charge_type = 'FLAT_RUPEE' then
    v_charge := round(v_charge_value * 100)::bigint;
  elsif v_charge_type = 'PERCENTAGE' then
    v_charge := round(v_principal::numeric * v_charge_value / 100)::bigint;
  elsif v_charge_type is not null then
    raise exception 'EMI charge type is invalid';
  end if;
  v_financed := v_principal - v_down + v_charge;
  if v_financed < v_months then raise exception 'Payable amount must cover at least one paisa per instalment'; end if;

  if v_invoice_id is not null then
    select * into v_invoice from public.invoices where id=v_invoice_id for update;
    if not found or v_invoice.customer_id <> v_customer_id or v_invoice.business_division::text <> v_division then
      raise exception 'Linked invoice does not match the selected customer and division';
    end if;
    if v_invoice.status not in ('PENDING','PART_PAID','OVERDUE') then
      raise exception 'EMI can only be linked to an issued, unpaid invoice';
    end if;
    v_invoice_balance := greatest(0,v_invoice.total_paise-v_invoice.paid_paise-coalesce(v_invoice.advance_applied_paise,0));
    if v_invoice_balance <= 0 then raise exception 'Linked invoice has no amount remaining to finance'; end if;
    if v_principal > v_invoice_balance then
      raise exception 'EMI principal exceeds the linked invoice balance';
    end if;
    if exists (select 1 from public.emi_plans where invoice_id=v_invoice_id) then
      raise exception 'This invoice already has an EMI plan';
    end if;
  end if;

  v_base := floor(v_financed::numeric / v_months)::bigint;
  insert into public.emi_plans(
    emi_number,customer_id,invoice_id,business_division,total_principal_paise,
    down_payment_paise,charge_type,charge_value,charge_paise,total_payable_paise,
    duration_months,monthly_instalment_paise,start_date,status
  ) values (
    'EMI-' || lpad(nextval('public.emi_code_seq')::text,6,'0'),v_customer_id,v_invoice_id,
    v_division,v_principal,v_down,v_charge_type,v_charge_value,v_charge,v_financed,
    v_months,v_base,v_start,'ACTIVE'
  ) returning * into v_plan;

  for v_idx in 1..v_months loop
    v_month_start := (date_trunc('month',v_start)::date + make_interval(months => v_idx))::date;
    v_last_day := extract(day from (v_month_start + interval '1 month - 1 day'))::integer;
    v_due_date := v_month_start + (least(extract(day from v_start)::integer,v_last_day)-1);
    v_due := case when v_idx = v_months then v_financed-v_base*(v_months-1) else v_base end;
    insert into public.emi_instalments(emi_id,instalment_number,amount_paise,due_date,status)
      values (v_plan.id,v_idx,v_due,v_due_date,'PENDING');
  end loop;

  insert into public.emi_creation_requests(actor_admin_id,idempotency_key,request_hash,emi_plan_id)
    values (p_actor_id,p_idempotency_key,v_hash,v_plan.id);
  select email into v_actor_email from public.admin_profiles where id=p_actor_id;
  insert into public.audit_logs(actor_id,actor_email,action,entity_type,entity_id,metadata)
    values (p_actor_id,coalesce(v_actor_email,'authenticated administrator'),'CREATE_EMI_PLAN',
      'EMI_PLAN',v_plan.id::text,jsonb_build_object('emi_number',v_plan.emi_number,
        'total_payable_paise',v_financed,'duration_months',v_months,'idempotency_key',p_idempotency_key));
  return jsonb_build_object('emi_plan_id',v_plan.id,'replayed',false);
end;
$$;
revoke all on function public.create_emi_plan_atomic(jsonb,uuid,uuid) from public, anon;
grant execute on function public.create_emi_plan_atomic(jsonb,uuid,uuid) to authenticated;

create or replace function public.update_project_atomic(
  p_project_id uuid,
  p_patch jsonb,
  p_assignments jsonb,
  p_expected_updated_at timestamptz,
  p_actor_id uuid
) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_project public.projects%rowtype;
  v_worker jsonb;
  v_start date;
  v_target date;
  v_actor_email text;
  v_previous_assignments jsonb := '[]'::jsonb;
  v_previous_values jsonb;
begin
  if not public.is_active_admin() or p_actor_id is distinct from auth.uid() then raise exception 'Administrator access required'; end if;
  if p_expected_updated_at is null then raise exception 'Project version is required; reload before saving'; end if;
  select * into v_project from public.projects where id=p_project_id for update;
  if not found then raise exception 'Project not found'; end if;
  if v_project.updated_at is distinct from p_expected_updated_at then raise exception 'Project changed since it was opened; reload and review the latest values'; end if;
  if p_patch is null or jsonb_typeof(p_patch) <> 'object' then raise exception 'Project changes are invalid'; end if;
  if p_assignments is not null and jsonb_typeof(p_assignments) <> 'array' then raise exception 'Project assignments must be a list'; end if;
  if p_assignments is not null and exists (
    select 1 from jsonb_array_elements(p_assignments) a
    group by a->>'workerId' having count(*) > 1
  ) then raise exception 'A worker may only be assigned once'; end if;
  if p_assignments is not null then
    for v_worker in select value from jsonb_array_elements(p_assignments) loop
      if nullif(v_worker->>'workerId','') is null or length(btrim(coalesce(v_worker->>'role',''))) < 2 then
        raise exception 'Every project assignment needs an active worker and a role';
      end if;
      if not exists (select 1 from public.workers where id=(v_worker->>'workerId')::uuid and status='ACTIVE') then
        raise exception 'Every assigned worker must be active';
      end if;
    end loop;
  end if;
  v_start := case when p_patch ? 'start_date' then (p_patch->>'start_date')::date else v_project.start_date end;
  v_target := case when p_patch ? 'expected_completion_date' then (p_patch->>'expected_completion_date')::date else v_project.expected_completion_date end;
  if v_target < v_start then raise exception 'Target completion date cannot be before project start'; end if;
  v_previous_values := jsonb_build_object(
    'name',v_project.name,'description',v_project.description,'start_date',v_project.start_date,
    'expected_completion_date',v_project.expected_completion_date,'notes',v_project.notes
  );
  if p_assignments is not null then
    select coalesce(jsonb_agg(jsonb_build_object('workerId',worker_id,'role',role) order by worker_id),'[]'::jsonb)
      into v_previous_assignments from public.project_assignments where project_id=p_project_id;
  end if;
  update public.projects set
    name = case when p_patch ? 'name' then btrim(p_patch->>'name') else name end,
    description = case when p_patch ? 'description' then nullif(btrim(p_patch->>'description'),'') else description end,
    start_date = v_start,
    expected_completion_date = v_target,
    notes = case when p_patch ? 'notes' then nullif(btrim(p_patch->>'notes'),'') else notes end,
    updated_at = timezone('utc',now())
  where id=p_project_id;
  if p_assignments is not null then
    delete from public.project_assignments where project_id=p_project_id;
    for v_worker in select value from jsonb_array_elements(p_assignments) loop
      insert into public.project_assignments(project_id,worker_id,role)
        values (p_project_id,(v_worker->>'workerId')::uuid,btrim(v_worker->>'role'));
    end loop;
  end if;
  select email into v_actor_email from public.admin_profiles where id=p_actor_id;
  insert into public.audit_logs(actor_id,actor_email,action,entity_type,entity_id,metadata)
    values (p_actor_id,coalesce(v_actor_email,'authenticated administrator'),'UPDATE_PROJECT',
      'PROJECT',p_project_id::text,jsonb_build_object('updated_fields',p_patch,
        'previous_values',v_previous_values,'assignments_replaced',p_assignments is not null,
        'previous_assignments',case when p_assignments is null then null else v_previous_assignments end,
        'new_assignments',p_assignments));
end;
$$;
revoke all on function public.update_project_atomic(uuid,jsonb,jsonb,timestamptz,uuid) from public, anon;
grant execute on function public.update_project_atomic(uuid,jsonb,jsonb,timestamptz,uuid) to authenticated;

create or replace function public.update_project_status_atomic(
  p_project_id uuid,
  p_status text,
  p_actor_id uuid
) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_project public.projects%rowtype;
  v_pending boolean;
  v_actor_email text;
begin
  if not public.is_active_admin() or p_actor_id is distinct from auth.uid() then raise exception 'Administrator access required'; end if;
  if p_status not in ('PLANNED','IN_PROGRESS','ON_HOLD','COMPLETED','CANCELLED') then raise exception 'Project status is invalid'; end if;
  select * into v_project from public.projects where id=p_project_id for update;
  if not found then raise exception 'Project not found'; end if;
  if p_status='COMPLETED' and v_project.status <> 'COMPLETED' then
    select exists(select 1 from public.project_milestones where project_id=p_project_id and status <> 'COMPLETED') into v_pending;
    if v_pending then raise exception 'Complete all project milestones before marking this project completed'; end if;
  end if;
  if v_project.status = p_status then return; end if;
  update public.projects set status=p_status,
    actual_completion_date=case when p_status='COMPLETED' then coalesce(actual_completion_date,current_date) else actual_completion_date end,
    updated_at=timezone('utc',now())
  where id=p_project_id;
  select email into v_actor_email from public.admin_profiles where id=p_actor_id;
  insert into public.audit_logs(actor_id,actor_email,action,entity_type,entity_id,metadata)
    values (p_actor_id,coalesce(v_actor_email,'authenticated administrator'),'UPDATE_PROJECT_STATUS',
      'PROJECT',p_project_id::text,jsonb_build_object('previous_status',v_project.status,'new_status',p_status));
end;
$$;
revoke all on function public.update_project_status_atomic(uuid,text,uuid) from public, anon;
grant execute on function public.update_project_status_atomic(uuid,text,uuid) to authenticated;

create or replace function public.reassign_project_manager_atomic(
  p_project_id uuid,
  p_new_worker_id uuid,
  p_reason text,
  p_actor_id uuid
) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_project public.projects%rowtype;
  v_actor_email text;
begin
  if not public.is_active_admin() or p_actor_id is distinct from auth.uid() then raise exception 'Administrator access required'; end if;
  if length(btrim(coalesce(p_reason,''))) < 3 then raise exception 'A reason is required for a project manager change'; end if;
  if not exists(select 1 from public.workers where id=p_new_worker_id and status='ACTIVE') then
    raise exception 'A project manager must be an active worker';
  end if;
  select * into v_project from public.projects where id=p_project_id for update;
  if not found then raise exception 'Project not found'; end if;
  if v_project.project_manager_id is not distinct from p_new_worker_id then return; end if;
  update public.projects set project_manager_id=p_new_worker_id, updated_at=timezone('utc',now()) where id=p_project_id;
  insert into public.customer_responsibility_history(
    customer_id,responsibility_type,previous_worker_id,new_worker_id,reason,actor_admin_id
  ) values (
    v_project.customer_id,'PROJECT_MANAGER',v_project.project_manager_id,p_new_worker_id,
    nullif(btrim(p_reason),''),p_actor_id
  );
  select email into v_actor_email from public.admin_profiles where id=p_actor_id;
  insert into public.audit_logs(actor_id,actor_email,action,entity_type,entity_id,metadata)
    values (p_actor_id,coalesce(v_actor_email,'authenticated administrator'),'REASSIGN_PROJECT_MANAGER',
      'PROJECT',p_project_id::text,jsonb_build_object('previous_worker_id',v_project.project_manager_id,
        'new_worker_id',p_new_worker_id,'reason',nullif(btrim(p_reason),'')));
end;
$$;
revoke all on function public.reassign_project_manager_atomic(uuid,uuid,text,uuid) from public, anon;
grant execute on function public.reassign_project_manager_atomic(uuid,uuid,text,uuid) to authenticated;

create or replace function public.update_project_milestone_atomic(
  p_project_id uuid,
  p_milestone_id uuid,
  p_status text,
  p_actor_id uuid
) returns integer
language plpgsql security definer set search_path = public as $$
declare
  v_current text;
  v_created integer := 0;
  v_actor_email text;
begin
  if not public.is_active_admin() or p_actor_id is distinct from auth.uid() then raise exception 'Administrator access required'; end if;
  if p_status not in ('PENDING','IN_PROGRESS','COMPLETED') then raise exception 'Milestone status is invalid'; end if;
  if not exists(select 1 from public.projects where id=p_project_id for update) then raise exception 'Project not found'; end if;
  select status into v_current from public.project_milestones where id=p_milestone_id and project_id=p_project_id for update;
  if not found then raise exception 'Milestone not found for this project'; end if;
  if v_current <> p_status then
    update public.project_milestones set status=p_status where id=p_milestone_id and project_id=p_project_id;
    if p_status='COMPLETED' then
      v_created := public.create_milestone_billing_occurrence(p_milestone_id);
    end if;
    select email into v_actor_email from public.admin_profiles where id=p_actor_id;
    insert into public.audit_logs(actor_id,actor_email,action,entity_type,entity_id,metadata)
      values (p_actor_id,coalesce(v_actor_email,'authenticated administrator'),'UPDATE_PROJECT_MILESTONE',
        'PROJECT',p_project_id::text,jsonb_build_object('milestone_id',p_milestone_id,
          'previous_status',v_current,'new_status',p_status,'created_occurrences',v_created));
  elsif p_status='COMPLETED' then
    v_created := public.create_milestone_billing_occurrence(p_milestone_id);
  end if;
  return v_created;
end;
$$;
revoke all on function public.update_project_milestone_atomic(uuid,uuid,text,uuid) from public, anon;
grant execute on function public.update_project_milestone_atomic(uuid,uuid,text,uuid) to authenticated;

create or replace function public.mutate_project_assignment_atomic(
  p_project_id uuid,
  p_worker_id uuid,
  p_role text,
  p_action text,
  p_reason text,
  p_actor_id uuid
) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_actor_email text;
  v_changed integer;
  v_previous_role text;
begin
  if not public.is_active_admin() or p_actor_id is distinct from auth.uid() then raise exception 'Administrator access required'; end if;
  if p_action not in ('ADD','REMOVE') then raise exception 'Assignment action is invalid'; end if;
  if not exists(select 1 from public.projects where id=p_project_id for update) then raise exception 'Project not found'; end if;
  if p_action='ADD' then
    if length(btrim(coalesce(p_role,''))) < 2 then raise exception 'Assignment role is required'; end if;
    if not exists(select 1 from public.workers where id=p_worker_id and status='ACTIVE') then raise exception 'Only active workers can be assigned'; end if;
    insert into public.project_assignments(project_id,worker_id,role)
      values (p_project_id,p_worker_id,btrim(p_role)) on conflict (project_id,worker_id) do nothing;
    get diagnostics v_changed = row_count;
  else
    if length(btrim(coalesce(p_reason,''))) < 3 then raise exception 'A reason is required to remove a project assignment'; end if;
    select role into v_previous_role from public.project_assignments
      where project_id=p_project_id and worker_id=p_worker_id for update;
    delete from public.project_assignments where project_id=p_project_id and worker_id=p_worker_id;
    get diagnostics v_changed = row_count;
  end if;
  if v_changed > 0 then
    select email into v_actor_email from public.admin_profiles where id=p_actor_id;
    insert into public.audit_logs(actor_id,actor_email,action,entity_type,entity_id,metadata)
      values (p_actor_id,coalesce(v_actor_email,'authenticated administrator'),
        case when p_action='ADD' then 'ASSIGN_PROJECT_WORKER' else 'REMOVE_PROJECT_WORKER' end,
        'PROJECT',p_project_id::text,jsonb_build_object('worker_id',p_worker_id,
          'previous_role',v_previous_role,'new_role',case when p_action='ADD' then p_role else null end,
          'reason',nullif(btrim(p_reason),'')));
  end if;
end;
$$;
revoke all on function public.mutate_project_assignment_atomic(uuid,uuid,text,text,text,uuid) from public, anon;
grant execute on function public.mutate_project_assignment_atomic(uuid,uuid,text,text,text,uuid) to authenticated;

-- Close direct-call and direct-table-write bypasses. Financial writes below must
-- go through the guarded security-definer entry points.
revoke all on function public.process_refund_atomic(uuid,bigint,text,text,uuid) from public, anon, authenticated;
revoke all on function public.process_refund_atomic(uuid,bigint,text,text) from public, anon, authenticated;
revoke all on function public.process_advance_refund_atomic(uuid,bigint,text,text) from public, anon, authenticated;

drop policy if exists refunds_admin_all on public.refunds;
drop policy if exists refunds_admin_read on public.refunds;
create policy refunds_admin_read on public.refunds for select to authenticated
  using (exists (select 1 from public.admin_profiles ap where ap.id=auth.uid()
    and ap.role in ('SUPER_ADMIN','OPS_ADMIN','FINANCE_ADMIN')));

drop policy if exists emi_plans_admin_all on public.emi_plans;
drop policy if exists emi_instalments_admin_all on public.emi_instalments;
drop policy if exists emi_plans_admin_read on public.emi_plans;
drop policy if exists emi_instalments_admin_read on public.emi_instalments;
create policy emi_plans_admin_read on public.emi_plans for select to authenticated
  using (exists (select 1 from public.admin_profiles ap where ap.id=auth.uid()
    and ap.role in ('SUPER_ADMIN','OPS_ADMIN','FINANCE_ADMIN')));
create policy emi_instalments_admin_read on public.emi_instalments for select to authenticated
  using (exists (select 1 from public.admin_profiles ap where ap.id=auth.uid()
    and ap.role in ('SUPER_ADMIN','OPS_ADMIN','FINANCE_ADMIN')));

-- Existing collection behavior remains retry-safe: payment posting has its own
-- stable idempotency key, and this second step is idempotent and verifies that
-- the matching real payment exists before marking the schedule paid.
create or replace function public.mark_emi_instalment_paid_atomic(
  p_emi_id uuid, p_instalment_id uuid, p_paid_date date, p_actor_id uuid
) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_plan public.emi_plans%rowtype;
  v_inst public.emi_instalments%rowtype;
  v_invoice public.invoices%rowtype;
  v_collected bigint;
  v_actor_email text;
begin
  if not public.is_active_admin() or p_actor_id is distinct from auth.uid() then
    raise exception 'Administrator access required';
  end if;
  select * into v_plan from public.emi_plans where id=p_emi_id for update;
  if not found then raise exception 'EMI plan not found'; end if;
  select * into v_inst from public.emi_instalments where id=p_instalment_id and emi_id=p_emi_id for update;
  if not found then raise exception 'EMI instalment not found for this plan'; end if;
  if v_inst.status='PAID' then return; end if;
  select * into v_invoice from public.invoices
    where emi_instalment_id=p_instalment_id and status<>'CANCELLED' for update;
  if not found then raise exception 'An issued instalment invoice is required before settlement'; end if;
  select coalesce(sum(p.amount_paise),0) into v_collected from public.payments p
    where p.invoice_id=v_invoice.id and p.allocation_type='EMI_INSTALLMENT' and p.reversed_at is null;
  if v_collected<>v_inst.amount_paise then
    raise exception 'Collected amount (%) must exactly match the scheduled instalment amount (%)',v_collected,v_inst.amount_paise;
  end if;
  update public.emi_instalments set status='PAID', paid_date=coalesce(p_paid_date,current_date)
    where id=p_instalment_id;
  if not exists (select 1 from public.emi_instalments where emi_id=p_emi_id and status<>'PAID') then
    update public.emi_plans set status='COMPLETED' where id=p_emi_id;
  end if;
  select email into v_actor_email from public.admin_profiles where id=p_actor_id;
  insert into public.audit_logs(actor_id,actor_email,action,entity_type,entity_id,metadata)
    values(p_actor_id,coalesce(v_actor_email,'authenticated administrator'),'SETTLE_EMI_INSTALMENT',
      'EMI_PLAN',p_emi_id::text,jsonb_build_object('instalment_id',p_instalment_id,'paid_date',coalesce(p_paid_date,current_date)));
end;
$$;
revoke all on function public.mark_emi_instalment_paid_atomic(uuid,uuid,date,uuid) from public, anon;
grant execute on function public.mark_emi_instalment_paid_atomic(uuid,uuid,date,uuid) to authenticated;

create or replace function public.amend_emi_schedule_atomic(
  p_emi_id uuid, p_updates jsonb, p_reason text, p_actor_id uuid
) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_plan public.emi_plans%rowtype;
  v_old jsonb;
  v_new jsonb;
  v_old_total bigint;
  v_new_total bigint;
  v_actor_email text;
  v_item jsonb;
  v_row public.emi_instalments%rowtype;
begin
  if not public.is_active_admin() or p_actor_id is distinct from auth.uid() then
    raise exception 'Administrator access required';
  end if;
  if length(btrim(coalesce(p_reason,'')))<3 then raise exception 'An audit reason is required to amend an EMI schedule'; end if;
  if jsonb_typeof(p_updates)<>'array' then raise exception 'Schedule updates must be an array'; end if;
  select * into v_plan from public.emi_plans where id=p_emi_id for update;
  if not found then raise exception 'EMI plan not found'; end if;
  if v_plan.status='COMPLETED' then raise exception 'Completed EMI plans cannot be amended'; end if;
  perform 1 from public.emi_instalments where emi_id=p_emi_id and status<>'PAID' for update;
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'due_date',due_date,'amount_paise',amount_paise) order by instalment_number),'[]'::jsonb),
    coalesce(sum(amount_paise),0) into v_old,v_old_total
    from public.emi_instalments where emi_id=p_emi_id and status<>'PAID';
  for v_item in select value from jsonb_array_elements(p_updates) loop
    if not (v_item ? 'instalmentId' and v_item ? 'dueDate' and v_item ? 'amountPaise') then
      raise exception 'Each schedule update requires instalmentId, dueDate, and amountPaise';
    end if;
    if (v_item->>'amountPaise') !~ '^[0-9]+$' or (v_item->>'amountPaise')::bigint<=0 then
      raise exception 'Instalment amounts must be positive whole paise';
    end if;
    if (v_item->>'dueDate')::date is null then raise exception 'Instalment due date is invalid'; end if;
    select * into v_row from public.emi_instalments where id=(v_item->>'instalmentId')::uuid and emi_id=p_emi_id for update;
    if not found or v_row.status='PAID' then raise exception 'Only unpaid instalments in this plan may be amended'; end if;
    if exists(select 1 from public.invoices where emi_instalment_id=v_row.id and status<>'CANCELLED') then
      raise exception 'An instalment with an existing invoice cannot be amended; preserve the issued document snapshot';
    end if;
    update public.emi_instalments set due_date=(v_item->>'dueDate')::date, amount_paise=(v_item->>'amountPaise')::bigint
      where id=v_row.id;
  end loop;
  select coalesce(sum(amount_paise),0),
    coalesce(jsonb_agg(jsonb_build_object('id',id,'due_date',due_date,'amount_paise',amount_paise) order by instalment_number),'[]'::jsonb)
    into v_new_total,v_new from public.emi_instalments where emi_id=p_emi_id and status<>'PAID';
  if v_new_total<>v_old_total then raise exception 'Amended unpaid schedule must preserve its total'; end if;
  select email into v_actor_email from public.admin_profiles where id=p_actor_id;
  insert into public.audit_logs(actor_id,actor_email,action,entity_type,entity_id,metadata)
    values(p_actor_id,coalesce(v_actor_email,'authenticated administrator'),'AMEND_EMI_SCHEDULE',
      'EMI_PLAN',p_emi_id::text,jsonb_build_object('reason',btrim(p_reason),'old_schedule',v_old,'new_schedule',v_new));
end;
$$;
revoke all on function public.amend_emi_schedule_atomic(uuid,jsonb,text,uuid) from public, anon;
grant execute on function public.amend_emi_schedule_atomic(uuid,jsonb,text,uuid) to authenticated;
