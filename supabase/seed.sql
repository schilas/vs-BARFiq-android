-- Generated idempotent BARFiq reference catalog seed (USDA staples + Papa Don / RAK-Brno / Paex import).
-- Safe to run repeatedly: every table upserts by canonical primary key or slug with zero duplicates.

-- 1. Allergen groups
insert into public.allergen_groups (id, name_cs, name_en) values
  ('POULTRY', 'Drůbež (kuře, krůta, kachna)', 'Poultry (chicken, turkey, duck)'),
  ('CHICKEN', 'Kuřecí maso', 'Chicken'),
  ('TURKEY', 'Krůtí maso', 'Turkey'),
  ('DUCK', 'Kachní maso', 'Duck'),
  ('OSTRICH', 'Pštrosí maso', 'Ostrich'),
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
on conflict (id) do update set name_cs = excluded.name_cs, name_en = excluded.name_en;

-- 2. Dog breeds
insert into public.dog_breeds (id, name_cs, name_en, size_category, typical_adult_weight_min_kg, typical_adult_weight_max_kg, growth_maturity_months, senior_age_years, predispositions_cs, predispositions_en) values
  ('breed-mix-toy', 'Kříženec - toy plemeno (do 5 kg)', 'Crossbreed - Toy (under 5 kg)', 'TOY', 2, 5, 10, 10, array['Vyšší energetický výdej na kg hmotnosti']::text[], array['Higher energy expenditure per kg body weight']::text[]),
  ('breed-mix-small', 'Kříženec - malé plemeno (5-10 kg)', 'Crossbreed - Small (5-10 kg)', 'SMALL', 5, 10, 10, 9, array['Sklon k zubnímu kameni']::text[], array['Dental tartar tendency']::text[]),
  ('breed-mix-medium', 'Kříženec - střední plemeno (10-25 kg)', 'Crossbreed - Medium (10-25 kg)', 'MEDIUM', 10, 25, 12, 8, array['Vyvážená růstová křivka']::text[], array['Balanced growth curve']::text[]),
  ('breed-mix-large', 'Kříženec - velké plemeno (25-45 kg)', 'Crossbreed - Large (25-45 kg)', 'LARGE', 25, 45, 16, 7, array['Citlivost na poměr Ca:P v růstu', 'Podpora kloubů']::text[], array['Sensitive to Ca:P ratio during growth', 'Joint care focus']::text[]),
  ('breed-mix-giant', 'Kříženec - obří plemeno (nad 45 kg)', 'Crossbreed - Giant (over 45 kg)', 'GIANT', 45, 75, 22, 6, array['Přísné hlídání vápníku a energie v růstu', 'Podpora kloubů a chrupavek']::text[], array['Strict calcium and energy control during growth', 'Joint and cartilage support']::text[]),
  ('breed-chihuahua', 'Čivava', 'Chihuahua', 'TOY', 1.5, 3.5, 9, 10, array['Riziko hypoglykémie u štěňat', 'Častější menší porce']::text[], array['Puppy hypoglycemia sensitivity', 'Frequent smaller meals']::text[]),
  ('breed-yorkshire-terrier', 'Jorkšírský teriér', 'Yorkshire Terrier', 'TOY', 2, 3.5, 10, 10, array['Citlivé trávení', 'Péče o srst a kůži']::text[], array['Sensitive digestion', 'Coat and skin support']::text[]),
  ('breed-pomeranian', 'Pomeranian', 'Pomeranian', 'TOY', 1.8, 3.5, 10, 10, array['Podpora hustoty srsti (omega-3, zinek)']::text[], array['Coat density support (omega-3, zinc)']::text[]),
  ('breed-maltese', 'Maltézský psík', 'Maltese', 'TOY', 2.5, 4, 10, 10, array['Citlivost na potravinové alergeny']::text[], array['Food allergen sensitivity']::text[]),
  ('breed-dachshund', 'Jezevčík', 'Dachshund', 'SMALL', 4.5, 10, 10, 9, array['Kontrola hmotnosti kvůli páteři', 'Kloubní výživa']::text[], array['Weight control for spine health', 'Joint nutrition']::text[]),
  ('breed-french-bulldog', 'Francouzský buldoček', 'French Bulldog', 'SMALL', 8, 14, 11, 8, array['Vysoký výskyt potravinových alergií', 'Citlivé trávení a probiotika']::text[], array['Higher food allergy prevalence', 'Digestive and probiotic support']::text[]),
  ('breed-jack-russell', 'Jack Russell teriér', 'Jack Russell Terrier', 'SMALL', 5, 8, 10, 9, array['Vysoká aktivita a energetická potřeba']::text[], array['High activity and energy demand']::text[]),
  ('breed-cavalier', 'Kavalír King Charles španěl', 'Cavalier King Charles Spaniel', 'SMALL', 5.5, 8.5, 10, 8, array['Podpora srdce (taurin, omega-3)', 'Kontrola hmotnosti']::text[], array['Cardiac support (taurine, omega-3)', 'Weight management']::text[]),
  ('breed-miniature-schnauzer', 'Malý knírač', 'Miniature Schnauzer', 'SMALL', 5.5, 8.5, 10, 9, array['Citlivost na vysoký obsah tuku (slinivka)']::text[], array['Sensitivity to high dietary fat (pancreas)']::text[]),
  ('breed-pug', 'Mops', 'Pug', 'SMALL', 6.5, 9, 10, 8, array['Sklon k nadváze', 'Péče o kůži']::text[], array['Weight gain tendency', 'Skin support']::text[]),
  ('breed-corgi', 'Welsh Corgi Pembroke', 'Pembroke Welsh Corgi', 'SMALL', 9, 13.5, 12, 8, array['Kontrola hmotnosti', 'Podpora kloubů a zad']::text[], array['Weight control', 'Spine and joint support']::text[]),
  ('breed-border-collie', 'Border kolie', 'Border Collie', 'MEDIUM', 14, 22, 12, 8, array['Vysoká pracovní a sportovní zátěž', 'Podpora kloubů a regenerace']::text[], array['High sport and working demand', 'Joint and recovery support']::text[]),
  ('breed-australian-shepherd', 'Australský ovčák', 'Australian Shepherd', 'MEDIUM', 18, 29, 14, 8, array['Sportovní zátěž', 'Antioxidanty a kloubní výživa']::text[], array['Active sporting profile', 'Antioxidants and joint care']::text[]),
  ('breed-beagle', 'Bígl', 'Beagle', 'MEDIUM', 10, 16, 12, 8, array['Silný apetit a sklon k nadváze']::text[], array['Strong appetite and weight gain tendency']::text[]),
  ('breed-staffordshire-bull-terrier', 'Stafordšírský bulteriér', 'Staffordshire Bull Terrier', 'MEDIUM', 12, 18, 12, 8, array['Citlivost kůže a potravinové alergie', 'Svalová kondice']::text[], array['Skin sensitivity and food allergies', 'Lean muscle maintenance']::text[]),
  ('breed-cocker-spaniel', 'Anglický kokršpaněl', 'English Cocker Spaniel', 'MEDIUM', 12, 15, 12, 8, array['Péče o uši a kůži (omega-3)', 'Kontrola hmotnosti']::text[], array['Ear and skin care (omega-3)', 'Weight management']::text[]),
  ('breed-shiba-inu', 'Shiba Inu', 'Shiba Inu', 'MEDIUM', 8, 12, 12, 9, array['Sklon k atopii a potravinovým intolerancím']::text[], array['Atopy and food intolerance sensitivity']::text[]),
  ('breed-whippet', 'Vipet', 'Whippet', 'MEDIUM', 10, 16, 12, 8, array['Štíhlá stavba a rychlý metabolismus']::text[], array['Lean frame and fast metabolism']::text[]),
  ('breed-bedlington-terrier', 'Bedlington teriér', 'Bedlington Terrier', 'MEDIUM', 8, 10.5, 12, 9, array['Sledování příjmu mědi (Cu) v játrech']::text[], array['Monitor dietary copper (Cu) from liver']::text[]),
  ('breed-labrador', 'Labradorský retrívr', 'Labrador Retriever', 'LARGE', 25, 36, 15, 7, array['Sklon k nadváze', 'Kloubní výživa a kontrola Ca:P v růstu']::text[], array['Weight gain tendency', 'Joint care and growth Ca:P balance']::text[]),
  ('breed-golden-retriever', 'Zlatý retrívr', 'Golden Retriever', 'LARGE', 25, 35, 15, 7, array['Podpora kloubů, srsti a antioxidantů']::text[], array['Joint, coat, and antioxidant support']::text[]),
  ('breed-german-shepherd', 'Německý ovčák', 'German Shepherd', 'LARGE', 26, 40, 18, 7, array['Citlivé trávení (vláknina a probiotika)', 'Podpora kloubů']::text[], array['Sensitive digestion (fiber and probiotics)', 'Joint care']::text[]),
  ('breed-belgian-malinois', 'Belgický ovčák Malinois', 'Belgian Malinois', 'LARGE', 22, 34, 15, 7, array['Vysoký pracovní výdej energie', 'Podpora svalové hmoty']::text[], array['High working energy output', 'Lean muscle support']::text[]),
  ('breed-rhodesian-ridgeback', 'Rhodéský ridgeback', 'Rhodesian Ridgeback', 'LARGE', 32, 42, 18, 7, array['Kloubní výživa', 'Vyvážený poměr vápníku v růstu']::text[], array['Joint support', 'Balanced calcium during growth']::text[]),
  ('breed-weimaraner', 'Výmarský ohař', 'Weimaraner', 'LARGE', 25, 38, 16, 7, array['Rozdělení denní dávky do více porcí', 'Vysoká aktivita']::text[], array['Split daily food into multiple meals', 'High activity']::text[]),
  ('breed-dalmatian', 'Dalmatin', 'Dalmatian', 'LARGE', 22, 32, 15, 7, array['Hlídání purinů a dostatečná hydratace']::text[], array['Purine awareness and strong hydration']::text[]),
  ('breed-siberian-husky', 'Sibiřský husky', 'Siberian Husky', 'LARGE', 18, 28, 14, 8, array['Vyšší nároky na zinek (Zn) pro kůži a srst']::text[], array['Higher zinc (Zn) need for skin and coat']::text[]),
  ('breed-boxer', 'Německý boxer', 'Boxer', 'LARGE', 25, 35, 16, 7, array['Podpora srdce a trávení']::text[], array['Cardiac and digestive support']::text[]),
  ('breed-bernese-mountain-dog', 'Bernský salašnický pes', 'Bernese Mountain Dog', 'GIANT', 36, 54, 20, 6, array['Přísné hlídání Ca:P v růstu', 'Kloubní výživa a antioxidanty']::text[], array['Strict growth Ca:P control', 'Joint care and antioxidants']::text[]),
  ('breed-great-dane', 'Německá doga', 'Great Dane', 'GIANT', 48, 80, 24, 6, array['Pomalý kontrolovaný růst bez přebytku vápníku', 'Rozdělení porcí']::text[], array['Slow controlled growth without excess calcium', 'Split meals']::text[]),
  ('breed-cane-corso', 'Cane Corso', 'Cane Corso', 'GIANT', 40, 55, 20, 6, array['Podpora kloubů a silné svalové hmoty']::text[], array['Joint support and lean muscle mass']::text[]),
  ('breed-irish-wolfhound', 'Irský vlkodav', 'Irish Wolfhound', 'GIANT', 48, 75, 24, 6, array['Přísný poměr Ca:P a energie v růstu', 'Podpora srdce a kloubů']::text[], array['Strict growth Ca:P and energy control', 'Cardiac and joint care']::text[])
on conflict (id) do update set name_cs = excluded.name_cs, name_en = excluded.name_en, size_category = excluded.size_category, typical_adult_weight_min_kg = excluded.typical_adult_weight_min_kg, typical_adult_weight_max_kg = excluded.typical_adult_weight_max_kg, growth_maturity_months = excluded.growth_maturity_months, senior_age_years = excluded.senior_age_years, predispositions_cs = excluded.predispositions_cs, predispositions_en = excluded.predispositions_en;

-- 3. Functional tags (Layer 2 bioactives)
insert into public.functional_tags (key, name_cs, name_en, description_cs, description_en, recommended_weekly_servings) values
  ('ANTIOXIDANTS', 'Antioxidanty', 'Antioxidants', 'Borůvky, maliny a tmavé plody chránící buňky před oxidačním stresem.', 'Blueberries, raspberries, and dark berries supporting cellular protection.', 3),
  ('PROBIOTICS', 'Probiotika', 'Probiotics', 'Kefír a neslazený jogurt pro zdravý střevní mikrobiom.', 'Kefir and unsweetened yogurt supporting gut microbiome balance.', 3),
  ('JOINT_COLLAGEN', 'Kloubní výživa a kolagen', 'Joint Care & Collagen', 'Slávka zelenoústá, chrupavky a kuřecí pařáty pro klouby.', 'Green-lipped mussel, cartilage, and poultry feet for joint health.', 3),
  ('SOLUBLE_FIBER', 'Rozpustná vláknina', 'Soluble Fiber', 'Dýně a psyllium pro stabilní trávení a kvalitu stolice.', 'Pumpkin and psyllium for digestive stability and stool quality.', 4),
  ('INSOLUBLE_FIBER', 'Nerozpustná vláknina', 'Insoluble Fiber', 'Listová zelenina, brokolice a cuketa pro střevní peristaltiku.', 'Leafy greens, broccoli, and zucchini supporting gut motility.', 4),
  ('PREBIOTIC_FIBER', 'Prebiotická vláknina', 'Prebiotic Fiber', 'Psyllium, dýně, jablko, len, fenykl a pohanka pro výživu střevního mikrobiomu.', 'Psyllium, pumpkin, apple, flaxseed, fennel, and buckwheat nourishing gut microbiota.', 3),
  ('DIGESTIVE_ENZYMES', 'Trávicí enzymy', 'Digestive Enzymes', 'Neprané hovězí dršťky a enzymatické zdroje pro lepší stravitelnost.', 'Green beef tripe and natural enzyme sources aiding digestion.', 2),
  ('OMEGA_MARINE', 'Mořské Omega-3', 'Marine Omega-3', 'Tučné ryby a lososový olej s EPA a DHA pro kůži, srst a klouby.', 'Oily fish and salmon oil delivering EPA and DHA for skin, coat, and joints.', 3)
on conflict (key) do update set name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, recommended_weekly_servings = excluded.recommended_weekly_servings;

-- 4. Nutrients (Layer 1 full nutrient dictionary)
insert into public.nutrients (key, nutrient_group, unit, symbol, name_cs, name_en) values
  ('energy_kcal', 'MACRO', 'kcal', 'kcal', 'Energie', 'Energy'),
  ('protein_g', 'MACRO', 'g', 'Bílkoviny', 'Bílkoviny', 'Protein'),
  ('fat_g', 'MACRO', 'g', 'Tuky', 'Tuky', 'Fat'),
  ('carbs_g', 'MACRO', 'g', 'Sacharidy', 'Sacharidy', 'Carbohydrates'),
  ('fiber_g', 'MACRO', 'g', 'Vláknina', 'Vláknina', 'Fiber'),
  ('moisture_g', 'MACRO', 'g', 'H2O', 'Vlhkost', 'Moisture'),
  ('ash_g', 'MACRO', 'g', 'Popel', 'Hrubý popel', 'Crude Ash'),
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
  ('vit_b1_mg', 'VITAMIN', 'mg', 'Vit B1', 'Vitamín B1 (Thiamin)', 'Vitamin B1 (Thiamin)'),
  ('vit_b2_mg', 'VITAMIN', 'mg', 'Vit B2', 'Vitamín B2 (Riboflavin)', 'Vitamin B2 (Riboflavin)'),
  ('vit_b3_mg', 'VITAMIN', 'mg', 'Vit B3', 'Vitamín B3 (Niacin)', 'Vitamin B3 (Niacin)'),
  ('vit_b5_mg', 'VITAMIN', 'mg', 'Vit B5', 'Vitamín B5 (Kys. pantothenová)', 'Vitamin B5 (Pantothenic Acid)'),
  ('vit_b6_mg', 'VITAMIN', 'mg', 'Vit B6', 'Vitamín B6', 'Vitamin B6'),
  ('vit_b9_mcg', 'VITAMIN', 'mcg', 'Vit B9', 'Vitamín B9 (Kys. listová)', 'Vitamin B9 (Folate)'),
  ('vit_b12_mcg', 'VITAMIN', 'mcg', 'Vit B12', 'Vitamín B12', 'Vitamin B12'),
  ('vit_c_mg', 'VITAMIN', 'mg', 'Vit C', 'Vitamín C', 'Vitamin C'),
  ('taurine_mg', 'AMINO_ACID', 'mg', 'Taurin', 'Taurin', 'Taurine'),
  ('omega_3_mg', 'FATTY_ACID', 'mg', 'Omega-3', 'Omega-3 celkem', 'Total Omega-3'),
  ('epa_mg', 'FATTY_ACID', 'mg', 'EPA', 'EPA (eikosapentaenová)', 'EPA (Eicosapentaenoic acid)'),
  ('dha_mg', 'FATTY_ACID', 'mg', 'DHA', 'DHA (dokosahexaenová)', 'DHA (Docosahexaenoic acid)'),
  ('omega_6_g', 'FATTY_ACID', 'g', 'Omega-6', 'Omega-6 (LA)', 'Omega-6 (LA)')
on conflict (key) do update set nutrient_group = excluded.nutrient_group, unit = excluded.unit, symbol = excluded.symbol, name_cs = excluded.name_cs, name_en = excluded.name_en;

-- 5. FEDIAF 2024 nutrient reference rules
insert into public.nutrient_reference_rules (nutrient_key, life_stage, per_1000_kcal_min, per_1000_kcal_recommended, per_1000_kcal_safe_max, rule_version) values
  ('energy_kcal', 'ADULT', 900, 1000, 1150, '2.0.0-fediaf-2024'),
  ('energy_kcal', 'PUPPY_GROWING', 950, 1000, 1100, '2.0.0-fediaf-2024'),
  ('protein_g', 'ADULT', 45, 52.1, null, '2.0.0-fediaf-2024'),
  ('protein_g', 'PUPPY_GROWING', 50, 62.5, null, '2.0.0-fediaf-2024'),
  ('fat_g', 'ADULT', 13.75, 22, 82.5, '2.0.0-fediaf-2024'),
  ('fat_g', 'PUPPY_GROWING', 21.25, 28, 82.5, '2.0.0-fediaf-2024'),
  ('carbs_g', 'ADULT', null, null, null, '2.0.0-fediaf-2024'),
  ('carbs_g', 'PUPPY_GROWING', null, null, null, '2.0.0-fediaf-2024'),
  ('fiber_g', 'ADULT', 2, 5, 25, '2.0.0-fediaf-2024'),
  ('fiber_g', 'PUPPY_GROWING', 1.5, 4, 20, '2.0.0-fediaf-2024'),
  ('moisture_g', 'ADULT', null, null, null, '2.0.0-fediaf-2024'),
  ('moisture_g', 'PUPPY_GROWING', null, null, null, '2.0.0-fediaf-2024'),
  ('ash_g', 'ADULT', null, null, null, '2.0.0-fediaf-2024'),
  ('ash_g', 'PUPPY_GROWING', null, null, null, '2.0.0-fediaf-2024'),
  ('ca_g', 'ADULT', 1.25, 1.6, 6.25, '2.0.0-fediaf-2024'),
  ('ca_g', 'PUPPY_GROWING', 2, 2.5, 4.5, '2.0.0-fediaf-2024'),
  ('p_g', 'ADULT', 1, 1.25, 4, '2.0.0-fediaf-2024'),
  ('p_g', 'PUPPY_GROWING', 1.75, 2, 3.5, '2.0.0-fediaf-2024'),
  ('mg_mg', 'ADULT', 150, 180, null, '2.0.0-fediaf-2024'),
  ('mg_mg', 'PUPPY_GROWING', 100, 150, null, '2.0.0-fediaf-2024'),
  ('k_mg', 'ADULT', 1250, 1450, null, '2.0.0-fediaf-2024'),
  ('k_mg', 'PUPPY_GROWING', 1100, 1300, null, '2.0.0-fediaf-2024'),
  ('na_mg', 'ADULT', 250, 300, 3750, '2.0.0-fediaf-2024'),
  ('na_mg', 'PUPPY_GROWING', 550, 650, 3750, '2.0.0-fediaf-2024'),
  ('fe_mg', 'ADULT', 7.5, 9, 170, '2.0.0-fediaf-2024'),
  ('fe_mg', 'PUPPY_GROWING', 22, 25, 170, '2.0.0-fediaf-2024'),
  ('zn_mg', 'ADULT', 15, 18, 56.8, '2.0.0-fediaf-2024'),
  ('zn_mg', 'PUPPY_GROWING', 25, 28, 56.8, '2.0.0-fediaf-2024'),
  ('cu_mg', 'ADULT', 1.5, 1.8, 7, '2.0.0-fediaf-2024'),
  ('cu_mg', 'PUPPY_GROWING', 2.75, 3.1, 7, '2.0.0-fediaf-2024'),
  ('mn_mg', 'ADULT', 1.2, 1.45, 42.5, '2.0.0-fediaf-2024'),
  ('mn_mg', 'PUPPY_GROWING', 1.4, 1.7, 42.5, '2.0.0-fediaf-2024'),
  ('i_mcg', 'ADULT', 220, 260, 2750, '2.0.0-fediaf-2024'),
  ('i_mcg', 'PUPPY_GROWING', 220, 280, 2750, '2.0.0-fediaf-2024'),
  ('se_mcg', 'ADULT', 75, 87.5, 142, '2.0.0-fediaf-2024'),
  ('se_mcg', 'PUPPY_GROWING', 87.5, 100, 142, '2.0.0-fediaf-2024'),
  ('vit_a_iu', 'ADULT', 1265, 1515, 100000, '2.0.0-fediaf-2024'),
  ('vit_a_iu', 'PUPPY_GROWING', 1265, 1515, 100000, '2.0.0-fediaf-2024'),
  ('vit_d_iu', 'ADULT', 138, 159, 800, '2.0.0-fediaf-2024'),
  ('vit_d_iu', 'PUPPY_GROWING', 138, 165, 800, '2.0.0-fediaf-2024'),
  ('vit_e_mg', 'ADULT', 7.5, 9, null, '2.0.0-fediaf-2024'),
  ('vit_e_mg', 'PUPPY_GROWING', 7.5, 9, null, '2.0.0-fediaf-2024'),
  ('vit_k_mcg', 'ADULT', 410, 450, null, '2.0.0-fediaf-2024'),
  ('vit_k_mcg', 'PUPPY_GROWING', 410, 450, null, '2.0.0-fediaf-2024'),
  ('vit_b1_mg', 'ADULT', 0.56, 0.65, null, '2.0.0-fediaf-2024'),
  ('vit_b1_mg', 'PUPPY_GROWING', 0.45, 0.6, null, '2.0.0-fediaf-2024'),
  ('vit_b2_mg', 'ADULT', 1.3, 1.5, null, '2.0.0-fediaf-2024'),
  ('vit_b2_mg', 'PUPPY_GROWING', 1.05, 1.35, null, '2.0.0-fediaf-2024'),
  ('vit_b3_mg', 'ADULT', 3.4, 4.25, null, '2.0.0-fediaf-2024'),
  ('vit_b3_mg', 'PUPPY_GROWING', 4.25, 4.9, null, '2.0.0-fediaf-2024'),
  ('vit_b5_mg', 'ADULT', 3, 3.75, null, '2.0.0-fediaf-2024'),
  ('vit_b5_mg', 'PUPPY_GROWING', 3.75, 4.3, null, '2.0.0-fediaf-2024'),
  ('vit_b6_mg', 'ADULT', 0.38, 0.45, null, '2.0.0-fediaf-2024'),
  ('vit_b6_mg', 'PUPPY_GROWING', 0.38, 0.45, null, '2.0.0-fediaf-2024'),
  ('vit_b9_mcg', 'ADULT', 54, 68, null, '2.0.0-fediaf-2024'),
  ('vit_b9_mcg', 'PUPPY_GROWING', 68, 80, null, '2.0.0-fediaf-2024'),
  ('vit_b12_mcg', 'ADULT', 8.75, 10, null, '2.0.0-fediaf-2024'),
  ('vit_b12_mcg', 'PUPPY_GROWING', 8.75, 10, null, '2.0.0-fediaf-2024'),
  ('vit_c_mg', 'ADULT', null, null, null, '2.0.0-fediaf-2024'),
  ('vit_c_mg', 'PUPPY_GROWING', null, null, null, '2.0.0-fediaf-2024'),
  ('taurine_mg', 'ADULT', null, null, null, '2.0.0-fediaf-2024'),
  ('taurine_mg', 'PUPPY_GROWING', null, null, null, '2.0.0-fediaf-2024'),
  ('omega_3_mg', 'ADULT', 110, 350, 2800, '2.0.0-fediaf-2024'),
  ('omega_3_mg', 'PUPPY_GROWING', 130, 400, 2800, '2.0.0-fediaf-2024'),
  ('epa_mg', 'ADULT', 55, 175, 1400, '2.0.0-fediaf-2024'),
  ('epa_mg', 'PUPPY_GROWING', 60, 180, 1400, '2.0.0-fediaf-2024'),
  ('dha_mg', 'ADULT', 55, 175, 1400, '2.0.0-fediaf-2024'),
  ('dha_mg', 'PUPPY_GROWING', 70, 220, 1400, '2.0.0-fediaf-2024'),
  ('omega_6_g', 'ADULT', 2.8, 3.3, 16.3, '2.0.0-fediaf-2024'),
  ('omega_6_g', 'PUPPY_GROWING', 3.3, 3.8, 16.3, '2.0.0-fediaf-2024')
on conflict (nutrient_key, life_stage, rule_version) do update set per_1000_kcal_min = excluded.per_1000_kcal_min, per_1000_kcal_recommended = excluded.per_1000_kcal_recommended, per_1000_kcal_safe_max = excluded.per_1000_kcal_safe_max;

-- 6. Raw BARF staple ingredients
insert into public.ingredients (id, name_cs, name_en, description_cs, description_en, category, allergen_groups, usda_fdc_id, source_ref, is_verified_base, is_unverifiable) values
  ('ing-beef-chuck', 'Hovězí svalovina (plec, 15% tuku)', 'Beef muscle (chuck, 15% fat)', '', '', 'MUSCLE_MEAT', array['BEEF']::text[], '174036', 'USDA FoodData Central', true, false),
  ('ing-beef-heart', 'Hovězí srdce', 'Beef heart', '', '', 'MUSCLE_MEAT', array['BEEF']::text[], '168625', 'USDA FoodData Central', true, false),
  ('ing-chicken-breast', 'Kuřecí prsa bez kůže', 'Chicken breast (skinless)', '', '', 'MUSCLE_MEAT', array['POULTRY', 'CHICKEN']::text[], '171077', 'USDA FoodData Central', true, false),
  ('ing-turkey-thigh', 'Krůtí stehno (svalovina)', 'Turkey thigh (muscle meat)', '', '', 'MUSCLE_MEAT', array['POULTRY', 'TURKEY']::text[], '171485', 'USDA FoodData Central', true, false),
  ('ing-duck-breast', 'Kachní svalovina', 'Duck muscle meat', '', '', 'MUSCLE_MEAT', array['POULTRY', 'DUCK']::text[], '171500', 'USDA FoodData Central', true, false),
  ('ing-lamb-shoulder', 'Jehněčí plec', 'Lamb shoulder', '', '', 'MUSCLE_MEAT', array['LAMB']::text[], '172613', 'USDA FoodData Central', true, false),
  ('ing-pork-loin', 'Vepřová libová svalovina', 'Pork loin (lean muscle)', '', '', 'MUSCLE_MEAT', array['PORK']::text[], '167820', 'USDA FoodData Central', true, false),
  ('ing-venison-muscle', 'Jelení zvěřina (svalovina)', 'Venison muscle meat', '', '', 'MUSCLE_MEAT', array['VENISON']::text[], '173862', 'USDA FoodData Central', true, false),
  ('ing-rabbit-muscle', 'Králičí svalovina', 'Rabbit muscle meat', '', '', 'MUSCLE_MEAT', array['RABBIT']::text[], '171849', 'USDA FoodData Central', true, false),
  ('ing-beef-green-tripe', 'Neprané hovězí dršťky', 'Green beef tripe (unbleached)', '', '', 'MUSCLE_MEAT', array['BEEF']::text[], '168627', 'USDA FoodData Central', true, false),
  ('ing-chicken-necks', 'Kuřecí krky (masité kosti)', 'Chicken necks (raw meaty bone)', '', '', 'RAW_MEATY_BONE', array['POULTRY', 'CHICKEN']::text[], '172357', 'USDA FoodData Central', true, false),
  ('ing-chicken-feet', 'Kuřecí pařáty (chrupavky a kolagen)', 'Chicken feet (cartilage & collagen)', '', '', 'RAW_MEATY_BONE', array['POULTRY', 'CHICKEN']::text[], '172380', 'USDA FoodData Central', true, false),
  ('ing-duck-necks', 'Kachní krky (masité kosti)', 'Duck necks (raw meaty bone)', '', '', 'RAW_MEATY_BONE', array['POULTRY', 'DUCK']::text[], null, null, true, false),
  ('ing-lamb-ribs', 'Jehněčí žebra (masité kosti)', 'Lamb ribs (raw meaty bone)', '', '', 'RAW_MEATY_BONE', array['LAMB']::text[], null, null, true, false),
  ('ing-beef-trachea', 'Hovězí průdušnice (chrupavka a kolagen)', 'Beef trachea (cartilage & collagen)', '', '', 'RAW_MEATY_BONE', array['BEEF']::text[], null, null, true, false),
  ('ing-beef-liver', 'Hovězí játra', 'Beef liver', '', '', 'LIVER', array['BEEF']::text[], '169451', 'USDA FoodData Central', true, false),
  ('ing-chicken-liver', 'Kuřecí játra', 'Chicken liver', '', '', 'LIVER', array['POULTRY', 'CHICKEN']::text[], '171060', 'USDA FoodData Central', true, false),
  ('ing-lamb-liver', 'Jehněčí játra', 'Lamb liver', '', '', 'LIVER', array['LAMB']::text[], '172617', 'USDA FoodData Central', true, false),
  ('ing-beef-kidney', 'Hovězí ledviny', 'Beef kidney', '', '', 'SECRETING_ORGAN', array['BEEF']::text[], '169449', 'USDA FoodData Central', true, false),
  ('ing-beef-spleen', 'Hovězí slezina', 'Beef spleen', '', '', 'SECRETING_ORGAN', array['BEEF']::text[], '168626', 'USDA FoodData Central', true, false),
  ('ing-lamb-kidney', 'Jehněčí ledviny', 'Lamb kidney', '', '', 'SECRETING_ORGAN', array['LAMB']::text[], '172615', 'USDA FoodData Central', true, false),
  ('ing-atlantic-salmon', 'Losos obecný (syrový)', 'Atlantic salmon (raw)', '', '', 'OILY_FISH', array['FISH']::text[], '175167', 'USDA FoodData Central', true, false),
  ('ing-sardines-whole', 'Sardinky celé (mořské)', 'Whole sardines (raw)', '', '', 'OILY_FISH', array['FISH']::text[], '175139', 'USDA FoodData Central', true, false),
  ('ing-mackerel', 'Makrela obecná (syrová)', 'Atlantic mackerel (raw)', '', '', 'OILY_FISH', array['FISH']::text[], '175119', 'USDA FoodData Central', true, false),
  ('ing-green-lipped-mussel', 'Slávka zelenoústá', 'Green-lipped mussel', '', '', 'OILY_FISH', array['SHELLFISH']::text[], '174216', 'USDA FoodData Central', true, false),
  ('ing-blueberries', 'Borůvky', 'Blueberries', '', '', 'FRUIT', '{}'::text[], '171711', 'USDA FoodData Central', true, false),
  ('ing-raspberries', 'Maliny', 'Raspberries', '', '', 'FRUIT', '{}'::text[], '167755', 'USDA FoodData Central', true, false),
  ('ing-pumpkin', 'Dýně Hokaido (vařená/pyré)', 'Pumpkin (steamed puree)', '', '', 'VEGETABLE', '{}'::text[], '168448', 'USDA FoodData Central', true, false),
  ('ing-carrots', 'Mrkev (strouhaná)', 'Carrots (grated)', '', '', 'VEGETABLE', '{}'::text[], '170393', 'USDA FoodData Central', true, false),
  ('ing-spinach', 'Špenát listový (blanšírovaný)', 'Spinach (blanched)', '', '', 'VEGETABLE', '{}'::text[], '168462', 'USDA FoodData Central', true, false),
  ('ing-broccoli', 'Brokolice (v páře)', 'Broccoli (steamed)', '', '', 'VEGETABLE', '{}'::text[], '170379', 'USDA FoodData Central', true, false),
  ('ing-zucchini', 'Cuketa (strouhaná)', 'Zucchini (grated)', '', '', 'VEGETABLE', '{}'::text[], '169291', 'USDA FoodData Central', true, false),
  ('ing-goat-kefir', 'Kefír neslazený', 'Unsweetened kefir', '', '', 'DAIRY_FERMENTED', array['DAIRY']::text[], '170903', 'USDA FoodData Central', true, false),
  ('ing-plain-yogurt', 'Bílý jogurt neslazený (živé kultury)', 'Plain unsweetened yogurt (live cultures)', '', '', 'DAIRY_FERMENTED', array['DAIRY']::text[], '171284', 'USDA FoodData Central', true, false),
  ('ing-egg-whole', 'Slepičí vejce celé (syrové)', 'Whole chicken egg (raw)', '', '', 'EGG', array['EGGS']::text[], '171287', 'USDA FoodData Central', true, false),
  ('ing-salmon-oil', 'Lososový olej (100% čistý)', 'Pure salmon oil', '', '', 'OIL_FAT', array['FISH']::text[], '173577', 'USDA FoodData Central', true, false),
  ('ing-kelp-powder', 'Mořská řasa Kelpa (Ascophyllum nodosum)', 'Sea kelp powder (Ascophyllum nodosum)', '', '', 'SUPPLEMENT', '{}'::text[], null, null, true, false),
  ('ing-eggshell-powder', 'Mleté vaječné skořápky (zdroj Ca)', 'Ground eggshell powder (Ca source)', '', '', 'SUPPLEMENT', array['EGGS']::text[], null, null, true, false),
  ('ing-vit-e-oil', 'Vitamín E kapky (d-alfa-tokoferol)', 'Vitamin E drops (d-alpha-tocopherol)', '', '', 'SUPPLEMENT', '{}'::text[], null, null, true, false),
  ('ing-psyllium-husk', 'Psyllium (indický jitrocel)', 'Psyllium husk', '', '', 'SUPPLEMENT', '{}'::text[], null, null, true, false),
  ('ing-brewers-yeast', 'Pivovarské kvasnice (zdroj B vitamínů)', 'Brewers yeast (B-vitamin source)', '', '', 'SUPPLEMENT', array['GRAINS']::text[], null, null, true, false),
  ('ing-hemp-oil', 'Konopný olej (lisovaný za studena)', 'Cold-pressed hemp seed oil', '', '', 'OIL_FAT', '{}'::text[], null, null, true, false),
  ('ing-papaya', 'Papája (trávicí enzymy)', 'Papaya (digestive enzymes)', '', '', 'FRUIT', '{}'::text[], '169926', 'USDA FoodData Central', true, false),
  ('ing-veal-muscle', 'Telecí svalovina (libová, bez kosti)', 'Veal muscle meat (lean, boneless)', 'Jemně krájená 100 % telecí svalovina bez kosti (Baby meat), snadno stravitelná.', 'Finely cut 100% boneless veal muscle meat, gentle and easy to digest.', 'MUSCLE_MEAT', array['BEEF']::text[], '172638', 'USDA FoodData Central', true, false),
  ('ing-chicken-thigh', 'Kuřecí stehenní řízky bez kosti', 'Chicken thigh meat (boneless, skinless)', 'Kusové kuřecí stehenní řízky bez kosti s vyšším podílem energie než prsa.', 'Boneless skinless chicken thigh meat providing higher energy than breast.', 'MUSCLE_MEAT', array['POULTRY', 'CHICKEN']::text[], '172385', 'USDA FoodData Central', true, false),
  ('ing-ostrich-muscle', 'Pštrosí svalovina (mletá)', 'Ostrich muscle meat (ground)', 'Velmi libové hypoalergenní pštrosí maso vhodné při eliminační dietě.', 'Very lean novel-protein ostrich meat suitable for elimination diets.', 'MUSCLE_MEAT', array['OSTRICH']::text[], '172646', 'USDA FoodData Central', true, false),
  ('ing-pork-tongue', 'Vepřový jazyk sekaný', 'Pork tongue (chopped, raw)', 'Sekaný vepřový jazyk s podjazyčím, bohatý na energii a vitamíny skupiny B.', 'Raw chopped pork tongue rich in energy and B vitamins.', 'MUSCLE_MEAT', array['PORK']::text[], '167872', 'USDA FoodData Central', true, false),
  ('ing-pork-cracklings', 'Vepřové škvarky', 'Pork cracklings (fat supplement)', 'Zdroj energie a tuku pro aktivní a pracovní psy ve vysoké zátěži.', 'Concentrated pork fat and energy booster for working and active dogs.', 'OIL_FAT', array['PORK']::text[], null, 'seznam_barf_potravin_pro_import_do_barfiq.md', true, false),
  ('ing-lamb-green-tripe', 'Skopové / jehněčí dršťky neprané', 'Green lamb / mutton tripe (unbleached)', 'Neprané skopové a jehněčí dršťky s natráveninou, přírodní probiotikum bez hovězí bílkoviny.', 'Unbleached lamb and mutton green tripe with natural probiotics, beef-free.', 'MUSCLE_MEAT', array['LAMB']::text[], null, 'seznam_barf_potravin_pro_import_do_barfiq.md', true, false),
  ('ing-pork-heart', 'Vepřové srdce kusové', 'Pork heart (raw)', 'Svalový orgán bohatý na taurin, železo a vitamíny skupiny B.', 'Muscular organ rich in taurine, iron, and B vitamins.', 'MUSCLE_MEAT', array['PORK']::text[], '167862', 'USDA FoodData Central', true, false),
  ('ing-chicken-heart', 'Kuřecí srdce', 'Chicken hearts (raw)', 'Kusová kuřecí srdce, přirozený zdroj taurinu, železa a zinku.', 'Raw chicken hearts, natural source of taurine, iron, and zinc.', 'MUSCLE_MEAT', array['POULTRY', 'CHICKEN']::text[], '171058', 'USDA FoodData Central', true, false),
  ('ing-duck-heart', 'Kachní srdce', 'Duck hearts (raw)', 'Kusová kachní srdce bohatá na železo, taurin a bílkoviny.', 'Raw duck hearts rich in iron, taurine, and protein.', 'MUSCLE_MEAT', array['POULTRY', 'DUCK']::text[], null, 'seznam_barf_potravin_pro_import_do_barfiq.md', true, false),
  ('ing-chicken-gizzard', 'Kuřecí žaludky', 'Chicken gizzards (raw)', '100 % kuřecí svalnaté žaludky s nízkým obsahem tuku a vysokým podílem bílkovin.', '100% raw muscular chicken gizzards, lean and high in protein.', 'MUSCLE_MEAT', array['POULTRY', 'CHICKEN']::text[], '171056', 'USDA FoodData Central', true, false),
  ('ing-pork-kidney', 'Vepřová ledvina kusová', 'Pork kidney (raw)', 'Vnitřnost obsahující vitamíny A, B, E, C, selen a železo v přírodní formě.', 'Secreting organ naturally rich in vitamins A, B, E, C, selenium, and iron.', 'SECRETING_ORGAN', array['PORK']::text[], '167864', 'USDA FoodData Central', true, false),
  ('ing-beef-lung', 'Hovězí plíce (kusové / mleté)', 'Beef lung (raw)', 'Velmi libová, lehce stravitelná vnitřnost vhodná i pro psy s nadváhou.', 'Very lean, easily digestible beef lung ideal for weight management.', 'SECRETING_ORGAN', array['BEEF']::text[], '168621', 'USDA FoodData Central', true, false),
  ('ing-beef-udder', 'Hovězí vemeno (kusové / hrubomleté)', 'Beef udder (raw)', 'Hovězí vemeno, energeticky bohatší vnitřnost s přirozeným obsahem vápníku.', 'Raw beef udder, energy-dense organ naturally containing calcium.', 'SECRETING_ORGAN', array['BEEF']::text[], null, 'seznam_barf_potravin_pro_import_do_barfiq.md', true, false),
  ('ing-chicken-wings', 'Kuřecí křídla (včetně kosti a kůže)', 'Chicken wings (raw, bone-in, skin-on)', 'Syrová kuřecí křídla a špičky křídel, dobře obalená masitá kost pro malé až střední psy.', 'Raw chicken wings and wing tips, well-meated bone ideal for small to medium dogs.', 'RAW_MEATY_BONE', array['POULTRY', 'CHICKEN']::text[], '172390', 'USDA FoodData Central', true, false),
  ('ing-chicken-thigh-bone', 'Kuřecí stehna s kostí', 'Chicken thighs (bone-in, skin-on, raw)', 'Celá syrová kuřecí stehna s kostí, kusové maso pro střední a velké psy.', 'Whole raw bone-in chicken thighs for medium and large dogs.', 'RAW_MEATY_BONE', array['POULTRY', 'CHICKEN']::text[], '172383', 'USDA FoodData Central', true, false),
  ('ing-chicken-carcass', 'Kuřecí skelet masitý', 'Chicken carcass / back frame (raw)', 'Masitá kuřecí kostra s kůží, klasický zdroj masitých kostí v BARF.', 'Meaty raw chicken frame with skin, classic BARF calcium and bone source.', 'RAW_MEATY_BONE', array['POULTRY', 'CHICKEN']::text[], null, 'seznam_barf_potravin_pro_import_do_barfiq.md', true, false),
  ('ing-duck-feet', 'Kachní běháky', 'Duck feet (raw)', 'Syrové kachní běháky bohaté na přirozený kolagen a chondroitin.', 'Raw duck feet naturally rich in collagen and chondroitin.', 'RAW_MEATY_BONE', array['POULTRY', 'DUCK']::text[], null, 'seznam_barf_potravin_pro_import_do_barfiq.md', true, false),
  ('ing-duck-head', 'Kachní hlavy celé', 'Whole duck heads (raw, plucked)', 'Celé syrové kachní hlavy bez peří jako křupavá masitá kost.', 'Whole plucked raw duck heads as a crunchy raw meaty bone.', 'RAW_MEATY_BONE', array['POULTRY', 'DUCK']::text[], null, 'seznam_barf_potravin_pro_import_do_barfiq.md', true, false),
  ('ing-beef-ribs', 'Hovězí žebra / masité kosti na okus', 'Beef ribs & recreational meaty bones (raw)', 'Syrová hovězí žebra a masité kosti na okus pro mechanické čištění zubů.', 'Raw beef ribs and meaty bones for chewing and dental hygiene.', 'RAW_MEATY_BONE', array['BEEF']::text[], null, 'seznam_barf_potravin_pro_import_do_barfiq.md', true, false),
  ('ing-veal-bones', 'Telecí kosti kusové', 'Soft veal bones (raw)', 'Měkké, pórovité a snadno stravitelné telecí kosti z mladých zvířat.', 'Soft, porous, easily digestible raw veal bones from young calves.', 'RAW_MEATY_BONE', array['BEEF']::text[], null, 'seznam_barf_potravin_pro_import_do_barfiq.md', true, false),
  ('ing-beef-ears-raw', 'Hovězí uši syrové s chloupky', 'Raw beef ears with fur', 'Syrové hovězí uši se srstí sloužící jako přírodní vláknina a čistič trávicího traktu.', 'Raw beef ears with fur providing natural cartilage and insoluble fur fiber.', 'RAW_MEATY_BONE', array['BEEF']::text[], null, 'seznam_barf_potravin_pro_import_do_barfiq.md', true, false),
  ('ing-piglet-bones', 'Selečí kosti kusové', 'Piglet bones (raw)', 'Měkčí kosti mladého prasátka na okus nebo do krmné dávky.', 'Softer raw bones from young piglet for chewing or meal balance.', 'RAW_MEATY_BONE', array['PORK']::text[], null, 'seznam_barf_potravin_pro_import_do_barfiq.md', true, false),
  ('ing-cod-fillet', 'Treska obecná (mletá svalovina)', 'Atlantic cod (raw, skinless)', 'Libová mořská ryba bez kůže, hlav a vnitřností, přirozený zdroj jódu a selenu.', 'Lean skinless marine white fish, natural source of iodine and selenium.', 'OILY_FISH', array['FISH']::text[], '171955', 'USDA FoodData Central', true, false),
  ('ing-trout-whole', 'Pstruh duhový kuchaný', 'Rainbow trout (gutted, raw)', 'Celý kuchaný pstruh včetně měkkých kostí, bohatý na vitamín D, B12 a omega-3.', 'Whole gutted rainbow trout with bones, rich in vitamin D, B12, and omega-3.', 'OILY_FISH', array['FISH']::text[], '175153', 'USDA FoodData Central', true, false),
  ('ing-goat-milk', 'Kozí mléko mražené (syrové)', 'Goat milk (raw, frozen)', 'Syrové kozí mléko šetrné k trávení, zdroj vápníku a tekutin.', 'Raw frozen goat milk, gentle on digestion and a natural calcium source.', 'DAIRY_FERMENTED', array['DAIRY']::text[], '171278', 'USDA FoodData Central', true, false),
  ('ing-goat-whey', 'Kozí syrovátka mražená', 'Goat whey (frozen)', 'Čistá kozí syrovátka pro podporu hydratace a střevní mikroflóry.', 'Pure frozen goat whey supporting hydration and gut microflora.', 'DAIRY_FERMENTED', array['DAIRY']::text[], null, 'seznam_barf_potravin_pro_import_do_barfiq.md', true, false),
  ('ing-apple', 'Jablko (bez jádřince)', 'Apple (cored, raw)', 'Čerstvé jablko bez jadérek, zdroj pektinu (prebiotické vlákniny) a antioxidantů.', 'Fresh cored apple providing prebiotic pectin fiber and antioxidants.', 'FRUIT', '{}'::text[], '171688', 'USDA FoodData Central', true, false),
  ('ing-parsley', 'Petrželová nať čerstvá', 'Fresh parsley (raw)', 'Aromatická bylina bohatá na vitamín K, vitamín C a rostlinné antioxidanty.', 'Fresh culinary herb rich in vitamin K, vitamin C, and plant antioxidants.', 'VEGETABLE', '{}'::text[], '170416', 'USDA FoodData Central', true, false),
  ('ing-flaxseed', 'Lněné semínko drcené', 'Ground flaxseed', 'Drcené lněné semínko bohaté na slizové látky, prebiotickou vlákninu a ALA.', 'Ground flaxseed rich in mucilage, prebiotic fiber, and plant ALA.', 'SUPPLEMENT', '{}'::text[], '169414', 'USDA FoodData Central', true, false),
  ('ing-fennel', 'Fenykl (hlíza / bylina)', 'Fennel bulb (raw)', 'Jemná zelenina a bylina podporující trávení a střevní mikrobiom.', 'Gentle vegetable and herb supporting digestion and gut microbiome.', 'VEGETABLE', '{}'::text[], '169385', 'USDA FoodData Central', true, false),
  ('ing-buckwheat', 'Pohanka (bezlepková pseudoobilovina)', 'Buckwheat groats (dry, gluten-free)', 'Bezlepková příloha bohatá na rutin, mangan a prebiotickou vlákninu.', 'Gluten-free pseudocereal rich in rutin, manganese, and prebiotic fiber.', 'SUPPLEMENT', '{}'::text[], '170286', 'USDA FoodData Central', true, false),
  ('ing-millet', 'Jáhly (vločky / zrno)', 'Millet (grain / flakes)', 'Jemná obilovinová příloha bohatá na hořčík, fosfor a vitamíny skupiny B.', 'Gentle grain side rich in magnesium, phosphorus, and B vitamins.', 'SUPPLEMENT', array['GRAINS']::text[], '169702', 'USDA FoodData Central', true, false),
  ('ing-rice', 'Rýže bílá (příloha / vločky)', 'White rice (side / flakes)', 'Dietní sacharidová příloha vhodná při citlivém trávení.', 'Bland carbohydrate side suitable for sensitive digestion.', 'SUPPLEMENT', array['GRAINS']::text[], '169756', 'USDA FoodData Central', true, false),
  ('ing-cod-liver-oil', 'Olej z tresčích jater', 'Cod liver oil', 'Koncentrovaný přírodní zdroj vitamínu D, vitamínu A a EPA/DHA.', 'Concentrated natural source of vitamin D, vitamin A, and marine EPA/DHA.', 'OIL_FAT', array['FISH']::text[], '173578', 'USDA FoodData Central', true, false),
  ('ing-spirulina', 'Spirulina prášek (sladkovodní řasa)', 'Spirulina powder (dried)', 'Sladkovodní řasa bohatá na antioxidanty, železo a vitamíny skupiny B.', 'Freshwater algae rich in antioxidants, iron, and B vitamins.', 'SUPPLEMENT', '{}'::text[], '170495', 'USDA FoodData Central', true, false)
on conflict (id) do update set name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, category = excluded.category, allergen_groups = excluded.allergen_groups, usda_fdc_id = excluded.usda_fdc_id, source_ref = excluded.source_ref, is_verified_base = excluded.is_verified_base;

-- 7. Ingredient aliases
insert into public.ingredient_aliases (ingredient_id, alias_text, locale) values
  ('ing-beef-chuck', 'hovězí maso', 'cs'),
  ('ing-beef-chuck', 'hovezi maso', 'cs'),
  ('ing-beef-chuck', 'beef', 'cs'),
  ('ing-beef-chuck', 'hovězí ořez', 'cs'),
  ('ing-beef-chuck', 'beef muscle', 'cs'),
  ('ing-beef-heart', 'srdce hovězí', 'cs'),
  ('ing-beef-heart', 'srdce hovezi', 'cs'),
  ('ing-beef-heart', 'heart beef', 'cs'),
  ('ing-chicken-breast', 'kuřecí maso', 'cs'),
  ('ing-chicken-breast', 'kureci maso', 'cs'),
  ('ing-chicken-breast', 'kuře', 'cs'),
  ('ing-chicken-breast', 'kure', 'cs'),
  ('ing-chicken-breast', 'chicken', 'cs'),
  ('ing-chicken-breast', 'drůbež', 'cs'),
  ('ing-turkey-thigh', 'krůta', 'cs'),
  ('ing-turkey-thigh', 'kruta', 'cs'),
  ('ing-turkey-thigh', 'krůtí maso', 'cs'),
  ('ing-turkey-thigh', 'turkey', 'cs'),
  ('ing-duck-breast', 'kachna', 'cs'),
  ('ing-duck-breast', 'kachní maso', 'cs'),
  ('ing-duck-breast', 'duck', 'cs'),
  ('ing-lamb-shoulder', 'jehněčí', 'cs'),
  ('ing-lamb-shoulder', 'jehneci', 'cs'),
  ('ing-lamb-shoulder', 'jehně', 'cs'),
  ('ing-lamb-shoulder', 'lamb', 'cs'),
  ('ing-pork-loin', 'vepřové', 'cs'),
  ('ing-pork-loin', 'veprove', 'cs'),
  ('ing-pork-loin', 'pork', 'cs'),
  ('ing-venison-muscle', 'zvěřina', 'cs'),
  ('ing-venison-muscle', 'zverina', 'cs'),
  ('ing-venison-muscle', 'jelen', 'cs'),
  ('ing-venison-muscle', 'srnčí', 'cs'),
  ('ing-venison-muscle', 'venison', 'cs'),
  ('ing-rabbit-muscle', 'králík', 'cs'),
  ('ing-rabbit-muscle', 'kralik', 'cs'),
  ('ing-rabbit-muscle', 'králičí', 'cs'),
  ('ing-rabbit-muscle', 'rabbit', 'cs'),
  ('ing-beef-green-tripe', 'dršťky', 'cs'),
  ('ing-beef-green-tripe', 'drstky', 'cs'),
  ('ing-beef-green-tripe', 'neprané dršťky', 'cs'),
  ('ing-beef-green-tripe', 'green tripe', 'cs'),
  ('ing-beef-green-tripe', 'tripe', 'cs'),
  ('ing-chicken-necks', 'kuřecí krk', 'cs'),
  ('ing-chicken-necks', 'kureci krk', 'cs'),
  ('ing-chicken-necks', 'krky', 'cs'),
  ('ing-chicken-necks', 'chicken neck', 'cs'),
  ('ing-chicken-feet', 'pařáty', 'cs'),
  ('ing-chicken-feet', 'kuřecí běháky', 'cs'),
  ('ing-chicken-feet', 'chicken feet', 'cs'),
  ('ing-duck-necks', 'kachní krk', 'cs'),
  ('ing-duck-necks', 'duck neck', 'cs'),
  ('ing-lamb-ribs', 'jehněčí kosti', 'cs'),
  ('ing-lamb-ribs', 'jehněčí žebra', 'cs'),
  ('ing-lamb-ribs', 'lamb ribs', 'cs'),
  ('ing-beef-trachea', 'průdušnice', 'cs'),
  ('ing-beef-trachea', 'chrupavka', 'cs'),
  ('ing-beef-trachea', 'trachea', 'cs'),
  ('ing-beef-liver', 'játra hovězí', 'cs'),
  ('ing-beef-liver', 'jatra hovezi', 'cs'),
  ('ing-beef-liver', 'liver beef', 'cs'),
  ('ing-chicken-liver', 'játra kuřecí', 'cs'),
  ('ing-chicken-liver', 'jatra kureci', 'cs'),
  ('ing-chicken-liver', 'liver chicken', 'cs'),
  ('ing-lamb-liver', 'játra jehněčí', 'cs'),
  ('ing-lamb-liver', 'jatra jehneci', 'cs'),
  ('ing-lamb-liver', 'liver lamb', 'cs'),
  ('ing-beef-kidney', 'ledviny', 'cs'),
  ('ing-beef-kidney', 'ledvinky', 'cs'),
  ('ing-beef-kidney', 'kidney beef', 'cs'),
  ('ing-beef-spleen', 'slezina', 'cs'),
  ('ing-beef-spleen', 'spleen', 'cs'),
  ('ing-lamb-kidney', 'jehněčí ledvinky', 'cs'),
  ('ing-lamb-kidney', 'lamb kidney', 'cs'),
  ('ing-atlantic-salmon', 'losos', 'cs'),
  ('ing-atlantic-salmon', 'ryba', 'cs'),
  ('ing-atlantic-salmon', 'salmon', 'cs'),
  ('ing-sardines-whole', 'sardinka', 'cs'),
  ('ing-sardines-whole', 'sardinky', 'cs'),
  ('ing-sardines-whole', 'sardines', 'cs'),
  ('ing-mackerel', 'makrela', 'cs'),
  ('ing-mackerel', 'mackerel', 'cs'),
  ('ing-green-lipped-mussel', 'slávka', 'cs'),
  ('ing-green-lipped-mussel', 'mušle', 'cs'),
  ('ing-green-lipped-mussel', 'mussel', 'cs'),
  ('ing-green-lipped-mussel', 'klouby', 'cs'),
  ('ing-blueberries', 'borůvka', 'cs'),
  ('ing-blueberries', 'boruvky', 'cs'),
  ('ing-blueberries', 'blueberries', 'cs'),
  ('ing-blueberries', 'lesní plody', 'cs'),
  ('ing-raspberries', 'malina', 'cs'),
  ('ing-raspberries', 'raspberries', 'cs'),
  ('ing-pumpkin', 'dýně', 'cs'),
  ('ing-pumpkin', 'hokaido', 'cs'),
  ('ing-pumpkin', 'pumpkin', 'cs'),
  ('ing-carrots', 'mrkev', 'cs'),
  ('ing-carrots', 'carrot', 'cs'),
  ('ing-spinach', 'špenát', 'cs'),
  ('ing-spinach', 'spenat', 'cs'),
  ('ing-spinach', 'spinach', 'cs'),
  ('ing-broccoli', 'brokolice', 'cs'),
  ('ing-broccoli', 'broccoli', 'cs'),
  ('ing-zucchini', 'cuketa', 'cs'),
  ('ing-zucchini', 'zucchini', 'cs'),
  ('ing-zucchini', 'courgette', 'cs'),
  ('ing-goat-kefir', 'kefír', 'cs'),
  ('ing-goat-kefir', 'kefir', 'cs'),
  ('ing-goat-kefir', 'probiotika', 'cs'),
  ('ing-goat-kefir', 'kefir milk', 'cs'),
  ('ing-plain-yogurt', 'jogurt', 'cs'),
  ('ing-plain-yogurt', 'yogurt', 'cs'),
  ('ing-egg-whole', 'vejce', 'cs'),
  ('ing-egg-whole', 'žloutek', 'cs'),
  ('ing-egg-whole', 'egg', 'cs'),
  ('ing-salmon-oil', 'rybí olej', 'cs'),
  ('ing-salmon-oil', 'lososový olej', 'cs'),
  ('ing-salmon-oil', 'salmon oil', 'cs'),
  ('ing-salmon-oil', 'omega 3', 'cs'),
  ('ing-kelp-powder', 'kelpa', 'cs'),
  ('ing-kelp-powder', 'kelp', 'cs'),
  ('ing-kelp-powder', 'mořská řasa', 'cs'),
  ('ing-kelp-powder', 'jód', 'cs'),
  ('ing-eggshell-powder', 'skořápky', 'cs'),
  ('ing-eggshell-powder', 'vápník', 'cs'),
  ('ing-eggshell-powder', 'eggshell', 'cs'),
  ('ing-vit-e-oil', 'vitamín e', 'cs'),
  ('ing-vit-e-oil', 'tokoferol', 'cs'),
  ('ing-psyllium-husk', 'psyllium', 'cs'),
  ('ing-psyllium-husk', 'vláknina', 'cs'),
  ('ing-brewers-yeast', 'kvasnice', 'cs'),
  ('ing-brewers-yeast', 'pangamin', 'cs'),
  ('ing-brewers-yeast', 'brewers yeast', 'cs'),
  ('ing-hemp-oil', 'konopný olej', 'cs'),
  ('ing-hemp-oil', 'hemp oil', 'cs'),
  ('ing-papaya', 'papája', 'cs'),
  ('ing-papaya', 'papaya', 'cs'),
  ('ing-veal-muscle', 'telecí', 'cs'),
  ('ing-veal-muscle', 'teleci', 'cs'),
  ('ing-veal-muscle', 'baby meat', 'cs'),
  ('ing-veal-muscle', 'telecí hrudí', 'cs'),
  ('ing-veal-muscle', 'veal', 'cs'),
  ('ing-chicken-thigh', 'kuřecí stehno', 'cs'),
  ('ing-chicken-thigh', 'stehenní řízky', 'cs'),
  ('ing-chicken-thigh', 'chicken thigh', 'cs'),
  ('ing-ostrich-muscle', 'pštros', 'cs'),
  ('ing-ostrich-muscle', 'pstros', 'cs'),
  ('ing-ostrich-muscle', 'pštros mletý', 'cs'),
  ('ing-ostrich-muscle', 'ostrich', 'cs'),
  ('ing-pork-tongue', 'jazyk vepřový', 'cs'),
  ('ing-pork-tongue', 'vepřový jazyk', 'cs'),
  ('ing-pork-tongue', 'pork tongue', 'cs'),
  ('ing-pork-cracklings', 'škvarky', 'cs'),
  ('ing-pork-cracklings', 'skvarky', 'cs'),
  ('ing-pork-cracklings', 'pork cracklings', 'cs'),
  ('ing-lamb-green-tripe', 'skopové dršťky', 'cs'),
  ('ing-lamb-green-tripe', 'jehněčí dršťky', 'cs'),
  ('ing-lamb-green-tripe', 'lamb tripe', 'cs'),
  ('ing-lamb-green-tripe', 'mutton tripe', 'cs'),
  ('ing-pork-heart', 'vepřové srdce', 'cs'),
  ('ing-pork-heart', 'srdce vepřové', 'cs'),
  ('ing-pork-heart', 'pork heart', 'cs'),
  ('ing-chicken-heart', 'srdce kuřecí', 'cs'),
  ('ing-chicken-heart', 'kuřecí srdíčka', 'cs'),
  ('ing-chicken-heart', 'chicken heart', 'cs'),
  ('ing-duck-heart', 'srdce kachní', 'cs'),
  ('ing-duck-heart', 'kachní srdíčka', 'cs'),
  ('ing-duck-heart', 'duck heart', 'cs'),
  ('ing-chicken-gizzard', 'žaludky kuřecí', 'cs'),
  ('ing-chicken-gizzard', 'zaludky', 'cs'),
  ('ing-chicken-gizzard', 'chicken gizzard', 'cs'),
  ('ing-pork-kidney', 'vepřové ledviny', 'cs'),
  ('ing-pork-kidney', 'vepřová ledvina', 'cs'),
  ('ing-pork-kidney', 'pork kidney', 'cs'),
  ('ing-beef-lung', 'plíce hovězí', 'cs'),
  ('ing-beef-lung', 'plice', 'cs'),
  ('ing-beef-lung', 'hovězí plíce mleté', 'cs'),
  ('ing-beef-lung', 'beef lung', 'cs'),
  ('ing-beef-udder', 'vemeno', 'cs'),
  ('ing-beef-udder', 'hovězí vemeno', 'cs'),
  ('ing-beef-udder', 'beef udder', 'cs'),
  ('ing-chicken-wings', 'kuřecí křídlo', 'cs'),
  ('ing-chicken-wings', 'špičky křídel', 'cs'),
  ('ing-chicken-wings', 'chicken wings', 'cs'),
  ('ing-chicken-thigh-bone', 'kuřecí stehna s kostí', 'cs'),
  ('ing-chicken-thigh-bone', 'chicken thigh bone-in', 'cs'),
  ('ing-chicken-carcass', 'kuřecí kostra', 'cs'),
  ('ing-chicken-carcass', 'kuřecí skelet', 'cs'),
  ('ing-chicken-carcass', 'chicken frame', 'cs'),
  ('ing-chicken-carcass', 'chicken carcass', 'cs'),
  ('ing-duck-feet', 'kachní pařáty', 'cs'),
  ('ing-duck-feet', 'kachní běháky', 'cs'),
  ('ing-duck-feet', 'duck feet', 'cs'),
  ('ing-duck-head', 'kachní hlava', 'cs'),
  ('ing-duck-head', 'kachní hlavy', 'cs'),
  ('ing-duck-head', 'duck heads', 'cs'),
  ('ing-beef-ribs', 'hovězí žebra', 'cs'),
  ('ing-beef-ribs', 'hovězí kost na okus', 'cs'),
  ('ing-beef-ribs', 'beef ribs', 'cs'),
  ('ing-veal-bones', 'telecí kosti', 'cs'),
  ('ing-veal-bones', 'veal bones', 'cs'),
  ('ing-beef-ears-raw', 'hovězí uši', 'cs'),
  ('ing-beef-ears-raw', 'hovězí ucho s chlupy', 'cs'),
  ('ing-beef-ears-raw', 'beef ears', 'cs'),
  ('ing-piglet-bones', 'selečí kosti', 'cs'),
  ('ing-piglet-bones', 'piglet bones', 'cs'),
  ('ing-cod-fillet', 'treska', 'cs'),
  ('ing-cod-fillet', 'treska mletá', 'cs'),
  ('ing-cod-fillet', 'cod', 'cs'),
  ('ing-trout-whole', 'pstruh', 'cs'),
  ('ing-trout-whole', 'pstruh kuchaný', 'cs'),
  ('ing-trout-whole', 'trout', 'cs'),
  ('ing-goat-milk', 'kozí mléko', 'cs'),
  ('ing-goat-milk', 'kozi mleko', 'cs'),
  ('ing-goat-milk', 'goat milk', 'cs'),
  ('ing-goat-whey', 'kozí syrovátka', 'cs'),
  ('ing-goat-whey', 'syrovátka', 'cs'),
  ('ing-goat-whey', 'goat whey', 'cs'),
  ('ing-apple', 'jablko', 'cs'),
  ('ing-apple', 'jablka', 'cs'),
  ('ing-apple', 'apple', 'cs'),
  ('ing-parsley', 'petržel', 'cs'),
  ('ing-parsley', 'petrželka', 'cs'),
  ('ing-parsley', 'bylinky', 'cs'),
  ('ing-parsley', 'parsley', 'cs'),
  ('ing-flaxseed', 'len', 'cs'),
  ('ing-flaxseed', 'lněné semínko', 'cs'),
  ('ing-flaxseed', 'flaxseed', 'cs'),
  ('ing-fennel', 'fenykl', 'cs'),
  ('ing-fennel', 'fennel', 'cs'),
  ('ing-buckwheat', 'pohanka', 'cs'),
  ('ing-buckwheat', 'pohankové vločky', 'cs'),
  ('ing-buckwheat', 'buckwheat', 'cs'),
  ('ing-millet', 'jáhly', 'cs'),
  ('ing-millet', 'jáhlové vločky', 'cs'),
  ('ing-millet', 'millet', 'cs'),
  ('ing-rice', 'rýže', 'cs'),
  ('ing-rice', 'ryze', 'cs'),
  ('ing-rice', 'rýžové vločky', 'cs'),
  ('ing-rice', 'rice', 'cs'),
  ('ing-cod-liver-oil', 'olej z tresčích jater', 'cs'),
  ('ing-cod-liver-oil', 'tresčí olej', 'cs'),
  ('ing-cod-liver-oil', 'cod liver oil', 'cs'),
  ('ing-spirulina', 'spirulina', 'cs'),
  ('ing-spirulina', 'řasa spirulina', 'cs')
on conflict (ingredient_id, alias_text, locale) do nothing;

-- 8. Ingredient functional tags
insert into public.item_functional_tags (ingredient_id, functional_tag_key) values
  ('ing-beef-green-tripe', 'DIGESTIVE_ENZYMES'),
  ('ing-beef-green-tripe', 'PROBIOTICS'),
  ('ing-chicken-necks', 'JOINT_COLLAGEN'),
  ('ing-chicken-feet', 'JOINT_COLLAGEN'),
  ('ing-duck-necks', 'JOINT_COLLAGEN'),
  ('ing-lamb-ribs', 'JOINT_COLLAGEN'),
  ('ing-beef-trachea', 'JOINT_COLLAGEN'),
  ('ing-atlantic-salmon', 'OMEGA_MARINE'),
  ('ing-sardines-whole', 'OMEGA_MARINE'),
  ('ing-mackerel', 'OMEGA_MARINE'),
  ('ing-green-lipped-mussel', 'JOINT_COLLAGEN'),
  ('ing-green-lipped-mussel', 'OMEGA_MARINE'),
  ('ing-blueberries', 'ANTIOXIDANTS'),
  ('ing-blueberries', 'SOLUBLE_FIBER'),
  ('ing-raspberries', 'ANTIOXIDANTS'),
  ('ing-raspberries', 'SOLUBLE_FIBER'),
  ('ing-pumpkin', 'SOLUBLE_FIBER'),
  ('ing-pumpkin', 'PREBIOTIC_FIBER'),
  ('ing-pumpkin', 'ANTIOXIDANTS'),
  ('ing-carrots', 'SOLUBLE_FIBER'),
  ('ing-carrots', 'INSOLUBLE_FIBER'),
  ('ing-spinach', 'INSOLUBLE_FIBER'),
  ('ing-spinach', 'ANTIOXIDANTS'),
  ('ing-broccoli', 'INSOLUBLE_FIBER'),
  ('ing-broccoli', 'ANTIOXIDANTS'),
  ('ing-zucchini', 'INSOLUBLE_FIBER'),
  ('ing-zucchini', 'SOLUBLE_FIBER'),
  ('ing-goat-kefir', 'PROBIOTICS'),
  ('ing-plain-yogurt', 'PROBIOTICS'),
  ('ing-salmon-oil', 'OMEGA_MARINE'),
  ('ing-kelp-powder', 'ANTIOXIDANTS'),
  ('ing-vit-e-oil', 'ANTIOXIDANTS'),
  ('ing-psyllium-husk', 'SOLUBLE_FIBER'),
  ('ing-psyllium-husk', 'PREBIOTIC_FIBER'),
  ('ing-brewers-yeast', 'PROBIOTICS'),
  ('ing-hemp-oil', 'ANTIOXIDANTS'),
  ('ing-papaya', 'DIGESTIVE_ENZYMES'),
  ('ing-papaya', 'ANTIOXIDANTS'),
  ('ing-papaya', 'SOLUBLE_FIBER'),
  ('ing-lamb-green-tripe', 'PROBIOTICS'),
  ('ing-lamb-green-tripe', 'DIGESTIVE_ENZYMES'),
  ('ing-chicken-gizzard', 'JOINT_COLLAGEN'),
  ('ing-chicken-wings', 'JOINT_COLLAGEN'),
  ('ing-chicken-thigh-bone', 'JOINT_COLLAGEN'),
  ('ing-chicken-carcass', 'JOINT_COLLAGEN'),
  ('ing-duck-feet', 'JOINT_COLLAGEN'),
  ('ing-duck-head', 'JOINT_COLLAGEN'),
  ('ing-beef-ribs', 'JOINT_COLLAGEN'),
  ('ing-veal-bones', 'JOINT_COLLAGEN'),
  ('ing-beef-ears-raw', 'JOINT_COLLAGEN'),
  ('ing-beef-ears-raw', 'INSOLUBLE_FIBER'),
  ('ing-piglet-bones', 'JOINT_COLLAGEN'),
  ('ing-cod-fillet', 'OMEGA_MARINE'),
  ('ing-trout-whole', 'OMEGA_MARINE'),
  ('ing-goat-milk', 'PROBIOTICS'),
  ('ing-goat-whey', 'PROBIOTICS'),
  ('ing-apple', 'ANTIOXIDANTS'),
  ('ing-apple', 'SOLUBLE_FIBER'),
  ('ing-apple', 'PREBIOTIC_FIBER'),
  ('ing-parsley', 'ANTIOXIDANTS'),
  ('ing-parsley', 'INSOLUBLE_FIBER'),
  ('ing-flaxseed', 'SOLUBLE_FIBER'),
  ('ing-flaxseed', 'PREBIOTIC_FIBER'),
  ('ing-flaxseed', 'ANTIOXIDANTS'),
  ('ing-fennel', 'DIGESTIVE_ENZYMES'),
  ('ing-fennel', 'PREBIOTIC_FIBER'),
  ('ing-buckwheat', 'PREBIOTIC_FIBER'),
  ('ing-buckwheat', 'INSOLUBLE_FIBER'),
  ('ing-millet', 'PREBIOTIC_FIBER'),
  ('ing-cod-liver-oil', 'OMEGA_MARINE'),
  ('ing-spirulina', 'ANTIOXIDANTS')
on conflict (ingredient_id, functional_tag_key) do nothing;

-- 9. Nutrient values per 100g (null = unknown, never fabricated)
insert into public.nutrient_values (ingredient_id, nutrient_key, amount_per_100g) values
  ('ing-beef-chuck', 'energy_kcal', 215),
  ('ing-beef-chuck', 'protein_g', 18.6),
  ('ing-beef-chuck', 'fat_g', 15),
  ('ing-beef-chuck', 'carbs_g', 0),
  ('ing-beef-chuck', 'fiber_g', 0),
  ('ing-beef-chuck', 'moisture_g', 65.5),
  ('ing-beef-chuck', 'ca_g', 0.014),
  ('ing-beef-chuck', 'p_g', 0.175),
  ('ing-beef-chuck', 'mg_mg', 18),
  ('ing-beef-chuck', 'k_mg', 289),
  ('ing-beef-chuck', 'na_mg', 66),
  ('ing-beef-chuck', 'fe_mg', 2.1),
  ('ing-beef-chuck', 'zn_mg', 4.5),
  ('ing-beef-chuck', 'cu_mg', 0.08),
  ('ing-beef-chuck', 'mn_mg', 0.01),
  ('ing-beef-chuck', 'i_mcg', 2),
  ('ing-beef-chuck', 'se_mcg', 15.5),
  ('ing-beef-chuck', 'vit_a_iu', 28),
  ('ing-beef-chuck', 'vit_d_iu', 4),
  ('ing-beef-chuck', 'vit_e_mg', 0.25),
  ('ing-beef-chuck', 'vit_k_mcg', 1.5),
  ('ing-beef-chuck', 'vit_b1_mg', 0.07),
  ('ing-beef-chuck', 'vit_b2_mg', 0.16),
  ('ing-beef-chuck', 'vit_b6_mg', 0.36),
  ('ing-beef-chuck', 'vit_b12_mcg', 2.4),
  ('ing-beef-chuck', 'omega_3_mg', 45),
  ('ing-beef-chuck', 'epa_mg', 2),
  ('ing-beef-chuck', 'dha_mg', 1),
  ('ing-beef-chuck', 'omega_6_g', 0.42),
  ('ing-beef-heart', 'energy_kcal', 112),
  ('ing-beef-heart', 'protein_g', 17.7),
  ('ing-beef-heart', 'fat_g', 3.9),
  ('ing-beef-heart', 'carbs_g', 0.1),
  ('ing-beef-heart', 'fiber_g', 0),
  ('ing-beef-heart', 'moisture_g', 77.1),
  ('ing-beef-heart', 'ca_g', 0.007),
  ('ing-beef-heart', 'p_g', 0.212),
  ('ing-beef-heart', 'mg_mg', 21),
  ('ing-beef-heart', 'k_mg', 287),
  ('ing-beef-heart', 'na_mg', 98),
  ('ing-beef-heart', 'fe_mg', 4.3),
  ('ing-beef-heart', 'zn_mg', 1.7),
  ('ing-beef-heart', 'cu_mg', 0.4),
  ('ing-beef-heart', 'mn_mg', 0.035),
  ('ing-beef-heart', 'se_mcg', 21.8),
  ('ing-beef-heart', 'vit_a_iu', 0),
  ('ing-beef-heart', 'vit_e_mg', 0.22),
  ('ing-beef-heart', 'vit_b1_mg', 0.24),
  ('ing-beef-heart', 'vit_b2_mg', 0.91),
  ('ing-beef-heart', 'vit_b6_mg', 0.28),
  ('ing-beef-heart', 'vit_b12_mcg', 8.55),
  ('ing-beef-heart', 'omega_3_mg', 120),
  ('ing-beef-heart', 'omega_6_g', 0.72),
  ('ing-chicken-breast', 'energy_kcal', 120),
  ('ing-chicken-breast', 'protein_g', 22.5),
  ('ing-chicken-breast', 'fat_g', 2.6),
  ('ing-chicken-breast', 'carbs_g', 0),
  ('ing-chicken-breast', 'fiber_g', 0),
  ('ing-chicken-breast', 'moisture_g', 73.9),
  ('ing-chicken-breast', 'ca_g', 0.005),
  ('ing-chicken-breast', 'p_g', 0.213),
  ('ing-chicken-breast', 'mg_mg', 28),
  ('ing-chicken-breast', 'k_mg', 334),
  ('ing-chicken-breast', 'na_mg', 45),
  ('ing-chicken-breast', 'fe_mg', 0.37),
  ('ing-chicken-breast', 'zn_mg', 0.68),
  ('ing-chicken-breast', 'cu_mg', 0.04),
  ('ing-chicken-breast', 'mn_mg', 0.01),
  ('ing-chicken-breast', 'i_mcg', 1.5),
  ('ing-chicken-breast', 'se_mcg', 22.8),
  ('ing-chicken-breast', 'vit_a_iu', 30),
  ('ing-chicken-breast', 'vit_d_iu', 5),
  ('ing-chicken-breast', 'vit_e_mg', 0.56),
  ('ing-chicken-breast', 'vit_k_mcg', 0.3),
  ('ing-chicken-breast', 'vit_b1_mg', 0.09),
  ('ing-chicken-breast', 'vit_b2_mg', 0.18),
  ('ing-chicken-breast', 'vit_b6_mg', 0.81),
  ('ing-chicken-breast', 'vit_b12_mcg', 0.21),
  ('ing-chicken-breast', 'omega_3_mg', 35),
  ('ing-chicken-breast', 'epa_mg', 4),
  ('ing-chicken-breast', 'dha_mg', 10),
  ('ing-chicken-breast', 'omega_6_g', 0.45),
  ('ing-turkey-thigh', 'energy_kcal', 144),
  ('ing-turkey-thigh', 'protein_g', 19.5),
  ('ing-turkey-thigh', 'fat_g', 7),
  ('ing-turkey-thigh', 'carbs_g', 0),
  ('ing-turkey-thigh', 'fiber_g', 0),
  ('ing-turkey-thigh', 'moisture_g', 72.5),
  ('ing-turkey-thigh', 'ca_g', 0.012),
  ('ing-turkey-thigh', 'p_g', 0.19),
  ('ing-turkey-thigh', 'mg_mg', 23),
  ('ing-turkey-thigh', 'k_mg', 265),
  ('ing-turkey-thigh', 'na_mg', 92),
  ('ing-turkey-thigh', 'fe_mg', 1.5),
  ('ing-turkey-thigh', 'zn_mg', 2.7),
  ('ing-turkey-thigh', 'cu_mg', 0.14),
  ('ing-turkey-thigh', 'mn_mg', 0.02),
  ('ing-turkey-thigh', 'i_mcg', 2),
  ('ing-turkey-thigh', 'se_mcg', 23),
  ('ing-turkey-thigh', 'vit_a_iu', 45),
  ('ing-turkey-thigh', 'vit_d_iu', 14),
  ('ing-turkey-thigh', 'vit_e_mg', 0.3),
  ('ing-turkey-thigh', 'vit_k_mcg', 0.4),
  ('ing-turkey-thigh', 'vit_b1_mg', 0.06),
  ('ing-turkey-thigh', 'vit_b2_mg', 0.22),
  ('ing-turkey-thigh', 'vit_b6_mg', 0.46),
  ('ing-turkey-thigh', 'vit_b12_mcg', 1.4),
  ('ing-turkey-thigh', 'omega_3_mg', 90),
  ('ing-turkey-thigh', 'epa_mg', 5),
  ('ing-turkey-thigh', 'dha_mg', 15),
  ('ing-turkey-thigh', 'omega_6_g', 1.4),
  ('ing-duck-breast', 'energy_kcal', 135),
  ('ing-duck-breast', 'protein_g', 18.3),
  ('ing-duck-breast', 'fat_g', 6),
  ('ing-duck-breast', 'carbs_g', 0),
  ('ing-duck-breast', 'fiber_g', 0),
  ('ing-duck-breast', 'moisture_g', 74.5),
  ('ing-duck-breast', 'ca_g', 0.011),
  ('ing-duck-breast', 'p_g', 0.203),
  ('ing-duck-breast', 'mg_mg', 19),
  ('ing-duck-breast', 'k_mg', 271),
  ('ing-duck-breast', 'na_mg', 74),
  ('ing-duck-breast', 'fe_mg', 2.4),
  ('ing-duck-breast', 'zn_mg', 1.9),
  ('ing-duck-breast', 'cu_mg', 0.25),
  ('ing-duck-breast', 'mn_mg', 0.02),
  ('ing-duck-breast', 'se_mcg', 13.9),
  ('ing-duck-breast', 'vit_a_iu', 77),
  ('ing-duck-breast', 'vit_d_iu', 4),
  ('ing-duck-breast', 'vit_e_mg', 0.7),
  ('ing-duck-breast', 'vit_k_mcg', 2.5),
  ('ing-duck-breast', 'vit_b1_mg', 0.36),
  ('ing-duck-breast', 'vit_b2_mg', 0.45),
  ('ing-duck-breast', 'vit_b6_mg', 0.34),
  ('ing-duck-breast', 'vit_b12_mcg', 0.4),
  ('ing-duck-breast', 'omega_3_mg', 110),
  ('ing-duck-breast', 'epa_mg', 10),
  ('ing-duck-breast', 'dha_mg', 15),
  ('ing-duck-breast', 'omega_6_g', 0.75),
  ('ing-lamb-shoulder', 'energy_kcal', 190),
  ('ing-lamb-shoulder', 'protein_g', 17.5),
  ('ing-lamb-shoulder', 'fat_g', 13),
  ('ing-lamb-shoulder', 'carbs_g', 0),
  ('ing-lamb-shoulder', 'fiber_g', 0),
  ('ing-lamb-shoulder', 'moisture_g', 68.4),
  ('ing-lamb-shoulder', 'ca_g', 0.015),
  ('ing-lamb-shoulder', 'p_g', 0.168),
  ('ing-lamb-shoulder', 'mg_mg', 21),
  ('ing-lamb-shoulder', 'k_mg', 256),
  ('ing-lamb-shoulder', 'na_mg', 72),
  ('ing-lamb-shoulder', 'fe_mg', 1.7),
  ('ing-lamb-shoulder', 'zn_mg', 3.8),
  ('ing-lamb-shoulder', 'cu_mg', 0.12),
  ('ing-lamb-shoulder', 'mn_mg', 0.02),
  ('ing-lamb-shoulder', 'i_mcg', 2.5),
  ('ing-lamb-shoulder', 'se_mcg', 21),
  ('ing-lamb-shoulder', 'vit_a_iu', 20),
  ('ing-lamb-shoulder', 'vit_d_iu', 4),
  ('ing-lamb-shoulder', 'vit_e_mg', 0.2),
  ('ing-lamb-shoulder', 'vit_k_mcg', 3.8),
  ('ing-lamb-shoulder', 'vit_b1_mg', 0.12),
  ('ing-lamb-shoulder', 'vit_b2_mg', 0.21),
  ('ing-lamb-shoulder', 'vit_b6_mg', 0.16),
  ('ing-lamb-shoulder', 'vit_b12_mcg', 2.6),
  ('ing-lamb-shoulder', 'omega_3_mg', 160),
  ('ing-lamb-shoulder', 'epa_mg', 18),
  ('ing-lamb-shoulder', 'dha_mg', 12),
  ('ing-lamb-shoulder', 'omega_6_g', 0.8),
  ('ing-pork-loin', 'energy_kcal', 143),
  ('ing-pork-loin', 'protein_g', 21.4),
  ('ing-pork-loin', 'fat_g', 5.7),
  ('ing-pork-loin', 'carbs_g', 0),
  ('ing-pork-loin', 'fiber_g', 0),
  ('ing-pork-loin', 'moisture_g', 71.8),
  ('ing-pork-loin', 'ca_g', 0.006),
  ('ing-pork-loin', 'p_g', 0.211),
  ('ing-pork-loin', 'mg_mg', 23),
  ('ing-pork-loin', 'k_mg', 369),
  ('ing-pork-loin', 'na_mg', 52),
  ('ing-pork-loin', 'fe_mg', 0.8),
  ('ing-pork-loin', 'zn_mg', 1.9),
  ('ing-pork-loin', 'cu_mg', 0.06),
  ('ing-pork-loin', 'mn_mg', 0.01),
  ('ing-pork-loin', 'i_mcg', 1.8),
  ('ing-pork-loin', 'se_mcg', 32),
  ('ing-pork-loin', 'vit_a_iu', 7),
  ('ing-pork-loin', 'vit_d_iu', 22),
  ('ing-pork-loin', 'vit_e_mg', 0.24),
  ('ing-pork-loin', 'vit_k_mcg', 0),
  ('ing-pork-loin', 'vit_b1_mg', 0.85),
  ('ing-pork-loin', 'vit_b2_mg', 0.25),
  ('ing-pork-loin', 'vit_b6_mg', 0.56),
  ('ing-pork-loin', 'vit_b12_mcg', 0.65),
  ('ing-pork-loin', 'omega_3_mg', 40),
  ('ing-pork-loin', 'epa_mg', 2),
  ('ing-pork-loin', 'dha_mg', 5),
  ('ing-pork-loin', 'omega_6_g', 0.62),
  ('ing-venison-muscle', 'energy_kcal', 120),
  ('ing-venison-muscle', 'protein_g', 22.9),
  ('ing-venison-muscle', 'fat_g', 2.4),
  ('ing-venison-muscle', 'carbs_g', 0),
  ('ing-venison-muscle', 'fiber_g', 0),
  ('ing-venison-muscle', 'moisture_g', 73.6),
  ('ing-venison-muscle', 'ca_g', 0.005),
  ('ing-venison-muscle', 'p_g', 0.202),
  ('ing-venison-muscle', 'mg_mg', 23),
  ('ing-venison-muscle', 'k_mg', 318),
  ('ing-venison-muscle', 'na_mg', 51),
  ('ing-venison-muscle', 'fe_mg', 3.4),
  ('ing-venison-muscle', 'zn_mg', 2.1),
  ('ing-venison-muscle', 'cu_mg', 0.26),
  ('ing-venison-muscle', 'mn_mg', 0.04),
  ('ing-venison-muscle', 'se_mcg', 9.7),
  ('ing-venison-muscle', 'vit_a_iu', 0),
  ('ing-venison-muscle', 'vit_e_mg', 0.2),
  ('ing-venison-muscle', 'vit_b1_mg', 0.22),
  ('ing-venison-muscle', 'vit_b2_mg', 0.48),
  ('ing-venison-muscle', 'vit_b6_mg', 0.38),
  ('ing-venison-muscle', 'vit_b12_mcg', 6.3),
  ('ing-venison-muscle', 'omega_3_mg', 95),
  ('ing-venison-muscle', 'omega_6_g', 0.36),
  ('ing-rabbit-muscle', 'energy_kcal', 136),
  ('ing-rabbit-muscle', 'protein_g', 20.1),
  ('ing-rabbit-muscle', 'fat_g', 5.5),
  ('ing-rabbit-muscle', 'carbs_g', 0),
  ('ing-rabbit-muscle', 'fiber_g', 0),
  ('ing-rabbit-muscle', 'moisture_g', 72.8),
  ('ing-rabbit-muscle', 'ca_g', 0.013),
  ('ing-rabbit-muscle', 'p_g', 0.213),
  ('ing-rabbit-muscle', 'mg_mg', 19),
  ('ing-rabbit-muscle', 'k_mg', 330),
  ('ing-rabbit-muscle', 'na_mg', 41),
  ('ing-rabbit-muscle', 'fe_mg', 1.57),
  ('ing-rabbit-muscle', 'zn_mg', 1.57),
  ('ing-rabbit-muscle', 'cu_mg', 0.14),
  ('ing-rabbit-muscle', 'mn_mg', 0.03),
  ('ing-rabbit-muscle', 'se_mcg', 23.7),
  ('ing-rabbit-muscle', 'vit_a_iu', 0),
  ('ing-rabbit-muscle', 'vit_b1_mg', 0.1),
  ('ing-rabbit-muscle', 'vit_b2_mg', 0.15),
  ('ing-rabbit-muscle', 'vit_b6_mg', 0.5),
  ('ing-rabbit-muscle', 'vit_b12_mcg', 7.16),
  ('ing-rabbit-muscle', 'omega_3_mg', 120),
  ('ing-rabbit-muscle', 'omega_6_g', 0.92),
  ('ing-beef-green-tripe', 'energy_kcal', 94),
  ('ing-beef-green-tripe', 'protein_g', 12.1),
  ('ing-beef-green-tripe', 'fat_g', 4.5),
  ('ing-beef-green-tripe', 'carbs_g', 0),
  ('ing-beef-green-tripe', 'fiber_g', 0.4),
  ('ing-beef-green-tripe', 'moisture_g', 82),
  ('ing-beef-green-tripe', 'ca_g', 0.075),
  ('ing-beef-green-tripe', 'p_g', 0.068),
  ('ing-beef-green-tripe', 'mg_mg', 14),
  ('ing-beef-green-tripe', 'k_mg', 67),
  ('ing-beef-green-tripe', 'na_mg', 97),
  ('ing-beef-green-tripe', 'fe_mg', 0.85),
  ('ing-beef-green-tripe', 'zn_mg', 1.42),
  ('ing-beef-green-tripe', 'cu_mg', 0.07),
  ('ing-beef-green-tripe', 'mn_mg', 0.5),
  ('ing-beef-green-tripe', 'se_mcg', 12.5),
  ('ing-beef-green-tripe', 'vit_a_iu', 0),
  ('ing-beef-green-tripe', 'vit_e_mg', 0.15),
  ('ing-beef-green-tripe', 'vit_b1_mg', 0.01),
  ('ing-beef-green-tripe', 'vit_b2_mg', 0.06),
  ('ing-beef-green-tripe', 'vit_b6_mg', 0.02),
  ('ing-beef-green-tripe', 'vit_b12_mcg', 1.39),
  ('ing-beef-green-tripe', 'omega_3_mg', 70),
  ('ing-beef-green-tripe', 'omega_6_g', 0.15),
  ('ing-chicken-necks', 'energy_kcal', 195),
  ('ing-chicken-necks', 'protein_g', 14.5),
  ('ing-chicken-necks', 'fat_g', 14.5),
  ('ing-chicken-necks', 'carbs_g', 0),
  ('ing-chicken-necks', 'fiber_g', 0),
  ('ing-chicken-necks', 'moisture_g', 66),
  ('ing-chicken-necks', 'ca_g', 1.55),
  ('ing-chicken-necks', 'p_g', 0.85),
  ('ing-chicken-necks', 'mg_mg', 28),
  ('ing-chicken-necks', 'k_mg', 155),
  ('ing-chicken-necks', 'na_mg', 72),
  ('ing-chicken-necks', 'fe_mg', 1.2),
  ('ing-chicken-necks', 'zn_mg', 1.7),
  ('ing-chicken-necks', 'cu_mg', 0.06),
  ('ing-chicken-necks', 'mn_mg', 0.02),
  ('ing-chicken-necks', 'i_mcg', 2),
  ('ing-chicken-necks', 'se_mcg', 13),
  ('ing-chicken-necks', 'vit_a_iu', 95),
  ('ing-chicken-necks', 'vit_d_iu', 12),
  ('ing-chicken-necks', 'vit_e_mg', 0.3),
  ('ing-chicken-necks', 'vit_k_mcg', 2),
  ('ing-chicken-necks', 'vit_b1_mg', 0.05),
  ('ing-chicken-necks', 'vit_b2_mg', 0.13),
  ('ing-chicken-necks', 'vit_b6_mg', 0.22),
  ('ing-chicken-necks', 'vit_b12_mcg', 0.35),
  ('ing-chicken-necks', 'omega_3_mg', 110),
  ('ing-chicken-necks', 'omega_6_g', 2.4),
  ('ing-chicken-feet', 'energy_kcal', 215),
  ('ing-chicken-feet', 'protein_g', 19.4),
  ('ing-chicken-feet', 'fat_g', 14.6),
  ('ing-chicken-feet', 'carbs_g', 0.2),
  ('ing-chicken-feet', 'fiber_g', 0),
  ('ing-chicken-feet', 'moisture_g', 65.8),
  ('ing-chicken-feet', 'ca_g', 1.35),
  ('ing-chicken-feet', 'p_g', 0.72),
  ('ing-chicken-feet', 'mg_mg', 22),
  ('ing-chicken-feet', 'k_mg', 31),
  ('ing-chicken-feet', 'na_mg', 67),
  ('ing-chicken-feet', 'fe_mg', 0.91),
  ('ing-chicken-feet', 'zn_mg', 0.69),
  ('ing-chicken-feet', 'cu_mg', 0.1),
  ('ing-chicken-feet', 'mn_mg', 0.01),
  ('ing-chicken-feet', 'se_mcg', 3.6),
  ('ing-chicken-feet', 'vit_a_iu', 100),
  ('ing-chicken-feet', 'vit_d_iu', 8),
  ('ing-chicken-feet', 'vit_e_mg', 0.27),
  ('ing-chicken-feet', 'vit_k_mcg', 0.2),
  ('ing-chicken-feet', 'vit_b1_mg', 0.06),
  ('ing-chicken-feet', 'vit_b2_mg', 0.2),
  ('ing-chicken-feet', 'vit_b6_mg', 0.01),
  ('ing-chicken-feet', 'vit_b12_mcg', 0.47),
  ('ing-chicken-feet', 'omega_3_mg', 180),
  ('ing-chicken-feet', 'omega_6_g', 2.5),
  ('ing-duck-necks', 'energy_kcal', 205),
  ('ing-duck-necks', 'protein_g', 15.2),
  ('ing-duck-necks', 'fat_g', 15.5),
  ('ing-duck-necks', 'carbs_g', 0),
  ('ing-duck-necks', 'fiber_g', 0),
  ('ing-duck-necks', 'moisture_g', 64),
  ('ing-duck-necks', 'ca_g', 1.85),
  ('ing-duck-necks', 'p_g', 0.98),
  ('ing-duck-necks', 'mg_mg', 30),
  ('ing-duck-necks', 'k_mg', 165),
  ('ing-duck-necks', 'na_mg', 70),
  ('ing-duck-necks', 'fe_mg', 1.8),
  ('ing-duck-necks', 'zn_mg', 1.8),
  ('ing-duck-necks', 'cu_mg', 0.14),
  ('ing-duck-necks', 'mn_mg', 0.02),
  ('ing-duck-necks', 'se_mcg', 14),
  ('ing-duck-necks', 'vit_a_iu', 85),
  ('ing-duck-necks', 'vit_e_mg', 0.4),
  ('ing-duck-necks', 'vit_b1_mg', 0.15),
  ('ing-duck-necks', 'vit_b2_mg', 0.24),
  ('ing-duck-necks', 'vit_b6_mg', 0.2),
  ('ing-duck-necks', 'vit_b12_mcg', 0.4),
  ('ing-duck-necks', 'omega_3_mg', 120),
  ('ing-duck-necks', 'omega_6_g', 1.8),
  ('ing-lamb-ribs', 'energy_kcal', 245),
  ('ing-lamb-ribs', 'protein_g', 15),
  ('ing-lamb-ribs', 'fat_g', 19.5),
  ('ing-lamb-ribs', 'carbs_g', 0),
  ('ing-lamb-ribs', 'fiber_g', 0),
  ('ing-lamb-ribs', 'moisture_g', 58),
  ('ing-lamb-ribs', 'ca_g', 2.15),
  ('ing-lamb-ribs', 'p_g', 1.1),
  ('ing-lamb-ribs', 'mg_mg', 36),
  ('ing-lamb-ribs', 'k_mg', 195),
  ('ing-lamb-ribs', 'na_mg', 68),
  ('ing-lamb-ribs', 'fe_mg', 1.5),
  ('ing-lamb-ribs', 'zn_mg', 3.1),
  ('ing-lamb-ribs', 'cu_mg', 0.1),
  ('ing-lamb-ribs', 'mn_mg', 0.02),
  ('ing-lamb-ribs', 'i_mcg', 2),
  ('ing-lamb-ribs', 'se_mcg', 18),
  ('ing-lamb-ribs', 'vit_a_iu', 20),
  ('ing-lamb-ribs', 'vit_d_iu', 4),
  ('ing-lamb-ribs', 'vit_e_mg', 0.2),
  ('ing-lamb-ribs', 'vit_k_mcg', 3),
  ('ing-lamb-ribs', 'vit_b1_mg', 0.09),
  ('ing-lamb-ribs', 'vit_b2_mg', 0.18),
  ('ing-lamb-ribs', 'vit_b6_mg', 0.12),
  ('ing-lamb-ribs', 'vit_b12_mcg', 2.1),
  ('ing-lamb-ribs', 'omega_3_mg', 150),
  ('ing-lamb-ribs', 'omega_6_g', 0.85),
  ('ing-beef-trachea', 'energy_kcal', 145),
  ('ing-beef-trachea', 'protein_g', 18),
  ('ing-beef-trachea', 'fat_g', 7.5),
  ('ing-beef-trachea', 'carbs_g', 0),
  ('ing-beef-trachea', 'fiber_g', 0),
  ('ing-beef-trachea', 'moisture_g', 72),
  ('ing-beef-trachea', 'ca_g', 0.42),
  ('ing-beef-trachea', 'p_g', 0.24),
  ('ing-beef-trachea', 'mg_mg', 16),
  ('ing-beef-trachea', 'k_mg', 130),
  ('ing-beef-trachea', 'na_mg', 115),
  ('ing-beef-trachea', 'fe_mg', 1.4),
  ('ing-beef-trachea', 'zn_mg', 1.5),
  ('ing-beef-trachea', 'cu_mg', 0.08),
  ('ing-beef-trachea', 'mn_mg', 0.02),
  ('ing-beef-trachea', 'se_mcg', 10),
  ('ing-beef-trachea', 'vit_a_iu', 10),
  ('ing-beef-trachea', 'vit_b1_mg', 0.04),
  ('ing-beef-trachea', 'vit_b2_mg', 0.12),
  ('ing-beef-trachea', 'vit_b6_mg', 0.1),
  ('ing-beef-trachea', 'vit_b12_mcg', 1.2),
  ('ing-beef-trachea', 'omega_3_mg', 40),
  ('ing-beef-trachea', 'omega_6_g', 0.2),
  ('ing-beef-liver', 'energy_kcal', 135),
  ('ing-beef-liver', 'protein_g', 20.4),
  ('ing-beef-liver', 'fat_g', 3.6),
  ('ing-beef-liver', 'carbs_g', 3.9),
  ('ing-beef-liver', 'fiber_g', 0),
  ('ing-beef-liver', 'moisture_g', 70.8),
  ('ing-beef-liver', 'ca_g', 0.005),
  ('ing-beef-liver', 'p_g', 0.387),
  ('ing-beef-liver', 'mg_mg', 18),
  ('ing-beef-liver', 'k_mg', 313),
  ('ing-beef-liver', 'na_mg', 69),
  ('ing-beef-liver', 'fe_mg', 4.9),
  ('ing-beef-liver', 'zn_mg', 4),
  ('ing-beef-liver', 'cu_mg', 9.76),
  ('ing-beef-liver', 'mn_mg', 0.31),
  ('ing-beef-liver', 'i_mcg', 14),
  ('ing-beef-liver', 'se_mcg', 39.7),
  ('ing-beef-liver', 'vit_a_iu', 16898),
  ('ing-beef-liver', 'vit_d_iu', 49),
  ('ing-beef-liver', 'vit_e_mg', 0.38),
  ('ing-beef-liver', 'vit_k_mcg', 3.1),
  ('ing-beef-liver', 'vit_b1_mg', 0.19),
  ('ing-beef-liver', 'vit_b2_mg', 2.75),
  ('ing-beef-liver', 'vit_b6_mg', 1.08),
  ('ing-beef-liver', 'vit_b12_mcg', 59.3),
  ('ing-beef-liver', 'omega_3_mg', 110),
  ('ing-beef-liver', 'epa_mg', 12),
  ('ing-beef-liver', 'dha_mg', 24),
  ('ing-beef-liver', 'omega_6_g', 0.45),
  ('ing-chicken-liver', 'energy_kcal', 119),
  ('ing-chicken-liver', 'protein_g', 16.9),
  ('ing-chicken-liver', 'fat_g', 4.8),
  ('ing-chicken-liver', 'carbs_g', 0.7),
  ('ing-chicken-liver', 'fiber_g', 0),
  ('ing-chicken-liver', 'moisture_g', 76.5),
  ('ing-chicken-liver', 'ca_g', 0.008),
  ('ing-chicken-liver', 'p_g', 0.297),
  ('ing-chicken-liver', 'mg_mg', 19),
  ('ing-chicken-liver', 'k_mg', 230),
  ('ing-chicken-liver', 'na_mg', 71),
  ('ing-chicken-liver', 'fe_mg', 8.99),
  ('ing-chicken-liver', 'zn_mg', 2.67),
  ('ing-chicken-liver', 'cu_mg', 0.49),
  ('ing-chicken-liver', 'mn_mg', 0.26),
  ('ing-chicken-liver', 'i_mcg', 10),
  ('ing-chicken-liver', 'se_mcg', 54.6),
  ('ing-chicken-liver', 'vit_a_iu', 11078),
  ('ing-chicken-liver', 'vit_d_iu', 16),
  ('ing-chicken-liver', 'vit_e_mg', 0.7),
  ('ing-chicken-liver', 'vit_k_mcg', 0),
  ('ing-chicken-liver', 'vit_b1_mg', 0.3),
  ('ing-chicken-liver', 'vit_b2_mg', 1.78),
  ('ing-chicken-liver', 'vit_b6_mg', 0.85),
  ('ing-chicken-liver', 'vit_b12_mcg', 16.58),
  ('ing-chicken-liver', 'omega_3_mg', 100),
  ('ing-chicken-liver', 'epa_mg', 15),
  ('ing-chicken-liver', 'dha_mg', 38),
  ('ing-chicken-liver', 'omega_6_g', 0.78),
  ('ing-lamb-liver', 'energy_kcal', 139),
  ('ing-lamb-liver', 'protein_g', 20.4),
  ('ing-lamb-liver', 'fat_g', 5),
  ('ing-lamb-liver', 'carbs_g', 1.8),
  ('ing-lamb-liver', 'fiber_g', 0),
  ('ing-lamb-liver', 'moisture_g', 71.4),
  ('ing-lamb-liver', 'ca_g', 0.007),
  ('ing-lamb-liver', 'p_g', 0.364),
  ('ing-lamb-liver', 'mg_mg', 19),
  ('ing-lamb-liver', 'k_mg', 313),
  ('ing-lamb-liver', 'na_mg', 70),
  ('ing-lamb-liver', 'fe_mg', 7.37),
  ('ing-lamb-liver', 'zn_mg', 4.66),
  ('ing-lamb-liver', 'cu_mg', 6.98),
  ('ing-lamb-liver', 'mn_mg', 0.18),
  ('ing-lamb-liver', 'i_mcg', 12),
  ('ing-lamb-liver', 'se_mcg', 82.4),
  ('ing-lamb-liver', 'vit_a_iu', 24614),
  ('ing-lamb-liver', 'vit_d_iu', 25),
  ('ing-lamb-liver', 'vit_e_mg', 0.45),
  ('ing-lamb-liver', 'vit_k_mcg', 3),
  ('ing-lamb-liver', 'vit_b1_mg', 0.34),
  ('ing-lamb-liver', 'vit_b2_mg', 3.63),
  ('ing-lamb-liver', 'vit_b6_mg', 0.9),
  ('ing-lamb-liver', 'vit_b12_mcg', 90.05),
  ('ing-lamb-liver', 'omega_3_mg', 180),
  ('ing-lamb-liver', 'omega_6_g', 0.52),
  ('ing-beef-kidney', 'energy_kcal', 99),
  ('ing-beef-kidney', 'protein_g', 17.4),
  ('ing-beef-kidney', 'fat_g', 3.1),
  ('ing-beef-kidney', 'carbs_g', 0.3),
  ('ing-beef-kidney', 'fiber_g', 0),
  ('ing-beef-kidney', 'moisture_g', 77.9),
  ('ing-beef-kidney', 'ca_g', 0.013),
  ('ing-beef-kidney', 'p_g', 0.257),
  ('ing-beef-kidney', 'mg_mg', 17),
  ('ing-beef-kidney', 'k_mg', 262),
  ('ing-beef-kidney', 'na_mg', 182),
  ('ing-beef-kidney', 'fe_mg', 4.6),
  ('ing-beef-kidney', 'zn_mg', 1.92),
  ('ing-beef-kidney', 'cu_mg', 0.43),
  ('ing-beef-kidney', 'mn_mg', 0.14),
  ('ing-beef-kidney', 'i_mcg', 11),
  ('ing-beef-kidney', 'se_mcg', 141),
  ('ing-beef-kidney', 'vit_a_iu', 1397),
  ('ing-beef-kidney', 'vit_d_iu', 45),
  ('ing-beef-kidney', 'vit_e_mg', 0.22),
  ('ing-beef-kidney', 'vit_k_mcg', 0),
  ('ing-beef-kidney', 'vit_b1_mg', 0.36),
  ('ing-beef-kidney', 'vit_b2_mg', 2.84),
  ('ing-beef-kidney', 'vit_b6_mg', 0.67),
  ('ing-beef-kidney', 'vit_b12_mcg', 27.5),
  ('ing-beef-kidney', 'omega_3_mg', 85),
  ('ing-beef-kidney', 'omega_6_g', 0.3),
  ('ing-beef-spleen', 'energy_kcal', 105),
  ('ing-beef-spleen', 'protein_g', 18.3),
  ('ing-beef-spleen', 'fat_g', 3),
  ('ing-beef-spleen', 'carbs_g', 0),
  ('ing-beef-spleen', 'fiber_g', 0),
  ('ing-beef-spleen', 'moisture_g', 77.2),
  ('ing-beef-spleen', 'ca_g', 0.009),
  ('ing-beef-spleen', 'p_g', 0.296),
  ('ing-beef-spleen', 'mg_mg', 22),
  ('ing-beef-spleen', 'k_mg', 429),
  ('ing-beef-spleen', 'na_mg', 85),
  ('ing-beef-spleen', 'fe_mg', 44.55),
  ('ing-beef-spleen', 'zn_mg', 2.11),
  ('ing-beef-spleen', 'cu_mg', 0.17),
  ('ing-beef-spleen', 'mn_mg', 0.08),
  ('ing-beef-spleen', 'se_mcg', 62.2),
  ('ing-beef-spleen', 'vit_a_iu', 0),
  ('ing-beef-spleen', 'vit_b1_mg', 0.05),
  ('ing-beef-spleen', 'vit_b2_mg', 0.37),
  ('ing-beef-spleen', 'vit_b6_mg', 0.07),
  ('ing-beef-spleen', 'vit_b12_mcg', 5.68),
  ('ing-beef-spleen', 'omega_3_mg', 65),
  ('ing-beef-spleen', 'omega_6_g', 0.22),
  ('ing-lamb-kidney', 'energy_kcal', 97),
  ('ing-lamb-kidney', 'protein_g', 15.7),
  ('ing-lamb-kidney', 'fat_g', 3),
  ('ing-lamb-kidney', 'carbs_g', 0.8),
  ('ing-lamb-kidney', 'fiber_g', 0),
  ('ing-lamb-kidney', 'moisture_g', 79.2),
  ('ing-lamb-kidney', 'ca_g', 0.013),
  ('ing-lamb-kidney', 'p_g', 0.246),
  ('ing-lamb-kidney', 'mg_mg', 17),
  ('ing-lamb-kidney', 'k_mg', 277),
  ('ing-lamb-kidney', 'na_mg', 156),
  ('ing-lamb-kidney', 'fe_mg', 7.38),
  ('ing-lamb-kidney', 'zn_mg', 2.24),
  ('ing-lamb-kidney', 'cu_mg', 0.45),
  ('ing-lamb-kidney', 'mn_mg', 0.12),
  ('ing-lamb-kidney', 'i_mcg', 10),
  ('ing-lamb-kidney', 'se_mcg', 127),
  ('ing-lamb-kidney', 'vit_a_iu', 317),
  ('ing-lamb-kidney', 'vit_d_iu', 30),
  ('ing-lamb-kidney', 'vit_e_mg', 0.2),
  ('ing-lamb-kidney', 'vit_b1_mg', 0.62),
  ('ing-lamb-kidney', 'vit_b2_mg', 2.24),
  ('ing-lamb-kidney', 'vit_b6_mg', 0.21),
  ('ing-lamb-kidney', 'vit_b12_mcg', 52.4),
  ('ing-lamb-kidney', 'omega_3_mg', 110),
  ('ing-lamb-kidney', 'omega_6_g', 0.25),
  ('ing-atlantic-salmon', 'energy_kcal', 208),
  ('ing-atlantic-salmon', 'protein_g', 20.4),
  ('ing-atlantic-salmon', 'fat_g', 13.4),
  ('ing-atlantic-salmon', 'carbs_g', 0),
  ('ing-atlantic-salmon', 'fiber_g', 0),
  ('ing-atlantic-salmon', 'moisture_g', 64.9),
  ('ing-atlantic-salmon', 'ca_g', 0.009),
  ('ing-atlantic-salmon', 'p_g', 0.24),
  ('ing-atlantic-salmon', 'mg_mg', 27),
  ('ing-atlantic-salmon', 'k_mg', 363),
  ('ing-atlantic-salmon', 'na_mg', 59),
  ('ing-atlantic-salmon', 'fe_mg', 0.34),
  ('ing-atlantic-salmon', 'zn_mg', 0.36),
  ('ing-atlantic-salmon', 'cu_mg', 0.04),
  ('ing-atlantic-salmon', 'mn_mg', 0.01),
  ('ing-atlantic-salmon', 'i_mcg', 26),
  ('ing-atlantic-salmon', 'se_mcg', 24),
  ('ing-atlantic-salmon', 'vit_a_iu', 193),
  ('ing-atlantic-salmon', 'vit_d_iu', 441),
  ('ing-atlantic-salmon', 'vit_e_mg', 3.55),
  ('ing-atlantic-salmon', 'vit_k_mcg', 0.5),
  ('ing-atlantic-salmon', 'vit_b1_mg', 0.21),
  ('ing-atlantic-salmon', 'vit_b2_mg', 0.16),
  ('ing-atlantic-salmon', 'vit_b6_mg', 0.64),
  ('ing-atlantic-salmon', 'vit_b12_mcg', 3.23),
  ('ing-atlantic-salmon', 'omega_3_mg', 2260),
  ('ing-atlantic-salmon', 'epa_mg', 862),
  ('ing-atlantic-salmon', 'dha_mg', 1104),
  ('ing-atlantic-salmon', 'omega_6_g', 1.4),
  ('ing-sardines-whole', 'energy_kcal', 185),
  ('ing-sardines-whole', 'protein_g', 20.9),
  ('ing-sardines-whole', 'fat_g', 10.5),
  ('ing-sardines-whole', 'carbs_g', 0),
  ('ing-sardines-whole', 'fiber_g', 0),
  ('ing-sardines-whole', 'moisture_g', 67),
  ('ing-sardines-whole', 'ca_g', 0.382),
  ('ing-sardines-whole', 'p_g', 0.49),
  ('ing-sardines-whole', 'mg_mg', 39),
  ('ing-sardines-whole', 'k_mg', 397),
  ('ing-sardines-whole', 'na_mg', 115),
  ('ing-sardines-whole', 'fe_mg', 2.9),
  ('ing-sardines-whole', 'zn_mg', 1.31),
  ('ing-sardines-whole', 'cu_mg', 0.19),
  ('ing-sardines-whole', 'mn_mg', 0.11),
  ('ing-sardines-whole', 'i_mcg', 36),
  ('ing-sardines-whole', 'se_mcg', 52.7),
  ('ing-sardines-whole', 'vit_a_iu', 108),
  ('ing-sardines-whole', 'vit_d_iu', 272),
  ('ing-sardines-whole', 'vit_e_mg', 2.04),
  ('ing-sardines-whole', 'vit_k_mcg', 2.6),
  ('ing-sardines-whole', 'vit_b1_mg', 0.08),
  ('ing-sardines-whole', 'vit_b2_mg', 0.23),
  ('ing-sardines-whole', 'vit_b6_mg', 0.17),
  ('ing-sardines-whole', 'vit_b12_mcg', 8.94),
  ('ing-sardines-whole', 'omega_3_mg', 1480),
  ('ing-sardines-whole', 'epa_mg', 473),
  ('ing-sardines-whole', 'dha_mg', 509),
  ('ing-sardines-whole', 'omega_6_g', 0.4),
  ('ing-mackerel', 'energy_kcal', 205),
  ('ing-mackerel', 'protein_g', 18.6),
  ('ing-mackerel', 'fat_g', 13.9),
  ('ing-mackerel', 'carbs_g', 0),
  ('ing-mackerel', 'fiber_g', 0),
  ('ing-mackerel', 'moisture_g', 63.6),
  ('ing-mackerel', 'ca_g', 0.012),
  ('ing-mackerel', 'p_g', 0.217),
  ('ing-mackerel', 'mg_mg', 76),
  ('ing-mackerel', 'k_mg', 314),
  ('ing-mackerel', 'na_mg', 90),
  ('ing-mackerel', 'fe_mg', 1.63),
  ('ing-mackerel', 'zn_mg', 0.63),
  ('ing-mackerel', 'cu_mg', 0.07),
  ('ing-mackerel', 'mn_mg', 0.02),
  ('ing-mackerel', 'i_mcg', 49),
  ('ing-mackerel', 'se_mcg', 44.1),
  ('ing-mackerel', 'vit_a_iu', 167),
  ('ing-mackerel', 'vit_d_iu', 643),
  ('ing-mackerel', 'vit_e_mg', 1.52),
  ('ing-mackerel', 'vit_k_mcg', 5),
  ('ing-mackerel', 'vit_b1_mg', 0.18),
  ('ing-mackerel', 'vit_b2_mg', 0.31),
  ('ing-mackerel', 'vit_b6_mg', 0.4),
  ('ing-mackerel', 'vit_b12_mcg', 8.71),
  ('ing-mackerel', 'omega_3_mg', 2580),
  ('ing-mackerel', 'epa_mg', 898),
  ('ing-mackerel', 'dha_mg', 1401),
  ('ing-mackerel', 'omega_6_g', 0.22),
  ('ing-green-lipped-mussel', 'energy_kcal', 86),
  ('ing-green-lipped-mussel', 'protein_g', 11.9),
  ('ing-green-lipped-mussel', 'fat_g', 2.2),
  ('ing-green-lipped-mussel', 'carbs_g', 3.7),
  ('ing-green-lipped-mussel', 'fiber_g', 0),
  ('ing-green-lipped-mussel', 'moisture_g', 80.6),
  ('ing-green-lipped-mussel', 'ca_g', 0.026),
  ('ing-green-lipped-mussel', 'p_g', 0.197),
  ('ing-green-lipped-mussel', 'mg_mg', 34),
  ('ing-green-lipped-mussel', 'k_mg', 320),
  ('ing-green-lipped-mussel', 'na_mg', 286),
  ('ing-green-lipped-mussel', 'fe_mg', 3.95),
  ('ing-green-lipped-mussel', 'zn_mg', 1.6),
  ('ing-green-lipped-mussel', 'cu_mg', 0.09),
  ('ing-green-lipped-mussel', 'mn_mg', 3.4),
  ('ing-green-lipped-mussel', 'i_mcg', 120),
  ('ing-green-lipped-mussel', 'se_mcg', 44.8),
  ('ing-green-lipped-mussel', 'vit_a_iu', 160),
  ('ing-green-lipped-mussel', 'vit_d_iu', 0),
  ('ing-green-lipped-mussel', 'vit_e_mg', 0.55),
  ('ing-green-lipped-mussel', 'vit_k_mcg', 0.1),
  ('ing-green-lipped-mussel', 'vit_b1_mg', 0.16),
  ('ing-green-lipped-mussel', 'vit_b2_mg', 0.21),
  ('ing-green-lipped-mussel', 'vit_b6_mg', 0.05),
  ('ing-green-lipped-mussel', 'vit_b12_mcg', 12),
  ('ing-green-lipped-mussel', 'omega_3_mg', 780),
  ('ing-green-lipped-mussel', 'epa_mg', 440),
  ('ing-green-lipped-mussel', 'dha_mg', 290),
  ('ing-green-lipped-mussel', 'omega_6_g', 0.06),
  ('ing-blueberries', 'energy_kcal', 57),
  ('ing-blueberries', 'protein_g', 0.74),
  ('ing-blueberries', 'fat_g', 0.33),
  ('ing-blueberries', 'carbs_g', 14.5),
  ('ing-blueberries', 'fiber_g', 2.4),
  ('ing-blueberries', 'moisture_g', 84.2),
  ('ing-blueberries', 'ca_g', 0.006),
  ('ing-blueberries', 'p_g', 0.012),
  ('ing-blueberries', 'mg_mg', 6),
  ('ing-blueberries', 'k_mg', 77),
  ('ing-blueberries', 'na_mg', 1),
  ('ing-blueberries', 'fe_mg', 0.28),
  ('ing-blueberries', 'zn_mg', 0.16),
  ('ing-blueberries', 'cu_mg', 0.06),
  ('ing-blueberries', 'mn_mg', 0.34),
  ('ing-blueberries', 'i_mcg', 0),
  ('ing-blueberries', 'se_mcg', 0.1),
  ('ing-blueberries', 'vit_a_iu', 54),
  ('ing-blueberries', 'vit_d_iu', 0),
  ('ing-blueberries', 'vit_e_mg', 0.57),
  ('ing-blueberries', 'vit_k_mcg', 19.3),
  ('ing-blueberries', 'vit_b1_mg', 0.04),
  ('ing-blueberries', 'vit_b2_mg', 0.04),
  ('ing-blueberries', 'vit_b6_mg', 0.05),
  ('ing-blueberries', 'vit_b12_mcg', 0),
  ('ing-blueberries', 'omega_3_mg', 58),
  ('ing-blueberries', 'omega_6_g', 0.09),
  ('ing-raspberries', 'energy_kcal', 52),
  ('ing-raspberries', 'protein_g', 1.2),
  ('ing-raspberries', 'fat_g', 0.65),
  ('ing-raspberries', 'carbs_g', 11.9),
  ('ing-raspberries', 'fiber_g', 6.5),
  ('ing-raspberries', 'moisture_g', 85.8),
  ('ing-raspberries', 'ca_g', 0.025),
  ('ing-raspberries', 'p_g', 0.029),
  ('ing-raspberries', 'mg_mg', 22),
  ('ing-raspberries', 'k_mg', 151),
  ('ing-raspberries', 'na_mg', 1),
  ('ing-raspberries', 'fe_mg', 0.69),
  ('ing-raspberries', 'zn_mg', 0.42),
  ('ing-raspberries', 'cu_mg', 0.09),
  ('ing-raspberries', 'mn_mg', 0.67),
  ('ing-raspberries', 'i_mcg', 0),
  ('ing-raspberries', 'se_mcg', 0.2),
  ('ing-raspberries', 'vit_a_iu', 33),
  ('ing-raspberries', 'vit_d_iu', 0),
  ('ing-raspberries', 'vit_e_mg', 0.87),
  ('ing-raspberries', 'vit_k_mcg', 7.8),
  ('ing-raspberries', 'vit_b1_mg', 0.03),
  ('ing-raspberries', 'vit_b2_mg', 0.04),
  ('ing-raspberries', 'vit_b6_mg', 0.06),
  ('ing-raspberries', 'vit_b12_mcg', 0),
  ('ing-raspberries', 'omega_3_mg', 126),
  ('ing-raspberries', 'omega_6_g', 0.25),
  ('ing-pumpkin', 'energy_kcal', 34),
  ('ing-pumpkin', 'protein_g', 1.1),
  ('ing-pumpkin', 'fat_g', 0.2),
  ('ing-pumpkin', 'carbs_g', 8.1),
  ('ing-pumpkin', 'fiber_g', 2.9),
  ('ing-pumpkin', 'moisture_g', 89.9),
  ('ing-pumpkin', 'ca_g', 0.026),
  ('ing-pumpkin', 'p_g', 0.035),
  ('ing-pumpkin', 'mg_mg', 23),
  ('ing-pumpkin', 'k_mg', 206),
  ('ing-pumpkin', 'na_mg', 5),
  ('ing-pumpkin', 'fe_mg', 1.39),
  ('ing-pumpkin', 'zn_mg', 0.17),
  ('ing-pumpkin', 'cu_mg', 0.11),
  ('ing-pumpkin', 'mn_mg', 0.14),
  ('ing-pumpkin', 'i_mcg', 0.5),
  ('ing-pumpkin', 'se_mcg', 0.4),
  ('ing-pumpkin', 'vit_a_iu', 15563),
  ('ing-pumpkin', 'vit_d_iu', 0),
  ('ing-pumpkin', 'vit_e_mg', 1.06),
  ('ing-pumpkin', 'vit_k_mcg', 16),
  ('ing-pumpkin', 'vit_b1_mg', 0.02),
  ('ing-pumpkin', 'vit_b2_mg', 0.05),
  ('ing-pumpkin', 'vit_b6_mg', 0.06),
  ('ing-pumpkin', 'vit_b12_mcg', 0),
  ('ing-pumpkin', 'omega_3_mg', 10),
  ('ing-pumpkin', 'omega_6_g', 0.01),
  ('ing-carrots', 'energy_kcal', 41),
  ('ing-carrots', 'protein_g', 0.93),
  ('ing-carrots', 'fat_g', 0.24),
  ('ing-carrots', 'carbs_g', 9.6),
  ('ing-carrots', 'fiber_g', 2.8),
  ('ing-carrots', 'moisture_g', 88.3),
  ('ing-carrots', 'ca_g', 0.033),
  ('ing-carrots', 'p_g', 0.035),
  ('ing-carrots', 'mg_mg', 12),
  ('ing-carrots', 'k_mg', 320),
  ('ing-carrots', 'na_mg', 69),
  ('ing-carrots', 'fe_mg', 0.3),
  ('ing-carrots', 'zn_mg', 0.24),
  ('ing-carrots', 'cu_mg', 0.05),
  ('ing-carrots', 'mn_mg', 0.14),
  ('ing-carrots', 'i_mcg', 1),
  ('ing-carrots', 'se_mcg', 0.1),
  ('ing-carrots', 'vit_a_iu', 16706),
  ('ing-carrots', 'vit_d_iu', 0),
  ('ing-carrots', 'vit_e_mg', 0.66),
  ('ing-carrots', 'vit_k_mcg', 13.2),
  ('ing-carrots', 'vit_b1_mg', 0.07),
  ('ing-carrots', 'vit_b2_mg', 0.06),
  ('ing-carrots', 'vit_b6_mg', 0.14),
  ('ing-carrots', 'vit_b12_mcg', 0),
  ('ing-carrots', 'omega_3_mg', 2),
  ('ing-carrots', 'omega_6_g', 0.12),
  ('ing-spinach', 'energy_kcal', 23),
  ('ing-spinach', 'protein_g', 2.9),
  ('ing-spinach', 'fat_g', 0.39),
  ('ing-spinach', 'carbs_g', 3.6),
  ('ing-spinach', 'fiber_g', 2.2),
  ('ing-spinach', 'moisture_g', 91.4),
  ('ing-spinach', 'ca_g', 0.099),
  ('ing-spinach', 'p_g', 0.049),
  ('ing-spinach', 'mg_mg', 79),
  ('ing-spinach', 'k_mg', 558),
  ('ing-spinach', 'na_mg', 79),
  ('ing-spinach', 'fe_mg', 2.71),
  ('ing-spinach', 'zn_mg', 0.53),
  ('ing-spinach', 'cu_mg', 0.13),
  ('ing-spinach', 'mn_mg', 0.9),
  ('ing-spinach', 'i_mcg', 2),
  ('ing-spinach', 'se_mcg', 1),
  ('ing-spinach', 'vit_a_iu', 9377),
  ('ing-spinach', 'vit_d_iu', 0),
  ('ing-spinach', 'vit_e_mg', 2.03),
  ('ing-spinach', 'vit_k_mcg', 483),
  ('ing-spinach', 'vit_b1_mg', 0.08),
  ('ing-spinach', 'vit_b2_mg', 0.19),
  ('ing-spinach', 'vit_b6_mg', 0.2),
  ('ing-spinach', 'vit_b12_mcg', 0),
  ('ing-spinach', 'omega_3_mg', 138),
  ('ing-spinach', 'omega_6_g', 0.03),
  ('ing-broccoli', 'energy_kcal', 34),
  ('ing-broccoli', 'protein_g', 2.8),
  ('ing-broccoli', 'fat_g', 0.37),
  ('ing-broccoli', 'carbs_g', 6.6),
  ('ing-broccoli', 'fiber_g', 2.6),
  ('ing-broccoli', 'moisture_g', 89.3),
  ('ing-broccoli', 'ca_g', 0.047),
  ('ing-broccoli', 'p_g', 0.066),
  ('ing-broccoli', 'mg_mg', 21),
  ('ing-broccoli', 'k_mg', 316),
  ('ing-broccoli', 'na_mg', 33),
  ('ing-broccoli', 'fe_mg', 0.73),
  ('ing-broccoli', 'zn_mg', 0.41),
  ('ing-broccoli', 'cu_mg', 0.05),
  ('ing-broccoli', 'mn_mg', 0.21),
  ('ing-broccoli', 'i_mcg', 2),
  ('ing-broccoli', 'se_mcg', 2.5),
  ('ing-broccoli', 'vit_a_iu', 623),
  ('ing-broccoli', 'vit_d_iu', 0),
  ('ing-broccoli', 'vit_e_mg', 0.78),
  ('ing-broccoli', 'vit_k_mcg', 102),
  ('ing-broccoli', 'vit_b1_mg', 0.07),
  ('ing-broccoli', 'vit_b2_mg', 0.12),
  ('ing-broccoli', 'vit_b6_mg', 0.18),
  ('ing-broccoli', 'vit_b12_mcg', 0),
  ('ing-broccoli', 'omega_3_mg', 21),
  ('ing-broccoli', 'omega_6_g', 0.02),
  ('ing-zucchini', 'energy_kcal', 17),
  ('ing-zucchini', 'protein_g', 1.2),
  ('ing-zucchini', 'fat_g', 0.32),
  ('ing-zucchini', 'carbs_g', 3.1),
  ('ing-zucchini', 'fiber_g', 1),
  ('ing-zucchini', 'moisture_g', 94.8),
  ('ing-zucchini', 'ca_g', 0.016),
  ('ing-zucchini', 'p_g', 0.038),
  ('ing-zucchini', 'mg_mg', 18),
  ('ing-zucchini', 'k_mg', 261),
  ('ing-zucchini', 'na_mg', 8),
  ('ing-zucchini', 'fe_mg', 0.37),
  ('ing-zucchini', 'zn_mg', 0.32),
  ('ing-zucchini', 'cu_mg', 0.05),
  ('ing-zucchini', 'mn_mg', 0.18),
  ('ing-zucchini', 'i_mcg', 0.5),
  ('ing-zucchini', 'se_mcg', 0.2),
  ('ing-zucchini', 'vit_a_iu', 200),
  ('ing-zucchini', 'vit_d_iu', 0),
  ('ing-zucchini', 'vit_e_mg', 0.12),
  ('ing-zucchini', 'vit_k_mcg', 4.3),
  ('ing-zucchini', 'vit_b1_mg', 0.05),
  ('ing-zucchini', 'vit_b2_mg', 0.09),
  ('ing-zucchini', 'vit_b6_mg', 0.16),
  ('ing-zucchini', 'vit_b12_mcg', 0),
  ('ing-zucchini', 'omega_3_mg', 55),
  ('ing-zucchini', 'omega_6_g', 0.03),
  ('ing-goat-kefir', 'energy_kcal', 64),
  ('ing-goat-kefir', 'protein_g', 3.8),
  ('ing-goat-kefir', 'fat_g', 3.5),
  ('ing-goat-kefir', 'carbs_g', 4.5),
  ('ing-goat-kefir', 'fiber_g', 0),
  ('ing-goat-kefir', 'moisture_g', 87.5),
  ('ing-goat-kefir', 'ca_g', 0.13),
  ('ing-goat-kefir', 'p_g', 0.105),
  ('ing-goat-kefir', 'mg_mg', 12),
  ('ing-goat-kefir', 'k_mg', 164),
  ('ing-goat-kefir', 'na_mg', 40),
  ('ing-goat-kefir', 'fe_mg', 0.04),
  ('ing-goat-kefir', 'zn_mg', 0.46),
  ('ing-goat-kefir', 'cu_mg', 0.01),
  ('ing-goat-kefir', 'mn_mg', 0.01),
  ('ing-goat-kefir', 'i_mcg', 18),
  ('ing-goat-kefir', 'se_mcg', 3.6),
  ('ing-goat-kefir', 'vit_a_iu', 140),
  ('ing-goat-kefir', 'vit_d_iu', 40),
  ('ing-goat-kefir', 'vit_e_mg', 0.07),
  ('ing-goat-kefir', 'vit_k_mcg', 0.3),
  ('ing-goat-kefir', 'vit_b1_mg', 0.03),
  ('ing-goat-kefir', 'vit_b2_mg', 0.14),
  ('ing-goat-kefir', 'vit_b6_mg', 0.06),
  ('ing-goat-kefir', 'vit_b12_mcg', 0.29),
  ('ing-goat-kefir', 'omega_3_mg', 30),
  ('ing-goat-kefir', 'omega_6_g', 0.08),
  ('ing-plain-yogurt', 'energy_kcal', 61),
  ('ing-plain-yogurt', 'protein_g', 3.5),
  ('ing-plain-yogurt', 'fat_g', 3.25),
  ('ing-plain-yogurt', 'carbs_g', 4.7),
  ('ing-plain-yogurt', 'fiber_g', 0),
  ('ing-plain-yogurt', 'moisture_g', 87.9),
  ('ing-plain-yogurt', 'ca_g', 0.121),
  ('ing-plain-yogurt', 'p_g', 0.095),
  ('ing-plain-yogurt', 'mg_mg', 12),
  ('ing-plain-yogurt', 'k_mg', 155),
  ('ing-plain-yogurt', 'na_mg', 46),
  ('ing-plain-yogurt', 'fe_mg', 0.05),
  ('ing-plain-yogurt', 'zn_mg', 0.59),
  ('ing-plain-yogurt', 'cu_mg', 0.01),
  ('ing-plain-yogurt', 'mn_mg', 0.004),
  ('ing-plain-yogurt', 'i_mcg', 25),
  ('ing-plain-yogurt', 'se_mcg', 2.2),
  ('ing-plain-yogurt', 'vit_a_iu', 99),
  ('ing-plain-yogurt', 'vit_d_iu', 2),
  ('ing-plain-yogurt', 'vit_e_mg', 0.06),
  ('ing-plain-yogurt', 'vit_k_mcg', 0.2),
  ('ing-plain-yogurt', 'vit_b1_mg', 0.03),
  ('ing-plain-yogurt', 'vit_b2_mg', 0.14),
  ('ing-plain-yogurt', 'vit_b6_mg', 0.03),
  ('ing-plain-yogurt', 'vit_b12_mcg', 0.37),
  ('ing-plain-yogurt', 'omega_3_mg', 27),
  ('ing-plain-yogurt', 'omega_6_g', 0.06),
  ('ing-egg-whole', 'energy_kcal', 143),
  ('ing-egg-whole', 'protein_g', 12.6),
  ('ing-egg-whole', 'fat_g', 9.5),
  ('ing-egg-whole', 'carbs_g', 0.72),
  ('ing-egg-whole', 'fiber_g', 0),
  ('ing-egg-whole', 'moisture_g', 76.2),
  ('ing-egg-whole', 'ca_g', 0.056),
  ('ing-egg-whole', 'p_g', 0.198),
  ('ing-egg-whole', 'mg_mg', 12),
  ('ing-egg-whole', 'k_mg', 138),
  ('ing-egg-whole', 'na_mg', 142),
  ('ing-egg-whole', 'fe_mg', 1.75),
  ('ing-egg-whole', 'zn_mg', 1.29),
  ('ing-egg-whole', 'cu_mg', 0.07),
  ('ing-egg-whole', 'mn_mg', 0.03),
  ('ing-egg-whole', 'i_mcg', 49),
  ('ing-egg-whole', 'se_mcg', 30.7),
  ('ing-egg-whole', 'vit_a_iu', 540),
  ('ing-egg-whole', 'vit_d_iu', 82),
  ('ing-egg-whole', 'vit_e_mg', 1.05),
  ('ing-egg-whole', 'vit_k_mcg', 0.3),
  ('ing-egg-whole', 'vit_b1_mg', 0.04),
  ('ing-egg-whole', 'vit_b2_mg', 0.46),
  ('ing-egg-whole', 'vit_b6_mg', 0.17),
  ('ing-egg-whole', 'vit_b12_mcg', 0.89),
  ('ing-egg-whole', 'omega_3_mg', 74),
  ('ing-egg-whole', 'epa_mg', 0),
  ('ing-egg-whole', 'dha_mg', 58),
  ('ing-egg-whole', 'omega_6_g', 1.19),
  ('ing-salmon-oil', 'energy_kcal', 902),
  ('ing-salmon-oil', 'protein_g', 0),
  ('ing-salmon-oil', 'fat_g', 100),
  ('ing-salmon-oil', 'carbs_g', 0),
  ('ing-salmon-oil', 'fiber_g', 0),
  ('ing-salmon-oil', 'moisture_g', 0),
  ('ing-salmon-oil', 'ca_g', 0),
  ('ing-salmon-oil', 'p_g', 0),
  ('ing-salmon-oil', 'mg_mg', 0),
  ('ing-salmon-oil', 'k_mg', 0),
  ('ing-salmon-oil', 'na_mg', 0),
  ('ing-salmon-oil', 'fe_mg', 0),
  ('ing-salmon-oil', 'zn_mg', 0),
  ('ing-salmon-oil', 'cu_mg', 0),
  ('ing-salmon-oil', 'mn_mg', 0),
  ('ing-salmon-oil', 'i_mcg', 0),
  ('ing-salmon-oil', 'se_mcg', 0),
  ('ing-salmon-oil', 'vit_a_iu', 0),
  ('ing-salmon-oil', 'vit_d_iu', 120),
  ('ing-salmon-oil', 'vit_e_mg', 10),
  ('ing-salmon-oil', 'vit_k_mcg', 0),
  ('ing-salmon-oil', 'vit_b1_mg', 0),
  ('ing-salmon-oil', 'vit_b2_mg', 0),
  ('ing-salmon-oil', 'vit_b6_mg', 0),
  ('ing-salmon-oil', 'vit_b12_mcg', 0),
  ('ing-salmon-oil', 'omega_3_mg', 31200),
  ('ing-salmon-oil', 'epa_mg', 13023),
  ('ing-salmon-oil', 'dha_mg', 18232),
  ('ing-salmon-oil', 'omega_6_g', 1.5),
  ('ing-kelp-powder', 'energy_kcal', 43),
  ('ing-kelp-powder', 'protein_g', 5.5),
  ('ing-kelp-powder', 'fat_g', 2),
  ('ing-kelp-powder', 'carbs_g', 52),
  ('ing-kelp-powder', 'fiber_g', 36),
  ('ing-kelp-powder', 'moisture_g', 10),
  ('ing-kelp-powder', 'ca_g', 1.4),
  ('ing-kelp-powder', 'p_g', 0.15),
  ('ing-kelp-powder', 'mg_mg', 750),
  ('ing-kelp-powder', 'k_mg', 2200),
  ('ing-kelp-powder', 'na_mg', 3100),
  ('ing-kelp-powder', 'fe_mg', 28),
  ('ing-kelp-powder', 'zn_mg', 6),
  ('ing-kelp-powder', 'cu_mg', 0.6),
  ('ing-kelp-powder', 'mn_mg', 2.5),
  ('ing-kelp-powder', 'i_mcg', 65000),
  ('ing-kelp-powder', 'se_mcg', 7),
  ('ing-kelp-powder', 'vit_a_iu', 116),
  ('ing-kelp-powder', 'vit_d_iu', 0),
  ('ing-kelp-powder', 'vit_e_mg', 0.87),
  ('ing-kelp-powder', 'vit_k_mcg', 66),
  ('ing-kelp-powder', 'vit_b1_mg', 0.05),
  ('ing-kelp-powder', 'vit_b2_mg', 0.15),
  ('ing-kelp-powder', 'vit_b6_mg', 0.02),
  ('ing-kelp-powder', 'vit_b12_mcg', 0),
  ('ing-kelp-powder', 'omega_3_mg', 80),
  ('ing-kelp-powder', 'omega_6_g', 0.05),
  ('ing-eggshell-powder', 'energy_kcal', 0),
  ('ing-eggshell-powder', 'protein_g', 1),
  ('ing-eggshell-powder', 'fat_g', 0),
  ('ing-eggshell-powder', 'carbs_g', 0),
  ('ing-eggshell-powder', 'fiber_g', 0),
  ('ing-eggshell-powder', 'moisture_g', 1),
  ('ing-eggshell-powder', 'ca_g', 38),
  ('ing-eggshell-powder', 'p_g', 0.15),
  ('ing-eggshell-powder', 'mg_mg', 370),
  ('ing-eggshell-powder', 'k_mg', 40),
  ('ing-eggshell-powder', 'na_mg', 150),
  ('ing-eggshell-powder', 'fe_mg', 2),
  ('ing-eggshell-powder', 'zn_mg', 0.5),
  ('ing-eggshell-powder', 'cu_mg', 0.2),
  ('ing-eggshell-powder', 'mn_mg', 0.1),
  ('ing-eggshell-powder', 'i_mcg', 0),
  ('ing-eggshell-powder', 'se_mcg', 0),
  ('ing-eggshell-powder', 'vit_a_iu', 0),
  ('ing-eggshell-powder', 'vit_d_iu', 0),
  ('ing-eggshell-powder', 'vit_e_mg', 0),
  ('ing-eggshell-powder', 'vit_k_mcg', 0),
  ('ing-eggshell-powder', 'vit_b1_mg', 0),
  ('ing-eggshell-powder', 'vit_b2_mg', 0),
  ('ing-eggshell-powder', 'vit_b6_mg', 0),
  ('ing-eggshell-powder', 'vit_b12_mcg', 0),
  ('ing-eggshell-powder', 'omega_3_mg', 0),
  ('ing-eggshell-powder', 'omega_6_g', 0),
  ('ing-vit-e-oil', 'energy_kcal', 880),
  ('ing-vit-e-oil', 'protein_g', 0),
  ('ing-vit-e-oil', 'fat_g', 98),
  ('ing-vit-e-oil', 'carbs_g', 0),
  ('ing-vit-e-oil', 'fiber_g', 0),
  ('ing-vit-e-oil', 'moisture_g', 0),
  ('ing-vit-e-oil', 'ca_g', 0),
  ('ing-vit-e-oil', 'p_g', 0),
  ('ing-vit-e-oil', 'mg_mg', 0),
  ('ing-vit-e-oil', 'k_mg', 0),
  ('ing-vit-e-oil', 'na_mg', 0),
  ('ing-vit-e-oil', 'fe_mg', 0),
  ('ing-vit-e-oil', 'zn_mg', 0),
  ('ing-vit-e-oil', 'cu_mg', 0),
  ('ing-vit-e-oil', 'mn_mg', 0),
  ('ing-vit-e-oil', 'i_mcg', 0),
  ('ing-vit-e-oil', 'se_mcg', 0),
  ('ing-vit-e-oil', 'vit_a_iu', 0),
  ('ing-vit-e-oil', 'vit_d_iu', 0),
  ('ing-vit-e-oil', 'vit_e_mg', 2000),
  ('ing-vit-e-oil', 'vit_k_mcg', 0),
  ('ing-vit-e-oil', 'vit_b1_mg', 0),
  ('ing-vit-e-oil', 'vit_b2_mg', 0),
  ('ing-vit-e-oil', 'vit_b6_mg', 0),
  ('ing-vit-e-oil', 'vit_b12_mcg', 0),
  ('ing-vit-e-oil', 'omega_3_mg', 0),
  ('ing-vit-e-oil', 'omega_6_g', 10),
  ('ing-psyllium-husk', 'energy_kcal', 20),
  ('ing-psyllium-husk', 'protein_g', 1.5),
  ('ing-psyllium-husk', 'fat_g', 0.6),
  ('ing-psyllium-husk', 'carbs_g', 85),
  ('ing-psyllium-husk', 'fiber_g', 80),
  ('ing-psyllium-husk', 'moisture_g', 8),
  ('ing-psyllium-husk', 'ca_g', 0.14),
  ('ing-psyllium-husk', 'p_g', 0.03),
  ('ing-psyllium-husk', 'mg_mg', 20),
  ('ing-psyllium-husk', 'k_mg', 90),
  ('ing-psyllium-husk', 'na_mg', 40),
  ('ing-psyllium-husk', 'fe_mg', 2),
  ('ing-psyllium-husk', 'zn_mg', 0.5),
  ('ing-psyllium-husk', 'vit_a_iu', 0),
  ('ing-psyllium-husk', 'vit_d_iu', 0),
  ('ing-psyllium-husk', 'vit_e_mg', 0),
  ('ing-psyllium-husk', 'vit_k_mcg', 0),
  ('ing-psyllium-husk', 'vit_b1_mg', 0),
  ('ing-psyllium-husk', 'vit_b2_mg', 0),
  ('ing-psyllium-husk', 'vit_b6_mg', 0),
  ('ing-psyllium-husk', 'vit_b12_mcg', 0),
  ('ing-psyllium-husk', 'omega_3_mg', 0),
  ('ing-psyllium-husk', 'omega_6_g', 0),
  ('ing-brewers-yeast', 'energy_kcal', 325),
  ('ing-brewers-yeast', 'protein_g', 46),
  ('ing-brewers-yeast', 'fat_g', 2),
  ('ing-brewers-yeast', 'carbs_g', 36),
  ('ing-brewers-yeast', 'fiber_g', 22),
  ('ing-brewers-yeast', 'moisture_g', 6),
  ('ing-brewers-yeast', 'ca_g', 0.15),
  ('ing-brewers-yeast', 'p_g', 1.4),
  ('ing-brewers-yeast', 'mg_mg', 230),
  ('ing-brewers-yeast', 'k_mg', 2000),
  ('ing-brewers-yeast', 'na_mg', 120),
  ('ing-brewers-yeast', 'fe_mg', 17),
  ('ing-brewers-yeast', 'zn_mg', 8),
  ('ing-brewers-yeast', 'cu_mg', 3),
  ('ing-brewers-yeast', 'mn_mg', 0.6),
  ('ing-brewers-yeast', 'se_mcg', 110),
  ('ing-brewers-yeast', 'vit_a_iu', 0),
  ('ing-brewers-yeast', 'vit_d_iu', 0),
  ('ing-brewers-yeast', 'vit_e_mg', 0),
  ('ing-brewers-yeast', 'vit_k_mcg', 0),
  ('ing-brewers-yeast', 'vit_b1_mg', 12),
  ('ing-brewers-yeast', 'vit_b2_mg', 4),
  ('ing-brewers-yeast', 'vit_b6_mg', 4.4),
  ('ing-brewers-yeast', 'vit_b12_mcg', 0),
  ('ing-brewers-yeast', 'omega_3_mg', 0),
  ('ing-brewers-yeast', 'omega_6_g', 0.1),
  ('ing-hemp-oil', 'energy_kcal', 884),
  ('ing-hemp-oil', 'protein_g', 0),
  ('ing-hemp-oil', 'fat_g', 100),
  ('ing-hemp-oil', 'carbs_g', 0),
  ('ing-hemp-oil', 'fiber_g', 0),
  ('ing-hemp-oil', 'moisture_g', 0),
  ('ing-hemp-oil', 'ca_g', 0),
  ('ing-hemp-oil', 'p_g', 0),
  ('ing-hemp-oil', 'mg_mg', 0),
  ('ing-hemp-oil', 'k_mg', 0),
  ('ing-hemp-oil', 'na_mg', 0),
  ('ing-hemp-oil', 'fe_mg', 0),
  ('ing-hemp-oil', 'zn_mg', 0),
  ('ing-hemp-oil', 'cu_mg', 0),
  ('ing-hemp-oil', 'mn_mg', 0),
  ('ing-hemp-oil', 'i_mcg', 0),
  ('ing-hemp-oil', 'se_mcg', 0),
  ('ing-hemp-oil', 'vit_a_iu', 0),
  ('ing-hemp-oil', 'vit_d_iu', 0),
  ('ing-hemp-oil', 'vit_e_mg', 8),
  ('ing-hemp-oil', 'vit_k_mcg', 0),
  ('ing-hemp-oil', 'vit_b1_mg', 0),
  ('ing-hemp-oil', 'vit_b2_mg', 0),
  ('ing-hemp-oil', 'vit_b6_mg', 0),
  ('ing-hemp-oil', 'vit_b12_mcg', 0),
  ('ing-hemp-oil', 'omega_3_mg', 19000),
  ('ing-hemp-oil', 'omega_6_g', 56),
  ('ing-papaya', 'energy_kcal', 43),
  ('ing-papaya', 'protein_g', 0.47),
  ('ing-papaya', 'fat_g', 0.26),
  ('ing-papaya', 'carbs_g', 10.8),
  ('ing-papaya', 'fiber_g', 1.7),
  ('ing-papaya', 'moisture_g', 88.1),
  ('ing-papaya', 'ca_g', 0.02),
  ('ing-papaya', 'p_g', 0.01),
  ('ing-papaya', 'mg_mg', 21),
  ('ing-papaya', 'k_mg', 182),
  ('ing-papaya', 'na_mg', 8),
  ('ing-papaya', 'fe_mg', 0.25),
  ('ing-papaya', 'zn_mg', 0.08),
  ('ing-papaya', 'cu_mg', 0.04),
  ('ing-papaya', 'mn_mg', 0.04),
  ('ing-papaya', 'i_mcg', 0),
  ('ing-papaya', 'se_mcg', 0.6),
  ('ing-papaya', 'vit_a_iu', 950),
  ('ing-papaya', 'vit_d_iu', 0),
  ('ing-papaya', 'vit_e_mg', 0.3),
  ('ing-papaya', 'vit_k_mcg', 2.6),
  ('ing-papaya', 'vit_b1_mg', 0.02),
  ('ing-papaya', 'vit_b2_mg', 0.03),
  ('ing-papaya', 'vit_b6_mg', 0.04),
  ('ing-papaya', 'vit_b12_mcg', 0),
  ('ing-papaya', 'omega_3_mg', 25),
  ('ing-papaya', 'omega_6_g', 0.01),
  ('ing-veal-muscle', 'energy_kcal', 112),
  ('ing-veal-muscle', 'protein_g', 21.3),
  ('ing-veal-muscle', 'fat_g', 2.8),
  ('ing-veal-muscle', 'carbs_g', 0),
  ('ing-veal-muscle', 'fiber_g', 0),
  ('ing-veal-muscle', 'moisture_g', 75.5),
  ('ing-veal-muscle', 'ash_g', 1.1),
  ('ing-veal-muscle', 'ca_g', 0.014),
  ('ing-veal-muscle', 'p_g', 0.214),
  ('ing-veal-muscle', 'mg_mg', 24),
  ('ing-veal-muscle', 'k_mg', 325),
  ('ing-veal-muscle', 'na_mg', 82),
  ('ing-veal-muscle', 'fe_mg', 0.85),
  ('ing-veal-muscle', 'zn_mg', 3.1),
  ('ing-veal-muscle', 'cu_mg', 0.11),
  ('ing-veal-muscle', 'mn_mg', 0.02),
  ('ing-veal-muscle', 'se_mcg', 9.8),
  ('ing-veal-muscle', 'vit_a_iu', 0),
  ('ing-veal-muscle', 'vit_e_mg', 0.36),
  ('ing-veal-muscle', 'vit_k_mcg', 1.5),
  ('ing-veal-muscle', 'vit_b1_mg', 0.06),
  ('ing-veal-muscle', 'vit_b2_mg', 0.27),
  ('ing-veal-muscle', 'vit_b3_mg', 7.4),
  ('ing-veal-muscle', 'vit_b5_mg', 1.18),
  ('ing-veal-muscle', 'vit_b6_mg', 0.44),
  ('ing-veal-muscle', 'vit_b9_mcg', 14),
  ('ing-veal-muscle', 'vit_b12_mcg', 1.32),
  ('ing-veal-muscle', 'vit_c_mg', 0),
  ('ing-veal-muscle', 'omega_3_mg', 45),
  ('ing-veal-muscle', 'omega_6_g', 0.19),
  ('ing-chicken-thigh', 'energy_kcal', 121),
  ('ing-chicken-thigh', 'protein_g', 19.6),
  ('ing-chicken-thigh', 'fat_g', 4.1),
  ('ing-chicken-thigh', 'carbs_g', 0),
  ('ing-chicken-thigh', 'fiber_g', 0),
  ('ing-chicken-thigh', 'moisture_g', 75.8),
  ('ing-chicken-thigh', 'ash_g', 0.96),
  ('ing-chicken-thigh', 'ca_g', 0.008),
  ('ing-chicken-thigh', 'p_g', 0.184),
  ('ing-chicken-thigh', 'mg_mg', 22),
  ('ing-chicken-thigh', 'k_mg', 242),
  ('ing-chicken-thigh', 'na_mg', 95),
  ('ing-chicken-thigh', 'fe_mg', 0.81),
  ('ing-chicken-thigh', 'zn_mg', 1.57),
  ('ing-chicken-thigh', 'cu_mg', 0.06),
  ('ing-chicken-thigh', 'mn_mg', 0.015),
  ('ing-chicken-thigh', 'se_mcg', 20.9),
  ('ing-chicken-thigh', 'vit_a_iu', 32),
  ('ing-chicken-thigh', 'vit_d_iu', 4),
  ('ing-chicken-thigh', 'vit_e_mg', 0.25),
  ('ing-chicken-thigh', 'vit_k_mcg', 2.4),
  ('ing-chicken-thigh', 'vit_b1_mg', 0.09),
  ('ing-chicken-thigh', 'vit_b2_mg', 0.21),
  ('ing-chicken-thigh', 'vit_b3_mg', 5.5),
  ('ing-chicken-thigh', 'vit_b5_mg', 1.24),
  ('ing-chicken-thigh', 'vit_b6_mg', 0.44),
  ('ing-chicken-thigh', 'vit_b9_mcg', 10),
  ('ing-chicken-thigh', 'vit_b12_mcg', 0.59),
  ('ing-chicken-thigh', 'vit_c_mg', 0),
  ('ing-chicken-thigh', 'taurine_mg', 170),
  ('ing-chicken-thigh', 'omega_3_mg', 55),
  ('ing-chicken-thigh', 'omega_6_g', 0.78),
  ('ing-ostrich-muscle', 'energy_kcal', 123),
  ('ing-ostrich-muscle', 'protein_g', 21.7),
  ('ing-ostrich-muscle', 'fat_g', 3.1),
  ('ing-ostrich-muscle', 'carbs_g', 0),
  ('ing-ostrich-muscle', 'fiber_g', 0),
  ('ing-ostrich-muscle', 'moisture_g', 74.6),
  ('ing-ostrich-muscle', 'ash_g', 1.1),
  ('ing-ostrich-muscle', 'ca_g', 0.006),
  ('ing-ostrich-muscle', 'p_g', 0.213),
  ('ing-ostrich-muscle', 'mg_mg', 22),
  ('ing-ostrich-muscle', 'k_mg', 312),
  ('ing-ostrich-muscle', 'na_mg', 73),
  ('ing-ostrich-muscle', 'fe_mg', 2.32),
  ('ing-ostrich-muscle', 'zn_mg', 2.66),
  ('ing-ostrich-muscle', 'cu_mg', 0.14),
  ('ing-ostrich-muscle', 'mn_mg', 0.02),
  ('ing-ostrich-muscle', 'se_mcg', 33.4),
  ('ing-ostrich-muscle', 'vit_a_iu', 0),
  ('ing-ostrich-muscle', 'vit_e_mg', 0.2),
  ('ing-ostrich-muscle', 'vit_b1_mg', 0.19),
  ('ing-ostrich-muscle', 'vit_b2_mg', 0.26),
  ('ing-ostrich-muscle', 'vit_b3_mg', 4.56),
  ('ing-ostrich-muscle', 'vit_b5_mg', 1.07),
  ('ing-ostrich-muscle', 'vit_b6_mg', 0.52),
  ('ing-ostrich-muscle', 'vit_b9_mcg', 8),
  ('ing-ostrich-muscle', 'vit_b12_mcg', 4.94),
  ('ing-ostrich-muscle', 'vit_c_mg', 0),
  ('ing-ostrich-muscle', 'omega_3_mg', 120),
  ('ing-ostrich-muscle', 'omega_6_g', 0.44),
  ('ing-pork-tongue', 'energy_kcal', 225),
  ('ing-pork-tongue', 'protein_g', 16.3),
  ('ing-pork-tongue', 'fat_g', 17.2),
  ('ing-pork-tongue', 'carbs_g', 0),
  ('ing-pork-tongue', 'fiber_g', 0),
  ('ing-pork-tongue', 'moisture_g', 65.8),
  ('ing-pork-tongue', 'ash_g', 0.9),
  ('ing-pork-tongue', 'ca_g', 0.017),
  ('ing-pork-tongue', 'p_g', 0.196),
  ('ing-pork-tongue', 'mg_mg', 19),
  ('ing-pork-tongue', 'k_mg', 243),
  ('ing-pork-tongue', 'na_mg', 110),
  ('ing-pork-tongue', 'fe_mg', 3.39),
  ('ing-pork-tongue', 'zn_mg', 2.97),
  ('ing-pork-tongue', 'cu_mg', 0.07),
  ('ing-pork-tongue', 'mn_mg', 0.03),
  ('ing-pork-tongue', 'se_mcg', 11.4),
  ('ing-pork-tongue', 'vit_a_iu', 0),
  ('ing-pork-tongue', 'vit_b1_mg', 0.49),
  ('ing-pork-tongue', 'vit_b2_mg', 0.49),
  ('ing-pork-tongue', 'vit_b3_mg', 5.33),
  ('ing-pork-tongue', 'vit_b5_mg', 0.64),
  ('ing-pork-tongue', 'vit_b6_mg', 0.24),
  ('ing-pork-tongue', 'vit_b9_mcg', 4),
  ('ing-pork-tongue', 'vit_b12_mcg', 2.84),
  ('ing-pork-tongue', 'vit_c_mg', 4.4),
  ('ing-pork-tongue', 'omega_6_g', 1.56),
  ('ing-pork-heart', 'energy_kcal', 118),
  ('ing-pork-heart', 'protein_g', 17.3),
  ('ing-pork-heart', 'fat_g', 4.4),
  ('ing-pork-heart', 'carbs_g', 1.3),
  ('ing-pork-heart', 'fiber_g', 0),
  ('ing-pork-heart', 'moisture_g', 76),
  ('ing-pork-heart', 'ash_g', 1),
  ('ing-pork-heart', 'ca_g', 0.005),
  ('ing-pork-heart', 'p_g', 0.169),
  ('ing-pork-heart', 'mg_mg', 19),
  ('ing-pork-heart', 'k_mg', 294),
  ('ing-pork-heart', 'na_mg', 56),
  ('ing-pork-heart', 'fe_mg', 4.68),
  ('ing-pork-heart', 'zn_mg', 2.8),
  ('ing-pork-heart', 'cu_mg', 0.41),
  ('ing-pork-heart', 'mn_mg', 0.06),
  ('ing-pork-heart', 'se_mcg', 21.8),
  ('ing-pork-heart', 'vit_a_iu', 27),
  ('ing-pork-heart', 'vit_b1_mg', 0.61),
  ('ing-pork-heart', 'vit_b2_mg', 1.19),
  ('ing-pork-heart', 'vit_b3_mg', 6.76),
  ('ing-pork-heart', 'vit_b5_mg', 2.52),
  ('ing-pork-heart', 'vit_b6_mg', 0.39),
  ('ing-pork-heart', 'vit_b9_mcg', 4),
  ('ing-pork-heart', 'vit_b12_mcg', 3.79),
  ('ing-pork-heart', 'vit_c_mg', 5.3),
  ('ing-pork-heart', 'taurine_mg', 200),
  ('ing-pork-heart', 'omega_3_mg', 70),
  ('ing-pork-heart', 'omega_6_g', 0.93),
  ('ing-chicken-heart', 'energy_kcal', 153),
  ('ing-chicken-heart', 'protein_g', 15.6),
  ('ing-chicken-heart', 'fat_g', 9.3),
  ('ing-chicken-heart', 'carbs_g', 0.7),
  ('ing-chicken-heart', 'fiber_g', 0),
  ('ing-chicken-heart', 'moisture_g', 73.6),
  ('ing-chicken-heart', 'ash_g', 0.85),
  ('ing-chicken-heart', 'ca_g', 0.012),
  ('ing-chicken-heart', 'p_g', 0.177),
  ('ing-chicken-heart', 'mg_mg', 15),
  ('ing-chicken-heart', 'k_mg', 176),
  ('ing-chicken-heart', 'na_mg', 76),
  ('ing-chicken-heart', 'fe_mg', 5.96),
  ('ing-chicken-heart', 'zn_mg', 6.59),
  ('ing-chicken-heart', 'cu_mg', 0.34),
  ('ing-chicken-heart', 'mn_mg', 0.07),
  ('ing-chicken-heart', 'se_mcg', 14.3),
  ('ing-chicken-heart', 'vit_a_iu', 32),
  ('ing-chicken-heart', 'vit_b1_mg', 0.15),
  ('ing-chicken-heart', 'vit_b2_mg', 0.74),
  ('ing-chicken-heart', 'vit_b3_mg', 4.88),
  ('ing-chicken-heart', 'vit_b5_mg', 2.54),
  ('ing-chicken-heart', 'vit_b6_mg', 0.36),
  ('ing-chicken-heart', 'vit_b9_mcg', 72),
  ('ing-chicken-heart', 'vit_b12_mcg', 7.29),
  ('ing-chicken-heart', 'vit_c_mg', 3.2),
  ('ing-chicken-heart', 'taurine_mg', 118),
  ('ing-chicken-heart', 'omega_3_mg', 140),
  ('ing-chicken-heart', 'omega_6_g', 2.26),
  ('ing-chicken-gizzard', 'energy_kcal', 94),
  ('ing-chicken-gizzard', 'protein_g', 17.7),
  ('ing-chicken-gizzard', 'fat_g', 2.1),
  ('ing-chicken-gizzard', 'carbs_g', 0),
  ('ing-chicken-gizzard', 'fiber_g', 0),
  ('ing-chicken-gizzard', 'moisture_g', 79.4),
  ('ing-chicken-gizzard', 'ash_g', 1),
  ('ing-chicken-gizzard', 'ca_g', 0.011),
  ('ing-chicken-gizzard', 'p_g', 0.148),
  ('ing-chicken-gizzard', 'mg_mg', 14),
  ('ing-chicken-gizzard', 'k_mg', 237),
  ('ing-chicken-gizzard', 'na_mg', 69),
  ('ing-chicken-gizzard', 'fe_mg', 2.49),
  ('ing-chicken-gizzard', 'zn_mg', 3.16),
  ('ing-chicken-gizzard', 'cu_mg', 0.12),
  ('ing-chicken-gizzard', 'mn_mg', 0.08),
  ('ing-chicken-gizzard', 'se_mcg', 29.1),
  ('ing-chicken-gizzard', 'vit_a_iu', 147),
  ('ing-chicken-gizzard', 'vit_b1_mg', 0.03),
  ('ing-chicken-gizzard', 'vit_b2_mg', 0.21),
  ('ing-chicken-gizzard', 'vit_b3_mg', 3.63),
  ('ing-chicken-gizzard', 'vit_b5_mg', 0.88),
  ('ing-chicken-gizzard', 'vit_b6_mg', 0.13),
  ('ing-chicken-gizzard', 'vit_b9_mcg', 53),
  ('ing-chicken-gizzard', 'vit_b12_mcg', 1.21),
  ('ing-chicken-gizzard', 'vit_c_mg', 3.3),
  ('ing-chicken-gizzard', 'omega_3_mg', 40),
  ('ing-chicken-gizzard', 'omega_6_g', 0.36),
  ('ing-pork-kidney', 'energy_kcal', 100),
  ('ing-pork-kidney', 'protein_g', 16.5),
  ('ing-pork-kidney', 'fat_g', 3.25),
  ('ing-pork-kidney', 'carbs_g', 0),
  ('ing-pork-kidney', 'fiber_g', 0),
  ('ing-pork-kidney', 'moisture_g', 77.9),
  ('ing-pork-kidney', 'ash_g', 1.15),
  ('ing-pork-kidney', 'ca_g', 0.009),
  ('ing-pork-kidney', 'p_g', 0.204),
  ('ing-pork-kidney', 'mg_mg', 17),
  ('ing-pork-kidney', 'k_mg', 229),
  ('ing-pork-kidney', 'na_mg', 121),
  ('ing-pork-kidney', 'fe_mg', 4.89),
  ('ing-pork-kidney', 'zn_mg', 2.75),
  ('ing-pork-kidney', 'cu_mg', 0.62),
  ('ing-pork-kidney', 'mn_mg', 0.12),
  ('ing-pork-kidney', 'se_mcg', 190),
  ('ing-pork-kidney', 'vit_a_iu', 197),
  ('ing-pork-kidney', 'vit_e_mg', 0.37),
  ('ing-pork-kidney', 'vit_b1_mg', 0.34),
  ('ing-pork-kidney', 'vit_b2_mg', 1.7),
  ('ing-pork-kidney', 'vit_b3_mg', 8.21),
  ('ing-pork-kidney', 'vit_b5_mg', 3.13),
  ('ing-pork-kidney', 'vit_b6_mg', 0.44),
  ('ing-pork-kidney', 'vit_b9_mcg', 42),
  ('ing-pork-kidney', 'vit_b12_mcg', 8.49),
  ('ing-pork-kidney', 'vit_c_mg', 13.3),
  ('ing-pork-kidney', 'omega_3_mg', 40),
  ('ing-pork-kidney', 'omega_6_g', 0.28),
  ('ing-beef-lung', 'energy_kcal', 92),
  ('ing-beef-lung', 'protein_g', 16.2),
  ('ing-beef-lung', 'fat_g', 2.5),
  ('ing-beef-lung', 'carbs_g', 0),
  ('ing-beef-lung', 'fiber_g', 0),
  ('ing-beef-lung', 'moisture_g', 79.4),
  ('ing-beef-lung', 'ash_g', 1.1),
  ('ing-beef-lung', 'ca_g', 0.01),
  ('ing-beef-lung', 'p_g', 0.224),
  ('ing-beef-lung', 'mg_mg', 14),
  ('ing-beef-lung', 'k_mg', 340),
  ('ing-beef-lung', 'na_mg', 198),
  ('ing-beef-lung', 'fe_mg', 7.95),
  ('ing-beef-lung', 'zn_mg', 1.61),
  ('ing-beef-lung', 'cu_mg', 0.25),
  ('ing-beef-lung', 'mn_mg', 0.02),
  ('ing-beef-lung', 'se_mcg', 44.3),
  ('ing-beef-lung', 'vit_a_iu', 47),
  ('ing-beef-lung', 'vit_b1_mg', 0.05),
  ('ing-beef-lung', 'vit_b2_mg', 0.23),
  ('ing-beef-lung', 'vit_b3_mg', 4),
  ('ing-beef-lung', 'vit_b5_mg', 1),
  ('ing-beef-lung', 'vit_b6_mg', 0.04),
  ('ing-beef-lung', 'vit_b9_mcg', 11),
  ('ing-beef-lung', 'vit_b12_mcg', 3.81),
  ('ing-beef-lung', 'vit_c_mg', 38.5),
  ('ing-chicken-wings', 'energy_kcal', 222),
  ('ing-chicken-wings', 'protein_g', 18.3),
  ('ing-chicken-wings', 'fat_g', 16),
  ('ing-chicken-wings', 'carbs_g', 0),
  ('ing-chicken-wings', 'fiber_g', 0),
  ('ing-chicken-wings', 'moisture_g', 65.5),
  ('ing-chicken-wings', 'ash_g', 0.77),
  ('ing-chicken-wings', 'ca_g', 0.012),
  ('ing-chicken-wings', 'p_g', 0.147),
  ('ing-chicken-wings', 'mg_mg', 19),
  ('ing-chicken-wings', 'k_mg', 185),
  ('ing-chicken-wings', 'na_mg', 73),
  ('ing-chicken-wings', 'fe_mg', 0.92),
  ('ing-chicken-wings', 'zn_mg', 1.38),
  ('ing-chicken-wings', 'cu_mg', 0.05),
  ('ing-chicken-wings', 'mn_mg', 0.02),
  ('ing-chicken-wings', 'se_mcg', 14.3),
  ('ing-chicken-wings', 'vit_a_iu', 145),
  ('ing-chicken-wings', 'vit_e_mg', 0.29),
  ('ing-chicken-wings', 'vit_b1_mg', 0.05),
  ('ing-chicken-wings', 'vit_b2_mg', 0.11),
  ('ing-chicken-wings', 'vit_b3_mg', 5.56),
  ('ing-chicken-wings', 'vit_b5_mg', 0.79),
  ('ing-chicken-wings', 'vit_b6_mg', 0.42),
  ('ing-chicken-wings', 'vit_b9_mcg', 4),
  ('ing-chicken-wings', 'vit_b12_mcg', 0.34),
  ('ing-chicken-wings', 'vit_c_mg', 0.5),
  ('ing-chicken-wings', 'omega_3_mg', 160),
  ('ing-chicken-wings', 'omega_6_g', 3.16),
  ('ing-chicken-thigh-bone', 'energy_kcal', 211),
  ('ing-chicken-thigh-bone', 'protein_g', 17.3),
  ('ing-chicken-thigh-bone', 'fat_g', 15.2),
  ('ing-chicken-thigh-bone', 'carbs_g', 0),
  ('ing-chicken-thigh-bone', 'fiber_g', 0),
  ('ing-chicken-thigh-bone', 'moisture_g', 66.8),
  ('ing-chicken-thigh-bone', 'ash_g', 0.85),
  ('ing-chicken-thigh-bone', 'ca_g', 0.01),
  ('ing-chicken-thigh-bone', 'p_g', 0.155),
  ('ing-chicken-thigh-bone', 'mg_mg', 20),
  ('ing-chicken-thigh-bone', 'k_mg', 208),
  ('ing-chicken-thigh-bone', 'na_mg', 77),
  ('ing-chicken-thigh-bone', 'fe_mg', 1.04),
  ('ing-chicken-thigh-bone', 'zn_mg', 1.92),
  ('ing-chicken-thigh-bone', 'cu_mg', 0.07),
  ('ing-chicken-thigh-bone', 'mn_mg', 0.02),
  ('ing-chicken-thigh-bone', 'se_mcg', 16.1),
  ('ing-chicken-thigh-bone', 'vit_a_iu', 148),
  ('ing-chicken-thigh-bone', 'vit_e_mg', 0.28),
  ('ing-chicken-thigh-bone', 'vit_b1_mg', 0.06),
  ('ing-chicken-thigh-bone', 'vit_b2_mg', 0.16),
  ('ing-chicken-thigh-bone', 'vit_b3_mg', 5.4),
  ('ing-chicken-thigh-bone', 'vit_b5_mg', 1.04),
  ('ing-chicken-thigh-bone', 'vit_b6_mg', 0.33),
  ('ing-chicken-thigh-bone', 'vit_b9_mcg', 6),
  ('ing-chicken-thigh-bone', 'vit_b12_mcg', 0.39),
  ('ing-chicken-thigh-bone', 'vit_c_mg', 1.4),
  ('ing-chicken-thigh-bone', 'omega_3_mg', 170),
  ('ing-chicken-thigh-bone', 'omega_6_g', 3.04),
  ('ing-cod-fillet', 'energy_kcal', 82),
  ('ing-cod-fillet', 'protein_g', 17.8),
  ('ing-cod-fillet', 'fat_g', 0.67),
  ('ing-cod-fillet', 'carbs_g', 0),
  ('ing-cod-fillet', 'fiber_g', 0),
  ('ing-cod-fillet', 'moisture_g', 81.2),
  ('ing-cod-fillet', 'ash_g', 1.16),
  ('ing-cod-fillet', 'ca_g', 0.016),
  ('ing-cod-fillet', 'p_g', 0.203),
  ('ing-cod-fillet', 'mg_mg', 32),
  ('ing-cod-fillet', 'k_mg', 413),
  ('ing-cod-fillet', 'na_mg', 54),
  ('ing-cod-fillet', 'fe_mg', 0.38),
  ('ing-cod-fillet', 'zn_mg', 0.45),
  ('ing-cod-fillet', 'cu_mg', 0.03),
  ('ing-cod-fillet', 'mn_mg', 0.015),
  ('ing-cod-fillet', 'i_mcg', 110),
  ('ing-cod-fillet', 'se_mcg', 33.1),
  ('ing-cod-fillet', 'vit_a_iu', 40),
  ('ing-cod-fillet', 'vit_d_iu', 36),
  ('ing-cod-fillet', 'vit_e_mg', 0.64),
  ('ing-cod-fillet', 'vit_k_mcg', 0.1),
  ('ing-cod-fillet', 'vit_b1_mg', 0.08),
  ('ing-cod-fillet', 'vit_b2_mg', 0.065),
  ('ing-cod-fillet', 'vit_b3_mg', 2.06),
  ('ing-cod-fillet', 'vit_b5_mg', 0.15),
  ('ing-cod-fillet', 'vit_b6_mg', 0.25),
  ('ing-cod-fillet', 'vit_b9_mcg', 7),
  ('ing-cod-fillet', 'vit_b12_mcg', 0.91),
  ('ing-cod-fillet', 'vit_c_mg', 1),
  ('ing-cod-fillet', 'taurine_mg', 108),
  ('ing-cod-fillet', 'omega_3_mg', 195),
  ('ing-cod-fillet', 'epa_mg', 64),
  ('ing-cod-fillet', 'dha_mg', 120),
  ('ing-cod-fillet', 'omega_6_g', 0.01),
  ('ing-trout-whole', 'energy_kcal', 141),
  ('ing-trout-whole', 'protein_g', 19.9),
  ('ing-trout-whole', 'fat_g', 6.18),
  ('ing-trout-whole', 'carbs_g', 0),
  ('ing-trout-whole', 'fiber_g', 0),
  ('ing-trout-whole', 'moisture_g', 72.5),
  ('ing-trout-whole', 'ash_g', 1.32),
  ('ing-trout-whole', 'ca_g', 0.025),
  ('ing-trout-whole', 'p_g', 0.226),
  ('ing-trout-whole', 'mg_mg', 25),
  ('ing-trout-whole', 'k_mg', 377),
  ('ing-trout-whole', 'na_mg', 51),
  ('ing-trout-whole', 'fe_mg', 0.31),
  ('ing-trout-whole', 'zn_mg', 0.44),
  ('ing-trout-whole', 'cu_mg', 0.05),
  ('ing-trout-whole', 'mn_mg', 0.02),
  ('ing-trout-whole', 'se_mcg', 12.6),
  ('ing-trout-whole', 'vit_a_iu', 281),
  ('ing-trout-whole', 'vit_d_iu', 635),
  ('ing-trout-whole', 'vit_e_mg', 2.34),
  ('ing-trout-whole', 'vit_k_mcg', 0.1),
  ('ing-trout-whole', 'vit_b1_mg', 0.15),
  ('ing-trout-whole', 'vit_b2_mg', 0.09),
  ('ing-trout-whole', 'vit_b3_mg', 5.38),
  ('ing-trout-whole', 'vit_b5_mg', 1.87),
  ('ing-trout-whole', 'vit_b6_mg', 0.41),
  ('ing-trout-whole', 'vit_b9_mcg', 13),
  ('ing-trout-whole', 'vit_b12_mcg', 4.5),
  ('ing-trout-whole', 'vit_c_mg', 2.9),
  ('ing-trout-whole', 'omega_3_mg', 935),
  ('ing-trout-whole', 'epa_mg', 259),
  ('ing-trout-whole', 'dha_mg', 668),
  ('ing-trout-whole', 'omega_6_g', 0.61),
  ('ing-goat-milk', 'energy_kcal', 69),
  ('ing-goat-milk', 'protein_g', 3.56),
  ('ing-goat-milk', 'fat_g', 4.14),
  ('ing-goat-milk', 'carbs_g', 4.45),
  ('ing-goat-milk', 'fiber_g', 0),
  ('ing-goat-milk', 'moisture_g', 87),
  ('ing-goat-milk', 'ash_g', 0.82),
  ('ing-goat-milk', 'ca_g', 0.134),
  ('ing-goat-milk', 'p_g', 0.111),
  ('ing-goat-milk', 'mg_mg', 14),
  ('ing-goat-milk', 'k_mg', 204),
  ('ing-goat-milk', 'na_mg', 50),
  ('ing-goat-milk', 'fe_mg', 0.05),
  ('ing-goat-milk', 'zn_mg', 0.3),
  ('ing-goat-milk', 'cu_mg', 0.05),
  ('ing-goat-milk', 'mn_mg', 0.02),
  ('ing-goat-milk', 'se_mcg', 1.4),
  ('ing-goat-milk', 'vit_a_iu', 198),
  ('ing-goat-milk', 'vit_d_iu', 51),
  ('ing-goat-milk', 'vit_e_mg', 0.07),
  ('ing-goat-milk', 'vit_k_mcg', 0.3),
  ('ing-goat-milk', 'vit_b1_mg', 0.05),
  ('ing-goat-milk', 'vit_b2_mg', 0.14),
  ('ing-goat-milk', 'vit_b3_mg', 0.28),
  ('ing-goat-milk', 'vit_b5_mg', 0.31),
  ('ing-goat-milk', 'vit_b6_mg', 0.05),
  ('ing-goat-milk', 'vit_b9_mcg', 1),
  ('ing-goat-milk', 'vit_b12_mcg', 0.07),
  ('ing-goat-milk', 'vit_c_mg', 1.3),
  ('ing-goat-milk', 'omega_3_mg', 40),
  ('ing-goat-milk', 'omega_6_g', 0.11),
  ('ing-apple', 'energy_kcal', 52),
  ('ing-apple', 'protein_g', 0.26),
  ('ing-apple', 'fat_g', 0.17),
  ('ing-apple', 'carbs_g', 13.8),
  ('ing-apple', 'fiber_g', 2.4),
  ('ing-apple', 'moisture_g', 85.6),
  ('ing-apple', 'ash_g', 0.19),
  ('ing-apple', 'ca_g', 0.006),
  ('ing-apple', 'p_g', 0.011),
  ('ing-apple', 'mg_mg', 5),
  ('ing-apple', 'k_mg', 107),
  ('ing-apple', 'na_mg', 1),
  ('ing-apple', 'fe_mg', 0.12),
  ('ing-apple', 'zn_mg', 0.04),
  ('ing-apple', 'cu_mg', 0.03),
  ('ing-apple', 'mn_mg', 0.035),
  ('ing-apple', 'se_mcg', 0),
  ('ing-apple', 'vit_a_iu', 54),
  ('ing-apple', 'vit_d_iu', 0),
  ('ing-apple', 'vit_e_mg', 0.18),
  ('ing-apple', 'vit_k_mcg', 2.2),
  ('ing-apple', 'vit_b1_mg', 0.017),
  ('ing-apple', 'vit_b2_mg', 0.026),
  ('ing-apple', 'vit_b3_mg', 0.091),
  ('ing-apple', 'vit_b5_mg', 0.061),
  ('ing-apple', 'vit_b6_mg', 0.041),
  ('ing-apple', 'vit_b9_mcg', 3),
  ('ing-apple', 'vit_b12_mcg', 0),
  ('ing-apple', 'vit_c_mg', 4.6),
  ('ing-apple', 'omega_3_mg', 9),
  ('ing-apple', 'omega_6_g', 0.04),
  ('ing-parsley', 'energy_kcal', 36),
  ('ing-parsley', 'protein_g', 2.97),
  ('ing-parsley', 'fat_g', 0.79),
  ('ing-parsley', 'carbs_g', 6.33),
  ('ing-parsley', 'fiber_g', 3.3),
  ('ing-parsley', 'moisture_g', 87.7),
  ('ing-parsley', 'ash_g', 2.2),
  ('ing-parsley', 'ca_g', 0.138),
  ('ing-parsley', 'p_g', 0.058),
  ('ing-parsley', 'mg_mg', 50),
  ('ing-parsley', 'k_mg', 554),
  ('ing-parsley', 'na_mg', 56),
  ('ing-parsley', 'fe_mg', 6.2),
  ('ing-parsley', 'zn_mg', 1.07),
  ('ing-parsley', 'cu_mg', 0.15),
  ('ing-parsley', 'mn_mg', 0.16),
  ('ing-parsley', 'se_mcg', 0.1),
  ('ing-parsley', 'vit_a_iu', 8424),
  ('ing-parsley', 'vit_d_iu', 0),
  ('ing-parsley', 'vit_e_mg', 0.75),
  ('ing-parsley', 'vit_k_mcg', 1640),
  ('ing-parsley', 'vit_b1_mg', 0.086),
  ('ing-parsley', 'vit_b2_mg', 0.098),
  ('ing-parsley', 'vit_b3_mg', 1.31),
  ('ing-parsley', 'vit_b5_mg', 0.4),
  ('ing-parsley', 'vit_b6_mg', 0.09),
  ('ing-parsley', 'vit_b9_mcg', 152),
  ('ing-parsley', 'vit_b12_mcg', 0),
  ('ing-parsley', 'vit_c_mg', 133),
  ('ing-parsley', 'omega_3_mg', 8),
  ('ing-parsley', 'omega_6_g', 0.12),
  ('ing-flaxseed', 'energy_kcal', 534),
  ('ing-flaxseed', 'protein_g', 18.3),
  ('ing-flaxseed', 'fat_g', 42.2),
  ('ing-flaxseed', 'carbs_g', 28.9),
  ('ing-flaxseed', 'fiber_g', 27.3),
  ('ing-flaxseed', 'moisture_g', 6.96),
  ('ing-flaxseed', 'ash_g', 3.72),
  ('ing-flaxseed', 'ca_g', 0.255),
  ('ing-flaxseed', 'p_g', 0.642),
  ('ing-flaxseed', 'mg_mg', 392),
  ('ing-flaxseed', 'k_mg', 813),
  ('ing-flaxseed', 'na_mg', 30),
  ('ing-flaxseed', 'fe_mg', 5.73),
  ('ing-flaxseed', 'zn_mg', 4.34),
  ('ing-flaxseed', 'cu_mg', 1.22),
  ('ing-flaxseed', 'mn_mg', 2.48),
  ('ing-flaxseed', 'se_mcg', 25.4),
  ('ing-flaxseed', 'vit_a_iu', 0),
  ('ing-flaxseed', 'vit_d_iu', 0),
  ('ing-flaxseed', 'vit_e_mg', 0.31),
  ('ing-flaxseed', 'vit_k_mcg', 4.3),
  ('ing-flaxseed', 'vit_b1_mg', 1.64),
  ('ing-flaxseed', 'vit_b2_mg', 0.16),
  ('ing-flaxseed', 'vit_b3_mg', 3.08),
  ('ing-flaxseed', 'vit_b5_mg', 0.99),
  ('ing-flaxseed', 'vit_b6_mg', 0.47),
  ('ing-flaxseed', 'vit_b9_mcg', 87),
  ('ing-flaxseed', 'vit_b12_mcg', 0),
  ('ing-flaxseed', 'vit_c_mg', 0.6),
  ('ing-flaxseed', 'omega_3_mg', 22813),
  ('ing-flaxseed', 'epa_mg', 0),
  ('ing-flaxseed', 'dha_mg', 0),
  ('ing-flaxseed', 'omega_6_g', 5.91),
  ('ing-fennel', 'energy_kcal', 31),
  ('ing-fennel', 'protein_g', 1.24),
  ('ing-fennel', 'fat_g', 0.2),
  ('ing-fennel', 'carbs_g', 7.3),
  ('ing-fennel', 'fiber_g', 3.1),
  ('ing-fennel', 'moisture_g', 90.2),
  ('ing-fennel', 'ash_g', 1.05),
  ('ing-fennel', 'ca_g', 0.049),
  ('ing-fennel', 'p_g', 0.05),
  ('ing-fennel', 'mg_mg', 17),
  ('ing-fennel', 'k_mg', 414),
  ('ing-fennel', 'na_mg', 52),
  ('ing-fennel', 'fe_mg', 0.73),
  ('ing-fennel', 'zn_mg', 0.2),
  ('ing-fennel', 'cu_mg', 0.066),
  ('ing-fennel', 'mn_mg', 0.19),
  ('ing-fennel', 'se_mcg', 0.7),
  ('ing-fennel', 'vit_a_iu', 963),
  ('ing-fennel', 'vit_d_iu', 0),
  ('ing-fennel', 'vit_e_mg', 0.58),
  ('ing-fennel', 'vit_k_mcg', 62.8),
  ('ing-fennel', 'vit_b1_mg', 0.01),
  ('ing-fennel', 'vit_b2_mg', 0.032),
  ('ing-fennel', 'vit_b3_mg', 0.64),
  ('ing-fennel', 'vit_b5_mg', 0.23),
  ('ing-fennel', 'vit_b6_mg', 0.047),
  ('ing-fennel', 'vit_b9_mcg', 27),
  ('ing-fennel', 'vit_b12_mcg', 0),
  ('ing-fennel', 'vit_c_mg', 12),
  ('ing-buckwheat', 'energy_kcal', 343),
  ('ing-buckwheat', 'protein_g', 13.3),
  ('ing-buckwheat', 'fat_g', 3.4),
  ('ing-buckwheat', 'carbs_g', 71.5),
  ('ing-buckwheat', 'fiber_g', 10),
  ('ing-buckwheat', 'moisture_g', 9.75),
  ('ing-buckwheat', 'ash_g', 2.1),
  ('ing-buckwheat', 'ca_g', 0.018),
  ('ing-buckwheat', 'p_g', 0.347),
  ('ing-buckwheat', 'mg_mg', 231),
  ('ing-buckwheat', 'k_mg', 460),
  ('ing-buckwheat', 'na_mg', 1),
  ('ing-buckwheat', 'fe_mg', 2.2),
  ('ing-buckwheat', 'zn_mg', 2.4),
  ('ing-buckwheat', 'cu_mg', 1.1),
  ('ing-buckwheat', 'mn_mg', 1.3),
  ('ing-buckwheat', 'se_mcg', 8.3),
  ('ing-buckwheat', 'vit_a_iu', 0),
  ('ing-buckwheat', 'vit_d_iu', 0),
  ('ing-buckwheat', 'vit_k_mcg', 7),
  ('ing-buckwheat', 'vit_b1_mg', 0.1),
  ('ing-buckwheat', 'vit_b2_mg', 0.43),
  ('ing-buckwheat', 'vit_b3_mg', 7.02),
  ('ing-buckwheat', 'vit_b5_mg', 1.23),
  ('ing-buckwheat', 'vit_b6_mg', 0.21),
  ('ing-buckwheat', 'vit_b9_mcg', 30),
  ('ing-buckwheat', 'vit_b12_mcg', 0),
  ('ing-buckwheat', 'vit_c_mg', 0),
  ('ing-buckwheat', 'omega_3_mg', 78),
  ('ing-buckwheat', 'omega_6_g', 0.96),
  ('ing-millet', 'energy_kcal', 378),
  ('ing-millet', 'protein_g', 11),
  ('ing-millet', 'fat_g', 4.22),
  ('ing-millet', 'carbs_g', 72.8),
  ('ing-millet', 'fiber_g', 8.5),
  ('ing-millet', 'moisture_g', 8.67),
  ('ing-millet', 'ash_g', 3.25),
  ('ing-millet', 'ca_g', 0.008),
  ('ing-millet', 'p_g', 0.285),
  ('ing-millet', 'mg_mg', 114),
  ('ing-millet', 'k_mg', 195),
  ('ing-millet', 'na_mg', 5),
  ('ing-millet', 'fe_mg', 3.01),
  ('ing-millet', 'zn_mg', 1.68),
  ('ing-millet', 'cu_mg', 0.75),
  ('ing-millet', 'mn_mg', 1.63),
  ('ing-millet', 'se_mcg', 2.7),
  ('ing-millet', 'vit_a_iu', 0),
  ('ing-millet', 'vit_d_iu', 0),
  ('ing-millet', 'vit_e_mg', 0.05),
  ('ing-millet', 'vit_k_mcg', 0.9),
  ('ing-millet', 'vit_b1_mg', 0.42),
  ('ing-millet', 'vit_b2_mg', 0.29),
  ('ing-millet', 'vit_b3_mg', 4.72),
  ('ing-millet', 'vit_b5_mg', 0.85),
  ('ing-millet', 'vit_b6_mg', 0.38),
  ('ing-millet', 'vit_b9_mcg', 85),
  ('ing-millet', 'vit_b12_mcg', 0),
  ('ing-millet', 'vit_c_mg', 0),
  ('ing-millet', 'omega_3_mg', 118),
  ('ing-millet', 'omega_6_g', 2.02),
  ('ing-rice', 'energy_kcal', 365),
  ('ing-rice', 'protein_g', 7.13),
  ('ing-rice', 'fat_g', 0.66),
  ('ing-rice', 'carbs_g', 80),
  ('ing-rice', 'fiber_g', 1.3),
  ('ing-rice', 'moisture_g', 11.6),
  ('ing-rice', 'ash_g', 0.64),
  ('ing-rice', 'ca_g', 0.028),
  ('ing-rice', 'p_g', 0.115),
  ('ing-rice', 'mg_mg', 25),
  ('ing-rice', 'k_mg', 115),
  ('ing-rice', 'na_mg', 5),
  ('ing-rice', 'fe_mg', 0.8),
  ('ing-rice', 'zn_mg', 1.09),
  ('ing-rice', 'cu_mg', 0.22),
  ('ing-rice', 'mn_mg', 1.09),
  ('ing-rice', 'se_mcg', 15.1),
  ('ing-rice', 'vit_a_iu', 0),
  ('ing-rice', 'vit_d_iu', 0),
  ('ing-rice', 'vit_e_mg', 0.11),
  ('ing-rice', 'vit_k_mcg', 0.1),
  ('ing-rice', 'vit_b1_mg', 0.07),
  ('ing-rice', 'vit_b2_mg', 0.049),
  ('ing-rice', 'vit_b3_mg', 1.6),
  ('ing-rice', 'vit_b5_mg', 1.01),
  ('ing-rice', 'vit_b6_mg', 0.164),
  ('ing-rice', 'vit_b9_mcg', 8),
  ('ing-rice', 'vit_b12_mcg', 0),
  ('ing-rice', 'vit_c_mg', 0),
  ('ing-rice', 'omega_3_mg', 27),
  ('ing-rice', 'omega_6_g', 0.15),
  ('ing-cod-liver-oil', 'energy_kcal', 902),
  ('ing-cod-liver-oil', 'protein_g', 0),
  ('ing-cod-liver-oil', 'fat_g', 100),
  ('ing-cod-liver-oil', 'carbs_g', 0),
  ('ing-cod-liver-oil', 'fiber_g', 0),
  ('ing-cod-liver-oil', 'moisture_g', 0),
  ('ing-cod-liver-oil', 'ash_g', 0),
  ('ing-cod-liver-oil', 'ca_g', 0),
  ('ing-cod-liver-oil', 'p_g', 0),
  ('ing-cod-liver-oil', 'mg_mg', 0),
  ('ing-cod-liver-oil', 'k_mg', 0),
  ('ing-cod-liver-oil', 'na_mg', 0),
  ('ing-cod-liver-oil', 'fe_mg', 0),
  ('ing-cod-liver-oil', 'zn_mg', 0),
  ('ing-cod-liver-oil', 'cu_mg', 0),
  ('ing-cod-liver-oil', 'mn_mg', 0),
  ('ing-cod-liver-oil', 'se_mcg', 0),
  ('ing-cod-liver-oil', 'vit_a_iu', 100000),
  ('ing-cod-liver-oil', 'vit_d_iu', 10000),
  ('ing-cod-liver-oil', 'vit_e_mg', 0),
  ('ing-cod-liver-oil', 'vit_k_mcg', 0),
  ('ing-cod-liver-oil', 'vit_b1_mg', 0),
  ('ing-cod-liver-oil', 'vit_b2_mg', 0),
  ('ing-cod-liver-oil', 'vit_b3_mg', 0),
  ('ing-cod-liver-oil', 'vit_b5_mg', 0),
  ('ing-cod-liver-oil', 'vit_b6_mg', 0),
  ('ing-cod-liver-oil', 'vit_b9_mcg', 0),
  ('ing-cod-liver-oil', 'vit_b12_mcg', 0),
  ('ing-cod-liver-oil', 'vit_c_mg', 0),
  ('ing-cod-liver-oil', 'omega_3_mg', 19736),
  ('ing-cod-liver-oil', 'epa_mg', 6898),
  ('ing-cod-liver-oil', 'dha_mg', 10968),
  ('ing-cod-liver-oil', 'omega_6_g', 0.94),
  ('ing-spirulina', 'energy_kcal', 290),
  ('ing-spirulina', 'protein_g', 57.5),
  ('ing-spirulina', 'fat_g', 7.72),
  ('ing-spirulina', 'carbs_g', 23.9),
  ('ing-spirulina', 'fiber_g', 3.6),
  ('ing-spirulina', 'moisture_g', 4.68),
  ('ing-spirulina', 'ash_g', 6.23),
  ('ing-spirulina', 'ca_g', 0.12),
  ('ing-spirulina', 'p_g', 0.118),
  ('ing-spirulina', 'mg_mg', 195),
  ('ing-spirulina', 'k_mg', 1363),
  ('ing-spirulina', 'na_mg', 1048),
  ('ing-spirulina', 'fe_mg', 28.5),
  ('ing-spirulina', 'zn_mg', 2),
  ('ing-spirulina', 'cu_mg', 6.1),
  ('ing-spirulina', 'mn_mg', 1.9),
  ('ing-spirulina', 'se_mcg', 7.2),
  ('ing-spirulina', 'vit_a_iu', 570),
  ('ing-spirulina', 'vit_d_iu', 0),
  ('ing-spirulina', 'vit_e_mg', 5),
  ('ing-spirulina', 'vit_k_mcg', 25.5),
  ('ing-spirulina', 'vit_b1_mg', 2.38),
  ('ing-spirulina', 'vit_b2_mg', 3.67),
  ('ing-spirulina', 'vit_b3_mg', 12.8),
  ('ing-spirulina', 'vit_b5_mg', 3.48),
  ('ing-spirulina', 'vit_b6_mg', 0.364),
  ('ing-spirulina', 'vit_b9_mcg', 94),
  ('ing-spirulina', 'vit_b12_mcg', 0),
  ('ing-spirulina', 'vit_c_mg', 10.1),
  ('ing-spirulina', 'omega_3_mg', 823),
  ('ing-spirulina', 'omega_6_g', 1.25)
on conflict (ingredient_id, nutrient_key) do update set amount_per_100g = excluded.amount_per_100g;

-- 10. Commercial BARF catalog items & composition versions (idempotent upsert by canonical slug)
begin;
select set_config('barfiq.internal_verification', 'on', true);
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-beef-complete-mix', 'Vetamix', 'Hovězí komplet BARF (svalovina, dršťky, játra)', 'Beef Complete BARF Mix (muscle, tripe, liver)', '', '', 'BARF_MIX', 'VERIFIED', false, array['BEEF']::text[], 'BARFiq Seed', 4, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, true, '[{"id":"cl-1","ingredientId":"ing-beef-chuck","rawLabelText":"Hovězí svalovina 70 %","percentage":70,"hasGenericDeclaration":false},{"id":"cl-2","ingredientId":"ing-beef-green-tripe","rawLabelText":"Neprané hovězí dršťky 20 %","percentage":20,"hasGenericDeclaration":false},{"id":"cl-3","ingredientId":"ing-beef-liver","rawLabelText":"Hovězí játra 10 %","percentage":10,"hasGenericDeclaration":false}]'::jsonb, '{"energy_kcal":183,"protein_g":17.5,"fat_g":11.8,"carbs_g":0.4,"fiber_g":0.1,"moisture_g":69.3,"ca_g":0.025,"p_g":0.175,"mg_mg":17,"k_mg":247,"na_mg":72,"fe_mg":2.13,"zn_mg":3.83,"cu_mg":1.05,"mn_mg":0.14,"se_mcg":17.3,"vit_a_iu":1710,"vit_d_iu":8,"vit_e_mg":0.24,"vit_b1_mg":0.07,"vit_b2_mg":0.4,"vit_b6_mg":0.36,"vit_b12_mcg":7.9,"omega_3_mg":56,"omega_6_g":0.37}'::jsonb, array['DIGESTIVE_ENZYMES', 'PROBIOTICS']::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-poultry-blend-pending', 'Falco', 'Drůbeží BARF směs (kuřecí krky a prsa)', 'Poultry BARF Blend (chicken necks & breast)', '', '', 'BARF_MIX', 'VERIFIED', false, array['POULTRY', 'CHICKEN']::text[], 'BARFiq Seed', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, true, '[{"id":"cl-4","ingredientId":"ing-chicken-breast","rawLabelText":"Kuřecí svalovina 60 %","percentage":60,"hasGenericDeclaration":false},{"id":"cl-5","ingredientId":"ing-chicken-necks","rawLabelText":"Kuřecí krky 40 %","percentage":40,"hasGenericDeclaration":false}]'::jsonb, '{"energy_kcal":150,"protein_g":19.3,"fat_g":7.4,"carbs_g":0,"fiber_g":0,"moisture_g":70.7,"ca_g":0.623,"p_g":0.468,"mg_mg":28,"k_mg":262,"na_mg":56,"fe_mg":0.7,"zn_mg":1.09,"cu_mg":0.05,"mn_mg":0.01,"i_mcg":1.7,"se_mcg":18.9,"vit_a_iu":56,"vit_d_iu":8,"vit_e_mg":0.46,"vit_k_mcg":1,"vit_b1_mg":0.07,"vit_b2_mg":0.16,"vit_b6_mg":0.57,"vit_b12_mcg":0.27,"omega_3_mg":65,"omega_6_g":1.23}'::jsonb, array['JOINT_COLLAGEN']::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-incomplete-derivatives-can', 'GenericPet', 'Konzerva Masová směs (živočišné deriváty - neúplné složení)', 'Canned Meat Mix (animal derivatives - incomplete label)', '', '', 'CANNED', 'VERIFIED', true, array['BEEF']::text[], 'BARFiq Seed', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cl-6","ingredientId":"ing-beef-chuck","rawLabelText":"Hovězí maso (min. 4 %)","percentage":4,"hasGenericDeclaration":false},{"id":"cl-7","ingredientId":null,"rawLabelText":"Maso a výrobky živočišného původu (živočišné deriváty)","percentage":null,"hasGenericDeclaration":true}]'::jsonb, '{"energy_kcal":110,"protein_g":10,"fat_g":6.5,"moisture_g":79}'::jsonb, '{}'::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-hovezi-libove-mlete-s-chrupavkou', 'Papa Don / RAK-Brno', 'Hovězí libové mleté s chrupavkou', 'Lean Ground Beef with Cartilage & Organs', 'Mleté hovězí s chrupavkou a vnitřnostmi (5 % kostí). Poměr masa a vnitřností není přesně uveden.', 'Ground beef with cartilage and organs (5% bone); exact meat/organ ratio unspecified.', 'BARF_MIX', 'VERIFIED', true, array['BEEF']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-hovezi-libove-mlete-s-chrupavkou-l1","ingredientId":"ing-beef-chuck","rawLabelText":"Hovězí svalovina","percentage":null,"hasGenericDeclaration":false},{"id":"cat-imp-hovezi-libove-mlete-s-chrupavkou-l2","ingredientId":"ing-beef-trachea","rawLabelText":"Hovězí chrupavka a kosti (5 %)","percentage":5,"hasGenericDeclaration":false},{"id":"cat-imp-hovezi-libove-mlete-s-chrupavkou-l3","ingredientId":"ing-beef-liver","rawLabelText":"Hovězí vnitřnosti (poměr neuveden)","percentage":null,"hasGenericDeclaration":false}]'::jsonb, '{}'::jsonb, array['JOINT_COLLAGEN']::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-hovezi-svalovina-hrubomleta-chrupavky', 'Papa Don / RAK-Brno', 'Hovězí svalovina hrubomletá s chrupavkami', 'Coarse Ground Beef Muscle with Cartilage', '100 % hovězí svalovina s chrupavkami bez přesného poměru chrupavek.', '100% beef muscle with cartilage; exact cartilage percentage unspecified.', 'BARF_MIX', 'VERIFIED', true, array['BEEF']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-hovezi-svalovina-hrubomleta-chrupavky-l1","ingredientId":"ing-beef-chuck","rawLabelText":"Hovězí svalovina","percentage":null,"hasGenericDeclaration":false},{"id":"cat-imp-hovezi-svalovina-hrubomleta-chrupavky-l2","ingredientId":"ing-beef-trachea","rawLabelText":"Hovězí chrupavky","percentage":null,"hasGenericDeclaration":false}]'::jsonb, '{}'::jsonb, array['JOINT_COLLAGEN']::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-hovezi-s-droby-special', 'Papa Don / RAK-Brno', 'Hovězí s droby speciál', 'Beef Meat & Offal Special (45/55)', 'Hovězí maso (ořez, chrupavky) 45 %, hovězí droby 55 %.', 'Beef meat and cartilage 45%, beef offal 55%.', 'BARF_MIX', 'VERIFIED', false, array['BEEF']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, true, '[{"id":"cat-imp-hovezi-s-droby-special-l1","ingredientId":"ing-beef-chuck","rawLabelText":"Hovězí maso (ořez, chrupavky) 45 %","percentage":45,"hasGenericDeclaration":false},{"id":"cat-imp-hovezi-s-droby-special-l2","ingredientId":"ing-beef-heart","rawLabelText":"Hovězí droby 55 %","percentage":55,"hasGenericDeclaration":false}]'::jsonb, '{}'::jsonb, array['JOINT_COLLAGEN']::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-hovezi-mlete-s-droby', 'Papa Don / RAK-Brno', 'Hovězí mleté s droby', 'Ground Beef with Offal', 'Mleté hovězí maso s droby bez uvedeného přesného poměru.', 'Ground beef meat with offal; exact ratio unspecified.', 'BARF_MIX', 'VERIFIED', true, array['BEEF']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-hovezi-mlete-s-droby-l1","ingredientId":"ing-beef-chuck","rawLabelText":"Hovězí maso","percentage":null,"hasGenericDeclaration":false},{"id":"cat-imp-hovezi-mlete-s-droby-l2","ingredientId":"ing-beef-heart","rawLabelText":"Hovězí droby","percentage":null,"hasGenericDeclaration":false}]'::jsonb, '{}'::jsonb, '{}'::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-hovezi-s-droby-a-chrupavkou-mix', 'Papa Don / RAK-Brno', 'Hovězí s droby a chrupavkou MIX', 'Frozen Beef, Offal & Cartilage Mix', 'Mražená směs hovězího masa, drobů a chrupavek bez uvedeného poměru.', 'Frozen mix of beef meat, offal, and cartilage; exact ratios unspecified.', 'BARF_MIX', 'VERIFIED', true, array['BEEF']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-hovezi-s-droby-a-chrupavkou-mix-l1","ingredientId":"ing-beef-chuck","rawLabelText":"Hovězí maso","percentage":null,"hasGenericDeclaration":false},{"id":"cat-imp-hovezi-s-droby-a-chrupavkou-mix-l2","ingredientId":"ing-beef-heart","rawLabelText":"Hovězí droby","percentage":null,"hasGenericDeclaration":false},{"id":"cat-imp-hovezi-s-droby-a-chrupavkou-mix-l3","ingredientId":"ing-beef-trachea","rawLabelText":"Hovězí chrupavky","percentage":null,"hasGenericDeclaration":false}]'::jsonb, '{}'::jsonb, array['JOINT_COLLAGEN']::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-hovezi-maso-s-nepranymi-drstkami', 'Papa Don / RAK-Brno', 'Hovězí maso s nepranými dršťkami', 'Beef Meat with Green Tripe Mix', 'Mražená směs hovězího masa a nepraných drštěk bez uvedeného poměru.', 'Frozen mix of beef meat and green beef tripe; exact ratio unspecified.', 'BARF_MIX', 'VERIFIED', true, array['BEEF']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-hovezi-maso-s-nepranymi-drstkami-l1","ingredientId":"ing-beef-chuck","rawLabelText":"Hovězí maso","percentage":null,"hasGenericDeclaration":false},{"id":"cat-imp-hovezi-maso-s-nepranymi-drstkami-l2","ingredientId":"ing-beef-green-tripe","rawLabelText":"Neprané hovězí dršťky","percentage":null,"hasGenericDeclaration":false}]'::jsonb, '{}'::jsonb, array['PROBIOTICS', 'DIGESTIVE_ENZYMES']::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-hovezi-mlete-s-mrkvi', 'Papa Don / RAK-Brno', 'Hovězí mleté s mrkví', 'Ground Beef with Carrots', 'Mleté hovězí maso s mrkví bez uvedeného poměru.', 'Ground beef with carrots; exact percentage unspecified.', 'BARF_MIX', 'VERIFIED', true, array['BEEF']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-hovezi-mlete-s-mrkvi-l1","ingredientId":"ing-beef-chuck","rawLabelText":"Hovězí maso","percentage":null,"hasGenericDeclaration":false},{"id":"cat-imp-hovezi-mlete-s-mrkvi-l2","ingredientId":"ing-carrots","rawLabelText":"Mrkev","percentage":null,"hasGenericDeclaration":false}]'::jsonb, '{}'::jsonb, array['SOLUBLE_FIBER', 'INSOLUBLE_FIBER']::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-hovezi-a-veprova-svalovina-krajena', 'Papa Don / RAK-Brno', 'Hovězí a vepřová svalovina krájená', 'Sliced Beef & Pork Muscle Mix', 'Krájená směs hovězí a vepřové svaloviny bez uvedeného poměru.', 'Sliced mix of beef and pork muscle meat; exact ratio unspecified.', 'BARF_MIX', 'VERIFIED', true, array['BEEF', 'PORK']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-hovezi-a-veprova-svalovina-krajena-l1","ingredientId":"ing-beef-chuck","rawLabelText":"Hovězí svalovina","percentage":null,"hasGenericDeclaration":false},{"id":"cat-imp-hovezi-a-veprova-svalovina-krajena-l2","ingredientId":"ing-pork-loin","rawLabelText":"Vepřová svalovina","percentage":null,"hasGenericDeclaration":false}]'::jsonb, '{}'::jsonb, '{}'::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-veprova-svalovina-s-chrupavkou', 'Papa Don / RAK-Brno', 'Vepřová svalovina s chrupavkou (70/30)', 'Ground Pork Muscle with Cartilage (70/30)', 'Mletá vepřová svalovina (70 %) a vepřová chrupavka (30 %).', 'Ground pork muscle (70%) and pork cartilage (30%).', 'BARF_MIX', 'VERIFIED', false, array['PORK']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, true, '[{"id":"cat-imp-veprova-svalovina-s-chrupavkou-l1","ingredientId":"ing-pork-loin","rawLabelText":"Vepřová svalovina 70 %","percentage":70,"hasGenericDeclaration":false},{"id":"cat-imp-veprova-svalovina-s-chrupavkou-l2","ingredientId":"ing-piglet-bones","rawLabelText":"Vepřová chrupavka 30 %","percentage":30,"hasGenericDeclaration":false}]'::jsonb, '{}'::jsonb, array['JOINT_COLLAGEN']::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-seleci-sekane', 'Papa Don / RAK-Brno', 'Selečí sekané s kůží', 'Chopped Piglet Muscle with Skin', 'Selečí sekaná svalovina s kůží, bez kosti, max. 15 % tuku.', 'Chopped boneless piglet muscle with skin, max 15% fat.', 'BARF_MIX', 'VERIFIED', true, array['PORK']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-seleci-sekane-l1","ingredientId":"ing-pork-loin","rawLabelText":"Selečí svalovina s kůží (max. 15 % tuku)","percentage":null,"hasGenericDeclaration":false}]'::jsonb, '{}'::jsonb, array['JOINT_COLLAGEN']::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-kure-cele-mlete', 'Papa Don / RAK-Brno', 'Kuře celé mleté (s kostmi)', 'Whole Ground Chicken (with bones, no offal)', 'Mleté celé kuře včetně kostí, bez drobů (přesný podíl kostí neuveden).', 'Whole ground chicken including bones, without offal; exact bone ratio unspecified.', 'BARF_MIX', 'VERIFIED', true, array['POULTRY', 'CHICKEN']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-kure-cele-mlete-l1","ingredientId":"ing-chicken-breast","rawLabelText":"Kuřecí svalovina","percentage":null,"hasGenericDeclaration":false},{"id":"cat-imp-kure-cele-mlete-l2","ingredientId":"ing-chicken-carcass","rawLabelText":"Kuřecí kosti a kostra","percentage":null,"hasGenericDeclaration":false}]'::jsonb, '{}'::jsonb, array['JOINT_COLLAGEN']::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-kure-cele-sekane-kusove', 'Papa Don / RAK-Brno', 'Kuře celé sekané kusové', 'Whole Chopped Chicken (chunky, no offal)', 'Sekané celé kuře bez drobů včetně kostí.', 'Chopped whole chicken with bones, without offal.', 'BARF_MIX', 'VERIFIED', true, array['POULTRY', 'CHICKEN']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-kure-cele-sekane-kusove-l1","ingredientId":"ing-chicken-thigh-bone","rawLabelText":"Sekané celé kuře s kostmi","percentage":null,"hasGenericDeclaration":false}]'::jsonb, '{}'::jsonb, array['JOINT_COLLAGEN']::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-drubez-s-hovezim', 'Papa Don / RAK-Brno', 'Drůbež s hovězím', 'Poultry & Beef Frozen Mix', 'Mražená směs drůbežího a hovězího masa bez uvedeného poměru.', 'Frozen mix of poultry and beef meat; exact ratio unspecified.', 'BARF_MIX', 'VERIFIED', true, array['POULTRY', 'CHICKEN', 'BEEF']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-drubez-s-hovezim-l1","ingredientId":"ing-chicken-breast","rawLabelText":"Drůbeží maso","percentage":null,"hasGenericDeclaration":false},{"id":"cat-imp-drubez-s-hovezim-l2","ingredientId":"ing-beef-chuck","rawLabelText":"Hovězí maso","percentage":null,"hasGenericDeclaration":false}]'::jsonb, '{}'::jsonb, '{}'::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-kachna-cela-mleta', 'Papa Don / RAK-Brno', 'Kachna celá mletá (80/20)', 'Whole Ground Duck with Necks (80/20)', 'Kachna včetně kostí 80 %, kachní krky 20 %.', 'Whole duck with bones 80%, duck necks 20%.', 'BARF_MIX', 'VERIFIED', false, array['POULTRY', 'DUCK']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, true, '[{"id":"cat-imp-kachna-cela-mleta-l1","ingredientId":"ing-duck-breast","rawLabelText":"Kachna včetně kostí 80 %","percentage":80,"hasGenericDeclaration":false},{"id":"cat-imp-kachna-cela-mleta-l2","ingredientId":"ing-duck-necks","rawLabelText":"Kachní krky 20 %","percentage":20,"hasGenericDeclaration":false}]'::jsonb, '{}'::jsonb, array['JOINT_COLLAGEN']::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-kachna-cela-mleta-bez-vnitrnosti', 'Papa Don / RAK-Brno', 'Kachna celá mletá bez vnitřností', 'Whole Ground Duck without Offal', 'Mletá celá kachna bez vnitřností, včetně kostí (přesný podíl kostí neuveden).', 'Ground whole duck with bones and no offal; exact bone percentage unspecified.', 'BARF_MIX', 'VERIFIED', true, array['POULTRY', 'DUCK']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-kachna-cela-mleta-bez-vnitrnosti-l1","ingredientId":"ing-duck-breast","rawLabelText":"Kachní svalovina","percentage":null,"hasGenericDeclaration":false},{"id":"cat-imp-kachna-cela-mleta-bez-vnitrnosti-l2","ingredientId":"ing-duck-necks","rawLabelText":"Kachní kosti","percentage":null,"hasGenericDeclaration":false}]'::jsonb, '{}'::jsonb, array['JOINT_COLLAGEN']::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-kruti-orez-s-chrupavkou', 'Papa Don / RAK-Brno', 'Krůtí ořez s chrupavkou kusový', 'Chunky Turkey Trim with Cartilage', 'Krůtí svalovina a krůtí chrupavky, kusové maso.', 'Chunky turkey muscle trim with cartilage; exact ratio unspecified.', 'BARF_MIX', 'VERIFIED', true, array['POULTRY', 'TURKEY']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-kruti-orez-s-chrupavkou-l1","ingredientId":"ing-turkey-thigh","rawLabelText":"Krůtí svalovina a chrupavky","percentage":null,"hasGenericDeclaration":false}]'::jsonb, '{}'::jsonb, array['JOINT_COLLAGEN']::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-kruti-svalovina-mleta', 'Papa Don / RAK-Brno', 'Krůtí svalovina mletá s chrupavkami', 'Ground Turkey Muscle with Cartilage', 'Mletá krůtí svalovina s chrupavkami bez uvedeného poměru.', 'Ground turkey muscle with cartilage; exact ratio unspecified.', 'BARF_MIX', 'VERIFIED', true, array['POULTRY', 'TURKEY']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-kruti-svalovina-mleta-l1","ingredientId":"ing-turkey-thigh","rawLabelText":"Krůtí svalovina s chrupavkami","percentage":null,"hasGenericDeclaration":false}]'::jsonb, '{}'::jsonb, array['JOINT_COLLAGEN']::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-kruti-maso-s-kostmi', 'Papa Don / RAK-Brno', 'Krůtí maso včetně kostí', 'Turkey Meat with Bones (no offal)', 'Krůta včetně kostí, bez drobů (poměr kostí neuveden).', 'Whole turkey including bones, without offal; exact bone ratio unspecified.', 'BARF_MIX', 'VERIFIED', true, array['POULTRY', 'TURKEY']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-kruti-maso-s-kostmi-l1","ingredientId":"ing-turkey-thigh","rawLabelText":"Krůta včetně kostí","percentage":null,"hasGenericDeclaration":false}]'::jsonb, '{}'::jsonb, array['JOINT_COLLAGEN']::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-zverina-mix-s-vnitrnostmi', 'Papa Don / RAK-Brno', 'Zvěřina mix s hovězími vnitřnostmi', 'Venison Mix with Beef Offal', 'Mletá směs zvěřiny s hovězími vnitřnostmi bez uvedeného poměru.', 'Ground venison mixed with beef offal; exact ratio unspecified.', 'BARF_MIX', 'VERIFIED', true, array['VENISON', 'BEEF']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-zverina-mix-s-vnitrnostmi-l1","ingredientId":"ing-venison-muscle","rawLabelText":"Zvěřina svalovina","percentage":null,"hasGenericDeclaration":false},{"id":"cat-imp-zverina-mix-s-vnitrnostmi-l2","ingredientId":"ing-beef-liver","rawLabelText":"Hovězí vnitřnosti","percentage":null,"hasGenericDeclaration":false}]'::jsonb, '{}'::jsonb, '{}'::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-zverina-orez-jemne-krajeny', 'Papa Don / RAK-Brno', 'Zvěřina ořez jemně krájený (se šlachami)', 'Finely Chopped Venison Trim with Tendons & Cartilage', 'Svalovina ze zvěřiny vysoké, šlachy a chrupavky.', 'Game muscle trim with tendons and cartilage; exact ratio unspecified.', 'BARF_MIX', 'VERIFIED', true, array['VENISON']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-zverina-orez-jemne-krajeny-l1","ingredientId":"ing-venison-muscle","rawLabelText":"Zvěřina svalovina, šlachy a chrupavky","percentage":null,"hasGenericDeclaration":false}]'::jsonb, '{}'::jsonb, array['JOINT_COLLAGEN']::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-kralik-zeleny-s-kostmi-zaludky', 'Papa Don / RAK-Brno', 'Králík zelený s kostmi a natrávenými žaludky', 'Green Ground Rabbit with Bones & Stomach Contents', 'Králík mletý s chrupavkami, kostmi a žaludky včetně natráveniny.', 'Ground rabbit with cartilage, bones, and green stomachs; exact ratios unspecified.', 'BARF_MIX', 'VERIFIED', true, array['RABBIT']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-kralik-zeleny-s-kostmi-zaludky-l1","ingredientId":"ing-rabbit-muscle","rawLabelText":"Králík s kostmi, chrupavkami a natrávenými žaludky","percentage":null,"hasGenericDeclaration":false}]'::jsonb, '{}'::jsonb, array['JOINT_COLLAGEN', 'PROBIOTICS', 'DIGESTIVE_ENZYMES']::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-kralik-mlet-s-kostmi', 'Papa Don / RAK-Brno', 'Králík mletý s kostmi', 'Ground Rabbit with Bones & Cartilage', 'Králičí maso včetně chrupavek a kostí.', 'Ground rabbit meat with cartilage and bones; exact bone ratio unspecified.', 'BARF_MIX', 'VERIFIED', true, array['RABBIT']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-kralik-mlet-s-kostmi-l1","ingredientId":"ing-rabbit-muscle","rawLabelText":"Králičí maso s kostmi a chrupavkami","percentage":null,"hasGenericDeclaration":false}]'::jsonb, '{}'::jsonb, array['JOINT_COLLAGEN']::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-kralik-s-kurecim-mlet', 'Papa Don / RAK-Brno', 'Králík s kuřecím masem mletý', 'Ground Rabbit & Chicken Mix', 'Mletá směs králičího a kuřecího masa bez uvedeného poměru.', 'Ground mix of rabbit and chicken meat; exact ratio unspecified.', 'BARF_MIX', 'VERIFIED', true, array['RABBIT', 'POULTRY', 'CHICKEN']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-kralik-s-kurecim-mlet-l1","ingredientId":"ing-rabbit-muscle","rawLabelText":"Králičí maso","percentage":null,"hasGenericDeclaration":false},{"id":"cat-imp-kralik-s-kurecim-mlet-l2","ingredientId":"ing-chicken-breast","rawLabelText":"Kuřecí maso","percentage":null,"hasGenericDeclaration":false}]'::jsonb, '{}'::jsonb, '{}'::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-kralici-maso-chrupavky-paex', 'Paex', 'Králičí maso a chrupavky (Paex)', 'Rabbit Meat & Cartilage (Paex)', 'Mražené králičí maso s chrupavkami.', 'Frozen rabbit meat with cartilage; exact ratio unspecified.', 'BARF_MIX', 'VERIFIED', true, array['RABBIT']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-kralici-maso-chrupavky-paex-l1","ingredientId":"ing-rabbit-muscle","rawLabelText":"Králičí maso a chrupavky","percentage":null,"hasGenericDeclaration":false}]'::jsonb, '{}'::jsonb, array['JOINT_COLLAGEN']::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-jehne-cele-mlete', 'Papa Don / RAK-Brno', 'Jehně celé mleté (s kostmi)', 'Whole Ground Lamb with Bones', 'Jehněčí ořez svaloviny s podílem kostí.', 'Ground lamb muscle trim with bones; exact bone ratio unspecified.', 'BARF_MIX', 'VERIFIED', true, array['LAMB']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-jehne-cele-mlete-l1","ingredientId":"ing-lamb-shoulder","rawLabelText":"Jehněčí svalovina","percentage":null,"hasGenericDeclaration":false},{"id":"cat-imp-jehne-cele-mlete-l2","ingredientId":"ing-lamb-ribs","rawLabelText":"Jehněčí kosti","percentage":null,"hasGenericDeclaration":false}]'::jsonb, '{}'::jsonb, array['JOINT_COLLAGEN']::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-jehne-s-hovezim-a-kurecim', 'Papa Don / RAK-Brno', 'Jehně s hovězím a kuřecím', 'Ground Lamb, Beef & Chicken Mix', 'Mletá směs jehněte s hovězím a kuřecím masem.', 'Ground mix of lamb, beef, and chicken meat; exact ratios unspecified.', 'BARF_MIX', 'VERIFIED', true, array['LAMB', 'BEEF', 'POULTRY', 'CHICKEN']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-jehne-s-hovezim-a-kurecim-l1","ingredientId":"ing-lamb-shoulder","rawLabelText":"Jehněčí maso","percentage":null,"hasGenericDeclaration":false},{"id":"cat-imp-jehne-s-hovezim-a-kurecim-l2","ingredientId":"ing-beef-chuck","rawLabelText":"Hovězí maso","percentage":null,"hasGenericDeclaration":false},{"id":"cat-imp-jehne-s-hovezim-a-kurecim-l3","ingredientId":"ing-chicken-breast","rawLabelText":"Kuřecí maso","percentage":null,"hasGenericDeclaration":false}]'::jsonb, '{}'::jsonb, '{}'::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-jehneci-drstky-chrupavky-paex', 'Paex', 'Jehněčí maso, dršťky a chrupavky (Paex)', 'Lamb Meat, Green Tripe & Cartilage (Paex)', 'Mražená směs jehněčího masa, drštěk a chrupavek.', 'Frozen mix of lamb meat, tripe, and cartilage; exact ratios unspecified.', 'BARF_MIX', 'VERIFIED', true, array['LAMB']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-jehneci-drstky-chrupavky-paex-l1","ingredientId":"ing-lamb-shoulder","rawLabelText":"Jehněčí maso","percentage":null,"hasGenericDeclaration":false},{"id":"cat-imp-jehneci-drstky-chrupavky-paex-l2","ingredientId":"ing-lamb-green-tripe","rawLabelText":"Jehněčí dršťky","percentage":null,"hasGenericDeclaration":false},{"id":"cat-imp-jehneci-drstky-chrupavky-paex-l3","ingredientId":"ing-lamb-ribs","rawLabelText":"Jehněčí chrupavky","percentage":null,"hasGenericDeclaration":false}]'::jsonb, '{}'::jsonb, array['PROBIOTICS', 'DIGESTIVE_ENZYMES', 'JOINT_COLLAGEN']::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-masova-smes-hovezi-veprove-drubezi', 'Papa Don / RAK-Brno', 'Masová směs (hovězí + vepřové + drůbeží)', 'Triple Meat Mix (Beef, Pork & Poultry)', 'Mražená směs hovězího, vepřového a drůbežího masa bez uvedeného poměru.', 'Frozen mix of beef, pork, and poultry meat; exact ratios unspecified.', 'BARF_MIX', 'VERIFIED', true, array['BEEF', 'PORK', 'POULTRY', 'CHICKEN']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-masova-smes-hovezi-veprove-drubezi-l1","ingredientId":"ing-beef-chuck","rawLabelText":"Hovězí maso","percentage":null,"hasGenericDeclaration":false},{"id":"cat-imp-masova-smes-hovezi-veprove-drubezi-l2","ingredientId":"ing-pork-loin","rawLabelText":"Vepřové maso","percentage":null,"hasGenericDeclaration":false},{"id":"cat-imp-masova-smes-hovezi-veprove-drubezi-l3","ingredientId":"ing-chicken-breast","rawLabelText":"Drůbeží maso","percentage":null,"hasGenericDeclaration":false}]'::jsonb, '{}'::jsonb, '{}'::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-droby-a-orez-nahrubo-salam', 'Papa Don / RAK-Brno', 'Droby a ořez nahrubo salám', 'Coarse Beef Trim & Offal Roll', 'Mletá směs z drobů a hovězího ořezu s přirozeným podílem sodíku a hořčíku.', 'Coarse ground roll of offal and beef trim; offal species and ratios unspecified.', 'BARF_MIX', 'VERIFIED', true, array['BEEF']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-droby-a-orez-nahrubo-salam-l1","ingredientId":"ing-beef-chuck","rawLabelText":"Hovězí ořez","percentage":null,"hasGenericDeclaration":false},{"id":"cat-imp-droby-a-orez-nahrubo-salam-l2","ingredientId":null,"rawLabelText":"Droby (druh nespecifikován)","percentage":null,"hasGenericDeclaration":true}]'::jsonb, '{}'::jsonb, '{}'::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-droby-a-orez-special', 'Papa Don / RAK-Brno', 'Droby a ořez Speciál (druh masa nespecifikován)', 'Offal & Trim Special (Unspecified Species)', 'Směs drobů a ořezu (druh masa ve zdroji nespecifikován) - nelze ověřit alergeny.', 'Mix of offal and meat trim with unspecified animal species - unverifiable.', 'BARF_MIX', 'VERIFIED', true, '{}'::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-droby-a-orez-special-l1","ingredientId":null,"rawLabelText":"Droby a ořez (druh masa nespecifikován / unspecified meat)","percentage":null,"hasGenericDeclaration":true}]'::jsonb, '{}'::jsonb, '{}'::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-losos-cely-mlet', 'Papa Don / RAK-Brno', 'Losos celý mletý (včetně kostí)', 'Whole Ground Salmon (with bones)', 'Mletý losos včetně kostí (přesný podíl kostí neuveden).', 'Whole ground salmon including bones; exact bone percentage unspecified.', 'BARF_MIX', 'VERIFIED', true, array['FISH']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-losos-cely-mlet-l1","ingredientId":"ing-atlantic-salmon","rawLabelText":"Losos včetně kostí","percentage":null,"hasGenericDeclaration":false}]'::jsonb, '{}'::jsonb, array['OMEGA_MARINE']::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-losos-orez-s-kostmi', 'Papa Don / RAK-Brno', 'Losos ořez s kostmi', 'Salmon Trim Pieces with Bones', 'Kousky lososového masa včetně kostí, bez hlav a ploutví.', 'Salmon trim chunks with bones, without heads and fins.', 'BARF_MIX', 'VERIFIED', true, array['FISH']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-losos-orez-s-kostmi-l1","ingredientId":"ing-atlantic-salmon","rawLabelText":"Lososové maso s kostmi","percentage":null,"hasGenericDeclaration":false}]'::jsonb, '{}'::jsonb, array['OMEGA_MARINE']::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-losos-s-kurecim', 'Papa Don / RAK-Brno', 'Losos s kuřecím mletý', 'Ground Salmon & Chicken Mix', 'Mletá směs lososa a kuřecího masa bez uvedeného poměru.', 'Ground mix of salmon and chicken meat; exact ratio unspecified.', 'BARF_MIX', 'VERIFIED', true, array['FISH', 'POULTRY', 'CHICKEN']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-losos-s-kurecim-l1","ingredientId":"ing-atlantic-salmon","rawLabelText":"Losos","percentage":null,"hasGenericDeclaration":false},{"id":"cat-imp-losos-s-kurecim-l2","ingredientId":"ing-chicken-breast","rawLabelText":"Kuřecí maso","percentage":null,"hasGenericDeclaration":false}]'::jsonb, '{}'::jsonb, array['OMEGA_MARINE']::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-kralici-srdce-a-plice', 'Papa Don / RAK-Brno', 'Králičí srdce a plíce kusové', 'Chunky Rabbit Heart & Lung Mix', 'Kusová směs králičího srdce a plic bez přesného poměru.', 'Chunky mix of rabbit heart and lung; exact ratio unspecified.', 'BARF_MIX', 'VERIFIED', true, array['RABBIT']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-kralici-srdce-a-plice-l1","ingredientId":"ing-rabbit-muscle","rawLabelText":"Králičí srdce a plíce","percentage":null,"hasGenericDeclaration":false}]'::jsonb, '{}'::jsonb, '{}'::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-hotovka-zverinovy-mix', 'B.A.R.F. Hotovka', 'B.A.R.F. Hotovka - Zvěřinový mix', 'B.A.R.F. Ready Meal - Venison Mix', 'Hotová mražená směs (zvěřinový ořez 60 %, kachní skelety 20 %, hovězí játra 10 %, zelenina 10 %). Druh zeleniny nespecifikován.', 'Frozen mix: venison 60%, duck frames 20%, beef liver 10%, unspecified vegetables 10%.', 'BARF_MIX', 'VERIFIED', true, array['VENISON', 'POULTRY', 'DUCK', 'BEEF']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-hotovka-zverinovy-mix-l1","ingredientId":"ing-venison-muscle","rawLabelText":"Zvěřinový ořez 60 %","percentage":60,"hasGenericDeclaration":false},{"id":"cat-imp-hotovka-zverinovy-mix-l2","ingredientId":"ing-duck-necks","rawLabelText":"Kachní skelety 20 %","percentage":20,"hasGenericDeclaration":false},{"id":"cat-imp-hotovka-zverinovy-mix-l3","ingredientId":"ing-beef-liver","rawLabelText":"Hovězí játra 10 %","percentage":10,"hasGenericDeclaration":false},{"id":"cat-imp-hotovka-zverinovy-mix-l4","ingredientId":null,"rawLabelText":"Zelenina 10 % (druh nespecifikován)","percentage":10,"hasGenericDeclaration":true}]'::jsonb, '{}'::jsonb, array['JOINT_COLLAGEN', 'INSOLUBLE_FIBER']::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-hotovka-hovezi-se-zeleninou', 'B.A.R.F. Hotovka', 'B.A.R.F. Hotovka - Hovězí se zeleninou', 'B.A.R.F. Ready Meal - Beef & Vegetables', 'Hotová mražená BARF směs hovězího masa a zeleniny (bez přesných poměrů).', 'Frozen BARF mix of beef meat and vegetables; exact ratios and vegetable types unspecified.', 'BARF_MIX', 'VERIFIED', true, array['BEEF']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-hotovka-hovezi-se-zeleninou-l1","ingredientId":"ing-beef-chuck","rawLabelText":"Hovězí maso","percentage":null,"hasGenericDeclaration":false},{"id":"cat-imp-hotovka-hovezi-se-zeleninou-l2","ingredientId":null,"rawLabelText":"Zelenina (druh nespecifikován)","percentage":null,"hasGenericDeclaration":true}]'::jsonb, '{}'::jsonb, array['INSOLUBLE_FIBER']::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-hotovka-kachna-s-drstkou', 'B.A.R.F. Hotovka', 'B.A.R.F. Hotovka - Kachna s dršťkou', 'B.A.R.F. Ready Meal - Duck & Tripe', 'Hotová mražená BARF směs kachního masa a drštěk (druh drštěk a poměr neuvedeny).', 'Frozen BARF mix of duck meat and tripe; tripe species and ratio unspecified.', 'BARF_MIX', 'VERIFIED', true, array['POULTRY', 'DUCK', 'BEEF']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-hotovka-kachna-s-drstkou-l1","ingredientId":"ing-duck-breast","rawLabelText":"Kachní maso","percentage":null,"hasGenericDeclaration":false},{"id":"cat-imp-hotovka-kachna-s-drstkou-l2","ingredientId":"ing-beef-green-tripe","rawLabelText":"Dršťky (poměr neuveden)","percentage":null,"hasGenericDeclaration":false}]'::jsonb, '{}'::jsonb, array['PROBIOTICS', 'DIGESTIVE_ENZYMES']::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-hotovka-vepr-a-kure', 'B.A.R.F. Hotovka', 'B.A.R.F. Hotovka - Vepř a kuře', 'B.A.R.F. Ready Meal - Pork & Chicken', 'Hotová mražená BARF směs vepřového a kuřecího masa bez uvedeného poměru.', 'Frozen BARF mix of pork and chicken meat; exact ratio unspecified.', 'BARF_MIX', 'VERIFIED', true, array['PORK', 'POULTRY', 'CHICKEN']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-hotovka-vepr-a-kure-l1","ingredientId":"ing-pork-loin","rawLabelText":"Vepřové maso","percentage":null,"hasGenericDeclaration":false},{"id":"cat-imp-hotovka-vepr-a-kure-l2","ingredientId":"ing-chicken-breast","rawLabelText":"Kuřecí maso","percentage":null,"hasGenericDeclaration":false}]'::jsonb, '{}'::jsonb, '{}'::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-hotovka-kralik-s-ryzi-a-zeleninou', 'B.A.R.F. Hotovka', 'B.A.R.F. Hotovka - Králík s rýží a zeleninou', 'B.A.R.F. Ready Meal - Rabbit, Rice & Vegetables', 'Hotová mražená BARF směs králičího masa, rýže a zeleniny.', 'Frozen BARF mix of rabbit meat, rice, and vegetables; exact ratios unspecified.', 'BARF_MIX', 'VERIFIED', true, array['RABBIT', 'GRAINS']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-hotovka-kralik-s-ryzi-a-zeleninou-l1","ingredientId":"ing-rabbit-muscle","rawLabelText":"Králičí maso","percentage":null,"hasGenericDeclaration":false},{"id":"cat-imp-hotovka-kralik-s-ryzi-a-zeleninou-l2","ingredientId":"ing-rice","rawLabelText":"Rýže","percentage":null,"hasGenericDeclaration":false},{"id":"cat-imp-hotovka-kralik-s-ryzi-a-zeleninou-l3","ingredientId":null,"rawLabelText":"Zelenina (druh nespecifikován)","percentage":null,"hasGenericDeclaration":true}]'::jsonb, '{}'::jsonb, array['INSOLUBLE_FIBER']::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-paex-hovezi-power-mix', 'Paex', 'Hovězí komplet Power Mix (Paex)', 'Beef Complete Power Mix (Paex)', 'Mražený hovězí masový komplet bez rozpisu přesných poměrů surovin.', 'Frozen complete beef meat mix; exact component percentages unspecified.', 'BARF_MIX', 'VERIFIED', true, array['BEEF']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-paex-hovezi-power-mix-l1","ingredientId":"ing-beef-chuck","rawLabelText":"Hovězí masový komplet","percentage":null,"hasGenericDeclaration":false}]'::jsonb, '{}'::jsonb, '{}'::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-paex-kuh-komplet', 'Paex', 'Hovězí komplet KUH KOMPLET (Paex)', 'Beef Complete KUH KOMPLET (Paex)', 'Mražený hovězí masový komplet bez rozpisu přesných poměrů surovin.', 'Frozen complete beef mix KUH KOMPLET; exact percentages unspecified.', 'BARF_MIX', 'VERIFIED', true, array['BEEF']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-paex-kuh-komplet-l1","ingredientId":"ing-beef-chuck","rawLabelText":"Hovězí masový komplet","percentage":null,"hasGenericDeclaration":false}]'::jsonb, '{}'::jsonb, '{}'::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-paex-schundefleisch', 'Paex', 'Hovězí maso a chrupavky SCHUNDEFLEISCH (Paex)', 'Beef Meat & Cartilage SCHUNDEFLEISCH (Paex)', 'Mražené hovězí maso s chrupavkami bez uvedeného poměru.', 'Frozen beef meat with cartilage; exact ratio unspecified.', 'BARF_MIX', 'VERIFIED', true, array['BEEF']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-paex-schundefleisch-l1","ingredientId":"ing-beef-chuck","rawLabelText":"Hovězí maso","percentage":null,"hasGenericDeclaration":false},{"id":"cat-imp-paex-schundefleisch-l2","ingredientId":"ing-beef-trachea","rawLabelText":"Hovězí chrupavky","percentage":null,"hasGenericDeclaration":false}]'::jsonb, '{}'::jsonb, array['JOINT_COLLAGEN']::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-paex-wellness-mix', 'Paex', 'Hovězí maso s bylinkami, ovocem a zeleninou WELLNESS MIX (Paex)', 'Beef with Herbs, Fruit & Veg WELLNESS MIX (Paex)', 'Kompletní mražená směs hovězího masa s bylinkami, ovocem a zeleninou bez přesného rozpisu.', 'Frozen beef mix with unspecified herbs, fruit, and vegetables.', 'BARF_MIX', 'VERIFIED', true, array['BEEF']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-paex-wellness-mix-l1","ingredientId":"ing-beef-chuck","rawLabelText":"Hovězí maso","percentage":null,"hasGenericDeclaration":false},{"id":"cat-imp-paex-wellness-mix-l2","ingredientId":null,"rawLabelText":"Bylinky, ovoce a zelenina (druhy nespecifikovány)","percentage":null,"hasGenericDeclaration":true}]'::jsonb, '{}'::jsonb, array['ANTIOXIDANTS', 'INSOLUBLE_FIBER']::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-paex-rinder-kurbis-menu', 'Paex', 'Hovězí maso s dýní RINDER KÜRBIS MENU (Paex)', 'Beef with Pumpkin RINDER KÜRBIS MENU (Paex)', 'Mražená směs hovězího masa s dýní bez uvedeného poměru.', 'Frozen beef and pumpkin mix; exact ratio unspecified.', 'BARF_MIX', 'VERIFIED', true, array['BEEF']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-paex-rinder-kurbis-menu-l1","ingredientId":"ing-beef-chuck","rawLabelText":"Hovězí maso","percentage":null,"hasGenericDeclaration":false},{"id":"cat-imp-paex-rinder-kurbis-menu-l2","ingredientId":"ing-pumpkin","rawLabelText":"Dýně","percentage":null,"hasGenericDeclaration":false}]'::jsonb, '{}'::jsonb, array['SOLUBLE_FIBER', 'PREBIOTIC_FIBER', 'ANTIOXIDANTS']::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-paex-fitness', 'Paex', 'Hovězí maso, dršťky a zelenina FITNESS (Paex)', 'Beef, Green Tripe & Veg FITNESS (Paex)', 'Mražená směs hovězího masa, drštěk a zeleniny bez přesného rozpisu.', 'Frozen mix of beef, tripe, and unspecified vegetables.', 'BARF_MIX', 'VERIFIED', true, array['BEEF']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-paex-fitness-l1","ingredientId":"ing-beef-chuck","rawLabelText":"Hovězí maso","percentage":null,"hasGenericDeclaration":false},{"id":"cat-imp-paex-fitness-l2","ingredientId":"ing-beef-green-tripe","rawLabelText":"Hovězí dršťky","percentage":null,"hasGenericDeclaration":false},{"id":"cat-imp-paex-fitness-l3","ingredientId":null,"rawLabelText":"Zelenina (druh nespecifikován)","percentage":null,"hasGenericDeclaration":true}]'::jsonb, '{}'::jsonb, array['PROBIOTICS', 'DIGESTIVE_ENZYMES', 'INSOLUBLE_FIBER']::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-paex-fertig-barf', 'Paex', 'Kompletní směs FERTIG BARF (Paex)', 'Complete Ready Mix FERTIG BARF (Paex)', 'Kompletní hotová BARF směs bez specifikovaného druhu masa a poměrů.', 'Complete ready BARF mix with unspecified meat species and ratios.', 'BARF_MIX', 'VERIFIED', true, '{}'::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-paex-fertig-barf-l1","ingredientId":null,"rawLabelText":"Kompletní BARF směs (druh masa nespecifikován)","percentage":null,"hasGenericDeclaration":true}]'::jsonb, '{}'::jsonb, '{}'::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-paex-natur-mix', 'Paex', 'Přírodní komplet NATUR MIX (Paex)', 'Natural Complete NATUR MIX (Paex)', 'Přírodní masový komplet bez specifikovaného druhu masa a poměrů.', 'Natural meat complete mix with unspecified species and ratios.', 'BARF_MIX', 'VERIFIED', true, '{}'::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-paex-natur-mix-l1","ingredientId":null,"rawLabelText":"Přírodní masový komplet (druh masa nespecifikován)","percentage":null,"hasGenericDeclaration":true}]'::jsonb, '{}'::jsonb, '{}'::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-paex-junior-mix', 'Paex', 'Štěněcí mix JUNIOR MIX (Paex)', 'Puppy Complete JUNIOR MIX (Paex)', 'Kompletní mražená směs pro štěňata bez specifikovaného druhu masa a poměrů.', 'Complete frozen puppy mix with unspecified species and ratios.', 'BARF_MIX', 'VERIFIED', true, '{}'::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-paex-junior-mix-l1","ingredientId":null,"rawLabelText":"Štěněcí směs (druh masa nespecifikován)","percentage":null,"hasGenericDeclaration":true}]'::jsonb, '{}'::jsonb, '{}'::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-konzerva-hovezi-100', 'Papa Don / RAK-Brno', 'Konzerva Hovězí 100% maso', 'Canned 100% Beef Meat & Offal', 'Mletá 100% masová konzerva (hovězí maso s droby, poměr neuveden).', '100% canned ground beef meat with offal; exact ratio unspecified.', 'CANNED', 'VERIFIED', true, array['BEEF']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-konzerva-hovezi-100-l1","ingredientId":"ing-beef-chuck","rawLabelText":"Hovězí maso","percentage":null,"hasGenericDeclaration":false},{"id":"cat-imp-konzerva-hovezi-100-l2","ingredientId":"ing-beef-heart","rawLabelText":"Hovězí droby","percentage":null,"hasGenericDeclaration":false}]'::jsonb, '{}'::jsonb, '{}'::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-konzerva-drubezi-100', 'Papa Don / RAK-Brno', 'Konzerva Drůbeží 100% maso (s hovězím)', 'Canned 100% Poultry & Beef Meat', 'Mletá 100% masová konzerva (drůbeží a hovězí maso s droby).', '100% canned poultry and beef meat with offal; exact ratios unspecified.', 'CANNED', 'VERIFIED', true, array['POULTRY', 'CHICKEN', 'BEEF']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-konzerva-drubezi-100-l1","ingredientId":"ing-chicken-breast","rawLabelText":"Drůbeží maso","percentage":null,"hasGenericDeclaration":false},{"id":"cat-imp-konzerva-drubezi-100-l2","ingredientId":"ing-beef-chuck","rawLabelText":"Hovězí maso s droby","percentage":null,"hasGenericDeclaration":false}]'::jsonb, '{}'::jsonb, '{}'::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-konzerva-losos-100', 'Papa Don / RAK-Brno', 'Konzerva Losos 100% maso (s hovězím)', 'Canned 100% Salmon & Beef Meat', 'Mletá 100% masová konzerva (losos a hovězí maso s droby).', '100% canned salmon and beef meat with offal; exact ratios unspecified.', 'CANNED', 'VERIFIED', true, array['FISH', 'BEEF']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-konzerva-losos-100-l1","ingredientId":"ing-atlantic-salmon","rawLabelText":"Losos","percentage":null,"hasGenericDeclaration":false},{"id":"cat-imp-konzerva-losos-100-l2","ingredientId":"ing-beef-chuck","rawLabelText":"Hovězí maso s droby","percentage":null,"hasGenericDeclaration":false}]'::jsonb, '{}'::jsonb, array['OMEGA_MARINE']::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-konzerva-zverina-100', 'Papa Don / RAK-Brno', 'Konzerva Zvěřina 100% maso', 'Canned 100% Venison Chunks', '100 % kousky zvěřiny v konzervě (přesný podíl svaloviny/šlach neuveden).', '100% venison meat chunks in can.', 'CANNED', 'VERIFIED', true, array['VENISON']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-konzerva-zverina-100-l1","ingredientId":"ing-venison-muscle","rawLabelText":"Zvěřina 100 %","percentage":100,"hasGenericDeclaration":false}]'::jsonb, '{}'::jsonb, '{}'::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-konzerva-hovezi-s-drstkami', 'Papa Don / RAK-Brno', 'Konzerva Hovězí s dršťkami (70/30)', 'Canned Beef with Green Tripe (70/30)', 'Konzerva se 70 % hovězího masa a 30 % ručně vkládaných kusů drštěk.', 'Canned 70% beef meat and 30% hand-packed beef tripe.', 'CANNED', 'VERIFIED', false, array['BEEF']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, true, '[{"id":"cat-imp-konzerva-hovezi-s-drstkami-l1","ingredientId":"ing-beef-chuck","rawLabelText":"Hovězí maso 70 %","percentage":70,"hasGenericDeclaration":false},{"id":"cat-imp-konzerva-hovezi-s-drstkami-l2","ingredientId":"ing-beef-green-tripe","rawLabelText":"Hovězí dršťky 30 %","percentage":30,"hasGenericDeclaration":false}]'::jsonb, '{}'::jsonb, array['DIGESTIVE_ENZYMES']::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-konzerva-hovezi-s-jatry', 'Papa Don / RAK-Brno', 'Konzerva Hovězí s játry (70/30)', 'Canned Beef with Liver (70/30)', 'Konzerva se 70 % hovězího masa a 30 % ručně vkládaných kusů jater.', 'Canned 70% beef meat and 30% hand-packed beef liver.', 'CANNED', 'VERIFIED', false, array['BEEF']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, true, '[{"id":"cat-imp-konzerva-hovezi-s-jatry-l1","ingredientId":"ing-beef-chuck","rawLabelText":"Hovězí maso 70 %","percentage":70,"hasGenericDeclaration":false},{"id":"cat-imp-konzerva-hovezi-s-jatry-l2","ingredientId":"ing-beef-liver","rawLabelText":"Hovězí játra 30 %","percentage":30,"hasGenericDeclaration":false}]'::jsonb, '{}'::jsonb, '{}'::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-zverina-complete-barf-suseny', 'Papa Don', 'Zvěřina Complete BARF (sušený)', 'Venison Complete Dried BARF', 'Sušené kompletní BARF krmivo (svalovina, kosti, vnitřnosti, příloha - přesné poměry a příloha neuvedeny).', 'Dried complete venison BARF; exact ratios and side ingredients unspecified.', 'DRIED_BARF', 'VERIFIED', true, array['VENISON']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-zverina-complete-barf-suseny-l1","ingredientId":"ing-venison-muscle","rawLabelText":"Zvěřina svalovina, kosti a vnitřnosti","percentage":null,"hasGenericDeclaration":false},{"id":"cat-imp-zverina-complete-barf-suseny-l2","ingredientId":null,"rawLabelText":"Příloha (druh nespecifikován)","percentage":null,"hasGenericDeclaration":true}]'::jsonb, '{}'::jsonb, array['JOINT_COLLAGEN']::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-vepr-jehne-complete-barf-suseny', 'Papa Don', 'Vepř / Jehně Complete BARF (sušený)', 'Pork & Lamb Complete Dried BARF', 'Sušené kompletní BARF krmivo (vepřové, jehněčí, kosti, vnitřnosti, příloha).', 'Dried complete pork and lamb BARF; exact ratios and side ingredients unspecified.', 'DRIED_BARF', 'VERIFIED', true, array['PORK', 'LAMB']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-vepr-jehne-complete-barf-suseny-l1","ingredientId":"ing-pork-loin","rawLabelText":"Vepřová složka","percentage":null,"hasGenericDeclaration":false},{"id":"cat-imp-vepr-jehne-complete-barf-suseny-l2","ingredientId":"ing-lamb-shoulder","rawLabelText":"Jehněčí složka","percentage":null,"hasGenericDeclaration":false},{"id":"cat-imp-vepr-jehne-complete-barf-suseny-l3","ingredientId":null,"rawLabelText":"Příloha (druh nespecifikován)","percentage":null,"hasGenericDeclaration":true}]'::jsonb, '{}'::jsonb, array['JOINT_COLLAGEN']::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-hovezi-complete-barf-suseny', 'Papa Don', 'Hovězí Complete BARF (sušený)', 'Beef Complete Dried BARF', 'Sušené kompletní BARF krmivo (hovězí svalovina, kosti, vnitřnosti, příloha).', 'Dried complete beef BARF; exact ratios and side ingredients unspecified.', 'DRIED_BARF', 'VERIFIED', true, array['BEEF']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-hovezi-complete-barf-suseny-l1","ingredientId":"ing-beef-chuck","rawLabelText":"Hovězí svalovina, kosti a vnitřnosti","percentage":null,"hasGenericDeclaration":false},{"id":"cat-imp-hovezi-complete-barf-suseny-l2","ingredientId":null,"rawLabelText":"Příloha (druh nespecifikován)","percentage":null,"hasGenericDeclaration":true}]'::jsonb, '{}'::jsonb, array['JOINT_COLLAGEN']::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-barf-zelenina-mrazena', 'Papa Don / RAK-Brno', 'BARF Zelenina mražená (sezónní mix)', 'Frozen Seasonal BARF Vegetable Mix', 'Mražený hotový mix sezónní zeleniny (přesné složení se mění podle sezóny).', 'Frozen seasonal vegetable mix; exact vegetable list varies by season.', 'SIDE_DISH', 'VERIFIED', true, '{}'::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-barf-zelenina-mrazena-l1","ingredientId":null,"rawLabelText":"Sezónní zelenina (druhy nespecifikovány)","percentage":null,"hasGenericDeclaration":true}]'::jsonb, '{}'::jsonb, array['INSOLUBLE_FIBER', 'SOLUBLE_FIBER', 'ANTIOXIDANTS']::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-donuv-perfect-mix', 'Papa Don', 'Donův Perfect mix (sušená příloha)', 'Don Perfect Mix (Dried Veg, Fruit, Seeds & Herbs)', 'Sušený mix zeleniny, ovoce, semen a bylinek bez uvedeného přesného poměru.', 'Dried blend of vegetables, fruit, seeds, and herbs; exact ratios unspecified.', 'SIDE_DISH', 'VERIFIED', true, '{}'::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-donuv-perfect-mix-l1","ingredientId":"ing-flaxseed","rawLabelText":"Semena","percentage":null,"hasGenericDeclaration":false},{"id":"cat-imp-donuv-perfect-mix-l2","ingredientId":"ing-parsley","rawLabelText":"Bylinky","percentage":null,"hasGenericDeclaration":false},{"id":"cat-imp-donuv-perfect-mix-l3","ingredientId":null,"rawLabelText":"Zelenina a ovoce (druhy nespecifikovány)","percentage":null,"hasGenericDeclaration":true}]'::jsonb, '{}'::jsonb, array['ANTIOXIDANTS', 'SOLUBLE_FIBER', 'INSOLUBLE_FIBER', 'PREBIOTIC_FIBER']::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-100-zelenina-mix', 'Papa Don', '100% Zelenina mix (9 druhů, bez obilovin)', '100% Dried Vegetable Mix (9 Veg, Grain-Free)', 'Sušená denní příloha z 9 druhů čisté zeleniny bez ovoce a obilovin.', 'Dried side mix of 9 pure vegetables, fruit-free and grain-free; exact species ratios unspecified.', 'SIDE_DISH', 'VERIFIED', true, '{}'::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-100-zelenina-mix-l1","ingredientId":null,"rawLabelText":"9 druhů čisté zeleniny (přesný rozpis neuveden)","percentage":null,"hasGenericDeclaration":true}]'::jsonb, '{}'::jsonb, array['INSOLUBLE_FIBER', 'SOLUBLE_FIBER', 'PREBIOTIC_FIBER']::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-zelenina-s-jahly-mix', 'Papa Don', 'Zelenina s jáhly mix (sušená příloha)', 'Dried Vegetables with Millet Flakes Mix', 'Sušený mix jáhlových vloček, zeleniny, semen a bylinek.', 'Dried mix of millet flakes, vegetables, seeds, and herbs.', 'SIDE_DISH', 'VERIFIED', true, array['GRAINS']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-zelenina-s-jahly-mix-l1","ingredientId":"ing-millet","rawLabelText":"Jáhlové vločky","percentage":null,"hasGenericDeclaration":false},{"id":"cat-imp-zelenina-s-jahly-mix-l2","ingredientId":null,"rawLabelText":"Zelenina, semena a bylinky (poměr neuveden)","percentage":null,"hasGenericDeclaration":true}]'::jsonb, '{}'::jsonb, array['PREBIOTIC_FIBER', 'INSOLUBLE_FIBER']::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-zelenina-s-ryzi-mix', 'Papa Don', 'Zelenina s rýží mix (sušená příloha)', 'Dried Vegetables with Rice Flakes Mix', 'Sušený mix rýžových vloček, zeleniny, ovoce a bylinek.', 'Dried mix of rice flakes, vegetables, fruit, and herbs.', 'SIDE_DISH', 'VERIFIED', true, array['GRAINS']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-zelenina-s-ryzi-mix-l1","ingredientId":"ing-rice","rawLabelText":"Rýžové vločky","percentage":null,"hasGenericDeclaration":false},{"id":"cat-imp-zelenina-s-ryzi-mix-l2","ingredientId":null,"rawLabelText":"Zelenina, ovoce a bylinky (poměr neuveden)","percentage":null,"hasGenericDeclaration":true}]'::jsonb, '{}'::jsonb, array['SOLUBLE_FIBER', 'INSOLUBLE_FIBER']::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-mlsounuv-mix', 'Papa Don', 'Mlsounův mix (pohanka a kozí mléko)', 'Gourmet Side Mix (Buckwheat, Veg & Goat Milk)', 'Sušená zelenina a pohanka s kozím mlékem.', 'Dried vegetables and buckwheat with goat milk.', 'SIDE_DISH', 'VERIFIED', true, array['DAIRY']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-mlsounuv-mix-l1","ingredientId":"ing-buckwheat","rawLabelText":"Pohanka","percentage":null,"hasGenericDeclaration":false},{"id":"cat-imp-mlsounuv-mix-l2","ingredientId":"ing-goat-milk","rawLabelText":"Kozí mléko","percentage":null,"hasGenericDeclaration":false},{"id":"cat-imp-mlsounuv-mix-l3","ingredientId":null,"rawLabelText":"Zelenina (druhy nespecifikovány)","percentage":null,"hasGenericDeclaration":true}]'::jsonb, '{}'::jsonb, array['PREBIOTIC_FIBER', 'PROBIOTICS']::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-fitness-life-mix', 'Papa Don', 'Fitness Life mix (pohanka a sušené mléko)', 'Fitness Life Side Mix (Buckwheat, Veg & Milk)', 'Sušená příloha z pohankových vloček, zeleniny, sušeného mléka a bylinek.', 'Dried side mix of buckwheat flakes, vegetables, milk powder, and herbs.', 'SIDE_DISH', 'VERIFIED', true, array['DAIRY']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-fitness-life-mix-l1","ingredientId":"ing-buckwheat","rawLabelText":"Pohankové vločky","percentage":null,"hasGenericDeclaration":false},{"id":"cat-imp-fitness-life-mix-l2","ingredientId":"ing-goat-milk","rawLabelText":"Sušené mléko","percentage":null,"hasGenericDeclaration":false},{"id":"cat-imp-fitness-life-mix-l3","ingredientId":null,"rawLabelText":"Zelenina a bylinky (poměr neuveden)","percentage":null,"hasGenericDeclaration":true}]'::jsonb, '{}'::jsonb, array['PREBIOTIC_FIBER', 'INSOLUBLE_FIBER']::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-mikrobiom-balancer', 'Papa Don', 'Mikrobiom Balancer', 'Microbiome Balancer (Tripe, Pumpkin, Flax & Fennel)', 'Sušené dršťky s dýní, lnem a fenyklem pro podporu střevního mikrobiomu.', 'Dried green tripe with pumpkin, flaxseed, and fennel for gut microbiome support.', 'SUPPLEMENT', 'VERIFIED', true, array['BEEF']::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-mikrobiom-balancer-l1","ingredientId":"ing-beef-green-tripe","rawLabelText":"Sušené dršťky","percentage":null,"hasGenericDeclaration":false},{"id":"cat-imp-mikrobiom-balancer-l2","ingredientId":"ing-pumpkin","rawLabelText":"Dýně","percentage":null,"hasGenericDeclaration":false},{"id":"cat-imp-mikrobiom-balancer-l3","ingredientId":"ing-flaxseed","rawLabelText":"Len","percentage":null,"hasGenericDeclaration":false},{"id":"cat-imp-mikrobiom-balancer-l4","ingredientId":"ing-fennel","rawLabelText":"Fenykl","percentage":null,"hasGenericDeclaration":false}]'::jsonb, '{}'::jsonb, array['PROBIOTICS', 'PREBIOTIC_FIBER', 'DIGESTIVE_ENZYMES', 'SOLUBLE_FIBER']::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
with upserted as (
  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)
  values ('cat-imp-gastro-balancer', 'Papa Don', 'Gastro Balancer', 'Gastro Balancer (Psyllium, Pumpkin, Carrot & Apple)', 'Psyllium s dýní, mrkví a jablky pro pevnou a pravidelnou stolici.', 'Psyllium with pumpkin, carrot, and apple for firm, regular stools.', 'SUPPLEMENT', 'VERIFIED', true, '{}'::text[], 'seznam_barf_potravin_pro_import_do_barfiq.md', 3, null)
  on conflict (slug) where slug is not null do update set
    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()
  returning id
)
insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)
select id, 1, false, '[{"id":"cat-imp-gastro-balancer-l1","ingredientId":"ing-psyllium-husk","rawLabelText":"Psyllium","percentage":null,"hasGenericDeclaration":false},{"id":"cat-imp-gastro-balancer-l2","ingredientId":"ing-pumpkin","rawLabelText":"Dýně","percentage":null,"hasGenericDeclaration":false},{"id":"cat-imp-gastro-balancer-l3","ingredientId":"ing-carrots","rawLabelText":"Mrkev","percentage":null,"hasGenericDeclaration":false},{"id":"cat-imp-gastro-balancer-l4","ingredientId":"ing-apple","rawLabelText":"Jablka","percentage":null,"hasGenericDeclaration":false}]'::jsonb, '{}'::jsonb, array['SOLUBLE_FIBER', 'PREBIOTIC_FIBER', 'ANTIOXIDANTS']::text[], null from upserted
on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;
commit;
