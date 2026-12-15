-- Local disposable RLS regression only. All schema and fixture writes roll back.
\set ON_ERROR_STOP on
BEGIN;
DO $$ BEGIN
  IF current_database() NOT IN ('cenexa_p1_fresh', 'cenexa_p1') THEN
    RAISE EXCEPTION 'Refusing worker visibility test outside a disposable local Cenexa database';
  END IF;
END $$;

\i supabase/migrations/20261214143607_worker_assignment_visibility_and_retire_legacy_access.sql

INSERT INTO auth.users(id, email) VALUES
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1','worker-one@example.invalid'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2','worker-two@example.invalid');
INSERT INTO public.workers(id, full_name, phone, email, joining_date, designation, engagement_type, status) VALUES
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1','Worker One','0000000001','worker-one@example.invalid',current_date,'Developer','FULL_TIME','ACTIVE'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2','Worker Two','0000000002','worker-two@example.invalid',current_date,'Designer','FULL_TIME','ACTIVE');
INSERT INTO public.worker_accounts(worker_id, auth_user_id, worker_code, email, status) VALUES
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1','WRK-RLS-1','worker-one@example.invalid','ACTIVE'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2','WRK-RLS-2','worker-two@example.invalid','ACTIVE');
INSERT INTO public.customers(id, company_name, contact_person, phone, billing_address, business_division) VALUES
  ('cccccccc-cccc-4ccc-8ccc-ccccccccccc1','Worker RLS Fixture','Fixture Contact','0000000000','Local test address','WEB_DEV');
INSERT INTO public.projects(id, name, customer_id, business_division, start_date, expected_completion_date, status) VALUES
  ('dddddddd-dddd-4ddd-8ddd-ddddddddddd1','Worker One Project','cccccccc-cccc-4ccc-8ccc-ccccccccccc1','WEB_DEV',current_date,current_date + 30,'PLANNED'),
  ('dddddddd-dddd-4ddd-8ddd-ddddddddddd2','Worker Two Project','cccccccc-cccc-4ccc-8ccc-ccccccccccc1','WEB_DEV',current_date,current_date + 30,'PLANNED');
INSERT INTO public.project_assignments(project_id, worker_id, role) VALUES
  ('dddddddd-dddd-4ddd-8ddd-ddddddddddd1','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1','Developer'),
  ('dddddddd-dddd-4ddd-8ddd-ddddddddddd2','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2','Designer');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',true);
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.project_assignments WHERE project_id='dddddddd-dddd-4ddd-8ddd-ddddddddddd1') THEN
    RAISE EXCEPTION 'Worker one cannot read their assigned project';
  END IF;
  IF EXISTS (SELECT 1 FROM public.project_assignments WHERE project_id='dddddddd-dddd-4ddd-8ddd-ddddddddddd2') THEN
    RAISE EXCEPTION 'Worker one can read worker two assignment';
  END IF;
END $$;

SELECT set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2',true);
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.project_assignments WHERE project_id='dddddddd-dddd-4ddd-8ddd-ddddddddddd2') THEN
    RAISE EXCEPTION 'Worker two cannot read their assigned project';
  END IF;
  IF EXISTS (SELECT 1 FROM public.project_assignments WHERE project_id='dddddddd-dddd-4ddd-8ddd-ddddddddddd1') THEN
    RAISE EXCEPTION 'Worker two can read worker one assignment';
  END IF;
END $$;

RESET ROLE;
ROLLBACK;
