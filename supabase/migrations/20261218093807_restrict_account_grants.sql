-- Keep the authenticated role's row-level CRUD grants and ownership policies.
revoke truncate, references, trigger, maintain
  on table public.favorites, public.history, public.snippets
  from authenticated;

-- Prevent the migration owner from granting the same table privileges to
-- authenticated by default on future public tables.
alter default privileges for role postgres in schema public
  revoke truncate, references, trigger, maintain on tables from authenticated;

-- Supabase installs this function on projects with the automatic RLS event
-- trigger. Narrow its ACL without replacing the function or its trigger.
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end
$$;
