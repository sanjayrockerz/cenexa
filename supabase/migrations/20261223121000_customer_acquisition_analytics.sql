create or replace function public.get_customer_acquisition_analytics(
  p_division text default 'COMBINED',
  p_from date default null,
  p_to date default null
)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_result jsonb;
begin
  if not public.is_active_admin() then raise exception 'Administrator access required'; end if;
  if p_division not in ('COMBINED', 'WEB_DEV', 'DIGITAL_MKT') then raise exception 'Invalid business division'; end if;
  if p_from is not null and p_to is not null and p_to < p_from then raise exception 'Invalid date range'; end if;

  with cohort as materialized (
    select c.id, coalesce(nullif(c.acquisition_source, ''), 'UNATTRIBUTED') as source, c.created_at
    from public.customers c
    where (p_from is null or c.created_at >= (p_from::timestamp at time zone 'Asia/Kolkata'))
      and (p_to is null or c.created_at < ((p_to + 1)::timestamp at time zone 'Asia/Kolkata'))
      and (p_division = 'COMBINED' or c.business_division::text = p_division or exists (
        select 1 from public.customer_business_divisions cbd
        where cbd.customer_id = c.id and cbd.division_code::text = p_division
      ))
  ),
  channel_stats as (
    select co.source,
      count(distinct co.id) as customer_count,
      coalesce(sum(inv.invoice_value), 0)::bigint as invoice_value_paise,
      coalesce(sum(pay.collections), 0)::bigint as collections_paise,
      coalesce(sum(inv.outstanding), 0)::bigint as outstanding_paise
    from cohort co
    left join lateral (
      select sum(i.total_paise) as invoice_value, sum(i.balance_paise) as outstanding
      from public.invoices i where i.customer_id = co.id and i.status not in ('DRAFT', 'CANCELLED')
    ) inv on true
    left join lateral (
      select sum(p.amount_paise) as collections
      from public.payments p where p.customer_id = co.id
    ) pay on true
    group by co.source
  ),
  months as (
    select to_char(date_trunc('month', co.created_at at time zone 'Asia/Kolkata'), 'YYYY-MM') as month,
      co.source, count(distinct co.id) as customer_count
    from cohort co group by 1, 2
  )
  select jsonb_build_object(
    'total_customers', (select count(distinct id) from cohort),
    'channels', coalesce((select jsonb_agg(jsonb_build_object(
      'source', source, 'customer_count', customer_count,
      'invoice_value_paise', invoice_value_paise,
      'collections_paise', collections_paise,
      'outstanding_paise', outstanding_paise
    ) order by customer_count desc, source) from channel_stats), '[]'::jsonb),
    'monthly', coalesce((select jsonb_agg(jsonb_build_object(
      'month', month, 'source', source, 'customer_count', customer_count
    ) order by month, source) from months), '[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$$;

revoke all on function public.get_customer_acquisition_analytics(text, date, date) from public, anon, authenticated;
grant execute on function public.get_customer_acquisition_analytics(text, date, date) to authenticated;
