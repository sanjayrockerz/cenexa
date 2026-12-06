-- Atomic, retry-safe project creation and rate-card persistence.
-- Existing customer/project/service/financial rows are not modified by this migration.

create table if not exists public.project_creation_requests (
  idempotency_key uuid primary key,
  actor_admin_id uuid not null,
  project_id uuid not null unique references public.projects(id) on delete cascade,
  created_at timestamptz not null default timezone('utc'::text, now())
);

alter table public.project_creation_requests enable row level security;
revoke all on public.project_creation_requests from anon, authenticated;

create table if not exists public.service_creation_requests (
  idempotency_key uuid primary key,
  actor_admin_id uuid not null references public.admin_profiles(id),
  service_id uuid not null unique references public.services(id) on delete restrict,
  created_at timestamptz not null default timezone('utc'::text, now())
);
alter table public.service_creation_requests enable row level security;
revoke all on public.service_creation_requests from anon, authenticated;

create or replace function public.create_project_atomic(
  p_project jsonb,
  p_services jsonb,
  p_assignments jsonb,
  p_milestones jsonb,
  p_actor_id uuid,
  p_idempotency_key uuid
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_project public.projects%rowtype;
  v_existing uuid;
  v_service jsonb;
  v_assignment jsonb;
  v_milestone jsonb;
  v_customer_id uuid;
  v_manager_id uuid;
begin
  if not public.is_active_admin() or p_actor_id is distinct from auth.uid() then raise exception 'Administrator access required'; end if;
  if p_idempotency_key is null then raise exception 'Project request key is required'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_actor_id::text || ':' || p_idempotency_key::text, 0));
  select project_id into v_existing
    from public.project_creation_requests
    where idempotency_key = p_idempotency_key and actor_admin_id = p_actor_id;
  if v_existing is not null then return v_existing; end if;

  if jsonb_typeof(p_services) <> 'array' or jsonb_array_length(p_services) = 0 then
    raise exception 'At least one service deliverable is required';
  end if;
  v_customer_id := (p_project->>'customer_id')::uuid;
  if not exists (select 1 from public.customers where id = v_customer_id and status = 'ACTIVE') then
    raise exception 'Selected customer is not active';
  end if;
  v_manager_id := nullif(p_project->>'project_manager_id', '')::uuid;
  if v_manager_id is not null and not exists (
    select 1 from public.workers where id = v_manager_id and status = 'ACTIVE'
  ) then raise exception 'Project manager must be an active worker'; end if;
  if (p_project->>'expected_completion_date')::date < (p_project->>'start_date')::date then
    raise exception 'Target completion date cannot be before the project start date';
  end if;

  insert into public.projects(
    name, customer_id, business_division, description, start_date,
    expected_completion_date, project_manager_id, status, agreed_value_paise, notes
  ) values (
    btrim(p_project->>'name'), v_customer_id, (p_project->>'business_division')::business_division_code,
    nullif(btrim(p_project->>'description'), ''), (p_project->>'start_date')::date,
    (p_project->>'expected_completion_date')::date, v_manager_id,
    coalesce(p_project->>'status', 'PLANNED'), (p_project->>'agreed_value_paise')::bigint,
    nullif(btrim(p_project->>'notes'), '')
  ) returning * into v_project;

  for v_service in select value from jsonb_array_elements(p_services) loop
    if (v_service->>'agreed_rate_paise')::bigint < 0 or (v_service->>'quantity')::integer <= 0
      or (v_service->>'subtotal_paise')::bigint <> (v_service->>'agreed_rate_paise')::bigint * (v_service->>'quantity')::integer then
      raise exception 'Project service rate, quantity, or total is invalid';
    end if;
    if not exists (select 1 from public.services where id = (v_service->>'service_id')::uuid and status = 'ACTIVE') then
      raise exception 'Selected service is unavailable';
    end if;
    insert into public.project_services(project_id, service_id, agreed_rate_paise, quantity, billing_timeline, subtotal_paise)
    values (v_project.id, (v_service->>'service_id')::uuid, (v_service->>'agreed_rate_paise')::bigint,
      (v_service->>'quantity')::integer, v_service->>'billing_timeline', (v_service->>'subtotal_paise')::bigint);
  end loop;

  for v_assignment in select value from jsonb_array_elements(coalesce(p_assignments, '[]'::jsonb)) loop
    if not exists (select 1 from public.workers where id = (v_assignment->>'workerId')::uuid and status = 'ACTIVE') then
      raise exception 'Every assigned worker must be active';
    end if;
    insert into public.project_assignments(project_id, worker_id, role)
    values (v_project.id, (v_assignment->>'workerId')::uuid, btrim(v_assignment->>'role'));
  end loop;

  for v_milestone in select value from jsonb_array_elements(coalesce(p_milestones, '[]'::jsonb)) loop
    if btrim(coalesce(v_milestone->>'title', '')) = '' then raise exception 'Milestone title is required'; end if;
    insert into public.project_milestones(project_id, title, target_date, status)
    values (v_project.id, btrim(v_milestone->>'title'), (v_milestone->>'targetDate')::date,
      coalesce(v_milestone->>'status', 'PENDING'));
  end loop;

  insert into public.project_creation_requests(idempotency_key, actor_admin_id, project_id)
  values (p_idempotency_key, p_actor_id, v_project.id);
  return v_project.id;
end;
$$;

grant execute on function public.create_project_atomic(jsonb,jsonb,jsonb,jsonb,uuid,uuid) to authenticated;

create or replace function public.create_service_atomic(
  p_service jsonb, p_timelines jsonb, p_actor_id uuid, p_idempotency_key uuid
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_service public.services%rowtype;
  v_timeline jsonb;
  v_existing uuid;
begin
  if not public.is_active_admin() or p_actor_id is distinct from auth.uid() then raise exception 'Administrator access required'; end if;
  if p_idempotency_key is null then raise exception 'Request key is required'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_actor_id::text || ':' || p_idempotency_key::text, 0));
  select service_id into v_existing from public.service_creation_requests
    where idempotency_key = p_idempotency_key and actor_admin_id = p_actor_id;
  if v_existing is not null then return jsonb_build_object('service_id', v_existing, 'replayed', true); end if;
  if jsonb_typeof(p_timelines) <> 'array' or jsonb_array_length(p_timelines) = 0 then
    raise exception 'At least one billing timeline is required';
  end if;
  insert into public.services(name, description, business_division, default_price_paise, default_timeline, status)
  values (btrim(p_service->>'name'), nullif(btrim(p_service->>'description'), ''), (p_service->>'business_division')::business_division_code,
    (p_service->>'default_price_paise')::bigint, p_service->>'default_timeline', coalesce(p_service->>'status', 'ACTIVE'))
  returning * into v_service;
  for v_timeline in select value from jsonb_array_elements(p_timelines) loop
    insert into public.service_billing_timelines(service_id, timeline, price_paise)
    values (v_service.id, v_timeline->>'timeline', (v_timeline->>'price_paise')::bigint);
  end loop;
  insert into public.service_creation_requests(idempotency_key, actor_admin_id, service_id)
    values (p_idempotency_key, p_actor_id, v_service.id);
  return jsonb_build_object('service_id', v_service.id, 'replayed', false);
end;
$$;

grant execute on function public.create_service_atomic(jsonb,jsonb,uuid,uuid) to authenticated;

create or replace function public.update_service_atomic(
  p_service_id uuid, p_patch jsonb, p_timelines jsonb
) returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_active_admin() then raise exception 'Administrator access required'; end if;
  if not exists (select 1 from public.services where id = p_service_id) then raise exception 'Service not found'; end if;
  update public.services set
    name = coalesce(p_patch->>'name', name),
    description = coalesce(p_patch->>'description', description),
    business_division = coalesce((p_patch->>'business_division')::business_division_code, business_division),
    default_price_paise = coalesce((p_patch->>'default_price_paise')::bigint, default_price_paise),
    default_timeline = coalesce(p_patch->>'default_timeline', default_timeline),
    status = coalesce(p_patch->>'status', status),
    updated_at = timezone('utc'::text, now())
  where id = p_service_id;
  if p_timelines is not null then
    if jsonb_typeof(p_timelines) <> 'array' or jsonb_array_length(p_timelines) = 0 then
      raise exception 'At least one billing timeline is required';
    end if;
    delete from public.service_billing_timelines where service_id = p_service_id;
    insert into public.service_billing_timelines(service_id, timeline, price_paise)
    select p_service_id, value->>'timeline', (value->>'price_paise')::bigint
    from jsonb_array_elements(p_timelines);
  end if;
end;
$$;

grant execute on function public.update_service_atomic(uuid,jsonb,jsonb) to authenticated;
