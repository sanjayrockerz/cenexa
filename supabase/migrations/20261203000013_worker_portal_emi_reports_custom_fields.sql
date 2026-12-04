-- CENEXA: Original Client Specification Compliance Migration
-- Covers:
--   Checkpoint A: Restricted Worker Portal (worker_accounts, worker_login_events, RLS)
--   Checkpoint B: EMI Instalment Invoice Linkage & Atomic Generation RPC
--   Checkpoint C: Expense Budgets (Budget vs Actual)
--   Checkpoint D: Dynamic Custom Fields (definitions + values)
-- Forward-only, non-destructive.

-- ============================================================================
-- 1. CHECKPOINT A: Worker Accounts & Login Events
-- ============================================================================
create table if not exists public.worker_accounts (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null unique references public.workers(id) on delete cascade,
  auth_user_id uuid unique references auth.users(id) on delete set null,
  worker_code text not null unique,
  email text not null,
  status text not null default 'ACTIVE' check (status in ('ACTIVE', 'INACTIVE')),
  permissions jsonb not null default '{"canViewProjects":true,"canViewLeads":true,"canViewMeetings":true,"canUpdateTaskStatus":true,"canViewOwnCompensation":false}'::jsonb,
  last_login_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.worker_login_events (
  id uuid primary key default gen_random_uuid(),
  worker_account_id uuid references public.worker_accounts(id) on delete set null,
  email text not null,
  event_type text not null check (event_type in ('LOGIN_SUCCESS', 'LOGIN_FAILED', 'LOGOUT', 'PASSWORD_RESET_REQUESTED')),
  created_at timestamptz not null default timezone('utc', now())
);

alter table public.worker_accounts enable row level security;
alter table public.worker_login_events enable row level security;

create or replace function public.current_worker_id()
returns uuid language sql stable security definer set search_path = public as $$
  select wa.worker_id
  from public.worker_accounts wa
  join public.workers w on w.id = wa.worker_id
  where wa.auth_user_id = auth.uid()
    and wa.status = 'ACTIVE'
    and w.status = 'ACTIVE'
  limit 1;
$$;

grant execute on function public.current_worker_id() to authenticated;

drop policy if exists "Admin full access worker_accounts" on public.worker_accounts;
create policy "Admin full access worker_accounts"
  on public.worker_accounts for all
  using (public.is_active_admin()) with check (public.is_active_admin());

drop policy if exists "Worker reads own account" on public.worker_accounts;
create policy "Worker reads own account"
  on public.worker_accounts for select
  using (auth_user_id = auth.uid() and status = 'ACTIVE');

drop policy if exists "Admin reads worker_login_events" on public.worker_login_events;
create policy "Admin reads worker_login_events"
  on public.worker_login_events for all
  using (public.is_active_admin()) with check (public.is_active_admin());

-- Least-privilege worker RLS on assigned work only
drop policy if exists "Worker reads assigned projects" on public.projects;
create policy "Worker reads assigned projects"
  on public.projects for select
  using (
    public.current_worker_id() is not null and (
      project_manager_id = public.current_worker_id()
      or exists (
        select 1 from public.project_assignments pa
        where pa.project_id = projects.id and pa.worker_id = public.current_worker_id()
      )
    )
  );

drop policy if exists "Worker reads assigned leads" on public.leads;
create policy "Worker reads assigned leads"
  on public.leads for select
  using (public.current_worker_id() is not null and assigned_worker_id = public.current_worker_id());

drop policy if exists "Worker reads assigned calendar_events" on public.calendar_events;
create policy "Worker reads assigned calendar_events"
  on public.calendar_events for select
  using (public.current_worker_id() is not null and assigned_worker_id = public.current_worker_id());

drop policy if exists "Worker reads own compensation when permitted" on public.worker_compensation;
create policy "Worker reads own compensation when permitted"
  on public.worker_compensation for select
  using (
    public.current_worker_id() is not null
    and worker_id = public.current_worker_id()
    and exists (
      select 1 from public.worker_accounts wa
      where wa.worker_id = public.current_worker_id()
        and coalesce((wa.permissions->>'canViewOwnCompensation')::boolean, false) = true
    )
  );

-- ============================================================================
-- 2. CHECKPOINT B: EMI Instalment Invoice Linkage & Atomic RPC
-- ============================================================================
alter table public.invoices
  add column if not exists emi_plan_id uuid references public.emi_plans(id) on delete set null,
  add column if not exists emi_instalment_id uuid references public.emi_instalments(id) on delete set null;

create unique index if not exists idx_invoices_unique_emi_instalment
  on public.invoices(emi_instalment_id)
  where emi_instalment_id is not null and status <> 'CANCELLED';

create or replace function public.generate_emi_instalment_invoice_atomic(
  p_emi_id uuid,
  p_instalment_id uuid,
  p_issue_as_draft boolean default true
)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_plan public.emi_plans%rowtype;
  v_inst public.emi_instalments%rowtype;
  v_cus public.customers%rowtype;
  v_existing uuid;
  v_inv_id uuid;
  v_inv_no text;
  v_status text;
  v_paid bigint;
  v_bal bigint;
begin
  if not public.is_authorized_financial_caller() then
    raise exception 'Financial administrator access required';
  end if;

  select * into v_plan from public.emi_plans where id = p_emi_id for update;
  if not found then raise exception 'EMI plan not found'; end if;

  select * into v_inst from public.emi_instalments where id = p_instalment_id and emi_id = p_emi_id for update;
  if not found then raise exception 'EMI instalment not found'; end if;

  select id into v_existing from public.invoices
  where emi_instalment_id = p_instalment_id and status <> 'CANCELLED'
  limit 1;
  if v_existing is not null then
    return v_existing;
  end if;

  select * into v_cus from public.customers where id = v_plan.customer_id;
  v_inv_no := 'INV-EMI-' || lpad(nextval('public.ref_code_seq')::text, 6, '0');
  v_status := case when v_inst.status = 'PAID' then 'PAID' when p_issue_as_draft then 'DRAFT' else 'PENDING' end;
  v_paid := case when v_inst.status = 'PAID' then v_inst.amount_paise else 0 end;
  v_bal := v_inst.amount_paise - v_paid;

  insert into public.invoices(
    invoice_number,
    customer_id,
    business_division,
    invoice_type,
    status,
    issue_date,
    due_date,
    subtotal_paise,
    discount_paise,
    gst_enabled,
    gst_rate_percent,
    cgst_paise,
    sgst_paise,
    igst_paise,
    total_paise,
    paid_paise,
    balance_paise,
    emi_plan_id,
    emi_instalment_id,
    customer_snapshot,
    notes
  ) values (
    v_inv_no,
    v_plan.customer_id,
    v_plan.business_division,
    'EMI',
    v_status,
    current_date,
    v_inst.due_date,
    v_inst.amount_paise,
    0,
    false,
    0,
    0,
    0,
    0,
    v_inst.amount_paise,
    v_paid,
    v_bal,
    v_plan.id,
    v_inst.id,
    jsonb_build_object(
      'code', v_cus.code,
      'companyName', v_cus.company_name,
      'contactPerson', v_cus.contact_person,
      'phone', v_cus.phone,
      'email', v_cus.email,
      'billingAddress', v_cus.billing_address,
      'gstin', v_cus.gstin
    ),
    'EMI Plan ' || v_plan.emi_number || ' — Instalment #' || v_inst.instalment_number
  ) returning id into v_inv_id;

  insert into public.invoice_items(
    invoice_id,
    description,
    billing_timeline,
    quantity,
    rate_paise,
    amount_paise
  ) values (
    v_inv_id,
    'EMI Instalment #' || v_inst.instalment_number || ' of ' || v_plan.duration_months || ' (' || v_plan.emi_number || ')',
    'MONTHLY',
    1,
    v_inst.amount_paise,
    v_inst.amount_paise
  );

  return v_inv_id;
end; $$;

grant execute on function public.generate_emi_instalment_invoice_atomic(uuid, uuid, boolean) to authenticated;

-- ============================================================================
-- 3. CHECKPOINT C: Expense Budgets (Budget vs Actual)
-- ============================================================================
create table if not exists public.expense_budgets (
  id uuid primary key default gen_random_uuid(),
  category text not null,
  business_division text not null check (business_division in ('WEB_DEV', 'DIGITAL_MKT', 'SHARED', 'COMBINED')),
  period_month text not null,
  budget_paise bigint not null check (budget_paise >= 0),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (category, business_division, period_month)
);

alter table public.expense_budgets enable row level security;
drop policy if exists "Admin access expense_budgets" on public.expense_budgets;
create policy "Admin access expense_budgets"
  on public.expense_budgets for all
  using (public.is_active_admin()) with check (public.is_active_admin());

-- ============================================================================
-- 4. CHECKPOINT D: Dynamic Custom Fields
-- ============================================================================
create table if not exists public.custom_field_definitions (
  id uuid primary key default gen_random_uuid(),
  target_module text not null check (target_module in ('BILLING', 'CUSTOMER', 'WORKER', 'EXPENSE', 'LEAD')),
  field_key text not null,
  label text not null,
  field_type text not null check (field_type in ('TEXT', 'NUMBER', 'DATE', 'DROPDOWN', 'FILE')),
  is_required boolean not null default false,
  options jsonb not null default '[]'::jsonb,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (target_module, field_key)
);

create table if not exists public.custom_field_values (
  id uuid primary key default gen_random_uuid(),
  definition_id uuid not null references public.custom_field_definitions(id) on delete cascade,
  target_module text not null check (target_module in ('BILLING', 'CUSTOMER', 'WORKER', 'EXPENSE', 'LEAD')),
  entity_id uuid not null,
  value_text text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (definition_id, entity_id)
);

alter table public.custom_field_definitions enable row level security;
alter table public.custom_field_values enable row level security;

drop policy if exists "Admin access custom_field_definitions" on public.custom_field_definitions;
create policy "Admin access custom_field_definitions"
  on public.custom_field_definitions for all
  using (public.is_active_admin()) with check (public.is_active_admin());

drop policy if exists "Admin access custom_field_values" on public.custom_field_values;
create policy "Admin access custom_field_values"
  on public.custom_field_values for all
  using (public.is_active_admin()) with check (public.is_active_admin());
