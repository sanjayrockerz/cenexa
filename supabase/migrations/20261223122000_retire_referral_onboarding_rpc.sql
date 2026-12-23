-- Keep the historical RPC available for audit/rollback purposes but prevent
-- authenticated callers from creating new referral agreements.
revoke execute on function public.create_customer_with_referral_atomic(
  text, text, text, text, text, text, text[], text, text, uuid, uuid, text,
  text, text, text, numeric, text, bigint, date, date
) from public, anon, authenticated;
