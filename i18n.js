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
  }

  window.PlanCheckI18n = {
    translations,
    applyLanguage,
    get language() {
      return normalizeLanguage(localStorage.getItem("plancheck-language"));
    }
  };

  applyLanguage(localStorage.getItem("plancheck-language") || "cs");
})();
