-- Fix column names in process_advance_refund_atomic (advance_allocations uses advance_id and amount_paise)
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

  select coalesce(sum(amount_paise), 0) into v_allocated
  from public.advance_allocations where advance_id = p_advance_id;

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
