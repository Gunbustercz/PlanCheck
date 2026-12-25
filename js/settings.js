"use strict";

    function setPage(page) {
      if (page === "settings" && isSettingsPinConfigured() && !settingsUnlocked) {
        requestSettingsUnlock(() => setPage("settings"));
        return;
      }
      const showSettings = page === "settings";
      const showHistory = page === "history";
      if ((showSettings || showHistory) && typeof keypadTargetInput !== "undefined" && typeof updateKeypadVisibility === "function") {
        keypadTargetInput = null;
        updateKeypadVisibility();
      }
      document.body.dataset.page = showSettings ? "settings" : showHistory ? "history" : "measurement";
      measurementPage.hidden = showSettings || showHistory;
      settingsPage.hidden = !showSettings;
      historyPage.hidden = !showHistory;
      document.querySelector("#show-measurement").setAttribute("aria-pressed", String(!showSettings && !showHistory));
      document.querySelector("#show-settings").setAttribute("aria-pressed", String(showSettings));
      document.querySelector("#show-history").setAttribute("aria-pressed", String(showHistory));
      const previewBtn = document.querySelector("#show-pdf-preview");
      if (previewBtn) {
        previewBtn.hidden = showSettings;
      }
      if (showSettings) {
        updatePinLockUi();
        if (typeof resetSettingsAutoLockTimer === "function") resetSettingsAutoLockTimer();
        resetDfqEditorDraft();
        if (typeof resetCharacteristicsDraft === "function") {
          resetCharacteristicsDraft();
        }
        renderPartOptions();
        renderPartHeaderFields();
        renderCharacteristics();
        renderSettings();
      }
      if (showHistory) {
        refreshHistoryPage();
      }
    }

    function renderSettings(typeValues = characteristicTypeK2009) {
      renderCharacteristicTypeK2009Settings(typeValues);
      renderDfqTypeSelector(typeValues);
      renderDfqFields();
      renderPlaceholderReference();
    }

    function resetDfqEditorDraft() {
      dfqHeaderDraft = structuredClone(dfqSettings.filter((setting) => setting.group === "header"));
      dfqTypeSettingsDraft = structuredClone(dfqTypeSettings);
      if (!Object.hasOwn(characteristicTypeK2009, selectedDfqType)) selectedDfqType = "Drsnost";
    }

    function renderDfqTypeSelector(typeValues) {
      const select = document.querySelector("#dfq-type-selector");
      select.replaceChildren();
      if (!Object.hasOwn(typeValues, selectedDfqType)) selectedDfqType = "Drsnost";
      for (const type of Object.keys(typeValues)) {
        const option = document.createElement("option");
        option.value = type;
        option.textContent = displayCharacteristicType(type);
        select.append(option);
      }
      select.value = selectedDfqType;
    }

    function syncDfqEditorDraft() {
      if (!dfqTypeSettingsDraft) return;
      if (dfqEditorTab === "header") {
        dfqHeaderDraft = collectSettings();
      } else {
        dfqTypeSettingsDraft[selectedDfqType] = collectSettings();
      }
    }

    function renderDfqFields() {
      const scrollTop = settingsList.scrollTop;
      settingsList.replaceChildren();
      const editable = Boolean(dfqTypeSettingsDraft) && !dfqSettingsLoadError;
      document.querySelector("#save-settings").disabled = !editable;
      document.querySelector("#add-setting").disabled = !editable;
      document.querySelector("#add-characteristic-type").disabled = !editable;
      document.querySelector("#dfq-type-selector-field").hidden = dfqEditorTab !== "type";
      document.querySelector("#dfq-header-tab").setAttribute("aria-pressed", String(dfqEditorTab === "header"));
      document.querySelector("#dfq-type-tab").setAttribute("aria-pressed", String(dfqEditorTab === "type"));
      document.querySelector("#dfq-header-tab").classList.toggle("secondary", dfqEditorTab !== "header");
      document.querySelector("#dfq-type-tab").classList.toggle("secondary", dfqEditorTab !== "type");
      document.querySelector("#dfq-fields-hint").textContent = dfqEditorTab === "header"
        ? t("Hlavička je společná pro všechny typy charakteristik.")
        : t("Pole charakteristiky a výsledku platí pouze pro vybraný typ. Změny všech typů uložte tlačítkem Uložit nastavení DFQ a názvu souboru.");
      if (!editable) return;
      const currentSettings = dfqEditorTab === "header" ? dfqHeaderDraft : dfqTypeSettingsDraft[selectedDfqType];
      for (const [index, setting] of currentSettings.entries()) {
        const row = document.createElement("div");
        row.className = "setting-row";

        const codeField = createSettingInput(t("K kód"), setting.code, "code");
        codeField.input.setAttribute("aria-label", t("K kód, řádek {0}", index + 1));
        const valueField = createSettingInput(t("Hodnota / šablona"), setting.value, "value");
        valueField.wrapper.classList.add("value-field");
        valueField.input.setAttribute("aria-label", t("Hodnota šablony, řádek {0}", index + 1));

        const groupWrapper = document.createElement("div");
        groupWrapper.className = "field";
        const groupLabel = document.createElement("label");
        groupLabel.textContent = t("Část výstupu");
        const groupSelect = document.createElement("select");
        groupSelect.setAttribute("aria-label", t("Část výstupu, řádek {0}", index + 1));
        const groups = dfqEditorTab === "header"
          ? [["header", t("Hlavička")]]
          : [["characteristic", t("Charakteristika")], ["result", t("Naměřený výsledek")]];
        for (const [value, label] of groups) {
          const option = document.createElement("option");
          option.value = value;
          option.textContent = label;
          option.selected = setting.group === value;
          groupSelect.append(option);
        }
        groupWrapper.append(groupLabel, groupSelect);

        const actions = document.createElement("div");
        actions.className = "setting-actions";
        for (const [direction, offset, symbol] of [["up", -1, "↑"], ["down", 1, "↓"]]) {
          const moveButton = document.createElement("button");
          moveButton.type = "button";
          moveButton.className = "secondary";
          moveButton.dataset.move = direction;
          moveButton.textContent = symbol;
          const label = direction === "up"
            ? t("Posunout pole na řádku {0} nahoru", index + 1)
            : t("Posunout pole na řádku {0} dolů", index + 1);
          moveButton.setAttribute("aria-label", label);
          moveButton.title = label;
          moveButton.disabled = index + offset < 0 || index + offset >= currentSettings.length;
          moveButton.addEventListener("click", () => {
            syncDfqEditorDraft();
            const current = dfqEditorTab === "header" ? dfqHeaderDraft : dfqTypeSettingsDraft[selectedDfqType];
            const target = index + offset;
            [current[index], current[target]] = [current[target], current[index]];
            renderDfqFields();
            const movedRow = settingsList.children[target];
            const nextButton = movedRow.querySelector(`button[data-move="${direction}"]`);
            (nextButton.disabled ? movedRow.querySelector(`button[data-move="${direction === "up" ? "down" : "up"}"]`) : nextButton).focus();
          });
          actions.append(moveButton);
        }

        const removeButton = document.createElement("button");
        removeButton.type = "button";
        removeButton.className = "danger";
        removeButton.textContent = t("Odebrat");
        removeButton.addEventListener("click", () => {
          const next = collectSettings();
          const removed = structuredClone(next[index]);
          if (!removed) {
            return;
          }
          if (!window.confirm(t("Opravdu odebrat pole „{0}“ z nastavení DFQ?", removed.code))) {
            return;
          }
          const removedTab = dfqEditorTab;
          const removedType = selectedDfqType;
          next.splice(index, 1);
          if (removedTab === "header") dfqHeaderDraft = next;
          else dfqTypeSettingsDraft[removedType] = next;
          renderDfqFields();
          showSettingsSaveToast(t("Pole „{0}“ bylo odebráno.", removed.code), false, () => {
            syncDfqEditorDraft();
            const restored = removedTab === "header" ? dfqHeaderDraft : dfqTypeSettingsDraft?.[removedType];
            if (!restored) {
              settingsStatus.className = "error";
              settingsStatus.textContent = t("Smazání pole nelze vrátit, protože jeho typ již neexistuje.");
              return;
            }
            restored.splice(index, 0, removed);
            renderDfqFields();
            settingsStatus.className = "success";
            settingsStatus.textContent = t("Smazání pole DFQ bylo vráceno zpět.");
          });
        });

        actions.append(removeButton);
        row.append(codeField.wrapper, valueField.wrapper, groupWrapper, actions);
        settingsList.append(row);
      }
      settingsList.scrollTop = scrollTop;
    }

    function displayCharacteristicType(type) {
      return builtinCharacteristicTypes.includes(type) ? t(type) : type;
    }

    function renderCharacteristicTypeK2009Settings(values = characteristicTypeK2009) {
      const container = document.querySelector("#characteristic-type-k2009-settings");
      container.replaceChildren();
      for (const [index, [type, value]] of Object.entries(values).entries()) {
        const row = document.createElement("div");
        row.className = "type-k-setting-row";

        const typeField = document.createElement("div");
        typeField.className = "field";
        const typeLabel = document.createElement("label");
        typeLabel.textContent = t("Typ charakteristiky");
        const typeValue = document.createElement("span");
        typeValue.textContent = displayCharacteristicType(type);
        typeField.append(typeLabel, typeValue);

        const valueField = document.createElement("div");
        valueField.className = "field";
        const valueLabel = document.createElement("label");
        valueLabel.textContent = t("Hodnota K2009");
        const valueInput = document.createElement("input");
        valueInput.type = "number";
        valueInput.min = "0";
        valueInput.step = "1";
        valueInput.inputMode = "numeric";
        valueInput.dataset.characteristicType = type;
        valueInput.value = value;
        valueInput.disabled = !dfqTypeSettingsDraft || Boolean(dfqSettingsLoadError);
        valueInput.autocomplete = "off";
        valueLabel.htmlFor = `characteristic-type-k2009-${index}`;
        valueInput.id = valueLabel.htmlFor;
        valueField.append(valueLabel, valueInput);

        row.append(typeField, valueField);
        if (!builtinCharacteristicTypes.includes(type)) {
          const remove = document.createElement("button");
          remove.type = "button";
          remove.className = "danger";
          remove.textContent = t("Odebrat");
          remove.disabled = !dfqTypeSettingsDraft || Boolean(dfqSettingsLoadError);
          remove.setAttribute("aria-label", t("Odebrat typ charakteristiky {0}", type));
          remove.addEventListener("click", () => {
            const used = parts.some((part) => part.characteristics.some((item) => item.characteristicType === type)) ||
              Array.from(document.querySelectorAll('#characteristic-list select[data-field="characteristicType"]')).some((select) => select.value === type);
            if (used) {
              settingsStatus.className = "error";
              settingsStatus.textContent = t("Typ „{0}“ se používá u některého dílu a nelze jej odebrat.", type);
              return;
            }
            if (!window.confirm(t("Opravdu odebrat typ charakteristiky „{0}“?", type))) return;
            syncDfqEditorDraft();
            delete dfqTypeSettingsDraft[type];
            const remaining = Object.entries(readCharacteristicTypeK2009Inputs()).filter(([name]) => name !== type);
            const values = Object.fromEntries(remaining);
            renderCharacteristicTypeK2009Settings(values);
            renderDfqTypeSelector(values);
            renderDfqFields();
            renderPlaceholderReference();
            settingsStatus.className = "";
            settingsStatus.textContent = t("Změnu potvrďte uložením nastavení DFQ.");
          });
          row.append(remove);
        }
        container.append(row);
      }
    }

    function createSettingInput(labelText, value, name) {
      const wrapper = document.createElement("div");
      wrapper.className = "field";
      const label = document.createElement("label");
      label.textContent = labelText;
      const input = document.createElement("input");
      input.name = name;
      input.value = value;
      input.autocomplete = "off";
      wrapper.append(label, input);
      return { wrapper, input };
    }

    function collectSettings() {
      return Array.from(settingsList.children, (row) => ({
        code: row.querySelector('input[name="code"]').value.trim(),
        value: row.querySelector('input[name="value"]').value,
        group: row.querySelector("select").value
      }));
    }

    function readCharacteristicTypeK2009Inputs() {
      return Object.fromEntries(
        Array.from(document.querySelectorAll("#characteristic-type-k2009-settings input"), (input) => [
          input.dataset.characteristicType,
          input.value
        ])
      );
    }

    function collectCharacteristicTypeK2009() {
      return validateCharacteristicTypeK2009(readCharacteristicTypeK2009Inputs());
    }

    function validateBackup(data) {
      if (!data || data.format !== "schlote-dfq-settings" || ![1, 2, 3, 4].includes(data.version) ||
          !Array.isArray(data.parts) ||
          !Array.isArray(data.dfqSettings) || typeof data.selectedPartId !== "string") {
        throw new Error(t("Soubor není platná záloha nastavení programu."));
      }

      data.filenameTemplate = validateFilenameTemplate(data.filenameTemplate ?? DEFAULT_FILENAME_TEMPLATE);
      data.pdfFilenameTemplate = validateFilenameTemplate(
        data.pdfFilenameTemplate ?? DEFAULT_PDF_FILENAME_TEMPLATE,
        "PDF"
      );
      data.pdfHeaderTitle = validatePdfHeaderText(
        data.pdfHeaderTitle ?? DEFAULT_PDF_HEADER_TITLE,
        t("Hlavní nadpis PDF"),
        80
      );
      data.pdfHeaderSubtitle = validatePdfHeaderText(
        data.pdfHeaderSubtitle ?? DEFAULT_PDF_HEADER_SUBTITLE,
        t("Podnadpis PDF"),
        120
      );
      if (data.dfqSubfolderName === undefined) {
        const legacySubfolderSetting = data.dfqUseFg4Subfolder ?? false;
        if (typeof legacySubfolderSetting !== "boolean") {
          throw new Error(t("Záloha obsahuje neplatné nastavení podsložky."));
        }
        data.dfqSubfolderName = legacySubfolderSetting ? "FG4" : "";
      }
      data.dfqSubfolderName = validateDfqSubfolderName(data.dfqSubfolderName);
      if (data.theme !== undefined && !["light", "dark"].includes(data.theme)) {
        throw new Error(t("Záloha obsahuje neplatné nastavení vzhledu."));
      }
      if (data.palette !== undefined && !SUPPORTED_PALETTES.includes(data.palette)) {
        throw new Error(t("Záloha obsahuje neplatné nastavení vzhledu."));
      }
      if (data.adminName !== undefined) {
        if (typeof data.adminName !== "string") {
          throw new Error(t("Záloha obsahuje neplatné jméno správce."));
        }
        data.adminName = safeLine(data.adminName, t("Jméno hlavního správce"));
      }
      if (data.generateDfq !== undefined && typeof data.generateDfq !== "boolean") {
        throw new Error(t("Záloha obsahuje neplatné nastavení generování výstupů."));
      }
      if (data.generatePdf !== undefined && typeof data.generatePdf !== "boolean") {
        throw new Error(t("Záloha obsahuje neplatné nastavení generování výstupů."));
      }
      data.dfqParentPath = safeLine(
        typeof data.dfqParentPath === "string" ? data.dfqParentPath : DEFAULT_DFQ_PARENT_PATH,
        t("Výchozí složka pro ukládání DFQ")
      );
      if (!data.dfqParentPath) {
        throw new Error(t("Záloha neobsahuje výchozí složku pro ukládání DFQ."));
      }
      if (data.version >= 2 && (!data.characteristicTypeK2009 ||
          !Object.hasOwn(data.characteristicTypeK2009, BINARY_CHARACTERISTIC_TYPE))) {
        throw new Error(t("Nastavení typů charakteristik a hodnot K2009 není platné."));
      }
      data.characteristicTypeK2009 = validateCharacteristicTypeK2009(
        data.version === 1 ? (data.characteristicTypeK2009 ?? defaultCharacteristicTypeK2009) : data.characteristicTypeK2009
      );
      for (const part of data.parts) {
        if (part && Array.isArray(part.characteristics)) {
          migrateCharacteristicUnits(part);
          migrateCharacteristicNominal(part.characteristics);
        }
      }
      const backupOperators = data.operators ?? [...defaultOperators];
      if (!Array.isArray(backupOperators) ||
          !backupOperators.every((name) => typeof name === "string")) {
        throw new Error(t("Záloha obsahuje neplatný seznam obsluh."));
      }
      data.operators = backupOperators.map((name, index) => safeLine(name, t("Obsluha {0}", index + 1)));
      if (data.operators.some((name) => !name) ||
          new Set(data.operators.map((name) => name.toLowerCase())).size !== data.operators.length) {
        throw new Error(t("Záloha obsahuje prázdné nebo duplicitní jméno obsluhy."));
      }

      const ids = new Set();
      for (const [index, part] of data.parts.entries()) {
        if (!part || typeof part.id !== "string" || !part.id || ids.has(part.id) ||
            typeof part.name !== "string" || !part.name.trim() ||
            !part.header || typeof part.header !== "object" || Array.isArray(part.header) ||
            !headerFields.every(([key]) => typeof part.header[key] === "string") ||
            !Array.isArray(part.characteristics) ||
            !part.characteristics.every((characteristic) =>
              characteristic && typeof characteristic === "object" && characteristicFields.every(([key]) => typeof characteristic[key] === "string")
            )) {
          throw new Error(t("Záloha obsahuje neplatná data u dílu {0}.", index + 1));
        }
        ids.add(part.id);
        part.name = safeLine(part.name, t("Název dílu {0}", index + 1));
        part.dmcSample = typeof part.dmcSample === "string" ? safeLine(part.dmcSample, t("Vzorový DMC kód")) : "";
        for (const [key, label] of headerFields) {
          part.header[key] = safeLine(part.header[key], label);
        }
        validateCharacteristics(part.characteristics, data.characteristicTypeK2009);
      }
      if ((data.parts.length === 0 && data.selectedPartId !== "") ||
          (data.parts.length > 0 && !ids.has(data.selectedPartId))) {
        throw new Error(t("Záloha odkazuje na neexistující vybraný díl."));
      }
      if (!data.dfqSettings.every((setting) =>
        setting && typeof setting.code === "string" && typeof setting.value === "string" &&
        ["header", "characteristic", "result"].includes(setting.group)
      )) {
        throw new Error(t("Záloha obsahuje neplatné nastavení polí DFQ."));
      }
      validateSettings(data.dfqSettings);
      data.dfqTypeSettings = data.version === 1
        ? createDfqTypeSettings(data.dfqSettings, data.characteristicTypeK2009)
        : validateDfqTypeSettings(data.dfqTypeSettings, data.characteristicTypeK2009, data.dfqSettings.filter((setting) => setting.group === "header"));
      if (data.version < 3) {
        ({ settings: data.dfqSettings, typeSettings: data.dfqTypeSettings } = migrateK2004(data.dfqSettings, data.dfqTypeSettings));
        ({ settings: data.dfqSettings, typeSettings: data.dfqTypeSettings } = configureQdasProfiles(data.dfqSettings, data.dfqTypeSettings));
      }
      if (data.version < 4) {
        migrateUpperToleranceSettings(data.dfqSettings, data.dfqTypeSettings);
      }
      return data;
    }

    function persistDfqConfiguration(settings, nextFilenameTemplate, typeK2009Values, nextDfqSubfolderName, nextTypeSettings) {
      const entries = [
        [DFQ_SHARED_SETTINGS_STORAGE_KEY, JSON.stringify(settings)],
        [DFQ_TYPE_SETTINGS_STORAGE_KEY, JSON.stringify(nextTypeSettings)],
        [DFQ_PROFILE_VERSION_STORAGE_KEY, "4"],
        [FILENAME_TEMPLATE_STORAGE_KEY, nextFilenameTemplate],
        [CHARACTERISTIC_TYPE_K2009_STORAGE_KEY, JSON.stringify(typeK2009Values)],
        [DFQ_SUBFOLDER_NAME_STORAGE_KEY, nextDfqSubfolderName]
      ];
      let previousValues;
      try {
        previousValues = entries.map(([key]) => localStorage.getItem(key));
        for (const [key, value] of entries) {
          localStorage.setItem(key, value);
        }
      } catch (error) {
        if (previousValues) {
          for (const [index, [key]] of entries.entries()) {
            try {
              if (previousValues[index] === null) {
                localStorage.removeItem(key);
              } else {
                localStorage.setItem(key, previousValues[index]);
              }
            } catch {
              throw new Error(t("Uložení se nezdařilo a původní nastavení se nepodařilo plně obnovit: {0}", error.message));
            }
          }
        }
        throw new Error(t("Nastavení se nepodařilo uložit: {0}", error.message));
      }
    }

    function persistPdfHeader(title, subtitle) {
      const entries = [
        [PDF_HEADER_TITLE_STORAGE_KEY, title],
        [PDF_HEADER_SUBTITLE_STORAGE_KEY, subtitle]
      ];
      let previousValues;
      try {
        previousValues = entries.map(([key]) => localStorage.getItem(key));
        for (const [key, value] of entries) {
          localStorage.setItem(key, value);
        }
      } catch (error) {
        if (previousValues) {
          for (const [index, [key]] of entries.entries()) {
            try {
              if (previousValues[index] === null) {
                localStorage.removeItem(key);
              } else {
                localStorage.setItem(key, previousValues[index]);
              }
            } catch {
              throw new Error(t("Uložení hlavičky PDF se nezdařilo a původní hodnoty se nepodařilo plně obnovit: {0}", error.message));
            }
          }
        }
        throw new Error(t("Hlavičku PDF se nepodařilo uložit: {0}", error.message));
      }
    }

    function persistImportedBackup(data) {
      const entries = [
        [PARTS_STORAGE_KEY, JSON.stringify(data.parts)],
        [`${PARTS_STORAGE_KEY}-selected`, data.selectedPartId],
        [DFQ_SHARED_SETTINGS_STORAGE_KEY, JSON.stringify(data.dfqSettings)],
        [DFQ_TYPE_SETTINGS_STORAGE_KEY, JSON.stringify(data.dfqTypeSettings)],
        [DFQ_PROFILE_VERSION_STORAGE_KEY, "4"],
        [FILENAME_TEMPLATE_STORAGE_KEY, data.filenameTemplate],
        [PDF_FILENAME_TEMPLATE_STORAGE_KEY, data.pdfFilenameTemplate],
        [PDF_HEADER_TITLE_STORAGE_KEY, data.pdfHeaderTitle],
        [PDF_HEADER_SUBTITLE_STORAGE_KEY, data.pdfHeaderSubtitle],
        [DFQ_PARENT_PATH_STORAGE_KEY, data.dfqParentPath],
        [DFQ_SUBFOLDER_NAME_STORAGE_KEY, data.dfqSubfolderName],
        [OPERATORS_STORAGE_KEY, JSON.stringify(data.operators)],
        [CHARACTERISTIC_TYPE_K2009_STORAGE_KEY, JSON.stringify(data.characteristicTypeK2009)],
        [GENERATE_DFQ_STORAGE_KEY, data.generateDfq === false ? "false" : "true"],
        [GENERATE_PDF_STORAGE_KEY, data.generatePdf === false ? "false" : "true"]
      ];
      if (data.theme !== undefined) {
        entries.push([THEME_STORAGE_KEY, data.theme]);
      }
      if (data.palette !== undefined) {
        entries.push([PALETTE_STORAGE_KEY, data.palette]);
      }
      if (typeof data.adminName === "string" && data.adminName.trim() && typeof ADMIN_NAME_STORAGE_KEY === "string") {
        entries.push([ADMIN_NAME_STORAGE_KEY, data.adminName.trim()]);
      }
      let previousValues;
      try {
        previousValues = entries.map(([key]) => localStorage.getItem(key));
        for (const [key, value] of entries) {
          localStorage.setItem(key, value);
        }
      } catch (error) {
        if (previousValues) {
          for (const [index, [key]] of entries.entries()) {
            try {
              if (previousValues[index] === null) {
                localStorage.removeItem(key);
              } else {
                localStorage.setItem(key, previousValues[index]);
              }
            } catch {
              throw new Error(t("Import se nezdařil a původní nastavení se nepodařilo plně obnovit: {0}", error.message));
            }
          }
        }
        throw new Error(t("Nastavení se nepodařilo uložit: {0}", error.message));
      }
    }

