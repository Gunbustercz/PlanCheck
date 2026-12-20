"use strict";

    const settingsPage = document.querySelector("#settings-page");
    const historyPage = document.querySelector("#history-page");
    const pdfPreviewUrls = new WeakMap();
    let pdfPreviewRefreshTimer = null;
    let lastAutoSwitchedDmcSerial = "";
    const STORAGE_KEY = "schlote-dfq-settings-v5";
    const DFQ_SHARED_SETTINGS_STORAGE_KEY = "plancheck-dfq-settings-v6";
    const DFQ_TYPE_SETTINGS_STORAGE_KEY = "plancheck-dfq-type-settings-v1";
    const DFQ_PROFILE_VERSION_STORAGE_KEY = "plancheck-dfq-profile-version";
    const FILENAME_TEMPLATE_STORAGE_KEY = "schlote-dfq-filename-template-v1";
    const PDF_FILENAME_TEMPLATE_STORAGE_KEY = "schlote-pdf-filename-template-v1";
    const PDF_HEADER_TITLE_STORAGE_KEY = "schlote-pdf-header-title-v1";
    const PDF_HEADER_SUBTITLE_STORAGE_KEY = "schlote-pdf-header-subtitle-v1";
    const DFQ_PARENT_PATH_STORAGE_KEY = "schlote-dfq-parent-path-v1";
    const DFQ_SUBFOLDER_NAME_STORAGE_KEY = "schlote-dfq-subfolder-name-v1";
    const LEGACY_DFQ_USE_FG4_SUBFOLDER_STORAGE_KEY = "schlote-dfq-use-fg4-subfolder-v1";
    const PARTS_STORAGE_KEY = "schlote-dfq-parts-v1";
    const OPERATORS_STORAGE_KEY = "schlote-dfq-operators-v1";
    const CHARACTERISTIC_TYPE_K2009_STORAGE_KEY = "schlote-dfq-characteristic-type-k2009-v1";
    const GENERATE_DFQ_STORAGE_KEY = "plancheck-generate-dfq-v1";
    const GENERATE_PDF_STORAGE_KEY = "plancheck-generate-pdf-v1";
    const MEASUREMENT_ARCHIVE_STORAGE_KEY = "plancheck-measurements-archive-v1";
    const LEGACY_STORAGE_KEYS = ["schlote-dfq-settings-v4", "schlote-dfq-settings-v3", "schlote-dfq-settings-v2", "schlote-dfq-settings-v1"];
    const DIRECTORY_DB_NAME = "schlote-dfq-storage";
    const DIRECTORY_STORE_NAME = "settings";
    const DIRECTORY_HANDLE_KEY = "target-parent-directory";
    const LEGACY_DIRECTORY_HANDLE_KEY = "target-directory";
    const PDF_DIRECTORY_HANDLE_KEY = "pdf-target-directory";
    const defaultOperators = [];
    const BINARY_CHARACTERISTIC_TYPE = "Rozměr OK / NOK";
    const DEFAULT_CPK_TARGET = "1.33";
    const CPK_TARGET_OPTIONS = ["1", "1.33", "1.67"];
    function normalizeCpkTarget(value) {
      const normalized = String(value ?? "").trim().replace(",", ".");
      if (normalized === "1" || normalized === "1.0" || normalized === "1.00") return "1";
      if (normalized === "1.67") return "1.67";
      if (normalized === "1.33") return "1.33";
      return DEFAULT_CPK_TARGET;
    }
    const defaultCharacteristicTypeK2009 = {
      Drsnost: "150",
      Vzdálenost: "200",
      "Průměr": "202",
      "Rádius": "201",
      "Úhel": "203",
      [BINARY_CHARACTERISTIC_TYPE]: ""
    };
    const builtinCharacteristicTypes = Object.keys(defaultCharacteristicTypeK2009);
    const DEFAULT_FILENAME_TEMPLATE = "{{partName}}_{{timestamp}}";
    const DEFAULT_PDF_FILENAME_TEMPLATE = "{{partName}}_{{timestamp}}";
    const DEFAULT_PDF_HEADER_TITLE = "Protokol měření";
    const DEFAULT_PDF_HEADER_SUBTITLE = "Měření drsnosti";
    const PDF_HEADER_TITLE_MAX_LENGTH = 80;
    const PDF_HEADER_SUBTITLE_MAX_LENGTH = 120;
    // Výchozí texty se ukládají česky a podle jazyka se zobrazují přeloženě; vlastní uživatelské texty se nepřekládají.
    const storedHeaderText = (value) => [DEFAULT_PDF_HEADER_TITLE, DEFAULT_PDF_HEADER_SUBTITLE].find((text) => t(text) === value) ?? value;
    const displayPdfHeaderText = (value) => (value === DEFAULT_PDF_HEADER_TITLE || value === DEFAULT_PDF_HEADER_SUBTITLE) ? t(value) : value;
    const DEFAULT_DFQ_PARENT_PATH = "D:\\zetraler_upload_in";
    const FILENAME_TEMPLATE_VARIABLES = new Set([
      "partName", "program", "operator", "serialNumber", "reportNumber", "machineNumber", "timestamp"
    ]);

    const headerFields = [
      ["partName", t("Název dílu pro DFQ")],
      ["articleNumber", t("Číslo výrobku")],
      ["drawingNumber", t("Číslo výkresu")],
      ["drawingRevision", t("Revize výkresu")],
      ["drawingStatus", t("Stav výkresu")],
      ["operationSequence", t("Výrobní skupina")],
      ["firstIssueDate", t("Datum 1. vydání")],
      ["changeDate", t("Datum změny")],
      ["revisionStatus", t("Revizní stav")],
      ["reportNumber", t("Číslo protokolu")],
      ["machineNumber", t("Číslo stroje")],
      ["machineName", t("Označení stroje")],
      ["program", t("Měřicí program")],
      ["operator", t("Výchozí obsluha")]
    ];

    const defaultSettings = [
      ["K0100", "{{characteristicCount}}", "header"],
      ["K1001", "{{articleNumber}}", "header"],
      ["K1002", "{{partName}}", "header"],
      ["K1004", "{{revisionStatus}}", "header"],
      ["K1041", "{{drawingNumber}}", "header"],
      ["K1042", "{{drawingRevision}}", "header"],
      ["K1081", "", "header"],
      ["K1086", "", "header"],
      ["K1101", "", "header"],
      ["K1102", "{{operationSequence}}", "header"],
      ["K1201", "{{machineNumber}}", "header"],
      ["K1202", "{{machineName}}", "header"],
      ["K1203", "Ruční měření", "header"],
      ["K1303", "", "header"],
      ["K1900", "", "header"],
      ["K2005/0", "3", "header"],
      ["K2007/0", "", "header"],
      ["K2011/0", "", "header"],
      ["K2013/0", "0.001", "header"],
      ["K2022/0", "3", "header"],
      ["K2301/0", "", "header"],
      ["K2302/0", "", "header"],
      ["K2303/0", "", "header"],
      ["K2306/0", "", "header"],
      ["K2342/0", "{{program}}", "header"],
      ["K2343/0", "{{timestamp}}", "header"],
      ["K2344/0", "{{operator}}", "header"],
      ["K2401/0", "{{reportNumber}}", "header"],
      ["K2402/0", "{{machineName}}", "header"],
      ["K2406/0", "Carl Zeiss", "header"],
      ["K8500/0", "3", "header"],
      ["K2001/{i}", "{{characteristicNumber}}", "characteristic"],
      ["K2002/{i}", "{{characteristicNumber}} {{characteristicName}}", "characteristic"],
      ["K2003/{i}", "{{measuredQuantity}}", "characteristic"],
      ["K2004/{i}", "0", "characteristic"],
      ["K2005/{i}", "", "characteristic"],
      ["K2008/{i}", "", "characteristic"],
      ["K2009/{i}", "{{characteristicTypeK2009}}", "characteristic"],
      ["K2030/{i}", "", "characteristic"],
      ["K2031/{i}", "", "characteristic"],
      ["K2100/{i}", "{{characteristicNominal}}", "characteristic"],
      ["K2101/{i}", "{{characteristicNominal}}", "characteristic"],
      ["K2110/{i}", "{{characteristicLowerLimit}}", "characteristic"],
      ["K2111/{i}", "{{characteristicUpperLimit}}", "characteristic"],
      ["K2112/{i}", "{{characteristicLowerDeviation}}", "characteristic"],
      ["K2113/{i}", "{{characteristicUpperDeviation}}", "characteristic"],
      ["K2120/{i}", "1", "characteristic"],
      ["K2121/{i}", "1", "characteristic"],
      ["K2130/{i}", "", "characteristic"],
      ["K2131/{i}", "", "characteristic"],
      ["K2142/{i}", "{{unit}}", "characteristic"],
      ["K2151/{i}", "", "characteristic"],
      ["K0001/{i}", "{{measurementValue}}", "result"],
      ["K0004/{i}", "{{timestamp}}", "result"],
      ["K0010/{i}", "", "result"],
      ["K0012/{i}", "", "result"],
      ["K0014/{i}", "{{serialNumber}}", "result"]
    ].map(([code, value, group]) => ({ code, value, group }));

    function migrateCharacteristicToleranceSettings(settings) {
      const requiredValues = new Map([
        ["K2100/{i}", "{{characteristicNominal}}"],
        ["K2101/{i}", "{{characteristicNominal}}"],
        ["K2110/{i}", "{{characteristicLowerLimit}}"],
        ["K2111/{i}", "{{characteristicUpperLimit}}"],
        ["K2112/{i}", "{{characteristicLowerDeviation}}"],
        ["K2113/{i}", "{{characteristicUpperDeviation}}"]
      ]);
      let migrated = false;
      const presentCodes = new Set();
      for (const setting of settings) {
        if (setting.group !== "characteristic" || !requiredValues.has(setting.code)) {
          continue;
        }
        presentCodes.add(setting.code);
        const value = requiredValues.get(setting.code);
        if (setting.value !== value) {
          setting.value = value;
          migrated = true;
        }
      }
      if (!presentCodes.has("K2111/{i}")) {
        settings.push({ code: "K2111/{i}", value: requiredValues.get("K2111/{i}"), group: "characteristic" });
        migrated = true;
      }
      return migrated;
    }

    function migrateCharacteristicUnitSettings(settings) {
      let migrated = false;
      const hasUnit = settings.some((setting) => setting.code === "K2142/{i}" && setting.group === "characteristic");
      const retainedSettings = [];
      for (const setting of settings) {
        if (setting.code === "K2141/{i}" && setting.group === "characteristic" && setting.value === "{{unit}}") {
          if (!hasUnit && !retainedSettings.some((item) => item.code === "K2142/{i}" && item.group === "characteristic")) {
            retainedSettings.push({ ...setting, code: "K2142/{i}" });
          }
          migrated = true;
          continue;
        }
        retainedSettings.push(setting);
      }
      if (migrated) {
        settings.splice(0, settings.length, ...retainedSettings);
      }
      return migrated;
    }

    const characteristicFields = [
      ["number", t("Číslo charakteristiky")],
      ["name", t("Název / popis (společný pro DFQ i PDF)")],
      ["measuredQuantity", t("Měřená veličina")],
      ["characteristicType", t("Typ charakteristiky")],
      ["class", t("Třída")],
      ["unit", t("Jednotka")],
      ["lowerLimit", t("Dolní toleranční mez")],
      ["upperLimit", t("Horní toleranční mez")],
      ["nominalValue", t("Nominální hodnota")]
    ];

    const placeholderGroups = [
      {
        title: t("Díl a zkušební plán"),
        variables: [
          ["reportNumber", t("Hlavička vybraného dílu → Číslo protokolu")],
          ["partName", t("Hlavička vybraného dílu → Název dílu pro DFQ")],
          ["variantName", t("Označení vybraného dílu")],
          ["articleNumber", t("Hlavička vybraného dílu → Číslo výrobku")],
          ["drawingNumber", t("Hlavička vybraného dílu → Číslo výkresu")],
          ["drawingRevision", t("Hlavička vybraného dílu → Revize výkresu")],
          ["drawingStatus", t("Hlavička vybraného dílu → Stav výkresu")],
          ["operationSequence", t("Hlavička vybraného dílu → Výrobní skupina")],
          ["firstIssueDate", t("Hlavička vybraného dílu → Datum 1. vydání")],
          ["changeDate", t("Hlavička vybraného dílu → Datum změny")],
          ["revisionStatus", t("Hlavička vybraného dílu → Revizní stav")]
        ]
      },
      {
        title: t("Stroj a měření"),
        variables: [
          ["program", t("Hlavička vybraného dílu → Měřicí program")],
          ["operator", t("Údaje aktuálního měření → Obsluha")],
          ["serialNumber", t("Údaje aktuálního měření → Sériové číslo")],
          ["machineNumber", t("Hlavička vybraného dílu → Číslo stroje")],
          ["machineName", t("Hlavička vybraného dílu → Označení stroje")],
          ["timestamp", t("Datum a čas vytvoření DFQ")]
        ]
      },
      {
        title: t("Charakteristika a tolerance"),
        variables: [
          ["index", t("Pořadí charakteristiky v nastavení dílu")],
          ["characteristicNumber", t("Charakteristiky dílu → Číslo charakteristiky")],
          ["characteristicName", t("Charakteristiky dílu → Název v DFQ")],
          ["characteristicDescription", t("Charakteristiky dílu → Název / popis (shodné)")],
          ["characteristicType", t("Charakteristiky dílu → Typ charakteristiky")],
          ["characteristicClass", t("Charakteristiky dílu → Třída")],
          ["unit", t("Charakteristiky dílu → Jednotka")],
          ["characteristicTolerance", t("Odvozeno z dolní a horní toleranční meze")],
          ["characteristicLowerLimit", t("Charakteristiky dílu → Dolní toleranční mez")],
          ["characteristicUpperLimit", t("Charakteristiky dílu → Horní toleranční mez")],
          ["characteristicLowerDeviation", t("Odvozeno z dolní a horní toleranční meze")],
          ["characteristicUpperDeviation", t("Odvozeno z horní toleranční meze")],
          ["characteristicNominal", t("Charakteristiky dílu → Nominální hodnota")],
          ["characteristicTypeK2009", t("Nastavení DFQ → hodnota K2009 podle typu charakteristiky")],
          ["characteristicCount", t("Automaticky odvozený počet exportovaných charakteristik")],
          ["measuredQuantity", t("Charakteristiky dílu → Měřená veličina")],
          ["measurementValue", t("Údaje aktuálního měření → Naměřená hodnota")]
        ]
      }
    ];

    let dfqSettingsLoadError = "";
    let dfqTypeK2009LoadError = "";
    let dfqSettings = loadSettings();
    let characteristicTypeK2009 = loadCharacteristicTypeK2009();
    let dfqTypeSettings = loadDfqTypeSettings();
    if (!dfqSettingsLoadError && dfqTypeSettings) {
      const profileVersion = localStorage.getItem(DFQ_PROFILE_VERSION_STORAGE_KEY);
      if (profileVersion === null) {
        ({ settings: dfqSettings, typeSettings: dfqTypeSettings } = migrateK2004(dfqSettings, dfqTypeSettings));
        ({ settings: dfqSettings, typeSettings: dfqTypeSettings } = configureQdasProfiles(dfqSettings, dfqTypeSettings));
        if (localStorage.getItem(DFQ_SHARED_SETTINGS_STORAGE_KEY) !== null || localStorage.getItem(STORAGE_KEY) !== null) {
          settingsStatus.className = "hint";
          settingsStatus.textContent = t("Mapování DFQ bylo převedeno pro Q-DAS. Zkontrolujte ho a uložte nastavení; původní zálohu si ponechte.");
        }
      } else if (!["3", "4"].includes(profileVersion) ||
          [DFQ_SHARED_SETTINGS_STORAGE_KEY, DFQ_TYPE_SETTINGS_STORAGE_KEY, CHARACTERISTIC_TYPE_K2009_STORAGE_KEY]
            .some((key) => localStorage.getItem(key) === null)) {
        dfqSettingsLoadError = t("Neznámá nebo neúplná verze nastavení DFQ. Obnovte zálohu.");
        settingsStatus.className = "error";
        settingsStatus.textContent = dfqSettingsLoadError;
      }
      if (!dfqSettingsLoadError && profileVersion !== "4" && migrateUpperToleranceSettings(dfqSettings, dfqTypeSettings) &&
          (profileVersion !== null || localStorage.getItem(STORAGE_KEY) !== null ||
            localStorage.getItem(DFQ_SHARED_SETTINGS_STORAGE_KEY) !== null)) {
        settingsStatus.className = "hint";
        settingsStatus.textContent = t("U číselných charakteristik byla opravena horní toleranční mez. Zkontrolujte mapování a uložte nastavení.");
      }
    }
    let dfqHeaderDraft = structuredClone(dfqSettings.filter((setting) => setting.group === "header"));
    let dfqTypeSettingsDraft = structuredClone(dfqTypeSettings);
    let dfqEditorTab = "header";
    let selectedDfqType = "Drsnost";
    let filenameTemplate = loadFilenameTemplate();
    const storedDfqSubfolderName = localStorage.getItem(DFQ_SUBFOLDER_NAME_STORAGE_KEY);
    let dfqSubfolderName = storedDfqSubfolderName === null
      ? (localStorage.getItem(LEGACY_DFQ_USE_FG4_SUBFOLDER_STORAGE_KEY) === "true" ? "FG4" : "")
      : storedDfqSubfolderName;
    let pdfFilenameTemplate = loadPdfFilenameTemplate();
    let pdfHeaderTitle = loadPdfHeaderText(PDF_HEADER_TITLE_STORAGE_KEY, DEFAULT_PDF_HEADER_TITLE, t("Hlavní nadpis"), PDF_HEADER_TITLE_MAX_LENGTH);
    let pdfHeaderSubtitle = loadPdfHeaderText(PDF_HEADER_SUBTITLE_STORAGE_KEY, DEFAULT_PDF_HEADER_SUBTITLE, t("Podnadpis"), PDF_HEADER_SUBTITLE_MAX_LENGTH);
    let generateDfq = localStorage.getItem(GENERATE_DFQ_STORAGE_KEY) !== "false";
    let generatePdf = localStorage.getItem(GENERATE_PDF_STORAGE_KEY) !== "false";
    let dfqParentPath = localStorage.getItem(DFQ_PARENT_PATH_STORAGE_KEY) || DEFAULT_DFQ_PARENT_PATH;
    const textPromptDialog = document.querySelector("#text-prompt-dialog");
    const textPromptForm = document.querySelector("#text-prompt-form");
    const textPromptInput = document.querySelector("#text-prompt-input");
    let textPromptResolver = null;
    let parts = loadParts();
    let operators = loadOperators();
    let selectedPartId = parts.some((part) => part.id === localStorage.getItem(`${PARTS_STORAGE_KEY}-selected`))
      ? localStorage.getItem(`${PARTS_STORAGE_KEY}-selected`)
      : (parts[0]?.id || "");
    let editedPartId = selectedPartId;
    let targetDirectory = null;
    let pdfTargetDirectory = null;
    let statusTimeout;
    document.querySelector("#dfq-filename-template").value = filenameTemplate;
    document.querySelector("#pdf-filename-template").value = pdfFilenameTemplate;
    document.querySelector("#pdf-header-title").value = displayPdfHeaderText(pdfHeaderTitle);
    document.querySelector("#pdf-header-subtitle").value = displayPdfHeaderText(pdfHeaderSubtitle);
    document.querySelector("#dfq-parent-path").value = dfqParentPath;
    document.querySelector("#dfq-subfolder-name").value = dfqSubfolderName;
    document.querySelector("#generate-dfq").checked = generateDfq;
    document.querySelector("#generate-pdf").checked = generatePdf;

