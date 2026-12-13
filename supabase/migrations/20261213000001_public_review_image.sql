ALTER TABLE public.website_public_settings
  ADD COLUMN IF NOT EXISTS review_image_url text,
  ADD COLUMN IF NOT EXISTS review_image_path text,
  ADD COLUMN IF NOT EXISTS review_image_alt text NOT NULL DEFAULT 'Customer reviews shared on the Cenexa Systems Google Business Profile.',
  ADD COLUMN IF NOT EXISTS google_review_write_url text,
  ADD COLUMN IF NOT EXISTS google_reviews_view_url text;

UPDATE public.website_public_settings
SET review_image_url = '/images/google-reviews.webp',
    google_reviews_view_url = 'https://share.google/afPmW5Ljmsc8yZzxy'
WHERE review_image_url IS NULL;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('website-review-images', 'website-review-images', true, 8388608, ARRAY['image/png', 'image/jpeg', 'image/webp'])
ON CONFLICT (id) DO UPDATE SET public = true, file_size_limit = 8388608,
  allowed_mime_types = ARRAY['image/png', 'image/jpeg', 'image/webp'];

DROP POLICY IF EXISTS "Public read website review images" ON storage.objects;
CREATE POLICY "Public read website review images" ON storage.objects
  FOR SELECT TO anon, authenticated USING (bucket_id = 'website-review-images');
