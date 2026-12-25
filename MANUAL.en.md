# User Guide – PlanCheck

Version 3.1.1

## 1. What the application is for

PlanCheck is an offline desktop application for entering product data and measurements, checking measured values against two-sided and one-sided tolerances, performing **SPC** process capability analysis, and generating **Q-DAS DFQ files** and **vector PDF reports**. It also supports direct **OK / NOK** attribute inspection and custom numeric characteristic types.

A fresh installation starts without pre-filled parts or operators. On first launch, a setup wizard lets you create the **main administrator** (automatically added to the operator list) together with a **4–12 digit Settings PIN lock** (or skip the wizard). Before measuring, create at least one part, configure its header and characteristics, and review the operator list.

## 2. Regular measurement

1. On the **Measurement** page, select the product (or let barcode scanner mode switch it automatically).
2. Select the **Operator** (`Surname First Name`) and enter the **Serial number**.
3. Fill in every item under **Measured values**. For numeric values, the app immediately displays **✓ OK** or **✕ NOK** along with a live progress badge in the bottom bar (**Filled X / Y**). For **Dimension OK / NOK**, pick the result directly.
   Press **Enter** to jump to the next characteristic. Pressing Enter on the last characteristic focuses **Confirm results** without auto-submitting.
4. Click **PDF preview** (or `Ctrl+P`) to inspect the report, including the **overall OK / NOK verdict**, nominal values, measured quantities, and tolerances.
5. Click **Confirm results** (or `Ctrl+Enter`) to archive the measurement in History and generate the enabled output files (DFQ / PDF). If any value is **NOK**, or if the same **serial number** already exists in History for this part, the app asks for confirmation before saving. After saving, the form clears automatically for the next piece.

**Clear form** resets the serial number and measured values while keeping the selected part and operator.

### Touch mode & barcode scanner mode

- **Touch mode:** compacts the top header to maximize workspace on shop-floor touchscreens, enlarges controls, and opens a contextual numeric keypad when tapping a numeric field (including `±`, localized decimal separator, and **↑ Back / ↓ Next** navigation). Saved locally per device.
- **Barcode scanner mode:** accepts combined `PART_CODE|SERIAL` scans or standard DMC/barcodes matched against each part's **Master DMC sample** (prefix, suffix, middle, and optional `*` / `?` wildcards). Matching parts switch automatically, while manual switching remains available at any time without losing the scanned code.

## 3. Where files are saved

Configure destination folders under **Settings → DFQ settings** and **Settings → PDF settings**:

1. In **DFQ settings**, click **Select or change DFQ folder** and confirm the target folder.
2. Optionally specify a **Custom DFQ subfolder** in **DFQ settings** to store DFQ files inside a shared subfolder. Enter a single folder name, not a full path; leave blank to save directly into the target folder.
3. In **PDF settings**, select the folder for PDF reports independently.

If no target folder is selected, the app prompts to save/download the file normally. Target folder selections are stored locally and are not included in JSON backups.

DFQ and PDF file generation can each be toggled independently with **Generate a DFQ file when confirming a measurement** and **Generate a PDF report when confirming a measurement**. When disabled, the measurement is still evaluated and archived in History.

## 4. Application settings

Settings are organized into two tab groups:

- **Part data:** *Parts*, *Header*, *Characteristics*.
- **System / Export:** *Operator*, *DFQ settings*, *PDF settings*, *Appearance*, *Admin & PIN*, *Backup*.

Section overview:

- **Parts:** click **Create new part** for a clean empty part, or **Duplicate** on any existing part to clone its header and characteristics for a new variant.
- **Header:** product and machine metadata exported to DFQ and PDF, and an optional **Master DMC sample** for scanner recognition. **First issue date** and **Change date** are set and updated automatically when the part is created or modified.
- **Characteristics:** number, name, measured quantity, type, class, unit, **lower and upper tolerance limits**, optional nominal value, and **target Cpk** (`1`, `1.33`, `1.67`; default `1.33`). For **one-sided tolerances** (e.g., roughness `Ra ≤ 1.6 µm` or minimum wall thickness `≥ 10 mm`), leave either the lower or upper limit blank. Reorder characteristics with **↑** / **↓**. **Dimension OK / NOK** requires direct OK/NOK selection.
- **Operator:** shared operator list using `Surname First Name` format (e.g. `Smith John`). Changes save immediately.
- **DFQ settings:** shared header and per-type K-field mappings, `K2009` values, filename template, and output folder. For **Dimension OK / NOK**, exports `K0020/{i} 1000` and error count in `K0021/{i}` (**0 for OK**, **1 for NOK**) with default subgroup `K8500=1`, `K8501=1`, `K8503=2`, `K2011=100`. Use the arrow buttons to reorder K fields and click **Save DFQ settings and file name**.
- **PDF settings:** report header title and subtitle, PDF filename template, output folder, and live preview.
- **Appearance:** choose from **5 color palettes** (*Nordic Teal*, *Steel Blue*, *Precision Indigo*, *Workshop Amber*, *Forest Emerald*) and Light / Dark mode. Active theme, palette, and language also apply to the startup splash screen and SPC chart.
- **Admin & PIN:** main administrator name and optional 4–12 digit PIN (stored locally as a SHA-256 hash) to lock Settings against unintended changes.
- **Backup:** export/import complete configuration as JSON, and configure custom folders for backups and the measurement archive (History).

Unfinished measurements are automatically saved as per-part drafts and restored when switching back or restarting. Deleting a part, characteristic, operator, or DFQ field asks for confirmation and provides a temporary **Undo** action.

Keyboard shortcuts: `Ctrl+Enter` confirm results, `Ctrl+P` PDF preview, `Alt+1` / `Alt+2` / `Alt+3` switch between Measurement, History, and Settings.

## 4.1 Application language

PlanCheck supports **Czech (CS)**, **English (EN)**, and **German (DE)**. Pick a language from the dropdown menu in the top-right bar (supports keyboard arrow navigation). The selected language applies across the UI, startup splash screen, CSV/PDF exports, and this manual.

## 4.2 Measurement history & SPC analysis

Every confirmed measurement is archived automatically as JSON (`Documents/PlanCheck/measurements` or a custom folder in *Settings → Backup*) and displayed on the **History** page:

- **Measurement list:** filter by part, OK/NOK result, search text (serial number, operator, part), and **date range (Date from – Date to)**, view the live pass-rate summary bar, and export filtered measurements to **CSV (UTF-8 BOM)** with localized decimals and `OK`/`NOK` attribute values.
- **Measurement detail:** table with two-sided and one-sided tolerances, **Create PDF report**, **Re-export DFQ**, and **Delete from history**.
- **Analysis (SPC):** interactive trend chart with tolerance band, USL/LSL limits, nominal, and mean `X̄`, selectable **sample range** (`Latest 25 / 50 / 100 / 200 / All measurements`), `Cp` / `Cpk` capability rating against the configured target Cpk (including zero-variance `s = 0` handling), **PNG** chart export, and vector **SPC PDF report**. Clicking **PDF preview** in the top bar renders a 1:1 preview of the SPC report.

## 5. Backup and restore

In **Settings → Backup**, click **Download backup** to save a JSON file containing parts, headers (including Master DMC), characteristics, tolerances, operators, DFQ configuration, PDF header, filename templates, Light/Dark theme, color palette, default DFQ folder, and DFQ/PDF switches. Output files, selected target folders, and the local PIN are excluded.

## 6. Updating the application

Finish any active measurement and back up your configuration outside the application folder before updating.

- **Windows installer & Linux AppImage:** open **About → Check for updates**, confirm download (progress is shown), and restart to install.
- **Windows Portable:** **About → Check for updates** downloads and SHA-256 verifies the safe portable package, preserves user data, and rolls back automatically on failure.
- **Linux Flatpak:** **About → Check for updates** downloads and SHA-256 verifies the `.flatpak` bundle into `Documents/PlanCheck/updates`; click **Open update** to launch it directly in your software center (GNOME Software / Discover).

## 7. License and support

Distributed under **GNU GPL v3** (full text in **About → GNU GPL v3 License**). Links to the **GitHub** project repository and **Ko-fi** support page are also available in *About*.

## 8. Practical notice

Before production use, verify part headers, characteristics, tolerances, and DFQ field mappings against the valid inspection plan and downstream Q-DAS / qs-STAT requirements. PlanCheck assists with record keeping and file generation; it does not replace approved measurement procedures or product release rules.
