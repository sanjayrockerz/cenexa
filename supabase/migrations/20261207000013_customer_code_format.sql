-- Keep all existing customer codes intact. New codes use the approved compact form
-- (CUS001, CUS002, …); the sequence is advanced past both historical codes and its
-- current position, so archived identifiers are never reused.
DO $$
DECLARE
  v_max_code bigint;
  v_last_value bigint;
  v_is_called boolean;
  v_next bigint;
BEGIN
  SELECT COALESCE(MAX((substring(code FROM '([0-9]+)$'))::bigint), 0)
    INTO v_max_code
    FROM public.customers
   WHERE code ~ '[0-9]+$';

  SELECT last_value, is_called INTO v_last_value, v_is_called FROM public.cus_code_seq;
  v_next := GREATEST(v_max_code, CASE WHEN v_is_called THEN v_last_value ELSE 0 END);
  PERFORM setval('public.cus_code_seq', GREATEST(v_next, 1), v_next > 0);
END;
$$;

CREATE OR REPLACE FUNCTION public.generate_customer_code() RETURNS text
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_prefix text;
  v_number bigint;
BEGIN
  SELECT regexp_replace(COALESCE(NULLIF(customer_prefix, ''), 'CUS'), '[-_ ]+$', '', 'g')
    INTO v_prefix
    FROM public.agency_settings
   ORDER BY updated_at DESC
   LIMIT 1;

  v_prefix := COALESCE(NULLIF(v_prefix, ''), 'CUS');
  v_number := nextval('public.cus_code_seq');
  RETURN v_prefix || lpad(v_number::text, 3, '0');
END;
$$;
