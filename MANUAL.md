# Uživatelský návod – PlanCheck

Verze 0.9.3

## 1. K čemu aplikace slouží

Aplikace slouží k zadání údajů o výrobku a měření (drsnost, vzdálenost, průměr, rádius, úhel), kontrole naměřených hodnot vůči nastaveným tolerancím a vytvoření souboru DFQ a protokolu PDF.

Nová instalace začíná bez předvyplněných dílů a obsluh. Před měřením založte díl, nastavte jeho hlavičku a charakteristiky a přidejte alespoň jednu obsluhu.

## 2. Běžné měření

1. Na stránce **Měření** vyberte označení výrobku.
2. Vyberte **Obsluhu** a zadejte **Sériové číslo**.
3. Vyplňte každou položku v části **Naměřené hodnoty**. U každé hodnoty aplikace zobrazí, zda je v toleranci (**OK**) nebo mimo ni (**NOK**).
   Po zadání hodnoty můžete přejít na další měřenou charakteristiku klávesou **Enter**. Enter u poslední charakteristiky výsledky automaticky nepotvrdí.
   Stav OK nebo NOK je zobrazen přímo jako barevné označení pod hodnotou.
4. Kliknutím na **Náhled PDF** zkontrolujte protokol. Náhled se aktualizuje podle aktuálních údajů a hodnot.
5. Kliknutím na **Potvrdit výsledky** vytvořte a uložte výstupní soubory. Hodnota mimo toleranci se označí jako NOK, ale sama o sobě nebrání vytvoření souborů.

Tlačítko **Vyčistit formulář** vymaže sériové číslo a všechny naměřené hodnoty. Vybraný výrobek a obsluha zůstanou beze změny. Tuto akci použijte například před zadáním dalšího kusu.

## 3. Kam se soubory ukládají

V záložce **Nastavení** vyberte cílové složky v částech **Nastavení DFQ** a **Nastavení PDF**. Pro DFQ vyberte cílovou složku. Do pole **Vlastní podsložka pro DFQ** zadejte název podsložky a uložte ho tlačítkem **Uložit podsložku**; podsložka se při ukládání vytvoří, pokud ještě neexistuje. Ponecháte-li pole prázdné, soubor se uloží přímo do vybrané složky. PDF se ukládá do samostatně vybrané složky.

Pokud cílová složka není vybraná, aplikace nabídne stažení souboru obvyklým způsobem. Výběr cílových složek se ukládá v uživatelských datech aplikace a není součástí zálohy nastavení.

## 4. Nastavení aplikace

Nastavení otevřete tlačítkem **Nastavení**. Je určeno pro správu číselníků a parametrů používaných při exportu.

- **Díly:** klikněte na **Založit nový díl** a zadejte jeho označení. Pokud už upravujete jiný díl, nový převezme jeho charakteristiky; při založení prvního dílu začínáte s prázdnou hlavičkou a seznamem charakteristik.
- **Hlavička:** vyplňte údaje výrobku, které se mají uvádět ve výstupních souborech a protokolu.
- **Charakteristiky:** nastavte číslo, název, typ, jednotku a toleranční meze každé měřené položky. Dolní mez nesmí být vyšší než horní mez.
- **Obsluha:** spravujte společný seznam jmen dostupných při měření.
- **Nastavení DFQ:** upravte mapování do polí K, hodnoty K2009, název souboru a cílovou složku DFQ. Při změnách ověřte mapování podle požadavků navazujícího systému.
- **Nastavení PDF:** upravte hlavní nadpis a podnadpis hlavičky protokolu, šablonu názvu PDF a cílovou složku. Hlavička se zobrazuje nad údaji o dílu; změnu lze zkontrolovat v náhledu PDF.
- **Záloha:** vyberte složku, do které se budou zálohy ukládat, nebo použijte výchozí složku vedle spouštěcího souboru aplikace.

Změny konfigurace je potřeba uložit příslušným tlačítkem v dané části. Přepnutí vybraného dílu na stránce měření smaže aktuální sériové číslo a zadané hodnoty.

Před odebráním dílu, charakteristiky, obsluhy nebo pole DFQ aplikace zobrazí potvrzovací upozornění. Po smazání je několik sekund dostupné tlačítko **Vrátit zpět**, které obnoví původní položku.

Po uložení je stav změny zobrazen přímo u tlačítka a také jako krátké potvrzení v horní části nastavení. To platí pro hlavičku, charakteristiky, seznam obsluh i další nastavení.

Nastavení jsou rozdělená do dvou skupin záložek:

- **Data dílu:** Díly, Hlavička, Charakteristiky.
- **Systém / Export:** Obsluha, Nastavení DFQ, Nastavení PDF, Záloha.

## 4.1 Tmavý režim

Tmavý režim zapnete a vypnete tlačítkem v pravé části horní lišty. Volba se ukládá a po dalším spuštění aplikace zůstane aktivní. V tmavém režimu jsou texty, vstupní pole, tabulky a stavy přizpůsobené vyšším kontrastu.

## 4.2 Informace o aplikaci

V horní liště jsou kromě běžných funkcí dostupné:

- **O aplikaci:** název aplikace, verze, autor a účel.
- **Podpořit vývoj na Ko-fi:** otevře stránku podpory v prohlížeči.
- **Manuál:** tento návod otevřený přímo v aplikaci.
- **Licence:** úplné znění GNU GPL v3 otevřené přímo v aplikaci.

## 4.3 Jazyk aplikace

Aplikace je dvojjazyčná – česky a anglicky. Jazyk přepnete tlačítkem se zeměkoulí (**EN** / **CS**) v pravé části horní lišty. Volba se uloží a platí i po dalším spuštění. Přepnutí se týká celé aplikace včetně oken, hlášení, tohoto manuálu a vytvářeného PDF protokolu. Rozepsané měření se při přepnutí zachová, neuložené změny v nastavení nikoli. Názvy dílů, obsluhy a další vámi zadané údaje se nepřekládají.

## 5. Záloha a obnova

V části **Záloha** klikněte na **Stáhnout zálohu** a bezpečně uložte vytvořený JSON soubor. Záloha obsahuje díly, hlavičky, charakteristiky, tolerance, obsluhu, konfiguraci DFQ, hlavičku PDF, šablony názvů, vzhled aplikace a výchozí složku DFQ. Neobsahuje vytvořené soubory DFQ/PDF ani výběr cílových složek; po importu je znovu nastavte.

Výchozí složka záloh je složka, kde je spouštěcí soubor aplikace. Lze ji změnit tlačítkem **Vybrat složku záloh**. Zvolenou cestu lze vrátit tlačítkem **Použít složku aplikace**.

Pro obnovu použijte **Importovat zálohu**. Před importem zkontrolujte, že vybíráte správný soubor; úplná záloha nahradí odpovídající uložené nastavení. Po importu znovu vyberte cílové složky.

Portable verze 0.9.5 a starší aktualizujte ručně: zálohu uložte mimo složku aplikace a nový ZIP rozbalte do nové složky. Jejich vestavěný aktualizátor může smazat soubory. Nový aktualizátor potřebuje volné místo na kopii celé složky; po ověřeném spuštění nové verze původní kopii odstraní a při chybě se pokusí obnovit původní verzi. Důležitá data zálohujte samostatně i nadále.

## 6. Licence

Aplikace je distribuována pod licencí GNU GPL verze 3. Úplné znění licence je dostupné přímo v aplikaci pod tlačítkem **Licence**.

## 7. Praktické upozornění

Před prvním použitím ověřte hlavičky dílů, charakteristiky, meze a mapování DFQ proti platnému zkušebnímu plánu a požadavkům navazujícího systému. Aplikace pomáhá s evidencí a tvorbou souborů; nenahrazuje schválený pracovní postup měření ani pravidla pro uvolnění výrobku. Při NOK nebo nejasnosti postupujte podle schváleného pracovního postupu.
