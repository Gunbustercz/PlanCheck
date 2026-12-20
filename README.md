<div align="center">

<img src="./app-icon.png" alt="PlanCheck" width="110">

# PlanCheck

**Kontrola měření a kvality · Measurement and quality control**

![Verze / Version](https://img.shields.io/badge/verze%20%2F%20version-2.4.0-2f6fb3)
![Platforma / Platform](https://img.shields.io/badge/platform-Windows%20%7C%20Linux-0078d4)
![Licence / License](https://img.shields.io/badge/licence-GPL--3.0-green)
![Jazyk / Language](https://img.shields.io/badge/jazyk%20%2F%20language-CS%20%7C%20EN%20%7C%20DE-orange)

[🇨🇿 Česky](#-česky) · [🇬🇧 English](#-english) · [Ko-fi ☕](https://ko-fi.com/V1A12C5ZHD)

<img src="./docs/screenshots/cs-measure.png" alt="PlanCheck – měření / measurement" width="860">

</div>

---

# 🇨🇿 Česky

PlanCheck je desktopová aplikace (Electron) pro zadávání výsledků měření (**drsnost, vzdálenost, průměr, rádius, úhel**), automatické vyhodnocení vůči tolerancím a tvorbu **souborů DFQ** a **PDF protokolů**. Je určena pro pracoviště, kde se naměřené hodnoty zapisují ručně a výstupy musí navazovat na další systém (např. Q-DAS).

## Hlavní funkce

- **Rychlé zadání měření** – výběr dílu a obsluhy, sériové číslo, naměřené hodnoty; po každé hodnotě okamžité **OK / NOK** podle tolerance. Enter přeskočí na další charakteristiku.
- **Správa dílů** – hlavička dílu, libovolný počet charakteristik, u každé volba typu (drsnost, vzdálenost, průměr, rádius, úhel), tolerance a nominální hodnoty, seznam obsluh.
- **Export DFQ** – konfigurovatelné mapování polí K, hodnoty K2009 podle typu charakteristiky, šablona názvu souboru a cílová složka; lze nastavit vlastní podsložku, případně ukládat přímo do cílové složky.
- **PDF protokol** – vektorový textový PDF protokol (vyhledávatelný a ostrý tisk) se záhlavím a logem, úprava nadpisu a podnadpisu, živý náhled před uložením, šablona názvu souboru.
- **Volitelné výstupy** – generování souboru DFQ i protokolu PDF lze v nastavení jednotlivě vypnout; měření se pak jen vyhodnotí bez ukládání souborů.
- **Dotykový režim, čtečka kódů a zkratky** – na dotykové obrazovce numerická klávesnice (včetně `±` a `✕`), režim USB čtečky čárových/QR kódů (automatické přepnutí dílu `ČÍSLO_DÍLU|SÉRIOVÉ_Č`), automatické ukládání rozpracovaného konceptu a zkratky (`Ctrl+Enter` uložit, `Ctrl+P` náhled PDF, `Alt+1/2/3` přepínání stránek).
- **Zámek Nastavení (PIN)** – volitelný 4–12místný PIN uložený lokálně jako SHA-256 otisk chrání Nastavení před nechtěnými zásahy obsluhy.
- **Dvojjazyčné rozhraní** – čeština a angličtina přepínané jedním tlačítkem; jazyk se promítne i do PDF a manuálu.
- **Zálohy** – export a import nastavení dílů, obsluh, DFQ, PDF, vzhledu a přepínačů generování výstupů do JSON. Výstupní soubory zálohujte a cílové složky zaznamenejte samostatně.
- **Světlý a tmavý režim**, vestavěný manuál a licence.
- **Historie měření a SPC analýza** – každé potvrzené měření se automaticky ukládá jako JSON do výchozí složky `Dokumenty/PlanCheck/measurements` (lze změnit v *Nastavení → Záloha*). V záložce **Historie** lze filtrovat, vyhledávat, otevírat detail, exportovat přehled do **CSV (UTF-8 BOM)**, vytvářet PDF protokoly a mazat záznamy; část **Analýza** zobrazuje SPC grafy s tolerancemi, statistikami (`min`, `max`, `průměr`, `s`, `Cp`, `Cpk`), uložením grafu jako **PNG** a tvorbou souhrnného **SPC PDF protokolu**.
- **Aktualizace** přes GitHub Releases pro instalovanou verzi i nové portable verze – při stahování nové verze instalátoru se zobrazuje okno s průběhem stahování.

## Ukázky

| Měření | Nastavení – hlavička dílu |
|:--:|:--:|
| <img src="./docs/screenshots/cs-measure.png" alt="Měření" width="420"> | <img src="./docs/screenshots/cs-settings.png" alt="Nastavení" width="420"> |

| Náhled PDF protokolu | Tmavý režim |
|:--:|:--:|
| <img src="./docs/screenshots/cs-pdf.png" alt="Náhled PDF" width="420"> | <img src="./docs/screenshots/cs-dark.png" alt="Tmavý režim" width="420"> |

## Instalace

Hotové verze pro Windows a Linux jsou ke stažení v [Releases](https://github.com/Gunbustercz/PlanCheck/releases):

| Soubor | Popis |
|---|---|
| `plancheck-setup-X.Y.Z.exe` | Instalátor (doporučeno, podporuje automatické aktualizace) |
| `plancheck-portable-X.Y.Z.zip` | Portable verze – rozbalte ji do nové složky a spusťte |
| `plancheck-linux-X.Y.Z.AppImage` | Linux – pokud je v daném vydání dostupný: `chmod +x` a spustit (případně `.tar.gz` k rozbalení); pro 0.9.6 není vydán |
| `plancheck-linux-X.Y.Z.flatpak` | Flatpak – `flatpak install --user plancheck-linux-X.Y.Z.flatpak` |

> Instalátor zatím není digitálně podepsán, proto Windows SmartScreen může zobrazit upozornění.

Instalátor zobrazuje název a popis aplikace (PlanCheck – kontrola měřených hodnot a tvorba výstupních protokolů DFQ/PDF), ikonu aplikace a při instalaci nabídne zobrazení licence GNU GPL v3.

Portable verze 0.9.5 a starší aktualizujte **ručně**: zálohujte data mimo složku aplikace a nový ZIP rozbalte do nové složky. Jejich vestavěný aktualizátor může smazat soubory.

Portable verze vytvořené s novým aktualizátorem ověřují stažený ZIP a soubory, zachovávají uživatelská data a při selhání se pokusí obnovit původní verzi. Během aktualizace potřebují volné místo na kopii celé složky aplikace; po ověřeném spuštění nové verze se původní kopie odstraní. I nadále zálohujte důležitá data samostatně.

Nová instalace začíná **bez předvyplněných dílů a obsluh** – založte díl v *Nastavení → Díly* a přidejte obsluhu v *Nastavení → Obsluha*.

## Rychlý start

1. V **Nastavení → Díly** založte díl, v **Hlavičce** vyplňte jeho údaje a v **Charakteristikách** nastavte tolerance.
2. V **Nastavení → Obsluha** přidejte alespoň jednu obsluhu.
3. V **Nastavení → Nastavení DFQ / PDF** zvolte cílové složky.
4. Na stránce **Měření** vyberte díl, obsluhu, zadejte sériové číslo a naměřené hodnoty.
5. Zkontrolujte **Náhled PDF** a klikněte na **Potvrdit výsledky** – vznikne DFQ i PDF.

Podrobný návod: [MANUAL.md](./MANUAL.md).

Příručky pro školení:

- [Obsluha – česky (PDF)](./docs/PlanCheck-skoleni-obsluhy-CS.pdf)
- [Seřizovač a správce – česky (PDF)](./docs/PlanCheck-skoleni-serizovace-a-spravce-CS.pdf)
- [Operator – English (PDF)](./docs/PlanCheck-operator-training-EN.pdf)
- [Setup technician and administrator – English (PDF)](./docs/PlanCheck-setup-admin-training-EN.pdf)

PDF příručky jsou součástí instalace i portable verze (složka `docs/`) a lze je znovu vygenerovat příkazem `python3 scripts/generate-training-guides.py` (vyžaduje knihovnu ReportLab).

## Vývoj a sestavení

Vyžaduje [Node.js](https://nodejs.org/) 22.12.0 nebo novější (doporučena verze LTS).

```bash
npm install
npm start          # spuštění aplikace bez instalátoru
npm test           # automatická kontrola (unit + regrese + překlady)
npm run test:e2e   # E2E test živé Electron aplikace (na Linuxu s xvfb-run -a)
npm run dist:win   # Windows instalátor (složka dist/)
npm run dist:linux # Linux AppImage + tar.gz
npm run dist:flatpak # Flatpak (flatpak-builder + runtime 25.08)
npm run portable   # portable ZIP (po dist:win)
```

- Instalační balíček používá maximální kompresi a obsahuje jazykové soubory Electronu pro `cs`, `de` a `en-US`.
- Nastavení cílových složek se ukládá do uživatelských dat Electronu; název vlastní podsložky DFQ lze upravit v nastavení DFQ, prázdné pole ukládá přímo do cílové složky.
- Publikace aktualizací používá GitHub Releases podle `build.publish` v [package.json](./package.json). Pro soukromý repozitář je potřeba GitHub Personal Access Token s oprávněním k Release. Podepsaný instalátor vyžaduje Code Signing certifikát.
- Pro automatickou portable aktualizaci publikujte do `PlanCheck-Updates` oba soubory `plancheck-portable-safe-X.Y.Z.zip` a `plancheck-portable-safe-X.Y.Z.zip.sha256`. Původní `plancheck-portable-X.Y.Z.zip` do aktualizačního repozitáře **nepublikujte**, jinak by jej staré nebezpečné aktualizátory mohly použít. Kontrolní součet ověřuje integritu, nenahrazuje digitální podpis.

### Struktura projektu

| Soubor | Účel |
|---|---|
| `index.html` / `styles.css` | Uživatelské rozhraní (HTML markup + oddělené CSS se striktní CSP bez `'unsafe-inline'`) |
| `i18n.js` | Slovník a překladové funkce (čeština je zdrojový jazyk, angličtina je ve slovníku `EN`) |
| `js/` | Logika aplikace rozdělená do modulů: `core`, `boot`, `utils`, `settings-load`, `parts`, `state`, `directory`, `pdf`, `export`, `settings`, `editors`, `updates`, `history`, `docs`, `app` (načítají se v tomto pořadí) |
| `main.cjs` / `preload.cjs` | Hlavní proces Electronu, vektorové PDF (`printToPDF`), souborové operace, aktualizace |
| `MANUAL.md`, `MANUAL.en.md` | Uživatelský návod (CS / EN) |
| `docs/` | Školicí PDF příručky (jsou součástí instalace i portable verze) a screenshoty pro README |
| `tests/` | Automatické kontroly (`app-check.cjs`, `portable-update-check.cjs`, `core-check.cjs`, `regression-check.cjs`, `e2e-electron.cjs`) |

### Přidání jazykových textů

Nový text v rozhraní zapište česky a obalte funkcí `t("…")`; anglický překlad doplňte do objektu `EN` v [i18n.js](./i18n.js). Test `npm test` ověřuje, že každý řetězec `t()` má překlad.

## Podpora a licence

Pokud vám aplikace pomáhá, můžete podpořit vývoj na [Ko-fi](https://ko-fi.com/V1A12C5ZHD).

Aplikace je šířena pod licencí **GNU GPL v3** – úplné znění je v [LICENSE.txt](./LICENSE.txt) a je dostupné přímo v aplikaci pod tlačítkem *O aplikaci*.

---

# 🇬🇧 English

PlanCheck is a desktop application (Electron) for entering measurement results (**roughness, distance, diameter, radius, angle**), evaluating them against tolerances automatically, and creating **DFQ files** and **PDF reports**. It is designed for workstations where measured values are entered manually and the outputs must feed a downstream system (e.g. Q-DAS).

## Key features

- **Fast measurement entry** – choose a part and operator, enter the serial number and measured values; every value gets an immediate **OK / NOK** against its tolerance. Enter jumps to the next characteristic.
- **Part management** – part header, any number of characteristics, each with a selectable type (roughness, distance, diameter, radius, angle), tolerances and nominal values, operator list.
- **DFQ export** – configurable K-field mapping, K2009 values per characteristic type, file name template and target folder; choose a custom subfolder or leave it empty to save directly in the target folder.
- **PDF report** – header with logo, editable title and subtitle, live preview before saving, file name template.
- **Optional outputs** – DFQ file and PDF report generation can be disabled individually in the settings; the measurement is then only evaluated without saving any files.
- **Touch mode** – a clear on-screen numeric keypad appears on touch screens for fast value entry.
- **Bilingual interface** – Czech and English switched with one button; the language also applies to the PDF and the manual.
- **Backups** – export and import part, operator, DFQ, PDF, appearance and output-generation settings as JSON. Back up output files and record selected target folders separately.
- **Light and dark mode**, built-in manual and license.
- **Measurement history** – every confirmed measurement is automatically saved as JSON into the default `Documents/PlanCheck/measurements` folder (configurable in *Settings → Backup*). The **History** tab lets you browse and filter measurements, open their details, export PDF reports and delete them; the **Analysis** section shows charts of measured values with tolerance limits, the nominal value and statistics (min/max/average, std. dev., Cp/Cpk, OK count).
- **Updates** via GitHub Releases for the installed version and newer portable versions – downloading a new installer version shows a window with a download progress bar.

## Screenshots

| Measurement | Settings – part header |
|:--:|:--:|
| <img src="./docs/screenshots/en-measure.png" alt="Measurement" width="420"> | <img src="./docs/screenshots/en-settings.png" alt="Settings" width="420"> |

| PDF report preview |
|:--:|
| <img src="./docs/screenshots/en-pdf.png" alt="PDF preview" width="520"> |

## Installation

Ready-made Windows and Linux builds are available in [Releases](https://github.com/Gunbustercz/PlanCheck/releases):

| File | Description |
|---|---|
| `plancheck-setup-X.Y.Z.exe` | Installer (recommended, supports automatic updates) |
| `plancheck-portable-X.Y.Z.zip` | Portable version – unpack into a new folder and run |
| `plancheck-linux-X.Y.Z.AppImage` | Linux – when available in a release: `chmod +x` and run (or the `.tar.gz` archive); not published for 0.9.6 |
| `plancheck-linux-X.Y.Z.flatpak` | Flatpak – `flatpak install --user plancheck-linux-X.Y.Z.flatpak` |

> The installer is not code-signed yet, so Windows SmartScreen may show a warning.

The installer shows the application name and description (PlanCheck – measurement and quality control with DFQ/PDF output), the app icon, and offers to display the GNU GPL v3 license during installation.

Update portable versions 0.9.5 and older **manually**: back up your data outside the application folder and unpack the new ZIP into a new folder. Their built-in updater can delete files.

Portable versions built with the new updater verify the ZIP and its files, preserve user data and attempt to restore the previous version on failure. The update needs enough free space for a copy of the entire application folder; the old copy is removed after the new version confirms startup. Continue to back up important data separately.

A new installation starts **without any pre-filled parts or operators** – create a part in *Settings → Parts* and add an operator in *Settings → Operator*.

## Quick start

1. In **Settings → Parts** create a part, fill in its details in **Header** and set tolerances in **Characteristics**.
2. Add at least one operator in **Settings → Operator**.
3. Choose the target folders in **Settings → DFQ settings / PDF settings**.
4. On the **Measurement** page select the part and operator, enter the serial number and measured values.
5. Check the **PDF preview** and click **Confirm results** – both the DFQ and the PDF are created.

Full guide: [MANUAL.en.md](./MANUAL.en.md).

Training guides:

- [Operator – English (PDF)](./docs/PlanCheck-operator-training-EN.pdf)
- [Setup technician and administrator – English (PDF)](./docs/PlanCheck-setup-admin-training-EN.pdf)

The PDF guides ship inside the installer and the portable version (folder `docs/`). Regenerate them with `python3 scripts/generate-training-guides.py` (requires the ReportLab library).

## Development and build

Requires [Node.js](https://nodejs.org/) 22.12.0 or later (LTS recommended).

```bash
npm install
npm start          # run the app without an installer
npm test           # automated checks (unit + regression + i18n)
npm run test:e2e   # live Electron E2E test (on Linux with xvfb-run -a)
npm run dist:win   # Windows installer (dist/ folder)
npm run dist:linux # Linux AppImage + tar.gz
npm run dist:flatpak # Flatpak (flatpak-builder + runtime 25.08)
npm run portable   # portable ZIP (after dist:win)
```

- The installer uses maximum compression and bundles the `cs`, `de` and `en-US` Electron locale files.
- Target folder settings are stored in Electron's user data; set a custom DFQ subfolder in the DFQ settings, or leave the field empty to save directly in the target folder.
- Updates are published through GitHub Releases according to `build.publish` in [package.json](./package.json). A private repository requires a GitHub Personal Access Token with Release permission. A signed installer requires a code-signing certificate.
- For automatic portable updates, publish both `plancheck-portable-safe-X.Y.Z.zip` and `plancheck-portable-safe-X.Y.Z.zip.sha256` to `PlanCheck-Updates`. **Do not** publish the old `plancheck-portable-X.Y.Z.zip` name there: unsafe older updaters could use it. The checksum verifies integrity, not a digital signature.

### Project structure

| File | Purpose |
|---|---|
| `index.html` / `styles.css` | User interface (HTML markup + external CSS with strict CSP without `'unsafe-inline'`) |
| `i18n.js` | Dictionary and translation helpers (Czech is the source language, English lives in the `EN` dictionary) |
| `js/` | Application logic split into modules: `core`, `boot`, `utils`, `settings-load`, `parts`, `state`, `directory`, `pdf`, `export`, `settings`, `editors`, `updates`, `history`, `docs`, `app` (loaded in this order) |
| `main.cjs` / `preload.cjs` | Electron main process, vector PDF (`printToPDF`), file operations, updates |
| `MANUAL.md`, `MANUAL.en.md` | User guide (CS / EN) |
| `docs/` | Training PDF guides (included in the installer and portable version) and screenshots for the README |
| `tests/` | Automated test suites (`app-check.cjs`, `portable-update-check.cjs`, `core-check.cjs`, `regression-check.cjs`, `e2e-electron.cjs`) |

### Adding UI texts

Write new UI text in Czech and wrap it in `t("…")`; add the English translation to the `EN` object in [i18n.js](./i18n.js). `npm test` verifies that every `t()` string has a translation.

## Support and license

If the app helps you, you can support development on [Ko-fi](https://ko-fi.com/V1A12C5ZHD).

The application is distributed under the **GNU GPL v3** – the full text is in [LICENSE.txt](./LICENSE.txt) and is available inside the app under the *About* button.
