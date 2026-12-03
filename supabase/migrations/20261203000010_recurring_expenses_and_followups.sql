-- Checkpoint D: Durable recurring expense execution engine (Section 10)
-- and persistent payment follow-up logs (Section 9).
-- Forward-only, non-destructive.

create table if not exists public.recurring_expense_schedules (
  id uuid primary key default gen_random_uuid(),
  expense_template_id uuid references public.company_expenses(id) on delete set null,
  category text not null,
  vendor_name text,
  business_division text not null check (business_division in ('WEB_DEV', 'DIGITAL_MKT', 'SHARED')),
  amount_paise bigint not null check (amount_paise > 0),
  payment_mode text not null check (payment_mode in ('CASH', 'CARD', 'UPI', 'BANK_TRANSFER', 'CHEQUE')),
  description text,
  frequency text not null check (frequency in ('MONTHLY', 'YEARLY')),
  anchor_day integer not null check (anchor_day between 1 and 31),
  start_date date not null,
  end_date date,
  next_occurrence_date date not null,
  status text not null default 'ACTIVE' check (status in ('ACTIVE', 'PAUSED', 'CANCELLED')),
  last_run_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.recurring_expense_job_runs (
  id uuid primary key default gen_random_uuid(),
  schedule_id uuid not null references public.recurring_expense_schedules(id) on delete cascade,
  occurrence_date date not null,
  status text not null check (status in ('RUNNING', 'SUCCEEDED', 'FAILED')),
  generated_expense_id uuid references public.company_expenses(id) on delete set null,
  error_message text,
  created_at timestamptz not null default timezone('utc', now()),
  unique (schedule_id, occurrence_date)
);

create table if not exists public.payment_followups (
  id uuid primary key default gen_random_uuid(),
  alert_key text not null,
  customer_id uuid references public.customers(id) on delete set null,
  channel text not null check (channel in ('NOTE', 'CALL', 'MESSAGE')),
  remark text not null,
  promised_date date,
  actor_email text not null,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_payment_followups_alert_key on public.payment_followups(alert_key, created_at desc);
create index if not exists idx_recurring_exp_due on public.recurring_expense_schedules(status, next_occurrence_date);

alter table public.recurring_expense_schedules enable row level security;
alter table public.recurring_expense_job_runs enable row level security;
alter table public.payment_followups enable row level security;

drop policy if exists "Admin access to recurring_expense_schedules" on public.recurring_expense_schedules;
create policy "Admin access to recurring_expense_schedules"
  on public.recurring_expense_schedules for all
  using (public.is_active_admin()) with check (public.is_active_admin());

drop policy if exists "Admin access to recurring_expense_job_runs" on public.recurring_expense_job_runs;
create policy "Admin access to recurring_expense_job_runs"
  on public.recurring_expense_job_runs for all
  using (public.is_active_admin()) with check (public.is_active_admin());

drop policy if exists "Admin access to payment_followups" on public.payment_followups;
create policy "Admin access to payment_followups"
  on public.payment_followups for all
  using (public.is_active_admin()) with check (public.is_active_admin());

create or replace function public.process_due_recurring_expenses(
  p_now date default current_date,
  p_limit integer default 100
)
returns integer language plpgsql security definer set search_path = public as $$
declare
  s record;
  v_exp_id uuid;
  v_job_id uuid;
  v_total integer := 0;
  v_next date;
begin
  if not public.is_authorized_financial_caller() then
    raise exception 'Financial administrator access required';
  end if;

  for s in
    select * from public.recurring_expense_schedules
    where status = 'ACTIVE'
      and next_occurrence_date <= p_now
      and (end_date is null or next_occurrence_date <= end_date)
    order by next_occurrence_date
    limit p_limit
    for update skip locked
  loop
    v_exp_id := null;
    v_job_id := null;

    insert into public.recurring_expense_job_runs(schedule_id, occurrence_date, status)
    values (s.id, s.next_occurrence_date, 'RUNNING')
    on conflict (schedule_id, occurrence_date) do nothing
    returning id into v_job_id;

    if v_job_id is not null then
      insert into public.company_expenses(
        expense_code,
        expense_date,
        category,
        vendor_name,
        business_division,
        amount_paise,
        payment_mode,
        description,
        is_recurring,
        recurring_frequency,
        payment_status
      ) values (
        'EXP-' || lpad(nextval('public.ref_code_seq')::text, 6, '0'),
        s.next_occurrence_date,
        s.category,
        s.vendor_name,
        s.business_division,
        s.amount_paise,
        s.payment_mode,
        coalesce(s.description, 'Scheduled recurring expense'),
        true,
        s.frequency,
        'UNPAID'
      ) returning id into v_exp_id;

      update public.recurring_expense_job_runs
      set status = 'SUCCEEDED', generated_expense_id = v_exp_id
      where id = v_job_id;

      v_total := v_total + 1;
    end if;

    v_next := public.advance_billing_date(s.next_occurrence_date, s.frequency, s.anchor_day);
    update public.recurring_expense_schedules
    set next_occurrence_date = v_next,
        last_run_at = timezone('utc', now()),
        updated_at = timezone('utc', now())
    where id = s.id;
  end loop;

  return v_total;
end; $$;

grant execute on function public.process_due_recurring_expenses(date, integer) to authenticated;
