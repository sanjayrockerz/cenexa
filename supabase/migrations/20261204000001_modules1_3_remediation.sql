-- Modules 1-3 Remediation Migration:
--   M3.2: Link refunds to specific payments & advance orders
--   M3.3: Distinct refund_status & refunded_paise on invoices
--   M3.5: Direct advance-order refund RPC (process_advance_refund_atomic)
--   M3.6: Automatic referral commission adjustment on refund
--   M3.8: Payment reversal RPC (reverse_payment_atomic)
-- Forward-only, non-destructive.

alter table public.invoices
  add column if not exists refunded_paise bigint not null default 0,
  add column if not exists refund_status text not null default 'NONE'
    check (refund_status in ('NONE', 'PARTIALLY_REFUNDED', 'FULLY_REFUNDED'));

alter table public.refunds
  add column if not exists payment_id uuid references public.payments(id) on delete set null,
  add column if not exists advance_order_id uuid references public.advance_orders(id) on delete set null,
  add column if not exists refund_type text not null default 'INVOICE_REFUND'
    check (refund_type in ('INVOICE_REFUND', 'ADVANCE_REFUND', 'PAYMENT_REVERSAL'));

alter table public.refunds
  alter column invoice_id drop not null;

-- Update process_refund_atomic with optional payment_id, distinct refund_status, and automatic referral reversal
create or replace function public.process_refund_atomic(
  p_invoice_id uuid,
  p_amount_paise bigint,
  p_refund_mode text,
  p_reason text,
  p_payment_id uuid default null
)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_invoice public.invoices%rowtype;
  v_payment public.payments%rowtype;
  v_refund_id uuid;
  v_paid bigint;
  v_new_balance bigint;
  v_new_refunded bigint;
  v_ref_comm record;
  v_rev_amount bigint;
begin
  if not public.is_authorized_financial_caller() then raise exception 'Financial administrator access required'; end if;
  if p_amount_paise is null or p_amount_paise <= 0 then raise exception 'Refund amount must be positive'; end if;

  select * into v_invoice from public.invoices where id = p_invoice_id for update;
  if not found then raise exception 'Target invoice not found'; end if;
  if p_amount_paise > v_invoice.paid_paise then raise exception 'Refund exceeds collected amount'; end if;

  if p_payment_id is not null then
    select * into v_payment from public.payments where id = p_payment_id and invoice_id = p_invoice_id for update;
    if not found then raise exception 'Original payment does not belong to target invoice'; end if;
    if p_amount_paise > v_payment.amount_paise then raise exception 'Refund exceeds selected payment amount'; end if;
  end if;

  insert into public.refunds(
    refund_number, invoice_id, payment_id, customer_id, business_division,
    refund_amount_paise, refund_mode, reason, status, refund_type, processed_at
  )
  values (
    'RFD-' || lpad(nextval('public.ref_code_seq')::text, 6, '0'),
    p_invoice_id, p_payment_id, v_invoice.customer_id, v_invoice.business_division,
    p_amount_paise, p_refund_mode, p_reason, 'PROCESSED', 'INVOICE_REFUND', timezone('utc', now())
  )
  returning id into v_refund_id;

  v_paid := v_invoice.paid_paise - p_amount_paise;
  v_new_refunded := coalesce(v_invoice.refunded_paise, 0) + p_amount_paise;
  v_new_balance := greatest(0, v_invoice.total_paise - v_paid - coalesce(v_invoice.advance_applied_paise, 0));

  update public.invoices set
    paid_paise = v_paid,
    refunded_paise = v_new_refunded,
    balance_paise = v_new_balance,
    refund_status = case when v_paid = 0 then 'FULLY_REFUNDED' else 'PARTIALLY_REFUNDED' end,
    status = case when v_paid = 0 then 'REFUNDED' else 'PART_PAID' end,
    updated_at = timezone('utc', now())
  where id = p_invoice_id;

  -- Automatic proportional referral commission reversal if an accrual exists for the payment/invoice
  for v_ref_comm in
    select rc.*, rp.balance_paise, rp.earned_paise
    from public.referral_commissions rc
    join public.referral_partners rp on rp.id = rc.partner_id
    where rc.event_type = 'ACCRUAL'
      and (
        (p_payment_id is not null and rc.payment_id = p_payment_id)
        or (rc.invoice_id = p_invoice_id)
      )
  loop
    v_rev_amount := least(v_ref_comm.amount_paise, p_amount_paise);
    if v_rev_amount > 0 then
      insert into public.referral_commissions(
        partner_id, payment_id, invoice_id, event_type, amount_paise, notes, idempotency_key
      ) values (
        v_ref_comm.partner_id, v_ref_comm.payment_id, p_invoice_id, 'REVERSAL_ADJUSTMENT',
        v_rev_amount, 'Auto-reversal on refund ' || v_refund_id::text,
        'auto-rev-' || v_refund_id::text || '-' || v_ref_comm.id::text
      ) on conflict (idempotency_key) do nothing;

      update public.referral_partners
      set earned_paise = greatest(0, earned_paise - v_rev_amount),
          balance_paise = greatest(0, balance_paise - v_rev_amount)
      where id = v_ref_comm.partner_id;
    end if;
  end loop;

  return v_refund_id;
end $$;

-- Direct Advance-Order Refund (M3.5)
create or replace function public.process_advance_refund_atomic(
  p_advance_id uuid,
  p_amount_paise bigint,
  p_refund_mode text,
  p_reason text
)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_adv public.advance_orders%rowtype;
  v_allocated bigint;
  v_refundable bigint;
  v_refund_id uuid;
  v_new_received bigint;
  v_new_balance bigint;
begin
  if not public.is_authorized_financial_caller() then raise exception 'Financial administrator access required'; end if;
  if p_amount_paise is null or p_amount_paise <= 0 then raise exception 'Refund amount must be positive'; end if;

  select * into v_adv from public.advance_orders where id = p_advance_id for update;
  if not found then raise exception 'Advance order not found'; end if;

  select coalesce(sum(allocated_paise), 0) into v_allocated
  from public.advance_allocations where advance_order_id = p_advance_id;

  v_refundable := greatest(0, coalesce(v_adv.received_paise, 0) - v_allocated);
  if p_amount_paise > v_refundable then
    raise exception 'Refund exceeds unallocated received advance balance';
  end if;

  insert into public.refunds(
    refund_number, advance_order_id, customer_id, business_division,
    refund_amount_paise, refund_mode, reason, status, refund_type, processed_at
  )
  values (
    'RFD-' || lpad(nextval('public.ref_code_seq')::text, 6, '0'),
    p_advance_id, v_adv.customer_id, v_adv.business_division,
    p_amount_paise, p_refund_mode, p_reason, 'PROCESSED', 'ADVANCE_REFUND', timezone('utc', now())
  )
  returning id into v_refund_id;

  v_new_received := v_adv.received_paise - p_amount_paise;
  v_new_balance := greatest(0, v_adv.total_order_value_paise - v_new_received);
  update public.advance_orders
  set received_paise = v_new_received,
      balance_paise = v_new_balance,
      status = case when v_new_received = 0 then 'OPEN' when v_new_balance = 0 then 'SETTLED' else 'PARTLY_PAID' end,
      updated_at = timezone('utc', now())
  where id = p_advance_id;

  return v_refund_id;
end $$;

-- Payment Reversal (M3.8) — reverses an erroneously recorded payment without creating a cash refund
create or replace function public.reverse_payment_atomic(
  p_payment_id uuid,
  p_reason text
)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_pay public.payments%rowtype;
  v_inv public.invoices%rowtype;
  v_new_paid bigint;
  v_new_bal bigint;
begin
  if not public.is_authorized_financial_caller() then raise exception 'Financial administrator access required'; end if;
  select * into v_pay from public.payments where id = p_payment_id for update;
  if not found then raise exception 'Payment not found'; end if;

  if v_pay.invoice_id is not null then
    select * into v_inv from public.invoices where id = v_pay.invoice_id for update;
    if found then
      v_new_paid := greatest(0, v_inv.paid_paise - v_pay.amount_paise);
      v_new_bal := greatest(0, v_inv.total_paise - v_new_paid - coalesce(v_inv.advance_applied_paise, 0));
      update public.invoices
      set paid_paise = v_new_paid,
          balance_paise = v_new_bal,
          status = case when v_new_bal = 0 then 'PAID' when v_new_paid > 0 then 'PART_PAID' else 'PENDING' end,
          updated_at = timezone('utc', now())
      where id = v_inv.id;
    end if;
  end if;

  delete from public.payments where id = p_payment_id;
end $$;

grant execute on function public.process_refund_atomic(uuid, bigint, text, text, uuid) to authenticated;
grant execute on function public.process_advance_refund_atomic(uuid, bigint, text, text) to authenticated;
grant execute on function public.reverse_payment_atomic(uuid, text) to authenticated;
