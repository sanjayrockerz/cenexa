-- Tie actual advance receipts to later invoice allocations so commission is
-- earned once when collected money becomes eligible service revenue.
create table if not exists public.advance_allocation_receipts (
  allocation_id uuid not null references public.advance_allocations(id) on delete restrict,
  payment_id uuid not null references public.payments(id) on delete restrict,
  amount_paise bigint not null check (amount_paise > 0),
  created_at timestamptz not null default timezone('utc'::text, now()),
  primary key (allocation_id, payment_id)
);
alter table public.advance_allocation_receipts enable row level security;
revoke all on public.advance_allocation_receipts from public, anon, authenticated;

-- An allocation can cover parts of multiple dated receipts. Preserve each
-- source receipt link to support audit, commission calculation and refunds.
create or replace function public.link_allocated_advance_receipts()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_advance_id uuid;
  v_unlinked bigint := new.amount_paise;
  v_receipt record;
  v_previously_linked bigint;
  v_piece bigint;
begin
  select advance_id into v_advance_id from public.advance_allocations where id = new.id;
  for v_receipt in
    select p.id, p.amount_paise
    from public.advance_instalments i
    join public.payments p on p.id = i.payment_id
    where i.advance_id = v_advance_id and i.status = 'PAID' and p.reversed_at is null
    order by p.payment_date, p.created_at, p.id
    for update of p
  loop
    exit when v_unlinked <= 0;
    select coalesce(sum(amount_paise),0) into v_previously_linked
      from public.advance_allocation_receipts where payment_id = v_receipt.id;
    v_piece := least(v_unlinked, greatest(0, v_receipt.amount_paise - v_previously_linked));
    if v_piece > 0 then
      insert into public.advance_allocation_receipts(allocation_id, payment_id, amount_paise)
        values (new.id, v_receipt.id, v_piece);
      v_unlinked := v_unlinked - v_piece;
    end if;
  end loop;
  if v_unlinked > 0 then raise exception 'Advance allocation could not be reconciled to unreversed receipt rows'; end if;
  return new;
end;
$$;
drop trigger if exists trg_link_allocated_advance_receipts on public.advance_allocations;
create trigger trg_link_allocated_advance_receipts
after insert on public.advance_allocations
for each row execute function public.link_allocated_advance_receipts();

-- Keep source payment linkage while allowing multiple partial allocations of
-- the same receipt to accrue separately under stable allocation idempotency.
drop index if exists public.idx_referral_commissions_unique_payment_event;

create or replace function public.accrue_referral_commission_on_advance_allocation()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_payment public.payments%rowtype;
  v_allocation public.advance_allocations%rowtype;
  v_advance public.advance_orders%rowtype;
  v_partner public.referral_partners%rowtype;
  v_commission bigint;
  v_remaining_cap bigint;
begin
  select * into v_allocation from public.advance_allocations where id = new.allocation_id;
  select * into v_advance from public.advance_orders where id = v_allocation.advance_id;
  select * into v_payment from public.payments where id = new.payment_id;
  if not found or v_payment.reversed_at is not null or v_payment.customer_id <> v_advance.customer_id then return new; end if;

  for v_partner in
    select * from public.referral_partners
    where referred_customer_id = v_advance.customer_id
      and (effective_from is null or v_payment.payment_date >= effective_from)
      and (effective_to is null or v_payment.payment_date <= effective_to)
    for update
  loop
    if v_partner.policy_type = 'FIRST_ORDER' and exists (
      select 1 from public.referral_commissions where partner_id = v_partner.id and event_type = 'ACCRUAL'
    ) then continue; end if;
    v_commission := case
      when v_partner.commission_type = 'PERCENTAGE' then round(new.amount_paise::numeric * v_partner.commission_value / 100)::bigint
      else round(v_partner.commission_value * 100)::bigint
    end;
    if v_partner.policy_type = 'CAPPED' and v_partner.cap_paise is not null then
      v_remaining_cap := greatest(0, v_partner.cap_paise - coalesce(v_partner.earned_paise,0));
      v_commission := least(v_commission, v_remaining_cap);
    end if;
    if v_commission <= 0 then continue; end if;
    insert into public.referral_commissions(partner_id,payment_id,invoice_id,event_type,amount_paise,notes,idempotency_key,actor_email,event_date)
    values (v_partner.id,v_payment.id,v_allocation.invoice_id,'ACCRUAL',v_commission,
      'Commission on collected advance allocated to eligible invoice',
      'auto-referral-advance-'||v_partner.id::text||'-'||new.allocation_id::text||'-'||new.payment_id::text,
      nullif(current_setting('request.jwt.claim.email',true),''),v_payment.payment_date)
    on conflict (idempotency_key) do nothing;
    if found then
      update public.referral_partners set earned_paise=coalesce(earned_paise,0)+v_commission,
        balance_paise=greatest(0,coalesce(earned_paise,0)+v_commission-coalesce(paid_paise,0)),status='ACTIVE'
        where id=v_partner.id;
    end if;
  end loop;
  return new;
end;
$$;
drop trigger if exists trg_referral_accrual_on_advance_allocation on public.advance_allocation_receipts;
create trigger trg_referral_accrual_on_advance_allocation
after insert on public.advance_allocation_receipts
for each row execute function public.accrue_referral_commission_on_advance_allocation();
grant execute on function public.accrue_referral_commission_on_advance_allocation() to authenticated;
