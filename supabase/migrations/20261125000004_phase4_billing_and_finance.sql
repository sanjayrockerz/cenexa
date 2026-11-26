-- ============================================================================
-- CENEXA ADMIN PORTAL — PHASE 4: BILLING, INVOICES, ADVANCES, CREDIT, EMI & EXPENSES
-- Forward-only migration providing atomic sequences, financial tables, and default-deny RLS
-- ============================================================================

-- 1. Sequences for atomic financial codes
CREATE SEQUENCE IF NOT EXISTS inv_code_seq START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS pay_code_seq START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS adv_code_seq START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS emi_code_seq START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS ref_code_seq START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS exp_code_seq START WITH 1 INCREMENT BY 1;

-- 2. Invoices table
CREATE TABLE IF NOT EXISTS invoices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_number TEXT NOT NULL UNIQUE,
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
    business_division TEXT NOT NULL CHECK (business_division IN ('WEB_DEV', 'DIGITAL_MKT')),
    invoice_type TEXT NOT NULL CHECK (invoice_type IN ('TAX_INVOICE', 'ADVANCE_INVOICE', 'CREDIT', 'EMI')),
    status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('DRAFT', 'PENDING', 'PART_PAID', 'PAID', 'OVERDUE', 'CANCELLED', 'REFUNDED')),
    subtotal_paise BIGINT NOT NULL DEFAULT 0 CHECK (subtotal_paise >= 0),
    discount_type TEXT CHECK (discount_type IN ('FLAT_RUPEE', 'PERCENTAGE')),
    discount_value NUMERIC(10, 2) DEFAULT 0,
    discount_paise BIGINT NOT NULL DEFAULT 0 CHECK (discount_paise >= 0),
    gst_enabled BOOLEAN NOT NULL DEFAULT false,
    gst_type TEXT CHECK (gst_type IN ('INTRA_STATE', 'INTER_STATE')),
    gst_rate_percent NUMERIC(5, 2) DEFAULT 18.00,
    cgst_paise BIGINT NOT NULL DEFAULT 0 CHECK (cgst_paise >= 0),
    sgst_paise BIGINT NOT NULL DEFAULT 0 CHECK (sgst_paise >= 0),
    igst_paise BIGINT NOT NULL DEFAULT 0 CHECK (igst_paise >= 0),
    total_tax_paise BIGINT NOT NULL DEFAULT 0 CHECK (total_tax_paise >= 0),
    total_paise BIGINT NOT NULL DEFAULT 0 CHECK (total_paise >= 0),
    paid_paise BIGINT NOT NULL DEFAULT 0 CHECK (paid_paise >= 0),
    balance_paise BIGINT NOT NULL DEFAULT 0 CHECK (balance_paise >= 0),
    issue_date DATE NOT NULL DEFAULT CURRENT_DATE,
    due_date DATE NOT NULL,
    payment_mode TEXT CHECK (payment_mode IN ('CASH', 'CARD', 'UPI_QR', 'BANK_TRANSFER', 'CHEQUE', 'CREDIT', 'SPLIT')),
    split_details JSONB DEFAULT '[]'::jsonb,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 3. Invoice line items
CREATE TABLE IF NOT EXISTS invoice_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
    service_id UUID REFERENCES services(id) ON DELETE SET NULL,
    description TEXT NOT NULL,
    rate_paise BIGINT NOT NULL CHECK (rate_paise >= 0),
    quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
    billing_timeline TEXT NOT NULL CHECK (billing_timeline IN ('ONE_TIME', 'WEEKLY', 'MONTHLY', 'YEARLY')),
    start_date DATE,
    end_date DATE,
    amount_paise BIGINT NOT NULL CHECK (amount_paise >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 4. Payments ledger (collections)
CREATE TABLE IF NOT EXISTS payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    payment_number TEXT NOT NULL UNIQUE,
    invoice_id UUID REFERENCES invoices(id) ON DELETE SET NULL,
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
    business_division TEXT NOT NULL CHECK (business_division IN ('WEB_DEV', 'DIGITAL_MKT')),
    amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
    payment_mode TEXT NOT NULL CHECK (payment_mode IN ('CASH', 'CARD', 'UPI_QR', 'BANK_TRANSFER', 'CHEQUE')),
    payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
    reference_note TEXT,
    allocation_type TEXT NOT NULL CHECK (allocation_type IN ('DIRECT_INVOICE', 'ADVANCE_DEPOSIT', 'ADVANCE_SETTLEMENT', 'CREDIT_INSTALLMENT', 'EMI_INSTALLMENT')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 5. Advance orders
CREATE TABLE IF NOT EXISTS advance_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    advance_number TEXT NOT NULL UNIQUE,
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
    invoice_id UUID REFERENCES invoices(id) ON DELETE SET NULL,
    business_division TEXT NOT NULL CHECK (business_division IN ('WEB_DEV', 'DIGITAL_MKT')),
    total_order_value_paise BIGINT NOT NULL CHECK (total_order_value_paise >= 0),
    received_paise BIGINT NOT NULL DEFAULT 0 CHECK (received_paise >= 0),
    balance_paise BIGINT NOT NULL CHECK (balance_paise >= 0),
    status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'PARTLY_PAID', 'SETTLED')),
    next_due_date DATE,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 6. Advance instalments
CREATE TABLE IF NOT EXISTS advance_instalments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    advance_id UUID NOT NULL REFERENCES advance_orders(id) ON DELETE CASCADE,
    instalment_number INTEGER NOT NULL CHECK (instalment_number > 0),
    amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
    due_date DATE NOT NULL,
    status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'PAID', 'OVERDUE')),
    paid_date DATE,
    payment_mode TEXT CHECK (payment_mode IN ('CASH', 'CARD', 'UPI_QR', 'BANK_TRANSFER', 'CHEQUE')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 7. EMI plans
CREATE TABLE IF NOT EXISTS emi_plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    emi_number TEXT NOT NULL UNIQUE,
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
    invoice_id UUID REFERENCES invoices(id) ON DELETE SET NULL,
    business_division TEXT NOT NULL CHECK (business_division IN ('WEB_DEV', 'DIGITAL_MKT')),
    total_principal_paise BIGINT NOT NULL CHECK (total_principal_paise > 0),
    down_payment_paise BIGINT NOT NULL DEFAULT 0 CHECK (down_payment_paise >= 0),
    charge_type TEXT CHECK (charge_type IN ('FLAT_RUPEE', 'PERCENTAGE')),
    charge_value NUMERIC(10, 2) DEFAULT 0,
    charge_paise BIGINT NOT NULL DEFAULT 0 CHECK (charge_paise >= 0),
    total_payable_paise BIGINT NOT NULL CHECK (total_payable_paise > 0),
    duration_months INTEGER NOT NULL CHECK (duration_months > 0),
    monthly_instalment_paise BIGINT NOT NULL CHECK (monthly_instalment_paise > 0),
    status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'COMPLETED', 'DEFAULTED')),
    start_date DATE NOT NULL DEFAULT CURRENT_DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 8. EMI instalments
CREATE TABLE IF NOT EXISTS emi_instalments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    emi_id UUID NOT NULL REFERENCES emi_plans(id) ON DELETE CASCADE,
    instalment_number INTEGER NOT NULL CHECK (instalment_number > 0),
    due_date DATE NOT NULL,
    amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
    status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'PAID', 'OVERDUE')),
    paid_date DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 9. Refunds
CREATE TABLE IF NOT EXISTS refunds (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    refund_number TEXT NOT NULL UNIQUE,
    invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE RESTRICT,
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
    business_division TEXT NOT NULL CHECK (business_division IN ('WEB_DEV', 'DIGITAL_MKT')),
    refund_amount_paise BIGINT NOT NULL CHECK (refund_amount_paise > 0),
    refund_mode TEXT NOT NULL CHECK (refund_mode IN ('CASH', 'BANK_TRANSFER', 'UPI', 'CARD', 'CREDIT_NOTE')),
    reason TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'PROCESSED' CHECK (status IN ('PROCESSED', 'CANCELLED')),
    processed_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 10. Company expenses
CREATE TABLE IF NOT EXISTS company_expenses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    expense_number TEXT NOT NULL UNIQUE,
    category TEXT NOT NULL CHECK (category IN ('RENT', 'SOFTWARE', 'OWN_ADS', 'TRAVEL', 'UTILITIES', 'SALARIES', 'TOOLS', 'OTHER')),
    business_division TEXT NOT NULL CHECK (business_division IN ('WEB_DEV', 'DIGITAL_MKT', 'SHARED')),
    vendor_name TEXT NOT NULL,
    amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
    payment_mode TEXT NOT NULL CHECK (payment_mode IN ('CASH', 'CARD', 'UPI_QR', 'BANK_TRANSFER', 'CHEQUE')),
    expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
    is_recurring BOOLEAN NOT NULL DEFAULT false,
    recurring_frequency TEXT CHECK (recurring_frequency IN ('MONTHLY', 'YEARLY')),
    bill_url TEXT,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 11. Enable Row Level Security (RLS) on all Phase 4 tables
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoice_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE advance_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE advance_instalments ENABLE ROW LEVEL SECURITY;
ALTER TABLE emi_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE emi_instalments ENABLE ROW LEVEL SECURITY;
ALTER TABLE refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE company_expenses ENABLE ROW LEVEL SECURITY;

-- 12. Default-deny RLS policies (Admins have full access, others denied)
DO $$
DECLARE
    tbl text;
BEGIN
    FOR tbl IN
        SELECT unnest(ARRAY[
            'invoices',
            'invoice_items',
            'payments',
            'advance_orders',
            'advance_instalments',
            'emi_plans',
            'emi_instalments',
            'refunds',
            'company_expenses'
        ])
    LOOP
        EXECUTE format('
            CREATE POLICY %I_admin_all ON %I
                FOR ALL
                TO authenticated
                USING (
                    EXISTS (
                        SELECT 1 FROM admin_profiles
                        WHERE admin_profiles.id = auth.uid()
                        AND admin_profiles.role IN (''SUPER_ADMIN'', ''OPERATIONS_ADMIN'', ''FINANCE_ADMIN'')
                    )
                )
                WITH CHECK (
                    EXISTS (
                        SELECT 1 FROM admin_profiles
                        WHERE admin_profiles.id = auth.uid()
                        AND admin_profiles.role IN (''SUPER_ADMIN'', ''OPERATIONS_ADMIN'', ''FINANCE_ADMIN'')
                    )
                );
        ', tbl, tbl);
    END LOOP;
END $$;
