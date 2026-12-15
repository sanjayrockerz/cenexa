-- The first unified-issuance wrapper created a placeholder invoice and then
-- tried to rewrite its audit row. Audit logs are append-only, so issue the final
-- calendar-year number before the atomic insert and let that insert record it.
create or replace function public.create_invoice_with_issued_number_atomic(
  p_invoice jsonb,
  p_items jsonb,
  p_splits jsonb,
  p_advance_id uuid,
  p_actor_id uuid,
  p_idempotency_key uuid
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing uuid;
  v_invoice public.invoices%rowtype;
  v_result jsonb;
  v_payload jsonb;
  v_invoice_id uuid;
  v_invoice_number text;
begin
  if not public.is_active_admin() or p_actor_id is distinct from auth.uid() then
    raise exception 'Administrator access required';
  end if;
  if p_idempotency_key is null then raise exception 'Invoice request key is required'; end if;

  perform pg_advisory_xact_lock(hashtextextended(p_actor_id::text || ':' || p_idempotency_key::text, 0));
  select invoice_id into v_existing from public.invoice_creation_requests
    where idempotency_key = p_idempotency_key and actor_admin_id = p_actor_id;
  if v_existing is not null then
    select * into v_invoice from public.invoices where id = v_existing;
    if not found then raise exception 'Previously created invoice could not be loaded'; end if;
    return jsonb_build_object('invoice_id', v_invoice.id, 'invoice_number', v_invoice.invoice_number, 'replayed', true);
  end if;

  if coalesce((p_invoice->>'is_draft')::boolean, false) then
    v_invoice_number := 'DRAFT-' || p_idempotency_key::text;
  else
    if nullif(p_invoice->>'issue_date', '') is null then raise exception 'Invoice date is required'; end if;
    v_invoice_number := public.next_issued_invoice_number(extract(year from (p_invoice->>'issue_date')::date)::integer);
  end if;
  v_payload := p_invoice || jsonb_build_object('invoice_number', v_invoice_number);

  -- create_invoice_atomic writes the invoice, its snapshots, receipts, request
  -- identity and immutable audit record in one transaction.
  v_result := public.create_invoice_atomic(v_payload, p_items, p_splits, p_advance_id, p_actor_id, p_idempotency_key);
  v_invoice_id := nullif(v_result->>'invoice_id', '')::uuid;
  if v_invoice_id is null then raise exception 'Atomic invoice creation returned no invoice'; end if;
  select * into v_invoice from public.invoices where id = v_invoice_id;
  if not found then raise exception 'Created invoice could not be loaded'; end if;
  return jsonb_build_object('invoice_id', v_invoice.id, 'invoice_number', v_invoice.invoice_number,
    'replayed', coalesce((v_result->>'replayed')::boolean, false));
end;
$$;

revoke all on function public.create_invoice_with_issued_number_atomic(jsonb,jsonb,jsonb,uuid,uuid,uuid) from public, anon;
grant execute on function public.create_invoice_with_issued_number_atomic(jsonb,jsonb,jsonb,uuid,uuid,uuid) to authenticated;

notify pgrst, 'reload schema';
