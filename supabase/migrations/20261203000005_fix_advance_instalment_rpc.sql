-- Forward-only fix for settle_advance_instalment_atomic column & status check
create or replace function public.settle_advance_instalment_atomic(
  p_advance_id uuid,
  p_instalment_id uuid,
  p_payment_mode text,
  p_payment_date date default current_date,
  p_idempotency_key text default null
)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_adv public.advance_orders%rowtype;
  v_inst public.advance_instalments%rowtype;
  v_payment_id uuid;
  v_received bigint;
  v_balance bigint;
begin
  if not public.is_authorized_financial_caller() then raise exception 'Financial administrator access required'; end if;
  select * into v_adv from public.advance_orders where id = p_advance_id for update;
  if not found then raise exception 'Advance order not found'; end if;
  select * into v_inst from public.advance_instalments where id = p_instalment_id and advance_id = p_advance_id for update;
  if not found then raise exception 'Advance instalment not found'; end if;
  if v_inst.status = 'PAID' then raise exception 'Advance instalment is already paid'; end if;
  v_payment_id := public.record_payment_atomic(null, v_adv.customer_id, v_adv.business_division, v_inst.amount_paise, p_payment_mode, p_payment_date, 'Advance instalment #' || v_inst.instalment_number, 'ADVANCE_DEPOSIT', p_idempotency_key);
  update public.advance_instalments set status = 'PAID', paid_date = coalesce(p_payment_date,current_date), payment_mode = p_payment_mode, payment_id = v_payment_id where id = p_instalment_id;
  v_received := v_adv.received_paise + v_inst.amount_paise;
  v_balance := greatest(0, v_adv.total_order_value_paise - v_received);
  update public.advance_orders set received_paise = v_received, balance_paise = v_balance, status = case when v_balance = 0 then 'SETTLED' else 'PARTLY_PAID' end, updated_at = timezone('utc', now()) where id = p_advance_id;
  return v_payment_id;
end $$;
