-- ==============================================================================
-- Cenexa Systems: Instagram Reels Media Fallback Columns & Digital Marketing Seed
-- ==============================================================================

ALTER TABLE IF EXISTS public.instagram_reels
  ADD COLUMN IF NOT EXISTS thumbnail_url TEXT,
  ADD COLUMN IF NOT EXISTS video_url TEXT;

-- Ensure the 3 Digital Marketing Reels exist (preserving any existing rows by shortcode)
INSERT INTO public.instagram_reels (reel_url, shortcode, title, display_order, enabled, status)
SELECT 'https://www.instagram.com/reel/De_seSvz016/', 'De_seSvz016', 'Digital Marketing Reel 1', 4, true, 'PUBLISHED'
WHERE NOT EXISTS (SELECT 1 FROM public.instagram_reels WHERE shortcode = 'De_seSvz016');

INSERT INTO public.instagram_reels (reel_url, shortcode, title, display_order, enabled, status)
SELECT 'https://www.instagram.com/reel/DgNUK9oS39X/', 'DgNUK9oS39X', 'Digital Marketing Reel 2', 5, true, 'PUBLISHED'
WHERE NOT EXISTS (SELECT 1 FROM public.instagram_reels WHERE shortcode = 'DgNUK9oS39X');

INSERT INTO public.instagram_reels (reel_url, shortcode, title, display_order, enabled, status)
SELECT 'https://www.instagram.com/reel/DfeyBhGJqTb/', 'DfeyBhGJqTb', 'Digital Marketing Reel 3', 6, true, 'PUBLISHED'
WHERE NOT EXISTS (SELECT 1 FROM public.instagram_reels WHERE shortcode = 'DfeyBhGJqTb');

-- Clear any leftover non-DM placement on DIGITAL_MARKETING so DM has exactly the 3 specified Reels
DELETE FROM public.instagram_reel_placements
WHERE placement = 'DIGITAL_MARKETING'
  AND reel_id NOT IN (
    SELECT id FROM public.instagram_reels WHERE shortcode IN ('De_seSvz016', 'DgNUK9oS39X', 'DfeyBhGJqTb')
  );

-- Assign the 3 Digital Marketing Reels in exact requested order (1, 2, 3)
INSERT INTO public.instagram_reel_placements (reel_id, placement, display_order)
SELECT id, 'DIGITAL_MARKETING', 1 FROM public.instagram_reels WHERE shortcode = 'De_seSvz016'
ON CONFLICT (reel_id, placement) DO UPDATE SET display_order = 1;

INSERT INTO public.instagram_reel_placements (reel_id, placement, display_order)
SELECT id, 'DIGITAL_MARKETING', 2 FROM public.instagram_reels WHERE shortcode = 'DgNUK9oS39X'
ON CONFLICT (reel_id, placement) DO UPDATE SET display_order = 2;

INSERT INTO public.instagram_reel_placements (reel_id, placement, display_order)
SELECT id, 'DIGITAL_MARKETING', 3 FROM public.instagram_reels WHERE shortcode = 'DfeyBhGJqTb'
ON CONFLICT (reel_id, placement) DO UPDATE SET display_order = 3;
