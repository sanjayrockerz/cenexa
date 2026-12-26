-- Keep invoice and company-setting address fields aligned with the Madhavaram
-- headquarters so invoice templates do not append stale Bengaluru details.
alter table public.agency_settings
  alter column address_line1 set default 'No. 24/25, Anna Street, Madhavaram',
  alter column address_city set default 'Chennai',
  alter column address_state set default 'Tamil Nadu',
  alter column address_pincode set default '600060',
  alter column address_country set default 'India';

update public.agency_settings
set address_line1 = 'No. 24/25, Anna Street, Madhavaram',
    address_city = 'Chennai',
    address_state = 'Tamil Nadu',
    address_pincode = '600060',
    address_country = 'India',
    updated_at = timezone('utc', now())
where id = '00000000-0000-0000-0000-000000000001';
