alter table public.referral_partners
  add column if not exists idempotency_key text;

create unique index if not exists referral_partners_idempotency_key_uidx
  on public.referral_partners(idempotency_key)
  where idempotency_key is not null;
