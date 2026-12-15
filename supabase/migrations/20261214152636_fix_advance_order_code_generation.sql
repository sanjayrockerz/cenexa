-- Reserve all historical ADV numbers before atomic creators allocate new ones.
do $$
declare
  v_last bigint;
begin
  perform pg_advisory_xact_lock(hashtextextended('public.advance-number-sequence', 0));
  select greatest(
    coalesce(max(substring(advance_number from '([0-9]+)$')::bigint), 0),
    case when (select is_called from public.adv_code_seq)
      then (select last_value from public.adv_code_seq) else 0 end
  ) into v_last
  from public.advance_orders
  where advance_number ~ '^ADV-[0-9]+$';
  if v_last <= 0 then
    perform setval('public.adv_code_seq', 1, false);
  else
    perform setval('public.adv_code_seq', v_last, true);
  end if;
end;
$$;

create or replace function public.create_advance_order_atomic(
  p_advance jsonb,
  p_instalments jsonb,
  p_actor_id uuid,
  p_idempotency_key uuid
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_advance public.advance_orders%rowtype;
  v_existing uuid;
  v_inst jsonb;
  v_inst_id uuid;
  v_payment_id uuid;
  v_number integer := 0;
  v_advance_number text;
  v_total bigint;
  v_schedule_total bigint := 0;
  v_received bigint := 0;
  v_next_due date;
  v_actor_email text;
begin
  if not public.is_active_admin() or p_actor_id is distinct from auth.uid() then
    raise exception 'Administrator access required';
  end if;
  if p_idempotency_key is null then raise exception 'Request key is required'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_actor_id::text || ':' || p_idempotency_key::text, 0));
  select advance_id into v_existing from public.advance_creation_requests
    where idempotency_key = p_idempotency_key and actor_admin_id = p_actor_id;
  if v_existing is not null then return jsonb_build_object('advance_id', v_existing, 'replayed', true); end if;
  if jsonb_typeof(p_instalments) <> 'array' or jsonb_array_length(p_instalments) = 0 then
    raise exception 'At least one scheduled instalment is required';
  end if;
  v_total := (p_advance->>'total_order_value_paise')::bigint;
  if v_total <= 0 then raise exception 'Order value must be positive'; end if;
  if not exists (select 1 from public.customers where id = (p_advance->>'customer_id')::uuid and status = 'ACTIVE') then
    raise exception 'Selected customer is not active';
  end if;
  if p_advance->>'project_id' is not null and not exists (
    select 1 from public.projects where id = (p_advance->>'project_id')::uuid and customer_id = (p_advance->>'customer_id')::uuid
  ) then raise exception 'Linked project must belong to the selected customer'; end if;
  if p_advance->>'agreement_id' is not null and not exists (
    select 1 from public.commercial_agreements where id = (p_advance->>'agreement_id')::uuid and customer_id = (p_advance->>'customer_id')::uuid
  ) then raise exception 'Linked agreement must belong to the selected customer'; end if;
  select sum((value->>'amount_paise')::bigint) into v_schedule_total from jsonb_array_elements(p_instalments);
  if v_schedule_total <> v_total then raise exception 'Instalment schedule must equal the order value'; end if;

  perform pg_advisory_xact_lock(hashtextextended('public.advance-number-sequence', 0));
  v_advance_number := 'ADV-' || lpad(nextval('public.adv_code_seq')::text, 4, '0');
  insert into public.advance_orders(advance_number, customer_id, invoice_id, project_id, agreement_id, business_division,
      total_order_value_paise, received_paise, balance_paise, status, next_due_date, notes)
    values (v_advance_number, (p_advance->>'customer_id')::uuid, nullif(p_advance->>'invoice_id','')::uuid,
      nullif(p_advance->>'project_id','')::uuid, nullif(p_advance->>'agreement_id','')::uuid,
      (p_advance->>'business_division'), v_total, 0, v_total, 'OPEN', null,
      nullif(btrim(p_advance->>'notes'), ''))
    returning * into v_advance;

  for v_inst in select value from jsonb_array_elements(p_instalments) order by (value->>'instalment_number')::integer loop
    v_number := (v_inst->>'instalment_number')::integer;
    if v_number <= 0 or (v_inst->>'amount_paise')::bigint <= 0 then raise exception 'Instalment amount and number must be positive'; end if;
    if v_next_due is null and coalesce(v_inst->>'status','PENDING') <> 'PAID' then v_next_due := (v_inst->>'due_date')::date; end if;
    insert into public.advance_instalments(advance_id, instalment_number, amount_paise, due_date, status,
      paid_date, payment_mode)
      values (v_advance.id, v_number, (v_inst->>'amount_paise')::bigint,
        (v_inst->>'due_date')::date, coalesce(v_inst->>'status','PENDING'),
        case when v_inst->>'status' = 'PAID' then coalesce((v_inst->>'paid_date')::date, (v_inst->>'due_date')::date) end,
        case when v_inst->>'status' = 'PAID' then coalesce(v_inst->>'payment_mode','BANK_TRANSFER') end)
      returning id into v_inst_id;
    if v_inst->>'status' = 'PAID' then
      v_payment_id := public.record_payment_atomic(null, v_advance.customer_id, v_advance.business_division,
        (v_inst->>'amount_paise')::bigint, coalesce(v_inst->>'payment_mode','BANK_TRANSFER'),
        coalesce((v_inst->>'paid_date')::date, (v_inst->>'due_date')::date),
        nullif(btrim(v_inst->>'reference_note'), ''), 'ADVANCE_DEPOSIT',
        'advance-create:' || p_idempotency_key::text || ':' || v_number::text);
      update public.advance_instalments set payment_id = v_payment_id where id = v_inst_id;
      v_received := v_received + (v_inst->>'amount_paise')::bigint;
    elsif v_inst->>'status' <> 'PENDING' then
      raise exception 'New advance instalments must be PENDING or explicitly PAID';
    end if;
  end loop;

  if v_received > v_total then raise exception 'Received amount cannot exceed the order value'; end if;
  update public.advance_orders set received_paise = v_received,
    balance_paise = v_total - v_received,
    status = case when v_received = 0 then 'OPEN' when v_received = v_total then 'SETTLED' else 'PARTLY_PAID' end,
    next_due_date = v_next_due, updated_at = timezone('utc', now())
    where id = v_advance.id;
  insert into public.advance_creation_requests(idempotency_key, actor_admin_id, advance_id)
    values (p_idempotency_key, p_actor_id, v_advance.id);
  select email into v_actor_email from public.admin_profiles where id = p_actor_id;
  insert into public.audit_logs(actor_id, actor_email, action, entity_type, entity_id, metadata)
    values (p_actor_id, coalesce(v_actor_email,'authenticated administrator'), 'CREATE_ADVANCE_ORDER',
      'ADVANCE_ORDER', v_advance.id::text,
      jsonb_build_object('advance_number',v_advance.advance_number,'total_order_value_paise',v_total,
        'received_paise',v_received,'idempotency_key',p_idempotency_key));
  return jsonb_build_object('advance_id',v_advance.id,'advance_number',v_advance.advance_number,'replayed',false);
end;
$$;

revoke all on function public.create_advance_order_atomic(jsonb,jsonb,uuid,uuid) from public, anon;
grant execute on function public.create_advance_order_atomic(jsonb,jsonb,uuid,uuid) to authenticated;
