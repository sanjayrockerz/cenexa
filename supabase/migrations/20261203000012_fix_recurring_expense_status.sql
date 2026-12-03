-- Use valid payment_status 'INCURRED_UNPAID' in process_due_recurring_expenses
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
        expense_number,
        expense_date,
        category,
        vendor_name,
        business_division,
        amount_paise,
        paid_paise,
        payment_mode,
        notes,
        is_recurring,
        recurring_frequency,
        payment_status
      ) values (
        'EXP-' || lpad(nextval('public.ref_code_seq')::text, 6, '0'),
        s.next_occurrence_date,
        s.category,
        coalesce(s.vendor_name, 'Recurring Vendor'),
        s.business_division,
        s.amount_paise,
        0,
        s.payment_mode,
        coalesce(s.description, 'Scheduled recurring expense'),
        true,
        s.frequency,
        'INCURRED_UNPAID'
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
