-- Keep the legacy reason-free RPC inaccessible and install the audited RPC atomically.
-- A single DO statement is used because the configured remote connection is in
-- prepared-statement mode and rejects multiple top-level commands per migration.
DO $migration$
BEGIN
  REVOKE ALL ON FUNCTION public.cancel_invoice_atomic(uuid) FROM PUBLIC, authenticated;

  EXECUTE $function$
    CREATE OR REPLACE FUNCTION public.cancel_invoice_atomic(p_invoice_id uuid, p_reason text)
    RETURNS void
    LANGUAGE plpgsql
    SECURITY DEFINER
    SET search_path = public
    AS $body$
    DECLARE
      v_inv public.invoices%rowtype;
      v_reason text := btrim(COALESCE(p_reason, ''));
    BEGIN
      IF NOT public.is_authorized_financial_caller() THEN
        RAISE EXCEPTION 'Financial administrator access required';
      END IF;
      IF length(v_reason) < 8 OR length(v_reason) > 500 THEN
        RAISE EXCEPTION 'A cancellation reason between 8 and 500 characters is required';
      END IF;

      SELECT * INTO v_inv FROM public.invoices WHERE id = p_invoice_id FOR UPDATE;
      IF NOT FOUND THEN RAISE EXCEPTION 'Invoice not found'; END IF;
      IF v_inv.status = 'CANCELLED' THEN RETURN; END IF;
      IF v_inv.paid_paise > 0 OR COALESCE(v_inv.advance_applied_paise, 0) > 0 THEN
        RAISE EXCEPTION 'Cannot cancel an invoice with recorded payments or advance allocations; issue a refund or credit note instead';
      END IF;

      UPDATE public.invoices
         SET status = 'CANCELLED', balance_paise = 0, updated_at = timezone('utc', now())
       WHERE id = p_invoice_id;
      UPDATE public.billing_occurrences
         SET state = 'ELIGIBLE', invoice_id = NULL
       WHERE invoice_id = p_invoice_id;

      INSERT INTO public.audit_logs(actor_id, actor_email, action, entity_type, entity_id, metadata)
      VALUES (
        auth.uid(), COALESCE(auth.jwt() ->> 'email', 'authenticated administrator'),
        'CANCEL_INVOICE', 'INVOICE', p_invoice_id::text,
        jsonb_build_object('reason', v_reason, 'previous_status', v_inv.status, 'resulting_status', 'CANCELLED', 'invoice_number', v_inv.invoice_number)
      );
    END;
    $body$;
  $function$;

  REVOKE ALL ON FUNCTION public.cancel_invoice_atomic(uuid, text) FROM PUBLIC;
  GRANT EXECUTE ON FUNCTION public.cancel_invoice_atomic(uuid, text) TO authenticated;
END;
$migration$;
