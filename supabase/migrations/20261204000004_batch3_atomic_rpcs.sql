-- Batch 3 atomic RPCs for Payroll, Referral Payouts, and Recoverable Client Spend Reimbursements

create or replace function public.record_payroll_entry_atomic(
  p_worker_id uuid,
  p_project_id uuid,
  p_business_division text,
  p_entry_type text,
  p_period_month text,
  p_amount_paise bigint,
  p_payment_method text,
  p_reference_note text,
  p_notes text,
  p_idempotency_key text,
  p_actor_email text,
  p_entry_date date
)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_existing_id uuid;
  v_earned bigint := 0;
  v_payouts bigint := 0;
  v_adv_given bigint := 0;
  v_adv_rec bigint := 0;
  v_out_liab bigint := 0;
  v_out_adv bigint := 0;
  v_code text;
  v_new_id uuid;
begin
  if not public.is_authorized_financial_caller() then
    raise exception 'Financial administrator access required';
  end if;
  if p_amount_paise is null or p_amount_paise <= 0 then
    raise exception 'Payroll amount must be positive';
  end if;

  if p_idempotency_key is not null then
    select id into v_existing_id from public.worker_payroll_ledger where idempotency_key = p_idempotency_key;
    if found then
      return v_existing_id;
    end if;
  end if;

  perform 1 from public.workers where id = p_worker_id for update;
  if not found then
    raise exception 'Worker not found';
  end if;

  -- Prevent duplicate SALARY_ACCRUAL for the same worker and period_month
  if p_entry_type = 'SALARY_ACCRUAL' and p_period_month is not null and btrim(p_period_month) <> '' then
    if exists (
      select 1 from public.worker_payroll_ledger
      where worker_id = p_worker_id
        and entry_type = 'SALARY_ACCRUAL'
        and period_month = p_period_month
    ) then
      raise exception 'Salary accrual already recorded for worker in period %', p_period_month;
    end if;
  end if;

  select
    coalesce(sum(case when entry_type in ('SALARY_ACCRUAL','PROJECT_COMPENSATION','INCENTIVE_ACCRUAL','ADJUSTMENT') then amount_paise else 0 end), 0),
    coalesce(sum(case when entry_type = 'PAYOUT' then amount_paise else 0 end), 0),
    coalesce(sum(case when entry_type = 'ADVANCE_GIVEN' then amount_paise else 0 end), 0),
    coalesce(sum(case when entry_type = 'ADVANCE_RECOVERY' then amount_paise else 0 end), 0)
  into v_earned, v_payouts, v_adv_given, v_adv_rec
  from public.worker_payroll_ledger
  where worker_id = p_worker_id;

  v_out_liab := greatest(0, v_earned - v_payouts - v_adv_rec);
  v_out_adv := greatest(0, v_adv_given - v_adv_rec);

  if p_entry_type in ('PAYOUT', 'ADVANCE_RECOVERY') and p_amount_paise > v_out_liab then
    raise exception 'Amount (% paise) exceeds worker outstanding payable liability (% paise)', p_amount_paise, v_out_liab;
  end if;
  if p_entry_type = 'ADVANCE_RECOVERY' and p_amount_paise > v_out_adv then
    raise exception 'Advance recovery (% paise) exceeds worker unrecovered advance balance (% paise)', p_amount_paise, v_out_adv;
  end if;

  v_code := 'PAYL-' || lpad(nextval('public.ref_code_seq')::text, 6, '0');
  insert into public.worker_payroll_ledger(
    entry_code, worker_id, project_id, business_division, entry_type, period_month,
    amount_paise, payment_method, reference_note, notes, idempotency_key, actor_email, entry_date
  )
  values (
    v_code, p_worker_id, p_project_id, p_business_division, p_entry_type, nullif(btrim(p_period_month), ''),
    p_amount_paise, p_payment_method, nullif(btrim(p_reference_note), ''), nullif(btrim(p_notes), ''),
    p_idempotency_key, p_actor_email, coalesce(p_entry_date, current_date)
  )
  returning id into v_new_id;

  return v_new_id;
end;
$$;

create or replace function public.record_referral_payout_atomic(
  p_partner_id uuid,
  p_amount_paise bigint,
  p_payment_mode text,
  p_reference_note text
)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_partner public.referral_partners%rowtype;
  v_payout_id uuid;
  v_new_paid bigint;
  v_new_bal bigint;
  v_mode text;
begin
  if not public.is_authorized_financial_caller() then
    raise exception 'Financial administrator access required';
  end if;
  if p_amount_paise is null or p_amount_paise <= 0 then
    raise exception 'Payout amount must be positive';
  end if;

  select * into v_partner from public.referral_partners where id = p_partner_id for update;
  if not found then
    raise exception 'Referral partner not found';
  end if;
  if p_amount_paise > coalesce(v_partner.balance_paise, 0) then
    raise exception 'Invalid payout amount: exceeds referral commission balance';
  end if;

  v_mode := case when p_payment_mode = 'UPI_QR' then 'UPI' else p_payment_mode end;

  insert into public.referral_payouts(partner_id, amount_paise, payment_mode, reference_note, payout_date)
  values (p_partner_id, p_amount_paise, v_mode, nullif(btrim(p_reference_note), ''), current_date)
  returning id into v_payout_id;

  v_new_paid := coalesce(v_partner.paid_paise, 0) + p_amount_paise;
  v_new_bal := greatest(0, coalesce(v_partner.earned_paise, 0) - v_new_paid);

  update public.referral_partners
  set paid_paise = v_new_paid,
      balance_paise = v_new_bal,
      status = case when v_new_bal = 0 then 'SETTLED' else 'ACTIVE' end
  where id = p_partner_id;

  return v_payout_id;
end;
$$;

create or replace function public.record_recoverable_reimbursement_atomic(
  p_spend_id uuid,
  p_invoice_id uuid,
  p_amount_paise bigint,
  p_reference_note text,
  p_idempotency_key text,
  p_actor_email text
)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_spend public.client_spends%rowtype;
  v_existing_id uuid;
  v_recovered bigint := 0;
  v_remaining bigint := 0;
  v_new_id uuid;
begin
  if not public.is_authorized_financial_caller() then
    raise exception 'Financial administrator access required';
  end if;
  if p_amount_paise is null or p_amount_paise <= 0 then
    raise exception 'Reimbursement amount must be positive';
  end if;

  if p_idempotency_key is not null then
    select id into v_existing_id from public.client_spend_recoveries where idempotency_key = p_idempotency_key;
    if found then
      return v_existing_id;
    end if;
  end if;

  select * into v_spend from public.client_spends where id = p_spend_id for update;
  if not found then
    raise exception 'Client spend record not found';
  end if;
  if v_spend.funding_type <> 'RECOVERABLE_POST_PAY' then
    raise exception 'Reimbursement recovery only applies to agency-funded recoverable expenditure';
  end if;

  select coalesce(sum(amount_paise), 0) into v_recovered
  from public.client_spend_recoveries
  where spend_id = p_spend_id;

  v_remaining := greatest(0, coalesce(v_spend.amount_paise, 0) - v_recovered);
  if p_amount_paise > v_remaining then
    raise exception 'Invalid reimbursement: % paise exceeds remaining recoverable amount (% paise)', p_amount_paise, v_remaining;
  end if;

  insert into public.client_spend_recoveries(
    spend_id, invoice_id, amount_paise, recovery_date, reference_note, idempotency_key, actor_email
  )
  values (
    p_spend_id, p_invoice_id, p_amount_paise, current_date, nullif(btrim(p_reference_note), ''),
    p_idempotency_key, p_actor_email
  )
  returning id into v_new_id;

  if v_recovered + p_amount_paise >= coalesce(v_spend.amount_paise, 0) then
    update public.client_spends set status = 'RECOVERED' where id = p_spend_id;
  end if;

  return v_new_id;
end;
$$;

grant execute on function public.record_payroll_entry_atomic(uuid, uuid, text, text, text, bigint, text, text, text, text, text, date) to authenticated;
grant execute on function public.record_referral_payout_atomic(uuid, bigint, text, text) to authenticated;
grant execute on function public.record_recoverable_reimbursement_atomic(uuid, uuid, bigint, text, text, text) to authenticated;
