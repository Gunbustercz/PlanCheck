# User Guide – PlanCheck

Version 2.5.0

## 1. What the application is for

The application is used to enter product data and measurements, check measured values against configured tolerances, and create a DFQ file and a PDF report. It also supports direct OK/NOK selection and custom numeric characteristic types.

A new installation starts without any pre-filled parts or operators. Before measuring, create a part, set its header and characteristics, and add at least one operator.

## 2. Regular measurement

1. On the **Measurement** page, select the product name.
2. Select the **Operator** and enter the **Serial number**.
3. Fill in every item in the **Measured values** section. For a numeric value the application shows whether it is within tolerance (**OK**) or outside it (**NOK**). For **Dimension OK / NOK**, select the inspection result directly.
   After entering a numeric value you can move to the next measured characteristic with the **Enter** key. Pressing Enter on the last numeric characteristic does not confirm the results automatically.
   The OK or NOK status is shown directly as a colored label below the value.
4. Click **PDF preview** to check the report. The preview updates according to the current details and values.
5. Click **Confirm results** to create and save the output files. A value outside tolerance is marked NOK, but it does not by itself prevent the files from being created.

The **Clear form** button clears the serial number and all measured values. The selected product and operator stay unchanged. Use it, for example, before entering the next piece.

On the measurement page, **Touch mode** enlarges fields and buttons and displays characteristics in one column. Press it again to return to the standard layout without losing the current measurement. The choice is saved on this device and is not included in settings backups.

## 3. Where the files are saved

In **Settings**, select the target folders in **DFQ settings** and **PDF settings**:

1. In **DFQ settings**, click **Select or change DFQ folder** and confirm the target folder.
2. To save in a subfolder, enter its name in **Custom DFQ subfolder** and click **Save subfolder**. Enter a single name, not a full path; the subfolder is created when saving if needed. Saving an empty field means files go directly into the selected folder.
3. In **PDF settings**, select the report folder separately.

In the desktop application, the **Default DFQ output folder** field and **Save default path** button change where the folder selection dialog starts; they do not change the already selected target. To change the actual destination, use **Select or change DFQ folder**. If the default path is unavailable, the dialog opens in Documents; when using a browser, the browser chooses the starting location.

If no target folder is selected, the application offers the file for download the usual way. The selection of target folders is stored in the application's user data and is not part of the settings backup.

Generation of the output files can be disabled individually with the **Generate a DFQ file when confirming a measurement** switch in **DFQ settings** and the **Generate a PDF report when confirming a measurement** switch in **PDF settings**. When disabled, the respective file is neither created nor saved and the measurement is only evaluated.

## 4. Application settings

Open the settings with the **Settings** button. They are intended for managing lists and parameters used during export.

- **Parts:** click **Create new part** and enter its name. If you are already editing another part, the new one takes over its characteristics; when you create the first part, you start with an empty header and characteristic list.
- **Header:** fill in the product details that should appear in the output files and the report.
- **Characteristics:** set the number, name and type of each item. For numeric types, also set the unit and tolerance limits; the lower limit must not be higher than the upper limit. **Dimension OK / NOK** instead requires selecting the inspection result.
- **Operator:** manage the shared list of names available when measuring.
- **DFQ settings:** under **DFQ field mappings**, edit fields shared by all types on the **Shared header** tab. On **By characteristic type**, select a type and edit its characteristic and result fields. Here you also configure K2009, the name template and DFQ destination. Save changes to all tabs and types with **Save DFQ settings and file name**. Mappings are initially copied from older settings and can then be edited independently.

  Click the relevant heading to open the variable reference, DFQ file name and folder, or K2009 values. The mapping list scrolls. Use the arrows beside K fields to change their order, then save the settings. In the export, K0100 is always first, measured values follow characteristic fields and precede additional result data. The order is included in backups.

  **K2004/{i}** is configured separately for each type: numeric types use 0 and the attribute type uses 1. The characteristic number is written to K2001 and the numeric unit to K2142.

  Use **Add custom characteristic type** to add a numeric type. Its mapping is copied from the current Roughness mapping and can then be edited and saved separately. An unused custom type can be removed. Restoring defaults resets mappings for all types but retains custom types and their K2009 values.

  For **Dimension OK / NOK**, each individual part is exported with `K0020/{i} 1000` and the error count in `K0021/{i}`: **0 for OK**, **1 for NOK**. The default subgroup size is 1, with moving type and individual storage (`K8500=1`, `K8501=1`, `K8503=2`); the distribution is binomial (`K2011=100`). K2009 is initially empty and editable. The default mapping does not export a nominal value or limits for the attribute. Verify the settings and resulting files in your qs-STAT before use.

  For numeric types, `K2111/{i}` contains the upper limit and `K2121/{i}` is `1` for an ordinary limit. When older settings and backups are converted, an empty K2121 becomes `1` for numeric types with an upper limit mapping; non-empty custom values and the attribute type are preserved. Review and save the mapping and verify a new export in qs-STAT.

  A backup includes the shared header, per-type mappings and K2009 values. Older settings and backups are converted for Q-DAS: characteristic type, attribute values and subgroup, and the default characteristic-number and unit mappings change; other custom fields are retained. Keep the original backup and review the converted settings. New version 4 backups cannot be imported into older application versions.
- **PDF settings:** edit the main title and subtitle of the report header, the PDF name template and the target folder. The header is shown above the part details; the results table includes the characteristic class. You can check changes in the PDF preview.
- **Backup:** select the folder where backups are saved, or use the default folder next to the application's executable file.

Configuration changes must be saved with the corresponding button in that section. An unfinished measurement is automatically saved as a per-part draft and restored when returning to the part or reopening the app (clear it by confirming the measurement or clicking **Clear form**).

For faster shop-floor workflows you can enable **Barcode scanner mode** (a USB scanner sends `PART_CODE|SERIAL` + Enter and automatically prepares the form for the next piece after saving) and use keyboard shortcuts: `Ctrl+Enter` save measurement, `Ctrl+P` PDF preview, `Alt+1` / `Alt+2` / `Alt+3` switch between Measurement, History, and Settings.

Under **Settings → Backup → Settings lock (PIN)** you can configure an optional 4–12 digit PIN (stored locally as a SHA-256 hash) to protect Settings against accidental operator changes.

Before removing a part, characteristic, operator or DFQ field, the application shows a confirmation prompt. After deletion, an **Undo** button is available for a few seconds and restores the original item.

After saving, the result is shown next to the button and also as a short confirmation at the top of the settings. This applies to the header, characteristics, the operator list and other settings.

The settings are divided into two groups of tabs:

- **Part data:** Parts, Header, Characteristics.
- **System / Export:** Operator, DFQ settings, PDF settings, Backup.

## 4.1 Dark mode

Turn dark mode on and off with the button on the right side of the top bar. The choice is saved and stays active the next time the application starts. In dark mode, texts, input fields, tables and statuses are adjusted for higher contrast.

## 4.2 Application information

In addition to the regular functions, the top bar offers:

- **About:** application name, version, author and purpose, GNU GPL v3 license, links to the bundled training PDF guides (CS/EN) and update check.
- **Support development on Ko-fi:** opens the support page in the browser.
- **Manual:** this guide opened directly in the application.

## 4.3 Application language

The application is bilingual – Czech and English. Switch the language with the globe button (**EN** / **CS**) on the right side of the top bar. The choice is saved and also applies the next time the application starts. The switch affects the whole application, including windows, messages, this manual and the generated PDF report. A measurement in progress is preserved when switching, but unsaved changes in the settings are not. Part names, operators and other data you enter are not translated.

## 4.4 Measurement history and analysis

Every confirmed measurement is automatically saved to the measurement archive and shown on the **History** page — searchable measurement list with OK/NOK filters, measurement detail and analysis. You can export the filtered list to **CSV (UTF-8 BOM)** for Excel with one click. From the measurement detail you can directly **create a vector PDF report** (*Create PDF report* button) or delete the measurement. In the analysis chart, measured values are drawn over time with the tolerance band, nominal value, limits, and SPC statistics (`s`, `Cp`, `Cpk`); you can save the chart as **PNG** or export a summary **SPC PDF report**.

## 4.5 Measurement archive location

Every confirmed measurement is automatically saved as a JSON file into the measurement archive. By default the archive is stored in the **Documents/PlanCheck/measurements** folder of the user who installed the application (the application folder, e.g. Program Files, is not writable). You can choose a custom archive folder in **Settings → Backup → Measurement archive folder (History)**; restore the default location with the **Use default folder** button. In a browser without Electron, measurements are stored locally in the browser's storage.

## 5. Backup and restore

In the **Backup** section, click **Download backup** and store the created JSON file safely. The backup contains the parts, headers, characteristics, tolerances, operators, the DFQ configuration, the PDF header, name templates, the application theme, the default DFQ folder and the DFQ/PDF generation switches. It does not contain created DFQ/PDF files or the selected target folders; set those again after importing.

The default backup folder is **Documents/PlanCheck/backups** (or the application executable folder in the portable edition). You can change it with the **Select backup folder** button and restore the default with **Use application folder**.

To restore, use **Import backup**. Before importing, check that you are selecting the correct file; a full backup replaces the corresponding saved settings. After importing, select the target folders again.

## 6. Updating the application

Before updating, complete the measurement and create a backup outside the application folder. Back up the generated DFQ and PDF files separately as well.

### Portable versions 0.9.5 and older

**Do not use their built-in updater:** it can delete files, including backups.

1. Back up your data outside the application folder.
2. Download the latest `plancheck-portable-X.Y.Z.zip` from [PlanCheck releases](https://github.com/Gunbustercz/PlanCheck/releases) and unpack it into a new folder.
3. Run the application from the new folder; transfer any required files from the old folder only after checking the backup.

### Portable versions 0.9.6 and later

Open **About** and click **Check for updates**. If a newer version with a safe portable package is available, confirm the download and restart. A download progress bar is shown while the package is being downloaded. Unsaved data will be lost when the application closes. The updater verifies the package and needs enough space for a copy of the entire application folder. On failure it attempts to restore the previous version; after the new version confirms startup it removes the old copy. Do not ignore error messages; follow their instructions or update manually if needed. Continue keeping separate backups.

### Installed version and Flatpak

On Windows, AppImage, and Flatpak, open **About → Check for updates** and confirm the download when a newer version is available. A window with a download progress bar is shown. On Windows and AppImage, you can install and restart directly; on Flatpak, the SHA-256 verified `.flatpak` bundle is saved to `Documents/PlanCheck/updates` and clicking **Open update** opens it directly in your software center (GNOME Software / Discover). Standalone bundles are also available in [Releases](https://github.com/Gunbustercz/PlanCheck/releases).

## 7. License

The application is distributed under the GNU GPL version 3 license. The full license text is available directly in the application under **About → GNU GPL v3 License**.

## 8. Practical notice

Before first use, verify the part headers, characteristics, limits and DFQ mapping against the valid inspection plan and the requirements of the downstream system. The application helps with record keeping and file creation; it does not replace the approved work procedure for measurement or the rules for product release. For an NOK result or uncertainty, follow the approved work procedure.
