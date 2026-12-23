-- Project agreement files use the existing private attachment bucket and access model.
ALTER TABLE public.private_attachments
  DROP CONSTRAINT IF EXISTS private_attachments_target_module_check;

ALTER TABLE public.private_attachments
  ADD CONSTRAINT private_attachments_target_module_check
  CHECK (target_module IN (
    'CUSTOMER', 'WORKER', 'EXPENSE', 'LEAD', 'BILLING', 'CLIENT_SPEND',
    'INTERNSHIP', 'BRANDING', 'PROJECT'
  ));

CREATE INDEX IF NOT EXISTS private_attachments_project_current_idx
  ON public.private_attachments (record_id, created_at DESC)
  WHERE target_module = 'PROJECT' AND status = 'BOUND';
