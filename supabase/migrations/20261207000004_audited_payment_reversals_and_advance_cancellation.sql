-- Preserve financial history when a payment or advance is reversed.
-- This migration adds forward-only reversal metadata; it never deletes ledger rows.

alter table public.payments
  add column if not exists reversed_at timestamptz,
  add column if not exists reversed_by uuid references public.admin_profiles(id),
  add column if not exists reversal_reason text;

alter table public.advance_orders drop constraint if exists advance_orders_status_check;
alter table public.advance_orders
  add constraint advance_orders_status_check
  check (status in ('OPEN', 'PARTLY_PAID', 'PARTIALLY_PAID', 'SETTLED', 'CANCELLED'));

alter table public.advance_instalments drop constraint if exists advance_instalments_status_check;
alter table public.advance_instalments
  add constraint advance_instalments_status_check
  check (status in ('PENDING', 'PAID', 'OVERDUE', 'REVERSED', 'CANCELLED'));

create or replace function public.correct_duplicate_advance_atomic(
  p_advance_id uuid,
  p_payment_id uuid,
  p_reason text
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_advance public.advance_orders%rowtype;
  v_payment public.payments%rowtype;
  v_instalment public.advance_instalments%rowtype;
  v_actor_id uuid;
  v_actor_email text;
  v_allocated bigint;
begin
  if not public.is_authorized_financial_caller() then
    raise exception 'Financial administrator access required';
  end if;
  if length(btrim(coalesce(p_reason, ''))) < 12 then
    raise exception 'A clear reversal reason of at least 12 characters is required';
  end if;

  select * into v_advance from public.advance_orders where id = p_advance_id for update;
  if not found then raise exception 'Advance order not found'; end if;
  if v_advance.status = 'CANCELLED' then
    if exists (select 1 from public.payments where id = p_payment_id and reversed_at is not null) then
      return;
    end if;
    raise exception 'Cancelled advance does not match the requested reversal';
  end if;

  select * into v_payment from public.payments where id = p_payment_id for update;
  if not found then raise exception 'Payment not found'; end if;
  select * into v_instalment
    from public.advance_instalments
    where advance_id = p_advance_id and payment_id = p_payment_id
    for update;
  if not found then raise exception 'Receipt is not linked to an instalment on this advance'; end if;
  if v_payment.allocation_type <> 'ADVANCE_DEPOSIT' or v_payment.customer_id <> v_advance.customer_id
    or v_payment.business_division <> v_advance.business_division
    or v_payment.amount_paise <> v_instalment.amount_paise then
    raise exception 'Receipt does not match the advance instalment';
  end if;
  if v_payment.reversed_at is not null then
    raise exception 'Receipt has already been reversed';
  end if;
  select coalesce(sum(amount_paise), 0) into v_allocated
    from public.advance_allocations where advance_id = p_advance_id;
  if v_allocated > 0 then
    raise exception 'Advance has invoice allocations and cannot be cancelled by this correction';
  end if;
  if (select count(*) from public.advance_instalments where advance_id = p_advance_id and status = 'PAID') <> 1
    or exists (select 1 from public.advance_instalments where advance_id = p_advance_id and status = 'PAID' and payment_id is distinct from p_payment_id) then
    raise exception 'Advance has other settled instalments; use a reviewed partial reversal';
  end if;
  if v_advance.received_paise <> v_payment.amount_paise then
    raise exception 'Advance balance does not reconcile to the receipt; refusing automatic correction';
  end if;

  v_actor_id := auth.uid();
  select email into v_actor_email from public.admin_profiles where id = v_actor_id;
  update public.payments
    set reversed_at = timezone('utc', now()), reversed_by = v_actor_id,
        reversal_reason = btrim(p_reason)
    where id = p_payment_id;
  update public.advance_instalments
    set status = 'REVERSED'
    where id = v_instalment.id;
  update public.advance_instalments
    set status = 'CANCELLED'
    where advance_id = p_advance_id and status in ('PENDING', 'OVERDUE');
  update public.advance_orders
    set received_paise = 0,
        balance_paise = total_order_value_paise,
        status = 'CANCELLED',
        updated_at = timezone('utc', now())
    where id = p_advance_id;

  insert into public.audit_logs(actor_id, actor_email, action, entity_type, entity_id, metadata)
  values (
    v_actor_id, coalesce(v_actor_email, 'authenticated administrator'),
    'REVERSE_DUPLICATE_ADVANCE_RECEIPT', 'ADVANCE_ORDER', p_advance_id::text,
    jsonb_build_object('payment_id', p_payment_id, 'advance_number', v_advance.advance_number,
      'amount_paise', v_payment.amount_paise, 'reason', btrim(p_reason), 'preserved_payment_row', true)
  );
end;
$$;

revoke all on function public.correct_duplicate_advance_atomic(uuid, uuid, text) from public, anon;
grant execute on function public.correct_duplicate_advance_atomic(uuid, uuid, text) to authenticated;

create or replace function public.reverse_payment_atomic(
  p_payment_id uuid,
  p_reason text
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_payment public.payments%rowtype;
  v_invoice public.invoices%rowtype;
  v_advance public.advance_orders%rowtype;
  v_instalment public.advance_instalments%rowtype;
  v_actor_id uuid;
  v_actor_email text;
  v_new_paid bigint;
  v_new_balance bigint;
  v_advance_allocated bigint;
begin
  if not public.is_authorized_financial_caller() then
    raise exception 'Financial administrator access required';
  end if;
  if length(btrim(coalesce(p_reason, ''))) < 12 then
    raise exception 'A clear reversal reason of at least 12 characters is required';
  end if;
  select * into v_payment from public.payments where id = p_payment_id for update;
  if not found then raise exception 'Payment not found'; end if;
  if v_payment.reversed_at is not null then return; end if;
  if v_payment.allocation_type in ('CREDIT_INSTALLMENT', 'EMI_INSTALLMENT') then
    raise exception 'Credit and EMI receipts require their dedicated adjustment workflow';
  end if;

  v_actor_id := auth.uid();
  select email into v_actor_email from public.admin_profiles where id = v_actor_id;
  if v_payment.invoice_id is not null then
    select * into v_invoice from public.invoices where id = v_payment.invoice_id for update;
    if not found then raise exception 'Linked invoice not found; refusing reversal'; end if;
    v_new_paid := greatest(0, v_invoice.paid_paise - v_payment.amount_paise);
    v_new_balance := greatest(0, v_invoice.total_paise - v_new_paid - coalesce(v_invoice.advance_applied_paise, 0));
    update public.invoices
      set paid_paise = v_new_paid,
          balance_paise = v_new_balance,
          status = case when v_new_balance = 0 then 'PAID' when v_new_paid > 0 or coalesce(v_invoice.advance_applied_paise, 0) > 0 then 'PART_PAID' else 'PENDING' end,
          updated_at = timezone('utc', now())
      where id = v_invoice.id;
  elsif v_payment.allocation_type = 'ADVANCE_DEPOSIT' then
    select * into v_instalment from public.advance_instalments where payment_id = p_payment_id for update;
    if found then
      select * into v_advance from public.advance_orders where id = v_instalment.advance_id for update;
      if not found then raise exception 'Linked advance not found; refusing reversal'; end if;
      select coalesce(sum(amount_paise), 0) into v_advance_allocated
        from public.advance_allocations where advance_id = v_advance.id;
      if v_advance.received_paise - v_payment.amount_paise < v_advance_allocated then
        raise exception 'Reversal would invalidate existing invoice allocations';
      end if;
      update public.advance_instalments set status = 'REVERSED' where id = v_instalment.id;
      update public.advance_orders
        set received_paise = received_paise - v_payment.amount_paise,
            balance_paise = total_order_value_paise - (received_paise - v_payment.amount_paise),
            status = case when received_paise - v_payment.amount_paise = 0 then 'OPEN'
              when total_order_value_paise - (received_paise - v_payment.amount_paise) = 0 then 'SETTLED'
              else 'PARTLY_PAID' end,
            updated_at = timezone('utc', now())
        where id = v_advance.id;
    end if;
  end if;

  update public.payments
    set reversed_at = timezone('utc', now()), reversed_by = v_actor_id,
        reversal_reason = btrim(p_reason)
    where id = p_payment_id;
  insert into public.audit_logs(actor_id, actor_email, action, entity_type, entity_id, metadata)
  values (v_actor_id, coalesce(v_actor_email, 'authenticated administrator'), 'REVERSE_PAYMENT', 'PAYMENT', p_payment_id::text,
    jsonb_build_object('payment_number', v_payment.payment_number, 'amount_paise', v_payment.amount_paise,
      'reason', btrim(p_reason), 'preserved_payment_row', true));
end;
$$;

revoke all on function public.reverse_payment_atomic(uuid, text) from public, anon;
grant execute on function public.reverse_payment_atomic(uuid, text) to authenticated;

-- The production payment listing excludes reversal-marked rows; the underlying receipt remains auditable.
