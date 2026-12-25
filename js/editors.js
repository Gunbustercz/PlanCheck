"use strict";

    function formatPartDate(date = new Date()) {
      const pad = (value) => String(value).padStart(2, "0");
      return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()}`;
    }

    function renderPartHeaderFields() {
      const container = document.querySelector("#part-header-fields");
      container.replaceChildren();
      const part = editedPart();
      const dmcInput = document.querySelector("#part-dmc-sample");
      if (!part) {
        if (dmcInput) dmcInput.value = "";
        return;
      }
      if (dmcInput) {
        dmcInput.value = typeof part.dmcSample === "string" ? part.dmcSample : "";
      }
      for (const [key, labelText] of headerFields) {
        const wrapper = document.createElement("div");
        wrapper.className = "field";
        const label = document.createElement("label");
        const input = document.createElement(key === "operator" ? "select" : "input");
        input.name = key;
        if (key === "operator") {
          if (operators.length === 0) {
            const option = document.createElement("option");
            option.value = "";
            option.textContent = t("Přidejte obsluhu v nastavení");
            input.append(option);
          }
          for (const name of operators) {
            const option = document.createElement("option");
            option.value = name;
            option.textContent = name;
            input.append(option);
          }
          input.value = resolveOperator(part.header[key] ?? "");
        } else {
          input.value = part.header[key] ?? "";
          input.autocomplete = "off";
          if (key === "firstIssueDate") {
            input.readOnly = true;
            input.title = t("Nastavuje se automaticky při založení dílu.");
          } else if (key === "changeDate") {
            input.readOnly = true;
            input.title = t("Aktualizuje se automaticky při každé změně dílu.");
          }
        }
        label.textContent = labelText;
        label.htmlFor = `part-header-${key}`;
        input.id = label.htmlFor;
        wrapper.append(label, input);
        container.append(wrapper);
      }
    }

    function renderCharacteristicTypeOptions(select, selectedType) {
      select.replaceChildren();
      const types = Object.keys(characteristicTypeK2009);
      for (const type of types) {
        const option = document.createElement("option");
        option.value = type;
        option.textContent = displayCharacteristicType(type);
        select.append(option);
      }
      if (!types.includes(selectedType)) {
        const option = document.createElement("option");
        option.value = selectedType;
        option.textContent = t("{0} (nepodporovaný typ)", selectedType);
        select.append(option);
      }
      select.value = selectedType;
    }

    let characteristicsDraft = null;
    let characteristicsDraftPartId = "";

    function resetCharacteristicsDraft() {
      characteristicsDraft = null;
      characteristicsDraftPartId = "";
    }

    function getCharacteristicsDraft(part) {
      if (!part) {
        return [];
      }
      if (characteristicsDraftPartId !== part.id || !Array.isArray(characteristicsDraft)) {
        characteristicsDraftPartId = part.id;
        characteristicsDraft = structuredClone(part.characteristics);
      }
      return characteristicsDraft;
    }

    function renderCharacteristics(resetDraft = false) {
      const list = document.querySelector("#characteristic-list");
      list.replaceChildren();
      const part = editedPart();
      if (!part) {
        resetCharacteristicsDraft();
        return;
      }
      if (resetDraft) {
        resetCharacteristicsDraft();
      }
      const draft = getCharacteristicsDraft(part);
      for (const [index, characteristic] of draft.entries()) {
        const row = document.createElement("div");
        row.className = "characteristic-row";
        const fieldLabels = new Map(characteristicFields);
        const identityGrid = document.createElement("div");
        identityGrid.className = "characteristic-identity-grid";
        const identityFields = ["number", "name", "measuredQuantity", "characteristicType", "class"];
        for (const field of identityFields) {
          const wrapper = document.createElement("div");
          wrapper.className = `field field-${field}`;
          if (field === "name") wrapper.classList.add("name-field");
          const label = document.createElement("label");
          const input = document.createElement(field === "characteristicType" ? "select" : "input");
          input.dataset.field = field;
          if (field === "characteristicType") {
            const existingType = characteristic[field] ?? "Drsnost";
            renderCharacteristicTypeOptions(input, existingType);
          } else {
            input.value = characteristic[field] ?? "";
            input.autocomplete = "off";
          }
          label.textContent = field === "name" ? t("Název / popis") : (field === "number" ? t("Číslo") : fieldLabels.get(field));
          label.title = fieldLabels.get(field) || "";
          label.htmlFor = `characteristic-${index}-${field}`;
          input.id = label.htmlFor;
          wrapper.append(label, input);
          identityGrid.append(wrapper);
        }
        row.append(identityGrid);
        const bottomBar = document.createElement("div");
        bottomBar.className = "characteristic-bottom-bar";
        const toleranceBlock = document.createElement("div");
        toleranceBlock.className = "tolerance-block";
        for (const field of ["unit", "lowerLimit", "upperLimit", "nominalValue"]) {
          const wrapper = document.createElement("div");
          wrapper.className = "field";
          const label = document.createElement("label");
          const input = document.createElement("input");
          input.dataset.field = field;
          input.value = characteristic[field] ?? "";
          input.autocomplete = "off";
          label.textContent = fieldLabels.get(field);
          label.htmlFor = `characteristic-${index}-${field}`;
          input.id = label.htmlFor;
          wrapper.append(label, input);
          toleranceBlock.append(wrapper);
        }
        const cpkWrapper = document.createElement("div");
        cpkWrapper.className = "field";
        const cpkLabel = document.createElement("label");
        cpkLabel.textContent = t("Cílové Cpk");
        cpkLabel.htmlFor = `characteristic-${index}-cpkTarget`;
        const cpkSelect = document.createElement("select");
        cpkSelect.id = cpkLabel.htmlFor;
        cpkSelect.dataset.field = "cpkTarget";
        const currentCpkTarget = typeof normalizeCpkTarget === "function"
          ? normalizeCpkTarget(characteristic.cpkTarget)
          : (characteristic.cpkTarget || "1.33");
        for (const optVal of (typeof CPK_TARGET_OPTIONS !== "undefined" ? CPK_TARGET_OPTIONS : ["1", "1.33", "1.67"])) {
          const opt = document.createElement("option");
          opt.value = optVal;
          opt.textContent = optVal;
          opt.selected = optVal === currentCpkTarget;
          cpkSelect.append(opt);
        }
        cpkWrapper.append(cpkLabel, cpkSelect);
        toleranceBlock.append(cpkWrapper);
        const typeSelect = row.querySelector('select[data-field="characteristicType"]');
        const updateToleranceFields = () => {
          toleranceBlock.hidden = typeSelect.value === BINARY_CHARACTERISTIC_TYPE;
        };
        typeSelect.addEventListener("change", updateToleranceFields);
        updateToleranceFields();
        const actionsGroup = document.createElement("div");
        actionsGroup.className = "characteristic-row-actions";
        for (const [direction, offset, symbol] of [["up", -1, "↑"], ["down", 1, "↓"]]) {
          const moveButton = document.createElement("button");
          moveButton.type = "button";
          moveButton.className = "secondary characteristic-move-btn";
          moveButton.textContent = symbol;
          moveButton.disabled = (offset < 0 && index === 0) || (offset > 0 && index === draft.length - 1);
          moveButton.setAttribute("aria-label", direction === "up"
            ? t("Posunout charakteristiku na řádku {0} nahoru", index + 1)
            : t("Posunout charakteristiku na řádku {0} dolů", index + 1));
          moveButton.addEventListener("click", () => {
            const next = collectCharacteristics();
            const targetIndex = index + offset;
            if (targetIndex < 0 || targetIndex >= next.length) return;
            [next[index], next[targetIndex]] = [next[targetIndex], next[index]];
            characteristicsDraftPartId = part.id;
            characteristicsDraft = next;
            renderCharacteristics();
          });
          actionsGroup.append(moveButton);
        }
        const removeButton = document.createElement("button");
        removeButton.type = "button";
        removeButton.className = "danger characteristic-remove-btn";
        removeButton.textContent = t("Odebrat");
        removeButton.addEventListener("click", () => {
          const targetPartId = part.id;
          const next = collectCharacteristics();
          const removed = structuredClone(next[index]);
          if (!removed) {
            return;
          }
          if (!window.confirm(t("Opravdu odebrat charakteristiku „{0}“?", removed.name || removed.number || index + 1))) {
            return;
          }
          next.splice(index, 1);
          characteristicsDraftPartId = targetPartId;
          characteristicsDraft = next;
          renderCharacteristics();
          showSettingsSaveToast(t("Charakteristika byla odebrána."), false, () => {
            const switchedAway = editedPartId !== targetPartId;
            if (switchedAway) {
              const targetPart = parts.find((entry) => entry.id === targetPartId);
              if (!targetPart) {
                return;
              }
              editedPartId = targetPartId;
              selectedPartId = targetPartId;
              characteristicsDraftPartId = targetPartId;
              characteristicsDraft = structuredClone(targetPart.characteristics);
              renderPartOptions();
              renderPartHeaderFields();
            }
            const restored = !switchedAway && editedPartId === targetPartId && characteristicsDraftPartId === targetPartId
              ? collectCharacteristics()
              : structuredClone(characteristicsDraft || []);
            restored.splice(Math.min(index, restored.length), 0, removed);
            characteristicsDraftPartId = targetPartId;
            characteristicsDraft = restored;
            renderCharacteristics();
            characteristicsStatus.textContent = t("Smazání charakteristiky bylo vráceno zpět.");
            characteristicsStatus.className = "hint success";
          });
        });
        actionsGroup.append(removeButton);
        bottomBar.append(toleranceBlock, actionsGroup);
        row.append(bottomBar);
        list.append(row);
      }
      renderPartList();
    }

    function collectCharacteristics() {
      return Array.from(document.querySelector("#characteristic-list").children, (row) => {
        const characteristic = Object.fromEntries(Array.from(row.querySelectorAll("[data-field]"), (input) => [
          input.dataset.field,
          input.value.trim()
        ]));
        characteristic.description = characteristic.name;
        return characteristic;
      });
    }

    function validateCharacteristics(characteristics, typeValues = characteristicTypeK2009) {
      if (characteristics.length === 0) {
        throw new Error(t("Díl musí mít alespoň jednu měřenou charakteristiku."));
      }
      for (const [index, characteristic] of characteristics.entries()) {
        const label = t("charakteristika {0}", index + 1);
        if (!characteristic.number || !characteristic.name) {
          throw new Error(t("Vyplňte číslo a název pro {0}.", label));
        }
        if (!characteristic.characteristicType?.trim()) {
          throw new Error(t("Vyplňte typ charakteristiky pro {0}.", label));
        }
        if (!Object.hasOwn(typeValues, characteristic.characteristicType)) {
          throw new Error(t("Vyberte podporovaný typ charakteristiky pro {0}.", label));
        }
        characteristic.description = characteristic.name;
        if (characteristic.characteristicType === BINARY_CHARACTERISTIC_TYPE) {
          characteristic.unit = "";
          characteristic.lowerLimit = "0.000";
          characteristic.upperLimit = "0.000";
          characteristic.nominalValue = "0.000";
          characteristic.cpkTarget = "";
        } else {
          if (!characteristic.unit?.trim()) {
            throw new Error(t("Vyplňte jednotku pro {0}.", label));
          }
          const rawLower = String(characteristic.lowerLimit ?? "").trim();
          const rawUpper = String(characteristic.upperLimit ?? "").trim();
          if (rawLower === "" && rawUpper === "") {
            throw new Error(t("Vyplňte alespoň dolní nebo horní toleranční mez pro {0}.", label));
          }
          for (const key of ["lowerLimit", "upperLimit", "nominalValue"]) {
            const rawVal = String(characteristic[key] ?? "").trim();
            if (rawVal === "") {
              characteristic[key] = "";
              continue;
            }
            const normalized = rawVal.replace(",", ".");
            const parsed = Number(normalized);
            if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(normalized) || !Number.isFinite(parsed) || Math.abs(parsed) >= 1e15) {
              throw new Error(t("Pole „{0}“ u {1} musí být číslo.", characteristicFields.find(([field]) => field === key)[1], label));
            }
            characteristic[key] = formatDfqDecimal(normalized);
          }
          if (characteristic.lowerLimit !== "" && characteristic.upperLimit !== "" &&
              Number(characteristic.lowerLimit) > Number(characteristic.upperLimit)) {
            throw new Error(t("Dolní toleranční mez u {0} nesmí být vyšší než horní toleranční mez.", label));
          }
          const rawCpk = String(characteristic.cpkTarget ?? "").trim().replace(",", ".");
          characteristic.cpkTarget = (rawCpk === "1" || rawCpk === "1.67" || rawCpk === "1.33") ? rawCpk : "1.33";
        }
        for (const [key, value] of Object.entries(characteristic)) {
          characteristic[key] = safeLine(value, `${label} – ${key}`);
        }
      }
    }

    function showSettingsTab(tab) {
      for (const name of ["parts", "header", "characteristics", "operators", "dfq", "pdf", "appearance", "security", "backup"]) {
        const panel = document.querySelector(`#${name}-panel`);
        const btn = document.querySelector(`[data-settings-tab="${name}"]`);
        if (panel) panel.hidden = name !== tab;
        if (btn) btn.setAttribute("aria-pressed", String(name === tab));
      }
      if (tab === "pdf") {
        schedulePdfPreviewRefresh();
      } else {
        clearPdfPreview(document.querySelector("#pdf-preview-pages"));
      }
    }

    document.querySelector("#refresh-pdf-preview").addEventListener("click", refreshPdfPreview);
    let preScanSerialSnapshot = { partId: "", serial: "" };
    document.querySelector("#serial-number").addEventListener("focus", (event) => {
      preScanSerialSnapshot = { partId: selectedPartId, serial: event.currentTarget.value };
    });
    document.querySelector("#serial-number").addEventListener("input", () => {
      if (!isScannerModeEnabled()) {
        preScanSerialSnapshot = { partId: selectedPartId, serial: form.elements.serialNumber.value };
      }
      saveMeasurementDraft(selectedPartId);
      schedulePdfPreviewRefresh();
    });
    document.querySelector("#operator").addEventListener("change", () => {
      saveMeasurementDraft(selectedPartId);
      schedulePdfPreviewRefresh();
    });
    document.querySelector("#measurements").addEventListener("input", () => {
      saveMeasurementDraft(selectedPartId);
      schedulePdfPreviewRefresh();
    });

    document.querySelector("#part-select").addEventListener("change", (event) => {
      const previousPartId = selectedPartId;
      const currentSerial = (form.elements.serialNumber.value || "").trim();
      const hasTypedValues = [...measurements.querySelectorAll('[name^="value-"]')].some((input) => input.value.trim() !== "");
      const carryOverDmcSerial = Boolean(
        lastAutoSwitchedDmcSerial &&
        currentSerial === lastAutoSwitchedDmcSerial &&
        !hasTypedValues &&
        previousPartId !== event.target.value
      );
      lastAutoSwitchedDmcSerial = "";
      const hadUnsaved = !carryOverDmcSerial && hasUnsavedMeasurementData();
      if (previousPartId && previousPartId !== event.target.value) {
        if (carryOverDmcSerial) {
          clearMeasurementDraft(previousPartId);
        } else {
          saveMeasurementDraft(previousPartId);
        }
      }
      selectedPartId = event.target.value;
      editedPartId = selectedPartId;
      persistParts();
      renderPartOptions();
      renderPartHeaderFields();
      renderCharacteristics();
      renderMeasurements();
      form.elements.serialNumber.value = "";
      status.textContent = "";
      status.className = "";
      const restored = restoreMeasurementDraft(selectedPartId);
      if (carryOverDmcSerial && !restored) {
        form.elements.serialNumber.value = currentSerial;
        saveMeasurementDraft(selectedPartId);
      } else if (!restored && hadUnsaved && previousPartId !== selectedPartId) {
        status.className = "hint";
        status.textContent = t("Rozpracované měření pro předchozí díl zůstalo uloženo jako koncept.");
      }
      schedulePdfPreviewRefresh();
    });

    document.querySelector("#settings-part-select").addEventListener("change", (event) => {
      editedPartId = event.target.value;
      selectedPartId = editedPartId;
      persistParts();
      renderPartOptions();
      renderPartHeaderFields();
      renderCharacteristics(true);
      renderMeasurements();
      form.elements.serialNumber.value = "";
      restoreMeasurementDraft(selectedPartId);
      status.textContent = "";
      status.className = "";
      schedulePdfPreviewRefresh();
    });

    document.querySelectorAll("[data-settings-tab]").forEach((button) => {
      button.addEventListener("click", () => showSettingsTab(button.dataset.settingsTab));
    });

    document.querySelector("#add-operator").addEventListener("click", () => {
      operatorsStatus.className = "hint";
      try {
        const input = document.querySelector("#new-operator");
        const name = safeLine(input.value, t("Jméno obsluhy"));
        if (!name) {
          throw new Error(t("Zadejte jméno obsluhy."));
        }
        if (operators.some((operator) => operator.toLowerCase() === name.toLowerCase())) {
          throw new Error(t("Tato obsluha už je v seznamu."));
        }
        const nextOperators = [...operators, name];
        persistOperators(nextOperators);
        operators = nextOperators;
        renderOperatorList();
        renderOperatorOptions(form.elements.operator.value);
        renderPartHeaderFields();
        updateMeasurementAvailability();
        input.value = "";
        operatorsStatus.textContent = t("Obsluha „{0}“ byla přidána.", name);
        operatorsStatus.className = "hint success";
      } catch (error) {
        operatorsStatus.textContent = error.message;
        operatorsStatus.className = "hint error";
      }
    });

    function requestTextInput(title, label, value = "") {
      if (textPromptResolver) {
        throw new Error(t("Jiný vstupní dialog už je otevřený."));
      }
      document.querySelector("#text-prompt-title").textContent = title;
      document.querySelector("#text-prompt-label").textContent = label;
      textPromptInput.value = value;
      textPromptInput.setCustomValidity("");
      return new Promise((resolve) => {
        textPromptResolver = resolve;
        textPromptDialog.showModal();
        textPromptInput.focus();
        textPromptInput.select();
      });
    }

    function closeTextInput(value = null) {
      if (!textPromptResolver) {
        return;
      }
      const resolve = textPromptResolver;
      textPromptResolver = null;
      textPromptDialog.close();
      textPromptInput.value = "";
      resolve(value);
    }

    textPromptForm.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!textPromptInput.value.trim()) {
        textPromptInput.setCustomValidity(t("Zadejte hodnotu."));
        textPromptInput.reportValidity();
        return;
      }
      textPromptInput.setCustomValidity("");
      closeTextInput(textPromptInput.value);
    });
    textPromptInput.addEventListener("input", () => textPromptInput.setCustomValidity(""));
    document.querySelector("#text-prompt-cancel").addEventListener("click", () => closeTextInput());
    textPromptDialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      closeTextInput();
    });

    async function editOperator(index) {
      const currentName = operators[index];
      if (currentName === undefined) {
        return;
      }
      operatorsStatus.className = "hint";
      try {
        const enteredName = await requestTextInput(t("Upravit obsluhu"), t("Jméno obsluhy"), currentName);
        if (enteredName === null) {
          return;
        }
        const name = safeLine(enteredName, t("Jméno obsluhy"));
        if (!name) {
          throw new Error(t("Zadejte jméno obsluhy."));
        }
        if (operators.some((operator, itemIndex) =>
          itemIndex !== index && operator.toLowerCase() === name.toLowerCase())) {
          throw new Error(t("Tato obsluha už je v seznamu."));
        }

        const previousOperators = operators;
        const previousParts = parts;
        operators = operators.map((operator, itemIndex) => itemIndex === index ? name : operator);
        parts = parts.map((part) => part.header.operator === currentName
          ? { ...part, header: { ...part.header, operator: name } }
          : part);
        try {
          persistParts();
          persistOperators();
        } catch (error) {
          operators = previousOperators;
          parts = previousParts;
          try {
            persistParts();
            persistOperators();
          } catch (rollbackError) {
            throw new Error(t("{0} (obnovení původních údajů selhalo: {1})", error.message, rollbackError.message));
          }
          throw error;
        }

        renderOperatorList();
        renderOperatorOptions(form.elements.operator.value === currentName ? name : form.elements.operator.value);
        renderPartOptions();
        renderPartHeaderFields();
        operatorsStatus.textContent = t("Obsluha „{0}“ byla přejmenována na „{1}“.", currentName, name);
        operatorsStatus.className = "hint success";
      } catch (error) {
        renderOperatorList();
        renderOperatorOptions(form.elements.operator.value);
        operatorsStatus.textContent = t("Obsluhu se nepodařilo upravit: {0}", error.message);
        operatorsStatus.className = "hint error";
      }
    }

    function removeOperator(index) {
      operatorsStatus.className = "hint";
      const removedName = operators[index];
      if (removedName === undefined) {
        return;
      }
      if (!window.confirm(t("Odebrat obsluhu „{0}“ ze seznamu?", removedName))) {
        return;
      }
      const nextOperators = operators.filter((_name, itemIndex) => itemIndex !== index);
      try {
        persistOperators(nextOperators);
        operators = nextOperators;
        renderOperatorList();
        renderOperatorOptions(currentPart()?.header.operator || "");
        renderPartHeaderFields();
        updateMeasurementAvailability();
        operatorsStatus.textContent = t("Obsluha „{0}“ byla odebrána.", removedName);
        operatorsStatus.className = "hint success";
        showSettingsSaveToast(t("Obsluha „{0}“ byla odebrána.", removedName), false, () => {
          if (!operators.some((existing) => existing.toLocaleLowerCase("cs") === removedName.toLocaleLowerCase("cs"))) {
            const insertAt = Math.min(index, operators.length);
            operators = [...operators.slice(0, insertAt), removedName, ...operators.slice(insertAt)];
          }
          persistOperators();
          renderOperatorList();
          renderOperatorOptions(currentPart()?.header.operator || "");
          renderPartHeaderFields();
          updateMeasurementAvailability();
          operatorsStatus.textContent = t("Smazání obsluhy „{0}“ bylo vráceno zpět.", removedName);
          operatorsStatus.className = "hint success";
        });
      } catch (error) {
        renderOperatorList();
        renderOperatorOptions(currentPart()?.header.operator || "");
        renderPartHeaderFields();
        updateMeasurementAvailability();
        operatorsStatus.textContent = t("Seznam obsluh se nepodařilo uložit: {0}", error.message);
        operatorsStatus.className = "hint error";
      }
    }

    document.querySelector("#add-part").addEventListener("click", async () => {
      partsStatus.className = "hint";
      try {
        const name = await requestTextInput(t("Založit nový díl"), t("Označení nového dílu"));
        if (name === null) {
          return;
        }
        const cleanName = safeLine(name, t("Označení dílu"));
        if (!cleanName) {
          throw new Error(t("Zadejte označení nového dílu."));
        }
        const id = `part-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        const today = formatPartDate();
        const part = {
          id,
          name: cleanName,
          dmcSample: "",
          header: {
            ...Object.fromEntries(headerFields.map(([key]) => [key, ""])),
            partName: cleanName,
            firstIssueDate: today,
            changeDate: today,
            operator: operators[0] || ""
          },
          characteristics: []
        };
        const nextParts = [...parts, part];
        persistParts(nextParts, id);
        parts = nextParts;
        selectedPartId = id;
        editedPartId = id;
        renderPartOptions();
        renderPartHeaderFields();
        renderCharacteristics(true);
        renderMeasurements();
        form.elements.serialNumber.value = "";
        partsStatus.textContent = t("Nový díl byl založen. Doplňte jeho hlavičku a zkontrolujte charakteristiky.");
        partsStatus.className = "hint success";
        showSettingsTab("header");
      } catch (error) {
        partsStatus.textContent = t("Nový díl se nepodařilo založit: {0}", error.message);
        partsStatus.className = "hint error";
      }
    });

    document.querySelector("#save-part-header").addEventListener("click", () => {
      partsStatus.className = "hint";
      const feedback = document.querySelector("#header-save-feedback");
      feedback.className = "save-feedback";
      feedback.textContent = "";
      try {
        const part = editedPart();
        if (!part) {
          throw new Error(t("Nejprve založte díl."));
        }
        const header = Object.fromEntries(Array.from(
          document.querySelector("#part-header-fields").querySelectorAll("input, select"),
          (input) => [input.name, safeLine(input.value, input.labels?.[0]?.textContent || input.name)]
        ));
        if (!header.partName) {
          throw new Error(t("Vyplňte označení dílu."));
        }
        const today = formatPartDate();
        header.firstIssueDate = (part.header?.firstIssueDate || "").trim() || today;
        header.changeDate = today;
        const dmcInput = document.querySelector("#part-dmc-sample");
        const dmcSample = dmcInput ? safeLine(dmcInput.value, t("Vzorový DMC kód")) : (part.dmcSample || "");
        part.header = header;
        part.name = header.partName;
        part.dmcSample = dmcSample;
        if (dmcInput) dmcInput.value = dmcSample;
        persistParts();
        renderPartOptions();
        renderPartHeaderFields();
        if (selectedPartId === part.id) {
          saveMeasurementDraft(selectedPartId);
          renderMeasurements();
          restoreMeasurementDraft(selectedPartId);
        }
        const unsupported = generateDfq && typeof findUnsupportedWindows1250Chars === "function"
          ? findUnsupportedWindows1250Chars(Object.values(header))
          : [];
        if (unsupported.length > 0) {
          partsStatus.textContent = t("Hlavička dílu byla uložena. Pozor: znaky {0} nelze uložit do souboru DFQ (Windows-1250).", unsupported.join(" "));
          partsStatus.className = "hint error";
          feedback.textContent = t("Uloženo");
          feedback.className = "save-feedback success";
          showSettingsSaveToast(t("Hlavička uložena (znaky mimo Windows-1250: {0}).", unsupported.join(" ")), true);
        } else {
          partsStatus.textContent = t("Hlavička dílu byla uložena.");
          partsStatus.className = "hint success";
          feedback.textContent = t("Uloženo");
          feedback.className = "save-feedback success";
          showSettingsSaveToast(t("Hlavička dílu byla uložená."));
        }
      } catch (error) {
        partsStatus.textContent = error.message;
        partsStatus.className = "hint error";
        feedback.textContent = t("Chyba uložení");
        feedback.className = "save-feedback error";
        showSettingsSaveToast(t("Hlavičku dílu se nepodařilo uložit."), true);
      }
    });

    document.querySelector("#add-characteristic").addEventListener("click", () => {
      const part = editedPart();
      if (!part) {
        characteristicsStatus.textContent = t("Nejprve založte díl.");
        characteristicsStatus.className = "hint error";
        return;
      }
      const next = collectCharacteristics();
      next.push({
        number: "",
        name: "",
        measuredQuantity: "Rz 6,3",
        characteristicType: "Drsnost",
        class: "N",
        unit: "µm",
        lowerLimit: "0",
        upperLimit: "0",
        nominalValue: "0",
        cpkTarget: DEFAULT_CPK_TARGET
      });
      characteristicsDraftPartId = part.id;
      characteristicsDraft = next;
      renderCharacteristics();
      updateMeasurementAvailability();
      document.querySelector("#characteristic-list").lastElementChild.querySelector('[data-field="number"]').focus();
    });

    document.querySelector("#save-characteristics").addEventListener("click", () => {
      characteristicsStatus.className = "hint";
      const feedback = document.querySelector("#characteristics-save-feedback");
      feedback.className = "save-feedback";
      feedback.textContent = "";
      try {
        const part = editedPart();
        if (!part) {
          throw new Error(t("Nejprve založte díl."));
        }
        const next = collectCharacteristics();
        validateCharacteristics(next);
        const previousCharacteristics = part.characteristics;
        const previousHeader = structuredClone(part.header);
        const today = formatPartDate();
        part.characteristics = next;
        part.header = {
          ...part.header,
          firstIssueDate: (part.header?.firstIssueDate || "").trim() || today,
          changeDate: today
        };
        try {
          persistParts();
        } catch (error) {
          part.characteristics = previousCharacteristics;
          part.header = previousHeader;
          throw error;
        }
        characteristicsDraftPartId = part.id;
        characteristicsDraft = structuredClone(next);
        renderPartHeaderFields();
        renderCharacteristics();
        if (selectedPartId === editedPartId) {
          saveMeasurementDraft(selectedPartId);
          renderMeasurements();
          restoreMeasurementDraft(selectedPartId);
        } else {
          updateMeasurementAvailability();
        }
        const unsupported = generateDfq && typeof findUnsupportedWindows1250Chars === "function"
          ? findUnsupportedWindows1250Chars(next.flatMap((c) => [c.number, c.name, c.measuredQuantity, c.characteristicType, c.class, c.unit]))
          : [];
        if (unsupported.length > 0) {
          characteristicsStatus.textContent = t("Charakteristiky byly uloženy. Pozor: znaky {0} nelze uložit do souboru DFQ (Windows-1250).", unsupported.join(" "));
          characteristicsStatus.className = "hint error";
          feedback.textContent = t("Uloženo");
          feedback.className = "save-feedback success";
          showSettingsSaveToast(t("Charakteristiky uloženy (znaky mimo Windows-1250: {0}).", unsupported.join(" ")), true);
        } else {
          characteristicsStatus.textContent = t("Charakteristiky byly uloženy.");
          characteristicsStatus.className = "hint success";
          feedback.textContent = t("Uloženo");
          feedback.className = "save-feedback success";
          showSettingsSaveToast(t("Charakteristiky byly uložené."));
        }
      } catch (error) {
        characteristicsStatus.textContent = error.message;
        characteristicsStatus.className = "hint error";
        feedback.textContent = t("Chyba uložení");
        feedback.className = "save-feedback error";
        showSettingsSaveToast(t("Charakteristiky se nepodařilo uložit."), true);
      }
    });

    document.querySelector("#clear-measurement-form").addEventListener("click", () => {
      window.clearTimeout(statusTimeout);
      lastAutoSwitchedDmcSerial = "";
      form.elements.serialNumber.value = "";
      for (const input of measurements.querySelectorAll('[name^="value-"]')) {
        input.value = "";
        input.dispatchEvent(new Event("input", { bubbles: true }));
      }
      clearMeasurementDraft(selectedPartId);
      status.textContent = "";
      status.className = "";
      schedulePdfPreviewRefresh();
      form.elements.serialNumber.focus();
    });

    document.querySelector("#show-measurement").addEventListener("click", () => setPage("measurement"));
    document.querySelector("#show-settings").addEventListener("click", () => setPage("settings"));
    document.querySelector("#show-history").addEventListener("click", () => setPage("history"));
    document.querySelector("#show-pdf-preview").addEventListener("click", () => {
      openAppModal(document.querySelector("#pdf-preview-modal"), document.querySelector("#close-pdf-preview"));
      refreshMainPdfPreview();
    });
    document.querySelectorAll("#show-about, #footer-about").forEach((button) => button.addEventListener("click", () => {
      openAppModal(document.querySelector("#about-modal"), document.querySelector("#close-about"));
      const license = document.querySelector("#about-license");
      if (!license.textContent) {
        if (window.electronAPI?.readDocumentation) {
          window.electronAPI.readDocumentation("license").then((text) => {
            license.textContent = text;
          }).catch((error) => {
            license.textContent = error.message;
          });
        } else {
          fetch("./LICENSE.txt").then((response) => response.ok ? response.text() : Promise.reject(new Error(t("Licence se nepodařila načíst."))))
            .then((text) => { license.textContent = text; })
            .catch((error) => { license.textContent = error.message; });
        }
      }
    }));
    function persistOutputToggle(key, currentValue, nextValue, successMessage) {
      const previousValue = currentValue;
      try {
        localStorage.setItem(key, nextValue ? "true" : "false");
        showSettingsSaveToast(successMessage);
        return nextValue;
      } catch (error) {
        showSettingsSaveToast(t("Nastavení se nepodařilo uložit: {0}", error.message), true);
        return previousValue;
      }
    }
    document.querySelector("#generate-dfq").addEventListener("change", (event) => {
      generateDfq = persistOutputToggle(
        GENERATE_DFQ_STORAGE_KEY,
        generateDfq,
        event.target.checked,
        event.target.checked ? t("Generování souboru DFQ bylo zapnuto.") : t("Generování souboru DFQ bylo vypnuto.")
      );
      event.target.checked = generateDfq;
    });
    document.querySelector("#generate-pdf").addEventListener("change", (event) => {
      generatePdf = persistOutputToggle(
        GENERATE_PDF_STORAGE_KEY,
        generatePdf,
        event.target.checked,
        event.target.checked ? t("Generování protokolu PDF bylo zapnuto.") : t("Generování protokolu PDF bylo vypnuto.")
      );
      event.target.checked = generatePdf;
    });

    document.querySelector("#check-for-updates").addEventListener("click", async (event) => {
      const checkBtn = event.currentTarget;
      const updateStatus = document.querySelector("#update-status");
      if (checkBtn.disabled) return;
      checkBtn.disabled = true;
      updateStatus.className = "hint";
      updateStatus.textContent = t("Kontroluji aktualizace…");
      if (!window.electronAPI?.checkForUpdates) {
        updateStatus.textContent = t("Automatická kontrola je dostupná po spuštění aplikace v Electronu.");
        checkBtn.disabled = false;
        return;
      }
      try {
        const result = await window.electronAPI.checkForUpdates();
        const isAvailable = result.status === "available" || result.status === "portable-available" || result.status === "flatpak-available";
        updateStatus.className = result.status === "error" ? "hint error" : (isAvailable ? "hint success" : "hint");
        updateStatus.textContent = result.message;
        if (result.status === "portable-available" && window.confirm(t("Je dostupná portable aktualizace {0}. Aplikace se zavře a neuložené údaje budou ztraceny. Aktualizace potřebuje místo pro kopii celé složky; po úspěšném spuštění nové verze se původní kopie odstraní. Pokračovat?", result.version))) {
          updateStatus.textContent = t("Stahuji portable aktualizaci…");
          if (window.electronAPI?.onUpdateProgress) {
            openUpdateModal(t("Stahování portable aktualizace {0}…", result.version), { portable: true });
            setUpdateProgress({ percent: 0, transferred: 0, total: 0 });
          }
          try {
            await window.electronAPI.downloadPortableUpdate(result.version);
          } catch (downloadError) {
            portableUpdateInProgress = false;
            if (!updateModal.hidden) {
              updateModalMessage.textContent = t("Aktualizaci se nepodařilo stáhnout: {0}", downloadError.message);
            }
            throw downloadError;
          }
        }
      } catch (error) {
        updateStatus.className = "hint error";
        updateStatus.textContent = t("Kontrola aktualizace se nepodařila: {0}", error.message);
      } finally {
        checkBtn.disabled = false;
      }
    });

