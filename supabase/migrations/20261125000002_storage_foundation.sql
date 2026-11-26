-- ==============================================================================
-- CENEXA SYSTEMS - STORAGE BUCKET MIGRATION (PHASE 2)
-- Migration: 20261125000002_storage_foundation.sql
-- Description: Private document storage buckets with admin-only RLS policies
-- ==============================================================================

-- 1. Create Private Buckets
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('invoice-documents', 'invoice-documents', false, 15728640, ARRAY['application/pdf']),
  ('expense-receipts', 'expense-receipts', false, 15728640, ARRAY['application/pdf', 'image/jpeg', 'image/png']),
  ('payment-proofs', 'payment-proofs', false, 15728640, ARRAY['application/pdf', 'image/jpeg', 'image/png']),
  ('worker-documents', 'worker-documents', false, 20971520, ARRAY['application/pdf', 'image/jpeg', 'image/png']),
  ('internship-resumes', 'internship-resumes', false, 10485760, ARRAY['application/pdf'])
ON CONFLICT (id) DO NOTHING;

-- 2. Storage Object RLS Policies
-- All document buckets require signed URLs or authenticated active admin sessions.
-- Direct unauthenticated public downloads are strictly blocked.

CREATE POLICY "Active admins can read private storage documents"
  ON storage.objects FOR SELECT
  USING (
    bucket_id IN (
      'invoice-documents',
      'expense-receipts',
      'payment-proofs',
      'worker-documents',
      'internship-resumes'
    )
    AND EXISTS (
      SELECT 1 FROM public.admin_profiles
      WHERE id = auth.uid() AND is_active = true
    )
  );

CREATE POLICY "Active admins can upload private documents"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id IN (
      'invoice-documents',
      'expense-receipts',
      'payment-proofs',
      'worker-documents',
      'internship-resumes'
    )
    AND EXISTS (
      SELECT 1 FROM public.admin_profiles
      WHERE id = auth.uid() AND is_active = true
    )
  );

CREATE POLICY "Super admins can delete documents"
  ON storage.objects FOR DELETE
  USING (
    bucket_id IN (
      'invoice-documents',
      'expense-receipts',
      'payment-proofs',
      'worker-documents',
      'internship-resumes'
    )
    AND EXISTS (
      SELECT 1 FROM public.admin_profiles
      WHERE id = auth.uid() AND role = 'SUPER_ADMIN' AND is_active = true
    )
  );
