-- Run after migrations in staging with psql -X -v ON_ERROR_STOP=1 -f.
-- The synthetic accounts, rows and DDL probes are rolled back.
begin;

do $$
declare
  target regclass;
  privilege_name text;
begin
  foreach target in array array['public.favorites'::regclass, 'public.history'::regclass, 'public.snippets'::regclass]
  loop
    if not (select relrowsecurity from pg_class where oid = target) then
      raise exception 'RLS is disabled on %', target;
    end if;
    foreach privilege_name in array array['SELECT', 'INSERT', 'UPDATE', 'DELETE']
    loop
      if not has_table_privilege('authenticated', target, privilege_name) then
        raise exception 'authenticated lost % on %', privilege_name, target;
      end if;
    end loop;
    if has_table_privilege('authenticated', target, 'TRUNCATE, REFERENCES, TRIGGER, MAINTAIN')
      or has_table_privilege('anon', target, 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN') then
      raise exception 'Unexpected account privileges on %', target;
    end if;
  end loop;

  if has_function_privilege('anon', 'public.rls_auto_enable()', 'EXECUTE')
    or has_function_privilege('authenticated', 'public.rls_auto_enable()', 'EXECUTE') then
    raise exception 'The auto-RLS event-trigger function has a public execution grant';
  end if;
  if not exists (
    select from pg_event_trigger
    where evtname = 'ensure_rls'
      and evtfoid = 'public.rls_auto_enable()'::regprocedure
      and evtevent = 'ddl_command_end'
      and evtenabled in ('O', 'A')
  ) then
    raise exception 'The auto-RLS event trigger is missing or disabled';
  end if;
end
$$;

create table public._toolio_acl_create_probe (id int);
create table public._toolio_acl_as_probe as select 1 as id;
select 1 as id into public._toolio_acl_into_probe;

do $$
declare
  target regclass;
begin
  foreach target in array array[
    'public._toolio_acl_create_probe'::regclass,
    'public._toolio_acl_as_probe'::regclass,
    'public._toolio_acl_into_probe'::regclass
  ]
  loop
    if not (select relrowsecurity from pg_class where oid = target) then
      raise exception 'Auto-RLS failed on %', target;
    end if;
    if has_table_privilege('authenticated', target, 'TRUNCATE, REFERENCES, TRIGGER, MAINTAIN') then
      raise exception 'Future public table inherited excess grants on %', target;
    end if;
  end loop;
end
$$;

insert into auth.users (id, email) values
  ('f45664de-ca8d-4cc4-8ce1-577fff3ad440', 'toolio-acl-a@example.invalid'),
  ('54dca2e8-21ae-425c-8080-d3996f9a77ce', 'toolio-acl-b@example.invalid');

set local role authenticated;
set local request.jwt.claims = '{"role":"authenticated","sub":"f45664de-ca8d-4cc4-8ce1-577fff3ad440"}';

insert into public.favorites (tool_id) values ('acl-probe');
insert into public.history (tool_id, used_at) values ('acl-probe', '2000-01-01 UTC');
insert into public.history (tool_id, used_at) values ('acl-probe', '2000-01-02 UTC')
  on conflict (user_id, tool_id) do update set used_at = excluded.used_at;
insert into public.snippets (tool_id, label, value) values ('acl-probe', 'Draft', 'Synthetic fixture');
update public.snippets set label = 'Saved' where tool_id = 'acl-probe';

set local request.jwt.claims = '{"role":"authenticated","sub":"54dca2e8-21ae-425c-8080-d3996f9a77ce"}';

do $$
begin
  if exists (select from public.favorites where tool_id = 'acl-probe')
    or exists (select from public.history where tool_id = 'acl-probe')
    or exists (select from public.snippets where tool_id = 'acl-probe') then
    raise exception 'Second account can read the first account''s data';
  end if;
  update public.snippets set label = 'Unexpected cross-account update'
    where user_id = 'f45664de-ca8d-4cc4-8ce1-577fff3ad440' and tool_id = 'acl-probe';
  if found then
    raise exception 'Second account can update the first account''s snippet';
  end if;
end
$$;

insert into public.favorites (tool_id) values ('acl-probe');
insert into public.history (tool_id) values ('acl-probe');
insert into public.snippets (tool_id, label, value) values ('acl-probe', 'Second account', 'Synthetic fixture');
delete from public.favorites where tool_id = 'acl-probe';
delete from public.history where tool_id = 'acl-probe';
delete from public.snippets where tool_id = 'acl-probe';

do $$
begin
  if exists (select from public.favorites where tool_id = 'acl-probe')
    or exists (select from public.history where tool_id = 'acl-probe')
    or exists (select from public.snippets where tool_id = 'acl-probe') then
    raise exception 'Second account could not delete its own data';
  end if;
end
$$;

set local request.jwt.claims = '{"role":"authenticated","sub":"f45664de-ca8d-4cc4-8ce1-577fff3ad440"}';
do $$
begin
  if (select count(*) from public.favorites where tool_id = 'acl-probe') <> 1
    or (select count(*) from public.history where tool_id = 'acl-probe' and used_at = '2000-01-02 UTC') <> 1
    or (select count(*) from public.snippets where tool_id = 'acl-probe' and label = 'Saved') <> 1 then
    raise exception 'First account could not read its own saved data, or the second account changed it';
  end if;
end
$$;

rollback;
\echo 'Account privileges, ownership policies and automatic RLS verified'
