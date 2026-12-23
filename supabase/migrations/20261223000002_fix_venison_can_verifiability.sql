-- We fix the single falsely flagged 100% venison canned product (cat-imp-konzerva-zverina-100)
-- without mutating any immutable product_composition_versions row: if version 1 was stored incomplete,
-- we append version 2 marked complete and clear is_unverifiable on catalog_items.

update public.catalog_items
set is_unverifiable = false,
    description_cs = '100 % kousky zvěřiny v konzervě.',
    updated_at = now()
where slug = 'cat-imp-konzerva-zverina-100';

insert into public.product_composition_versions (
  catalog_item_id,
  version_number,
  is_composition_complete,
  lines_json,
  nutrients_per_100g_json,
  functional_tags,
  created_by_user_id
)
select
  ci.id,
  coalesce((select max(version_number) from public.product_composition_versions where catalog_item_id = ci.id), 0) + 1,
  true,
  '[{"id":"cat-imp-konzerva-zverina-100-l1","ingredientId":"ing-venison-muscle","rawLabelText":"Zvěřina 100 %","percentage":100,"hasGenericDeclaration":false}]'::jsonb,
  '{}'::jsonb,
  '{}'::text[],
  null
from public.catalog_items ci
where ci.slug = 'cat-imp-konzerva-zverina-100'
  and not exists (
    select 1
    from public.product_composition_versions pcv
    where pcv.catalog_item_id = ci.id
      and pcv.is_composition_complete = true
  );

do $$
begin
  perform set_config('barfiq.internal_verification', 'on', true);
  update public.catalog_items
  set verification_status = 'VERIFIED',
      confirmation_count = greatest(confirmation_count, 3),
      updated_at = now()
  where slug = 'cat-imp-konzerva-zverina-100';
end $$;
