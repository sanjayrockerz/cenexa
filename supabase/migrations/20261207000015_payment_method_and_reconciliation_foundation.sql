-- CLADVISE-02B: new financial entries use exactly two payment methods.
-- Historical rows are preserved; these guards only reject unsupported new inserts.

create or replace function public.assert_new_payment_method()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_method text;
begin
  v_method := coalesce(to_jsonb(new)->>'payment_mode', to_jsonb(new)->>'refund_mode', to_jsonb(new)->>'payment_method', to_jsonb(new)->>'payout_method');
  if v_method is not null and v_method not in ('BANK_TRANSFER', 'CASH', 'CREDIT_NOTE', 'INTERNAL_RECOVERY') then
    raise exception 'Unsupported new payment method. Use Bank Transfer / UPI or Cash.' using errcode = '22023';
  end if;
  return new;
end;
$$;

drop trigger if exists payments_new_payment_method_guard on public.payments;
create trigger payments_new_payment_method_guard before insert on public.payments
for each row execute function public.assert_new_payment_method();

drop trigger if exists company_expenses_new_payment_method_guard on public.company_expenses;
create trigger company_expenses_new_payment_method_guard before insert on public.company_expenses
for each row execute function public.assert_new_payment_method();

drop trigger if exists refunds_new_payment_method_guard on public.refunds;
create trigger refunds_new_payment_method_guard before insert on public.refunds
for each row execute function public.assert_new_payment_method();

drop trigger if exists referral_payouts_new_payment_method_guard on public.referral_payouts;
create trigger referral_payouts_new_payment_method_guard before insert on public.referral_payouts
for each row execute function public.assert_new_payment_method();

drop trigger if exists payroll_new_payment_method_guard on public.worker_payroll_ledger;
create trigger payroll_new_payment_method_guard before insert on public.worker_payroll_ledger
for each row execute function public.assert_new_payment_method();

create index if not exists idx_payments_payment_date_active on public.payments(payment_date, business_division) where reversed_at is null;
create index if not exists idx_refunds_processed_at_active on public.refunds(processed_at, business_division) where status = 'PROCESSED';
create index if not exists idx_company_expenses_settlement_date on public.company_expenses(expense_date, payment_status, business_division);
create index if not exists idx_worker_payroll_entry_date_type on public.worker_payroll_ledger(entry_date, entry_type, business_division);
create index if not exists idx_referral_payouts_date on public.referral_payouts(payout_date);

comment on function public.assert_new_payment_method() is 'CLADVISE-02B: preserves historical payment modes while rejecting unsupported new financial entries';
