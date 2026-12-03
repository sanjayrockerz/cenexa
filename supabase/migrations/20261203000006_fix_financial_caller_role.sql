-- Allow Supabase service_role (current_user / auth.role()) in addition to active admin JWTs
create or replace function public.is_authorized_financial_caller()
returns boolean language sql stable security definer set search_path = public as $$
  select current_user = 'service_role'
    or coalesce(auth.role(), '') = 'service_role'
    or coalesce(current_setting('request.jwt.claim.role', true), '') = 'service_role'
    or public.is_active_admin();
$$;
