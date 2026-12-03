-- ==============================================================================
-- CENEXA SYSTEMS — VIDEO TESTIMONIALS STORAGE & POLICIES
-- Uses canonical public.website_video_testimonials table from Phase 6
-- ==============================================================================

-- 1. Storage Bucket for Video Testimonial Uploads
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'testimonials',
    'testimonials',
    true,
    104857600, -- 100MB limit
    ARRAY['video/mp4', 'video/webm', 'video/quicktime', 'image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
    public = true,
    file_size_limit = 104857600,
    allowed_mime_types = ARRAY['video/mp4', 'video/webm', 'video/quicktime', 'image/jpeg', 'image/png', 'image/webp'];

-- 2. Storage Policy: Public read access for published testimonial media
DROP POLICY IF EXISTS "Public can view testimonial videos" ON storage.objects;
CREATE POLICY "Public can view testimonial videos"
    ON storage.objects
    FOR SELECT
    TO anon, authenticated
    USING (bucket_id = 'testimonials');

-- 3. Storage Policy: Only active Cenexa Admins can upload/update/delete testimonial media
DROP POLICY IF EXISTS "Admins can upload testimonial videos" ON storage.objects;
CREATE POLICY "Admins can upload testimonial videos"
    ON storage.objects
    FOR INSERT
    TO authenticated
    WITH CHECK (
        bucket_id = 'testimonials'
        AND EXISTS (
            SELECT 1 FROM public.admin_profiles
            WHERE admin_profiles.id = auth.uid()
            AND admin_profiles.is_active = true
        )
    );

DROP POLICY IF EXISTS "Admins can update testimonial videos" ON storage.objects;
CREATE POLICY "Admins can update testimonial videos"
    ON storage.objects
    FOR UPDATE
    TO authenticated
    USING (
        bucket_id = 'testimonials'
        AND EXISTS (
            SELECT 1 FROM public.admin_profiles
            WHERE admin_profiles.id = auth.uid()
            AND admin_profiles.is_active = true
        )
    );

DROP POLICY IF EXISTS "Admins can delete testimonial videos" ON storage.objects;
CREATE POLICY "Admins can delete testimonial videos"
    ON storage.objects
    FOR DELETE
    TO authenticated
    USING (
        bucket_id = 'testimonials'
        AND EXISTS (
            SELECT 1 FROM public.admin_profiles
            WHERE admin_profiles.id = auth.uid()
            AND admin_profiles.is_active = true
        )
    );
