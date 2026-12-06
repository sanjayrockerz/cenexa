create or replace function public.create_commercial_agreement_atomic(
  p_agreement jsonb,
  p_components jsonb,
  p_actor_id uuid
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_agreement public.commercial_agreements%rowtype;
  v_version public.commercial_agreement_versions%rowtype;
  v_component public.agreement_charge_components%rowtype;
  v_item jsonb;
  v_customer_id uuid;
  v_worker_id uuid;
  v_project_id uuid;
begin
  if not public.is_active_admin() then raise exception 'Administrator access required'; end if;
  if jsonb_typeof(p_components) <> 'array' or jsonb_array_length(p_components) = 0 then
    raise exception 'At least one commercial component is required';
  end if;
  v_customer_id := (p_agreement->>'customer_id')::uuid;
  if not exists (select 1 from public.customers where id = v_customer_id and status <> 'ARCHIVED') then
    raise exception 'Customer does not exist or is archived';
  end if;
  v_worker_id := nullif(p_agreement->>'responsible_worker_id', '')::uuid;
  if v_worker_id is not null and not exists (select 1 from public.workers where id = v_worker_id and status = 'ACTIVE') then
    raise exception 'Only an active worker can own an agreement';
  end if;
  v_project_id := nullif(p_agreement->>'project_id', '')::uuid;

  insert into public.commercial_agreements(
    customer_id, name, arrangement_type, business_division, service_id, project_id,
    responsible_worker_id, start_date, end_date, payment_terms_days, renewal_type,
    renewal_notice_days, timezone, notes, created_by_admin_id
  ) values (
    v_customer_id, btrim(p_agreement->>'name'), p_agreement->>'arrangement_type',
    p_agreement->>'business_division', nullif(p_agreement->>'service_id','')::uuid,
    v_project_id, v_worker_id, (p_agreement->>'start_date')::date,
    nullif(p_agreement->>'end_date','')::date, (p_agreement->>'payment_terms_days')::integer,
    p_agreement->>'renewal_type', (p_agreement->>'renewal_notice_days')::integer,
    coalesce(nullif(p_agreement->>'timezone',''), 'Asia/Kolkata'),
    nullif(btrim(p_agreement->>'notes'), ''), p_actor_id
  ) returning * into v_agreement;

  insert into public.commercial_agreement_versions(agreement_id, version_number, effective_from, created_by_admin_id)
  values (v_agreement.id, 1, v_agreement.start_date, p_actor_id) returning * into v_version;

  for v_item in select value from jsonb_array_elements(p_components) loop
    if nullif(btrim(v_item->>'description'),'') is null
      or (v_item->>'amount_paise')::bigint <= 0
      or (v_item->>'quantity')::integer <= 0 then
      raise exception 'Each component needs a description, positive rate, and positive quantity';
    end if;
    if (v_item->>'billing_trigger') = 'MILESTONE' and nullif(v_item->>'milestone_id','') is null then
      raise exception 'Select a project milestone for milestone billing';
    end if;
    insert into public.agreement_charge_components(
      agreement_version_id, description, service_id, amount_paise, quantity, frequency,
      billing_trigger, anchor_date, start_date, end_date, due_terms_days, milestone_id
    ) values (
      v_version.id, btrim(v_item->>'description'), nullif(v_item->>'service_id','')::uuid,
      (v_item->>'amount_paise')::bigint, (v_item->>'quantity')::integer,
      v_item->>'frequency', coalesce(v_item->>'billing_trigger','SCHEDULED'),
      (v_item->>'anchor_date')::date, (v_item->>'start_date')::date,
      nullif(v_item->>'end_date','')::date, (v_item->>'due_terms_days')::integer,
      nullif(v_item->>'milestone_id','')::uuid
    ) returning * into v_component;
    if v_component.billing_trigger = 'SCHEDULED' then
      insert into public.billing_schedules(
        agreement_id, component_id, frequency, anchor_date, next_billing_date, timezone
      ) values (
        v_agreement.id, v_component.id, v_component.frequency, v_component.anchor_date,
        greatest(v_component.anchor_date, v_agreement.start_date), v_agreement.timezone
      );
    end if;
  end loop;

  insert into public.agreement_history(agreement_id, event_type, to_status, effective_date, actor_admin_id)
  values (v_agreement.id, 'CREATED', 'DRAFT', v_agreement.start_date, p_actor_id);
  return v_agreement.id;
end;
$$;
