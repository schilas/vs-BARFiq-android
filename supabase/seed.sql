-- We pre-seed reference dog breeds, allergen groups, Layer 1 nutrients, Layer 2 functional tags, and core USDA ingredients.
insert into public.allergen_groups (id, name_cs, name_en) values
  ('POULTRY', 'Drůbež (kuře, krůta, kachna)', 'Poultry (chicken, turkey, duck)'),
  ('CHICKEN', 'Kuřecí maso', 'Chicken'),
  ('TURKEY', 'Krůtí maso', 'Turkey'),
  ('DUCK', 'Kachní maso', 'Duck'),
  ('BEEF', 'Hovězí a telecí', 'Beef & Veal'),
  ('PORK', 'Vepřové maso', 'Pork'),
  ('LAMB', 'Jehněčí a skopové', 'Lamb & Mutton'),
  ('VENISON', 'Zvěřina', 'Venison & Game'),
  ('RABBIT', 'Králičí maso', 'Rabbit'),
  ('FISH', 'Ryby', 'Fish'),
  ('SHELLFISH', 'Měkkýši a korýši', 'Shellfish & Molluscs'),
  ('DAIRY', 'Mléčné výrobky', 'Dairy'),
  ('EGGS', 'Vejce', 'Eggs'),
  ('GRAINS', 'Obiloviny', 'Grains'),
  ('SOY', 'Sója', 'Soy'),
  ('NIGHTSHADES', 'Lilkovitá zelenina', 'Nightshades')
on conflict (id) do nothing;

insert into public.dog_breeds (id, name_cs, name_en, size_category, typical_adult_weight_min_kg, typical_adult_weight_max_kg, growth_maturity_months, senior_age_years) values
  ('breed-mix-medium', 'Kříženec - střední plemeno (10-25 kg)', 'Crossbreed - Medium (10-25 kg)', 'MEDIUM', 10, 25, 12, 8),
  ('breed-border-collie', 'Border kolie', 'Border Collie', 'MEDIUM', 14, 22, 12, 8),
  ('breed-labrador', 'Labradorský retrívr', 'Labrador Retriever', 'LARGE', 25, 36, 15, 7),
  ('breed-german-shepherd', 'Německý ovčák', 'German Shepherd', 'LARGE', 26, 40, 18, 7),
  ('breed-great-dane', 'Německá doga', 'Great Dane', 'GIANT', 48, 80, 24, 6),
  ('breed-french-bulldog', 'Francouzský buldoček', 'French Bulldog', 'SMALL', 8, 14, 11, 8)
on conflict (id) do nothing;

insert into public.functional_tags (key, name_cs, name_en, recommended_weekly_servings) values
  ('ANTIOXIDANTS', 'Antioxidanty', 'Antioxidants', 3),
  ('PROBIOTICS', 'Probiotika', 'Probiotics', 3),
  ('JOINT_COLLAGEN', 'Kloubní výživa a kolagen', 'Joint Care & Collagen', 3),
  ('SOLUBLE_FIBER', 'Rozpustná vláknina', 'Soluble Fiber', 4),
  ('INSOLUBLE_FIBER', 'Nerozpustná vláknina', 'Insoluble Fiber', 4),
  ('DIGESTIVE_ENZYMES', 'Trávicí enzymy', 'Digestive Enzymes', 2),
  ('OMEGA_MARINE', 'Mořské Omega-3', 'Marine Omega-3', 3)
on conflict (key) do nothing;

insert into public.nutrients (key, nutrient_group, unit, symbol, name_cs, name_en) values
  ('ca_g', 'MINERAL', 'g', 'Ca', 'Vápník', 'Calcium'),
  ('p_g', 'MINERAL', 'g', 'P', 'Fosfor', 'Phosphorus'),
  ('mg_mg', 'MINERAL', 'mg', 'Mg', 'Hořčík', 'Magnesium'),
  ('k_mg', 'MINERAL', 'mg', 'K', 'Draslík', 'Potassium'),
  ('na_mg', 'MINERAL', 'mg', 'Na', 'Sodík', 'Sodium'),
  ('fe_mg', 'MINERAL', 'mg', 'Fe', 'Železo', 'Iron'),
  ('zn_mg', 'MINERAL', 'mg', 'Zn', 'Zinek', 'Zinc'),
  ('cu_mg', 'MINERAL', 'mg', 'Cu', 'Měď', 'Copper'),
  ('mn_mg', 'MINERAL', 'mg', 'Mn', 'Mangan', 'Manganese'),
  ('i_mcg', 'MINERAL', 'mcg', 'I', 'Jód', 'Iodine'),
  ('se_mcg', 'MINERAL', 'mcg', 'Se', 'Selen', 'Selenium'),
  ('vit_a_iu', 'VITAMIN', 'IU', 'Vit A', 'Vitamín A', 'Vitamin A'),
  ('vit_d_iu', 'VITAMIN', 'IU', 'Vit D', 'Vitamín D', 'Vitamin D'),
  ('vit_e_mg', 'VITAMIN', 'mg', 'Vit E', 'Vitamín E', 'Vitamin E'),
  ('vit_k_mcg', 'VITAMIN', 'mcg', 'Vit K', 'Vitamín K', 'Vitamin K'),
  ('vit_b12_mcg', 'VITAMIN', 'mcg', 'Vit B12', 'Vitamín B12', 'Vitamin B12'),
  ('omega_3_mg', 'FATTY_ACID', 'mg', 'Omega-3', 'Omega-3 (EPA/DHA)', 'Omega-3 (EPA/DHA)'),
  ('omega_6_g', 'FATTY_ACID', 'g', 'Omega-6', 'Omega-6 (LA)', 'Omega-6 (LA)')
on conflict (key) do nothing;

insert into public.ingredients (id, name_cs, name_en, category, allergen_groups, usda_fdc_id) values
  ('ing-beef-chuck', 'Hovězí svalovina (plec, 15% tuku)', 'Beef muscle (chuck, 15% fat)', 'MUSCLE_MEAT', array['BEEF'], '174036'),
  ('ing-chicken-breast', 'Kuřecí prsa bez kůže', 'Chicken breast (skinless)', 'MUSCLE_MEAT', array['POULTRY', 'CHICKEN'], '171077'),
  ('ing-beef-liver', 'Hovězí játra', 'Beef liver', 'LIVER', array['BEEF'], '169451'),
  ('ing-sardines-whole', 'Sardinky celé (mořské)', 'Whole sardines (raw)', 'OILY_FISH', array['FISH'], '175139'),
  ('ing-blueberries', 'Borůvky', 'Blueberries', 'FRUIT', '{}', '171711'),
  ('ing-goat-kefir', 'Kefír neslazený', 'Unsweetened kefir', 'DAIRY_FERMENTED', array['DAIRY'], '170903')
on conflict (id) do nothing;
