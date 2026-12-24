\set ON_ERROR_STOP on
do $$
declare v_project uuid := '22222222-2222-2222-2222-222222222222';
        v_customer uuid := '11111111-1111-1111-1111-111111111111';
        v_first uuid;
        v_second uuid;
        v_third uuid;
        v_advance uuid;
        v_expense uuid;
begin
  v_first := public.record_project_payment_atomic(v_project,v_customer,null,'ADVANCE',500000,'BANK_TRANSFER','2026-12-20','initial','phase6-payment-1');
  v_second := public.record_project_payment_atomic(v_project,v_customer,null,'SETTLEMENT',300000,'CASH','2026-12-22','second','phase6-payment-2');
  v_third := public.record_project_payment_atomic(v_project,v_customer,null,'SETTLEMENT',200000,'BANK_TRANSFER','2026-12-24','final','phase6-payment-3');
  if (select count(*) from public.payments where project_id=v_project and reversed_at is null) <> 3 then raise exception 'Expected three actual receipts'; end if;
  if (select sum(amount_paise) from public.payments where project_id=v_project and reversed_at is null) <> 1000000 then raise exception 'Project receipts mismatch'; end if;
  if public.record_project_payment_atomic(v_project,v_customer,null,'ADVANCE',500000,'BANK_TRANSFER','2026-12-20','initial','phase6-payment-1') <> v_first then raise exception 'Idempotent replay failed'; end if;
  select id into v_advance from public.advance_orders where project_id=v_project;
  if (select received_paise from public.advance_orders where id=v_advance) <> 500000 then raise exception 'Advance total mismatch'; end if;
  perform public.edit_payment_atomic(v_second,250000,'BANK_TRANSFER','2026-12-23','corrected','Correcting payment date');
  if (select count(*) from public.payments where project_id=v_project) <> 3 then raise exception 'Payment edit duplicated receipt'; end if;
  if (select sum(amount_paise) from public.payments where project_id=v_project) <> 950000 then raise exception 'Payment edit did not change total'; end if;
  perform public.edit_payment_atomic(v_first,450000,'CASH','2026-12-20','corrected advance','Correcting advance amt');
  if (select received_paise from public.advance_orders where id=v_advance) <> 450000 then raise exception 'Advance correction mismatch'; end if;
  insert into public.company_expenses(category,business_division,vendor_name,amount_paise,payment_mode,payment_status,paid_paise,expense_date,shared_web_dev_percent,shared_digital_mkt_percent)
  values ('SOFTWARE','SHARED','Vendor',500000,'BANK_TRANSFER','PAID',500000,'2026-12-24',50,50) returning id into v_expense;
  perform public.edit_expense_atomic(v_expense, jsonb_build_object('category','SOFTWARE','business_division','SHARED','vendor_name','Vendor','amount_paise',600000,'payment_mode','BANK_TRANSFER','payment_status','PAID','expense_date','2026-12-24','shared_web_dev_percent',50,'shared_digital_mkt_percent',50,'notes','updated'), 'Correcting vendor bill');
  if (select paid_paise from public.company_expenses where id=v_expense) <> 600000 then raise exception 'Expense paid amount mismatch'; end if;
  perform public.cancel_expense_atomic(v_expense, 'Duplicate vendor bill');
  if (select payment_status from public.company_expenses where id=v_expense) <> 'REVERSED' then raise exception 'Expense cancellation failed'; end if;
  if (select count(*) from public.audit_logs where action in ('EDIT_PAYMENT','EDIT_EXPENSE','CANCEL_EXPENSE')) <> 4 then raise exception 'Correction audit missing'; end if;
  begin
    insert into public.refunds(refund_amount_paise) values (100);
    raise exception 'Retired refunds insert succeeded';
  exception when raise_exception then
    if sqlerrm = 'Retired refunds insert succeeded' then raise; end if;
  end;
end $$;
