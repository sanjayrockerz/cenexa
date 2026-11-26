-- ==============================================================================
-- CENEXA SYSTEMS — PHASE 6: WEBSITE CONTENT MANAGEMENT & PUBLIC INTEGRATION
-- Migration: 20261125000006_phase6_website_content.sql
-- Description: Google Reviews, Video Testimonials, and Public Website Settings
-- ==============================================================================

-- 1. Website Google Reviews Table
CREATE TABLE IF NOT EXISTS public.website_reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_name TEXT NOT NULL,
    company_name TEXT,
    review_text TEXT NOT NULL,
    rating INTEGER NOT NULL DEFAULT 5 CHECK (rating >= 1 AND rating <= 5),
    source TEXT NOT NULL DEFAULT 'GOOGLE' CHECK (source IN ('GOOGLE', 'DIRECT', 'OTHER')),
    original_review_url TEXT,
    avatar_url TEXT,
    display_order INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'PUBLISHED', 'HIDDEN', 'ARCHIVED')),
    verified_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 2. Website Video Testimonials Table
CREATE TABLE IF NOT EXISTS public.website_video_testimonials (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_name TEXT NOT NULL,
    company_name TEXT,
    video_title TEXT NOT NULL,
    description TEXT,
    video_url TEXT NOT NULL,
    thumbnail_url TEXT,
    video_duration_seconds INTEGER CHECK (video_duration_seconds IS NULL OR video_duration_seconds >= 0),
    display_order INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'PUBLISHED', 'HIDDEN', 'ARCHIVED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 3. Website Public Settings Table
CREATE TABLE IF NOT EXISTS public.website_public_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    whatsapp_number TEXT NOT NULL DEFAULT '9994981576',
    whatsapp_country_code TEXT NOT NULL DEFAULT '+91',
    official_contact_email TEXT NOT NULL DEFAULT 'contact@cenexasystems.com',
    official_phone TEXT NOT NULL DEFAULT '+91 9994981576',
    social_links JSONB NOT NULL DEFAULT '{"linkedin": "", "instagram": "", "facebook": "", "youtube": ""}'::jsonb,
    careers_job_form_url TEXT NOT NULL DEFAULT '',
    careers_internship_form_url TEXT NOT NULL DEFAULT '',
    consultation_booking_url TEXT NOT NULL DEFAULT '',
    reviews_section_visible BOOLEAN NOT NULL DEFAULT true,
    testimonials_section_visible BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- Seed initial default public settings row if table is empty
INSERT INTO public.website_public_settings (
    id,
    whatsapp_number,
    whatsapp_country_code,
    official_contact_email,
    official_phone,
    social_links,
    careers_job_form_url,
    careers_internship_form_url,
    consultation_booking_url,
    reviews_section_visible,
    testimonials_section_visible
)
SELECT
    '00000000-0000-0000-0000-000000000001'::uuid,
    '9994981576',
    '+91',
    'contact@cenexasystems.com',
    '+91 9994981576',
    '{"linkedin": "https://linkedin.com/company/cenexasystems", "instagram": "https://instagram.com/cenexasystems", "facebook": "", "youtube": ""}'::jsonb,
    '',
    '',
    '/contact',
    true,
    true
WHERE NOT EXISTS (SELECT 1 FROM public.website_public_settings);

-- Seed initial approved genuine reviews
INSERT INTO public.website_reviews (
    customer_name,
    company_name,
    review_text,
    rating,
    source,
    display_order,
    status
)
VALUES
    ('Arun Kumar', 'AeroLogistics Singapore', 'Cenexa built our multi-branch logistics tracking portal and custom billing software. Exceptional turnaround time and clean code.', 5, 'GOOGLE', 1, 'PUBLISHED'),
    ('Sara Al-Mansoori', 'Gulf Retail Horizons UAE', 'Their digital marketing team scaled our Meta ads profitably within 45 days. Transparent weekly reporting and very professional creative scripts.', 5, 'GOOGLE', 2, 'PUBLISHED'),
    ('Michael Campbell', 'Pacific Commerce Australia', 'The WhatsApp chatbot automation handles our inquiry triage 24/7 seamlessly. It has drastically cut down our response time for customer inquiries.', 5, 'GOOGLE', 3, 'PUBLISHED')
ON CONFLICT DO NOTHING;

-- Seed initial video testimonials placeholder
INSERT INTO public.website_video_testimonials (
    customer_name,
    company_name,
    video_title,
    description,
    video_url,
    thumbnail_url,
    video_duration_seconds,
    display_order,
    status
)
VALUES
    ('Karthik Raja', 'Apex Healthcare', 'How Apex Automated Patient Inquiries and Billing with Cenexa', 'A brief video testimonial explaining how Cenexa built their clinic system and automated WhatsApp appointment reminders.', 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ', '', 120, 1, 'PUBLISHED')
ON CONFLICT DO NOTHING;

-- ==============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- Fail-closed default-deny, public read-only for PUBLISHED content
-- ==============================================================================

ALTER TABLE public.website_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.website_video_testimonials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.website_public_settings ENABLE ROW LEVEL SECURITY;

-- 1. website_reviews RLS
-- Public can view ONLY PUBLISHED reviews
DROP POLICY IF EXISTS "Public can view published reviews" ON public.website_reviews;
CREATE POLICY "Public can view published reviews"
    ON public.website_reviews
    FOR SELECT
    TO anon, authenticated
    USING (status = 'PUBLISHED');

-- Administrators have full management access
DROP POLICY IF EXISTS "Admins have full access to reviews" ON public.website_reviews;
CREATE POLICY "Admins have full access to reviews"
    ON public.website_reviews
    FOR ALL
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.admin_profiles
            WHERE admin_profiles.user_id = auth.uid()
            AND admin_profiles.status = 'ACTIVE'
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.admin_profiles
            WHERE admin_profiles.user_id = auth.uid()
            AND admin_profiles.status = 'ACTIVE'
        )
    );

-- 2. website_video_testimonials RLS
-- Public can view ONLY PUBLISHED video testimonials
DROP POLICY IF EXISTS "Public can view published video testimonials" ON public.website_video_testimonials;
CREATE POLICY "Public can view published video testimonials"
    ON public.website_video_testimonials
    FOR SELECT
    TO anon, authenticated
    USING (status = 'PUBLISHED');

-- Administrators have full management access
DROP POLICY IF EXISTS "Admins have full access to video testimonials" ON public.website_video_testimonials;
CREATE POLICY "Admins have full access to video testimonials"
    ON public.website_video_testimonials
    FOR ALL
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.admin_profiles
            WHERE admin_profiles.user_id = auth.uid()
            AND admin_profiles.status = 'ACTIVE'
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.admin_profiles
            WHERE admin_profiles.user_id = auth.uid()
            AND admin_profiles.status = 'ACTIVE'
        )
    );

-- 3. website_public_settings RLS
-- Public can read website public settings
DROP POLICY IF EXISTS "Public can view website settings" ON public.website_public_settings;
CREATE POLICY "Public can view website settings"
    ON public.website_public_settings
    FOR SELECT
    TO anon, authenticated
    USING (true);

-- Only Administrators can update website public settings
DROP POLICY IF EXISTS "Admins can manage website settings" ON public.website_public_settings;
CREATE POLICY "Admins can manage website settings"
    ON public.website_public_settings
    FOR ALL
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.admin_profiles
            WHERE admin_profiles.user_id = auth.uid()
            AND admin_profiles.status = 'ACTIVE'
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.admin_profiles
            WHERE admin_profiles.user_id = auth.uid()
            AND admin_profiles.status = 'ACTIVE'
        )
    );

-- Trigger to update updated_at timestamps
CREATE OR REPLACE FUNCTION public.update_website_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = timezone('utc', now());
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_website_reviews_updated_at ON public.website_reviews;
CREATE TRIGGER trg_website_reviews_updated_at
    BEFORE UPDATE ON public.website_reviews
    FOR EACH ROW
    EXECUTE FUNCTION public.update_website_timestamp();

DROP TRIGGER IF EXISTS trg_website_video_updated_at ON public.website_video_testimonials;
CREATE TRIGGER trg_website_video_updated_at
    BEFORE UPDATE ON public.website_video_testimonials
    FOR EACH ROW
    EXECUTE FUNCTION public.update_website_timestamp();

DROP TRIGGER IF EXISTS trg_website_settings_updated_at ON public.website_public_settings;
CREATE TRIGGER trg_website_settings_updated_at
    BEFORE UPDATE ON public.website_public_settings
    FOR EACH ROW
    EXECUTE FUNCTION public.update_website_timestamp();
