-- Scenario H: Atomic pass-through spend balance guard & atomic recoverable rebilling guard

create or replace function public.record_pass_through_spend_atomic(
  p_customer_id uuid,
  p_customer_name text,
  p_project_id uuid,
  p_project_name text,
  p_spend_date date,
  p_platform_vendor text,
  p_description text,
  p_amount_paise bigint,
  p_receipt_ref text,
  p_receipt_path text,
  p_idempotency_key text
)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_existing_id uuid;
  v_available bigint := 0;
  v_code text;
  v_new_id uuid;
begin
  if not public.is_authorized_financial_caller() then
    raise exception 'Financial administrator access required';
  end if;
  if p_amount_paise is null or p_amount_paise <= 0 then
    raise exception 'Expenditure amount must be positive';
  end if;

  if p_idempotency_key is not null then
    select id into v_existing_id from public.client_spends where idempotency_key = p_idempotency_key;
    if found then
      return v_existing_id;
    end if;
  end if;

  perform 1 from public.customers where id = p_customer_id for update;
  if not found then
    raise exception 'Customer not found';
  end if;

  select greatest(0, coalesce(sum(budget_deposited_paise), 0) - coalesce(sum(amount_paise), 0))
  into v_available
  from public.client_spends
  where customer_id = p_customer_id
    and funding_type = 'PASS_THROUGH_FUND';

  if p_amount_paise > v_available then
    raise exception 'Expenditure (% paise) exceeds customer available pass-through fund balance (% paise)', p_amount_paise, v_available;
  end if;

  v_code := 'ADS-' || lpad(nextval('public.ref_code_seq')::text, 6, '0');
  insert into public.client_spends(
    spend_code, customer_id, customer_name, project_id, project_name,
    spend_date, platform_vendor, description, amount_paise,
    funding_type, entry_kind, budget_deposited_paise,
    receipt_ref, receipt_path, status, idempotency_key
  )
  values (
    v_code, p_customer_id, coalesce(nullif(btrim(p_customer_name), ''), 'Customer'),
    p_project_id, coalesce(nullif(btrim(p_project_name), ''), 'Ad Campaign'),
    coalesce(p_spend_date, current_date), coalesce(nullif(btrim(p_platform_vendor), ''), 'Meta Ads Manager'),
    coalesce(nullif(btrim(p_description), ''), 'Client advertising fund entry'),
    p_amount_paise, 'PASS_THROUGH_FUND', 'EXPENDITURE', 0,
    nullif(btrim(p_receipt_ref), ''), p_receipt_path, 'ACTIVE', p_idempotency_key
  )
  returning id into v_new_id;

  return v_new_id;
end;
$$;

create or replace function public.mark_spend_rebilled_atomic(
  p_spend_id uuid,
  p_invoice_id uuid
)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_spend public.client_spends%rowtype;
begin
  if not public.is_authorized_financial_caller() then
    raise exception 'Financial administrator access required';
  end if;
  if p_invoice_id is null then
    raise exception 'Invoice ID is required to rebill client spend';
  end if;

  select * into v_spend from public.client_spends where id = p_spend_id for update;
  if not found then
    raise exception 'Client spend record not found';
  end if;
  if v_spend.funding_type <> 'RECOVERABLE_POST_PAY' then
    raise exception 'Only agency-funded recoverable expenditures can be rebilled';
  end if;
  if v_spend.re_billed_invoice_id is not null or v_spend.status in ('RE_BILLED', 'RECOVERED', 'SETTLED') then
    raise exception 'Client spend has already been rebilled or recovered';
  end if;

  update public.client_spends
  set status = 'RE_BILLED',
      re_billed_invoice_id = p_invoice_id
  where id = p_spend_id;
end;
$$;

grant execute on function public.record_pass_through_spend_atomic(uuid, text, uuid, text, date, text, text, bigint, text, text, text) to authenticated;
grant execute on function public.mark_spend_rebilled_atomic(uuid, uuid) to authenticated;
