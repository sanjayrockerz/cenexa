-- ==============================================================================
-- CENEXA SYSTEMS - WHITE-LABEL BRANDING, GST SETTINGS & WORKER DOCUMENT FIELDS
-- Migration: 20261204000008_white_label_logo_and_gst.sql
-- ==============================================================================

ALTER TABLE public.agency_settings
  ADD COLUMN IF NOT EXISTS company_name text,
  ADD COLUMN IF NOT EXISTS phone text,
  ADD COLUMN IF NOT EXISTS bank_account_holder text,
  ADD COLUMN IF NOT EXISTS bank_name text,
  ADD COLUMN IF NOT EXISTS account_number text,
  ADD COLUMN IF NOT EXISTS ifsc_code text,
  ADD COLUMN IF NOT EXISTS upi_id text,
  ADD COLUMN IF NOT EXISTS gst_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS default_gst_rate numeric(5, 2) NOT NULL DEFAULT 18.0,
  ADD COLUMN IF NOT EXISTS customer_prefix text NOT NULL DEFAULT 'CUS-',
  ADD COLUMN IF NOT EXISTS worker_prefix text NOT NULL DEFAULT 'WRK-',
  ADD COLUMN IF NOT EXISTS reminder_lead_days integer NOT NULL DEFAULT 3,
  ADD COLUMN IF NOT EXISTS popup_alarm_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS sound_alarm_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS otp_timeout_minutes integer NOT NULL DEFAULT 15,
  ADD COLUMN IF NOT EXISTS logo_path text;

-- Allow BRANDING target_module in private_attachments for company logo uploads
ALTER TABLE public.private_attachments
  DROP CONSTRAINT IF EXISTS private_attachments_target_module_check;

ALTER TABLE public.private_attachments
  ADD CONSTRAINT private_attachments_target_module_check CHECK (
    target_module IN ('CUSTOMER', 'WORKER', 'EXPENSE', 'LEAD', 'BILLING', 'CLIENT_SPEND', 'INTERNSHIP', 'BRANDING')
  );

-- Seed standard optional Worker Document FILE fields (Section 5) if not already defined
INSERT INTO public.custom_field_definitions (target_module, field_key, label, field_type, is_required, options, sort_order, is_active)
SELECT v.target_module, v.field_key, v.label, v.field_type, v.is_required, v.options::jsonb, v.sort_order, true
FROM (
  VALUES
    ('WORKER', 'masked_aadhaar_copy', 'Masked Aadhaar Copy', 'FILE', false, '[]', 10),
    ('WORKER', 'pan_card_copy', 'PAN Card', 'FILE', false, '[]', 20),
    ('WORKER', 'educational_certificate', 'Educational Certificate', 'FILE', false, '[]', 30),
    ('WORKER', 'employment_agreement', 'Employment Agreement', 'FILE', false, '[]', 40),
    ('WORKER', 'bank_account_proof', 'Bank Account Proof', 'FILE', false, '[]', 50)
) AS v(target_module, field_key, label, field_type, is_required, options, sort_order)
WHERE NOT EXISTS (
  SELECT 1 FROM public.custom_field_definitions d
  WHERE d.target_module = v.target_module AND d.field_key = v.field_key
);
