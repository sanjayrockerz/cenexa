-- Run only in a disposable PostgreSQL database. This supplies the minimum
-- preexisting Cenexa schema needed to exercise the forward migration.
do $$ begin if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if; end $$;
do $$ begin if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if; end $$;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$ select '00000000-0000-0000-0000-000000000001'::uuid $$;
create function public.is_authorized_financial_caller() returns boolean language sql as $$ select true $$;
create table public.admin_profiles(id uuid primary key, email text);
insert into public.admin_profiles values ('00000000-0000-0000-0000-000000000001', 'local-test@example.invalid');
create table public.customers(id uuid primary key, company_name text, status text);
create table public.projects(id uuid primary key, customer_id uuid, name text, code text, business_division text, status text, agreed_value_paise bigint);
create table public.invoices(id uuid primary key, customer_id uuid, project_id uuid, business_division text, status text, paid_paise bigint, balance_paise bigint, total_paise bigint, advance_applied_paise bigint, updated_at timestamptz);
create table public.payments(id uuid primary key default gen_random_uuid(), payment_number text, invoice_id uuid, customer_id uuid, business_division text, amount_paise bigint, payment_mode text, payment_date date, reference_note text, allocation_type text, idempotency_key text unique, created_at timestamptz default now(), reversed_at timestamptz, reversed_by uuid, reversal_reason text);
create table public.advance_orders(id uuid primary key default gen_random_uuid(), advance_number text, customer_id uuid, project_id uuid, invoice_id uuid, business_division text, total_order_value_paise bigint, received_paise bigint, balance_paise bigint, status text, notes text, created_at timestamptz default now(), updated_at timestamptz default now());
create table public.advance_instalments(id uuid primary key default gen_random_uuid(), advance_id uuid, instalment_number integer, amount_paise bigint, due_date date, status text, paid_date date, payment_mode text, payment_id uuid);
create table public.advance_allocations(id uuid primary key default gen_random_uuid(), advance_id uuid, invoice_id uuid, amount_paise bigint);
create table public.company_expenses(id uuid primary key default gen_random_uuid(), category text, business_division text, vendor_name text, amount_paise bigint, payment_mode text, payment_status text, paid_paise bigint, expense_date date, is_recurring boolean default false, customer_id uuid, project_id uuid, reference_number text, shared_web_dev_percent numeric, shared_digital_mkt_percent numeric, receipt_path text, notes text);
create table public.recurring_expense_schedules(id uuid primary key default gen_random_uuid(), expense_template_id uuid, status text, updated_at timestamptz);
create table public.refunds(id uuid primary key default gen_random_uuid(), invoice_id uuid, refund_amount_paise bigint, status text, refund_mode text);
create table public.audit_logs(actor_id uuid, actor_email text, action text, entity_type text, entity_id text, metadata jsonb);
create table public.agency_settings(company_name text, legal_name text, gstin text, address_line1 text, billing_email text, support_email text, phone text, bank_account_holder text, bank_name text, account_number text, ifsc_code text, upi_id text);
insert into public.agency_settings(company_name, legal_name) values ('Cenexa', 'Cenexa');
create sequence public.adv_code_seq;
create sequence public.pay_code_seq;
create function public.record_payment_atomic(uuid,uuid,text,bigint,text,date,text,text,text)
returns uuid language plpgsql as $$
declare v_id uuid;
begin
  select id into v_id from public.payments where idempotency_key = $9;
  if found then return v_id; end if;
  insert into public.payments(payment_number,invoice_id,customer_id,business_division,amount_paise,payment_mode,payment_date,reference_note,allocation_type,idempotency_key)
  values ('PAY-' || nextval('public.pay_code_seq'),$1,$2,$3,$4,$5,$6,$7,$8,$9) returning id into v_id;
  if $1 is not null then update public.invoices set paid_paise = paid_paise + $4, balance_paise = balance_paise - $4 where id = $1; end if;
  return v_id;
end $$;

insert into public.customers values ('11111111-1111-1111-1111-111111111111', 'ABC', 'ACTIVE');
insert into public.projects values ('22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', 'Website', 'PRJ-1', 'WEB_DEV', 'IN_PROGRESS', 1000000);
