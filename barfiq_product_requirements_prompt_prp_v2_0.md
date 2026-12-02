# BARFiq — Product Requirements Prompt (PRP)

**Pracovní název:** BARFiq (čteno barfík)  
**Verze:** 2.0  
**Datum:** 31. října 2026  
**Stav:** Finální produktová specifikace pro technický návrh a implementaci  
**Platformy:** Responzivní web, PWA a Android aplikace (Capacitor)  
**Primární pravidlo:** Deterministická aplikace bez povinné generativní AI, kompletně zdarma  

> **Zásadní požadavek:** Alergie, intolerance a dietní omezení jednotlivých psů jsou bezpečnostně důležitou funkcí už v MVP. Automatické návrhy nesmějí obsahovat zakázanou surovinu ani prostřednictvím směsi, receptu či odvozené složky. Neúplné složení se nesmí automaticky považovat za bezpečné. Aplikace slouží jako orientační pomůcka bez právní odpovědnosti provozovatele.

---

## 1. Vize a problém

**BARFiq** je komplexní bezplatná aplikace pro majitele psů krmených metodou BARF (syrová strava). Umožňuje evidovat skutečně podanou stravu, plánovat další krmení, vyhodnocovat přesné mikroživiny (minerály, vitamíny, stopové prvky) i funkční složky (antioxidanty, probiotika), spravovat domácí zásoby a nákupy, vést zdravotní deník a sdílet recepty i produktová data v komunitě.

Dnes majitel často kombinuje poznámky, tabulky, etikety, fotografie a vlastní paměť. Nedokáže snadno zjistit, co pes v posledních týdnech dostal, zda jsou známé nutriční potřeby dostatečně pokryty, co zbývá v mrazáku nebo které suroviny má příště nakoupit. U více psů a členů domácnosti se problém násobí.

**Jednovětý pitch:** Přehledný BARF deník a plánovač s deterministickou nutriční analýzou (zohledňující plemeno, věk a aktivitu), sdílenými zásobami, nákupy, hlídáním funkčních látek a individuálními omezeními každého psa.

### Produktové zásady

- **Orientace a odpovědnost:** Aplikace je pouze orientační pomůcka, nenese odbornou ani právní odpovědnost za zdraví zvířete. Uživatel při prvním vstupu povinně potvrzuje informovaný souhlas s vyloučením odpovědnosti (uloženo v databázi včetně časového razítka a verze textu).
- **Evidence a plánování:** Oba režimy jsou rovnocenné. Plánované jídlo není automaticky snědené.
- **Determinismus:** Výpočty a pravidla jsou reprodukovatelné, verzované, vysvětlitelné a nezávislé na generativní AI.
- **Práce s nejistotou:** Neznámá nutriční hodnota znamená „neznámé“, nikoli nulu. Neúplné složení znamená „nelze bezpečně ověřit“.
- **Bezpečnost alergenů:** Zákaz alergenů a neověřených položek je tvrdé pravidlo (hard constraint) pro všechny automatické návrhy.
- **Dvouvrstvé sledování živin:** Kombinace kvantitativního výpočtu mikroživin a kvalitativního sledování funkčních benefitů (např. antioxidanty v borůvkách).
- **Dynamika profilu psa:** Výživové potřeby vycházejí z databáze plemen a profilů psů a dynamicky reagují na věk, životní fázi a aktuální aktivitu psa.
- **Lokalizace:** Aplikace je připravena na i18n, ve výchozím stavu plně v češtině a angličtině (překlady zajištěny pomocí LLM).
- **Bezplatný model:** 100 % zdarma bez placených tarifů a umělých limitů.

---

## 2. Cílové skupiny a rozsah

- **Primární uživatelé:** Majitelé jednoho nebo více psů krmených BARFem (začátečníci i pokročilí).
- **Další uživatelé:** Členové sdílené domácnosti, chovatelé a komunitní přispěvatelé. Veterináři dostávají přehledné PDF exporty.
- **Základní jednotka systému:** Domácnost (`Households`). Uživatel může být členem více domácností. Každá domácnost má své psy, členy, zásoby, nákupní seznamy a soukromou historii.

---

## 3. Klíčové uživatelské cesty

### 3.1 Začátek používání a právní souhlas
1. Uživatel se zaregistruje e-mailem/heslem nebo přes Google účet.
2. Zobrazí se srozumitelné upozornění, že BARFiq slouží jako orientační pomůcka bez veterinární a právní odpovědnosti. Uživatel musí souhlas potvrdit (uložení záznamu o souhlasu do DB).
3. Založí domácnost a profil prvního psa s výběrem z databáze plemen, zadáním věku, hmotnosti, kondice a úrovně aktivity.
4. Zadá známé alergie, intolerance, dietní omezení a zakázané suroviny.
5. Volitelně pozve další členy domácnosti a založí skladové zásoby.

### 3.2 Rychlé zaznamenání krmení
1. Uživatel vybere psa, datum a čas.
2. Vyhledá surovinu, komerční produkt, porci ze zásob nebo vlastní recept.
3. Zadá skutečné množství. Při výběru se okamžitě zobrazí kontrola alergií a omezení.
4. Potvrdí záznam. Systém uloží neměnný snapshot složení a nutričních hodnot.
5. Pokud jde o skladovanou porci, proběhne jediný konzistentní odečet ze skladu.

### 3.3 Plán na následující týden
1. Uživatel zvolí psa, období a režim: ruční plán, automatické sestavení nebo optimalizace existujícího plánu.
2. Systém načte potřeby psa (dle plemene, věku, hmotnosti a aktivity), alergie, zásoby, preference a nutriční data.
3. Zakázané a neověřitelné položky vyřadí z kandidátů.
4. Z vhodných položek připraví plán a přehled pokrytí mikroživin i funkčních látek.
5. Systém vypočítá chybějící suroviny a vytvoří návrh nákupu.

### 3.4 Výroba dávek do mrazáku
1. Uživatel vytvoří recept z jednotlivých surovin, produktů a jejich gramáží.
2. Zadá skutečnou výslednou hmotnost dávky a počet porcí.
3. Porce uloží do konkrétního skladu (mrazák, lednice, spíž) včetně šarže a data přípravy/expirace.

---

## 4. Funkční požadavky

### 4.1 Účty, domácnosti a právní doložka
- Registrace e-mailem a heslem (s ověřením a obnovou) nebo přihlášení přes Google.
- Povinná evidence souhlasu s vyloučením odpovědnosti (user ID, verze podmínek, datum a čas potvrzení).
- Role v domácnosti: `Owner`, `Admin`, `Member`.
- Sdílené zásoby, nákupní seznamy a krmné záznamy v reálném čase i offline.

### 4.2 Databáze plemen a profil psa
- **Referenční databáze plemen:** Systém obsahuje katalog plemen (včetně kříženců a velikostních kategorií: toy, malá, střední, velká, obří plemena) s typickými růstovými křivkami, dospělou hmotností a predispozicemi.
- **Individuální profil psa:** Jméno, fotografie, plemeno, pohlaví, datum narození (automatický výpočet přesného věku), kastrace.
- **Dynamické parametry potřeby:** Aktuální a cílová hmotnost, životní fáze (štěně v růstu, mladý pes, dospělý pes, senior, březí/kojící fena), **aktuální úroveň aktivity** (nízká, běžná, vysoká, sportovní/pracovní zátěž), skóre kondice BCS a svalové hmoty MCS.
- **Automatický výpočet potřeb:** Na základě plemene, věku, hmotnosti a aktivity systém vypočítá doporučený denní energetický příjem a cílové rozmezí makroživin i mikroživin.
- **Historie a vývoj:** Verzování profilu, historie hmotnosti a změn kondice.

### 4.3 Katalog surovin, produktů a komunitní schvalování
- **Základní suroviny:** Předvyplněný ověřený základ syrových surovin (maso, kosti, vnitřnosti, ryby, zelenina, ovoce, oleje, bylinky) z veřejných dat (USDA FoodData Central).
- **Komunitní produkty:** Komerční BARF směsi, konzervy, pamlsky a doplňky vkládají a upravují sami uživatelé.
- **Workflow komunitního schvalování:**
  1. Nově přidaná položka uživatelem se **zveřejní okamžitě** se viditelným stavem `Čeká na schválení / nepotvrzený údaj`.
  2. Do stavu `Ověřený komunitní údaj` přejde položka buď **ručním schválením administrátorem**, nebo automaticky po **potvrzení správnosti od stanoveného počtu nezávislých uživatelů**.
  3. Uživatelé mohou přikládat komprimované fotografie etiket a hlásit chyby ve složení.

### 4.4 Dvouvrstvý nutriční engine (Mikroživiny + Funkční látky)
Výpočty vycházejí z veřejných výživových tabulek (např. FEDIAF) a dat o surovinách, přičemž se dynamicky přizpůsobují věku, plemeni a aktivitě konkrétního psa:

1. **Vrstva 1 — Přesně měřitelné mikroživiny:**
   - Sledování klíčových minerálů a stopových prvků: vápník ($\text{Ca}$), fosfor ($\text{P}$), poměr $\text{Ca}:\text{P}$, hořčík ($\text{Mg}$), draslík ($\text{K}$), sodík ($\text{Na}$), železo ($\text{Fe}$), zinek ($\text{Zn}$), měď ($\text{Cu}$), mangan ($\text{Mn}$), jód ($\text{I}$), selen ($\text{Se}$).
   - Sledování vitamínů a mastných kyselin: vitamíny $\text{A}, \text{D}, \text{E}, \text{K}$, vitamíny skupiny $\text{B}$, omega-3 ($\text{EPA}/\text{DHA}$) a omega-6 mastné kyseliny.
   - Přehledné denní i vícedenní (týdenní/měsíční) bilance ukazující, které konkrétní prvky nebo vitamíny psovi v jídelníčku chybí nebo přebývají. Neznámá hodnota u suroviny se zobrazuje jako „neznámé“, nikoliv nula.

2. **Vrstva 2 — Funkční složky a bioaktivní látky:**
   - Suroviny nesou strukturované štítky funkčních benefitů (např. *antioxidanty* u borůvek a malin, *probiotika* u kefíru a neslazeného jogurtu, *kloubní výživa/kolagen* u chrupavek a slávky zelenoústé, *rozpustná/nerozpustná vláknina*, *trávicí enzymy*).
   - Systém sleduje frekvenci podávání těchto funkčních skupin v čase a upozorní majitele, pokud pes za poslední sledované období nedostal žádný zdroj důležitých bioaktivních látek (např. nedostatek antioxidantů).

### 4.5 Alergie, intolerance a dietní omezení (Hard Constraints)
Tato pravidla mají absolutní přednost před preferencemi, skladovými zásobami i nutriční optimalizací:

- **Typy omezení:** Potvrzená alergie, podezření na alergii, intolerance, veterinární dietní zákaz, preference (měkké omezení).
- **Rekurzivní kontrola:** Systém kontroluje alergeny napříč celou hierarchií — u jednotlivých surovin, komerčních směsí, vlastních receptů, vnořených podreceptů i připravených mrazákových šarží.
- **Přísné pravidlo pro neúplné složení:** Pokud má produkt neúplné složení nebo generickou deklaraci (např. „živočišné deriváty“ bez určení druhu), dostane bezpečnostní stav **`NELZE OVĚŘIT`**.
- **Výstupní stavy a chování:**
  - `VHODNÉ (bez zjištěného konfliktu)` → Lze použít v plánech i ručním zápisu.
  - `ZAKÁZÁNO` → Nikdy se neobjeví v automatickém plánu ani doporučení. Ruční záznam je možný pouze s výrazným varováním.
  - `NELZE OVĚŘIT` → **Vždy vyřazeno z automatických návrhů a plánovače** pro psa s aktivním omezením. Ruční záznam je povolen s upozorněním na nejistotu.
  - `POUZE PREFERENCE` → Měkké omezení, systém surovinu upozaďuje, ale neblokuje jako alergen.

### 4.6 Recepty, deník, zásoby, nákupy a zdraví
- **Recepty a šarže:** Tvorba vlastních receptů, přepočet výtěžnosti, rozdělení na porce a uložení do konkrétního skladu s datem spotřeby. Verzování receptů chrání historické záznamy před zpětným přepisem.
- **Krmný deník:** Rychlý mobilní zápis skutečně snědených porcí, pamlsků a doplňků. Offline fronta zabraňuje duplicitnímu odečtu ze skladu.
- **Domácí zásoby:** Přehled podle umístění (mrazák, lednice, spíž) s prioritizací položek podle blížící se expirace.
- **Nákupní seznam:** Automaticky generovaný z plánu krmení po odečtení vhodných domácích zásob. **Cena je čistě volitelný údaj**, který si uživatel může ručně dopsat při nákupu (externí cenové feedy e-shopů nejsou součástí aplikace).
- **Zdravotní deník a PDF export:** Záznamy hmotnosti, stolice, příznaků, léků, očkování a veterinárních návštěv. Generování přehledného PDF reportu pro veterináře.
- **Komunitní sdílení:** Publikování a ukládání receptů a jídelníčků s automatickou kontrolou vhodnosti pro konkrétního psa uživatele.

---

## 5. Technická architektura a provozní optimalizace

| Vrstva | Doporučená technologie | Poznámky k architektuře |
|---|---|---|
| **Frontend & UI** | React + TypeScript + Vite | CSS proměnné / tokeny připravené pro snadné nasazení vlastního brandingu přes design skill. Světlý i tmavý režim. |
| **Lokalizace (i18n)** | `react-i18next` | Výchozí jazyky CZ a EN (překlady pomocí LLM), struktura připravená na další jazyky. |
| **Web / PWA / Mobil** | PWA + Capacitor (Android) | Responzivní rozhraní, service worker, nativní balíček pro Android. |
| **Lokální databáze** | IndexedDB + Dexie.js | Offline synchronizační fronta s idempotency klíči. |
| **Backend & Databáze** | Supabase (PostgreSQL) | Row-Level Security (RLS) pro přísnou izolaci dat domácností. |
| **Autentizace** | Supabase Auth | E-mail + heslo, Google OAuth. |
| **Úložiště souborů** | Supabase Storage | **Povinná klientská komprese obrázků** (WebP/JPEG max 1200px) před nahráním na server pro minimalizaci provozních nákladů. |
| **Doménová logika** | Sdilené TypeScript moduly | Čisté deterministické funkce pro `checkEligibility`, výpočet mikroživin a plánovač. |

### Pravidla offline synchronizace a úspory nákladů
- **Klientská komprese médií:** Veškeré nahrávané fotografie (etikety produktů, fotky psů, lékařské zprávy) se komprimují přímo v prohlížeči/zařízení uživatele ještě před odesláním do Supabase Storage.
- **Chytrá offline synchronizace:** Do lokální databáze v telefonu (IndexedDB) se trvale synchronizují aktivní profily psů, aktuální zásoby, oblíbené suroviny/recepty a krmný deník za **poslední 3 měsíce**. Starší historická data se načítají online na vyžádání ze serveru.
- **Odolnost proti konfliktům:** Skladové pohyby probíhají transakčně s unikátními ID operací, aby při obnovení signálu nedošlo ke dvojitému odečtu porce z mrazáku.

---

## 6. Datový model (přehled hlavních entit)

- **Uživatelé a domácnosti:** `users`, `user_legal_consents` (záznam o potvrzení vyloučení odpovědnosti), `households`, `household_members`, `invitations`.
- **Databáze psů:** `dog_breeds` (referenční databáze plemen a velikostí), `dogs`, `dog_profile_versions` (věk, hmotnost, životní fáze, aktivita, BCS/MCS), `dog_restrictions` (alergie, intolerance, preference).
- **Katalog a alergeny:** `ingredients` (základ z USDA), `ingredient_aliases`, `allergen_groups`, `catalog_items` (komerční produkty), `product_composition_versions`, `community_verifications` (potvrzení správnosti od uživatelů / admina).
- **Živiny a funkční složky:** `nutrients` (minerály, vitamíny, mastné kyseliny), `nutrient_values`, `functional_tags` (antioxidanty, probiotika, kloubní výživa...), `item_functional_tags`, `nutrient_reference_rules` (pravidla dle věku, plemene a aktivity).
- **Recepty, plány a deník:** `recipes`, `recipe_versions`, `meal_plans`, `planned_meals`, `feeding_events`, `feeding_snapshots` (neměnný otisk krmení v čase).
- **Sklad, nákupy a zdraví:** `storage_locations`, `stock_lots`, `stock_transactions`, `shopping_lists`, `shopping_items` (s volitelnou ruční cenou), `health_events`, `weight_records`.

---

## 7. Vývojové fáze (Roadmap)

### Fáze 1 — MVP (Bezpečná evidence, databáze psů a sledování živin)
- Registrace, povinný právní souhlas, založení domácnosti.
- Databáze plemen a profil psa (věk, aktivita, hmotnost) včetně tvrdých pravidel pro alergie.
- Základní katalog syrových surovin (USDA) + možnost přidávat komunitní produkty s mechanismem potvrzování.
- Rekurzivní kontrola alergenů včetně blokování neúplného složení (`NELZE OVĚŘIT`).
- Krmný deník s výpočtem mikroživin a sledováním funkčních štítků (antioxidanty atd.).
- Správa zásob, receptů a jednoduchý nákupní seznam (volitelné ruční ceny).
- Offline PWA režim s kompresí fotek a CZ/EN lokalizací.

### Fáze 2 — Deterministický plánovač, zdraví a Android
- Automatický generátor a optimalizátor týdenních jídelníčků respektující zásoby, alergie, věk a aktivitu psa.
- Rozšířený zdravotní deník a generování veterinárního PDF exportu.
- Notifikace na docházející zásoby a blížící se expiraci porcí.
- Vydání nativní Android aplikace přes Capacitor.

### Fáze 3 — Rozšíření komunity a sdílení
- Veřejná galerie komunitních receptů a jídelníčků s automatickým filtrováním podle omezení uživatelova psa.
- Pokročilá moderace komunitních dat a slučování duplicitních produktů.

---

## 8. Akceptační kritéria (Definition of Done)

1. Uživatel nemůže začít plánovat ani evidovat krmení bez potvrzení souhlasu s vyloučením právní odpovědnosti, který se uloží do databáze.
2. Změna věku, hmotnosti nebo úrovně aktivity psa automaticky upraví jeho cílové nutriční a energetické potřeby.
3. Žádný automaticky navržený plán ani nákupní seznam nikdy neobsahuje potvrzený alergen ani produkt se stavem `NELZE OVĚŘIT` (neúplné složení).
4. Změna alergie psa okamžitě označí existující budoucí jídelníčky k revizi, ale nezmění historické záznamy v deníku.
5. Přehled výživy srozumitelně ukazuje jak bilanci konkrétních minerálů a vitamínů, tak přítomnost funkčních látek (např. antioxidantů).
6. Nově přidaný komunitní produkt je ihned viditelný se štítkem čekání na schválení a po dosažení potřebného počtu potvrzení od uživatelů (nebo schválení adminem) se označí jako ověřený.
7. Nahrávané fotografie etiket a dokumentů se před odesláním na server automaticky zkomprimují na straně klienta.
8. Offline zapsané krmení se po obnovení připojení synchronizuje bez duplicitního odečtu ze skladu.