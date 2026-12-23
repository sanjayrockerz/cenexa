-- Expand customer attribution choices without rewriting any historical value.
-- Referral remains a valid acquisition source; it no longer creates a partner
-- or commission arrangement during customer onboarding.
alter table public.customers
  drop constraint if exists customers_acquisition_source_check;

alter table public.customers
  add constraint customers_acquisition_source_check
  check (
    acquisition_source is null or acquisition_source in (
      'META_ADS', 'INSTAGRAM', 'GOOGLE', 'REFERRAL', 'FACEBOOK', 'WEBSITE', 'OTHER',
      -- Historical values are retained for existing records and reporting.
      'DIRECT', 'COLD_OUTREACH'
    )
  );

notify pgrst, 'reload schema';
