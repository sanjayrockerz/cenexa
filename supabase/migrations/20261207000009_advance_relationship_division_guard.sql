-- Validate that a customer's advance is attached only to commercial records and
-- business divisions that belong to that customer. This does not alter rows.

alter table public.advance_orders
  add column if not exists project_id uuid references public.projects(id) on delete set null,
  add column if not exists agreement_id uuid references public.commercial_agreements(id) on delete set null;

create index if not exists advance_orders_project_id_idx on public.advance_orders(project_id);
create index if not exists advance_orders_agreement_id_idx on public.advance_orders(agreement_id);

create or replace function public.validate_advance_order_relationships()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_division_count integer;
  v_customer_division text;
  v_project_customer uuid;
  v_project_division text;
  v_agreement_customer uuid;
  v_agreement_division text;
  v_agreement_project uuid;
begin
  if not public.is_authorized_financial_caller() then
    raise exception 'Financial administrator access required';
  end if;

  select count(*) into v_division_count
  from public.customer_business_divisions
  where customer_id = new.customer_id;

  if v_division_count > 0 then
    if not exists (
      select 1 from public.customer_business_divisions
      where customer_id = new.customer_id and division_code::text = new.business_division::text
    ) then
      raise exception 'Advance division is not enabled for the selected customer';
    end if;
  else
    select business_division::text into v_customer_division
    from public.customers where id = new.customer_id;
    if v_customer_division is null then raise exception 'Selected advance customer does not exist'; end if;
    if v_customer_division <> 'COMBINED' and v_customer_division <> new.business_division::text then
      raise exception 'Advance division does not match the selected customer';
    end if;
  end if;

  if new.project_id is not null then
    select customer_id, business_division::text into v_project_customer, v_project_division
    from public.projects where id = new.project_id;
    if not found then raise exception 'Linked project does not exist'; end if;
    if v_project_customer <> new.customer_id then raise exception 'Linked project belongs to another customer'; end if;
    if v_project_division <> new.business_division::text then raise exception 'Advance division does not match the linked project'; end if;
  end if;

  if new.agreement_id is not null then
    select customer_id, business_division::text, project_id
      into v_agreement_customer, v_agreement_division, v_agreement_project
    from public.commercial_agreements where id = new.agreement_id;
    if not found then raise exception 'Linked agreement does not exist'; end if;
    if v_agreement_customer <> new.customer_id then raise exception 'Linked agreement belongs to another customer'; end if;
    if v_agreement_division <> new.business_division::text then raise exception 'Advance division does not match the linked agreement'; end if;
    if new.project_id is not null and v_agreement_project is not null and v_agreement_project <> new.project_id then
      raise exception 'Linked project does not match the selected agreement';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.validate_advance_order_relationships() from public, anon;
grant execute on function public.validate_advance_order_relationships() to authenticated;

drop trigger if exists advance_orders_relationship_division_guard on public.advance_orders;
create trigger advance_orders_relationship_division_guard
before insert or update of customer_id, project_id, agreement_id, business_division
on public.advance_orders
for each row execute function public.validate_advance_order_relationships();
