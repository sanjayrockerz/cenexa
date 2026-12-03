-- ============================================================================
-- CENEXA ADMIN PORTAL — INTERNSHIP APPLICATIONS & PERSISTENT NOTIFICATION STATES
-- Forward-only migration with strict active-admin RLS
-- ============================================================================

CREATE SEQUENCE IF NOT EXISTS app_code_seq START WITH 1 INCREMENT BY 1;

CREATE TABLE IF NOT EXISTS public.internship_applications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    application_code TEXT NOT NULL UNIQUE,
    full_name TEXT NOT NULL,
    role_applied TEXT NOT NULL,
    college TEXT,
    phone TEXT NOT NULL,
    email TEXT NOT NULL,
    applied_date DATE NOT NULL DEFAULT CURRENT_DATE,
    status TEXT NOT NULL DEFAULT 'NEW' CHECK (status IN ('NEW', 'SHORTLISTED', 'INTERVIEW', 'SELECTED', 'REJECTED')),
    rating TEXT DEFAULT '0.0',
    portfolio_url TEXT,
    resume_path TEXT,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.internship_applications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Active admins can manage internship applications"
    ON public.internship_applications
    FOR ALL
    TO authenticated
    USING (public.is_active_admin())
    WITH CHECK (public.is_active_admin());

CREATE TABLE IF NOT EXISTS public.notification_states (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    alert_key TEXT NOT NULL UNIQUE,
    state TEXT NOT NULL CHECK (state IN ('ACKNOWLEDGED', 'SNOOZED', 'RESOLVED')),
    snoozed_until TIMESTAMPTZ,
    actor_email TEXT,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.notification_states ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Active admins can manage notification states"
    ON public.notification_states
    FOR ALL
    TO authenticated
    USING (public.is_active_admin())
    WITH CHECK (public.is_active_admin());
