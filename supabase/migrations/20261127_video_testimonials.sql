-- ==============================================================================
-- CENEXA SYSTEMS — VIDEO TESTIMONIALS & VIDEO UPLOADS SCHEMA & MIGRATION
-- ==============================================================================

-- 1. Create table for video testimonials if not exists
CREATE TABLE IF NOT EXISTS public.video_testimonials (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_name TEXT NOT NULL,
    company_name TEXT,
    video_title TEXT NOT NULL,
    description TEXT,
    video_url TEXT NOT NULL,
    thumbnail_url TEXT,
    video_duration_seconds INTEGER DEFAULT 120,
    display_order INTEGER DEFAULT 1,
    status TEXT NOT NULL DEFAULT 'PUBLISHED' CHECK (status IN ('PUBLISHED', 'DRAFT', 'HIDDEN', 'ARCHIVED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 2. Create index on status and display_order for fast public landing page queries
CREATE INDEX IF NOT EXISTS idx_video_testimonials_status_order
    ON public.video_testimonials (status, display_order);

-- 3. Enable Row Level Security (RLS)
ALTER TABLE public.video_testimonials ENABLE ROW LEVEL SECURITY;

-- 4. RLS Policy: Anyone can view published testimonials on public website
CREATE POLICY "Public website can view published video testimonials"
    ON public.video_testimonials
    FOR SELECT
    USING (status = 'PUBLISHED');

-- 5. RLS Policy: Authenticated Admins have full access (INSERT, UPDATE, DELETE, SELECT)
CREATE POLICY "Authenticated admins have full access to video testimonials"
    ON public.video_testimonials
    FOR ALL
    TO authenticated
    USING (true)
    WITH CHECK (true);

-- 6. Storage Bucket for Video Uploads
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

-- 7. Storage Policy: Public read access for video testimonials
CREATE POLICY "Public can view testimonial videos"
    ON storage.objects
    FOR SELECT
    USING (bucket_id = 'testimonials');

-- 8. Storage Policy: Admins can upload video files
CREATE POLICY "Admins can upload testimonial videos"
    ON storage.objects
    FOR INSERT
    TO authenticated
    WITH CHECK (bucket_id = 'testimonials');

-- 9. Trigger to auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = timezone('utc'::text, now());
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_video_testimonials_updated_at ON public.video_testimonials;
CREATE TRIGGER trigger_video_testimonials_updated_at
    BEFORE UPDATE ON public.video_testimonials
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

-- ==============================================================================
-- SAMPLE SQL QUERIES FOR ADMIN OPERATIONS
-- ==============================================================================

-- Insert a new video testimonial:
-- INSERT INTO public.video_testimonials (customer_name, company_name, video_title, description, video_url, thumbnail_url, video_duration_seconds, display_order, status)
-- VALUES ('Karthik Raja', 'Apex Healthcare', 'Automated Patient Booking & Billing', 'How Cenexa built automated WhatsApp reminders and reduced patient no-shows by 42%.', 'https://your-bucket.supabase.co/storage/v1/object/public/testimonials/apex-healthcare.mp4', 'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d', 145, 1, 'PUBLISHED');

-- Fetch published testimonials for public website:
-- SELECT id, customer_name, company_name, video_title, description, video_url, thumbnail_url, video_duration_seconds
-- FROM public.video_testimonials
-- WHERE status = 'PUBLISHED'
-- ORDER BY display_order ASC;

-- Update video status or video URL:
-- UPDATE public.video_testimonials
-- SET status = 'PUBLISHED', video_url = 'https://...', updated_at = NOW()
-- WHERE id = 'YOUR_TESTIMONIAL_UUID';
