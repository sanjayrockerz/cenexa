\set ON_ERROR_STOP on
-- Disposable database only. The fixture supplies the preexisting invoice RPCs;
-- this test exercises the Phase 6 orchesator and its payment invariants.
alter table public.invoices add column invoice_type text;
alter table public.invoices add column invoice_number text;
alter table public.invoices add column issue_date date;
alter table public.invoices add column gst_enabled boolean;
alter table public.invoices add column company_snapshot jsonb;
alter table public.invoices add column customer_snapshot jsonb;
create table public.invoice_creation_requests(idempotency_key uuid, actor_admin_id uuid, invoice_id uuid);
create function public.is_active_admin() returns boolean language sql as $$ select true $$;
create function public.create_invoice_with_issued_number_atomic(jsonb,jsonb,jsonb,uuid,uuid,uuid)
returns jsonb language plpgsql as $$
declare v_id uuid := gen_random_uuid(); v_number text := 'CEN/INV/2627/001';
begin
  insert into public.invoices(id, customer_id, project_id, business_division, status,
    paid_paise, balance_paise, total_paise, advance_applied_paise, invoice_type, invoice_number,
    gst_enabled, company_snapshot, customer_snapshot, issue_date)
  values (v_id, ($1->>'customer_id')::uuid, ($1->>'project_id')::uuid, $1->>'business_division',
    'PENDING', 0, ($1->>'total_paise')::bigint, ($1->>'total_paise')::bigint, 0,
    $1->>'invoice_type', v_number, ($1->>'gst_enabled')::boolean,
    $1->'company_snapshot', $1->'customer_snapshot', ($1->>'issue_date')::date);
  insert into public.invoice_creation_requests values ($6, $5, v_id);
  return jsonb_build_object('invoice_id', v_id, 'invoice_number', v_number, 'replayed', false);
end $$;
create function public.allocate_advance_to_invoice_atomic(uuid,uuid,bigint,text,text)
returns uuid language plpgsql as $$
declare v_id uuid := gen_random_uuid();
begin
  insert into public.advance_allocations(id,advance_id,invoice_id,amount_paise) values(v_id,$1,$2,$3);
  update public.invoices set advance_applied_paise = advance_applied_paise + $3,
    balance_paise = balance_paise - $3,
    status = case when balance_paise = $3 then 'PAID' else 'PART_PAID' end where id = $2;
  return v_id;
end $$;
do $$
declare v_project uuid := '22222222-2222-2222-2222-222222222222';
        v_customer uuid := '11111111-1111-1111-1111-111111111111';
        v_actor uuid := '00000000-0000-0000-0000-000000000001';
        v_key uuid;
        v_invoice uuid;
        v_third_payment uuid;
        v_prior_project uuid := '44444444-4444-4444-4444-444444444444';
        v_prior_invoice uuid := '55555555-5555-5555-5555-555555555555';
        v_result jsonb;
        v_payload jsonb;
begin
  perform public.record_project_payment_atomic(v_project,v_customer,null,'ADVANCE',500000,'BANK_TRANSFER','2026-12-20','initial','final-test-payment-1');
  perform public.record_project_payment_atomic(v_project,v_customer,null,'SETTLEMENT',300000,'CASH','2026-12-22','second','final-test-payment-2');
  perform public.record_project_payment_atomic(v_project,v_customer,null,'SETTLEMENT',200000,'BANK_TRANSFER','2026-12-24','final','final-test-payment-3');
  v_key := md5('phase6-auto-final:' || v_project::text)::uuid;
  if (select (document_snapshot->>'initial_amount_paise')::bigint from public.advance_orders where project_id=v_project) <> 500000 then
    raise exception 'Original advance amount was not snapshotted'; end if;
  if (select count(*) from public.get_final_settlement_payment_ids(array[v_project])) <> 1 then
    raise exception 'Final settlement was not recognized'; end if;
  v_payload := jsonb_build_object('project_id',v_project,'customer_id',v_customer,'business_division','WEB_DEV',
    'invoice_type','TAX_INVOICE','total_paise',1000000,'is_draft',false,'advance_applied_paise',0);
  begin
    perform public.create_project_reconciled_invoice_atomic(v_payload || '{"total_paise":900000}'::jsonb,
      '[]'::jsonb,'[]'::jsonb,null,v_actor,gen_random_uuid());
    raise exception 'Mismatched total was accepted';
  exception when raise_exception then
    if sqlerrm = 'Mismatched total was accepted' then raise; end if;
  end;
  select id into v_invoice from public.invoices where project_id=v_project;
  if v_invoice is null then raise exception 'Final invoice was not issued automatically: %', (select metadata from public.audit_logs where action='AUTO_FINAL_INVOICE_PENDING' limit 1); end if;
  if (select gst_enabled from public.invoices where id=v_invoice) is distinct from false then
    raise exception 'Automatic final invoice must not apply GST'; end if;
  if (select company_snapshot->>'documentFormatVersion' from public.invoices where id=v_invoice) <> 'CENEXA_A4_RECTANGULAR_V1' then
    raise exception 'Automatic invoice did not use the canonical snapshot'; end if;
  if (select count(*) from public.payments where project_id=v_project and reversed_at is null) <> 3 then
    raise exception 'Final invoice duplicated cash'; end if;
  if (select sum(amount_paise) from public.advance_allocations where invoice_id=v_invoice) <> 500000 then
    raise exception 'Advance was not applied'; end if;
  if (select count(*) from public.payments where project_id=v_project and invoice_id=v_invoice) <> 2 then
    raise exception 'Settlements were not linked'; end if;
  if (select paid_paise from public.invoices where id=v_invoice) <> 500000
    or (select balance_paise from public.invoices where id=v_invoice) <> 0 then
    raise exception 'Invoice balance mismatch'; end if;
  v_result := public.create_project_reconciled_invoice_atomic(v_payload,'[]'::jsonb,'[]'::jsonb,null,v_actor,v_key);
  if (v_result->>'invoice_id')::uuid <> v_invoice then
    raise exception 'Final invoice replay created a duplicate'; end if;
  if (select count(*) from public.invoices where project_id=v_project) <> 1 then
    raise exception 'Final invoice was duplicated'; end if;
  select id into v_third_payment from public.payments where idempotency_key='project:final-test-payment-3';
  perform public.edit_payment_atomic(v_third_payment,100000,'BANK_TRANSFER','2026-12-24','corrected','Correcting the final amount');
  if (select balance_paise from public.invoices where id=v_invoice) <> 100000
    or (select count(*) from public.get_final_settlement_payment_ids(array[v_project])) <> 0 then
    raise exception 'Reducing a receipt did not reopen the project balance'; end if;
  perform public.edit_payment_atomic(v_third_payment,200000,'BANK_TRANSFER','2026-12-24','restored','Restoring the final amount');
  if (select balance_paise from public.invoices where id=v_invoice) <> 0
    or (select count(*) from public.invoices where project_id=v_project) <> 1 then
    raise exception 'Correcting a receipt duplicated the final invoice'; end if;
  perform public.reverse_payment_atomic(v_third_payment, 'Cancelling a duplicate settlement');
  if (select balance_paise from public.invoices where id=v_invoice) <> 200000
    or (select count(*) from public.payments where project_id=v_project and reversed_at is null) <> 2
    or (select count(*) from public.get_final_settlement_payment_ids(array[v_project])) <> 0 then
    raise exception 'Cancelling the final settlement did not restore outstanding balance'; end if;

  insert into public.projects values(v_prior_project,v_customer,'Second project','PRJ-2','WEB_DEV','IN_PROGRESS',1000000);
  insert into public.invoices(id, customer_id, project_id, business_division, status,
    paid_paise, balance_paise, total_paise, advance_applied_paise, invoice_type, invoice_number, issue_date)
  values(v_prior_invoice,v_customer,v_prior_project,'WEB_DEV','PENDING',0,400000,400000,0,'TAX_INVOICE','OLD-001','2026-12-19');
  begin
    perform public.record_project_payment_atomic(v_prior_project,v_customer,v_invoice,'SETTLEMENT',100000,'CASH','2026-12-20','wrong invoice','prior-wrong-invoice');
    raise exception 'Unrelated invoice was accepted';
  exception when raise_exception then
    if sqlerrm = 'Unrelated invoice was accepted' then raise; end if;
  end;
  begin
    perform public.record_project_payment_atomic(v_prior_project,v_customer,null,'ADVANCE',1100000,'CASH','2026-12-20','too much','prior-overpayment');
    raise exception 'Overpayment was accepted';
  exception when raise_exception then
    if sqlerrm = 'Overpayment was accepted' then raise; end if;
  end;
  perform public.record_project_payment_atomic(v_prior_project,v_customer,null,'ADVANCE',500000,'BANK_TRANSFER','2026-12-20','initial','prior-test-payment-1');
  perform public.record_project_payment_atomic(v_prior_project,v_customer,null,'SETTLEMENT',300000,'CASH','2026-12-22','second','prior-test-payment-2');
  perform public.record_project_payment_atomic(v_prior_project,v_customer,null,'SETTLEMENT',200000,'BANK_TRANSFER','2026-12-24','final','prior-test-payment-3');
  if (select count(*) from public.invoices where project_id=v_prior_project and status='PAID') <> 2
    or (select sum(total_paise) from public.invoices where project_id=v_prior_project) <> 1000000 then
    raise exception 'Earlier invoice was not preserved and reconciled: invoices %, pending %',
      (select string_agg(status || ':' || total_paise || ':' || balance_paise, ',') from public.invoices where project_id=v_prior_project),
      (select metadata from public.audit_logs where action='AUTO_FINAL_INVOICE_PENDING' order by entity_id desc limit 1); end if;
  if (select count(*) from public.payments where project_id=v_prior_project and reversed_at is null) <> 3 then
    raise exception 'Earlier invoice reconciliation duplicated cash'; end if;
end $$;
