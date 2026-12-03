-- Allow authorized server-side service_role callers (after Next.js requireAdminSession)
-- as well as direct active admin JWTs in Groups 1-3 closure RPCs.
-- Forward-only, non-destructive.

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
  if not public.is_authorized_financial_caller() then raise exception 'Active administrator required'; end if;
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
  if not public.is_authorized_financial_caller() then raise exception 'Active administrator required'; end if;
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
  if not public.is_authorized_financial_caller() then raise exception 'Active administrator required'; end if;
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
  if not public.is_authorized_financial_caller() then raise exception 'Active administrator required'; end if;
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
  if not public.is_authorized_financial_caller() then raise exception 'Active administrator required'; end if;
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
  if not public.is_authorized_financial_caller() then raise exception 'Active administrator required'; end if;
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
