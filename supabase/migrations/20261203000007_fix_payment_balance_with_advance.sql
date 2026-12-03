-- Subtract advance_applied_paise when computing remaining balance in record_payment_atomic
create or replace function public.record_payment_atomic(
  p_invoice_id uuid,
  p_customer_id uuid,
  p_business_division text,
  p_amount_paise bigint,
  p_payment_mode text,
  p_payment_date date default current_date,
  p_reference_note text default null,
  p_allocation_type text default 'DIRECT_INVOICE',
  p_idempotency_key text default null
)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_invoice public.invoices%rowtype;
  v_payment_id uuid;
  v_customer_id uuid;
  v_division text;
  v_paid bigint;
  v_balance bigint;
  v_status text;
begin
  if not public.is_authorized_financial_caller() then
    raise exception 'Financial administrator access required';
  end if;
  if p_amount_paise is null or p_amount_paise <= 0 then raise exception 'Payment amount must be positive'; end if;
  if p_idempotency_key is not null then
    select id into v_payment_id from public.payments where idempotency_key = p_idempotency_key;
    if v_payment_id is not null then return v_payment_id; end if;
  end if;

  if p_invoice_id is not null then
    select * into v_invoice from public.invoices where id = p_invoice_id for update;
    if not found then raise exception 'Target invoice not found'; end if;
    if v_invoice.status in ('DRAFT','CANCELLED','REFUNDED') then raise exception 'Cannot collect against invoice status %', v_invoice.status; end if;
    if p_amount_paise > v_invoice.balance_paise then raise exception 'Payment exceeds invoice balance'; end if;
    v_customer_id := v_invoice.customer_id;
    v_division := v_invoice.business_division;
    v_paid := v_invoice.paid_paise + p_amount_paise;
    v_balance := greatest(0, v_invoice.total_paise - v_paid - coalesce(v_invoice.advance_applied_paise, 0));
    v_status := case when v_balance = 0 then 'PAID' else 'PART_PAID' end;
  else
    if p_customer_id is null then raise exception 'Customer is required for an unallocated payment'; end if;
    v_customer_id := p_customer_id;
    v_division := coalesce(p_business_division, 'WEB_DEV');
    v_paid := 0;
    v_balance := 0;
    v_status := null;
  end if;

  insert into public.payments(payment_number, invoice_id, customer_id, business_division, amount_paise, payment_mode, payment_date, reference_note, allocation_type, idempotency_key)
  values ('PAY-' || lpad(nextval('public.pay_code_seq')::text, 6, '0'), p_invoice_id, v_customer_id, v_division, p_amount_paise, p_payment_mode, coalesce(p_payment_date,current_date), p_reference_note, coalesce(p_allocation_type,'DIRECT_INVOICE'), p_idempotency_key)
  returning id into v_payment_id;

  if p_invoice_id is not null then
    update public.invoices set paid_paise = v_paid, balance_paise = v_balance, status = v_status, updated_at = timezone('utc', now()) where id = p_invoice_id;
  end if;
  return v_payment_id;
end $$;
