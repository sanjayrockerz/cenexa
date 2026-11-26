-- ==============================================================================
-- CENEXA SYSTEMS - ADMIN PORTAL SCHEMA (PHASE 2)
-- Migration: 20261125000001_initial_admin_schema.sql
-- Description: Core admin profiles, business divisions, settings, immutable audit logs
-- ==============================================================================

-- 1. Enums
CREATE TYPE admin_role AS ENUM ('SUPER_ADMIN', 'FINANCE_ADMIN', 'OPS_ADMIN');
CREATE TYPE business_division_code AS ENUM ('COMBINED', 'WEB_DEV', 'DIGITAL_MKT');
CREATE TYPE security_event_type AS ENUM (
  'LOGIN_SUCCESS',
  'LOGIN_FAILED',
  'MFA_CHALLENGE',
  'MFA_SUCCESS',
  'MFA_FAILED',
  'STEP_UP_EXPIRED',
  'LOGOUT'
);

-- 2. Business Divisions
CREATE TABLE IF NOT EXISTS public.business_divisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code business_division_code NOT NULL UNIQUE,
  name TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Seed Default Divisions
INSERT INTO public.business_divisions (code, name) VALUES
  ('WEB_DEV', 'Web Development Division'),
  ('DIGITAL_MKT', 'Digital Marketing Division')
ON CONFLICT (code) DO NOTHING;

-- 3. Admin Profiles (Strict 1-to-1 relationship with auth.users)
CREATE TABLE IF NOT EXISTS public.admin_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  role admin_role NOT NULL DEFAULT 'OPS_ADMIN',
  business_division business_division_code NOT NULL DEFAULT 'COMBINED',
  is_active BOOLEAN NOT NULL DEFAULT true,
  mfa_enabled BOOLEAN NOT NULL DEFAULT false,
  last_mfa_step_up_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 4. Agency Settings
CREATE TABLE IF NOT EXISTS public.agency_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_name TEXT NOT NULL DEFAULT 'Cenexa Systems',
  legal_name TEXT NOT NULL DEFAULT 'Cenexa Systems Private Limited',
  gstin TEXT NOT NULL DEFAULT '29AAAAA0000A1Z5',
  cin TEXT,
  pan TEXT NOT NULL DEFAULT 'ABCDE1234F',
  primary_currency TEXT NOT NULL DEFAULT 'INR',
  fiscal_year_start TEXT NOT NULL DEFAULT '04-01',
  invoice_prefix TEXT NOT NULL DEFAULT 'CNX',
  default_payment_terms_days INTEGER NOT NULL DEFAULT 15,
  support_email TEXT NOT NULL DEFAULT 'support@cenexa.com',
  billing_email TEXT NOT NULL DEFAULT 'accounts@cenexa.com',
  address_line1 TEXT NOT NULL DEFAULT '4th Floor, Tech Hub, MG Road',
  address_city TEXT NOT NULL DEFAULT 'Bengaluru',
  address_state TEXT NOT NULL DEFAULT 'Karnataka',
  address_country TEXT NOT NULL DEFAULT 'India',
  address_pincode TEXT NOT NULL DEFAULT '560001',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_by UUID REFERENCES public.admin_profiles(id)
);

-- Seed Default Agency Settings
INSERT INTO public.agency_settings (id)
VALUES ('00000000-0000-0000-0000-000000000001')
ON CONFLICT (id) DO NOTHING;

-- 5. Immutable Audit Logs (Append-Only)
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES public.admin_profiles(id),
  actor_email TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  ip_address TEXT,
  user_agent TEXT,
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Trigger to Prevent UPDATE or DELETE on audit_logs
CREATE OR REPLACE FUNCTION public.enforce_audit_immutability()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'Audit log entries are strictly immutable. UPDATE or DELETE operations are forbidden.';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_audit_logs_immutable ON public.audit_logs;
CREATE TRIGGER trg_audit_logs_immutable
BEFORE UPDATE OR DELETE ON public.audit_logs
FOR EACH ROW EXECUTE FUNCTION public.enforce_audit_immutability();

-- 6. Security Events (Append-Only)
CREATE TABLE IF NOT EXISTS public.security_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  event_type security_event_type NOT NULL,
  ip_address TEXT,
  user_agent TEXT,
  details JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

DROP TRIGGER IF EXISTS trg_security_events_immutable ON public.security_events;
CREATE TRIGGER trg_security_events_immutable
BEFORE UPDATE OR DELETE ON public.security_events
FOR EACH ROW EXECUTE FUNCTION public.enforce_audit_immutability();

-- 7. Notification Preferences
CREATE TABLE IF NOT EXISTS public.notification_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.admin_profiles(id) ON DELETE CASCADE,
  email_invoice_paid BOOLEAN NOT NULL DEFAULT true,
  email_invoice_overdue BOOLEAN NOT NULL DEFAULT true,
  email_large_expense BOOLEAN NOT NULL DEFAULT true,
  email_new_inquiry BOOLEAN NOT NULL DEFAULT true,
  email_lead_assigned BOOLEAN NOT NULL DEFAULT true,
  weekly_digest BOOLEAN NOT NULL DEFAULT true,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  UNIQUE(user_id)
);

-- ==============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES — DEFAULT DENY
-- ==============================================================================

ALTER TABLE public.business_divisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agency_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.security_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;

-- Helper function: verify active admin status
CREATE OR REPLACE FUNCTION public.is_active_admin()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.admin_profiles
    WHERE id = auth.uid() AND is_active = true
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Policies for admin_profiles
CREATE POLICY "Admins can view active admin profiles"
  ON public.admin_profiles FOR SELECT
  USING (public.is_active_admin());

CREATE POLICY "Super admins can manage admin profiles"
  ON public.admin_profiles FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_profiles
      WHERE id = auth.uid() AND role = 'SUPER_ADMIN' AND is_active = true
    )
  );

-- Policies for business_divisions
CREATE POLICY "Admins can view business divisions"
  ON public.business_divisions FOR SELECT
  USING (public.is_active_admin());

-- Policies for agency_settings
CREATE POLICY "Admins can view agency settings"
  ON public.agency_settings FOR SELECT
  USING (public.is_active_admin());

CREATE POLICY "Super admins can update agency settings"
  ON public.agency_settings FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_profiles
      WHERE id = auth.uid() AND role = 'SUPER_ADMIN' AND is_active = true
    )
  );

-- Policies for audit_logs
CREATE POLICY "Admins can view audit logs"
  ON public.audit_logs FOR SELECT
  USING (public.is_active_admin());

CREATE POLICY "Admins can insert audit logs"
  ON public.audit_logs FOR INSERT
  WITH CHECK (public.is_active_admin());

-- Policies for security_events
CREATE POLICY "Admins can view security events"
  ON public.security_events FOR SELECT
  USING (public.is_active_admin());

CREATE POLICY "System can record security events"
  ON public.security_events FOR INSERT
  WITH CHECK (true);

-- Policies for notification_preferences
CREATE POLICY "Admins can view their notification preferences"
  ON public.notification_preferences FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "Admins can update their notification preferences"
  ON public.notification_preferences FOR ALL
  USING (user_id = auth.uid());
