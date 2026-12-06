-- Customer onboarding: optional email, controlled acquisition source, and
-- atomic customer + referral relationship creation.

alter table public.customers
  alter column email drop not null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.customers'::regclass
      and conname = 'customers_acquisition_source_check'
  ) then
    alter table public.customers
      add constraint customers_acquisition_source_check
      check (acquisition_source is null or acquisition_source in ('DIRECT','REFERRAL','WEBSITE','INSTAGRAM','GOOGLE','COLD_OUTREACH','OTHER'));
  end if;
end $$;

create or replace function public.create_customer_with_referral_atomic(
  p_company_name text,
  p_contact_person text,
  p_phone text,
  p_email text,
  p_billing_address text,
  p_gstin text,
  p_business_divisions text[],
  p_notes text,
  p_acquisition_source text,
  p_referrer_customer_id uuid,
  p_existing_partner_id uuid,
  p_partner_name text,
  p_partner_phone text,
  p_partner_email text,
  p_commission_type text,
  p_commission_value numeric,
  p_policy_type text,
  p_cap_paise bigint,
  p_effective_from date,
  p_effective_to date
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_customer_id uuid;
  v_partner public.referral_partners%rowtype;
  v_partner_id uuid;
  v_division text;
begin
  if not public.is_active_admin() then raise exception 'Administrator access required'; end if;
  if nullif(btrim(p_company_name), '') is null then raise exception 'Company name is required'; end if;
  if nullif(btrim(p_contact_person), '') is null then raise exception 'Contact person is required'; end if;
  if nullif(btrim(p_phone), '') is null then raise exception 'Phone number is required'; end if;
  if nullif(btrim(p_billing_address), '') is null then raise exception 'Billing address is required'; end if;
  if p_business_divisions is null or cardinality(p_business_divisions) = 0 then raise exception 'At least one business division is required'; end if;
  if p_acquisition_source = 'REFERRAL' and p_existing_partner_id is null and nullif(btrim(p_partner_name), '') is null then
    raise exception 'Referral partner details are required';
  end if;
  if p_commission_type not in ('PERCENTAGE','FLAT') then raise exception 'Invalid commission type'; end if;
  if p_commission_value is null or p_commission_value <= 0 then raise exception 'Commission value must be greater than zero'; end if;
  if p_commission_type = 'PERCENTAGE' and p_commission_value > 100 then raise exception 'Percentage commission cannot exceed 100%%'; end if;
  if p_policy_type not in ('FIRST_ORDER','RECURRING','CAPPED') then raise exception 'Invalid commission policy'; end if;
  if p_policy_type = 'CAPPED' and (p_cap_paise is null or p_cap_paise <= 0) then raise exception 'A positive commission cap is required'; end if;
  if p_effective_from is not null and p_effective_to is not null and p_effective_to < p_effective_from then raise exception 'Referral validity period is invalid'; end if;

  if exists (select 1 from public.customers where lower(company_name) = lower(btrim(p_company_name)) and status <> 'ARCHIVED') then
    raise exception 'A customer with this company name already exists';
  end if;
  if nullif(btrim(p_email), '') is not null and exists (
    select 1 from public.customers where lower(email) = lower(btrim(p_email)) and status <> 'ARCHIVED'
  ) then
    raise exception 'A customer with this email already exists';
  end if;

  v_division := p_business_divisions[1];
  insert into public.customers(
    company_name, contact_person, phone, email, billing_address, gstin,
    business_division, status, notes, acquisition_source
  ) values (
    btrim(p_company_name), btrim(p_contact_person), btrim(p_phone), nullif(lower(btrim(p_email)), ''),
    btrim(p_billing_address), nullif(btrim(p_gstin), ''), v_division::business_division_code,
    'ACTIVE', nullif(btrim(p_notes), ''), nullif(btrim(p_acquisition_source), '')
  ) returning id into v_customer_id;

  insert into public.customer_business_divisions(customer_id, division_code)
  select v_customer_id, value::business_division_code from unnest(p_business_divisions) value;

  if p_acquisition_source = 'REFERRAL' then
    if p_existing_partner_id is not null then
      select * into v_partner from public.referral_partners where id = p_existing_partner_id for update;
      if not found then raise exception 'Selected referral partner not found'; end if;
      if v_partner.referred_customer_id is not null then raise exception 'Selected referral partner is already associated with a customer'; end if;
      if exists (select 1 from public.referral_commissions where partner_id = v_partner.id) then raise exception 'Referral partner has historical commissions and cannot be reassigned'; end if;
      update public.referral_partners set
        referred_customer_id = v_customer_id,
        referred_customer_name = btrim(p_company_name),
        referrer_customer_id = coalesce(p_referrer_customer_id, referrer_customer_id),
        policy_type = p_policy_type,
        commission_type = p_commission_type,
        commission_value = p_commission_value,
        cap_paise = case when p_policy_type = 'CAPPED' then p_cap_paise else null end,
        effective_from = p_effective_from,
        effective_to = p_effective_to
      where id = v_partner.id;
    else
      insert into public.referral_partners(
        partner_code, partner_name, contact_phone, contact_email,
        referrer_customer_id, referred_customer_id, referred_customer_name,
        commission_type, commission_value, policy_type, cap_paise,
        effective_from, effective_to, status
      ) values (
        'REF-' || lpad(nextval('public.ref_partner_seq')::text, 6, '0'), btrim(p_partner_name),
        nullif(btrim(p_partner_phone), ''), nullif(btrim(p_partner_email), ''),
        p_referrer_customer_id, v_customer_id, btrim(p_company_name),
        p_commission_type, p_commission_value, p_policy_type,
        case when p_policy_type = 'CAPPED' then p_cap_paise else null end,
        p_effective_from, p_effective_to, 'ACTIVE'
      ) returning id into v_partner_id;
    end if;
  end if;

  return v_customer_id;
end;
$$;

