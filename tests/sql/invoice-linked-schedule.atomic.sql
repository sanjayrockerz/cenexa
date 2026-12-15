-- Disposable local Supabase/Postgres regression only. This script explicitly
-- rolls back all DDL and rows. It refuses any database other than the local
-- Cenexa P1 fixtures used for migration verification.
\set ON_ERROR_STOP on
BEGIN;
DO $$ BEGIN
  IF current_database() NOT IN ('cenexa_p1_fresh', 'cenexa_p1') THEN
    RAISE EXCEPTION 'Refusing to run invoice schedule test outside a disposable local Cenexa P1 database';
  END IF;
END $$;

\i supabase/migrations/20261214000002_atomic_invoice_issuance_numbers.sql
\i supabase/migrations/20261214150842_invoice_linked_payment_schedule_atomic.sql
\i supabase/migrations/20261214152538_fix_invoice_issued_number_audit.sql
\i supabase/migrations/20261214152636_fix_advance_order_code_generation.sql

INSERT INTO auth.users (id, email)
VALUES ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'invoice-schedule-test@example.invalid');
INSERT INTO public.admin_profiles (id, email, full_name, role, business_division, is_active, mfa_enabled)
VALUES ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'invoice-schedule-test@example.invalid', 'Local Schedule Test', 'SUPER_ADMIN', 'WEB_DEV', true, false);
INSERT INTO public.customers (id, code, company_name, contact_person, phone, billing_address, business_division, status)
VALUES ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'CUS-TST', 'Local Schedule Test Customer', 'Test Contact', '+910000000000', 'Local test address', 'WEB_DEV', 'ACTIVE');
SET LOCAL "request.jwt.claim.sub" = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

DO $$
DECLARE
  v_actor uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  v_customer uuid := 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  v_invoice_key uuid := '11111111-1111-4111-8111-111111111111';
  v_advance_payment_key uuid := '22222222-2222-4222-8222-222222222221';
  v_emi_key_1 uuid := '22222222-2222-4222-8222-222222222222';
  v_emi_key_2 uuid := '22222222-2222-4222-8222-222222222223';
  v_emi_key_3 uuid := '22222222-2222-4222-8222-222222222224';
  v_partial_key uuid := '33333333-3333-4333-8333-333333333333';
  v_invalid_key uuid := '44444444-4444-4444-8444-444444444444';
  v_invoice_result jsonb;
  v_invoice_payload jsonb;
  v_invoice_items jsonb;
  v_schedule_payload jsonb;
  v_partial_result jsonb;
  v_invoice_id uuid;
  v_advance_id uuid;
  v_emi_id uuid;
  v_instalments uuid[];
  v_payment uuid;
  v_before integer;
  v_after integer;
  v_advances_before integer;
  v_advances_after integer;
  v_plans_before integer;
  v_plans_after integer;
  v_instalments_before integer;
  v_instalments_after integer;
  v_payments_before integer;
  v_payments_after integer;
  v_schedule_requests_before integer;
  v_schedule_requests_after integer;
  v_creation_requests_before integer;
  v_creation_requests_after integer;
  v_advance_requests_before integer;
  v_advance_requests_after integer;
  v_emi_requests_before integer;
  v_emi_requests_after integer;
  v_audit_before integer;
  v_audit_after integer;
  v_rejected boolean := false;
BEGIN
  v_invoice_payload := jsonb_build_object(
    'invoice_number','assigned atomically by the database','customer_id',v_customer,
    'project_id',null,'agreement_id',null,'business_division','WEB_DEV','invoice_type','TAX_INVOICE',
    'subtotal_paise',6500000,'discount_type',null,'discount_value',null,'discount_paise',0,
    'gst_enabled',false,'gst_type',null,'gst_rate_percent',0,'cgst_paise',0,'sgst_paise',0,
    'igst_paise',0,'total_tax_paise',0,'total_paise',6500000,'issue_date','2026-12-14',
    'due_date','2027-03-14','payment_terms',null,'terms_and_conditions',null,'payment_mode',null,
    'split_details','[]'::jsonb,'company_snapshot','{}'::jsonb,'customer_snapshot','{}'::jsonb,
    'notes',null,'advance_applied_paise',0,'is_draft',false,'confirm_split_payments',false
  );
  v_invoice_items := jsonb_build_array(
    jsonb_build_object('description','Website design','rate_paise',3000000,'quantity',1,'billing_timeline','ONE_TIME','discount_type','NONE','discount_value',0,'discount_paise',0,'amount_paise',3000000),
    jsonb_build_object('description','Campaign setup','rate_paise',2000000,'quantity',1,'billing_timeline','ONE_TIME','discount_type','NONE','discount_value',0,'discount_paise',0,'amount_paise',2000000),
    jsonb_build_object('description','Hosting and deployment','rate_paise',1500000,'quantity',1,'billing_timeline','ONE_TIME','discount_type','NONE','discount_value',0,'discount_paise',0,'amount_paise',1500000)
  );
  v_schedule_payload := jsonb_build_object(
    'arrangement','INSTALMENTS','advance_amount_paise',2000000,'advance_due_date','2026-12-14',
    'advance_received',false,'instalments',jsonb_build_array(
      jsonb_build_object('amount_paise',1200000,'due_date','2027-01-14'),
      jsonb_build_object('amount_paise',1500000,'due_date','2027-02-14'),
      jsonb_build_object('amount_paise',1800000,'due_date','2027-03-14')
    )
  );
  v_invoice_result := public.create_invoice_with_payment_schedule_atomic(
    v_invoice_payload,
    v_invoice_items,
    v_schedule_payload,
    v_actor, v_invoice_key
  );
  v_invoice_id := (v_invoice_result->>'invoice_id')::uuid;
  v_advance_id := (v_invoice_result->>'advance_id')::uuid;
  v_emi_id := (v_invoice_result->>'emi_plan_id')::uuid;
  IF v_invoice_id IS NULL OR v_advance_id IS NULL OR v_emi_id IS NULL THEN RAISE EXCEPTION 'Invoice-linked schedule IDs missing'; END IF;
  IF (SELECT advance_number FROM public.advance_orders WHERE id=v_advance_id) IS NULL THEN RAISE EXCEPTION 'Atomic advance creation did not assign its business reference'; END IF;
  IF (SELECT count(*) FROM public.audit_logs WHERE entity_type='INVOICE' AND entity_id=v_invoice_id::text AND action='ISSUE_INVOICE') <> 1 THEN RAISE EXCEPTION 'Issued invoice audit history was not preserved exactly once'; END IF;
  IF (SELECT count(*) FROM public.payments WHERE invoice_id=v_invoice_id) <> 0 THEN RAISE EXCEPTION 'Expected advance created a receipt without confirmation'; END IF;
  IF (SELECT balance_paise FROM public.invoices WHERE id=v_invoice_id) <> 6500000 THEN RAISE EXCEPTION 'Invoice balance changed before receipt'; END IF;
  IF (SELECT balance_paise FROM public.advance_orders WHERE id=v_advance_id) <> 2000000 THEN RAISE EXCEPTION 'Expected advance balance is incorrect'; END IF;
  IF (SELECT sum(amount_paise) FROM public.emi_instalments WHERE emi_id=v_emi_id) <> 4500000 THEN RAISE EXCEPTION 'Instalment amount total is incorrect'; END IF;
  IF (SELECT array_agg(amount_paise ORDER BY instalment_number) FROM public.emi_instalments WHERE emi_id=v_emi_id) <> ARRAY[1200000::bigint,1500000::bigint,1800000::bigint] THEN RAISE EXCEPTION 'Uneven scheduled instalment amounts were not persisted'; END IF;
  IF (SELECT array_agg(due_date ORDER BY instalment_number) FROM public.emi_instalments WHERE emi_id=v_emi_id) <> ARRAY['2027-01-14'::date,'2027-02-14'::date,'2027-03-14'::date] THEN RAISE EXCEPTION 'Editable due dates were not persisted'; END IF;

  v_rejected := false;
  BEGIN
    PERFORM public.record_payment_atomic(v_invoice_id,null,null,100,'CASH','2026-12-14','Must use the schedule','DIRECT_INVOICE','generic-schedule-bypass-test');
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'This invoice has a payment schedule.%' THEN v_rejected := true; ELSE RAISE; END IF;
  END;
  IF NOT v_rejected THEN RAISE EXCEPTION 'Generic invoice payment bypassed its linked schedule'; END IF;
  IF (SELECT paid_paise FROM public.invoices WHERE id=v_invoice_id) <> 0 THEN RAISE EXCEPTION 'Rejected generic payment changed the invoice balance'; END IF;

  v_payment := public.record_invoice_schedule_payment_atomic('ADVANCE',v_advance_id,
    (SELECT id FROM public.advance_instalments WHERE advance_id=v_advance_id),2000000,
    'BANK_TRANSFER','2026-12-14','Verified local advance receipt',v_actor,v_advance_payment_key);
  IF public.record_invoice_schedule_payment_atomic('ADVANCE',v_advance_id,
      (SELECT id FROM public.advance_instalments WHERE advance_id=v_advance_id),2000000,
      'BANK_TRANSFER','2026-12-14','Verified local advance receipt',v_actor,v_advance_payment_key) <> v_payment THEN
    RAISE EXCEPTION 'Advance payment retry returned a different receipt';
  END IF;

  v_rejected := false;
  BEGIN
    PERFORM public.record_invoice_schedule_payment_atomic('ADVANCE',v_advance_id,
      (SELECT id FROM public.advance_instalments WHERE advance_id=v_advance_id),1900000,
      'BANK_TRANSFER','2026-12-14','Changed payload',v_actor,v_advance_payment_key);
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'This payment request key is already bound%' THEN v_rejected := true; ELSE RAISE; END IF;
  END;
  IF NOT v_rejected THEN RAISE EXCEPTION 'Scheduled payment key accepted a changed payload'; END IF;

  SELECT array_agg(id ORDER BY instalment_number) INTO v_instalments FROM public.emi_instalments WHERE emi_id=v_emi_id;
  v_payment := public.record_invoice_schedule_payment_atomic('EMI',v_emi_id,v_instalments[1],1200000,'CASH','2027-01-14','Instalment 1',v_actor,v_emi_key_1);
  IF (SELECT payment_id FROM public.emi_instalments WHERE id=v_instalments[1]) IS DISTINCT FROM v_payment THEN RAISE EXCEPTION 'First receipt was not linked to its instalment'; END IF;
  PERFORM public.record_invoice_schedule_payment_atomic('EMI',v_emi_id,v_instalments[2],1500000,'BANK_TRANSFER','2027-02-14','Instalment 2',v_actor,v_emi_key_2);
  PERFORM public.record_invoice_schedule_payment_atomic('EMI',v_emi_id,v_instalments[3],1800000,'BANK_TRANSFER','2027-03-14','Instalment 3',v_actor,v_emi_key_3);

  IF (SELECT paid_paise FROM public.invoices WHERE id=v_invoice_id) <> 6500000 OR (SELECT balance_paise FROM public.invoices WHERE id=v_invoice_id) <> 0 OR (SELECT status FROM public.invoices WHERE id=v_invoice_id) <> 'PAID' THEN RAISE EXCEPTION 'Invoice failed to settle at exactly ₹65,000'; END IF;
  IF (SELECT sum(amount_paise) FROM public.payments WHERE invoice_id=v_invoice_id AND reversed_at IS NULL) <> 6500000 THEN RAISE EXCEPTION 'Actual collections failed to reconcile to ₹65,000'; END IF;
  IF (SELECT status FROM public.emi_plans WHERE id=v_emi_id) <> 'COMPLETED' THEN RAISE EXCEPTION 'EMI plan did not settle'; END IF;
  IF (SELECT count(*) FROM public.invoices WHERE customer_id=v_customer AND invoice_type='EMI') <> 0 THEN RAISE EXCEPTION 'Invoice-linked instalments created duplicate invoices'; END IF;
  IF (SELECT count(*) FROM public.payments WHERE invoice_id=v_invoice_id) <> 4 THEN RAISE EXCEPTION 'Expected exactly one advance and three instalment receipts'; END IF;

  IF (public.create_invoice_with_payment_schedule_atomic(
    v_invoice_payload,v_invoice_items,v_schedule_payload,v_actor,v_invoice_key
  )->>'invoice_id')::uuid <> v_invoice_id THEN RAISE EXCEPTION 'Invoice create retry did not return the original invoice'; END IF;

  v_rejected := false;
  BEGIN
    PERFORM public.create_invoice_with_payment_schedule_atomic(
      v_invoice_payload,v_invoice_items,
      jsonb_set(v_schedule_payload,'{instalments,0,amount_paise}','1300000'::jsonb),
      v_actor,v_invoice_key
    );
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'This invoice request key is already bound%' THEN v_rejected := true; ELSE RAISE; END IF;
  END;
  IF NOT v_rejected THEN RAISE EXCEPTION 'Invoice schedule request key accepted a changed payload'; END IF;

  SELECT count(*) INTO v_before FROM public.invoices WHERE customer_id=v_customer;
  BEGIN
    PERFORM public.create_invoice_with_payment_schedule_atomic(
      jsonb_build_object('invoice_number','assigned atomically by the database','customer_id',v_customer,
        'business_division','WEB_DEV','invoice_type','TAX_INVOICE','subtotal_paise',1000000,
        'discount_paise',0,'gst_enabled',false,'gst_rate_percent',0,'cgst_paise',0,'sgst_paise',0,
        'igst_paise',0,'total_tax_paise',0,'total_paise',1000000,'issue_date','2026-12-14',
        'due_date','2027-01-14','company_snapshot','{}'::jsonb,'customer_snapshot','{}'::jsonb,
        'advance_applied_paise',0,'is_draft',false,'confirm_split_payments',false),
      jsonb_build_array(jsonb_build_object('description','Invalid schedule test','rate_paise',1000000,'quantity',1,'billing_timeline','ONE_TIME','discount_type','NONE','discount_value',0,'discount_paise',0,'amount_paise',1000000)),
      jsonb_build_object('arrangement','INSTALMENTS','advance_amount_paise',200000,'advance_due_date','2026-12-14','advance_received',false,
        'instalments',jsonb_build_array(jsonb_build_object('amount_paise',600000,'due_date','2027-01-14'),jsonb_build_object('amount_paise',100000,'due_date','2027-02-14'))),
      v_actor,v_invalid_key
    );
    RAISE EXCEPTION 'Mismatched schedule unexpectedly created an invoice';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM = 'Mismatched schedule unexpectedly created an invoice' THEN RAISE; END IF;
  END;
  SELECT count(*) INTO v_after FROM public.invoices WHERE customer_id=v_customer;
  IF v_before <> v_after THEN RAISE EXCEPTION 'Failed schedule left a partial invoice write'; END IF;

  -- Fail after the invoice, advance and EMI plan have been inserted. Every
  -- child row, request token and audit record must roll back together.
  SELECT count(*) INTO v_before FROM public.invoices WHERE customer_id=v_customer;
  SELECT count(*) INTO v_advances_before FROM public.advance_orders WHERE customer_id=v_customer;
  SELECT count(*) INTO v_plans_before FROM public.emi_plans WHERE customer_id=v_customer;
  SELECT count(*) INTO v_instalments_before FROM public.emi_instalments;
  SELECT count(*) INTO v_payments_before FROM public.payments WHERE customer_id=v_customer;
  SELECT count(*) INTO v_schedule_requests_before FROM public.invoice_payment_schedule_requests;
  SELECT count(*) INTO v_creation_requests_before FROM public.invoice_creation_requests;
  SELECT count(*) INTO v_advance_requests_before FROM public.advance_creation_requests;
  SELECT count(*) INTO v_emi_requests_before FROM public.emi_creation_requests;
  SELECT count(*) INTO v_audit_before FROM public.audit_logs;
  v_rejected := false;
  BEGIN
    PERFORM public.create_invoice_with_payment_schedule_atomic(
      jsonb_build_object('invoice_number','assigned atomically by the database','customer_id',v_customer,
        'business_division','WEB_DEV','invoice_type','TAX_INVOICE','subtotal_paise',1000000,
        'discount_paise',0,'gst_enabled',false,'gst_rate_percent',0,'cgst_paise',0,'sgst_paise',0,
        'igst_paise',0,'total_tax_paise',0,'total_paise',1000000,'issue_date','2026-12-14',
        'due_date','2027-03-14','company_snapshot','{}'::jsonb,'customer_snapshot','{}'::jsonb,
        'advance_applied_paise',0,'is_draft',false,'confirm_split_payments',false),
      jsonb_build_array(jsonb_build_object('description','Late rollback test','rate_paise',1000000,'quantity',1,'billing_timeline','ONE_TIME','discount_type','NONE','discount_value',0,'discount_paise',0,'amount_paise',1000000)),
      jsonb_build_object('arrangement','INSTALMENTS','advance_amount_paise',200000,'advance_due_date','2026-12-14',
        'advance_received',true,'advance_payment_mode','INVALID_MODE','advance_payment_date','2026-12-14',
        'instalments',jsonb_build_array(jsonb_build_object('amount_paise',400000,'due_date','2027-01-14'),jsonb_build_object('amount_paise',400000,'due_date','2027-02-14'))),
      v_actor,'55555555-5555-4555-8555-555555555555'
    );
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'Choose Bank Transfer / UPI or Cash%' THEN v_rejected := true; ELSE RAISE; END IF;
  END;
  IF NOT v_rejected THEN RAISE EXCEPTION 'Late failure scenario was not rejected'; END IF;
  SELECT count(*) INTO v_after FROM public.invoices WHERE customer_id=v_customer;
  SELECT count(*) INTO v_advances_after FROM public.advance_orders WHERE customer_id=v_customer;
  SELECT count(*) INTO v_plans_after FROM public.emi_plans WHERE customer_id=v_customer;
  SELECT count(*) INTO v_instalments_after FROM public.emi_instalments;
  SELECT count(*) INTO v_payments_after FROM public.payments WHERE customer_id=v_customer;
  SELECT count(*) INTO v_schedule_requests_after FROM public.invoice_payment_schedule_requests;
  SELECT count(*) INTO v_creation_requests_after FROM public.invoice_creation_requests;
  SELECT count(*) INTO v_advance_requests_after FROM public.advance_creation_requests;
  SELECT count(*) INTO v_emi_requests_after FROM public.emi_creation_requests;
  SELECT count(*) INTO v_audit_after FROM public.audit_logs;
  IF v_before <> v_after OR v_advances_before <> v_advances_after OR v_plans_before <> v_plans_after
    OR v_instalments_before <> v_instalments_after OR v_payments_before <> v_payments_after
    OR v_schedule_requests_before <> v_schedule_requests_after OR v_creation_requests_before <> v_creation_requests_after
    OR v_advance_requests_before <> v_advance_requests_after OR v_emi_requests_before <> v_emi_requests_after
    OR v_audit_before <> v_audit_after THEN
    RAISE EXCEPTION 'Late schedule failure left a partial invoice, obligation, receipt, request or audit write';
  END IF;

  v_partial_result := public.create_invoice_with_payment_schedule_atomic(
    jsonb_build_object('invoice_number','assigned atomically by the database','customer_id',v_customer,
      'business_division','WEB_DEV','invoice_type','TAX_INVOICE','subtotal_paise',1000000,
      'discount_paise',0,'gst_enabled',false,'gst_rate_percent',0,'cgst_paise',0,'sgst_paise',0,
      'igst_paise',0,'total_tax_paise',0,'total_paise',1000000,'issue_date','2026-12-14',
      'due_date','2027-01-14','company_snapshot','{}'::jsonb,'customer_snapshot','{}'::jsonb,
      'advance_applied_paise',0,'is_draft',false,'confirm_split_payments',false),
    jsonb_build_array(jsonb_build_object('description','Partial payment test','rate_paise',1000000,'quantity',1,'billing_timeline','ONE_TIME','discount_type','NONE','discount_value',0,'discount_paise',0,'amount_paise',1000000)),
    jsonb_build_object('arrangement','PARTIAL','advance_amount_paise',500000,'advance_due_date','2026-12-14',
      'advance_received',true,'advance_payment_mode','CASH','advance_payment_date','2026-12-14',
      'advance_payment_reference','Actual test receipt','instalments','[]'::jsonb),
    v_actor,v_partial_key
  );
  IF (SELECT paid_paise FROM public.invoices WHERE id=(v_partial_result->>'invoice_id')::uuid) <> 500000 THEN RAISE EXCEPTION 'Explicit initial receipt did not update the original invoice'; END IF;
  IF (SELECT count(*) FROM public.payments WHERE invoice_id=(v_partial_result->>'invoice_id')::uuid AND allocation_type='ADVANCE_DEPOSIT') <> 1 THEN RAISE EXCEPTION 'Expected one linked advance receipt'; END IF;
END $$;

ROLLBACK;
