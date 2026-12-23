-- Retire creation of new referral agreements while keeping historical balances
-- readable and preserving the existing accrual and payout accounting workflows.
drop policy if exists "Admin access to referral partners" on public.referral_partners;
create policy "Admin read legacy referral partners"
  on public.referral_partners for select to authenticated
  using (exists (
    select 1 from public.admin_profiles ap
    where ap.id = auth.uid() and ap.role in ('SUPER_ADMIN', 'FINANCE_ADMIN', 'OPS_ADMIN')
  ));

-- Existing agreements continue to accrue payment commissions and may need
-- balance corrections. RLS intentionally offers no INSERT or DELETE policy.
create policy "Admins maintain existing referral balances"
  on public.referral_partners for update to authenticated
  using (exists (
    select 1 from public.admin_profiles ap
    where ap.id = auth.uid() and ap.role in ('SUPER_ADMIN', 'FINANCE_ADMIN', 'OPS_ADMIN')
  ))
  with check (exists (
    select 1 from public.admin_profiles ap
    where ap.id = auth.uid() and ap.role in ('SUPER_ADMIN', 'FINANCE_ADMIN', 'OPS_ADMIN')
  ));

revoke execute on function public.create_customer_with_referral_atomic(
  text, text, text, text, text, text, text[], text, text, uuid, uuid, text,
  text, text, text, numeric, text, bigint, date, date
) from public, anon, authenticated;

notify pgrst, 'reload schema';
