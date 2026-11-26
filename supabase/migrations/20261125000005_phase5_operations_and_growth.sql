-- Phase 5: Operations, Growth, Leads CRM, Meetings, Referrals, Client Ad Spend, and Settings
-- Migration: 20261125000005_phase5_operations_and_growth.sql

CREATE SEQUENCE IF NOT EXISTS lead_code_seq START WITH 1001;
CREATE SEQUENCE IF NOT EXISTS ref_partner_seq START WITH 101;
CREATE SEQUENCE IF NOT EXISTS client_spend_seq START WITH 101;

-- 1. Leads & CRM Table
CREATE TABLE IF NOT EXISTS public.leads (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lead_code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    company TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT,
    source TEXT NOT NULL DEFAULT 'WEBSITE',
    business_division TEXT NOT NULL CHECK (business_division IN ('WEB_DEV', 'DIGITAL_MKT')),
    stage TEXT NOT NULL CHECK (stage IN ('NEW', 'CONTACTED', 'QUALIFIED', 'PROPOSAL', 'WON', 'LOST')),
    estimated_value_paise BIGINT NOT NULL DEFAULT 0,
    next_follow_up_date DATE,
    remarks TEXT,
    assigned_worker_id UUID REFERENCES public.workers(id) ON DELETE SET NULL,
    converted_customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 2. Calendar Events Table
CREATE TABLE IF NOT EXISTS public.calendar_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    event_type TEXT NOT NULL CHECK (event_type IN ('MEETING', 'SHOOT', 'REVIEW', 'DELIVERY', 'RENEWAL')),
    customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
    customer_name TEXT NOT NULL,
    assigned_worker_id UUID REFERENCES public.workers(id) ON DELETE SET NULL,
    event_date DATE NOT NULL,
    event_time TEXT NOT NULL,
    duration_minutes INTEGER NOT NULL DEFAULT 60,
    status TEXT NOT NULL CHECK (status IN ('PLANNED', 'DONE', 'RESCHEDULED', 'CANCELLED')),
    location_or_link TEXT,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 3. Customer Website Inquiries Table
CREATE TABLE IF NOT EXISTS public.customer_inquiries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    business_name TEXT,
    phone TEXT NOT NULL,
    email TEXT NOT NULL,
    country TEXT NOT NULL DEFAULT 'India',
    services JSONB NOT NULL DEFAULT '[]'::jsonb,
    budget_range TEXT,
    message TEXT,
    status TEXT NOT NULL CHECK (status IN ('NEW', 'CONVERTED_LEAD', 'CONVERTED_CUSTOMER', 'ARCHIVED')),
    converted_lead_id UUID REFERENCES public.leads(id) ON DELETE SET NULL,
    converted_customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 4. Referral Partners Table
CREATE TABLE IF NOT EXISTS public.referral_partners (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    partner_code TEXT NOT NULL UNIQUE,
    partner_name TEXT NOT NULL,
    contact_phone TEXT,
    contact_email TEXT,
    referred_customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
    referred_customer_name TEXT NOT NULL,
    commission_type TEXT NOT NULL CHECK (commission_type IN ('PERCENTAGE', 'FLAT')),
    commission_value NUMERIC(12, 2) NOT NULL,
    earned_paise BIGINT NOT NULL DEFAULT 0,
    paid_paise BIGINT NOT NULL DEFAULT 0,
    balance_paise BIGINT NOT NULL DEFAULT 0,
    status TEXT NOT NULL CHECK (status IN ('ACTIVE', 'SETTLED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 5. Referral Payouts Table
CREATE TABLE IF NOT EXISTS public.referral_payouts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    partner_id UUID NOT NULL REFERENCES public.referral_partners(id) ON DELETE CASCADE,
    amount_paise BIGINT NOT NULL,
    payout_date DATE NOT NULL,
    payment_mode TEXT NOT NULL CHECK (payment_mode IN ('UPI', 'BANK_TRANSFER', 'CASH')),
    reference_note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 6. Client Spend Table
CREATE TABLE IF NOT EXISTS public.client_spends (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    spend_code TEXT NOT NULL UNIQUE,
    customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
    customer_name TEXT NOT NULL,
    project_name TEXT NOT NULL,
    spend_date DATE NOT NULL,
    platform_vendor TEXT NOT NULL,
    description TEXT NOT NULL,
    amount_paise BIGINT NOT NULL,
    funding_type TEXT NOT NULL CHECK (funding_type IN ('PASS_THROUGH_FUND', 'RECOVERABLE_POST_PAY')),
    budget_deposited_paise BIGINT NOT NULL DEFAULT 0,
    re_billed_invoice_id UUID REFERENCES public.invoices(id) ON DELETE SET NULL,
    receipt_ref TEXT,
    status TEXT NOT NULL CHECK (status IN ('ACTIVE', 'RE_BILLED', 'SETTLED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 7. Agency Settings Table
CREATE TABLE IF NOT EXISTS public.agency_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_name TEXT NOT NULL,
    gstin TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT NOT NULL,
    address TEXT NOT NULL,
    bank_name TEXT NOT NULL,
    account_number TEXT NOT NULL,
    ifsc_code TEXT NOT NULL,
    upi_id TEXT NOT NULL,
    invoice_prefix TEXT NOT NULL DEFAULT 'INV-2026-',
    customer_prefix TEXT NOT NULL DEFAULT 'CUS-',
    worker_prefix TEXT NOT NULL DEFAULT 'WRK-',
    default_gst_rate NUMERIC(5, 2) NOT NULL DEFAULT 18.0,
    reminder_lead_days INTEGER NOT NULL DEFAULT 2,
    popup_alarm_enabled BOOLEAN NOT NULL DEFAULT true,
    sound_alarm_enabled BOOLEAN NOT NULL DEFAULT true,
    otp_timeout_minutes INTEGER NOT NULL DEFAULT 15,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- Enable RLS on all 7 tables
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.calendar_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_inquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referral_partners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referral_payouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_spends ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agency_settings ENABLE ROW LEVEL SECURITY;

-- Default-deny RLS policies with role verification
DROP POLICY IF EXISTS "Admin only access to leads" ON public.leads;
CREATE POLICY "Admin only access to leads"
    ON public.leads FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM public.admin_profiles
            WHERE id = auth.uid()
            AND role IN ('SUPER_ADMIN', 'OPERATIONS_ADMIN')
        )
    );

DROP POLICY IF EXISTS "Admin access to calendar" ON public.calendar_events;
CREATE POLICY "Admin access to calendar"
    ON public.calendar_events FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM public.admin_profiles
            WHERE id = auth.uid()
        )
    );

DROP POLICY IF EXISTS "Admin access to inquiries" ON public.customer_inquiries;
CREATE POLICY "Admin access to inquiries"
    ON public.customer_inquiries FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM public.admin_profiles
            WHERE id = auth.uid()
            AND role IN ('SUPER_ADMIN', 'OPERATIONS_ADMIN')
        )
    );

DROP POLICY IF EXISTS "Admin access to referral partners" ON public.referral_partners;
CREATE POLICY "Admin access to referral partners"
    ON public.referral_partners FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM public.admin_profiles
            WHERE id = auth.uid()
            AND role IN ('SUPER_ADMIN', 'FINANCE_ADMIN', 'OPERATIONS_ADMIN')
        )
    );

DROP POLICY IF EXISTS "Admin access to referral payouts" ON public.referral_payouts;
CREATE POLICY "Admin access to referral payouts"
    ON public.referral_payouts FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM public.admin_profiles
            WHERE id = auth.uid()
            AND role IN ('SUPER_ADMIN', 'FINANCE_ADMIN')
        )
    );

DROP POLICY IF EXISTS "Admin access to client spends" ON public.client_spends;
CREATE POLICY "Admin access to client spends"
    ON public.client_spends FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM public.admin_profiles
            WHERE id = auth.uid()
            AND role IN ('SUPER_ADMIN', 'FINANCE_ADMIN', 'OPERATIONS_ADMIN')
        )
    );

DROP POLICY IF EXISTS "Admin access to agency settings" ON public.agency_settings;
CREATE POLICY "Admin access to agency settings"
    ON public.agency_settings FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM public.admin_profiles
            WHERE id = auth.uid()
            AND role IN ('SUPER_ADMIN', 'OPERATIONS_ADMIN')
        )
    );
