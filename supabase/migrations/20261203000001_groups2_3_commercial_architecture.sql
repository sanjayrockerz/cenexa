-- Cenexa Groups 2 & 3: ownership history and durable commercial agreements.
-- Forward-only. No applied migration is rewritten and no financial record is deleted.

create sequence if not exists public.agr_code_seq start 1;
create sequence if not exists public.agr_version_seq start 1;

alter table public.customers add column if not exists whatsapp text;
alter table public.customers add column if not exists country text;
alter table public.customers add column if not exists state_region text;
alter table public.customers add column if not exists postal_code text;
alter table public.customers add column if not exists acquisition_source text;
alter table public.customers add column if not exists original_acquisition_owner_id uuid references public.workers(id) on delete set null;
alter table public.customers add column if not exists onboarded_by_admin_id uuid references public.admin_profiles(id) on delete set null;
alter table public.customers add column if not exists account_manager_id uuid references public.workers(id) on delete set null;
alter table public.customers add column if not exists sales_representative_id uuid references public.workers(id) on delete set null;
alter table public.customers add column if not exists custom_fields jsonb not null default '{}'::jsonb;
alter table public.projects add column if not exists project_manager_id uuid references public.workers(id) on delete set null;

create table if not exists public.customer_responsibility_history (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete restrict,
  responsibility_type text not null check (responsibility_type in ('ACQUISITION_OWNER','ACCOUNT_MANAGER','SALES_REPRESENTATIVE','PROJECT_MANAGER','REFERRAL_PARTNER')),
  previous_worker_id uuid references public.workers(id) on delete set null,
  new_worker_id uuid references public.workers(id) on delete set null,
  effective_from timestamptz not null default timezone('utc', now()),
  reason text,
  actor_admin_id uuid references public.admin_profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.commercial_agreements (
  id uuid primary key default gen_random_uuid(),
  agreement_code text not null unique default ('AGR-' || lpad(nextval('public.agr_code_seq')::text, 4, '0')),
  customer_id uuid not null references public.customers(id) on delete restrict,
  name text not null,
  arrangement_type text not null check (arrangement_type in ('ONE_TIME','RETAINER','SAAS','HOSTING','DOMAIN','MAINTENANCE','HYBRID','CUSTOM')),
  business_division business_division_code not null,
  service_id uuid references public.services(id) on delete set null,
  project_id uuid references public.projects(id) on delete set null,
  responsible_worker_id uuid references public.workers(id) on delete set null,
  start_date date not null,
  end_date date,
  status text not null default 'DRAFT' check (status in ('DRAFT','ACTIVE','PAUSED','EXPIRED','CANCELLED')),
  payment_terms_days integer not null default 15 check (payment_terms_days >= 0 and payment_terms_days <= 365),
  renewal_type text not null default 'NONE' check (renewal_type in ('NONE','MONTHLY','YEARLY','CUSTOM')),
  renewal_notice_days integer not null default 30 check (renewal_notice_days >= 0),
  timezone text not null default 'Asia/Kolkata',
  notes text,
  created_by_admin_id uuid references public.admin_profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  check (end_date is null or end_date >= start_date)
);

create table if not exists public.commercial_agreement_versions (
  id uuid primary key default gen_random_uuid(),
  agreement_id uuid not null references public.commercial_agreements(id) on delete restrict,
  version_number integer not null,
  effective_from date not null,
  effective_to date,
  change_reason text,
  created_by_admin_id uuid references public.admin_profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  unique (agreement_id, version_number),
  check (effective_to is null or effective_to >= effective_from)
);

create table if not exists public.agreement_charge_components (
  id uuid primary key default gen_random_uuid(),
  agreement_version_id uuid not null references public.commercial_agreement_versions(id) on delete restrict,
  description text not null,
  service_id uuid references public.services(id) on delete set null,
  amount_paise bigint not null check (amount_paise >= 0),
  quantity integer not null default 1 check (quantity > 0),
  currency text not null default 'INR' check (currency = 'INR'),
  frequency text not null check (frequency in ('ONE_TIME','WEEKLY','MONTHLY','YEARLY')),
  billing_trigger text not null default 'SCHEDULED' check (billing_trigger in ('SCHEDULED','MILESTONE','MANUAL')),
  anchor_date date not null,
  start_date date not null,
  end_date date,
  due_terms_days integer not null default 15 check (due_terms_days >= 0 and due_terms_days <= 365),
  milestone_id uuid references public.project_milestones(id) on delete set null,
  status text not null default 'ACTIVE' check (status in ('ACTIVE','PAUSED','ENDED')),
  created_at timestamptz not null default timezone('utc', now()),
  check (end_date is null or end_date >= start_date),
  check ((billing_trigger = 'MILESTONE' and milestone_id is not null) or billing_trigger <> 'MILESTONE')
);

create table if not exists public.billing_schedules (
  id uuid primary key default gen_random_uuid(),
  agreement_id uuid not null references public.commercial_agreements(id) on delete restrict,
  component_id uuid not null unique references public.agreement_charge_components(id) on delete restrict,
  frequency text not null check (frequency in ('ONE_TIME','WEEKLY','MONTHLY','YEARLY')),
  anchor_date date not null,
  next_billing_date date not null,
  last_processed_period text,
  timezone text not null default 'Asia/Kolkata',
  status text not null default 'ACTIVE' check (status in ('ACTIVE','PAUSED','COMPLETED','FAILED')),
  last_error text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.billing_occurrences (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete restrict,
  agreement_id uuid not null references public.commercial_agreements(id) on delete restrict,
  agreement_version_id uuid not null references public.commercial_agreement_versions(id) on delete restrict,
  component_id uuid not null references public.agreement_charge_components(id) on delete restrict,
  schedule_id uuid references public.billing_schedules(id) on delete restrict,
  milestone_id uuid references public.project_milestones(id) on delete set null,
  service_period_start date not null,
  service_period_end date not null,
  trigger_key text not null,
  amount_paise bigint not null check (amount_paise >= 0),
  due_date date not null,
  state text not null default 'ELIGIBLE' check (state in ('ELIGIBLE','INVOICED','CANCELLED','FAILED')),
  invoice_id uuid references public.invoices(id) on delete set null,
  generated_at timestamptz not null default timezone('utc', now()),
  unique (component_id, trigger_key),
  check (service_period_end >= service_period_start)
);

create table if not exists public.billing_execution_jobs (
  id uuid primary key default gen_random_uuid(),
  schedule_id uuid references public.billing_schedules(id) on delete set null,
  job_type text not null check (job_type in ('SCHEDULE','MILESTONE','RECONCILIATION')),
  status text not null check (status in ('RUNNING','SUCCEEDED','FAILED','RETRYING')),
  attempt integer not null default 1 check (attempt > 0),
  error_message text,
  started_at timestamptz not null default timezone('utc', now()),
  finished_at timestamptz,
  created_by_admin_id uuid references public.admin_profiles(id) on delete set null
);

create table if not exists public.agreement_history (
  id uuid primary key default gen_random_uuid(),
  agreement_id uuid not null references public.commercial_agreements(id) on delete restrict,
  event_type text not null check (event_type in ('CREATED','VALIDATED','ACTIVATED','PAUSED','RESUMED','AMENDED','RENEWED','CANCELLED','EXPIRED','RETRY')),
  from_status text,
  to_status text,
  effective_date date,
  metadata jsonb not null default '{}'::jsonb,
  actor_admin_id uuid references public.admin_profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists commercial_agreements_customer_idx on public.commercial_agreements(customer_id, status);
create index if not exists billing_occurrences_state_idx on public.billing_occurrences(state, due_date);
create index if not exists billing_schedules_due_idx on public.billing_schedules(status, next_billing_date);
create index if not exists agreement_history_agreement_idx on public.agreement_history(agreement_id, created_at desc);

do $$
declare t text;
begin
  foreach t in array array['customer_responsibility_history','commercial_agreements','commercial_agreement_versions','agreement_charge_components','billing_schedules','billing_occurrences','billing_execution_jobs','agreement_history'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "Admins can manage %s" on public.%I', t, t);
    execute format('create policy "Admins can manage %s" on public.%I for all using (public.is_active_admin()) with check (public.is_active_admin())', t, t);
  end loop;
end $$;

create or replace function public.advance_billing_date(p_date date, p_frequency text, p_anchor_day integer)
returns date language plpgsql immutable set search_path = public as $$
declare target date; month_start date;
begin
  if p_frequency = 'WEEKLY' then return p_date + 7;
  elsif p_frequency = 'YEARLY' then
    target := make_date(extract(year from p_date)::int + 1, extract(month from p_date)::int, 1);
    return make_date(extract(year from target)::int, extract(month from target)::int, least(p_anchor_day, extract(day from (date_trunc('month', target + interval '1 month') - interval '1 day'))::int));
  elsif p_frequency = 'MONTHLY' then
    month_start := date_trunc('month', p_date + interval '1 month')::date;
    return make_date(extract(year from month_start)::int, extract(month from month_start)::int, least(p_anchor_day, extract(day from (date_trunc('month', month_start + interval '1 month') - interval '1 day'))::int));
  end if;
  return p_date + 1;
end; $$;

create or replace function public.process_due_billing_schedules(p_now date default current_date, p_limit integer default 100)
returns integer language plpgsql security definer set search_path = public as $$
declare s record; v_end date; v_key text; v_inserted integer; v_total integer := 0; v_job uuid;
begin
  for s in select bs.*, ac.customer_id, ac.id agreement_id, ac.status agreement_status, ac.payment_terms_days, av.id version_id, c.amount_paise, c.quantity, c.end_date component_end
    from billing_schedules bs join commercial_agreements ac on ac.id = bs.agreement_id
    join agreement_charge_components c on c.id = bs.component_id
    join commercial_agreement_versions av on av.agreement_id = ac.id and av.effective_from <= bs.next_billing_date and (av.effective_to is null or av.effective_to >= bs.next_billing_date)
    where bs.status = 'ACTIVE' and bs.next_billing_date <= p_now and ac.status = 'ACTIVE' and c.status = 'ACTIVE' and c.frequency <> 'ONE_TIME' and c.billing_trigger = 'SCHEDULED'
    order by bs.next_billing_date limit p_limit for update of bs skip locked loop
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

create or replace function public.create_milestone_billing_occurrence(p_milestone_id uuid)
returns integer language plpgsql security definer set search_path = public as $$
declare c record; v_count integer := 0; v_customer uuid; v_agreement uuid; v_version uuid; v_key text;
begin
  select p.customer_id into v_customer from project_milestones m join projects p on p.id = m.project_id where m.id = p_milestone_id;
  for c in select cc.*, av.agreement_id from agreement_charge_components cc join commercial_agreement_versions av on av.id = cc.agreement_version_id where cc.milestone_id = p_milestone_id and cc.billing_trigger = 'MILESTONE' and cc.status = 'ACTIVE' loop
    select id into v_agreement from commercial_agreements where id = c.agreement_id and customer_id = v_customer and status = 'ACTIVE';
    select id into v_version from commercial_agreement_versions where id = c.agreement_version_id;
    v_key := 'MILESTONE:' || p_milestone_id::text;
    insert into billing_occurrences(customer_id, agreement_id, agreement_version_id, component_id, milestone_id, service_period_start, service_period_end, trigger_key, amount_paise, due_date)
      values (v_customer, v_agreement, v_version, c.id, p_milestone_id, current_date, current_date, v_key, c.amount_paise * c.quantity, current_date + c.due_terms_days)
      on conflict (component_id, trigger_key) do nothing;
    get diagnostics v_count = row_count;
  end loop;
  return v_count;
end; $$;

grant execute on function public.advance_billing_date(date, text, integer) to authenticated;
grant execute on function public.process_due_billing_schedules(date, integer) to authenticated;
grant execute on function public.create_milestone_billing_occurrence(uuid) to authenticated;
