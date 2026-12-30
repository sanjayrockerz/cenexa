-- Root-cause fix for draft invoice deletion: remove idempotency tracking rows in
-- invoice_creation_requests (ON DELETE RESTRICT) before deleting an unissued draft,
-- and preserve the full company address when issuing a draft invoice.

create or replace function public.delete_draft_invoice_atomic(
  p_invoice_id uuid,
  p_actor_id uuid
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_invoice public.invoices%rowtype;
  v_actor_email text;
begin
  if not public.is_active_admin() or p_actor_id is distinct from auth.uid() then
    raise exception 'Administrator access required';
  end if;

  select * into v_invoice
    from public.invoices
   where id = p_invoice_id
   for update;
  if not found then raise exception 'Invoice not found'; end if;
  if v_invoice.status <> 'DRAFT' then
    raise exception 'Only unissued draft invoices can be deleted';
  end if;
  if v_invoice.paid_paise <> 0 or coalesce(v_invoice.advance_applied_paise, 0) <> 0 then
    raise exception 'A draft with recorded payments or advance allocations cannot be deleted';
  end if;
  if exists (select 1 from public.payments where invoice_id = p_invoice_id)
     or exists (select 1 from public.advance_allocations where invoice_id = p_invoice_id)
     or exists (select 1 from public.refunds where invoice_id = p_invoice_id)
     or exists (select 1 from public.advance_orders where invoice_id = p_invoice_id)
     or exists (select 1 from public.emi_plans where invoice_id = p_invoice_id)
     or exists (select 1 from public.invoice_payment_schedule_requests where invoice_id = p_invoice_id) then
    raise exception 'This invoice is linked to a financial record and cannot be deleted';
  end if;

  select email into v_actor_email
    from public.admin_profiles
   where id = p_actor_id;

  update public.billing_occurrences
     set state = 'ELIGIBLE', invoice_id = null, generated_at = null
   where invoice_id = p_invoice_id;
  delete from public.invoice_items where invoice_id = p_invoice_id;
  delete from public.invoice_creation_requests where invoice_id = p_invoice_id;

  insert into public.audit_logs(actor_id, actor_email, action, entity_type, entity_id, metadata)
  values (
    p_actor_id,
    coalesce(v_actor_email, 'authenticated administrator'),
    'DELETE_DRAFT_INVOICE',
    'INVOICE',
    p_invoice_id::text,
    jsonb_build_object(
      'invoice_number', v_invoice.invoice_number,
      'previous_status', v_invoice.status,
      'total_paise', v_invoice.total_paise,
      'resulting_status', 'DELETED'
    )
  );

  delete from public.invoices where id = p_invoice_id and status = 'DRAFT';
  if not found then raise exception 'The invoice changed before it could be deleted'; end if;
end;
$$;

revoke all on function public.delete_draft_invoice_atomic(uuid, uuid) from public, anon;
grant execute on function public.delete_draft_invoice_atomic(uuid, uuid) to authenticated;

create or replace function public.issue_draft_invoice_atomic(p_invoice_id uuid, p_actor_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_invoice public.invoices%rowtype;
  v_invoice_number text;
  v_next_status text;
  v_actor_email text;
  v_company_address text;
begin
  if not public.is_active_admin() or p_actor_id is distinct from auth.uid() then
    raise exception 'Administrator access required';
  end if;

  select * into v_invoice from public.invoices where id = p_invoice_id for update;
  if not found then raise exception 'Invoice not found'; end if;
  if v_invoice.status <> 'DRAFT' then
    return jsonb_build_object('invoice_id', v_invoice.id, 'invoice_number', v_invoice.invoice_number, 'status', v_invoice.status, 'replayed', true);
  end if;
  if v_invoice.invoice_type in ('CREDIT', 'EMI') then
    raise exception 'Standalone credit and EMI invoices cannot be issued';
  end if;

  select nullif(concat_ws(', ',
    nullif(btrim(address_line1), ''),
    case when address_city is not null and position(lower(btrim(address_city)) in lower(coalesce(address_line1, ''))) = 0 then nullif(btrim(address_city), '') end,
    case when address_state is not null and position(lower(btrim(address_state)) in lower(coalesce(address_line1, ''))) = 0 then nullif(btrim(address_state), '') end,
    case when address_pincode is not null and position(lower(btrim(address_pincode)) in lower(coalesce(address_line1, ''))) = 0 then nullif(btrim(address_pincode), '') end,
    case when address_country is not null and position(lower(btrim(address_country)) in lower(coalesce(address_line1, ''))) = 0 then nullif(btrim(address_country), '') end
  ), '')
    into v_company_address
    from public.agency_settings
   order by id
   limit 1;

  v_invoice_number := public.next_financial_year_invoice_number(v_invoice.issue_date);
  v_next_status := case
    when v_invoice.balance_paise <= 0 then 'PAID'
    when v_invoice.paid_paise > 0 then 'PART_PAID'
    else 'PENDING'
  end;
  update public.invoices
     set invoice_number = v_invoice_number,
         status = v_next_status,
         company_snapshot = case
           when v_company_address is null then company_snapshot
           else coalesce(company_snapshot, '{}'::jsonb) || jsonb_build_object('address', v_company_address)
         end,
         updated_at = timezone('utc', now())
   where id = v_invoice.id;

  select email into v_actor_email from public.admin_profiles where id = p_actor_id;
  insert into public.audit_logs(actor_id, actor_email, action, entity_type, entity_id, metadata)
    values (
      p_actor_id,
      coalesce(v_actor_email, 'authenticated administrator'),
      'ISSUE_INVOICE',
      'INVOICE',
      v_invoice.id::text,
      jsonb_build_object(
        'invoice_number', v_invoice_number,
        'previous_status', 'DRAFT',
        'resulting_status', v_next_status
      )
    );
  return jsonb_build_object('invoice_id', v_invoice.id, 'invoice_number', v_invoice_number, 'status', v_next_status, 'replayed', false);
end;
$$;

revoke all on function public.issue_draft_invoice_atomic(uuid, uuid) from public, anon;
grant execute on function public.issue_draft_invoice_atomic(uuid, uuid) to authenticated;
notify pgrst, 'reload schema';
