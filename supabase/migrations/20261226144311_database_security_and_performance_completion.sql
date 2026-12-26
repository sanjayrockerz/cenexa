-- Forward-only security and query-plan repair. No financial rows or snapshots
-- are rewritten. Internal request/sequence tables intentionally remain default-deny.
set local lock_timeout = '5s';
set local statement_timeout = '90s';

alter function public.enforce_audit_immutability() set search_path = pg_catalog, public, pg_temp;
alter function public.generate_service_code() set search_path = pg_catalog, public, pg_temp;
alter function public.generate_project_code() set search_path = pg_catalog, public, pg_temp;
alter function public.generate_worker_code() set search_path = pg_catalog, public, pg_temp;
alter function public.update_website_timestamp() set search_path = pg_catalog, public, pg_temp;

-- Unauthenticated clients must not be able to forge append-only security logs.
-- Server-side logging continues through service_role; admins may log their events.
drop policy if exists "System can record security events" on public.security_events;
create policy "Admins record their security events" on public.security_events
for insert to authenticated
with check ((select public.is_active_admin())
  and (user_id is null or user_id = (select auth.uid())));
revoke insert, update, delete on public.security_events from anon;
revoke update, delete on public.security_events from authenticated;

-- Explicit grants make newly created placement tables independent of a project's
-- default privileges. Row filtering and admin checks remain in their RLS policies.
grant select on public.instagram_reel_placements to anon;
grant select, insert, update, delete on public.instagram_reel_placements to authenticated;
grant all on public.instagram_reel_placements to service_role;

-- Private document replacement requires UPDATE as well as existing SELECT/INSERT.
drop policy if exists "Admins replace managed documents" on storage.objects;
create policy "Admins replace managed documents" on storage.objects
for update to authenticated
using (bucket_id in ('invoice-documents','expense-receipts','payment-proofs',
  'worker-documents','internship-resumes','custom-field-attachments')
  and (select public.is_active_admin()))
with check (bucket_id in ('invoice-documents','expense-receipts','payment-proofs',
  'worker-documents','internship-resumes','custom-field-attachments')
  and (select public.is_active_admin()));

-- Merge overlapping permissive policies without widening role access. PostgreSQL
-- ORs permissive policies; preserve that union separately for USING/WITH CHECK.
-- pg_has_role(...,'USAGE') preserves inherited-role semantics. CASE prevents a
-- policy expression from running for a role to which it did not originally apply.
-- Restrictive policies are left intact. No policies are added to private ledgers.
do $repair_policies$
declare
  v_table record;
  v_policy jsonb;
  v_policies jsonb;
  v_command text;
  v_roles text;
  v_using text;
  v_check text;
  v_expression text;
  v_using_parts text[];
  v_check_parts text[];
begin
  for v_table in
    select distinct schemaname, tablename from pg_policies
    where permissive = 'PERMISSIVE'
      and (schemaname = 'public' or (schemaname = 'storage' and tablename = 'objects'))
    order by schemaname, tablename
  loop
    select jsonb_agg(to_jsonb(p) order by policyname) into v_policies
      from pg_policies p where schemaname=v_table.schemaname
        and tablename=v_table.tablename and permissive='PERMISSIVE';
    for v_policy in select value from jsonb_array_elements(v_policies) loop
      execute format('drop policy %I on %I.%I',v_policy->>'policyname',v_table.schemaname,v_table.tablename);
    end loop;
    foreach v_command in array array['SELECT','INSERT','UPDATE','DELETE'] loop
      v_using_parts := array[]::text[];
      v_check_parts := array[]::text[];
      for v_policy in select value from jsonb_array_elements(v_policies)
        where value->>'cmd' in ('ALL',v_command)
      loop
        if (v_policy->'roles') ? 'public' then
          v_roles := 'true';
        else
          select string_agg(format('pg_catalog.pg_has_role(current_user,%L,%L)',value,'USAGE'),' or ')
            into v_roles from jsonb_array_elements_text(v_policy->'roles');
          v_roles := '(select (' || v_roles || '))';
        end if;
        v_using := coalesce(v_policy->>'qual','true');
        v_check := coalesce(v_policy->>'with_check',v_policy->>'qual','true');
        -- These identity helpers have no row arguments and are stable per statement.
        v_using := regexp_replace(v_using,
          '\m(auth\.(uid|jwt|role)\(\)|(public\.)?(is_active_admin|is_super_admin|current_worker_id)\(\))',
          '(select \1)','g');
        v_check := regexp_replace(v_check,
          '\m(auth\.(uid|jwt|role)\(\)|(public\.)?(is_active_admin|is_super_admin|current_worker_id)\(\))',
          '(select \1)','g');
        v_expression := case when v_roles='true' then '('||v_using||')'
          else format('(case when %s then (%s) else false end)',v_roles,v_using) end;
        if not v_expression = any(v_using_parts) then v_using_parts := array_append(v_using_parts,v_expression); end if;
        v_expression := case when v_roles='true' then '('||v_check||')'
          else format('(case when %s then (%s) else false end)',v_roles,v_check) end;
        if not v_expression = any(v_check_parts) then v_check_parts := array_append(v_check_parts,v_expression); end if;
      end loop;
      if cardinality(v_using_parts)=0 then continue; end if;
      v_expression := format('create policy %I on %I.%I for %s to public',
        'cenexa_'||lower(v_command),v_table.schemaname,v_table.tablename,v_command);
      if v_command <> 'INSERT' then
        v_expression := v_expression || ' using ('||array_to_string(v_using_parts,' or ')||')';
      end if;
      if v_command in ('INSERT','UPDATE') then
        v_expression := v_expression || ' with check ('||array_to_string(v_check_parts,' or ')||')';
      end if;
      execute v_expression;
    end loop;
  end loop;
end;
$repair_policies$;

-- Add only missing, nonpartial covering indexes; existing composite indexes are
-- reused. These support child joins, scoped policies, and foreign-key checks.
do $repair_indexes$
declare v_foreign_key record;
begin
  for v_foreign_key in
    select c.conrelid::regclass as table_ref, c.conname,
      string_agg(format('%I',a.attname),', ' order by k.ordinality) as columns,
      'idx_fk_' || left(t.relname,32) || '_' || left(md5(c.conname),12) as index_name
    from pg_constraint c
    join pg_class t on t.oid=c.conrelid
    join pg_namespace n on n.oid=t.relnamespace
    cross join lateral unnest(c.conkey) with ordinality k(attnum,ordinality)
    join pg_attribute a on a.attrelid=c.conrelid and a.attnum=k.attnum
    where c.contype='f' and n.nspname='public' and not exists (
      select 1 from pg_index i where i.indrelid=c.conrelid and i.indisvalid
        and i.indpred is null and i.indexprs is null
        and (i.indkey::smallint[])[0:cardinality(c.conkey)-1] @> c.conkey
    )
    group by c.oid,c.conrelid,c.conname,t.relname
    order by c.conrelid::regclass::text,c.conname
  loop
    execute format('create index if not exists %I on %s (%s)',
      v_foreign_key.index_name,v_foreign_key.table_ref,v_foreign_key.columns);
  end loop;
end;
$repair_indexes$;

notify pgrst, 'reload schema';
