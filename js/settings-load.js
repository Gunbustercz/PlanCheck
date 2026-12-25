"use strict";

    function loadSettings() {
      try {
        const sharedStored = localStorage.getItem(DFQ_SHARED_SETTINGS_STORAGE_KEY);
        if (sharedStored !== null) {
          const shared = JSON.parse(sharedStored);
          if (!Array.isArray(shared) || !shared.every((item) =>
            item && typeof item.code === "string" && typeof item.value === "string" &&
            ["header", "characteristic", "result"].includes(item.group)
          )) {
            throw new Error(t("Uložené nastavení nemá očekávaný formát."));
          }
          validateSettings(shared);
          return shared;
        }
        const stored = localStorage.getItem(STORAGE_KEY);
        const legacyKey = LEGACY_STORAGE_KEYS.find((key) => localStorage.getItem(key) !== null);
        const settingsToLoad = stored ?? (legacyKey ? localStorage.getItem(legacyKey) : null);
        if (settingsToLoad === null) {
          return structuredClone(defaultSettings);
        }
        const parsed = JSON.parse(settingsToLoad);
        if (!Array.isArray(parsed) || !parsed.every((item) =>
          item && typeof item.code === "string" && typeof item.value === "string" &&
          ["header", "characteristic", "result"].includes(item.group)
        )) {
          throw new Error(t("Uložené nastavení nemá očekávaný formát."));
        }
        if (stored !== null) {
          validateSettings(parsed);
          return parsed;
        }
        if (stored === null) {
          const previousDefaults = new Map([
            ["K1001", new Set(["00099999"])],
            ["K1002", new Set([""])],
            ["K1041", new Set(["{{device}}", "TAB 026 117 R"])],
            ["K1201", new Set(["{{reportNumber}}"])],
            ["K1202", new Set(["{{partName}}"])],
            ["K1203", new Set(["", "Vsechny charakteristiky", "Všechny charakteristiky"])],
            ["K2013/0", new Set(["", "0.0001"])],
            ["K2022/0", new Set(["", "4"])],
            ["K2402/0", new Set(["{{partName}}"])],
            ["K0014/{i}", new Set([""])],
            ["K2002/{i}", new Set(["{{characteristicName}}", "{{characteristicNumber}} {{characteristicName}}"])],
            ["K2101/{i}", new Set([""])],
            ["K2110/{i}", new Set([""])],
            ["K2111/{i}", new Set([""])],
            ["K2112/{i}", new Set([""])],
            ["K2113/{i}", new Set([""])]
          ]);
          const migrated = defaultSettings.filter((setting) =>
            setting.code !== "K2004/{i}" || parsed.some((item) =>
              (item.code === "K2004/0" && item.group === "header") ||
              (item.code === "K2004/{i}" && item.group === "characteristic")
            )
          ).map((setting) => {
            const existing = parsed.find((item) => item.code === setting.code && item.group === setting.group)
              ?? (setting.code === "K2004/{i}"
                ? parsed.find((item) => item.code === "K2004/0" && item.group === "header")
                : undefined);
            if (!existing) {
              return { ...setting };
            }
            const previousDefaultValues = previousDefaults.get(setting.code);
            const value = setting.code === "K0100" || previousDefaultValues?.has(existing.value)
              ? setting.value
              : existing.value;
            return { ...setting, value };
          });
          const defaultKeys = new Set(defaultSettings.map((setting) => `${setting.group}:${setting.code}`));
          migrated.push(...parsed.filter((setting) => !defaultKeys.has(`${setting.group}:${setting.code}`)));
          migrateCharacteristicToleranceSettings(migrated);
          migrateCharacteristicUnitSettings(migrated);
          localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
          return migrated;
        }
      } catch (error) {
        dfqSettingsLoadError = error.message;
        settingsStatus.className = "error";
        settingsStatus.textContent = t("Nastavení se nepodařilo načíst: {0}", error.message);
        return structuredClone(defaultSettings);
      }
    }

    function validateCharacteristicTypeK2009(values) {
      if (!values || typeof values !== "object" || Array.isArray(values)) {
        throw new Error(t("Nastavení typů charakteristik a hodnot K2009 není platné."));
      }
      const entries = Object.entries(values);
      if (!Object.hasOwn(values, BINARY_CHARACTERISTIC_TYPE)) {
        entries.push([BINARY_CHARACTERISTIC_TYPE, ""]);
      }
      const names = new Set();
      for (const [type, value] of entries) {
        if (!type || type !== type.trim() || type.length > 100 ||
            ["__proto__", "constructor", "prototype"].includes(type) ||
            /[\u0000-\u001f\u007f]/.test(type) || names.has(type.toLocaleLowerCase()) ||
            typeof value !== "string" || !/^\d*$/.test(value) ||
            (builtinCharacteristicTypes.includes(type) && type !== BINARY_CHARACTERISTIC_TYPE && !value)) {
          throw new Error(t("Názvy typů musí být jedinečné a hodnoty K2009 nezáporná celá čísla; u vlastních typů a Rozměru OK / NOK mohou být prázdné."));
        }
        names.add(type.toLocaleLowerCase());
      }
      if (builtinCharacteristicTypes.some((type) => !entries.some(([name]) => name === type))) {
        throw new Error(t("Nastavení typů charakteristik a hodnot K2009 není platné."));
      }
      return Object.fromEntries(entries);
    }

    function loadCharacteristicTypeK2009() {
      try {
        const stored = localStorage.getItem(CHARACTERISTIC_TYPE_K2009_STORAGE_KEY);
        if (stored === null && localStorage.getItem(DFQ_SHARED_SETTINGS_STORAGE_KEY) !== null) {
          throw new Error(t("Chybí část uloženého nastavení DFQ."));
        }
        return stored === null
          ? { ...defaultCharacteristicTypeK2009 }
          : validateCharacteristicTypeK2009(JSON.parse(stored));
      } catch (error) {
        dfqTypeK2009LoadError = error.message;
        dfqSettingsLoadError = error.message;
        settingsStatus.className = "error";
        settingsStatus.textContent = t("Hodnoty K2009 se nepodařilo načíst: {0}", error.message);
        return { ...defaultCharacteristicTypeK2009 };
      }
    }

    function createDfqTypeSettings(settings, typeValues) {
      const common = settings.filter((setting) => setting.group !== "header");
      return Object.fromEntries(Object.keys(typeValues).map((type) => [type, structuredClone(common)]));
    }

    function validateDfqTypeSettings(typeSettings, typeValues, headerSettings) {
      if (!typeSettings || typeof typeSettings !== "object" || Array.isArray(typeSettings) ||
          Object.keys(typeSettings).length !== Object.keys(typeValues).length ||
          Object.keys(typeSettings).some((type) => !Object.hasOwn(typeValues, type))) {
        throw new Error(t("Nastavení DFQ pro jednotlivé typy charakteristik není platné."));
      }
      for (const type of Object.keys(typeValues)) {
        if (!Object.hasOwn(typeSettings, type) || !Array.isArray(typeSettings[type]) ||
            !typeSettings[type].every((setting) => setting && typeof setting.code === "string" &&
              typeof setting.value === "string" && ["characteristic", "result"].includes(setting.group))) {
          throw new Error(t("Nastavení DFQ pro jednotlivé typy charakteristik není platné."));
        }
        validateSettings([...headerSettings, ...typeSettings[type]]);
      }
      return typeSettings;
    }

    function loadDfqTypeSettings() {
      try {
        const stored = localStorage.getItem(DFQ_TYPE_SETTINGS_STORAGE_KEY);
        const sharedExists = localStorage.getItem(DFQ_SHARED_SETTINGS_STORAGE_KEY) !== null;
        if (sharedExists !== (stored !== null)) {
          throw new Error(t("Chybí část uloženého nastavení DFQ."));
        }
        return stored === null
          ? createDfqTypeSettings(dfqSettings, characteristicTypeK2009)
          : validateDfqTypeSettings(JSON.parse(stored), characteristicTypeK2009, dfqSettings.filter((setting) => setting.group === "header"));
      } catch (error) {
        dfqSettingsLoadError = error.message;
        settingsStatus.className = "error";
        settingsStatus.textContent = t("Nastavení DFQ podle typu se nepodařilo načíst: {0}", error.message);
        return null;
      }
    }

    function migrateK2004(settings, typeSettings) {
      const legacy = settings.filter((setting) => setting.group === "header" && setting.code === "K2004/0");
      if (!legacy.length) return { settings, typeSettings };
      const insertFields = (fields) => {
        if (fields.some((setting) => setting.code === "K2004/{i}")) return fields;
        const next = [...fields];
        const position = next.findIndex((setting) => setting.code === "K2005/{i}" || setting.group === "result");
        next.splice(position < 0 ? next.length : position, 0,
          ...legacy.map((setting) => ({ ...setting, code: "K2004/{i}", group: "characteristic" })));
        return next;
      };
      return {
        settings: insertFields(settings.filter((setting) => setting.group !== "header" || setting.code !== "K2004/0")),
        typeSettings: Object.fromEntries(Object.entries(typeSettings).map(([type, fields]) => [type, insertFields(fields)]))
      };
    }

    function configureQdasProfiles(settings, typeSettings) {
      const configure = (fields, binary) => {
        const next = structuredClone(fields);
        migrateCharacteristicUnitSettings(next);
        const defaultsToRemove = new Map([
          ["K2100/{i}", "{{characteristicNominal}}"],
          ["K2101/{i}", "{{characteristicNominal}}"],
          ["K2110/{i}", "{{characteristicLowerLimit}}"],
          ["K2111/{i}", "{{characteristicUpperLimit}}"],
          ["K2112/{i}", "{{characteristicLowerDeviation}}"],
          ["K2113/{i}", "{{characteristicUpperDeviation}}"],
          ["K2120/{i}", "1"],
          ["K2121/{i}", "1"],
          ["K2142/{i}", "{{unit}}"]
        ]);
        const retained = next.filter((field) =>
          !(field.group === "characteristic" && field.code === "K2213/{i}" && field.value === "{{measurementValue}}") &&
          !(binary && field.group === "characteristic" && defaultsToRemove.get(field.code) === field.value) &&
          !(binary && field.group === "result" && ["K0001/{i}", "K0020/{i}", "K0021/{i}"].includes(field.code))
        );
        const setField = (code, value, group) => {
          const matches = retained.filter((field) => field.code === code && field.group === group);
          if (matches.length) {
            for (const field of matches) field.value = value;
          } else {
            retained.push({ code, value, group });
          }
        };
        for (const field of retained) {
          if (field.code === "K2001/{i}" && field.group === "characteristic" && !field.value) {
            field.value = "{{characteristicNumber}}";
          }
        }
        if (!retained.some((field) => field.code === "K2001/{i}" && field.group === "characteristic")) {
          retained.push({ code: "K2001/{i}", value: "{{characteristicNumber}}", group: "characteristic" });
        }
        setField("K2004/{i}", binary ? "1" : "0", "characteristic");
        if (binary) {
          setField("K2011/{i}", "100", "characteristic");
          setField("K8500/{i}", "1", "characteristic");
          setField("K8501/{i}", "1", "characteristic");
          setField("K8503/{i}", "2", "characteristic");
          const firstResult = retained.findIndex((field) => field.group === "result");
          retained.splice(firstResult < 0 ? retained.length : firstResult, 0,
            { code: "K0020/{i}", value: "1000", group: "result" },
            { code: "K0021/{i}", value: "{{measurementValue}}", group: "result" });
        }
        return retained;
      };
      return {
        settings: configure(settings, false),
        typeSettings: Object.fromEntries(Object.entries(typeSettings).map(([type, fields]) => [
          type, configure(fields, type === BINARY_CHARACTERISTIC_TYPE)
        ]))
      };
    }

    function migrateUpperToleranceSettings(settings, typeSettings) {
      const migrate = (fields) => {
        if (!fields.some((field) => field.group === "characteristic" &&
            field.code === "K2111/{i}" && field.value.trim())) return false;
        let changed = false;
        for (const field of fields) {
          if (field.group === "characteristic" && field.code === "K2121/{i}" && field.value === "") {
            field.value = "1";
            changed = true;
          }
        }
        return changed;
      };
      let changed = migrate(settings);
      for (const [type, fields] of Object.entries(typeSettings)) {
        if (type !== BINARY_CHARACTERISTIC_TYPE && migrate(fields)) changed = true;
      }
      return changed;
    }

    function validateFilenameTemplate(template, format = "DFQ") {
      if (typeof template !== "string") {
        throw new Error(t("Šablona názvu souboru musí být text."));
      }
      const cleanTemplate = safeLine(template, t("Šablona názvu souboru"));
      if (!cleanTemplate) {
        throw new Error(t("Zadejte šablonu názvu souboru {0}.", format));
      }
      const remaining = cleanTemplate.replace(/\{\{([a-zA-Z]+)\}\}/g, (_match, key) => {
        if (!FILENAME_TEMPLATE_VARIABLES.has(key)) {
          throw new Error(t("Neznámá proměnná v názvu souboru: {{{0}}}.", key));
        }
        return "";
      });
      if (/[{}]/.test(remaining)) {
        throw new Error(t("Neplatný zápis proměnné v šabloně názvu souboru."));
      }
      return cleanTemplate;
    }

    function loadFilenameTemplate() {
      try {
        const stored = localStorage.getItem(FILENAME_TEMPLATE_STORAGE_KEY);
        return validateFilenameTemplate(stored ?? DEFAULT_FILENAME_TEMPLATE);
      } catch (error) {
        settingsStatus.className = "error";
        settingsStatus.textContent = t("Šablonu názvu souboru se nepodařilo načíst: {0}", error.message);
        return DEFAULT_FILENAME_TEMPLATE;
      }
    }

    function loadPdfFilenameTemplate() {
      try {
        const stored = localStorage.getItem(PDF_FILENAME_TEMPLATE_STORAGE_KEY);
        return validateFilenameTemplate(stored ?? DEFAULT_PDF_FILENAME_TEMPLATE, "PDF");
      } catch (error) {
        const pdfSettingsStatus = document.querySelector("#pdf-settings-status");
        pdfSettingsStatus.className = "error";
        pdfSettingsStatus.textContent = t("Šablonu názvu souboru PDF se nepodařilo načíst: {0}", error.message);
        return DEFAULT_PDF_FILENAME_TEMPLATE;
      }
    }

    function validatePdfHeaderText(value, label, maximumLength) {
      if (typeof value !== "string") {
        throw new Error(t("{0} musí být text.", label));
      }
      const text = safeLine(value, label);
      if (text.length > maximumLength) {
        throw new Error(t("{0} může mít nejvýše {1} znaků.", label, maximumLength));
      }
      return text;
    }

    function loadPdfHeaderText(key, fallback, label, maximumLength) {
      try {
        return validatePdfHeaderText(localStorage.getItem(key) ?? fallback, label, maximumLength);
      } catch (error) {
        const pdfSettingsStatus = document.querySelector("#pdf-settings-status");
        pdfSettingsStatus.className = "error";
        pdfSettingsStatus.textContent = t("{0} se nepodařilo načíst: {1}", label, error.message);
        return fallback;
      }
    }

