-- Preserve generated_at (NOT NULL) when releasing billing_occurrences on unpaid invoice cancellation
create or replace function public.cancel_invoice_atomic(p_invoice_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_inv public.invoices%rowtype;
begin
  if not public.is_authorized_financial_caller() then raise exception 'Financial administrator access required'; end if;
  select * into v_inv from public.invoices where id = p_invoice_id for update;
  if not found then raise exception 'Invoice not found'; end if;
  if v_inv.paid_paise > 0 or coalesce(v_inv.advance_applied_paise, 0) > 0 then
    raise exception 'Cannot cancel an invoice with recorded payments or advance allocations; issue a refund or credit note instead';
  end if;
  update public.invoices set status = 'CANCELLED', balance_paise = 0, updated_at = timezone('utc', now()) where id = p_invoice_id;
  update public.billing_occurrences set state = 'ELIGIBLE', invoice_id = null where invoice_id = p_invoice_id;
end $$;
