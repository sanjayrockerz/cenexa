-- ==============================================================================
-- Cenexa Systems: Instagram Reels Showcase Migration
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.instagram_reels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reel_url TEXT NOT NULL,
  shortcode TEXT NOT NULL,
  title TEXT,
  display_order INTEGER NOT NULL DEFAULT 1,
  enabled BOOLEAN NOT NULL DEFAULT true,
  status TEXT NOT NULL DEFAULT 'PUBLISHED' CHECK (status IN ('DRAFT', 'PUBLISHED', 'HIDDEN', 'ARCHIVED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.instagram_reels ENABLE ROW LEVEL SECURITY;

-- Public read access for enabled & published reels
CREATE POLICY "Public can view published enabled reels"
  ON public.instagram_reels
  FOR SELECT
  USING (status = 'PUBLISHED' AND enabled = true);

-- Authenticated active Cenexa admin full access
DROP POLICY IF EXISTS "Authenticated admins can manage instagram reels" ON public.instagram_reels;
CREATE POLICY "Authenticated admins can manage instagram reels"
  ON public.instagram_reels
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_profiles
      WHERE admin_profiles.id = auth.uid()
      AND admin_profiles.is_active = true
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.admin_profiles
      WHERE admin_profiles.id = auth.uid()
      AND admin_profiles.is_active = true
    )
  );

-- Extend website_public_settings with instagram_reels_section_visible toggle
ALTER TABLE IF EXISTS public.website_public_settings
  ADD COLUMN IF NOT EXISTS instagram_reels_section_visible BOOLEAN NOT NULL DEFAULT true;

-- Seed the three official Cenexa Systems Instagram Reels (clean canonical URLs)
INSERT INTO public.instagram_reels (reel_url, shortcode, title, display_order, enabled, status)
VALUES
  ('https://www.instagram.com/reel/De_seSvz016/', 'De_seSvz016', 'Digital Experience Showcase', 1, true, 'PUBLISHED'),
  ('https://www.instagram.com/reel/DgNUK9oS39X/', 'DgNUK9oS39X', 'Creative Campaign Motion', 2, true, 'PUBLISHED'),
  ('https://www.instagram.com/reel/DfeyBhGJqTb/', 'DfeyBhGJqTb', 'Brand Storytelling Reel', 3, true, 'PUBLISHED')
ON CONFLICT DO NOTHING;
