-- Cenexa Groups 1-3 closure: atomic reassignment, worker safety, and lifecycle operations.
-- Forward-only. No production business records are deleted or rewritten.

create or replace function public.reassign_customer_responsibility(
  p_customer_id uuid,
  p_responsibility_type text,
  p_new_worker_id uuid,
  p_reason text default null
)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_previous uuid;
  v_actor uuid := auth.uid();
begin
  if not public.is_active_admin() then raise exception 'Active administrator required'; end if;
  if p_responsibility_type not in ('ACQUISITION_OWNER','ACCOUNT_MANAGER','SALES_REPRESENTATIVE') then
    raise exception 'Unsupported customer responsibility type';
  end if;
  if not exists (select 1 from workers where id = p_new_worker_id and status = 'ACTIVE') then
    raise exception 'A responsibility can only be assigned to an active worker';
  end if;
  select case p_responsibility_type
    when 'ACQUISITION_OWNER' then original_acquisition_owner_id
    when 'ACCOUNT_MANAGER' then account_manager_id
    else sales_representative_id end
    into v_previous from customers where id = p_customer_id for update;
  if not found then raise exception 'Customer not found'; end if;
  update customers set
    original_acquisition_owner_id = case when p_responsibility_type = 'ACQUISITION_OWNER' then p_new_worker_id else original_acquisition_owner_id end,
    account_manager_id = case when p_responsibility_type = 'ACCOUNT_MANAGER' then p_new_worker_id else account_manager_id end,
    sales_representative_id = case when p_responsibility_type = 'SALES_REPRESENTATIVE' then p_new_worker_id else sales_representative_id end,
    updated_at = timezone('utc', now())
  where id = p_customer_id;
  insert into customer_responsibility_history(customer_id, responsibility_type, previous_worker_id, new_worker_id, reason, actor_admin_id)
  values (p_customer_id, p_responsibility_type, v_previous, p_new_worker_id, nullif(trim(p_reason), ''), v_actor);
end; $$;

create or replace function public.reassign_project_manager(
  p_project_id uuid,
  p_new_worker_id uuid,
  p_reason text default null
)
returns void language plpgsql security definer set search_path = public as $$
declare v_previous uuid; v_customer uuid; v_actor uuid := auth.uid();
begin
  if not public.is_active_admin() then raise exception 'Active administrator required'; end if;
  if not exists (select 1 from workers where id = p_new_worker_id and status = 'ACTIVE') then raise exception 'A project manager must be active'; end if;
  select project_manager_id, customer_id into v_previous, v_customer from projects where id = p_project_id for update;
  if not found then raise exception 'Project not found'; end if;
  update projects set project_manager_id = p_new_worker_id, updated_at = timezone('utc', now()) where id = p_project_id;
  insert into customer_responsibility_history(customer_id, responsibility_type, previous_worker_id, new_worker_id, reason, actor_admin_id)
  values (v_customer, 'PROJECT_MANAGER', v_previous, p_new_worker_id, nullif(trim(p_reason), ''), v_actor);
end; $$;

create or replace function public.reassign_agreement_owner(
  p_agreement_id uuid,
  p_new_worker_id uuid,
  p_reason text default null
)
returns void language plpgsql security definer set search_path = public as $$
declare v_previous uuid; v_actor uuid := auth.uid();
begin
  if not public.is_active_admin() then raise exception 'Active administrator required'; end if;
  if not exists (select 1 from workers where id = p_new_worker_id and status = 'ACTIVE') then raise exception 'An agreement owner must be active'; end if;
  select responsible_worker_id into v_previous from commercial_agreements where id = p_agreement_id for update;
  if not found then raise exception 'Agreement not found'; end if;
  update commercial_agreements set responsible_worker_id = p_new_worker_id, updated_at = timezone('utc', now()) where id = p_agreement_id;
  insert into agreement_history(agreement_id, event_type, metadata, actor_admin_id)
  values (p_agreement_id, 'AMENDED', jsonb_build_object('change', 'responsible_worker_id', 'previous_worker_id', v_previous, 'new_worker_id', p_new_worker_id, 'reason', p_reason), v_actor);
end; $$;

create or replace function public.deactivate_worker(p_worker_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_active_admin() then raise exception 'Active administrator required'; end if;
  if exists (select 1 from customers where p_worker_id in (original_acquisition_owner_id, account_manager_id, sales_representative_id)) then
    raise exception 'Reassign all customer responsibilities before deactivation';
  end if;
  if exists (select 1 from projects where project_manager_id = p_worker_id and status not in ('COMPLETED','CANCELLED')) then
    raise exception 'Reassign active project management before deactivation';
  end if;
  if exists (select 1 from commercial_agreements where responsible_worker_id = p_worker_id and status in ('DRAFT','ACTIVE','PAUSED')) then
    raise exception 'Reassign active agreement ownership before deactivation';
  end if;
  update workers set status = 'INACTIVE', updated_at = timezone('utc', now()) where id = p_worker_id;
  if not found then raise exception 'Worker not found'; end if;
end; $$;

create or replace function public.amend_commercial_agreement(
  p_agreement_id uuid,
  p_effective_from date,
  p_change_reason text,
  p_name text default null,
  p_end_date date default null
)
returns integer language plpgsql security definer set search_path = public as $$
declare v_old_version record; v_new_version uuid; v_actor uuid := auth.uid(); v_next integer;
begin
  if not public.is_active_admin() then raise exception 'Active administrator required'; end if;
  select * into v_old_version from commercial_agreement_versions where agreement_id = p_agreement_id order by version_number desc limit 1 for update;
  if not found then raise exception 'Agreement version not found'; end if;
  select coalesce(max(version_number), 0) + 1 into v_next from commercial_agreement_versions where agreement_id = p_agreement_id;
  update commercial_agreement_versions set effective_to = p_effective_from - 1 where id = v_old_version.id and effective_to is null;
  insert into commercial_agreement_versions(agreement_id, version_number, effective_from, change_reason, created_by_admin_id)
  values (p_agreement_id, v_next, p_effective_from, nullif(trim(p_change_reason), ''), v_actor) returning id into v_new_version;
  insert into agreement_charge_components(agreement_version_id, description, service_id, amount_paise, quantity, currency, frequency, billing_trigger, anchor_date, start_date, end_date, due_terms_days, milestone_id, status)
  select v_new_version, description, service_id, amount_paise, quantity, currency, frequency, billing_trigger, greatest(anchor_date, p_effective_from), greatest(start_date, p_effective_from), end_date, due_terms_days, milestone_id, status
  from agreement_charge_components where agreement_version_id = v_old_version.id and status <> 'ENDED';
  update commercial_agreements set name = coalesce(nullif(trim(p_name), ''), name), end_date = coalesce(p_end_date, end_date), updated_at = timezone('utc', now()) where id = p_agreement_id;
  insert into agreement_history(agreement_id, event_type, effective_date, metadata, actor_admin_id)
  values (p_agreement_id, 'AMENDED', p_effective_from, jsonb_build_object('version_number', v_next, 'change_reason', p_change_reason), v_actor);
  return v_next;
end; $$;

create or replace function public.renew_commercial_agreement(
  p_agreement_id uuid,
  p_new_end_date date default null
)
returns date language plpgsql security definer set search_path = public as $$
declare v record; v_end date; v_actor uuid := auth.uid();
begin
  if not public.is_active_admin() then raise exception 'Active administrator required'; end if;
  select * into v from commercial_agreements where id = p_agreement_id for update;
  if not found then raise exception 'Agreement not found'; end if;
  if v.renewal_type = 'NONE' and p_new_end_date is null then raise exception 'Agreement has no renewal policy'; end if;
  v_end := coalesce(p_new_end_date, case when v.renewal_type = 'MONTHLY' then (coalesce(v.end_date, current_date) + interval '1 month')::date when v.renewal_type = 'YEARLY' then (coalesce(v.end_date, current_date) + interval '1 year')::date else null end);
  if v_end is null or v_end <= v.start_date then raise exception 'Renewal end date must be after start date'; end if;
  update commercial_agreements set end_date = v_end, status = 'ACTIVE', updated_at = timezone('utc', now()) where id = p_agreement_id;
  insert into agreement_history(agreement_id, event_type, from_status, to_status, effective_date, metadata, actor_admin_id)
  values (p_agreement_id, 'RENEWED', v.status, 'ACTIVE', current_date, jsonb_build_object('new_end_date', v_end), v_actor);
  return v_end;
end; $$;

create or replace function public.process_due_billing_schedules(p_now date default current_date, p_limit integer default 100)
returns integer language plpgsql security definer set search_path = public as $$
declare s record; v_end date; v_key text; v_inserted integer; v_total integer := 0; v_job uuid;
begin
  for s in select bs.*, ac.customer_id, ac.id agreement_id, ac.payment_terms_days, av.id version_id, c.amount_paise, c.quantity, c.end_date component_end
    from billing_schedules bs join commercial_agreements ac on ac.id = bs.agreement_id
    join agreement_charge_components c on c.id = bs.component_id
    join commercial_agreement_versions av on av.agreement_id = ac.id and av.effective_from <= bs.next_billing_date and (av.effective_to is null or av.effective_to >= bs.next_billing_date)
    where bs.status = 'ACTIVE' and bs.next_billing_date <= p_now and ac.status = 'ACTIVE' and c.status = 'ACTIVE' and c.billing_trigger = 'SCHEDULED'
    order by bs.next_billing_date limit p_limit for update of bs skip locked loop
    v_job := null;
    insert into billing_execution_jobs(schedule_id, job_type, status) values (s.id, 'SCHEDULE', 'RUNNING') returning id into v_job;
    v_end := case when s.frequency = 'WEEKLY' then s.next_billing_date + 6 when s.frequency = 'MONTHLY' then public.advance_billing_date(s.next_billing_date,'MONTHLY',extract(day from s.anchor_date)::int) - 1 when s.frequency = 'YEARLY' then public.advance_billing_date(s.next_billing_date,'YEARLY',extract(day from s.anchor_date)::int) - 1 else s.next_billing_date end;
    if s.component_end is not null and v_end > s.component_end then v_end := s.component_end; end if;
    v_key := to_char(s.next_billing_date, 'YYYY-MM-DD');
    insert into billing_occurrences(customer_id, agreement_id, agreement_version_id, component_id, schedule_id, service_period_start, service_period_end, trigger_key, amount_paise, due_date)
      values (s.customer_id, s.agreement_id, s.version_id, s.component_id, s.id, s.next_billing_date, v_end, v_key, s.amount_paise * s.quantity, s.next_billing_date + s.payment_terms_days)
      on conflict (component_id, trigger_key) do nothing;
    get diagnostics v_inserted = row_count;
    update billing_schedules set last_processed_period = v_key, next_billing_date = public.advance_billing_date(s.next_billing_date, s.frequency, extract(day from s.anchor_date)::int), status = case when s.frequency = 'ONE_TIME' then 'COMPLETED' else 'ACTIVE' end, updated_at = timezone('utc', now()) where id = s.id;
    update billing_execution_jobs set status = 'SUCCEEDED', finished_at = timezone('utc', now()) where id = v_job;
    v_total := v_total + v_inserted;
  end loop;
  return v_total;
exception when others then
  if v_job is not null then update billing_execution_jobs set status = 'FAILED', error_message = sqlerrm, finished_at = timezone('utc', now()) where id = v_job; end if;
  raise;
end; $$;

grant execute on function public.reassign_customer_responsibility(uuid,text,uuid,text) to authenticated;
grant execute on function public.reassign_project_manager(uuid,uuid,text) to authenticated;
grant execute on function public.reassign_agreement_owner(uuid,uuid,text) to authenticated;
grant execute on function public.deactivate_worker(uuid) to authenticated;
grant execute on function public.amend_commercial_agreement(uuid,date,text,text,date) to authenticated;
grant execute on function public.renew_commercial_agreement(uuid,date) to authenticated;
grant execute on function public.process_due_billing_schedules(date,integer) to authenticated;
