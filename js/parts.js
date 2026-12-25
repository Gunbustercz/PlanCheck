"use strict";

    function currentPart() {
      return parts.find((part) => part.id === selectedPartId) || null;
    }

    function editedPart() {
      return parts.find((part) => part.id === editedPartId) || null;
    }

    function persistParts(nextParts = parts, nextSelectedPartId = selectedPartId) {
      localStorage.setItem(PARTS_STORAGE_KEY, JSON.stringify(nextParts));
      localStorage.setItem(`${PARTS_STORAGE_KEY}-selected`, nextSelectedPartId || "");
    }

    function migrateCharacteristicNominal(characteristics) {
      for (const characteristic of characteristics) {
        if (!characteristic || typeof characteristic !== "object") {
          continue;
        }
        if (typeof characteristic.nominalValue !== "string" &&
            typeof characteristic.upperLimit === "string") {
          characteristic.nominalValue = characteristic.upperLimit;
        }
      }
    }

    function migrateCharacteristicUnits(part) {
      if (!part || !part.header || !Array.isArray(part.characteristics)) {
        return;
      }
      const previousUnit = typeof part.header.unit === "string" && part.header.unit.trim()
        ? part.header.unit
        : "µm";
      for (const characteristic of part.characteristics) {
        if (characteristic && typeof characteristic === "object" &&
            characteristic.characteristicType !== BINARY_CHARACTERISTIC_TYPE &&
            (typeof characteristic.unit !== "string" || !characteristic.unit.trim())) {
          characteristic.unit = previousUnit;
        }
      }
      delete part.header.unit;
    }

    function loadParts() {
      try {
        const stored = localStorage.getItem(PARTS_STORAGE_KEY);
        if (stored === null) {
          return [];
        }
        const parsed = JSON.parse(stored);
        if (!Array.isArray(parsed)) {
          throw new Error(t("Uložené díly nemají očekávaný formát."));
        }
        for (const part of parsed) {
          if (!part || typeof part !== "object" || !part.header || typeof part.header !== "object" || !Array.isArray(part.characteristics)) {
            continue;
          }
          delete part.header.preparedBy;
          delete part.header.checkedBy;
          delete part.header.characteristicType;
          part.dmcSample = typeof part.dmcSample === "string" ? part.dmcSample.trim() : "";
          migrateCharacteristicUnits(part);
          migrateCharacteristicNominal(part.characteristics);
          for (const characteristic of part.characteristics) {
            if (!characteristic || typeof characteristic !== "object") {
              continue;
            }
            if (typeof characteristic.characteristicType !== "string" || !characteristic.characteristicType.trim()) {
              characteristic.characteristicType = "Drsnost";
            }
            delete characteristic.location;
            delete characteristic.descriptionLocation;
            if (typeof characteristic.name === "string") {
              characteristic.description = characteristic.name;
            }
          }
        }
        const ids = new Set();
        if (!parsed.every((part) => {
          if (!part || typeof part.id !== "string" || !part.id || ids.has(part.id) ||
              typeof part.name !== "string" || !part.name.trim() ||
              !part.header || typeof part.header !== "object" || Array.isArray(part.header) ||
              !Array.isArray(part.characteristics) || !part.characteristics.every((characteristic) =>
                characteristic && typeof characteristic === "object" && characteristicFields.every(([key]) => typeof characteristic[key] === "string")
              )) {
            return false;
          }
          ids.add(part.id);
          return true;
        })) {
          throw new Error(t("Uložené díly nemají očekávaný formát."));
        }
        if (!parsed.every((part) => headerFields.every(([key]) => typeof part.header[key] === "string"))) {
          throw new Error(t("Uložená hlavička dílu nemá očekávaný formát."));
        }
        return parsed;
      } catch (error) {
        settingsStatus.className = "error";
        settingsStatus.textContent = t("Díly se nepodařilo načíst: {0}", error.message);
        return [];
      }
    }

    function loadOperators() {
      try {
        const stored = localStorage.getItem(OPERATORS_STORAGE_KEY);
        if (stored === null) {
          return [...defaultOperators];
        }
        const parsed = JSON.parse(stored);
        if (!Array.isArray(parsed) || !parsed.every((name) => typeof name === "string")) {
          throw new Error(t("Uložený seznam obsluh nemá očekávaný formát."));
        }
        const names = parsed.map((name, index) => safeLine(name, t("Obsluha {0}", index + 1)));
        if (names.some((name) => !name) || new Set(names.map((name) => name.toLowerCase())).size !== names.length) {
          throw new Error(t("Seznam obsluh obsahuje prázdné nebo duplicitní jméno."));
        }
        return names;
      } catch (error) {
        operatorsStatus.className = "hint error";
        operatorsStatus.textContent = t("Seznam obsluh se nepodařilo načíst: {0}", error.message);
        return [];
      }
    }

    function persistOperators(nextOperators = operators) {
      localStorage.setItem(OPERATORS_STORAGE_KEY, JSON.stringify(nextOperators));
    }

    function resolveOperator(value) {
      if (operators.includes(value)) {
        return value;
      }
      return operators[0] || "";
    }

    function renderOperatorOptions(preferredValue) {
      const select = form.elements.operator;
      const selectedValue = preferredValue ?? select.value;
      select.replaceChildren();
      if (operators.length === 0) {
        const option = document.createElement("option");
        option.value = "";
        option.textContent = t("Přidejte obsluhu v nastavení");
        select.append(option);
      }
      for (const name of operators) {
        const option = document.createElement("option");
        option.value = name;
        option.textContent = name;
        select.append(option);
      }
      select.value = resolveOperator(selectedValue);
      select.disabled = operators.length === 0;
    }

    function updateMeasurementAvailability(part = currentPart()) {
      const missing = [];
      if (!part) {
        missing.push(t("Nejprve založte díl v Nastavení → Díly."));
      } else if (part.characteristics.length === 0) {
        missing.push(t("Přidejte dílu alespoň jednu měřenou charakteristiku v Nastavení."));
      }
      if (operators.length === 0) {
        missing.push(t("Přidejte alespoň jednu obsluhu v Nastavení → Obsluha."));
      }
      measurementHint.textContent = missing.length
        ? missing.join(" ")
        : t(
          part.characteristics.length === 1
            ? "Zadejte {0} naměřenou hodnotu. OK znamená hodnotu v toleranci, NOK hodnotu mimo toleranci."
            : part.characteristics.length >= 2 && part.characteristics.length <= 4
              ? "Zadejte {0} naměřené hodnoty. OK znamená hodnotu v toleranci, NOK hodnotu mimo toleranci."
              : "Zadejte {0} naměřených hodnot. OK znamená hodnotu v toleranci, NOK hodnotu mimo toleranci.",
          part.characteristics.length
        );
      if (!missing.length && part.characteristics.some((item) => item.characteristicType === BINARY_CHARACTERISTIC_TYPE)) {
        measurementHint.textContent += ` ${t("U rozměru OK / NOK vyberte výsledek přímo.")}`;
      }
      form.querySelector('button[type="submit"]').disabled = missing.length > 0;
    }

    function renderOperatorList() {
      const list = document.querySelector("#operator-list");
      list.replaceChildren();
      if (operators.length === 0) {
        const emptyState = document.createElement("p");
        emptyState.className = "hint";
        emptyState.textContent = t("Zatím není přidaná žádná obsluha. Přidejte jméno výše.");
        list.append(emptyState);
      }
      for (const [index, name] of operators.entries()) {
        const row = document.createElement("div");
        row.className = "operator-row";
        const info = document.createElement("div");
        info.className = "part-row-info";
        const nameText = document.createElement("span");
        nameText.className = "part-row-name";
        nameText.textContent = name;
        const actions = document.createElement("div");
        actions.className = "part-row-actions";
        const editButton = document.createElement("button");
        editButton.type = "button";
        editButton.className = "secondary";
        editButton.textContent = t("Upravit");
        editButton.setAttribute("aria-label", t("Upravit obsluhu {0}", name));
        editButton.addEventListener("click", () => editOperator(index));
        const removeButton = document.createElement("button");
        removeButton.type = "button";
        removeButton.className = "danger";
        removeButton.textContent = t("Odebrat");
        removeButton.disabled = false;
        removeButton.setAttribute("aria-label", t("Odebrat obsluhu {0}", name));
        removeButton.addEventListener("click", () => removeOperator(index));
        actions.append(editButton, removeButton);
        info.append(nameText);
        row.append(info, actions);
        list.append(row);
      }
    }

    function renderPartOptions() {
      const measurementSelect = document.querySelector("#part-select");
      const settingsSelect = document.querySelector("#settings-part-select");
      for (const select of [measurementSelect, settingsSelect]) {
        select.replaceChildren();
        for (const part of parts) {
          const option = document.createElement("option");
          option.value = part.id;
          option.textContent = part.name;
          option.selected = part.id === (select === measurementSelect ? selectedPartId : editedPartId);
          select.append(option);
        }
        select.disabled = parts.length === 0;
      }
      const currentName = editedPart()?.name || t("Zatím není vytvořený žádný díl");
      document.querySelector("#settings-current-part-name").textContent = currentName;
      document.querySelector("#header-part-name").textContent = currentName;
      document.querySelector("#characteristics-part-name").textContent = currentName;
      for (const name of ["header", "characteristics"]) {
        document.querySelector(`[data-settings-tab="${name}"]`).disabled = parts.length === 0;
      }
      renderPartList();
      renderPlaceholderReference();
    }

    function renderPartList() {
      const list = document.querySelector("#part-list");
      list.replaceChildren();
      if (parts.length === 0) {
        const emptyState = document.createElement("p");
        emptyState.className = "hint";
        emptyState.textContent = t("Zatím není založený žádný díl. Začněte tlačítkem „Založit nový díl“.");
        list.append(emptyState);
      }
      for (const part of parts) {
        const row = document.createElement("div");
        row.className = `part-row${part.id === editedPartId ? " selected" : ""}`;

        const info = document.createElement("div");
        info.className = "part-row-info";
        const name = document.createElement("span");
        name.className = "part-row-name";
        name.textContent = part.name;
        const count = part.characteristics.length;
        const countLabel = document.createElement("span");
        countLabel.className = "part-row-count";
        const countText = t(count === 1 ? "{0} charakteristika" : count >= 2 && count <= 4 ? "{0} charakteristiky" : "{0} charakteristik", count);
        const dmcPreview = typeof part.dmcSample === "string" && part.dmcSample.trim()
          ? ` · DMC: ${part.dmcSample.trim().length > 26 ? `${part.dmcSample.trim().slice(0, 26)}…` : part.dmcSample.trim()}`
          : "";
        countLabel.textContent = `${countText}${dmcPreview}`;
        info.append(name, countLabel);

        const actions = document.createElement("div");
        actions.className = "part-row-actions";
        const editButton = document.createElement("button");
        editButton.type = "button";
        editButton.className = "secondary";
        editButton.textContent = t("Upravit");
        editButton.setAttribute("aria-label", t("Upravit díl {0}", part.name));
        editButton.addEventListener("click", () => editPart(part.id));
        const duplicateButton = document.createElement("button");
        duplicateButton.type = "button";
        duplicateButton.className = "secondary";
        duplicateButton.textContent = t("Duplikovat");
        duplicateButton.setAttribute("aria-label", t("Duplikovat díl {0}", part.name));
        duplicateButton.addEventListener("click", () => duplicatePart(part.id));
        const exportButton = document.createElement("button");
        exportButton.type = "button";
        exportButton.className = "secondary";
        exportButton.textContent = t("Exportovat");
        exportButton.setAttribute("aria-label", t("Exportovat díl {0}", part.name));
        exportButton.addEventListener("click", () => exportSinglePart(part.id));
        const deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.className = "danger";
        deleteButton.textContent = t("Smazat");
        deleteButton.disabled = false;
        deleteButton.setAttribute("aria-label", t("Smazat díl {0}", part.name));
        deleteButton.addEventListener("click", () => deletePart(part.id));
        actions.append(editButton, duplicateButton, exportButton, deleteButton);
        row.append(info, actions);
        list.append(row);
      }
    }

    async function exportSinglePart(partId) {
      const source = parts.find((item) => item.id === partId);
      if (!source) return;
      const payload = JSON.stringify({
        format: "schlote-part-draft",
        version: 1,
        exportedAt: new Date().toISOString(),
        part: structuredClone(source)
      }, null, 2);
      const safeName = String(source.name || "dil")
        .replace(/[<>:"/\\|?*\u0000-\u001f\u007f]+/g, "_")
        .replace(/\s+/g, "_")
        .slice(0, 60) || "dil";
      const filename = `plancheck-dil-${safeName}.json`;
      try {
        if (window.electronAPI?.saveBackup) {
          const savedPath = await window.electronAPI.saveBackup(filename, payload);
          partsStatus.className = "hint success";
          partsStatus.textContent = t("Díl „{0}“ byl exportován do: {1}", source.name, savedPath);
          showSettingsSaveToast(t("Díl byl exportován."));
          return;
        }
        const blob = new Blob([payload], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = filename;
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        partsStatus.className = "hint success";
        partsStatus.textContent = t("Díl „{0}“ byl exportován.", source.name);
        showSettingsSaveToast(t("Díl byl exportován."));
      } catch (error) {
        partsStatus.className = "hint error";
        partsStatus.textContent = t("Díl se nepodařilo exportovat: {0}", error.message);
      }
    }

    async function duplicatePart(partId) {
      const source = parts.find((item) => item.id === partId);
      if (!source) {
        return;
      }
      partsStatus.className = "hint";
      try {
        const defaultCopyName = t("{0} (kopie)", source.name);
        const name = await requestTextInput(t("Duplikovat díl"), t("Označení kopie dílu"), defaultCopyName);
        if (name === null) {
          return;
        }
        const cleanName = safeLine(name, t("Označení dílu"));
        if (!cleanName) {
          throw new Error(t("Zadejte označení nového dílu."));
        }
        const today = typeof formatPartDate === "function" ? formatPartDate() : "";
        const id = `part-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        const copy = {
          id,
          name: cleanName,
          dmcSample: "",
          header: {
            ...structuredClone(source.header || {}),
            partName: cleanName,
            firstIssueDate: today,
            changeDate: today
          },
          characteristics: structuredClone(source.characteristics || [])
        };
        const nextParts = [...parts, copy];
        persistParts(nextParts, id);
        parts = nextParts;
        selectedPartId = id;
        editedPartId = id;
        renderPartOptions();
        renderPartHeaderFields();
        renderCharacteristics(true);
        renderMeasurements();
        form.elements.serialNumber.value = "";
        partsStatus.textContent = t("Díl „{0}“ byl duplikován jako „{1}“.", source.name, cleanName);
        partsStatus.className = "hint success";
        showSettingsSaveToast(t("Díl byl duplikován."));
        showSettingsTab("header");
      } catch (error) {
        partsStatus.textContent = t("Díl se nepodařilo duplikovat: {0}", error.message);
        partsStatus.className = "hint error";
      }
    }

    function editPart(partId) {
      if (!parts.some((part) => part.id === partId)) {
        return;
      }
      editedPartId = partId;
      selectedPartId = partId;
      persistParts();
      renderPartOptions();
      renderPartHeaderFields();
      renderCharacteristics(true);
      renderMeasurements();
      form.elements.serialNumber.value = "";
      restoreMeasurementDraft(selectedPartId);
      showSettingsTab("header");
    }

    function deletePart(partId) {
      const partIndex = parts.findIndex((item) => item.id === partId);
      const part = partIndex >= 0 ? parts[partIndex] : null;
      if (!part) {
        return;
      }
      if (!window.confirm(t("Opravdu smazat díl „{0}“?", part.name))) {
        return;
      }
      const deletedSnapshot = structuredClone(part);
      const previousParts = parts;
      const previousSelectedPartId = selectedPartId;
      const previousEditedPartId = editedPartId;
      parts = parts.filter((item) => item.id !== partId);
      if (selectedPartId === partId) {
        selectedPartId = parts[0]?.id || "";
      }
      if (editedPartId === partId) {
        editedPartId = selectedPartId;
      }
      try {
        persistParts();
        if (typeof clearMeasurementDraft === "function") {
          clearMeasurementDraft(partId);
        }
        renderPartOptions();
        renderPartHeaderFields();
        renderCharacteristics(true);
        renderMeasurements();
        form.elements.serialNumber.value = "";
        if (selectedPartId && typeof restoreMeasurementDraft === "function") {
          restoreMeasurementDraft(selectedPartId);
        }
        if (parts.length === 0) {
          showSettingsTab("parts");
        }
        partsStatus.textContent = t("Díl „{0}“ byl smazán.", part.name);
        partsStatus.className = "hint success";
        showSettingsSaveToast(t("Díl „{0}“ byl smazán.", part.name), false, () => {
          if (!parts.some((item) => item.id === deletedSnapshot.id)) {
            const insertAt = Math.min(partIndex, parts.length);
            parts = [...parts.slice(0, insertAt), deletedSnapshot, ...parts.slice(insertAt)];
          }
          selectedPartId = deletedSnapshot.id;
          editedPartId = deletedSnapshot.id;
          persistParts();
          renderPartOptions();
          renderPartHeaderFields();
          renderCharacteristics(true);
          renderMeasurements();
          form.elements.serialNumber.value = "";
          partsStatus.textContent = t("Smazání dílu „{0}“ bylo vráceno zpět.", deletedSnapshot.name);
          partsStatus.className = "hint success";
        });
      } catch (error) {
        parts = previousParts;
        selectedPartId = previousSelectedPartId;
        editedPartId = previousEditedPartId;
        renderPartOptions();
        renderPartHeaderFields();
        renderCharacteristics();
        renderMeasurements();
        partsStatus.textContent = t("Díl se nepodařilo smazat: {0}", error.message);
        partsStatus.className = "hint error";
      }
    }

    function renderMeasurements() {
      const part = currentPart();
      measurements.replaceChildren();
      if (!part) {
        renderOperatorOptions("");
        updateMeasurementAvailability(null);
        return;
      }
      for (const [offset, characteristic] of part.characteristics.entries()) {
        const index = offset + 1;
        const row = document.createElement("section");
        row.className = "measurement";
        const binary = characteristic.characteristicType === BINARY_CHARACTERISTIC_TYPE;

        const head = document.createElement("div");
        head.className = "measurement-head";
        const title = document.createElement("h3");
        title.className = "measurement-title";
        if (characteristic.number) {
          const numBadge = document.createElement("span");
          numBadge.className = "measurement-index";
          numBadge.textContent = characteristic.number;
          title.append(numBadge, document.createTextNode(characteristic.name || ""));
        } else {
          title.textContent = characteristic.name || "";
        }
        head.append(title);

        if (!binary && (String(characteristic.lowerLimit ?? "").trim() !== "" || String(characteristic.upperLimit ?? "").trim() !== "")) {
          const tolPill = document.createElement("span");
          tolPill.className = "measurement-tolerance-pill";
          tolPill.textContent = typeof formatToleranceDisplay === "function"
            ? formatToleranceDisplay(characteristic, true)
            : `${characteristic.lowerLimit}–${characteristic.upperLimit}${characteristic.unit ? ` ${characteristic.unit}` : ""}`;
          head.append(tolPill);
        }

        const spec = document.createElement("p");
        spec.className = "measurement-spec";
        spec.textContent = t("Typ {0} · {1} · Třída {2}", displayCharacteristicType(characteristic.characteristicType), characteristic.measuredQuantity, characteristic.class);

        const valueField = document.createElement("div");
        valueField.className = "field";
        const valueLabel = document.createElement("label");
        valueLabel.htmlFor = `value-${index}`;
        valueLabel.textContent = binary ? t("Výsledek kontroly") : t("Naměřená hodnota ({0})", characteristic.unit || t("jednotka"));
        const valueInput = document.createElement(binary ? "select" : "input");
        valueInput.id = `value-${index}`;
        valueInput.name = `value-${index}`;
        const toleranceStatus = document.createElement("p");
        toleranceStatus.className = "tolerance-status";
        toleranceStatus.id = `tolerance-status-${index}`;
        toleranceStatus.setAttribute("aria-live", "polite");

        if (binary) {
          valueInput.className = "sr-only-select";
          valueInput.tabIndex = -1;
          for (const [value, label] of [["", t("Vyberte výsledek")], ["0", "OK"], ["1", "NOK"]]) {
            const option = document.createElement("option");
            option.value = value;
            option.textContent = label;
            valueInput.append(option);
          }
          const choiceGroup = document.createElement("div");
          choiceGroup.className = "binary-choice-group";
          choiceGroup.setAttribute("role", "group");
          choiceGroup.setAttribute("aria-label", `${characteristic.number} – ${characteristic.name}`);
          const okButton = document.createElement("button");
          okButton.type = "button";
          okButton.className = "binary-choice-btn binary-choice-ok";
          okButton.dataset.binaryValue = "0";
          okButton.setAttribute("aria-pressed", "false");
          okButton.textContent = "✓ OK";
          const nokButton = document.createElement("button");
          nokButton.type = "button";
          nokButton.className = "binary-choice-btn binary-choice-nok";
          nokButton.dataset.binaryValue = "1";
          nokButton.setAttribute("aria-pressed", "false");
          nokButton.textContent = "✕ NOK";

          const syncBinaryButtons = () => {
            okButton.setAttribute("aria-pressed", String(valueInput.value === "0"));
            nokButton.setAttribute("aria-pressed", String(valueInput.value === "1"));
          };
          for (const btn of [okButton, nokButton]) {
            btn.addEventListener("click", () => {
              const targetVal = btn.dataset.binaryValue;
              valueInput.value = valueInput.value === targetVal ? "" : targetVal;
              syncBinaryButtons();
              valueInput.dispatchEvent(new Event("input", { bubbles: true }));
              valueInput.dispatchEvent(new Event("change", { bubbles: true }));
            });
          }
          valueInput.addEventListener("input", syncBinaryButtons);
          valueInput.addEventListener("change", syncBinaryButtons);
          choiceGroup.append(okButton, nokButton);
          valueInput.required = true;
          valueField.append(valueLabel, valueInput, choiceGroup);
          toleranceStatus.hidden = true;
        } else {
          valueInput.inputMode = measurementPage?.dataset?.touchMode === "on" ? "none" : "decimal";
          valueInput.autocomplete = "off";
          valueInput.required = true;
          const inputRow = document.createElement("div");
          inputRow.className = "measurement-input-row";
          inputRow.append(valueInput, toleranceStatus);
          valueField.append(valueLabel, inputRow);
        }

        valueInput.addEventListener("input", () => updateToleranceStatus(index, valueInput.value, toleranceStatus));
        if (!binary) valueInput.addEventListener("keydown", (event) => {
          if (event.key !== "Enter") {
            return;
          }
          event.preventDefault();
          if (typeof moveMeasurementField === "function") {
            if (!moveMeasurementField(valueInput, 1)) {
              form.querySelector('button[type="submit"]')?.focus();
            }
          } else {
            const valueInputs = Array.from(measurements.querySelectorAll('[name^="value-"]'));
            const currentPosition = valueInputs.indexOf(valueInput);
            if (currentPosition >= 0 && currentPosition < valueInputs.length - 1) {
              valueInputs[currentPosition + 1].focus();
            } else {
              form.querySelector('button[type="submit"]')?.focus();
            }
          }
        });

        row.append(head, spec, valueField);
        if (binary) {
          row.append(toleranceStatus);
        }
        measurements.append(row);
      }
      const activeOperator = (form.elements.operator?.value || "").trim();
      const preferredOperator = activeOperator && operators.includes(activeOperator)
        ? activeOperator
        : (part.header.operator || "");
      renderOperatorOptions(preferredOperator);
      updateMeasurementAvailability(part);
      if (typeof updateMeasurementProgress === "function") {
        updateMeasurementProgress();
      }
    }

