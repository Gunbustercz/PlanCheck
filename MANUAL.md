# Uživatelský návod – PlanCheck

Verze 3.0.0

## 1. K čemu aplikace slouží

Aplikace slouží k zadání údajů o výrobku a měření, kontrole naměřených hodnot vůči nastaveným oboustranným i jednostranným tolerancím, statistické analýze **SPC** a tvorbě **souborů DFQ (Q-DAS)** a **vektorových PDF protokolů**. Podporuje také přímý výběr výsledku **OK / NOK** a vlastní typy číselných charakteristik.

Nová instalace začíná bez předvyplněných dílů a obsluh. Při prvním spuštění aplikace nabídne vytvoření **hlavního správce** (jeho jméno se automaticky přidá do seznamu obsluh) a volitelného **PIN zámku nastavení**. Před měřením založte alespoň jeden díl, nastavte jeho hlavičku a charakteristiky a zkontrolujte seznam obsluh.

## 2. Běžné měření

1. Na stránce **Měření** vyberte označení výrobku (při zapnutém režimu čtečky se díl přepne automaticky po naskenování kódu).
2. Vyberte **Obsluhu** (`Příjmení Jméno`) a zadejte **Sériové číslo**.
3. Vyplňte každou položku v části **Naměřené hodnoty**. U číselné hodnoty aplikace okamžitě zobrazí, zda je v toleranci (**✓ OK**) nebo mimo ni (**✕ NOK**), včetně živého ukazatele průběhu ve spodní liště (**Vyplněno X / Y**). U typu **Rozměr OK / NOK** vyberte výsledek jedním kliknutím.
   Po zadání číselné hodnoty přejdete na další charakteristiku klávesou **Enter**. Enter na poslední charakteristice přesune fokus na tlačítko **Potvrdit výsledky**, ale měření automaticky neuloží.
4. Kliknutím na **Náhled PDF** (nebo `Ctrl+P`) zkontrolujte protokol s celkovým výsledkem **OK / NOK**, nominálem, měřenou veličinou a tolerancemi.
5. Kliknutím na **Potvrdit výsledky** (nebo `Ctrl+Enter`) uložte měření do Historie a vytvořte zapnuté výstupní soubory (DFQ / PDF). Pokud měření obsahuje hodnotu **NOK** nebo stejné **sériové číslo** již pro daný díl existuje v historii, aplikace si před uložením vyžádá potvrzení. Po úspěšném uložení se formulář vyčistí a připraví na další kus.

Tlačítko **Vyčistit formulář** vymaže sériové číslo a všechny naměřené hodnoty; vybraný díl a obsluha zůstanou zachovány.

### Dotykový režim a režim čtečky kódů

- **Dotykový režim:** zmenší horní lištu pro úsporu místa na dílenských monitorech, zvětší ovládací prvky a po kliknutí do číselného pole zobrazí kontextovou dotykovou numerickou klávesnici (včetně znaménka `±`, desetinné čárky/tečky podle jazyka a tlačítek **↑ Zpět / ↓ Další**). Volba se ukládá lokálně.
- **Režim čtečky kódů:** USB čtečka může poslat kombinovaný kód `ČÍSLO_DÍLU|SÉRIOVÉ_Č` nebo běžný DMC/čárový kód porovnávaný se **vzorovým (Master) DMC kódem** nastaveným v hlavičce dílu (porovnávají se pevné části na začátku, konci i uprostřed; volitelně lze ve vzoru použít zástupné znaky `*` a `?`). Při shodě se díl přepne automaticky; kdykoliv jej lze přepnout i ručně bez ztráty naskenovaného kódu.

## 3. Kam se soubory ukládají

V záložce **Nastavení** vyberte cílové složky v částech **Nastavení DFQ** a **Nastavení PDF**:

1. V **Nastavení DFQ** klikněte na **Vybrat nebo změnit složku pro DFQ** a potvrďte cílovou složku.
2. Chcete-li ukládat do podsložky (společné nebo vlastní u konkrétního dílu), zadejte její název do pole **Vlastní podsložka pro DFQ** a uložte. Zadejte pouze jeden název, nikoli celou cestu; prázdné pole znamená ukládání přímo do vybrané složky.
3. V **Nastavení PDF** samostatně vyberte složku pro protokoly PDF.

Pokud cílová složka není vybraná, aplikace nabídne stažení souboru obvyklým způsobem. Výběr cílových složek se ukládá lokálně a není součástí zálohy nastavení.

Generování výstupních souborů lze jednotlivě vypnout přepínači **Generovat soubor DFQ při potvrzení měření** a **Generovat protokol PDF při potvrzení měření**. Při vypnutí se měření vyhodnotí a uloží pouze do archivu Historie.

## 4. Nastavení aplikace

Nastavení je rozděleno do dvou skupin záložek:

- **Data dílu:** *Díly*, *Hlavička*, *Charakteristiky*.
- **Systém / Export:** *Obsluha*, *Nastavení DFQ*, *Nastavení PDF*, *Vzhled*, *Správce a PIN*, *Záloha*.

Přehled jednotlivých sekcí:

- **Díly:** tlačítkem **Založit nový díl** vytvoříte čistý prázdný díl. Tlačítkem **Duplikovat** u libovolného existujícího dílu vytvoříte jeho úplnou kopii (včetně hlavičky a charakteristik) pro rychlé založení podobné varianty.
- **Hlavička:** údaje výrobku a stroje uváděné v DFQ a PDF, volitelný **vzorový (Master) DMC kód** pro režim čtečky a volitelná podsložka DFQ pro konkrétní díl. Pole **Datum 1. vydání** a **Datum změny** se nastavují a aktualizují automaticky podle založení a úprav dílu.
- **Charakteristiky:** číslo, název, měřená veličina, typ, třída, jednotka, **dolní a horní toleranční mez**, volitelný nominál a **cílové Cpk** (`1`, `1,33`, `1,67`; výchozí `1,33`). U **jednostranných tolerancí** (např. drsnost `Ra ≤ 1,6 µm` nebo minimální tloušťka `≥ 10 mm`) lze jednu z mezí nechat prázdnou. Pořadí charakteristik lze měnit tlačítky **↑** / **↓**. Typ **Rozměr OK / NOK** vyžaduje přímý výběr výsledku.
- **Obsluha:** společný seznam jmen ve formátu `Příjmení Jméno` (např. `Novák Jan`). Změny se ukládají ihned.
- **Nastavení DFQ:** společná hlavička a mapování polí K podle typu charakteristiky, hodnoty `K2009`, šablona názvu a cílová složka. U **Rozměr OK / NOK** se exportuje `K0020/{i} 1000` a do `K0021/{i}` počet chyb (**0 pro OK**, **1 pro NOK**), výchozí podskupina má `K8500=1`, `K8501=1`, `K8503=2`, `K2011=100`. Šipkami u polí K změníte jejich pořadí; všechny změny uložte tlačítkem **Uložit nastavení DFQ a názvu souboru**.
- **Nastavení PDF:** hlavní nadpis a podnadpis hlavičky protokolu, šablona názvu PDF, cílová složka a živý náhled protokolu.
- **Vzhled:** výběr jedné z **5 barevných palet** (*Nordic Teal*, *Ocelová modrá*, *Precizní indigo*, *Dílenský jantar*, *Lesní smaragd*) a přepínání světlého / tmavého režimu. Aktivní motiv, paleta i jazyk se promítají také do úvodní načítací obrazovky a do barevnosti SPC grafu.
- **Správce a PIN:** jméno hlavního správce a volitelný 4–12místný PIN (uložený lokálně jako SHA-256 otisk) pro uzamčení sekce Nastavení proti nechtěným změnám.
- **Záloha:** export/import kompletní konfigurace do JSON a nastavení vlastní složky záloh i složky archivu měření (Historie).

Rozpracované měření se automaticky ukládá jako koncept pro každý díl zvlášť a obnoví se po návratu k dílu i po restartu aplikace. Před odebráním dílu, charakteristiky, obsluhy nebo pole DFQ aplikace zobrazí potvrzení a nabídne krátkodobou volbu **Vrátit zpět**.

Klávesové zkratky: `Ctrl+Enter` potvrdit výsledky, `Ctrl+P` náhled PDF, `Alt+1` / `Alt+2` / `Alt+3` přepínání stránek Měření / Historie / Nastavení.

## 4.1 Jazyk aplikace

PlanCheck podporuje **češtinu (CS)**, **angličtinu (EN)** a **němčinu (DE)**. Jazyk zvolíte z rozbalovací nabídky v pravé části horní lišty (podporuje i navigaci šipkami na klávesnici). Volba se projeví v celé aplikaci včetně úvodní obrazovky, PDF protokolů, CSV exportu i tohoto manuálu.

## 4.2 Historie měření a SPC analýza

Každé potvrzené měření se automaticky ukládá jako JSON do archivu (`Dokumenty/PlanCheck/measurements` nebo vlastní složka z *Nastavení → Záloha*) a zobrazuje se na stránce **Historie**:

- **Seznam měření:** filtrování podle dílu, výsledku OK/NOK, vyhledávání (sériové číslo, obsluha, díl) a **rozmezí data (Datum od – Datum do)**, souhrnný pruh úspěšnosti a export vyfiltrovaných záznamů do **CSV (UTF-8 BOM)** s lokalizovanou desetinnou čárkou a textovým výsledkem `OK`/`NOK` u atributivních znaků.
- **Detail měření:** tabulka hodnot s oboustrannými i jednostrannými tolerancemi, tlačítko **Vytvořit PDF protokol**, **Znovu vytvořit DFQ** i **Smazat z historie**.
- **Analýza (SPC):** interaktivní trendový graf s tolerančním pásmem, mezemi USL/LSL, nominálem a průměrem `X̄`, volitelný **rozsah vzorků** (`Posledních 25 / 50 / 100 / 200 / Všechna měření`), vyhodnocení způsobilosti `Cp` / `Cpk` proti cílovému Cpk (včetně ošetření případu bez rozptylu `s = 0`), uložení grafu jako **PNG** a export vektorového **SPC protokolu PDF**. Tlačítko **Náhled PDF** v horní liště zobrazí náhled SPC protokolu 1:1.

## 5. Záloha a obnova

V části **Nastavení → Záloha** klikněte na **Stáhnout zálohu** a bezpečně uložte JSON soubor. Záloha obsahuje díly, hlavičky (včetně vzorového DMC), charakteristiky, tolerance, obsluhy, konfiguraci DFQ, hlavičku PDF, šablony názvů, světlý/tmavý režim, barevnou paletu, výchozí složku DFQ a přepínače generování DFQ/PDF. Neobsahuje vytvořené výstupní soubory, vybrané cílové složky ani lokální PIN.

## 6. Aktualizace aplikace

Před aktualizací dokončete měření a vytvořte zálohu mimo složku aplikace.

- **Windows instalátor a Linux AppImage:** otevřete **O aplikaci → Zkontrolovat aktualizace**, potvrďte stažení (zobrazí se průběh) a po stažení restartujte aplikaci.
- **Windows Portable:** v **O aplikaci → Zkontrolovat aktualizace** aplikace ověří SHA-256 kontrolní součet bezpečného balíčku, zachová uživatelská data a při chybě obnoví původní verzi.
- **Linux Flatpak:** v **O aplikaci → Zkontrolovat aktualizace** se ověřený balíček `.flatpak` (SHA-256) uloží do `Dokumenty/PlanCheck/updates` a tlačítkem **Otevřít aktualizaci** se otevře přímo ve správci aplikací (GNOME Software / Discover).

## 7. Licence a podpora

Aplikace je šířena pod licencí **GNU GPL v3** (úplné znění v **O aplikaci → Licence GNU GPL v3**). Odkaz na repozitář projektu na **GitHubu** a podporu na **Ko-fi** najdete rovněž v okně *O aplikaci*.

## 8. Praktické upozornění

Před prvním použitím ověřte hlavičky dílů, charakteristiky, tolerance a mapování DFQ proti platnému zkušebnímu plánu a požadavkům navazujícího systému Q-DAS / qs-STAT. Aplikace nenahrazuje schválený pracovní postup měření ani pravidla pro uvolnění výrobku.
