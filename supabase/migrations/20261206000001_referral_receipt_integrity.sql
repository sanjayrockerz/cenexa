-- Cenexa Systems: close referral receipt eligibility and reversal integrity gaps.
-- Forward-only. No production records are changed by this migration.

create or replace function public.accrue_referral_commission_on_payment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_partner public.referral_partners%rowtype;
  v_invoice public.invoices%rowtype;
  v_amount bigint;
  v_commission_id uuid;
  v_remaining_cap bigint;
  v_actor text;
begin
  -- Only realized receipts can earn commission. Unallocated advances and
  -- on-account collections are liabilities until they are allocated to an invoice.
  if new.invoice_id is null
     or new.amount_paise is null
     or new.amount_paise <= 0
     or coalesce(new.allocation_type, 'ON_ACCOUNT') not in (
       'DIRECT_INVOICE', 'ADVANCE_SETTLEMENT', 'CREDIT_INSTALLMENT', 'EMI_INSTALLMENT'
     ) then
    return new;
  end if;

  select * into v_invoice
  from public.invoices
  where id = new.invoice_id;

  if not found or v_invoice.customer_id is distinct from new.customer_id
     or v_invoice.status in ('DRAFT', 'CANCELLED', 'REFUNDED') then
    return new;
  end if;

  v_actor := nullif(current_setting('request.jwt.claim.email', true), '');

  for v_partner in
    select *
    from public.referral_partners
    where referred_customer_id = new.customer_id
      and (effective_from is null or new.payment_date >= effective_from)
      and (effective_to is null or new.payment_date <= effective_to)
    for update
  loop
    if v_partner.policy_type = 'FIRST_ORDER'
       and exists (
         select 1
         from public.referral_commissions
         where partner_id = v_partner.id
           and event_type = 'ACCRUAL'
       ) then
      continue;
    end if;

    v_amount := case
      when v_partner.commission_type = 'PERCENTAGE'
        then round((new.amount_paise::numeric * v_partner.commission_value) / 100)::bigint
      else round(v_partner.commission_value * 100)::bigint
    end;

    if v_partner.policy_type = 'CAPPED' and v_partner.cap_paise is not null then
      v_remaining_cap := greatest(0, v_partner.cap_paise - coalesce(v_partner.earned_paise, 0));
      v_amount := least(v_amount, v_remaining_cap);
    end if;

    if v_amount <= 0 then
      continue;
    end if;

    insert into public.referral_commissions(
      partner_id, payment_id, invoice_id, event_type, amount_paise,
      notes, idempotency_key, actor_email, event_date
    ) values (
      v_partner.id, new.id, new.invoice_id, 'ACCRUAL', v_amount,
      'Automatic commission accrual on eligible realized receipt',
      'auto-referral-' || v_partner.id::text || '-' || new.id::text,
      v_actor, new.payment_date
    ) on conflict do nothing
    returning id into v_commission_id;

    if v_commission_id is not null then
      update public.referral_partners
      set earned_paise = coalesce(earned_paise, 0) + v_amount,
          balance_paise = greatest(0, coalesce(earned_paise, 0) + v_amount - coalesce(paid_paise, 0)),
          status = 'ACTIVE'
      where id = v_partner.id;
    end if;
  end loop;

  return new;
end;
$$;

drop trigger if exists trg_auto_referral_accrual_on_payment on public.payments;
create trigger trg_auto_referral_accrual_on_payment
after insert on public.payments
for each row execute function public.accrue_referral_commission_on_payment();

grant execute on function public.accrue_referral_commission_on_payment() to authenticated;
