-- ============================================================================
-- CENEXA ADMIN PORTAL — GROUPS 5 & 6: PAYROLL, EXPENSES, REFERRALS, CLIENT FUNDS
-- Forward-only migration extending existing Phase 2-6 and Groups 1-3 schema
-- ============================================================================

CREATE SEQUENCE IF NOT EXISTS pay_ledger_seq START WITH 1 INCREMENT BY 1;

-- 1. Effective-dated worker compensation configurations (G5.1)
CREATE TABLE IF NOT EXISTS public.worker_compensation_configs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    worker_id UUID NOT NULL REFERENCES public.workers(id) ON DELETE CASCADE,
    effective_from DATE NOT NULL DEFAULT CURRENT_DATE,
    effective_to DATE,
    monthly_salary_paise BIGINT NOT NULL DEFAULT 0 CHECK (monthly_salary_paise >= 0),
    project_compensation_paise BIGINT NOT NULL DEFAULT 0 CHECK (project_compensation_paise >= 0),
    fixed_incentive_paise BIGINT NOT NULL DEFAULT 0 CHECK (fixed_incentive_paise >= 0),
    percentage_incentive NUMERIC(5, 2) NOT NULL DEFAULT 0 CHECK (percentage_incentive >= 0 AND percentage_incentive <= 100),
    approved_terms TEXT,
    payout_method TEXT NOT NULL DEFAULT 'BANK_TRANSFER' CHECK (payout_method IN ('BANK_TRANSFER', 'UPI', 'CHEQUE', 'CASH')),
    bank_account_holder TEXT,
    bank_name TEXT,
    account_number TEXT,
    ifsc_code TEXT,
    upi_id TEXT,
    is_current BOOLEAN NOT NULL DEFAULT true,
    created_by TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_worker_comp_configs_worker ON public.worker_compensation_configs(worker_id, effective_from DESC);

ALTER TABLE public.worker_compensation_configs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Active admins can manage worker compensation configs"
    ON public.worker_compensation_configs
    FOR ALL
    TO authenticated
    USING (public.is_active_admin())
    WITH CHECK (public.is_active_admin());

-- 2. Authoritative worker payroll ledger (G5.2)
CREATE TABLE IF NOT EXISTS public.worker_payroll_ledger (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entry_code TEXT NOT NULL UNIQUE,
    worker_id UUID NOT NULL REFERENCES public.workers(id) ON DELETE RESTRICT,
    project_id UUID REFERENCES public.projects(id) ON DELETE SET NULL,
    business_division TEXT NOT NULL DEFAULT 'WEB_DEV' CHECK (business_division IN ('WEB_DEV', 'DIGITAL_MKT', 'SHARED')),
    entry_type TEXT NOT NULL CHECK (
        entry_type IN (
            'SALARY_ACCRUAL',
            'PROJECT_COMPENSATION',
            'INCENTIVE_ACCRUAL',
            'ADVANCE_GIVEN',
            'ADVANCE_RECOVERY',
            'ADJUSTMENT',
            'PAYOUT'
        )
    ),
    period_month TEXT,
    amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
    payment_method TEXT CHECK (payment_method IN ('BANK_TRANSFER', 'UPI', 'CHEQUE', 'CASH', 'INTERNAL_RECOVERY')),
    reference_note TEXT,
    notes TEXT,
    idempotency_key TEXT UNIQUE,
    actor_email TEXT,
    entry_date DATE NOT NULL DEFAULT CURRENT_DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_worker_payroll_worker ON public.worker_payroll_ledger(worker_id, entry_date DESC);

ALTER TABLE public.worker_payroll_ledger ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Active admins can manage worker payroll ledger"
    ON public.worker_payroll_ledger
    FOR ALL
    TO authenticated
    USING (public.is_active_admin())
    WITH CHECK (public.is_active_admin());

-- 3. Extend company_expenses for customer/project linkage, private receipts, shared allocation & reversals (G5.3, G5.4)
ALTER TABLE public.company_expenses
    ADD COLUMN IF NOT EXISTS customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS project_id UUID REFERENCES public.projects(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS reference_number TEXT,
    ADD COLUMN IF NOT EXISTS payment_status TEXT NOT NULL DEFAULT 'PAID' CHECK (payment_status IN ('INCURRED_UNPAID', 'PART_PAID', 'PAID', 'REVERSED')),
    ADD COLUMN IF NOT EXISTS paid_paise BIGINT NOT NULL DEFAULT 0 CHECK (paid_paise >= 0),
    ADD COLUMN IF NOT EXISTS shared_web_dev_percent NUMERIC(5, 2) NOT NULL DEFAULT 50.00 CHECK (shared_web_dev_percent >= 0 AND shared_web_dev_percent <= 100),
    ADD COLUMN IF NOT EXISTS shared_digital_mkt_percent NUMERIC(5, 2) NOT NULL DEFAULT 50.00 CHECK (shared_digital_mkt_percent >= 0 AND shared_digital_mkt_percent <= 100),
    ADD COLUMN IF NOT EXISTS receipt_path TEXT,
    ADD COLUMN IF NOT EXISTS reversed_expense_id UUID REFERENCES public.company_expenses(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS idempotency_key TEXT UNIQUE;

-- 4. Extend referral_partners & add referral_commissions ledger (G5.5)
ALTER TABLE public.referral_partners
    ADD COLUMN IF NOT EXISTS referrer_customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS policy_type TEXT NOT NULL DEFAULT 'FIRST_ORDER' CHECK (policy_type IN ('FIRST_ORDER', 'RECURRING', 'CAPPED')),
    ADD COLUMN IF NOT EXISTS cap_paise BIGINT CHECK (cap_paise IS NULL OR cap_paise >= 0),
    ADD COLUMN IF NOT EXISTS effective_from DATE,
    ADD COLUMN IF NOT EXISTS effective_to DATE;

CREATE TABLE IF NOT EXISTS public.referral_commissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    partner_id UUID NOT NULL REFERENCES public.referral_partners(id) ON DELETE CASCADE,
    payment_id UUID REFERENCES public.payments(id) ON DELETE SET NULL,
    invoice_id UUID REFERENCES public.invoices(id) ON DELETE SET NULL,
    event_type TEXT NOT NULL CHECK (event_type IN ('ACCRUAL', 'REVERSAL_ADJUSTMENT')),
    amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
    notes TEXT,
    idempotency_key TEXT UNIQUE,
    actor_email TEXT,
    event_date DATE NOT NULL DEFAULT CURRENT_DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_referral_commissions_unique_payment_event
    ON public.referral_commissions(partner_id, payment_id, event_type)
    WHERE payment_id IS NOT NULL;

ALTER TABLE public.referral_commissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Active admins can manage referral commissions"
    ON public.referral_commissions
    FOR ALL
    TO authenticated
    USING (public.is_active_admin())
    WITH CHECK (public.is_active_admin());

-- 5. Extend client_spends for Model A/B recovery tracking & idempotency (G5.6)
ALTER TABLE public.client_spends
    ADD COLUMN IF NOT EXISTS project_id UUID REFERENCES public.projects(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS entry_kind TEXT NOT NULL DEFAULT 'EXPENDITURE' CHECK (entry_kind IN ('DEPOSIT', 'EXPENDITURE', 'RETURN_UNUSED', 'REIMBURSEMENT')),
    ADD COLUMN IF NOT EXISTS recovered_paise BIGINT NOT NULL DEFAULT 0 CHECK (recovered_paise >= 0),
    ADD COLUMN IF NOT EXISTS receipt_path TEXT,
    ADD COLUMN IF NOT EXISTS idempotency_key TEXT UNIQUE;

CREATE TABLE IF NOT EXISTS public.client_spend_recoveries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    spend_id UUID NOT NULL REFERENCES public.client_spends(id) ON DELETE CASCADE,
    invoice_id UUID REFERENCES public.invoices(id) ON DELETE SET NULL,
    amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
    recovery_date DATE NOT NULL DEFAULT CURRENT_DATE,
    reference_note TEXT,
    idempotency_key TEXT UNIQUE,
    actor_email TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.client_spend_recoveries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Active admins can manage client spend recoveries"
    ON public.client_spend_recoveries
    FOR ALL
    TO authenticated
    USING (public.is_active_admin())
    WITH CHECK (public.is_active_admin());
