-- Refund referral accruals proportionally and prevent selected-payment over-refunds.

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
  v_payment_refunded bigint;
  v_ref_comm record;
  v_reversal bigint;
  v_inserted_id uuid;
begin
  if not public.is_authorized_financial_caller() then raise exception 'Financial administrator access required'; end if;
  if p_amount_paise is null or p_amount_paise <= 0 then raise exception 'Refund amount must be positive'; end if;

  select * into v_invoice from public.invoices where id = p_invoice_id for update;
  if not found then raise exception 'Target invoice not found'; end if;
  if p_amount_paise > v_invoice.paid_paise then raise exception 'Refund exceeds collected amount'; end if;

  if p_payment_id is not null then
    select * into v_payment from public.payments where id = p_payment_id and invoice_id = p_invoice_id for update;
    if not found then raise exception 'Original payment does not belong to target invoice'; end if;
    select coalesce(sum(refund_amount_paise), 0) into v_payment_refunded
    from public.refunds where payment_id = p_payment_id and status = 'PROCESSED';
    if p_amount_paise + v_payment_refunded > v_payment.amount_paise then
      raise exception 'Refund exceeds remaining selected payment amount';
    end if;
  end if;

  insert into public.refunds(
    refund_number, invoice_id, payment_id, customer_id, business_division,
    refund_amount_paise, refund_mode, reason, status, refund_type, processed_at
  ) values (
    'RFD-' || lpad(nextval('public.ref_code_seq')::text, 6, '0'),
    p_invoice_id, p_payment_id, v_invoice.customer_id, v_invoice.business_division,
    p_amount_paise, p_refund_mode, p_reason, 'PROCESSED', 'INVOICE_REFUND', timezone('utc', now())
  ) returning id into v_refund_id;

  v_paid := v_invoice.paid_paise - p_amount_paise;
  v_new_refunded := coalesce(v_invoice.refunded_paise, 0) + p_amount_paise;
  v_new_balance := greatest(0, v_invoice.total_paise - v_paid - coalesce(v_invoice.advance_applied_paise, 0));
  update public.invoices set
    paid_paise = v_paid, refunded_paise = v_new_refunded, balance_paise = v_new_balance,
    refund_status = case when v_paid = 0 then 'FULLY_REFUNDED' else 'PARTIALLY_REFUNDED' end,
    status = case when v_paid = 0 then 'REFUNDED' else 'PART_PAID' end,
    updated_at = timezone('utc', now())
  where id = p_invoice_id;

  for v_ref_comm in
    select rc.*, p.amount_paise as receipt_amount_paise
    from public.referral_commissions rc
    left join public.payments p on p.id = rc.payment_id
    where rc.event_type = 'ACCRUAL'
      and ((p_payment_id is not null and rc.payment_id = p_payment_id)
        or (p_payment_id is null and rc.invoice_id = p_invoice_id))
  loop
    if p_payment_id is not null and v_ref_comm.receipt_amount_paise > 0 then
      v_reversal := floor(v_ref_comm.amount_paise::numeric * p_amount_paise / v_ref_comm.receipt_amount_paise);
    elsif v_invoice.paid_paise + p_amount_paise > 0 then
      v_reversal := floor(v_ref_comm.amount_paise::numeric * p_amount_paise / (v_invoice.paid_paise + p_amount_paise));
    else
      v_reversal := 0;
    end if;
    v_reversal := least(v_ref_comm.amount_paise, greatest(0, v_reversal));
    if v_reversal > 0 then
      v_inserted_id := null;
      insert into public.referral_commissions(
        partner_id, payment_id, invoice_id, event_type, amount_paise, notes, idempotency_key
      ) values (
        v_ref_comm.partner_id, v_ref_comm.payment_id, p_invoice_id, 'REVERSAL_ADJUSTMENT',
        v_reversal, 'Auto-reversal on refund ' || v_refund_id::text,
        'auto-rev-' || v_refund_id::text || '-' || v_ref_comm.id::text
      ) on conflict (idempotency_key) do nothing returning id into v_inserted_id;
      if v_inserted_id is not null then
        update public.referral_partners
        set earned_paise = greatest(0, earned_paise - v_reversal),
            balance_paise = greatest(0, balance_paise - v_reversal)
        where id = v_ref_comm.partner_id;
      end if;
    end if;
  end loop;
  return v_refund_id;
end $$;

