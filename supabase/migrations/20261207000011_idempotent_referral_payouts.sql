alter table public.referral_payouts
  add column if not exists idempotency_key text;

create unique index if not exists referral_payouts_idempotency_key_uidx
  on public.referral_payouts(idempotency_key)
  where idempotency_key is not null;

create or replace function public.record_referral_payout_atomic(
  p_partner_id uuid,
  p_amount_paise bigint,
  p_payment_mode text,
  p_reference_note text,
  p_idempotency_key text
)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_partner public.referral_partners%rowtype;
  v_existing public.referral_payouts%rowtype;
  v_payout_id uuid;
  v_new_paid bigint;
  v_new_bal bigint;
  v_mode text;
begin
  if not public.is_authorized_financial_caller() then
    raise exception 'Financial administrator access required';
  end if;
  if p_amount_paise is null or p_amount_paise <= 0 then
    raise exception 'Payout amount must be positive';
  end if;
  if p_idempotency_key is null or length(p_idempotency_key) < 8 then
    raise exception 'Payout request key is required';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('referral-payout:' || p_idempotency_key, 0));
  v_mode := case when p_payment_mode = 'UPI_QR' then 'UPI' else p_payment_mode end;
  select * into v_existing from public.referral_payouts where idempotency_key = p_idempotency_key;
  if found then
    if v_existing.partner_id <> p_partner_id or v_existing.amount_paise <> p_amount_paise
      or v_existing.payment_mode <> v_mode
      or coalesce(v_existing.reference_note, '') <> coalesce(nullif(btrim(p_reference_note), ''), '') then
      raise exception 'Payout request key was already used with different details';
    end if;
    return v_existing.id;
  end if;

  select * into v_partner from public.referral_partners where id = p_partner_id for update;
  if not found then raise exception 'Referral partner not found'; end if;
  if p_amount_paise > coalesce(v_partner.balance_paise, 0) then
    raise exception 'Invalid payout amount: exceeds referral commission balance';
  end if;

  insert into public.referral_payouts(partner_id, amount_paise, payment_mode, reference_note, payout_date, idempotency_key)
  values (p_partner_id, p_amount_paise, v_mode, nullif(btrim(p_reference_note), ''), current_date, p_idempotency_key)
  returning id into v_payout_id;

  v_new_paid := coalesce(v_partner.paid_paise, 0) + p_amount_paise;
  v_new_bal := greatest(0, coalesce(v_partner.earned_paise, 0) - v_new_paid);
  update public.referral_partners
  set paid_paise = v_new_paid,
      balance_paise = v_new_bal,
      status = case when v_new_bal = 0 then 'SETTLED' else 'ACTIVE' end
  where id = p_partner_id;
  return v_payout_id;
end;
$$;

revoke all on function public.record_referral_payout_atomic(uuid, bigint, text, text, text) from public, anon;
grant execute on function public.record_referral_payout_atomic(uuid, bigint, text, text, text) to authenticated;

-- Keep the four-argument API retry-safe for older clients while preserving compatibility.
create or replace function public.record_referral_payout_atomic(
  p_partner_id uuid,
  p_amount_paise bigint,
  p_payment_mode text,
  p_reference_note text
)
returns uuid language plpgsql security definer set search_path = public as $$
begin
  return public.record_referral_payout_atomic(
    p_partner_id, p_amount_paise, p_payment_mode, p_reference_note, gen_random_uuid()::text
  );
end;
$$;

revoke all on function public.record_referral_payout_atomic(uuid, bigint, text, text) from public, anon;
grant execute on function public.record_referral_payout_atomic(uuid, bigint, text, text) to authenticated;
