-- Create invoice, item snapshots, advance allocation and confirmed split receipts
-- in one retry-safe transaction.
create table if not exists public.invoice_creation_requests (
  idempotency_key uuid primary key,
  actor_admin_id uuid not null references public.admin_profiles(id),
  invoice_id uuid not null unique references public.invoices(id) on delete restrict,
  created_at timestamptz not null default timezone('utc'::text, now())
);
alter table public.invoice_creation_requests enable row level security;
revoke all on public.invoice_creation_requests from anon, authenticated;

create or replace function public.create_invoice_atomic(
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
  v_item jsonb;
  v_split jsonb;
  v_expected_subtotal bigint := 0;
  v_expected_tax bigint;
  v_discount bigint;
  v_taxable bigint;
  v_total bigint;
  v_advance bigint;
  v_split_total bigint := 0;
  v_index integer := 0;
  v_occurrence_id uuid;
  v_customer_id uuid;
  v_actor_email text;
begin
  if not public.is_active_admin() or p_actor_id is distinct from auth.uid() then
    raise exception 'Administrator access required';
  end if;
  if p_idempotency_key is null then raise exception 'Request key is required'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_actor_id::text || ':' || p_idempotency_key::text, 0));
  select invoice_id into v_existing from public.invoice_creation_requests
    where idempotency_key = p_idempotency_key and actor_admin_id = p_actor_id;
  if v_existing is not null then return jsonb_build_object('invoice_id', v_existing, 'replayed', true); end if;

  v_customer_id := (p_invoice->>'customer_id')::uuid;
  if not exists (select 1 from public.customers where id = v_customer_id and status = 'ACTIVE') then
    raise exception 'Selected customer is not active';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'At least one invoice item is required'; end if;
  if p_invoice->>'project_id' is not null and not exists (
    select 1 from public.projects where id = (p_invoice->>'project_id')::uuid and customer_id = v_customer_id
  ) then raise exception 'Project must belong to the selected customer'; end if;
  if p_invoice->>'agreement_id' is not null and not exists (
    select 1 from public.commercial_agreements where id = (p_invoice->>'agreement_id')::uuid and customer_id = v_customer_id
  ) then raise exception 'Agreement must belong to the selected customer'; end if;

  for v_item in select value from jsonb_array_elements(p_items) loop
    if nullif(btrim(v_item->>'description'), '') is null or (v_item->>'rate_paise')::bigint < 0 or (v_item->>'quantity')::integer <= 0 then
      raise exception 'Invoice item description, rate or quantity is invalid';
    end if;
    if (v_item->>'amount_paise')::bigint <> (v_item->>'rate_paise')::bigint * (v_item->>'quantity')::integer - (v_item->>'discount_paise')::bigint then
      raise exception 'Invoice item total does not reconcile';
    end if;
    v_expected_subtotal := v_expected_subtotal + (v_item->>'amount_paise')::bigint;
    v_occurrence_id := nullif(v_item->>'occurrence_id','')::uuid;
    if v_occurrence_id is not null and not exists (
      select 1 from public.billing_occurrences where id = v_occurrence_id and state = 'ELIGIBLE' and customer_id = v_customer_id
    ) then raise exception 'A linked billing occurrence is no longer eligible'; end if;
  end loop;
  if v_expected_subtotal <> (p_invoice->>'subtotal_paise')::bigint then raise exception 'Invoice subtotal does not reconcile with its lines'; end if;
  v_discount := (p_invoice->>'discount_paise')::bigint;
  if v_discount < 0 or v_discount > v_expected_subtotal then raise exception 'Invoice discount is invalid'; end if;
  v_taxable := v_expected_subtotal - v_discount;
  v_expected_tax := case when coalesce((p_invoice->>'gst_enabled')::boolean,false)
    then round(v_taxable * (p_invoice->>'gst_rate_percent')::numeric / 100)::bigint else 0 end;
  if v_expected_tax <> (p_invoice->>'total_tax_paise')::bigint then raise exception 'Invoice tax does not reconcile'; end if;
  v_total := v_taxable + v_expected_tax;
  if v_total <> (p_invoice->>'total_paise')::bigint then raise exception 'Invoice total does not reconcile'; end if;
  v_advance := coalesce((p_invoice->>'advance_applied_paise')::bigint,0);
  if v_advance < 0 or v_advance > v_total then raise exception 'Advance application exceeds invoice total'; end if;
  if v_advance > 0 and (p_advance_id is null or coalesce((p_invoice->>'is_draft')::boolean,false)) then
    raise exception 'Select an eligible advance for a non-draft invoice';
  end if;
  if jsonb_typeof(coalesce(p_splits,'[]'::jsonb)) <> 'array' then raise exception 'Split receipts must be an array'; end if;
  if not coalesce((p_invoice->>'is_draft')::boolean,false) and coalesce((p_invoice->>'confirm_split_payments')::boolean,false) then
    select coalesce(sum((value->>'amount_paise')::bigint),0) into v_split_total from jsonb_array_elements(coalesce(p_splits,'[]'::jsonb));
    if v_split_total > v_total - v_advance then raise exception 'Confirmed split receipts exceed invoice balance'; end if;
  else
    v_split_total := 0;
  end if;

  insert into public.invoices(invoice_number, customer_id, project_id, agreement_id, business_division, invoice_type, status,
    subtotal_paise, discount_type, discount_value, discount_paise, gst_enabled, gst_type, gst_rate_percent,
    cgst_paise, sgst_paise, igst_paise, total_tax_paise, total_paise, paid_paise, advance_applied_paise,
    balance_paise, issue_date, due_date, payment_terms, terms_and_conditions, payment_mode, split_details,
    company_snapshot, customer_snapshot, notes)
  values ((p_invoice->>'invoice_number'), v_customer_id, nullif(p_invoice->>'project_id','')::uuid,
    nullif(p_invoice->>'agreement_id','')::uuid, p_invoice->>'business_division', p_invoice->>'invoice_type',
    case when coalesce((p_invoice->>'is_draft')::boolean,false) then 'DRAFT' else 'PENDING' end,
    v_expected_subtotal, nullif(p_invoice->>'discount_type',''), nullif(p_invoice->>'discount_value','')::numeric, v_discount,
    coalesce((p_invoice->>'gst_enabled')::boolean,false), nullif(p_invoice->>'gst_type',''),
    (p_invoice->>'gst_rate_percent')::numeric,
    (p_invoice->>'cgst_paise')::bigint, (p_invoice->>'sgst_paise')::bigint, (p_invoice->>'igst_paise')::bigint,
    v_expected_tax, v_total, 0, 0, v_total, (p_invoice->>'issue_date')::date, (p_invoice->>'due_date')::date,
    nullif(p_invoice->>'payment_terms',''), nullif(p_invoice->>'terms_and_conditions',''), nullif(p_invoice->>'payment_mode',''),
    coalesce(p_splits,'[]'::jsonb), p_invoice->'company_snapshot', p_invoice->'customer_snapshot', nullif(p_invoice->>'notes',''))
  returning * into v_invoice;

  for v_item in select value from jsonb_array_elements(p_items) loop
    insert into public.invoice_items(invoice_id, service_id, occurrence_id, description, rate_paise, quantity, billing_timeline,
      start_date, end_date, discount_type, discount_value, discount_paise, amount_paise)
    values (v_invoice.id, nullif(v_item->>'service_id','')::uuid, nullif(v_item->>'occurrence_id','')::uuid,
      btrim(v_item->>'description'), (v_item->>'rate_paise')::bigint, (v_item->>'quantity')::integer,
      v_item->>'billing_timeline', nullif(v_item->>'start_date','')::date, nullif(v_item->>'end_date','')::date,
      coalesce(v_item->>'discount_type','NONE'), coalesce((v_item->>'discount_value')::numeric,0),
      (v_item->>'discount_paise')::bigint, (v_item->>'amount_paise')::bigint);
    v_occurrence_id := nullif(v_item->>'occurrence_id','')::uuid;
    if v_occurrence_id is not null then
      update public.billing_occurrences set state='INVOICED', invoice_id=v_invoice.id, generated_at=timezone('utc',now())
        where id=v_occurrence_id and state='ELIGIBLE';
      if not found then raise exception 'Billing occurrence was already invoiced'; end if;
    end if;
  end loop;

  if v_advance > 0 then
    perform public.allocate_advance_to_invoice_atomic(p_advance_id, v_invoice.id, v_advance,
      (select email from public.admin_profiles where id=p_actor_id), 'invoice:' || p_idempotency_key::text || ':advance');
  end if;
  if v_split_total > 0 then
    for v_split in select value from jsonb_array_elements(coalesce(p_splits,'[]'::jsonb)) loop
      v_index := v_index + 1;
      perform public.record_payment_atomic(v_invoice.id, v_customer_id, v_invoice.business_division,
        (v_split->>'amount_paise')::bigint, v_split->>'mode', coalesce((v_split->>'payment_date')::date,v_invoice.issue_date),
        nullif(btrim(v_split->>'reference'),''), 'DIRECT_INVOICE',
        'invoice:' || p_idempotency_key::text || ':split:' || v_index::text);
    end loop;
  end if;
  insert into public.invoice_creation_requests(idempotency_key, actor_admin_id, invoice_id)
    values (p_idempotency_key, p_actor_id, v_invoice.id);
  select email into v_actor_email from public.admin_profiles where id=p_actor_id;
  insert into public.audit_logs(actor_id,actor_email,action,entity_type,entity_id,metadata)
    values (p_actor_id,coalesce(v_actor_email,'authenticated administrator'),
      case when coalesce((p_invoice->>'is_draft')::boolean,false) then 'CREATE_INVOICE_DRAFT' else 'ISSUE_INVOICE' end,
      'INVOICE',v_invoice.id::text,jsonb_build_object('invoice_number',v_invoice.invoice_number,'total_paise',v_total,'idempotency_key',p_idempotency_key));
  return jsonb_build_object('invoice_id',v_invoice.id,'invoice_number',v_invoice.invoice_number,'replayed',false);
end;
$$;
revoke all on function public.create_invoice_atomic(jsonb,jsonb,jsonb,uuid,uuid,uuid) from public, anon;
grant execute on function public.create_invoice_atomic(jsonb,jsonb,jsonb,uuid,uuid,uuid) to authenticated;
