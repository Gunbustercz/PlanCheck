<div align="center">

<img src="./app-icon.png" alt="PlanCheck" width="110">

# PlanCheck

**Kontrola měření a kvality · Measurement and quality control · Mess- und Qualitätskontrolle**

![Verze / Version](https://img.shields.io/badge/verze%20%2F%20version-3.1.0-0f766e)
![Platforma / Platform](https://img.shields.io/badge/platform-Windows%20%7C%20Linux-0078d4)
![Licence / License](https://img.shields.io/badge/licence-GPL--3.0-green)
![Jazyk / Language](https://img.shields.io/badge/jazyk%20%2F%20language-CS%20%7C%20EN%20%7C%20DE-orange)

[🇨🇿 Česky](#-česky) · [🇬🇧 English](#-english) · [Ko-fi ☕](https://ko-fi.com/V1A12C5ZHD)

<img src="./docs/screenshots/cs-measure.png" alt="PlanCheck – měření / measurement" width="860">

</div>

---

# 🇨🇿 Česky

PlanCheck je offline desktopová aplikace (Electron) pro zadávání výsledků měření (**drsnost, vzdálenost, průměr, rádius, úhel, atributivní OK/NOK a vlastní číselné typy**), automatické vyhodnocení vůči oboustranným i jednostranným tolerancím, statistickou analýzu **SPC** a tvorbu **souborů DFQ (Q-DAS)** a **vektorových PDF protokolů**. Je určena pro výrobní pracoviště, kde se naměřené hodnoty zapisují ručně nebo pomocí čtečky kódů a výstupy navazují na další systém (např. Q-DAS / qs-STAT).

## Hlavní funkce

- **Rychlé zadání měření a ochrana proti chybám** – výběr dílu a obsluhy (`Příjmení Jméno`), sériové číslo, naměřené hodnoty s okamžitým **OK / NOK** a živým ukazatelem průběhu (`Vyplněno X / Y`). Před uložením aplikace upozorní na nevyhovující hodnoty (**NOK**) i na **duplicitní sériové číslo** v historii. Klávesa Enter přechází na další charakteristiku.
- **Správa dílů a charakteristik** – založení prázdného dílu nebo **duplikování** existujícího dílu, automatické datum 1. vydání a poslední změny, libovolný počet charakteristik, **změna jejich pořadí** (`↑`/`↓`), oboustranné i **jednostranné tolerance** (`≤ horní` nebo `≥ dolní`), volitelný nominál a nastavitelné **cílové Cpk** (`1`, `1,33`, `1,67`).
- **Export DFQ (Q-DAS)** – konfigurovatelné mapování polí K, hodnoty K2009 podle typu charakteristiky, šablona názvu souboru, cílová složka a volitelná podsložka; zpětné **znovuvytvoření DFQ** přímo z detailu uloženého měření v Historii.
- **Vektorový PDF protokol a kontextový náhled** – ostrý textový PDF protokol s logem, **celkovým výsledkem OK/NOK**, nominálem, měřenou veličinou a lokalizovanými desetinnými místy. Tlačítko **Náhled PDF** zobrazuje na stránce Měření náhled aktuálního protokolu a na stránce Historie náhled uloženého protokolu nebo **SPC protokolu**.
- **Volitelné výstupy** – generování DFQ i PDF lze v nastavení jednotlivě vypnout; měření se pak uloží pouze do archivu Historie.
- **Dotykový režim, čtečka kódů (Master DMC) a zkratky** – kompaktní horní lišta a kontextová numerická klávesnice pro dotykové monitory, režim USB čtečky čárových/DMC kódů s automatickým rozpoznáním dílu podle **vzorového (Master) DMC kódu** (začátek, konec, střed i zástupné znaky `*` a `?`), automatické ukládání rozpracovaného konceptu a zkratky (`Ctrl+Enter` uložit, `Ctrl+P` náhled PDF, `Alt+1/2/3` přepínání stránek).
- **Správce a zámek Nastavení (PIN)** – průvodce při prvním spuštění vytvoří hlavního správce (zároveň se přidá do seznamu obsluh) a 4–12místný PIN uložený lokálně jako SHA-256 otisk; kdykoliv upravitelné v *Nastavení → Správce a PIN*.
- **Trojjazyčné rozhraní (CS / EN / DE)** – výběr češtiny, angličtiny nebo němčiny z rozbalovací nabídky v horní liště; jazyk se promítne do rozhraní, úvodní splash obrazovky, CSV/PDF výstupů i manuálu.
- **Vzhled a 5 barevných palet** – světlý a tmavý režim + 5 palet (*Nordic Teal*, *Ocelová modrá*, *Precizní indigo*, *Dílenský jantar*, *Lesní smaragd*) v *Nastavení → Vzhled*; aktivní motiv i paleta se projeví už na úvodní načítací obrazovce i v SPC grafu.
- **Historie měření a SPC analýza** – automatický JSON archiv (`Dokumenty/PlanCheck/measurements`, konfigurovatelný v *Nastavení → Záloha*), filtrování podle dílu, výsledku OK/NOK, textu i **rozmezí data (od–do)**, export do **CSV (UTF-8 BOM)** s lokalizovanou desetinnou čárkou a `OK`/`NOK`, zpětné vytvoření PDF i DFQ. Záložka **Analýza** nabízí interaktivní SPC graf s volitelným rozsahem vzorků (`25`/`50`/`100`/`200`/`vše`), statistikami (`X̄`, `s`, `min`, `max`, `R`, `Cp`, `Cpk`), ošetřením nulového rozptylu, exportem **PNG** a vektorovým **SPC PDF protokolem**.
- **Zálohy a aktualizace** – export/import kompletní konfigurace (včetně barevné palety) do JSON; vestavěná kontrola a stahování aktualizací přes GitHub Releases pro Windows instalátor, bezpečnou Windows portable verzi, Linux AppImage i **Flatpak** (SHA-256 ověření a otevření ve správci aplikací).

## Ukázky

| Měření | Nastavení – hlavička dílu |
|:--:|:--:|
| <img src="./docs/screenshots/cs-measure.png" alt="Měření" width="420"> | <img src="./docs/screenshots/cs-settings.png" alt="Nastavení" width="420"> |

| SPC analýza | Tmavý režim |
|:--:|:--:|
| <img src="./docs/screenshots/cs-spc.png" alt="SPC analýza" width="420"> | <img src="./docs/screenshots/cs-dark.png" alt="Tmavý režim" width="420"> |

## Instalace

Hotové balíčky pro Windows a Linux jsou ke stažení v [Releases](https://github.com/Gunbustercz/PlanCheck/releases):

| Soubor | Popis |
|---|---|
| `plancheck-setup-X.Y.Z.exe` | Windows instalátor (doporučeno, podporuje automatické aktualizace) |
| `plancheck-portable-X.Y.Z.zip` | Windows portable verze – rozbalte do nové složky a spusťte |
| `plancheck-linux-X.Y.Z.AppImage` | Linux AppImage – `chmod +x` a spustit (k dispozici je i `.tar.gz`) |
| `plancheck-linux-X.Y.Z.flatpak` | Linux Flatpak – `flatpak install --user plancheck-linux-X.Y.Z.flatpak` |

> Windows instalátor není digitálně podepsán, proto Windows SmartScreen může zobrazit upozornění.

Nová instalace začíná **bez předvyplněných dílů a obsluh**. Při prvním spuštění nabídne průvodce založení hlavního správce a PIN zámku nastavení; díly následně založíte v *Nastavení → Díly*.

## Rychlý start

1. Při prvním spuštění nastavte hlavního správce a případný PIN (lze kdykoliv upravit v **Nastavení → Správce a PIN**).
2. V **Nastavení → Díly** založte díl (případně existující díl zduplikujte), v **Hlavičce** vyplňte údaje a volitelný **vzorový DMC kód**, v **Charakteristikách** nastavte tolerance a cílové Cpk.
3. V **Nastavení → Obsluha** doplňte operátory ve formátu `Příjmení Jméno`.
4. V **Nastavení → Nastavení DFQ / PDF** zvolte cílové složky.
5. Na stránce **Měření** vyberte díl a obsluhu, zadejte sériové číslo a hodnoty, zkontrolujte **Náhled PDF** a klikněte na **Potvrdit výsledky**.

Podrobný návod: [MANUAL.md](./MANUAL.md) · [MANUAL.en.md](./MANUAL.en.md) · [MANUAL.de.md](./MANUAL.de.md).

Příručky pro školení (součást instalace ve složce `docs/`):

- [Obsluha – česky (PDF)](./docs/PlanCheck-skoleni-obsluhy-CS.pdf)
- [Seřizovač a správce – česky (PDF)](./docs/PlanCheck-skoleni-serizovace-a-spravce-CS.pdf)
- [Operator – English (PDF)](./docs/PlanCheck-operator-training-EN.pdf)
- [Setup technician and administrator – English (PDF)](./docs/PlanCheck-setup-admin-training-EN.pdf)

## Vývoj a sestavení

Vyžaduje [Node.js](https://nodejs.org/) 22.12.0 nebo novější (doporučena verze LTS).

```bash
npm install
npm start            # spuštění aplikace bez instalátoru
npm test             # automatická kontrola (unit + regrese + překlady CS/EN/DE)
npm run test:e2e     # E2E test živé Electron aplikace (na Linuxu s xvfb-run -a)
npm run dist:win     # Windows instalátor (složka dist/)
npm run dist:linux   # Linux AppImage + tar.gz
npm run dist:flatpak # Linux Flatpak (flatpak-builder + runtime 25.08)
npm run portable     # portable ZIP (po dist:win)
```

### Struktura projektu

| Soubor | Účel |
|---|---|
| `index.html` / `styles.css` | Uživatelské rozhraní (HTML + oddělené CSS se striktní CSP bez `'unsafe-inline'`) |
| `splash.html` / `splash.css` / `splash.js` | Úvodní načítací obrazovka v aktivním motivu, paletě a jazyku |
| `i18n.js` | Slovníky a překladové funkce (čeština zdrojový jazyk, překlady `EN` a `DE`) |
| `js/` | Logika aplikace rozdělená do modulů: `core`, `boot`, `utils`, `settings-load`, `parts`, `state`, `directory`, `pdf`, `export`, `settings`, `editors`, `updates`, `history`, `docs`, `app` |
| `main.cjs` / `preload.cjs` | Hlavní proces Electronu, izolované vektorové PDF (`printToPDF`), souborové operace, aktualizace (NSIS / Portable / AppImage / Flatpak) |
| `MANUAL.md`, `MANUAL.en.md`, `MANUAL.de.md` | Uživatelský návod (CS / EN / DE) |
| `docs/` | Školicí PDF příručky a screenshoty |
| `tests/` | Automatické kontroly (`app-check.cjs`, `portable-update-check.cjs`, `core-check.cjs`, `regression-check.cjs`, `e2e-electron.cjs`) |

### Přidání jazykových textů

Nový text v rozhraní zapište česky a obalte funkcí `t("…")`; překlady doplňte do objektů `EN` i `DE` v [i18n.js](./i18n.js). Test `npm test` ověřuje 100% pokrytí a paritu klíčů mezi angličtinou a němčinou.

## Podpora a licence

Pokud vám aplikace pomáhá, můžete podpořit vývoj na [Ko-fi](https://ko-fi.com/V1A12C5ZHD).

Aplikace je šířena pod licencí **GNU GPL v3** – úplné znění je v [LICENSE.txt](./LICENSE.txt) a přímo v aplikaci v okně *O aplikaci*.

---

# 🇬🇧 English

PlanCheck is an offline desktop application (Electron) for shop-floor measurement entry (**roughness, distance, diameter, radius, angle, attribute OK/NOK, and custom numeric types**), automatic evaluation against two-sided and one-sided tolerances, **SPC** capability analysis, and automated generation of **Q-DAS DFQ files** and **vector PDF reports**.

## Key features

- **Fast measurement entry with operator safeguards** – select a part and operator (`Surname First Name`), enter the serial number and measured values with instant **OK / NOK** feedback and a live progress badge (`Filled X / Y`). Before saving, the app prompts for confirmation on out-of-tolerance (**NOK**) values and **duplicate serial numbers** already present in history. Enter jumps to the next characteristic.
- **Part & characteristic management** – create a clean part or **duplicate** an existing one, automatic first-issue and last-changed dates, arbitrary number of characteristics, **reordering** (`↑`/`↓`), two-sided and **one-sided tolerances** (`≤ upper` or `≥ lower`), optional nominal value, and configurable **target Cpk** (`1`, `1.33`, `1.67`).
- **DFQ export (Q-DAS)** – customizable K-field mapping, K2009 per characteristic type, filename template, destination folder and optional subfolder; **re-export DFQ** directly from any archived measurement in History.
- **Vector PDF reports & context-aware preview** – crisp searchable vector PDF with logo, **overall OK/NOK verdict badge**, nominal, measured quantity, and localized decimals. **PDF preview** dynamically renders the active measurement report on Measurement or the archived report / **SPC report** on History.
- **Optional outputs** – DFQ and PDF generation can be toggled independently; measurements are always archived locally to History.
- **Touch mode, Master DMC barcode scanner & shortcuts** – compact header and contextual numeric keypad for touchscreens, USB barcode/DMC scanner mode with automatic part recognition against a **Master DMC sample** (prefix, suffix, middle, and `*`/`?` wildcards), automatic per-part draft recovery, and keyboard shortcuts (`Ctrl+Enter`, `Ctrl+P`, `Alt+1/2/3`).
- **Administrator & Settings PIN lock** – first-run wizard sets up the main administrator (also added to operators) and an optional 4–12 digit PIN stored locally as a SHA-256 hash; manageable anytime under *Settings → Admin & PIN*.
- **Trilingual UI (CS / EN / DE)** – switch between Czech, English, and German from the top-bar dropdown; applies to UI, startup splash screen, CSV/PDF outputs, and built-in manual.
- **Appearance & 5 color palettes** – Light and Dark modes plus 5 palettes (*Nordic Teal*, *Steel Blue*, *Precision Indigo*, *Workshop Amber*, *Forest Emerald*) in *Settings → Appearance*, synchronized with the startup splash screen and SPC trend chart.
- **Measurement history & SPC analysis** – local JSON archive (`Documents/PlanCheck/measurements`, customizable in *Settings → Backup*), filtering by part, OK/NOK, search query, and **date range (from–to)**, localized **CSV (UTF-8 BOM)** export with proper decimal separator and `OK`/`NOK` attribute values, plus PDF and DFQ re-export. **Analysis** provides an interactive SPC chart with selectable sample window (`25`/`50`/`100`/`200`/`all`), statistics (`X̄`, `s`, `min`, `max`, `R`, `Cp`, `Cpk`), zero-variance handling, **PNG** export, and vector **SPC PDF reports**.
- **Backups & updates** – JSON backup/restore of full configuration (including color palette); built-in GitHub Releases updates for Windows NSIS installer, safe Windows portable edition, Linux AppImage, and **Flatpak** (SHA-256 verified bundle opened directly in GNOME Software / Discover).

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
| `plancheck-setup-X.Y.Z.exe` | Windows installer (recommended, supports automatic updates) |
| `plancheck-portable-X.Y.Z.zip` | Windows portable edition – unpack into a new folder and run |
| `plancheck-linux-X.Y.Z.AppImage` | Linux AppImage – `chmod +x` and run (`.tar.gz` archive also provided) |
| `plancheck-linux-X.Y.Z.flatpak` | Linux Flatpak – `flatpak install --user plancheck-linux-X.Y.Z.flatpak` |

> The Windows installer is not code-signed yet, so Windows SmartScreen may show a warning.

A fresh installation starts **without pre-filled parts or operators**. On first launch, a setup wizard lets you create the main administrator and PIN lock; then create your parts in *Settings → Parts*.

## Quick start

1. Set up the main administrator and optional PIN on first launch (editable anytime in **Settings → Admin & PIN**).
2. In **Settings → Parts**, create a part (or duplicate an existing one), fill in **Header** details and an optional **Master DMC sample**, and configure tolerances and target Cpk in **Characteristics**.
3. Add operators in **Settings → Operator** (`Surname First Name`).
4. Choose destination folders in **Settings → DFQ settings / PDF settings**.
5. On **Measurement**, select the part and operator, enter the serial number and values, check **PDF preview**, and click **Confirm results**.

Full user guide: [MANUAL.en.md](./MANUAL.en.md) · [MANUAL.md](./MANUAL.md) · [MANUAL.de.md](./MANUAL.de.md).

Training guides (bundled in `docs/`):

- [Operator – English (PDF)](./docs/PlanCheck-operator-training-EN.pdf)
- [Setup technician and administrator – English (PDF)](./docs/PlanCheck-setup-admin-training-EN.pdf)

## Development and build

Requires [Node.js](https://nodejs.org/) 22.12.0 or later (LTS recommended).

```bash
npm install
npm start            # run the app without an installer
npm test             # automated checks (unit + regression + CS/EN/DE i18n)
npm run test:e2e     # live Electron E2E test (on Linux with xvfb-run -a)
npm run dist:win     # Windows installer (dist/ folder)
npm run dist:linux   # Linux AppImage + tar.gz
npm run dist:flatpak # Linux Flatpak (flatpak-builder + runtime 25.08)
npm run portable     # portable ZIP (after dist:win)
```

### Project structure

| File | Purpose |
|---|---|
| `index.html` / `styles.css` | User interface (HTML + external CSS with strict CSP without `'unsafe-inline'`) |
| `splash.html` / `splash.css` / `splash.js` | Startup splash screen synced to active theme, palette, and language |
| `i18n.js` | Dictionaries and translation helpers (Czech source, `EN` and `DE` dictionaries) |
| `js/` | Application modules: `core`, `boot`, `utils`, `settings-load`, `parts`, `state`, `directory`, `pdf`, `export`, `settings`, `editors`, `updates`, `history`, `docs`, `app` |
| `main.cjs` / `preload.cjs` | Electron main process, isolated vector PDF (`printToPDF`), file I/O, updates (NSIS / Portable / AppImage / Flatpak) |
| `MANUAL.md`, `MANUAL.en.md`, `MANUAL.de.md` | User guide (CS / EN / DE) |
| `docs/` | Training PDF guides and screenshots |
| `tests/` | Automated test suites (`app-check.cjs`, `portable-update-check.cjs`, `core-check.cjs`, `regression-check.cjs`, `e2e-electron.cjs`) |

### Adding UI texts

Write new UI text in Czech and wrap it in `t("…")`; add translations to both `EN` and `DE` in [i18n.js](./i18n.js). `npm test` verifies 100% coverage and EN↔DE key parity.

## Support and license

If the app helps you, you can support development on [Ko-fi](https://ko-fi.com/V1A12C5ZHD).

Distributed under **GNU GPL v3** – see [LICENSE.txt](./LICENSE.txt) or *About* inside the application.
