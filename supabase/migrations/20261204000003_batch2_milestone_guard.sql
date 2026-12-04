-- Harden create_milestone_billing_occurrence with caller authorization and active-agreement null guard
create or replace function public.create_milestone_billing_occurrence(p_milestone_id uuid)
returns integer language plpgsql security definer set search_path = public as $$
declare
  c record;
  v_row integer := 0;
  v_total integer := 0;
  v_customer uuid;
  v_agreement uuid;
  v_version uuid;
  v_key text;
begin
  if not public.is_authorized_financial_caller() then
    raise exception 'Financial administrator access required';
  end if;

  select p.customer_id into v_customer
  from public.project_milestones m
  join public.projects p on p.id = m.project_id
  where m.id = p_milestone_id;

  if v_customer is null then
    return 0;
  end if;

  for c in
    select cc.*, av.agreement_id
    from public.agreement_charge_components cc
    join public.commercial_agreement_versions av on av.id = cc.agreement_version_id
    join public.commercial_agreements ca on ca.id = av.agreement_id
    where cc.milestone_id = p_milestone_id
      and cc.billing_trigger = 'MILESTONE'
      and cc.status = 'ACTIVE'
      and ca.customer_id = v_customer
      and ca.status = 'ACTIVE'
  loop
    v_agreement := c.agreement_id;
    v_version := c.agreement_version_id;
    v_key := 'MILESTONE:' || p_milestone_id::text;
    insert into public.billing_occurrences(
      customer_id, agreement_id, agreement_version_id, component_id, milestone_id,
      service_period_start, service_period_end, trigger_key, amount_paise, due_date
    )
    values (
      v_customer, v_agreement, v_version, c.id, p_milestone_id,
      current_date, current_date, v_key, c.amount_paise * c.quantity, current_date + c.due_terms_days
    )
    on conflict (component_id, trigger_key) do nothing;
    get diagnostics v_row = row_count;
    v_total := v_total + v_row;
  end loop;

  return v_total;
end;
$$;
