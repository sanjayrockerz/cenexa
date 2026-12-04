-- ==============================================================================
-- CENEXA SYSTEMS - PART 2 PRIVATE STORAGE & ATTACHMENT LIFECYCLE
-- Migration: 20261204000007_part2_private_attachments.sql
-- Description: Private custom-field-attachments bucket + private_attachments table
-- ==============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'custom-field-attachments',
  'custom-field-attachments',
  false,
  15728640,
  ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'Active admins can read custom field attachments'
  ) THEN
    CREATE POLICY "Active admins can read custom field attachments"
      ON storage.objects FOR SELECT
      USING (
        bucket_id = 'custom-field-attachments'
        AND EXISTS (
          SELECT 1 FROM public.admin_profiles
          WHERE id = auth.uid() AND is_active = true
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'Active admins can upload custom field attachments'
  ) THEN
    CREATE POLICY "Active admins can upload custom field attachments"
      ON storage.objects FOR INSERT
      WITH CHECK (
        bucket_id = 'custom-field-attachments'
        AND EXISTS (
          SELECT 1 FROM public.admin_profiles
          WHERE id = auth.uid() AND is_active = true
        )
      );
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.private_attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  storage_bucket text NOT NULL,
  object_path text NOT NULL UNIQUE,
  target_module text NOT NULL CHECK (
    target_module IN ('CUSTOMER', 'WORKER', 'EXPENSE', 'LEAD', 'BILLING', 'CLIENT_SPEND', 'INTERNSHIP')
  ),
  field_definition_id uuid NULL REFERENCES public.custom_field_definitions(id) ON DELETE SET NULL,
  record_id uuid NULL,
  original_filename text NOT NULL,
  mime_type text NOT NULL,
  size_bytes bigint NOT NULL CHECK (size_bytes > 0),
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'BOUND', 'REPLACED')),
  uploaded_by uuid NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  bound_at timestamptz NULL
);

CREATE INDEX IF NOT EXISTS idx_private_attachments_module_record
  ON public.private_attachments (target_module, record_id);

ALTER TABLE public.private_attachments ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'private_attachments'
      AND policyname = 'Active admins can manage private attachments'
  ) THEN
    CREATE POLICY "Active admins can manage private attachments"
      ON public.private_attachments
      FOR ALL
      USING (
        EXISTS (
          SELECT 1 FROM public.admin_profiles
          WHERE id = auth.uid() AND is_active = true
        )
      )
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM public.admin_profiles
          WHERE id = auth.uid() AND is_active = true
        )
      );
  END IF;
END $$;
