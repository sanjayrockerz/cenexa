-- ==============================================================================
-- Cenexa Systems: Independent Instagram Reel Placements (Homepage & Digital Mkt)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.instagram_reel_placements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reel_id UUID NOT NULL REFERENCES public.instagram_reels(id) ON DELETE CASCADE,
  placement TEXT NOT NULL CHECK (placement IN ('HOMEPAGE', 'DIGITAL_MARKETING')),
  display_order INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_instagram_reel_placement UNIQUE (reel_id, placement)
);

CREATE INDEX IF NOT EXISTS idx_instagram_reel_placements_order
  ON public.instagram_reel_placements (placement, display_order);

ALTER TABLE public.instagram_reel_placements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view published reel placements" ON public.instagram_reel_placements;
CREATE POLICY "Public can view published reel placements"
  ON public.instagram_reel_placements
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.instagram_reels r
      WHERE r.id = instagram_reel_placements.reel_id
        AND r.status = 'PUBLISHED'
        AND r.enabled = true
    )
  );

DROP POLICY IF EXISTS "Authenticated admins can manage reel placements" ON public.instagram_reel_placements;
CREATE POLICY "Authenticated admins can manage reel placements"
  ON public.instagram_reel_placements
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.admin_profiles
      WHERE admin_profiles.id = auth.uid()
        AND admin_profiles.is_active = true
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.admin_profiles
      WHERE admin_profiles.id = auth.uid()
        AND admin_profiles.is_active = true
    )
  );

-- Preserve existing active/published Reels by assigning them to HOMEPAGE with existing order
INSERT INTO public.instagram_reel_placements (reel_id, placement, display_order)
SELECT id, 'HOMEPAGE', display_order
FROM public.instagram_reels
WHERE status <> 'ARCHIVED'
ON CONFLICT (reel_id, placement) DO NOTHING;
