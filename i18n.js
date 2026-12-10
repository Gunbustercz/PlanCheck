(() => {
  "use strict";

  const translations = {
    cs: {
      appName: "PlanCheck",
      newMeasurement: "Nové měření",
      intro: "Vyberte díl, doplňte údaje měření a zadejte naměřené hodnoty.",
      measurement: "Měření",
      previewPdf: "Náhled PDF",
      settings: "Nastavení",
      about: "O aplikaci",
      manual: "Manuál",
      license: "Licence",
      darkMode: "Tmavý režim",
      lightMode: "Světlý režim",
      product: "Výrobek",
      productName: "Označení výrobku",
      measurementData: "Údaje měření",
      operator: "Obsluha",
      serialNumber: "Sériové číslo",
      requiredOperator: "Povinný údaj před měřením.",
      requiredSerial: "Doplňte identifikační číslo měřeného kusu.",
      measuredValues: "Naměřené hodnoty",
      clearForm: "Vyčistit formulář",
      confirmResults: "Potvrdit výsledky",
      language: "Jazyk",
      close: "Zavřít"
    },
    en: {
      appName: "PlanCheck",
      newMeasurement: "New measurement",
      intro: "Select a part, enter measurement data, and add measured values.",
      measurement: "Measurement",
      previewPdf: "PDF preview",
      settings: "Settings",
      about: "About",
      manual: "Manual",
      license: "License",
      darkMode: "Dark mode",
      lightMode: "Light mode",
      product: "Product",
      productName: "Product designation",
      measurementData: "Measurement data",
      operator: "Operator",
      serialNumber: "Serial number",
      requiredOperator: "Required before measurement.",
      requiredSerial: "Enter the identification number of the measured part.",
      measuredValues: "Measured values",
      clearForm: "Clear form",
      confirmResults: "Confirm results",
      language: "Language",
      close: "Close"
    },
    de: {
      appName: "PlanCheck",
      newMeasurement: "Neue Messung",
      intro: "Wählen Sie ein Teil, ergänzen Sie die Messdaten und geben Sie die Messwerte ein.",
      measurement: "Messung",
      previewPdf: "PDF-Vorschau",
      settings: "Einstellungen",
      about: "Über die Anwendung",
      manual: "Handbuch",
      license: "Lizenz",
      darkMode: "Dunkelmodus",
      lightMode: "Hellmodus",
      product: "Produkt",
      productName: "Produktbezeichnung",
      measurementData: "Messdaten",
      operator: "Bediener",
      serialNumber: "Seriennummer",
      requiredOperator: "Vor der Messung Pflichtangabe.",
      requiredSerial: "Geben Sie die Identifikationsnummer des Teils ein.",
      measuredValues: "Gemessene Werte",
      clearForm: "Formular leeren",
      confirmResults: "Ergebnisse bestätigen",
      language: "Sprache",
      close: "Schließen"
    }
  };

  const textTranslations = {
    en: {
      "Nové měření": "New measurement",
      "Výrobek": "Product",
      "Údaje měření": "Measurement data",
      "Naměřené hodnoty": "Measured values",
      "Nastavení": "Settings",
      "Správa dílů": "Part management",
      "Založit nový díl": "Create new part",
      "Uložit seznam dílů": "Save part list",
      "Upravit": "Edit",
      "Smazat": "Delete",
      "Údaje hlavičky dílu": "Part header data",
      "Uložit hlavičku": "Save header",
      "Měřené charakteristiky a tolerance": "Measured characteristics and tolerances",
      "Přidat charakteristiku": "Add characteristic",
      "Uložit charakteristiky": "Save characteristics",
      "Seznam obsluh": "Operator list",
      "Spravujte společný seznam jmen, ze kterého se vybírá obsluha při měření.": "Manage the shared operator list used during measurement.",
      "Jméno obsluhy": "Operator name",
      "Přidat obsluhu": "Add operator",
      "Uložit seznam obsluh": "Save operator list",
      "Odebrat": "Remove",
      "Nastavení polí DFQ – společné pro všechny díly": "DFQ field settings - shared by all parts",
      "Nastavení polí DFQ": "DFQ field settings",
      "Nastavení PDF": "PDF settings",
      "Záloha": "Backup",
      "Obsluha": "Operator",
      "Charakteristiky": "Characteristics",
      "Hlavička": "Header",
      "Díly": "Parts",
      "Systém / Export": "System / Export",
      "Data dílu": "Part data",
      "O aplikaci": "About",
      "Manuál": "Manual",
      "Licence GNU GPL v3": "GNU GPL v3 License",
      "Zavřít": "Close",
      "Vyčistit formulář": "Clear form",
      "Potvrdit výsledky": "Confirm results",
      "Vyberte díl k nastavení": "Select a part to configure",
      "Aktuálně upravovaný díl": "Currently edited part",
      "Hlavička a charakteristiky pro díl": "Header and characteristics for part",
      "Doplňte identifikační číslo měřeného kusu.": "Enter the identification number of the measured part.",
      "Povinný údaj před měřením.": "Required before measurement.",
      "Vybrat díl k nastavení": "Select part to configure",
      "Záloha nastavení všech dílů": "Backup of all part settings",
      "Stáhnout zálohu": "Download backup",
      "Importovat zálohu": "Import backup",
      "Složka pro stažení záloh": "Backup download folder",
      "Cesta k složce záloh": "Backup folder path",
      "Vybrat složku záloh": "Select backup folder",
      "Použít složku aplikace": "Use application folder",
      "Nastavení souboru PDF": "PDF file settings",
      "Šablona názvu souboru": "File-name template",
      "Uložit nastavení PDF": "Save PDF settings",
      "Složka pro ukládání PDF": "PDF storage folder",
      "Vybrat složku": "Select folder",
      "Zrušit výběr složky": "Clear selected folder",
      "Nastavení DFQ": "DFQ settings",
      "Uložit nastavení DFQ a názvu souboru": "Save DFQ and file-name settings",
      "Přidat pole K": "Add K field",
      "Obnovit výchozí": "Restore defaults",
      "Vrátit zpět": "Undo",
      "Sériové číslo": "Serial number",
      "Označení výrobku": "Product designation",
      "Náhled PDF": "PDF preview",
      "Zkontrolovat aktualizace": "Check for updates",
      "Je k dispozici aktualizace": "Update available",
      "Používaná verze je aktuální.": "The installed version is current.",
      "Uložit": "Save",
      "Potvrdit": "Confirm",
      "Zrušit": "Cancel",
      "Typ": "Type",
      "Třída": "Class",
      "Toleranční meze": "Tolerance limits",
      "Název / popis": "Name / description",
      "Jednotka": "Unit",
      "Dolní toleranční mez": "Lower tolerance limit",
      "Horní toleranční mez": "Upper tolerance limit",
      "Nominální hodnota": "Nominal value"
    },
    de: {
      "Nové měření": "Neue Messung",
      "Výrobek": "Produkt",
      "Údaje měření": "Messdaten",
      "Naměřené hodnoty": "Messwerte",
      "Nastavení": "Einstellungen",
      "Správa dílů": "Teileverwaltung",
      "Založit nový díl": "Neues Teil erstellen",
      "Uložit seznam dílů": "Teileliste speichern",
      "Upravit": "Bearbeiten",
      "Smazat": "Löschen",
      "Údaje hlavičky dílu": "Kopfdaten des Teils",
      "Uložit hlavičku": "Kopfdaten speichern",
      "Měřené charakteristiky a tolerance": "Messmerkmale und Toleranzen",
      "Přidat charakteristiku": "Merkmal hinzufügen",
      "Uložit charakteristiky": "Merkmale speichern",
      "Seznam obsluh": "Bedienerliste",
      "Spravujte společný seznam jmen, ze kterého se vybírá obsluha při měření.": "Verwalten Sie die gemeinsame Bedienerliste für Messungen.",
      "Jméno obsluhy": "Name des Bedieners",
      "Přidat obsluhu": "Bediener hinzufügen",
      "Uložit seznam obsluh": "Bedienerliste speichern",
      "Odebrat": "Entfernen",
      "Nastavení polí DFQ – společné pro všechny díly": "DFQ-Feldeinstellungen - für alle Teile gemeinsam",
      "Nastavení polí DFQ": "DFQ-Feldeinstellungen",
      "Nastavení PDF": "PDF-Einstellungen",
      "Záloha": "Sicherung",
      "Obsluha": "Bediener",
      "Charakteristiky": "Merkmale",
      "Hlavička": "Kopfdaten",
      "Díly": "Teile",
      "Systém / Export": "System / Export",
      "Data dílu": "Teiledaten",
      "O aplikaci": "Über die Anwendung",
      "Manuál": "Handbuch",
      "Licence GNU GPL v3": "GNU-GPL-v3-Lizenz",
      "Zavřít": "Schließen",
      "Vyčistit formulář": "Formular leeren",
      "Potvrdit výsledky": "Ergebnisse bestätigen",
      "Vyberte díl k nastavení": "Teil zur Konfiguration auswählen",
      "Aktuálně upravovaný díl": "Aktuell bearbeitetes Teil",
      "Hlavička a charakteristiky pro díl": "Kopfdaten und Merkmale des Teils",
      "Doplňte identifikační číslo měřeného kusu.": "Geben Sie die Identifikationsnummer des Messobjekts ein.",
      "Povinný údaj před měřením.": "Pflichtangabe vor der Messung.",
      "Záloha nastavení všech dílů": "Sicherung aller Teileinstellungen",
      "Stáhnout zálohu": "Sicherung herunterladen",
      "Importovat zálohu": "Sicherung importieren",
      "Složka pro stažení záloh": "Ordner für Sicherungsdateien",
      "Cesta k složce záloh": "Pfad zum Sicherungsordner",
      "Vybrat složku záloh": "Sicherungsordner auswählen",
      "Použít složku aplikace": "Anwendungsordner verwenden",
      "Nastavení souboru PDF": "PDF-Dateieinstellungen",
      "Šablona názvu souboru": "Vorlage für Dateinamen",
      "Uložit nastavení PDF": "PDF-Einstellungen speichern",
      "Složka pro ukládání PDF": "PDF-Speicherordner",
      "Vybrat složku": "Ordner auswählen",
      "Zrušit výběr složky": "Ordnerauswahl aufheben",
      "Nastavení DFQ": "DFQ-Einstellungen",
      "Uložit nastavení DFQ a názvu souboru": "DFQ- und Dateinamenseinstellungen speichern",
      "Přidat pole K": "K-Feld hinzufügen",
      "Obnovit výchozí": "Standardwerte wiederherstellen",
      "Vrátit zpět": "Rückgängig",
      "Sériové číslo": "Seriennummer",
      "Označení výrobku": "Produktbezeichnung",
      "Náhled PDF": "PDF-Vorschau",
      "Zkontrolovat aktualizace": "Nach Updates suchen",
      "Používaná verze je aktuální.": "Die installierte Version ist aktuell.",
      "Uložit": "Speichern",
      "Potvrdit": "Bestätigen",
      "Zrušit": "Abbrechen",
      "Typ": "Typ",
      "Třída": "Klasse",
      "Toleranční meze": "Toleranzgrenzen",
      "Název / popis": "Name / Beschreibung",
      "Jednotka": "Einheit",
      "Dolní toleranční mez": "Untergrenze",
      "Horní toleranční mez": "Obergrenze",
      "Nominální hodnota": "Nennwert"
    }
  };

  function normalizeLanguage(language) {
    return ["cs", "en", "de"].includes(language) ? language : "cs";
  }

  function applyLanguage(language) {
    const lang = normalizeLanguage(language);
    const dictionary = translations[lang];
    document.documentElement.lang = lang;
    localStorage.setItem("plancheck-language", lang);

    for (const element of document.querySelectorAll("[data-i18n]")) {
      const value = dictionary[element.dataset.i18n];
      if (value) {
        element.textContent = value;
      }
    }

    const languageSelect = document.querySelector("#language-select");
    if (languageSelect) {
      languageSelect.value = lang;
    }

    const excludedTextSelectors = [
      ".characteristic-row",
      "#characteristic-list",
      "#settings-list",
      "#placeholder-reference-rows",
      ".measurement-title",
      ".measurement-spec",
      "[data-no-translate]",
      "input",
      "textarea",
      "select",
      "code"
    ];

    function isExcluded(node) {
      return Boolean(node.parentElement?.closest(excludedTextSelectors.join(",")));
    }

    let phraseMap = null;
    if (lang === "cs") {
      phraseMap = {};
      for (const sourceLanguage of ["en", "de"]) {
        for (const [czech, translated] of Object.entries(textTranslations[sourceLanguage])) {
          phraseMap[translated] = czech;
        }
      }
    } else {
      phraseMap = textTranslations[lang];
    }
    if (phraseMap) {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      const replacements = [];
      while (walker.nextNode()) {
        const node = walker.currentNode;
        const original = node.nodeValue?.trim();
        if (!original || isExcluded(node)) {
          continue;
        }
        if (phraseMap[original]) {
          replacements.push([node, original]);
        }
      }
      for (const [node, original] of replacements) {
        const leading = node.nodeValue.match(/^\s*/)?.[0] || "";
        const trailing = node.nodeValue.match(/\s*$/)?.[0] || "";
        node.nodeValue = leading + phraseMap[original] + trailing;
      }
    }

    window.dispatchEvent(new CustomEvent("plancheck-language-changed", { detail: { language: lang } }));
  }

  function translate(key) {
    const lang = normalizeLanguage(localStorage.getItem("plancheck-language"));
    if (lang === "cs") {
      const dictionary = textTranslations.en;
      const reverse = Object.entries(dictionary).find(([, value]) => value === key);
      return reverse?.[0] || key;
    }
    return textTranslations[lang]?.[key] || key;
  }

  window.PlanCheckI18n = {
    translations,
    applyLanguage,
    translate,
    get language() {
      return normalizeLanguage(localStorage.getItem("plancheck-language"));
    }
  };

  applyLanguage(localStorage.getItem("plancheck-language") || "cs");

  const observer = new MutationObserver(() => {
    observer.disconnect();
    applyLanguage(normalizeLanguage(localStorage.getItem("plancheck-language")));
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  });
  observer.observe(document.body, { childList: true, subtree: true, characterData: true });
})();
