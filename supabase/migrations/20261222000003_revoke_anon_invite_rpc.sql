-- We explicitly revoke anon execute privilege on redeem_household_invitation so only signed-in authenticated users can call it.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke execute on function public.redeem_household_invitation(text) from anon;
  end if;
end $$;
