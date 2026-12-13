ALTER TABLE public.website_public_settings
  ADD COLUMN IF NOT EXISTS review_image_width integer NOT NULL DEFAULT 1672,
  ADD COLUMN IF NOT EXISTS review_image_height integer NOT NULL DEFAULT 941;
