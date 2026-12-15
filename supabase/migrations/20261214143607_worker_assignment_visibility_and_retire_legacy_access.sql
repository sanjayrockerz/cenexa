-- Forward-only worker portal access correction.
-- Workers may read only their own assignment rows; admins retain the existing policies.
-- Retire worker-only access to Leads and Calendar while preserving the historical records.

drop policy if exists "Worker reads assigned leads" on public.leads;
drop policy if exists "Worker reads assigned calendar_events" on public.calendar_events;

drop policy if exists "Workers can read only their project assignments" on public.project_assignments;
create policy "Workers can read only their project assignments"
  on public.project_assignments
  for select
  to authenticated
  using (worker_id = public.current_worker_id());

-- RLS applies only after the role has table-level SELECT permission. Keep
-- access row-scoped through the policy above instead of leaving workers with
-- a permission error before the policy can run.
grant select on public.project_assignments to authenticated;
