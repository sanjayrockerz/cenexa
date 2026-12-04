-- Part 1 (P1.2): Per-line discount support on invoice_items
alter table public.invoice_items
  add column if not exists discount_type text check (discount_type in ('NONE', 'FLAT_RUPEE', 'PERCENTAGE')) default 'NONE',
  add column if not exists discount_value numeric default 0,
  add column if not exists discount_paise bigint not null default 0;
