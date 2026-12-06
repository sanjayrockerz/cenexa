alter table public.agency_settings
  add column if not exists overdue_escalation_days integer not null default 35
  check (overdue_escalation_days between 1 and 365);
