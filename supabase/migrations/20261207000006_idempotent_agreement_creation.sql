-- Idempotency wrapper preserves the existing atomic agreement implementation
-- while making a timed out client retry return the original agreement.
create table if not exists public.agreement_creation_requests (
  idempotency_key uuid primary key,
  actor_admin_id uuid not null references public.admin_profiles(id),
  agreement_id uuid not null unique references public.commercial_agreements(id) on delete restrict,
  created_at timestamptz not null default timezone('utc'::text, now())
);
alter table public.agreement_creation_requests enable row level security;
revoke all on public.agreement_creation_requests from anon, authenticated;

create or replace function public.create_commercial_agreement_idempotent(
  p_agreement jsonb,
  p_components jsonb,
  p_actor_id uuid,
  p_idempotency_key uuid
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing uuid;
  v_created uuid;
begin
  if not public.is_active_admin() or p_actor_id is distinct from auth.uid() then
    raise exception 'Administrator access required';
  end if;
  if p_idempotency_key is null then raise exception 'Request key is required'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_actor_id::text || ':' || p_idempotency_key::text, 0));
  select agreement_id into v_existing from public.agreement_creation_requests
    where idempotency_key = p_idempotency_key and actor_admin_id = p_actor_id;
  if v_existing is not null then return jsonb_build_object('agreement_id', v_existing, 'replayed', true); end if;
  v_created := public.create_commercial_agreement_atomic(p_agreement, p_components, p_actor_id);
  insert into public.agreement_creation_requests(idempotency_key, actor_admin_id, agreement_id)
    values (p_idempotency_key, p_actor_id, v_created);
  return jsonb_build_object('agreement_id', v_created, 'replayed', false);
end;
$$;
revoke all on function public.create_commercial_agreement_idempotent(jsonb,jsonb,uuid,uuid) from public, anon;
grant execute on function public.create_commercial_agreement_idempotent(jsonb,jsonb,uuid,uuid) to authenticated;
