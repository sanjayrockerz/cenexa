-- Disposable PostgreSQL integration checks for P1 write paths.
-- Run only against a fresh local/test database after applying migrations.
-- The whole fixture is rolled back; never point this file at production.
begin;

-- Direct callers must not be able to bypass idempotent refund/EMI writes.
do $$
begin
  if has_function_privilege('authenticated','public.process_refund_atomic(uuid,bigint,text,text,uuid)','EXECUTE') then
    raise exception 'Authenticated can bypass idempotent invoice refunds';
  end if;
  if has_function_privilege('authenticated','public.process_refund_atomic(uuid,bigint,text,text)','EXECUTE') then
    raise exception 'Authenticated can bypass idempotent invoice refunds through the legacy overload';
  end if;
  if has_function_privilege('authenticated','public.process_advance_refund_atomic(uuid,bigint,text,text)','EXECUTE') then
    raise exception 'Authenticated can bypass idempotent advance refunds';
  end if;
  if exists(select 1 from pg_policies where schemaname='public'
      and tablename in ('refunds','emi_plans','emi_instalments') and cmd in ('ALL','INSERT','UPDATE','DELETE')) then
    raise exception 'An authenticated financial table still has a direct-write RLS policy';
  end if;
end;
$$;

insert into auth.users(id,email) values
  ('11111111-1111-4111-8111-111111111111','p1-test-admin@example.invalid');
insert into public.admin_profiles(id,email,full_name,role,is_active)
values ('11111111-1111-4111-8111-111111111111','p1-test-admin@example.invalid','P1 Test Admin','OPS_ADMIN',true);
set local request.jwt.claim.sub = '11111111-1111-4111-8111-111111111111';
insert into public.customers(id,company_name,contact_person,phone,billing_address,business_division)
values ('22222222-2222-4222-8222-222222222222','P1 Test Customer','Test Contact','0000000000','Local test address','WEB_DEV');

insert into public.invoices(id,invoice_number,customer_id,business_division,invoice_type,status,total_paise,paid_paise,balance_paise,due_date)
values
  ('33333333-3333-4333-8333-333333333333','INV-P1-REFUND','22222222-2222-4222-8222-222222222222','WEB_DEV','TAX_INVOICE','PENDING',10000,10000,0,current_date + 30),
  ('33333333-3333-4333-8333-333333333334','INV-P1-EMI','22222222-2222-4222-8222-222222222222','WEB_DEV','TAX_INVOICE','PENDING',50000,0,50000,current_date + 30),
  ('33333333-3333-4333-8333-333333333335','INV-P1-DRAFT','22222222-2222-4222-8222-222222222222','WEB_DEV','TAX_INVOICE','DRAFT',50000,0,50000,current_date + 30);
insert into public.payments(id,payment_number,invoice_id,customer_id,business_division,amount_paise,payment_mode,payment_date,allocation_type)
values ('44444444-4444-4444-8444-444444444444','PAY-P1-TEST','33333333-3333-4333-8333-333333333333',
  '22222222-2222-4222-8222-222222222222','WEB_DEV',10000,'BANK_TRANSFER',current_date,'DIRECT_INVOICE');
insert into public.advance_orders(id,advance_number,customer_id,business_division,total_order_value_paise,received_paise,balance_paise,status)
values ('55555555-5555-4555-8555-555555555555','ADV-P1-TEST','22222222-2222-4222-8222-222222222222','WEB_DEV',10000,10000,0,'SETTLED');

insert into public.workers(id,full_name,phone,email,joining_date,designation,engagement_type,status)
values
  ('66666666-6666-4666-8666-666666666666','P1 Worker One','0000000001','worker1@example.invalid',current_date,'Developer','FULL_TIME','ACTIVE'),
  ('66666666-6666-4666-8666-666666666667','P1 Worker Two','0000000002','worker2@example.invalid',current_date,'Designer','FULL_TIME','ACTIVE');
insert into public.projects(id,name,customer_id,business_division,start_date,expected_completion_date,status,updated_at)
values ('77777777-7777-4777-8777-777777777777','P1 Test Project','22222222-2222-4222-8222-222222222222','WEB_DEV',current_date,current_date + 30,'PLANNED',now() - interval '1 day');
insert into public.project_assignments(project_id,worker_id,role)
values ('77777777-7777-4777-8777-777777777777','66666666-6666-4666-8666-666666666666','Developer');

create function public.p1_test_fail_selected_audit() returns trigger language plpgsql as $$
begin
  if current_setting('p1.fail_audit',true)='yes' and new.action in ('PROCESS_REFUND','PROCESS_ADVANCE_REFUND','UPDATE_PROJECT') then
    raise exception 'P1 forced audit failure';
  end if;
  return new;
end;
$$;

-- A mismatched actor identity must be denied before any write.
select set_config('request.jwt.claim.sub','',true);
do $$
declare v_failed boolean := false;
begin
  begin
    perform public.process_refund_idempotent(
      '33333333-3333-4333-8333-333333333333',1000,'BANK_TRANSFER','spoof test',null,
      '11111111-1111-4111-8111-111111111111','88888888-8888-4888-8888-888888888889');
  exception when others then
    if sqlerrm='Financial administrator access required' then v_failed := true; else raise; end if;
  end;
  if not v_failed then raise exception 'Refund with a missing authenticated actor was allowed'; end if;
end;
$$;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
create trigger p1_test_fail_selected_audit before insert on public.audit_logs
for each row execute function public.p1_test_fail_selected_audit();

create function public.p1_test_fail_emi_instalment() returns trigger language plpgsql as $$
begin
  if current_setting('p1.fail_emi_instalment',true)='yes' then raise exception 'P1 forced instalment failure'; end if;
  return new;
end;
$$;

create trigger p1_test_fail_emi_instalment before insert on public.emi_instalments
for each row execute function public.p1_test_fail_emi_instalment();


-- A failed audit write must roll back the refund, balance update, and request key.
select set_config('p1.fail_audit','yes',true);
do $$
declare v_failed boolean := false;
begin
  begin
    perform public.process_refund_idempotent(
      '33333333-3333-4333-8333-333333333333',3000,'BANK_TRANSFER','test retry',
      '44444444-4444-4444-8444-444444444444','11111111-1111-4111-8111-111111111111',
      '88888888-8888-4888-8888-888888888881'
    );
  exception when others then
    if sqlerrm='P1 forced audit failure' then v_failed := true; else raise; end if;
  end;
  if not v_failed then raise exception 'Expected refund transaction to fail at audit insert'; end if;
end;
$$;
select set_config('p1.fail_audit','no',true);
do $$
begin
  if (select paid_paise from public.invoices where id='33333333-3333-4333-8333-333333333333') <> 10000 then raise exception 'Failed refund changed invoice paid amount'; end if;
  if (select count(*) from public.refunds where invoice_id='33333333-3333-4333-8333-333333333333') <> 0 then raise exception 'Failed refund left a refund row'; end if;
  if (select count(*) from public.refund_request_keys where idempotency_key='88888888-8888-4888-8888-888888888881') <> 0 then raise exception 'Failed refund left an idempotency key'; end if;
end;
$$;

-- Exact retries must return one refund and update the obligation once.
do $$
declare v_first jsonb; v_second jsonb;
begin
  v_first := public.process_refund_idempotent(
    '33333333-3333-4333-8333-333333333333',3000,'BANK_TRANSFER','test retry',
    '44444444-4444-4444-8444-444444444444','11111111-1111-4111-8111-111111111111',
    '88888888-8888-4888-8888-888888888881');
  v_second := public.process_refund_idempotent(
    '33333333-3333-4333-8333-333333333333',3000,'BANK_TRANSFER','test retry',
    '44444444-4444-4444-8444-444444444444','11111111-1111-4111-8111-111111111111',
    '88888888-8888-4888-8888-888888888881');
  if v_first->>'refund_id' <> v_second->>'refund_id' or (v_second->>'replayed')::boolean is not true then raise exception 'Refund retry did not replay original result'; end if;
  if (select count(*) from public.refunds where invoice_id='33333333-3333-4333-8333-333333333333' and status='PROCESSED') <> 1 then raise exception 'Refund retry created duplicate financial rows'; end if;
  if (select paid_paise from public.invoices where id='33333333-3333-4333-8333-333333333333') <> 7000 then raise exception 'Refund retry changed invoice balance more than once'; end if;
end;
$$;

-- Reusing a key for different financial details must fail closed.
do $$
declare v_failed boolean := false;
begin
  begin
    perform public.process_refund_idempotent(
      '33333333-3333-4333-8333-333333333333',2000,'BANK_TRANSFER','test retry',
      '44444444-4444-4444-8444-444444444444','11111111-1111-4111-8111-111111111111',
      '88888888-8888-4888-8888-888888888881');
  exception when others then
    if sqlerrm='This refund request key is already bound to different details' then v_failed := true; else raise; end if;
  end;
  if not v_failed then raise exception 'Refund request key was accepted for different details'; end if;
end;
$$;

-- Advance refund retries also preserve one refund row and one outflow amount.
select set_config('p1.fail_audit','yes',true);
do $$
declare v_failed boolean := false;
begin
  begin
    perform public.process_advance_refund_idempotent(
      '55555555-5555-4555-8555-555555555555',2000,'CASH','test advance retry',
      '11111111-1111-4111-8111-111111111111','88888888-8888-4888-8888-888888888887');
  exception when others then
    if sqlerrm='P1 forced audit failure' then v_failed := true; else raise; end if;
  end;
  if not v_failed then raise exception 'Expected advance refund to roll back at audit insert'; end if;
end;
$$;
select set_config('p1.fail_audit','no',true);
do $$
begin
  if (select received_paise from public.advance_orders where id='55555555-5555-4555-8555-555555555555') <> 10000 then raise exception 'Failed advance refund changed received amount'; end if;
  if exists(select 1 from public.refunds where advance_order_id='55555555-5555-4555-8555-555555555555') then raise exception 'Failed advance refund left a refund row'; end if;
end;
$$;
do $$
declare v_first jsonb; v_second jsonb;
begin
  v_first := public.process_advance_refund_idempotent(
    '55555555-5555-4555-8555-555555555555',2000,'CASH','test advance retry',
    '11111111-1111-4111-8111-111111111111','88888888-8888-4888-8888-888888888882');
  v_second := public.process_advance_refund_idempotent(
    '55555555-5555-4555-8555-555555555555',2000,'CASH','test advance retry',
    '11111111-1111-4111-8111-111111111111','88888888-8888-4888-8888-888888888882');
  if v_first->>'refund_id' <> v_second->>'refund_id' or (v_second->>'replayed')::boolean is not true then raise exception 'Advance refund retry did not replay original result'; end if;
  if (select count(*) from public.refunds where advance_order_id='55555555-5555-4555-8555-555555555555' and status='PROCESSED') <> 1 then raise exception 'Advance refund retry created duplicate rows'; end if;
  if (select received_paise from public.advance_orders where id='55555555-5555-4555-8555-555555555555') <> 8000 then raise exception 'Advance refund retry changed the receipt amount more than once'; end if;
end;
$$;

-- EMI plan, request key, and all instalments must roll back together on a child-row failure.
select set_config('p1.fail_emi_instalment','yes',true);
do $$
declare v_failed boolean := false;
begin
  begin
    perform public.create_emi_plan_atomic(
      '{"customer_id":"22222222-2222-4222-8222-222222222222","invoice_id":"33333333-3333-4333-8333-333333333334","business_division":"WEB_DEV","total_principal_paise":50000,"down_payment_paise":20000,"duration_months":3,"start_date":"2026-12-14"}'::jsonb,
      '11111111-1111-4111-8111-111111111111','88888888-8888-4888-8888-888888888883');
  exception when others then
    if sqlerrm='P1 forced instalment failure' then v_failed := true; else raise; end if;
  end;
  if not v_failed then raise exception 'Expected EMI transaction to fail at instalment insert'; end if;
end;
$$;
select set_config('p1.fail_emi_instalment','no',true);
do $$
begin
  if exists(select 1 from public.emi_plans where invoice_id='33333333-3333-4333-8333-333333333334') then raise exception 'Failed EMI creation left a plan'; end if;
  if exists(select 1 from public.emi_creation_requests where idempotency_key='88888888-8888-4888-8888-888888888883') then raise exception 'Failed EMI creation left a request key'; end if;
end;
$$;

-- Invalid linked invoice status and unreconcilable paise schedules must fail closed.
do $$
declare v_failed boolean := false;
begin
  begin
    perform public.create_emi_plan_atomic(
      '{"customer_id":"22222222-2222-4222-8222-222222222222","invoice_id":"33333333-3333-4333-8333-333333333335","business_division":"WEB_DEV","total_principal_paise":50000,"down_payment_paise":20000,"duration_months":3,"start_date":"2026-12-14"}'::jsonb,
      '11111111-1111-4111-8111-111111111111','88888888-8888-4888-8888-888888888884');
  exception when others then
    if sqlerrm='EMI can only be linked to an issued, unpaid invoice' then v_failed := true; else raise; end if;
  end;
  if not v_failed then raise exception 'Draft invoice must not accept an EMI plan'; end if;
  v_failed := false;
  begin
    perform public.create_emi_plan_atomic(
      '{"customer_id":"22222222-2222-4222-8222-222222222222","business_division":"WEB_DEV","total_principal_paise":2,"down_payment_paise":0,"duration_months":3,"start_date":"2026-12-14"}'::jsonb,
      '11111111-1111-4111-8111-111111111111','88888888-8888-4888-8888-888888888885');
  exception when others then
    if sqlerrm='Payable amount must cover at least one paisa per instalment' then v_failed := true; else raise; end if;
  end;
  if not v_failed then raise exception 'Unreconcilable EMI schedule must be rejected'; end if;
end;
$$;

-- A valid EMI plan replays with exactly three instalments summing to 30,000 paise.
do $$
declare v_first jsonb; v_second jsonb;
begin
  v_first := public.create_emi_plan_atomic(
    '{"customer_id":"22222222-2222-4222-8222-222222222222","invoice_id":"33333333-3333-4333-8333-333333333334","business_division":"WEB_DEV","total_principal_paise":50000,"down_payment_paise":20000,"duration_months":3,"start_date":"2026-12-14"}'::jsonb,
    '11111111-1111-4111-8111-111111111111','88888888-8888-4888-8888-888888888886');
  v_second := public.create_emi_plan_atomic(
    '{"customer_id":"22222222-2222-4222-8222-222222222222","invoice_id":"33333333-3333-4333-8333-333333333334","business_division":"WEB_DEV","total_principal_paise":50000,"down_payment_paise":20000,"duration_months":3,"start_date":"2026-12-14"}'::jsonb,
    '11111111-1111-4111-8111-111111111111','88888888-8888-4888-8888-888888888886');
  if v_first->>'emi_plan_id' <> v_second->>'emi_plan_id' or (v_second->>'replayed')::boolean is not true then raise exception 'EMI retry did not replay original result'; end if;
  if (select count(*) from public.emi_instalments i where i.emi_id=(v_first->>'emi_plan_id')::uuid) <> 3 then raise exception 'EMI schedule has the wrong instalment count'; end if;
  if (select sum(amount_paise) from public.emi_instalments i where i.emi_id=(v_first->>'emi_plan_id')::uuid) <> 30000 then raise exception 'EMI schedule does not reconcile'; end if;
end;
$$;

-- Schedule amendment is server-atomic, preserves total paise, and records its reason.
do $$
declare v_plan uuid; v_inst jsonb; v_before bigint; v_after bigint;
begin
  select emi_plan_id into v_plan from public.emi_creation_requests
    where idempotency_key='88888888-8888-4888-8888-888888888886';
  select jsonb_agg(jsonb_build_object('instalmentId',id,'dueDate',due_date,'amountPaise',amount_paise) order by instalment_number)
    into v_inst from public.emi_instalments where emi_id=v_plan;
  select sum(amount_paise) into v_before from public.emi_instalments where emi_id=v_plan;
  perform public.amend_emi_schedule_atomic(v_plan,
    jsonb_build_array(
      jsonb_build_object('instalmentId',(v_inst->0->>'instalmentId'),'dueDate',current_date+5,'amountPaise',9000),
      jsonb_build_object('instalmentId',(v_inst->1->>'instalmentId'),'dueDate',current_date+35,'amountPaise',11000),
      jsonb_build_object('instalmentId',(v_inst->2->>'instalmentId'),'dueDate',current_date+65,'amountPaise',10000)
    ),'test reschedule','11111111-1111-4111-8111-111111111111');
  select sum(amount_paise) into v_after from public.emi_instalments where emi_id=v_plan;
  if v_before<>v_after or v_after<>30000 then raise exception 'EMI schedule edit changed the obligation total'; end if;
  if not exists(select 1 from public.audit_logs where action='AMEND_EMI_SCHEDULE' and entity_id=v_plan::text
      and metadata->>'reason'='test reschedule') then raise exception 'EMI schedule reason was not audited'; end if;
end;
$$;

-- Linked invoice snapshots cannot be silently changed; partial collections cannot settle a full instalment.
do $$
declare
  v_plan uuid;
  v_inst1 uuid;
  v_inst2 uuid;
  v_invoice uuid;
  v_failed boolean := false;
begin
  select emi_plan_id into v_plan from public.emi_creation_requests
    where idempotency_key='88888888-8888-4888-8888-888888888886';
  select id into v_inst1 from public.emi_instalments where emi_id=v_plan and instalment_number=1;
  select id into v_inst2 from public.emi_instalments where emi_id=v_plan and instalment_number=2;
  v_invoice := public.generate_emi_instalment_invoice_atomic(v_plan,v_inst1,false);
  perform public.generate_emi_instalment_invoice_atomic(v_plan,v_inst2,false);
  begin
    perform public.amend_emi_schedule_atomic(v_plan,
      jsonb_build_array(jsonb_build_object('instalmentId',v_inst2,'dueDate',current_date+45,'amountPaise',11000)),
      'attempt linked change','11111111-1111-4111-8111-111111111111');
  exception when others then
    if sqlerrm like 'An instalment with an existing invoice cannot be amended%' then v_failed := true; else raise; end if;
  end;
  if not v_failed then raise exception 'Schedule update changed an invoice-backed instalment'; end if;
  perform public.record_payment_atomic(v_invoice,'22222222-2222-4222-8222-222222222222','WEB_DEV',4000,
    'BANK_TRANSFER',current_date,'partial EMI test','EMI_INSTALLMENT','p1-emi-partial-1');
  v_failed := false;
  begin
    perform public.mark_emi_instalment_paid_atomic(v_plan,v_inst1,current_date,'11111111-1111-4111-8111-111111111111');
  exception when others then
    if sqlerrm like 'Collected amount (%) must exactly match%' then v_failed := true; else raise; end if;
  end;
  if not v_failed then raise exception 'Partial payment incorrectly settled the whole EMI instalment'; end if;
  perform public.record_payment_atomic(v_invoice,'22222222-2222-4222-8222-222222222222','WEB_DEV',5000,
    'BANK_TRANSFER',current_date,'remaining EMI test','EMI_INSTALLMENT','p1-emi-partial-2');
  perform public.mark_emi_instalment_paid_atomic(v_plan,v_inst1,current_date,'11111111-1111-4111-8111-111111111111');
  if not exists(select 1 from public.emi_instalments where id=v_inst1 and status='PAID') then
    raise exception 'Exact EMI collection did not settle the instalment';
  end if;
  v_failed := false;
  begin
    perform public.process_refund_idempotent(v_invoice,1000,'CASH','test EMI refund',null,
      '11111111-1111-4111-8111-111111111111','99999999-9999-4999-8999-999999999991');
  exception when others then
    if sqlerrm='EMI instalment refunds require the audited EMI adjustment workflow' then v_failed := true; else raise; end if;
  end;
  if not v_failed then raise exception 'An EMI instalment refund bypassed the dedicated adjustment requirement'; end if;
  if exists(select 1 from public.refunds where invoice_id=v_invoice) then raise exception 'Blocked EMI refund created a refund record'; end if;
  if not exists(select 1 from public.invoices where id=v_invoice and paid_paise=9000 and balance_paise=0 and refunded_paise=0) then
    raise exception 'Blocked EMI refund changed invoice settlement totals';
  end if;
  if not exists(select 1 from public.emi_instalments where id=v_inst1 and status='PAID') then
    raise exception 'Blocked EMI refund changed the settled instalment state';
  end if;
end;
$$;

-- Project field/assignment changes must roll back together and reject stale versions.
select set_config('p1.fail_audit','yes',true);
do $$
declare v_updated timestamptz;
begin
  select updated_at into v_updated from public.projects where id='77777777-7777-4777-8777-777777777777';
  begin
    perform public.update_project_atomic(
      '77777777-7777-4777-8777-777777777777',
      '{"name":"Changed Name","notes":"Changed"}'::jsonb,
      '[{"workerId":"66666666-6666-4666-8666-666666666667","role":"Designer"}]'::jsonb,
      v_updated,'11111111-1111-4111-8111-111111111111');
    raise exception 'Expected project audit failure';
  exception when others then
    if sqlerrm <> 'P1 forced audit failure' then raise; end if;
  end;
  if (select name from public.projects where id='77777777-7777-4777-8777-777777777777') <> 'P1 Test Project' then raise exception 'Failed project update did not roll back fields'; end if;
  if not exists(select 1 from public.project_assignments where project_id='77777777-7777-4777-8777-777777777777' and worker_id='66666666-6666-4666-8666-666666666666' and role='Developer') then raise exception 'Failed project update did not restore prior assignment'; end if;
end;
$$;
select set_config('p1.fail_audit','no',true);
do $$
declare v_updated timestamptz;
begin
  select updated_at into v_updated from public.projects where id='77777777-7777-4777-8777-777777777777';
  perform public.update_project_atomic(
    '77777777-7777-4777-8777-777777777777',
    '{"name":"Updated Project","notes":"Reviewed"}'::jsonb,
    '[{"workerId":"66666666-6666-4666-8666-666666666667","role":"Designer"}]'::jsonb,
    v_updated,'11111111-1111-4111-8111-111111111111');
  if (select name from public.projects where id='77777777-7777-4777-8777-777777777777') <> 'Updated Project' then raise exception 'Project update did not persist'; end if;
  if not exists(select 1 from public.project_assignments where project_id='77777777-7777-4777-8777-777777777777' and worker_id='66666666-6666-4666-8666-666666666667' and role='Designer') then raise exception 'Project assignment replacement did not persist'; end if;
  begin
    perform public.update_project_atomic(
      '77777777-7777-4777-8777-777777777777','{"name":"Stale Update"}'::jsonb,null,
      v_updated,'11111111-1111-4111-8111-111111111111');
    raise exception 'Expected stale project version failure';
  exception when others then
    if sqlerrm not like 'Project changed since it was opened%' then raise; end if;
  end;
end;
$$;

-- Assignment removals require a reason and retain the previous role in immutable audit history.
do $$
declare v_failed boolean := false; v_audit jsonb;
begin
  begin
    perform public.mutate_project_assignment_atomic(
      '77777777-7777-4777-8777-777777777777','66666666-6666-4666-8666-666666666667',null,'REMOVE',null,
      '11111111-1111-4111-8111-111111111111');
  exception when others then
    if sqlerrm='A reason is required to remove a project assignment' then v_failed := true; else raise; end if;
  end;
  if not v_failed then raise exception 'Assignment removal without a reason was allowed'; end if;
  perform public.mutate_project_assignment_atomic(
    '77777777-7777-4777-8777-777777777777','66666666-6666-4666-8666-666666666667',null,'REMOVE','team update',
    '11111111-1111-4111-8111-111111111111');
  select metadata into v_audit from public.audit_logs where action='REMOVE_PROJECT_WORKER' and entity_id='77777777-7777-4777-8777-777777777777' order by created_at desc limit 1;
  if v_audit->>'previous_role' <> 'Designer' or v_audit->>'reason' <> 'team update' then raise exception 'Assignment audit omitted prior role or reason'; end if;
end;
$$;

reset role;
rollback;
