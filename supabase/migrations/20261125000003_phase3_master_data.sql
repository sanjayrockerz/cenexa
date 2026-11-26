-- ==============================================================================
-- CENEXA SYSTEMS - PHASE 3 MASTER DATA SCHEMA
-- Migration: 20261125000003_phase3_master_data.sql
-- Description: Customers, Services, Rate Cards, Projects, Workers, and Sequences
-- ==============================================================================

-- 1. Sequences for Atomic Code Generation
CREATE SEQUENCE IF NOT EXISTS cus_code_seq START 1;
CREATE SEQUENCE IF NOT EXISTS srv_code_seq START 1;
CREATE SEQUENCE IF NOT EXISTS prj_code_seq START 1;
CREATE SEQUENCE IF NOT EXISTS wrk_code_seq START 1;

CREATE OR REPLACE FUNCTION generate_customer_code() RETURNS TEXT AS $$
BEGIN
  RETURN 'CUS-' || LPAD(nextval('cus_code_seq')::TEXT, 4, '0');
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION generate_service_code() RETURNS TEXT AS $$
BEGIN
  RETURN 'SRV-' || LPAD(nextval('srv_code_seq')::TEXT, 4, '0');
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION generate_project_code() RETURNS TEXT AS $$
BEGIN
  RETURN 'PRJ-' || LPAD(nextval('prj_code_seq')::TEXT, 4, '0');
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION generate_worker_code() RETURNS TEXT AS $$
BEGIN
  RETURN 'WRK-' || LPAD(nextval('wrk_code_seq')::TEXT, 4, '0');
END;
$$ LANGUAGE plpgsql;

-- 2. Customers
CREATE TABLE IF NOT EXISTS public.customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE DEFAULT generate_customer_code(),
  company_name TEXT NOT NULL,
  contact_person TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT NOT NULL,
  billing_address TEXT NOT NULL,
  gstin TEXT,
  business_division business_division_code NOT NULL DEFAULT 'COMBINED',
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE', 'ARCHIVED')),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.customer_business_divisions (
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  division_code business_division_code NOT NULL,
  PRIMARY KEY (customer_id, division_code)
);

-- 3. Services and Rate Cards
CREATE TABLE IF NOT EXISTS public.services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE DEFAULT generate_service_code(),
  name TEXT NOT NULL,
  description TEXT,
  business_division business_division_code NOT NULL,
  default_price_paise BIGINT NOT NULL, -- Integer paise (1 INR = 100 paise)
  default_timeline TEXT NOT NULL CHECK (default_timeline IN ('ONE_TIME', 'WEEKLY', 'MONTHLY', 'YEARLY')),
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'ARCHIVED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.service_billing_timelines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_id UUID NOT NULL REFERENCES public.services(id) ON DELETE CASCADE,
  timeline TEXT NOT NULL CHECK (timeline IN ('ONE_TIME', 'WEEKLY', 'MONTHLY', 'YEARLY')),
  price_paise BIGINT NOT NULL,
  UNIQUE(service_id, timeline)
);

-- 4. Workers & Directory
CREATE TABLE IF NOT EXISTS public.workers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE DEFAULT generate_worker_code(),
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  address TEXT,
  joining_date DATE NOT NULL,
  designation TEXT NOT NULL,
  engagement_type TEXT NOT NULL CHECK (engagement_type IN ('FULL_TIME', 'CONTRACT', 'PART_TIME', 'INTERN')),
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE', 'ARCHIVED')),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.worker_business_divisions (
  worker_id UUID NOT NULL REFERENCES public.workers(id) ON DELETE CASCADE,
  division_code business_division_code NOT NULL,
  PRIMARY KEY (worker_id, division_code)
);

-- Confidential Worker Compensation (Segregated Table)
CREATE TABLE IF NOT EXISTS public.worker_compensation (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  worker_id UUID NOT NULL UNIQUE REFERENCES public.workers(id) ON DELETE CASCADE,
  monthly_salary_paise BIGINT NOT NULL DEFAULT 0,
  project_rate_paise BIGINT NOT NULL DEFAULT 0,
  incentive_percentage NUMERIC(5, 2) NOT NULL DEFAULT 0,
  payout_method TEXT CHECK (payout_method IN ('BANK_TRANSFER', 'UPI', 'CHEQUE')),
  payout_details JSONB,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 5. Projects
CREATE TABLE IF NOT EXISTS public.projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE DEFAULT generate_project_code(),
  name TEXT NOT NULL,
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  business_division business_division_code NOT NULL,
  description TEXT,
  start_date DATE NOT NULL,
  expected_completion_date DATE NOT NULL,
  actual_completion_date DATE,
  status TEXT NOT NULL DEFAULT 'PLANNED' CHECK (status IN ('PLANNED', 'IN_PROGRESS', 'ON_HOLD', 'COMPLETED', 'CANCELLED')),
  agreed_value_paise BIGINT NOT NULL DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Project Assigned Services (Snapshot Pricing)
CREATE TABLE IF NOT EXISTS public.project_services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  service_id UUID NOT NULL REFERENCES public.services(id) ON DELETE RESTRICT,
  agreed_rate_paise BIGINT NOT NULL, -- Preserves rate snapshot at time of project agreement
  quantity INTEGER NOT NULL DEFAULT 1,
  billing_timeline TEXT NOT NULL CHECK (billing_timeline IN ('ONE_TIME', 'WEEKLY', 'MONTHLY', 'YEARLY')),
  subtotal_paise BIGINT NOT NULL
);

-- Project Worker Assignments
CREATE TABLE IF NOT EXISTS public.project_assignments (
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  worker_id UUID NOT NULL REFERENCES public.workers(id) ON DELETE RESTRICT,
  role TEXT NOT NULL DEFAULT 'CONTRIBUTOR',
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  PRIMARY KEY (project_id, worker_id)
);

-- Project Milestones
CREATE TABLE IF NOT EXISTS public.project_milestones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  target_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'IN_PROGRESS', 'COMPLETED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- ==============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES — DEFAULT DENY
-- ==============================================================================

ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_business_divisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_billing_timelines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.worker_business_divisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.worker_compensation ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_milestones ENABLE ROW LEVEL SECURITY;

-- Standard Admin Access Policies
CREATE POLICY "Admins can view customers" ON public.customers FOR SELECT USING (public.is_active_admin());
CREATE POLICY "Admins can manage customers" ON public.customers FOR ALL USING (public.is_active_admin());

CREATE POLICY "Admins can view customer divisions" ON public.customer_business_divisions FOR SELECT USING (public.is_active_admin());
CREATE POLICY "Admins can manage customer divisions" ON public.customer_business_divisions FOR ALL USING (public.is_active_admin());

CREATE POLICY "Admins can view services" ON public.services FOR SELECT USING (public.is_active_admin());
CREATE POLICY "Admins can manage services" ON public.services FOR ALL USING (public.is_active_admin());

CREATE POLICY "Admins can view service timelines" ON public.service_billing_timelines FOR SELECT USING (public.is_active_admin());
CREATE POLICY "Admins can manage service timelines" ON public.service_billing_timelines FOR ALL USING (public.is_active_admin());

CREATE POLICY "Admins can view workers" ON public.workers FOR SELECT USING (public.is_active_admin());
CREATE POLICY "Admins can manage workers" ON public.workers FOR ALL USING (public.is_active_admin());

CREATE POLICY "Admins can view worker divisions" ON public.worker_business_divisions FOR SELECT USING (public.is_active_admin());
CREATE POLICY "Admins can manage worker divisions" ON public.worker_business_divisions FOR ALL USING (public.is_active_admin());

-- Guarded Worker Compensation: Strictly Super Admin and Finance Admin Only
CREATE POLICY "Finance and Super Admins can view worker compensation"
  ON public.worker_compensation FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_profiles
      WHERE id = auth.uid() AND role IN ('SUPER_ADMIN', 'FINANCE_ADMIN') AND is_active = true
    )
  );

CREATE POLICY "Super Admins can manage worker compensation"
  ON public.worker_compensation FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_profiles
      WHERE id = auth.uid() AND role = 'SUPER_ADMIN' AND is_active = true
    )
  );

CREATE POLICY "Admins can view projects" ON public.projects FOR SELECT USING (public.is_active_admin());
CREATE POLICY "Admins can manage projects" ON public.projects FOR ALL USING (public.is_active_admin());

CREATE POLICY "Admins can view project services" ON public.project_services FOR SELECT USING (public.is_active_admin());
CREATE POLICY "Admins can manage project services" ON public.project_services FOR ALL USING (public.is_active_admin());

CREATE POLICY "Admins can view project assignments" ON public.project_assignments FOR SELECT USING (public.is_active_admin());
CREATE POLICY "Admins can manage project assignments" ON public.project_assignments FOR ALL USING (public.is_active_admin());

CREATE POLICY "Admins can view project milestones" ON public.project_milestones FOR SELECT USING (public.is_active_admin());
CREATE POLICY "Admins can manage project milestones" ON public.project_milestones FOR ALL USING (public.is_active_admin());
