-- Persist the company payment destination supplied by the business for new documents.
-- Existing invoice and receipt snapshots remain unchanged.
alter table public.agency_settings
  add column if not exists bank_branch text,
  add column if not exists gpay_number text;

update public.agency_settings
   set bank_account_holder = 'CENEXA SYSTEMS',
       bank_name = 'IDFC FIRST Bank',
       account_number = '89253064340',
       ifsc_code = 'IDFB0080132',
       bank_branch = 'Perambur',
       gpay_number = '8925306434',
       phone = '+91 99949 81576',
       updated_at = timezone('utc', now())
 where id = '00000000-0000-0000-0000-000000000001';

notify pgrst, 'reload schema';
