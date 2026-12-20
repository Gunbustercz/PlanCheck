# Uživatelský návod – PlanCheck

Verze 2.4.0

## 1. K čemu aplikace slouží

Aplikace slouží k zadání údajů o výrobku a měření, kontrole naměřených hodnot vůči nastaveným tolerancím a vytvoření souboru DFQ a protokolu PDF. Podporuje také přímý výběr výsledku OK/NOK a vlastní typy číselných charakteristik.

Nová instalace začíná bez předvyplněných dílů a obsluh. Před měřením založte díl, nastavte jeho hlavičku a charakteristiky a přidejte alespoň jednu obsluhu.

## 2. Běžné měření

1. Na stránce **Měření** vyberte označení výrobku.
2. Vyberte **Obsluhu** a zadejte **Sériové číslo**.
3. Vyplňte každou položku v části **Naměřené hodnoty**. U číselné hodnoty aplikace zobrazí, zda je v toleranci (**OK**) nebo mimo ni (**NOK**). U typu **Rozměr OK / NOK** vyberte přímo výsledek kontroly.
   Po zadání číselné hodnoty můžete přejít na další měřenou charakteristiku klávesou **Enter**. Enter u poslední číselné charakteristiky výsledky automaticky nepotvrdí.
   Stav OK nebo NOK je zobrazen přímo jako barevné označení pod hodnotou.
4. Kliknutím na **Náhled PDF** zkontrolujte protokol. Náhled se aktualizuje podle aktuálních údajů a hodnot.
5. Kliknutím na **Potvrdit výsledky** vytvořte a uložte výstupní soubory. Hodnota mimo toleranci se označí jako NOK, ale sama o sobě nebrání vytvoření souborů.

Tlačítko **Vyčistit formulář** vymaže sériové číslo a všechny naměřené hodnoty. Vybraný výrobek a obsluha zůstanou beze změny. Tuto akci použijte například před zadáním dalšího kusu.

Na stránce měření lze tlačítkem **Dotykový režim** zvětšit pole a tlačítka a zobrazit charakteristiky pod sebou. Opětovným stiskem se vrátíte k běžnému zobrazení; rozepsané měření zůstane zachováno. Volba se ukládá na tomto zařízení a není součástí zálohy nastavení.

## 3. Kam se soubory ukládají

V záložce **Nastavení** vyberte cílové složky v částech **Nastavení DFQ** a **Nastavení PDF**:

1. V **Nastavení DFQ** klikněte na **Vybrat nebo změnit složku pro DFQ** a potvrďte cílovou složku.
2. Chcete-li ukládat do její podsložky, zadejte její název do pole **Vlastní podsložka pro DFQ** a klikněte na **Uložit podsložku**. Zadejte pouze jeden název, nikoli celou cestu; podsložka se při ukládání vytvoří, pokud ještě neexistuje. Prázdné pole po uložení znamená ukládání přímo do vybrané složky.
3. V **Nastavení PDF** samostatně vyberte složku pro protokoly PDF.

V desktopové aplikaci pole **Výchozí složka pro ukládání DFQ** a tlačítko **Uložit výchozí cestu** mění výchozí umístění výběrového dialogu, nikoli již vybranou cílovou složku. Pro změnu skutečného cíle vždy použijte **Vybrat nebo změnit složku pro DFQ**. Není-li výchozí cesta dostupná, dialog se otevře ve složce Dokumenty; při použití v prohlížeči výchozí umístění určuje prohlížeč.

Pokud cílová složka není vybraná, aplikace nabídne stažení souboru obvyklým způsobem. Výběr cílových složek se ukládá v uživatelských datech aplikace a není součástí zálohy nastavení.

Generování výstupních souborů lze jednotlivě vypnout přepínači **Generovat soubor DFQ při potvrzení měření** v části **Nastavení DFQ** a **Generovat protokol PDF při potvrzení měření** v části **Nastavení PDF**. Při vypnutí se příslušný soubor nevytvoří ani neuloží a měření se jen vyhodnotí.

## 4. Nastavení aplikace

Nastavení otevřete tlačítkem **Nastavení**. Je určeno pro správu číselníků a parametrů používaných při exportu.

- **Díly:** klikněte na **Založit nový díl** a zadejte jeho označení. Pokud už upravujete jiný díl, nový převezme jeho charakteristiky; při založení prvního dílu začínáte s prázdnou hlavičkou a seznamem charakteristik.
- **Hlavička:** vyplňte údaje výrobku, které se mají uvádět ve výstupních souborech a protokolu.
- **Charakteristiky:** nastavte číslo, název a typ každé položky. U číselných typů nastavte i jednotku a toleranční meze; dolní mez nesmí být vyšší než horní mez. Typ **Rozměr OK / NOK** místo toho vyžaduje při kontrole výběr výsledku.
- **Obsluha:** spravujte společný seznam jmen dostupných při měření.
- **Nastavení DFQ:** v části **Mapování polí DFQ** upravte na záložce **Společná hlavička** pole sdílená všemi typy. Na záložce **Podle typu charakteristiky** vyberte typ a nastavte jeho pole charakteristiky a výsledku. Zde také nastavíte K2009, šablonu názvu a cílovou složku DFQ. Změny všech záložek a typů uložte tlačítkem **Uložit nastavení DFQ a názvu souboru**. Mapování jednotlivých typů jsou při převodu staršího nastavení stejná, ale následně se upravují nezávisle.

  Přehled proměnných, název a složku DFQ i hodnoty K2009 otevřete kliknutím na příslušný nadpis. Seznam mapování je posuvný. Šipkami u polí K lze změnit jejich pořadí; změny je nutné uložit. V exportu zůstává K0100 vždy první, naměřené hodnoty následují za charakteristikami a před doplňkovými údaji výsledků. Pořadí je součástí zálohy.

  Pole **K2004/{i}** se nastavuje zvlášť pro každý typ: číselné typy používají 0, atributivní typ 1. Číslo charakteristiky se zapisuje do K2001 a jednotka číselného typu do K2142.

  Tlačítkem **Přidat vlastní typ charakteristiky** založíte další číselný typ. Jeho mapování se zkopíruje z aktuálního nastavení typu Drsnost; poté je můžete samostatně upravit a uložit. Nepoužívaný vlastní typ lze odebrat. Obnovení výchozího nastavení vrátí mapování všech typů na výchozí hodnoty, ale ponechá vlastní typy a jejich K2009.

  Pro **Rozměr OK / NOK** se u jednotlivého kusu exportuje `K0020/{i} 1000` a do `K0021/{i}` počet chyb: **0 pro OK**, **1 pro NOK**. Výchozí podskupina má velikost 1, klouzavý typ a jednotlivé ukládání (`K8500=1`, `K8501=1`, `K8503=2`); rozdělení je binomické (`K2011=100`). K2009 je výchozím stavem prázdné a lze je upravit. Výchozí mapování neexportuje nominál ani meze atributivního znaku. Nastavení i výsledné soubory před nasazením ověřte ve svém qs-STAT.

  U číselných typů `K2111/{i}` obsahuje horní mez a `K2121/{i}` má pro běžnou mez hodnotu `1`. Při převodu staršího nastavení a záloh se prázdné K2121 u číselných typů se zadanou horní mezí změní na `1`; vlastní neprázdné hodnoty i atributivní typ zůstanou zachovány. Zkontrolujte mapování, uložte nastavení a ověřte nový export v qs-STAT.

  Záloha zahrnuje společnou hlavičku, jednotlivá mapování a hodnoty K2009. Starší nastavení a zálohy se převedou pro Q-DAS: změní se typ znaku, atributivní hodnoty a podskupina i výchozí mapování čísla charakteristiky a jednotky; ostatní vlastní pole se zachovají. Původní zálohu si ponechte a převedené nastavení zkontrolujte. Nové zálohy verze 4 nelze importovat do starších verzí aplikace.
- **Nastavení PDF:** upravte hlavní nadpis a podnadpis hlavičky protokolu, šablonu názvu PDF a cílovou složku. Hlavička se zobrazuje nad údaji o dílu; tabulka výsledků obsahuje i třídu charakteristiky. Změnu lze zkontrolovat v náhledu PDF.
- **Záloha:** vyberte složku, do které se budou zálohy ukládat, nebo použijte výchozí složku vedle spouštěcího souboru aplikace.

Změny konfigurace je potřeba uložit příslušným tlačítkem v dané části. Rozpracované měření se automaticky ukládá jako koncept pro každý díl zvlášť a při návratu k dílu nebo po znovuotevření aplikace se obnoví (koncept smažete uložením výsledků nebo tlačítkem **Vyčistit formulář**).

Pro rychlejší práci na pracovišti lze využít **Režim čtečky kódů** (USB čtečka pošle `ČÍSLO_DÍLU|SÉRIOVÉ_Č` + Enter a po uložení se formulář automaticky připraví na další kus) a klávesové zkratky: `Ctrl+Enter` uložit měření, `Ctrl+P` náhled PDF, `Alt+1` / `Alt+2` / `Alt+3` přepínání stránek Měření / Historie / Nastavení.

V části **Nastavení → Záloha → Zámek nastavení (PIN)** lze nastavit volitelný 4–12místný PIN (uložený lokálně jako SHA-256 otisk), který chrání Nastavení před nechtěnými zásahy obsluhy.

Před odebráním dílu, charakteristiky, obsluhy nebo pole DFQ aplikace zobrazí potvrzovací upozornění. Po smazání je několik sekund dostupné tlačítko **Vrátit zpět**, které obnoví původní položku.

Po uložení je stav změny zobrazen přímo u tlačítka a také jako krátké potvrzení v horní části nastavení. To platí pro hlavičku, charakteristiky, seznam obsluh i další nastavení.

Nastavení jsou rozdělená do dvou skupin záložek:

- **Data dílu:** Díly, Hlavička, Charakteristiky.
- **Systém / Export:** Obsluha, Nastavení DFQ, Nastavení PDF, Záloha.

## 4.1 Tmavý režim

Tmavý režim zapnete a vypnete tlačítkem v pravé části horní lišty. Volba se ukládá a po dalším spuštění aplikace zůstane aktivní. V tmavém režimu jsou texty, vstupní pole, tabulky a stavy přizpůsobené vyšším kontrastu.

## 4.2 Informace o aplikaci

V horní liště jsou kromě běžných funkcí dostupné:

- **O aplikaci:** název aplikace, verze, autor a účel, licence GNU GPL v3, odkazy na zabalené školicí PDF příručky (CS/EN) a kontrola aktualizací.
- **Podpořit vývoj na Ko-fi:** otevře stránku podpory v prohlížeči.
- **Manuál:** tento návod otevřený přímo v aplikaci.

## 4.3 Jazyk aplikace

Aplikace je dvojjazyčná – česky a anglicky. Jazyk přepnete tlačítkem se zeměkoulí (**EN** / **CS**) v pravé části horní lišty. Volba se uloží a platí i po dalším spuštění. Přepnutí se týká celé aplikace včetně oken, hlášení, tohoto manuálu a vytvářeného PDF protokolu. Rozepsané měření se při přepnutí zachová, neuložené změny v nastavení nikoli. Názvy dílů, obsluhy a další vámi zadané údaje se nepřekládají.

## 4.4 Historie měření a analýza

Každé potvrzené měření se automaticky ukládá do archivu měření a zobrazí se na stránce **Historie** — seznam měření s vyhledáváním a filtrem OK/NOK, detail měření a analýza. Vyfiltrovaný seznam lze jedním tlačítkem vyexportovat do **CSV (UTF-8 BOM)** pro Excel. Z detailu měření lze přímo **vytvořit vektorový PDF protokol** (tlačítko *Vytvořit PDF protokol*) nebo měření smazat. V grafu analýzy jsou naměřené hodnoty vykresleny v čase s tolerančním pásmem, nominálem, mezemi a SPC statistikami (`s`, `Cp`, `Cpk`); graf lze uložit jako **PNG** nebo vyexportovat jako souhrnný **SPC protokol PDF**.

## 4.5 Archiv měření — umístění

Každé potvrzené měření se automaticky ukládá jako JSON soubor do archivu měření. Ve výchozím nastavení se archiv ukládá do složky **Dokumenty/PlanCheck/measurements** uživatele, který aplikaci nainstaloval (do složky aplikace, např. Program Files, nelze zapisovat). Vlastní složku archivu vyberete v **Nastavení → Záloha → Složka archivu měření (Historie)**; výchozí umístění obnovíte tlačítkem **Použít výchozí složku**. V prohlížeči bez Electronu se měření ukládají lokálně do úložiště prohlížeče.

## 5. Záloha a obnova

V části **Záloha** klikněte na **Stáhnout zálohu** a bezpečně uložte vytvořený JSON soubor. Záloha obsahuje díly, hlavičky, charakteristiky, tolerance, obsluhu, konfiguraci DFQ, hlavičku PDF, šablony názvů, vzhled aplikace, výchozí složku DFQ a přepínače generování souborů DFQ/PDF. Neobsahuje vytvořené soubory DFQ/PDF ani výběr cílových složek; po importu je znovu nastavte.

Výchozí složka záloh je **Dokumenty/PlanCheck/backups** (v portable verzi složka se spouštěcím souborem aplikace). Lze ji změnit tlačítkem **Vybrat složku záloh** a vrátit na výchozí tlačítkem **Použít složku aplikace**.

Pro obnovu použijte **Importovat zálohu**. Před importem zkontrolujte, že vybíráte správný soubor; úplná záloha nahradí odpovídající uložené nastavení. Po importu znovu vyberte cílové složky.

## 6. Aktualizace aplikace

Před aktualizací dokončete měření a vytvořte zálohu mimo složku aplikace. Zvlášť zálohujte také výsledné soubory DFQ a PDF.

### Portable verze 0.9.5 a starší

**Nepoužívejte jejich vestavěný aktualizátor:** může smazat soubory včetně záloh.

1. Zálohujte data mimo složku aplikace.
2. Z [vydání PlanCheck](https://github.com/Gunbustercz/PlanCheck/releases) stáhněte aktuální `plancheck-portable-X.Y.Z.zip` a rozbalte jej do nové složky.
3. Spusťte aplikaci z nové složky; potřebné soubory ze staré složky přenášejte až po ověření zálohy.

### Portable verze 0.9.6 a novější

V **O aplikaci** zvolte **Zkontrolovat aktualizace**. Pokud je dostupná novější verze s bezpečným portable balíčkem, potvrďte stažení a restart. Během stahování balíčku se zobrazuje průběh stahování. Neuložené údaje se při zavření ztratí. Aktualizátor ověří balíček a potřebuje dostatek místa na kopii celé složky aplikace. Při chybě se pokusí obnovit původní verzi; po potvrzeném spuštění nové verze původní kopii odstraní. Chybové hlášení nepřehlížejte a v případě potřeby postupujte podle něj nebo aktualizujte ručně. Samostatnou zálohu uchovávejte i nadále.

### Instalovaná verze a Flatpak

Ve Windows, AppImage i Flatpaku otevřete **O aplikaci → Zkontrolovat aktualizace** a dostupnou aktualizaci potvrďte ke stažení. Při stahování se zobrazuje okno s průběhem stahování. Ve Windows a AppImage se po stažení nabídne instalace s restartem; ve Flatpaku se ověřený balíček `.flatpak` (SHA-256) uloží do `Dokumenty/PlanCheck/updates` a tlačítkem **Otevřít aktualizaci** se otevře přímo ve správci aplikací (GNOME Software / Discover). Nové samostatné balíčky jsou dostupné i v [Releases](https://github.com/Gunbustercz/PlanCheck/releases).

## 7. Licence

Aplikace je distribuována pod licencí GNU GPL verze 3. Úplné znění licence je dostupné přímo v aplikaci v okně **O aplikaci → Licence GNU GPL v3**.

## 8. Praktické upozornění

Před prvním použitím ověřte hlavičky dílů, charakteristiky, meze a mapování DFQ proti platnému zkušebnímu plánu a požadavkům navazujícího systému. Aplikace pomáhá s evidencí a tvorbou souborů; nenahrazuje schválený pracovní postup měření ani pravidla pro uvolnění výrobku. Při NOK nebo nejasnosti postupujte podle schváleného pracovního postupu.
