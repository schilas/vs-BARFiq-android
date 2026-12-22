-- We close all cloud authorization, governance, audit-trail, invite-redemption, and consent-parity gaps
-- identified in the 2026-12-22 security audit (SEC-1, SEC-2, SEC-3, SEC-5, SEC-7, SEC-8).
-- Source: https://supabase.com/docs/guides/database/postgres/row-level-security

-- ============================================================================
-- 1. SEC-1: LOCK COMMUNITY PRODUCT GOVERNANCE COLUMNS AGAINST SELF-VERIFICATION
-- ============================================================================
-- Only system admins or our internal verification triggers may change trust status, vote count,
-- admin verifier, or duplicate-merge links on catalog_items.

create or replace function public.handle_community_verification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_creator_id uuid;
  v_vote_count integer;
begin
  select created_by_user_id into v_creator_id
  from public.catalog_items
  where id = new.catalog_item_id;

  if v_creator_id = new.user_id and new.is_admin_approval = false then
    raise exception 'Product creator cannot self-verify their own submission';
  end if;

  select count(distinct user_id) into v_vote_count
  from public.community_verifications
  where catalog_item_id = new.catalog_item_id
    and user_id <> v_creator_id;

  -- We raise a temporary internal pass for this single transaction so our own governance guard lets this update through.
  perform set_config('barfiq.internal_verification', 'on', true);

  update public.catalog_items
  set confirmation_count = v_vote_count,
      verification_status = case
        when new.is_admin_approval = true or v_vote_count >= 3 then 'VERIFIED'
        else verification_status
      end,
      verified_by_admin_user_id = case
        when new.is_admin_approval = true then new.user_id
        else verified_by_admin_user_id
      end,
      updated_at = now()
  where id = new.catalog_item_id;

  return new;
end;
$$;

create or replace function private.guard_catalog_item_governance()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_system_admin()
     and current_setting('barfiq.internal_verification', true) is distinct from 'on' then
    if new.verification_status is distinct from old.verification_status
       or new.confirmation_count is distinct from old.confirmation_count
       or new.verified_by_admin_user_id is distinct from old.verified_by_admin_user_id
       or new.merged_into_catalog_item_id is distinct from old.merged_into_catalog_item_id then
      raise exception 'Only system admins or verification triggers may alter verification state';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function private.guard_catalog_item_governance() from public;

drop trigger if exists trg_catalog_items_governance_guard on public.catalog_items;
create trigger trg_catalog_items_governance_guard
  before update on public.catalog_items
  for each row execute function private.guard_catalog_item_governance();

-- ============================================================================
-- 2. SEC-3: RESET VERIFICATION ON NON-ADMIN COMPOSITION UPDATES
-- ============================================================================
-- Whenever a product author publishes a newer label version (v2+), we reset verification to PENDING_REVIEW
-- so unreviewed allergen or nutrient changes cannot ride on an older VERIFIED badge.

create or replace function private.reset_catalog_verification_on_new_composition()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.version_number > 1 and not private.is_system_admin() then
    perform set_config('barfiq.internal_verification', 'on', true);
    update public.catalog_items
    set verification_status = 'PENDING_REVIEW',
        confirmation_count = 0,
        verified_by_admin_user_id = null,
        updated_at = now()
    where id = new.catalog_item_id;
  end if;
  return new;
end;
$$;

revoke all on function private.reset_catalog_verification_on_new_composition() from public;

drop trigger if exists trg_prod_comp_reset_verification on public.product_composition_versions;
create trigger trg_prod_comp_reset_verification
  after insert on public.product_composition_versions
  for each row execute function private.reset_catalog_verification_on_new_composition();

-- ============================================================================
-- 3. SEC-7: PREVENT SNAPSHOT CASCADE DELETION & ATTRIBUTION SPOOFING
-- ============================================================================
-- We switch feeding_snapshots.feeding_event_id to ON DELETE RESTRICT so deleting a feeding event can never
-- silently erase its immutable nutrition receipt, and we bind stock deductions to the signed-in caller.

do $$
declare
  v_conname text;
begin
  for v_conname in
    select conname
    from pg_constraint
    where conrelid = 'public.feeding_snapshots'::regclass
      and contype = 'f'
      and confrelid = 'public.feeding_events'::regclass
  loop
    execute format('alter table public.feeding_snapshots drop constraint %I', v_conname);
  end loop;
end $$;

alter table public.feeding_snapshots
  add constraint feeding_snapshots_feeding_event_id_fkey
    foreign key (feeding_event_id) references public.feeding_events(id) on delete restrict;

create or replace function public.apply_feeding_with_stock_deduction(
  p_household_id uuid,
  p_stock_lot_id uuid,
  p_idempotency_key text,
  p_deduct_grams numeric,
  p_deduct_portions integer,
  p_feeding_event_id uuid,
  p_user_id uuid
)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_inserted_id uuid;
  v_caller_uid uuid;
  v_actor_id uuid;
begin
  v_caller_uid := (select auth.uid());
  if v_caller_uid is not null and p_user_id is distinct from v_caller_uid then
    raise exception 'Cannot attribute stock deduction to another user';
  end if;
  v_actor_id := coalesce(v_caller_uid, p_user_id);

  insert into public.stock_transactions (
    household_id,
    stock_lot_id,
    idempotency_key,
    transaction_type,
    delta_grams,
    delta_portions,
    feeding_event_id,
    created_by_user_id
  )
  values (
    p_household_id,
    p_stock_lot_id,
    p_idempotency_key,
    'FEEDING_DEDUCT',
    -abs(p_deduct_grams),
    -abs(p_deduct_portions),
    p_feeding_event_id,
    v_actor_id
  )
  on conflict (idempotency_key) do nothing
  returning id into v_inserted_id;

  if v_inserted_id is null then
    return false;
  end if;

  update public.stock_lots
  set remaining_grams = greatest(0, remaining_grams - abs(p_deduct_grams)),
      remaining_portions = greatest(0, remaining_portions - abs(p_deduct_portions)),
      version = version + 1,
      updated_at = now()
  where id = p_stock_lot_id
    and household_id = p_household_id;

  return true;
end;
$$;

-- ============================================================================
-- 4. SEC-5: EXPIRING INVITATIONS & SERVER-SIDE EMAIL-BOUND REDEMPTION RPC
-- ============================================================================

alter table public.invitations
  add column if not exists expires_at timestamptz not null default (now() + interval '7 days');

create or replace function public.redeem_household_invitation(p_invite_code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid;
  v_email text;
  v_inv public.invitations%rowtype;
  v_member_id uuid;
begin
  v_uid := (select auth.uid());
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select lower(email) into v_email from public.users where id = v_uid;
  if v_email is null then
    raise exception 'User profile not found';
  end if;

  select * into v_inv
  from public.invitations
  where invite_code = upper(trim(p_invite_code))
  for update;

  if not found or v_inv.status <> 'PENDING' then
    raise exception 'Invalid or already used invitation code';
  end if;

  if v_inv.expires_at <= now() then
    update public.invitations set status = 'EXPIRED' where id = v_inv.id;
    raise exception 'Invitation has expired';
  end if;

  if lower(trim(v_inv.invited_email)) <> v_email then
    raise exception 'Invitation email does not match signed-in user';
  end if;

  insert into public.household_members (household_id, user_id, role)
  values (v_inv.household_id, v_uid, v_inv.role)
  on conflict (household_id, user_id) do update set role = public.household_members.role
  returning id into v_member_id;

  update public.invitations set status = 'ACCEPTED' where id = v_inv.id;
  return v_member_id;
end;
$$;

revoke all on function public.redeem_household_invitation(text) from public;

-- ============================================================================
-- 5. RLS POLICY HARDENING (SEC-2, SEC-3, SEC-7, SEC-8)
-- ============================================================================

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    grant execute on function public.redeem_household_invitation(text) to authenticated;
  end if;

  if exists (select 1 from pg_roles where rolname = 'authenticated')
     and exists (
       select 1
       from pg_proc p
       join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'auth' and p.proname = 'uid'
     ) then

    -- SEC-2: Split household_members management so ADMIN can only manage MEMBER rows and never promote to OWNER.
    drop policy if exists "members_manage_owner_admin" on public.household_members;
    drop policy if exists "members_manage_owner" on public.household_members;
    drop policy if exists "members_insert_initial_owner" on public.household_members;
    drop policy if exists "members_manage_admin_members_only" on public.household_members;

    create policy "members_insert_initial_owner" on public.household_members for insert to authenticated
      with check (
        user_id = (select auth.uid())
        and role = 'OWNER'
        and exists (
          select 1 from public.households h
          where h.id = household_id and h.created_by_user_id = (select auth.uid())
        )
      );

    create policy "members_manage_owner" on public.household_members for all to authenticated
      using (private.is_household_member(household_id, array['OWNER']))
      with check (private.is_household_member(household_id, array['OWNER']));

    create policy "members_manage_admin_members_only" on public.household_members for all to authenticated
      using (private.is_household_member(household_id, array['ADMIN']) and role = 'MEMBER')
      with check (private.is_household_member(household_id, array['ADMIN']) and role = 'MEMBER');

    -- SEC-3: Restrict product_composition_versions inserts to the parent product creator or system admin.
    drop policy if exists "prod_comp_insert_auth" on public.product_composition_versions;
    create policy "prod_comp_insert_auth" on public.product_composition_versions for insert to authenticated
      with check (
        (select auth.uid()) = created_by_user_id
        and exists (
          select 1 from public.catalog_items ci
          where ci.id = catalog_item_id
            and (ci.created_by_user_id = (select auth.uid()) or private.is_system_admin())
        )
      );

    -- SEC-7: Remove DELETE on feeding_events and bind logged_by_user_id to auth.uid().
    drop policy if exists "feeding_events_household_access" on public.feeding_events;
    drop policy if exists "feeding_events_select_member" on public.feeding_events;
    drop policy if exists "feeding_events_insert_own" on public.feeding_events;
    drop policy if exists "feeding_events_update_own" on public.feeding_events;

    create policy "feeding_events_select_member" on public.feeding_events for select to authenticated
      using (private.is_household_member(household_id));

    create policy "feeding_events_insert_own" on public.feeding_events for insert to authenticated
      with check (
        private.is_household_member(household_id)
        and private.has_accepted_legal_consent()
        and logged_by_user_id = (select auth.uid())
      );

    create policy "feeding_events_update_own" on public.feeding_events for update to authenticated
      using (
        private.is_household_member(household_id)
        and logged_by_user_id = (select auth.uid())
      )
      with check (
        private.is_household_member(household_id)
        and private.has_accepted_legal_consent()
        and logged_by_user_id = (select auth.uid())
      );

    -- SEC-8: Complete legal consent RLS parity on planned_meals and storage_locations.
    drop policy if exists "planned_meals_household_access" on public.planned_meals;
    create policy "planned_meals_household_access" on public.planned_meals for all to authenticated
      using (
        exists (
          select 1 from public.meal_plans mp
          where mp.id = meal_plan_id and private.is_household_member(mp.household_id)
        )
      )
      with check (
        private.has_accepted_legal_consent()
        and exists (
          select 1 from public.meal_plans mp
          where mp.id = meal_plan_id and private.is_household_member(mp.household_id)
        )
      );

    drop policy if exists "storage_locations_household_access" on public.storage_locations;
    create policy "storage_locations_household_access" on public.storage_locations for all to authenticated
      using (private.is_household_member(household_id))
      with check (private.is_household_member(household_id) and private.has_accepted_legal_consent());
  end if;
end $$;
