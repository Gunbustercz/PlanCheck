"use strict";

    function toNumberOrNull(value) {
      if (value === null || value === undefined) {
        return null;
      }
      const text = String(value).trim();
      if (text === "") {
        return null;
      }
      const parsed = Number(text.replace(",", "."));
      return Number.isFinite(parsed) ? parsed : null;
    }

    function measurementRowOk(row) {
      if (row.characteristicType === BINARY_CHARACTERISTIC_TYPE) {
        return String(row.value).trim() === "0";
      }
      const value = toNumberOrNull(row.rawValue ?? row.value);
      const lower = toNumberOrNull(row.lowerLimit);
      const upper = toNumberOrNull(row.upperLimit);
      if (value === null) {
        return false;
      }
      if (lower !== null && value < lower) {
        return false;
      }
      if (upper !== null && value > upper) {
        return false;
      }
      return true;
    }

    function matchSnapshotCharacteristic(snapshot, result, fallbackIndex = -1) {
      const indexOffset = Number.isInteger(Number(result?.index)) ? Number(result.index) - 1 : fallbackIndex;
      const byIndex = indexOffset >= 0 && indexOffset < snapshot.length ? snapshot[indexOffset] : null;
      if (byIndex && (!result?.number || byIndex.number === result.number)) {
        return byIndex;
      }
      return snapshot.find((entry) => entry && result?.number && entry.number === result.number) || byIndex || null;
    }

    function isArchivedResultOk(result, characteristic) {
      if (characteristic?.characteristicType === BINARY_CHARACTERISTIC_TYPE) {
        return String(result?.value ?? "").trim() === "0";
      }
      return result?.ok === true;
    }

    function archiveMeasurementLocal(record) {
      const stored = loadLocalMeasurementArchive();
      stored.push(record);
      while (stored.length > 500) {
        stored.shift();
      }
      localStorage.setItem(MEASUREMENT_ARCHIVE_STORAGE_KEY, JSON.stringify(stored));
    }

    function loadLocalMeasurementArchive() {
      try {
        const parsed = JSON.parse(localStorage.getItem(MEASUREMENT_ARCHIVE_STORAGE_KEY) || "[]");
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    }

    function formatHistoryDate(iso) {
      const date = new Date(iso);
      return Number.isNaN(date.getTime())
        ? String(iso)
        : date.toLocaleString(PlanCheckI18n.locale, { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
    }

    function formatHistoryNumber(value) {
      const number = toNumberOrNull(value);
      return number === null
        ? String(value ?? "")
        : new Intl.NumberFormat(PlanCheckI18n.locale, { maximumFractionDigits: 6 }).format(number);
    }

    const HISTORY_PAGE_SIZE = 100;
    let historyMeasurements = [];
    let historyPartFilter = "";
    let historySearchQuery = "";
    let historyStatusFilter = "all";
    let historyDateFrom = "";
    let historyDateTo = "";
    let historyVisibleLimit = HISTORY_PAGE_SIZE;
    let analysisPartFilter = "";
    let analysisCharacteristicKey = "";
    let analysisSampleLimit = "200";
    let analysisRequestToken = 0;
    let lastAnalysisRender = null;
    let analysisResizeFrame = 0;
    let historyTab = "list";
    let detailRecord = null;
    let detailSource = null;

    function toLocalDateKey(iso) {
      const date = new Date(iso);
      if (Number.isNaN(date.getTime())) {
        return "";
      }
      const pad = (n) => String(n).padStart(2, "0");
      return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
    }

    async function refreshHistoryPage() {
      const info = document.querySelector("#history-archive-info");
      if (window.electronAPI?.getMeasurementsDirectory) {
        try {
          info.textContent = t("Měření se ukládají do složky: {0}", await window.electronAPI.getMeasurementsDirectory());
        } catch {
          info.textContent = t("Měření se ukládají do výchozí složky Dokumenty/PlanCheck/measurements.");
        }
      } else {
        info.textContent = t("Měření se ukládají lokálně v tomto prohlížeči (bez Electronu).");
      }
      historyVisibleLimit = HISTORY_PAGE_SIZE;
      await loadHistoryMeasurements();
      renderHistoryPartOptions();
      renderHistoryList();
      await renderAnalysisCharacteristicOptions();
      if (historyTab === "analysis") {
        renderAnalysis();
      }
    }

    async function loadHistoryMeasurements() {
      const status = document.querySelector("#history-status");
      try {
        if (window.electronAPI?.listMeasurements) {
          const response = await window.electronAPI.listMeasurements();
          historyMeasurements = (response.items || []).map((item) => ({ ...item, local: false }));
        } else {
          historyMeasurements = loadLocalMeasurementArchive().map((record, localIndex) => {
            const snapshot = Array.isArray(record.characteristics) ? record.characteristics : [];
            const results = Array.isArray(record.results) ? record.results : [];
            return {
              file: null,
              local: true,
              localIndex,
              savedAt: record.savedAt ?? "",
              partId: record.partId ?? "",
              partName: record.partName ?? "",
              serialNumber: record.serialNumber ?? "",
              operator: record.operator ?? "",
              resultCount: results.length,
              allOk: results.length > 0
                ? results.every((result, idx) => result && isArchivedResultOk(result, matchSnapshotCharacteristic(snapshot, result, idx)))
                : false
            };
          }).sort((a, b) => String(b.savedAt).localeCompare(String(a.savedAt)));
        }
        status.className = "hint";
        status.textContent = t("Načteno {0} měření.", historyMeasurements.length);
      } catch (error) {
        status.className = "hint error";
        status.textContent = t("Historii se nepodařilo načíst: {0}", error.message);
      }
    }

    function availableHistoryParts() {
      const entries = [];
      const seen = new Set();
      for (const part of parts) {
        seen.add(part.id);
        entries.push({ id: part.id, name: part.name, deleted: false });
      }
      for (const item of historyMeasurements) {
        if (item.partId && !seen.has(item.partId)) {
          seen.add(item.partId);
          entries.push({
            id: item.partId,
            name: item.partName ? t("{0} (smazaný díl)", item.partName) : t("Smazaný díl"),
            deleted: true
          });
        }
      }
      return entries;
    }

    function renderHistoryPartOptions() {
      const historySelect = document.querySelector("#history-part-select");
      const analysisSelect = document.querySelector("#analysis-part-select");
      const partEntries = availableHistoryParts();
      for (const [select, previous] of [[historySelect, historyPartFilter], [analysisSelect, analysisPartFilter]]) {
        select.replaceChildren();
        const allOption = document.createElement("option");
        allOption.value = "";
        allOption.textContent = select === analysisSelect ? t("Vyberte díl") : t("Všechny díly");
        select.append(allOption);
        for (const part of partEntries) {
          const option = document.createElement("option");
          option.value = part.id;
          option.textContent = part.name;
          select.append(option);
        }
        select.value = partEntries.some((part) => part.id === previous) ? previous : "";
      }
      if (!analysisSelect.value && partEntries.length > 0) {
        const partIdsWithHistory = new Set(historyMeasurements.map((item) => item.partId).filter(Boolean));
        const preferred = (selectedPartId && partIdsWithHistory.has(selectedPartId) && partEntries.some((p) => p.id === selectedPartId))
          ? selectedPartId
          : (partEntries.find((p) => partIdsWithHistory.has(p.id))?.id || selectedPartId || partEntries[0].id);
        if (partEntries.some((p) => p.id === preferred)) {
          analysisSelect.value = preferred;
        }
      }
      historyPartFilter = historySelect.value;
      analysisPartFilter = analysisSelect.value;
    }

    function filteredHistoryItems() {
      const query = historySearchQuery.trim().toLocaleLowerCase();
      return historyMeasurements.filter((item) => {
        if (historyPartFilter && item.partId !== historyPartFilter) {
          return false;
        }
        if (historyStatusFilter === "ok" && !item.allOk) {
          return false;
        }
        if (historyStatusFilter === "nok" && item.allOk) {
          return false;
        }
        if (historyDateFrom || historyDateTo) {
          const dayKey = toLocalDateKey(item.savedAt);
          if (!dayKey) {
            return false;
          }
          if (historyDateFrom && dayKey < historyDateFrom) {
            return false;
          }
          if (historyDateTo && dayKey > historyDateTo) {
            return false;
          }
        }
        if (query) {
          const haystack = `${item.serialNumber || ""} ${item.operator || ""} ${item.partName || ""}`.toLocaleLowerCase();
          if (!haystack.includes(query)) {
            return false;
          }
        }
        return true;
      });
    }

    function renderHistoryList() {
      const list = document.querySelector("#history-measurement-list");
      const summaryBar = document.querySelector("#history-summary-bar");
      const loadMoreButton = document.querySelector("#history-load-more");
      list.replaceChildren();
      const items = filteredHistoryItems();
      if (summaryBar) {
        summaryBar.replaceChildren();
        const total = items.length;
        const okCount = items.filter((item) => item.allOk).length;
        const nokCount = total - okCount;
        const passPct = total > 0 ? Math.round((okCount / total) * 100) : 0;
        const pills = document.createElement("div");
        pills.className = "history-summary-metrics";
        for (const [label, val, cls] of [
          [t("Celkem"), String(total), ""],
          ["OK", String(okCount), "is-ok"],
          ["NOK", String(nokCount), nokCount > 0 ? "is-nok" : ""],
          [t("Úspěšnost"), total > 0 ? `${passPct} %` : "—", total > 0 ? (nokCount === 0 ? "is-ok" : (passPct < 80 ? "is-nok" : "is-warn")) : ""]
        ]) {
          const itemEl = document.createElement("div");
          itemEl.className = `history-summary-item${cls ? ` ${cls}` : ""}`;
          const l = document.createElement("span");
          l.textContent = label;
          const v = document.createElement("strong");
          v.textContent = val;
          itemEl.append(l, v);
          pills.append(itemEl);
        }
        const barTrack = document.createElement("div");
        barTrack.className = "history-ratio-track";
        const barFill = document.createElement("div");
        barFill.className = "history-ratio-fill";
        barFill.style.width = `${passPct}%`;
        barTrack.append(barFill);
        summaryBar.append(pills, barTrack);
      }
      if (items.length === 0) {
        const empty = document.createElement("p");
        empty.className = "hint history-empty";
        empty.textContent = t("Žádná uložená měření pro vybraný filtr.");
        list.append(empty);
        if (loadMoreButton) loadMoreButton.hidden = true;
        return;
      }
      const headRow = document.createElement("div");
      headRow.className = "history-table-head";
      headRow.setAttribute("aria-hidden", "true");
      for (const colLabel of [t("Datum a čas"), t("Díl"), t("Sériové číslo"), t("Obsluha"), t("Výsledek")]) {
        const cell = document.createElement("span");
        cell.textContent = colLabel;
        headRow.append(cell);
      }
      list.append(headRow);
      const visible = items.slice(0, historyVisibleLimit);
      const fragment = document.createDocumentFragment();
      for (const item of visible) {
        const wrapper = document.createElement("div");
        wrapper.className = `history-item-wrap${item.allOk ? "" : " is-nok"}`;
        wrapper.setAttribute("role", "listitem");
        const button = document.createElement("button");
        button.type = "button";
        button.className = "history-item";
        const date = document.createElement("span");
        date.className = "history-item-date";
        date.textContent = formatHistoryDate(item.savedAt);
        const partName = document.createElement("span");
        partName.className = "history-item-part";
        partName.textContent = item.partName || "—";
        const serial = document.createElement("span");
        serial.className = "history-item-serial";
        serial.textContent = item.serialNumber || "—";
        const operator = document.createElement("span");
        operator.className = "history-item-operator";
        operator.textContent = item.operator || "—";
        const resultWrap = document.createElement("span");
        resultWrap.className = "history-item-result";
        const badge = document.createElement("span");
        badge.className = `history-badge ${item.allOk ? "ok" : "nok"}`;
        badge.textContent = item.allOk ? "OK" : "NOK";
        const chevron = document.createElement("span");
        chevron.className = "history-item-chevron";
        chevron.setAttribute("aria-hidden", "true");
        chevron.textContent = "›";
        resultWrap.append(badge, chevron);
        button.append(date, partName, serial, operator, resultWrap);
        button.addEventListener("click", () => openMeasurementDetail(item));
        wrapper.append(button);
        fragment.append(wrapper);
      }
      list.append(fragment);
      if (loadMoreButton) {
        const remaining = items.length - visible.length;
        loadMoreButton.hidden = remaining <= 0;
        if (remaining > 0) {
          loadMoreButton.textContent = t("Zobrazit další ({0} zbývá)", remaining);
        }
      }
    }

    async function loadRecordForItem(item, localArchiveCache = null) {
      if (item.local) {
        const archive = localArchiveCache || loadLocalMeasurementArchive();
        return archive[item.localIndex] || null;
      }
      return window.electronAPI.loadMeasurement(item.file);
    }

    async function openMeasurementDetail(item) {
      const status = document.querySelector("#history-status");
      const detailStatus = document.querySelector("#measurement-detail-status");
      if (detailStatus) {
        detailStatus.className = "hint";
        detailStatus.textContent = "";
      }
      try {
        const record = await loadRecordForItem(item);
        if (!record) {
          throw new Error(t("Záznam měření nebyl nalezen."));
        }
        detailRecord = record;
        detailSource = item;
        renderMeasurementDetail(record);
        openAppModal(document.querySelector("#measurement-detail-modal"), document.querySelector("#close-measurement-detail"));
      } catch (error) {
        status.className = "hint error";
        status.textContent = t("Měření se nepodařilo otevřít: {0}", error.message);
      }
    }

    function renderMeasurementDetail(record) {
      const container = document.querySelector("#measurement-detail-content");
      container.replaceChildren();
      const summary = document.createElement("div");
      summary.className = "about-details";
      for (const [label, value] of [
        [t("Datum"), formatHistoryDate(record.savedAt)],
        [t("Díl"), record.partName || "—"],
        [t("Sériové číslo"), record.serialNumber || "—"],
        [t("Obsluha"), record.operator || "—"]
      ]) {
        const paragraph = document.createElement("p");
        const strong = document.createElement("strong");
        strong.textContent = `${label}:`;
        paragraph.append(strong, ` ${value}`);
        summary.append(paragraph);
      }
      container.append(summary);
      const table = document.createElement("table");
      table.className = "placeholder-table";
      const head = document.createElement("thead");
      const headRow = document.createElement("tr");
      for (const label of [t("Charakteristika"), t("Naměřená hodnota"), t("Tolerance"), t("Stav")]) {
        const th = document.createElement("th");
        th.textContent = label;
        headRow.append(th);
      }
      head.append(headRow);
      table.append(head);
      const body = document.createElement("tbody");
      const snapshot = Array.isArray(record.characteristics) ? record.characteristics : [];
      for (const [resultOffset, result] of (record.results || []).entries()) {
        const characteristic = matchSnapshotCharacteristic(snapshot, result, resultOffset);
        const binary = characteristic?.characteristicType === BINARY_CHARACTERISTIC_TYPE;
        const ok = isArchivedResultOk(result, characteristic);
        const tr = document.createElement("tr");
        const label = `${result.number ? `${result.number} ` : ""}${result.name || ""}`.trim() || `#${result.index}`;
        const formattedValue = binary
          ? (String(result.value).trim() === "0" ? "OK" : String(result.value).trim() === "1" ? "NOK" : "—")
          : `${formatHistoryNumber(result.value)}${characteristic?.unit ? ` ${characteristic.unit}` : ""}`;
        const toleranceText = !characteristic
          ? ""
          : binary
            ? "—"
            : formatToleranceDisplay(characteristic, true);
        const cells = [label, formattedValue, toleranceText, ok ? "OK" : "NOK"];
        cells.forEach((text, cellIndex) => {
          const td = document.createElement("td");
          td.textContent = text;
          if (cellIndex === 3) {
            td.className = ok ? "result-ok" : "result-nok";
          }
          tr.append(td);
        });
        body.append(tr);
      }
      table.append(body);
      container.append(table);
    }

    document.querySelector("#close-measurement-detail").addEventListener("click", () => {
      closeAppModal(document.querySelector("#measurement-detail-modal"));
    });
    function buildPdfPayloadFromRecord(record) {
      const snapshot = Array.isArray(record.characteristics) ? record.characteristics : [];
      const results = Array.isArray(record.results) ? record.results : [];
      const rows = snapshot.map((characteristic, offset) => {
        const index = offset + 1;
        const byOffset = results[offset];
        const result = (byOffset && (!characteristic.number || byOffset.number === characteristic.number))
          ? byOffset
          : (results.find((entry) => entry && characteristic.number && entry.number === characteristic.number) || byOffset || null);
        const binary = characteristic.characteristicType === BINARY_CHARACTERISTIC_TYPE;
        return {
          ...characteristic,
          class: characteristic.class ?? "",
          measuredQuantity: characteristic.measuredQuantity ?? "",
          index,
          tolerance: binary ? "" : formatToleranceDisplay(characteristic, false),
          value: result ? String(result.value) : "",
          rawValue: result ? String(result.rawValue ?? result.value) : ""
        };
      });
      const parsedDate = new Date(record.savedAt);
      const createdAt = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;
      const header = {
        ...(record.header || {}),
        partName: record.header?.partName || record.partName || "",
        variantName: record.header?.variantName || record.partName || record.header?.partName || "",
        operator: record.operator || "",
        serialNumber: record.serialNumber || ""
      };
      return { rows, createdAt, header };
    }

    document.querySelector("#create-pdf-from-history").addEventListener("click", async (event) => {
      const btn = event.currentTarget;
      const detailStatus = document.querySelector("#measurement-detail-status");
      if (!detailRecord || btn.disabled) {
        return;
      }
      btn.disabled = true;
      try {
        detailStatus.className = "hint";
        detailStatus.textContent = t("Vytvářím PDF protokol…");
        const { rows, createdAt, header: headerOverride } = buildPdfPayloadFromRecord(detailRecord);
        const pdfBlob = await createPdf(rows, createdAt, headerOverride);
        const pdfFilename = createPdfFilename(createdAt, headerOverride);
        const savedToDirectory = await saveToSelectedDirectory(pdfBlob, pdfFilename, pdfTargetDirectory, "pdf");
        if (!savedToDirectory) {
          downloadBlob(pdfBlob, pdfFilename);
        }
        detailStatus.className = "hint success";
        detailStatus.textContent = savedToDirectory
          ? t("Protokol PDF byl uložen do složky „{0}“.", pdfTargetDirectory.name)
          : t("Protokol PDF byl stažen.");
      } catch (error) {
        detailStatus.className = "hint error";
        detailStatus.textContent = t("PDF protokol se nepodařilo vytvořit: {0}", error.message);
      } finally {
        btn.disabled = false;
      }
    });
    document.querySelector("#create-dfq-from-history")?.addEventListener("click", async (event) => {
      const btn = event.currentTarget;
      const detailStatus = document.querySelector("#measurement-detail-status");
      if (!detailRecord || btn.disabled) {
        return;
      }
      btn.disabled = true;
      try {
        detailStatus.className = "hint";
        detailStatus.textContent = t("Vytvářím soubor DFQ…");
        const { rows, createdAt, header: headerOverride } = buildPdfPayloadFromRecord(detailRecord);
        const dfqText = createDfq(rows, createdAt, headerOverride);
        const dfqBlob = new Blob([encodeWindows1250(dfqText)], { type: "text/plain;charset=windows-1250" });
        const dfqFilename = createDfqFilename(createdAt, headerOverride);
        const subfolderName = validateDfqSubfolderName(dfqSubfolderName || "");
        const savedToDirectory = await saveToSelectedDirectory(dfqBlob, dfqFilename, targetDirectory, "dfq", subfolderName);
        if (!savedToDirectory) {
          downloadBlob(dfqBlob, dfqFilename);
        }
        detailStatus.className = "hint success";
        detailStatus.textContent = savedToDirectory
          ? t("Soubor DFQ byl uložen do složky „{0}“.", subfolderName ? `${targetDirectory.name}/${subfolderName}` : targetDirectory.name)
          : t("Soubor DFQ byl stažen.");
      } catch (error) {
        detailStatus.className = "hint error";
        detailStatus.textContent = t("Soubor DFQ se nepodařilo vytvořit: {0}", error.message);
      } finally {
        btn.disabled = false;
      }
    });
    document.querySelector("#delete-measurement").addEventListener("click", async () => {
      if (!detailSource) {
        return;
      }
      if (!window.confirm(t("Opravdu smazat toto měření z historie?"))) {
        return;
      }
      const status = document.querySelector("#history-status");
      try {
        if (detailSource.local) {
          const stored = loadLocalMeasurementArchive();
          stored.splice(detailSource.localIndex, 1);
          localStorage.setItem(MEASUREMENT_ARCHIVE_STORAGE_KEY, JSON.stringify(stored));
        } else {
          await window.electronAPI.deleteMeasurement(detailSource.file);
        }
        closeAppModal(document.querySelector("#measurement-detail-modal"));
        detailRecord = null;
        detailSource = null;
        await refreshHistoryPage();
        status.className = "hint success";
        status.textContent = t("Měření bylo smazáno z historie.");
      } catch (error) {
        status.className = "hint error";
        status.textContent = t("Měření se nepodařilo smazat: {0}", error.message);
      }
    });

    document.querySelectorAll("[data-history-tab]").forEach((button) => {
      button.addEventListener("click", () => {
        historyTab = button.dataset.historyTab;
        document.querySelectorAll("[data-history-tab]").forEach((tabButton) =>
          tabButton.setAttribute("aria-pressed", String(tabButton === button)));
        document.querySelector("#history-list-panel").hidden = historyTab !== "list";
        document.querySelector("#history-analysis-panel").hidden = historyTab !== "analysis";
        if (historyTab === "analysis") {
          renderAnalysis();
        }
      });
    });
    document.querySelector("#history-part-select").addEventListener("change", (event) => {
      historyPartFilter = event.target.value;
      historyVisibleLimit = HISTORY_PAGE_SIZE;
      renderHistoryList();
    });
    document.querySelector("#history-search")?.addEventListener("input", (event) => {
      historySearchQuery = event.target.value;
      historyVisibleLimit = HISTORY_PAGE_SIZE;
      renderHistoryList();
    });
    document.querySelector("#history-status-filter")?.addEventListener("change", (event) => {
      historyStatusFilter = event.target.value;
      historyVisibleLimit = HISTORY_PAGE_SIZE;
      renderHistoryList();
    });
    document.querySelector("#history-date-from")?.addEventListener("change", (event) => {
      historyDateFrom = event.target.value;
      historyVisibleLimit = HISTORY_PAGE_SIZE;
      renderHistoryList();
    });
    document.querySelector("#history-date-to")?.addEventListener("change", (event) => {
      historyDateTo = event.target.value;
      historyVisibleLimit = HISTORY_PAGE_SIZE;
      renderHistoryList();
    });
    document.querySelector("#history-load-more")?.addEventListener("click", () => {
      historyVisibleLimit += HISTORY_PAGE_SIZE;
      renderHistoryList();
    });
    document.querySelector("#analysis-part-select").addEventListener("change", async (event) => {
      analysisPartFilter = event.target.value;
      await renderAnalysisCharacteristicOptions();
      renderAnalysis();
    });
    document.querySelector("#analysis-characteristic-select").addEventListener("change", (event) => {
      analysisCharacteristicKey = event.target.value;
      renderAnalysis();
    });
    document.querySelector("#analysis-sample-limit")?.addEventListener("change", (event) => {
      analysisSampleLimit = event.target.value || "200";
      renderAnalysis();
    });

    let archivedPartCharacteristics = [];
    let archivedPartName = "";

    function analysisSelectedPart() {
      const livePart = parts.find((part) => part.id === analysisPartFilter);
      if (livePart) {
        return livePart;
      }
      if (analysisPartFilter && archivedPartCharacteristics.length > 0) {
        return { id: analysisPartFilter, name: archivedPartName, characteristics: archivedPartCharacteristics };
      }
      return null;
    }

    function characteristicKey(characteristic, index) {
      return `${index}:${characteristic.number || ""}`;
    }

    let analysisOptionsToken = 0;

    async function renderAnalysisCharacteristicOptions() {
      const token = ++analysisOptionsToken;
      const select = document.querySelector("#analysis-characteristic-select");
      const previousKey = analysisCharacteristicKey;
      const requestedPartId = analysisPartFilter;
      let nextArchivedChars = [];
      let nextArchivedName = "";
      let part = parts.find((entry) => entry.id === requestedPartId) || null;
      if (!part && requestedPartId) {
        const latestItem = historyMeasurements.find((item) => item.partId === requestedPartId);
        if (latestItem) {
          try {
            const latestRecord = await loadRecordForItem(latestItem);
            if (token !== analysisOptionsToken) {
              return;
            }
            if (latestRecord && Array.isArray(latestRecord.characteristics)) {
              nextArchivedChars = latestRecord.characteristics;
              nextArchivedName = latestRecord.partName || latestItem.partName || "";
              part = { id: requestedPartId, name: nextArchivedName, characteristics: nextArchivedChars };
            }
          } catch {
            // Nečitelný archivní záznam přeskočíme.
          }
        }
      }
      if (token !== analysisOptionsToken) {
        return;
      }
      archivedPartCharacteristics = nextArchivedChars;
      archivedPartName = nextArchivedName;
      select.replaceChildren();
      if (!part || part.characteristics.length === 0) {
        analysisCharacteristicKey = "";
        return;
      }
      const optionValues = [];
      part.characteristics.forEach((characteristic, index) => {
        const option = document.createElement("option");
        const key = characteristicKey(characteristic, index);
        option.value = key;
        option.textContent = `${characteristic.number ? `${characteristic.number} ` : ""}${characteristic.name || ""}`.trim();
        optionValues.push(key);
        select.append(option);
      });
      if (previousKey && optionValues.includes(previousKey)) {
        select.value = previousKey;
      }
      analysisCharacteristicKey = select.value || "";
    }

    function sliceAnalysisItems(items) {
      if (analysisSampleLimit === "all") {
        return items;
      }
      const limit = Number.parseInt(analysisSampleLimit, 10);
      return Number.isFinite(limit) && limit > 0 ? items.slice(-limit) : items.slice(-200);
    }

    async function loadRecordsForItems(items) {
      const sliced = sliceAnalysisItems(items);
      const localArchiveCache = sliced.some((item) => item.local) ? loadLocalMeasurementArchive() : null;
      const loaded = await Promise.all(sliced.map(async (item) => {
        try {
          return await loadRecordForItem(item, localArchiveCache);
        } catch {
          return null;
        }
      }));
      return { records: loaded.filter(Boolean), shownCount: sliced.length };
    }

    function computeSpcMetrics(values, lower, upper) {
      if (!values.length) {
        return null;
      }
      return PlanCheckCore.computeSpcMetrics(values, lower, upper);
    }

    function buildSpcPointsForCharacteristic(records, characteristic, resolvedIndex) {
      const binary = characteristic.characteristicType === BINARY_CHARACTERISTIC_TYPE;
      const limits = {
        lower: toNumberOrNull(characteristic.lowerLimit),
        upper: toNumberOrNull(characteristic.upperLimit),
        nominal: toNumberOrNull(characteristic.nominalValue)
      };
      const points = [];
      for (const record of records) {
        const snapshot = Array.isArray(record.characteristics) ? record.characteristics : [];
        const results = Array.isArray(record.results) ? record.results : [];
        let matchedIdx = -1;
        const byIndexResult = results[resolvedIndex];
        const byIndexSnapshot = snapshot[resolvedIndex];
        if (byIndexResult && byIndexSnapshot &&
            String(byIndexSnapshot.number || "") === String(characteristic.number || "") &&
            String(byIndexSnapshot.name || "") === String(characteristic.name || "")) {
          matchedIdx = resolvedIndex;
        } else {
          matchedIdx = snapshot.findIndex((entry) =>
            entry &&
            String(entry.number || "") === String(characteristic.number || "") &&
            String(entry.name || "") === String(characteristic.name || "")
          );
        }
        const matchedSnapshot = matchedIdx >= 0 ? snapshot[matchedIdx] : null;
        const result = matchedIdx >= 0
          ? results[matchedIdx]
          : (characteristic.number
            ? results.find((entry) => entry && String(entry.number || "") === String(characteristic.number) && (!entry.name || String(entry.name) === String(characteristic.name || "")))
            : null);
        if (!result) {
          continue;
        }
        if (matchedSnapshot) {
          const snapBinary = matchedSnapshot.characteristicType === BINARY_CHARACTERISTIC_TYPE;
          if (snapBinary !== binary) {
            continue;
          }
          if (!binary && characteristic.unit && matchedSnapshot.unit && matchedSnapshot.unit !== characteristic.unit) {
            continue;
          }
        }
        if (binary) {
          const ok = String(result.value).trim() === "0";
          points.push({
            savedAt: record.savedAt,
            serialNumber: record.serialNumber || "",
            operator: record.operator || "",
            value: ok ? 1 : 0,
            ok,
            sourceRecord: record
          });
        } else {
          const numericValue = toNumberOrNull(result.rawValue ?? result.value);
          if (numericValue === null) {
            continue;
          }
          const evalOk = measurementPasses(characteristic, numericValue);
          points.push({
            savedAt: record.savedAt,
            serialNumber: record.serialNumber || "",
            operator: record.operator || "",
            value: numericValue,
            ok: evalOk === null ? result.ok === true : evalOk,
            sourceRecord: record
          });
        }
      }
      return { binary, limits, points };
    }

    async function renderAnalysis() {
      const token = ++analysisRequestToken;
      hoveredChartIndex = -1;
      const tooltipEl = document.querySelector("#analysis-tooltip");
      if (tooltipEl) tooltipEl.hidden = true;
      const status = document.querySelector("#analysis-status");
      const stats = document.querySelector("#analysis-stats");
      const canvas = document.querySelector("#analysis-chart");
      stats.replaceChildren();
      const part = analysisSelectedPart();
      if (!part) {
        lastAnalysisRender = { characteristic: null, points: [], limits: {} };
        status.textContent = t("Pro analýzu nejprve založte díl a vyberte ho výše.");
        drawAnalysisChart(canvas, null, [], {});
        return;
      }
      const characteristicIndex = part.characteristics.findIndex((entry, index) => characteristicKey(entry, index) === analysisCharacteristicKey);
      const resolvedIndex = characteristicIndex >= 0 ? characteristicIndex : 0;
      const characteristic = part.characteristics[resolvedIndex] || null;
      if (!characteristic) {
        lastAnalysisRender = { characteristic: null, points: [], limits: {} };
        status.textContent = t("Díl nemá žádnou měřenou charakteristiku.");
        drawAnalysisChart(canvas, null, [], {});
        return;
      }
      const items = historyMeasurements
        .filter((item) => item.partId === part.id)
        .sort((a, b) => String(a.savedAt).localeCompare(String(b.savedAt)));
      if (items.length === 0) {
        lastAnalysisRender = { characteristic, points: [], limits: {} };
        status.textContent = t("Pro vybraný díl zatím nejsou uložená žádná měření.");
        drawAnalysisChart(canvas, characteristic, [], {});
        return;
      }
      const { records, shownCount } = await loadRecordsForItems(items);
      if (token !== analysisRequestToken) {
        return;
      }
      const { binary, limits, points } = buildSpcPointsForCharacteristic(records, characteristic, resolvedIndex);
      const chartTitleEl = document.querySelector("#analysis-chart-title");
      const chartSubEl = document.querySelector("#analysis-chart-subtitle");
      const chartLegendEl = document.querySelector("#analysis-chart-legend");
      if (chartTitleEl) {
        chartTitleEl.textContent = [characteristic.number, characteristic.name].filter(Boolean).join(" – ") || t("Průběh měření");
      }
      if (chartSubEl) {
        chartSubEl.textContent = part.name || "";
      }
      const renderLegend = (itemsList) => {
        if (!chartLegendEl) return;
        chartLegendEl.replaceChildren();
        for (const [cls, label] of itemsList) {
          const item = document.createElement("span");
          item.className = `spc-legend-item ${cls}`;
          item.textContent = label;
          chartLegendEl.append(item);
        }
      };

      const renderSummaryCard = ({ title, headerBadge, headerTone, bigMetrics, progress, rows }) => {
        const card = document.createElement("div");
        card.className = "spc-stat-card";
        const head = document.createElement("div");
        head.className = "spc-stat-card-head";
        const h = document.createElement("span");
        h.className = "spc-stat-card-title";
        h.textContent = title;
        head.append(h);
        if (headerBadge) {
          const b = document.createElement("span");
          b.className = `spc-status-pill${headerTone ? ` is-${headerTone}` : ""}`;
          b.textContent = headerBadge;
          head.append(b);
        }
        card.append(head);
        if (bigMetrics && bigMetrics.length) {
          const grid = document.createElement("div");
          grid.className = "spc-cap-pair";
          for (const m of bigMetrics) {
            const box = document.createElement("div");
            box.className = `spc-cap-box${m.tone ? ` is-${m.tone}` : ""}`;
            const l = document.createElement("span");
            l.textContent = m.label;
            const v = document.createElement("strong");
            v.textContent = m.value;
            box.append(l, v);
            grid.append(box);
          }
          card.append(grid);
        }
        if (progress) {
          const pWrap = document.createElement("div");
          pWrap.className = "spc-pass-block";
          const pTop = document.createElement("div");
          pTop.className = "spc-pass-top";
          const pl = document.createElement("span");
          pl.textContent = progress.label;
          const pv = document.createElement("strong");
          pv.textContent = progress.text;
          pTop.append(pl, pv);
          const track = document.createElement("div");
          track.className = "history-ratio-track";
          const fill = document.createElement("div");
          fill.className = "history-ratio-fill";
          fill.style.width = `${progress.pct}%`;
          track.append(fill);
          pWrap.append(pTop, track);
          card.append(pWrap);
        }
        if (rows && rows.length) {
          const dl = document.createElement("div");
          dl.className = "spc-kv-list";
          for (const [k, v] of rows) {
            const row = document.createElement("div");
            row.className = "spc-kv-row";
            const key = document.createElement("span");
            key.textContent = k;
            const val = document.createElement("strong");
            val.textContent = v;
            row.append(key, val);
            dl.append(row);
          }
          card.append(dl);
        }
        return card;
      };

      const truncatedStatusText = items.length > shownCount
        ? t("Zobrazeno posledních {0} z {1} měření.", shownCount, items.length)
        : "";

      if (binary) {
        const okCount = points.filter((point) => point.ok).length;
        const nokCount = points.length - okCount;
        const pct = points.length ? Math.round((okCount / points.length) * 100) : 0;
        renderLegend([
          ["is-line", t("Naměřeno")],
          ["is-ok", "OK"],
          ["is-nok", "NOK"]
        ]);
        stats.replaceChildren(
          renderSummaryCard({
            title: t("Výsledek"),
            headerBadge: points.length ? `${pct} %` : "—",
            headerTone: nokCount === 0 && points.length > 0 ? "ok" : (nokCount > 0 ? "nok" : ""),
            progress: { label: t("Vyhovuje"), text: `${okCount} / ${points.length}`, pct },
            rows: [
              [t("Počet měření"), String(points.length)],
              ["OK", String(okCount)],
              ["NOK", String(nokCount)]
            ]
          })
        );
        status.textContent = truncatedStatusText;
        lastAnalysisRender = { partName: part.name, characteristic, points, limits, metrics: null };
        drawAnalysisChart(canvas, characteristic, points, limits);
        return;
      }
      if (points.length === 0) {
        renderLegend([]);
        status.textContent = t("Pro tuto charakteristiku nejsou žádné numerické hodnoty.");
        lastAnalysisRender = { partName: part.name, characteristic, points: [], limits, metrics: null };
        drawAnalysisChart(canvas, characteristic, [], limits);
        return;
      }
      const values = points.map((point) => point.value);
      const metrics = computeSpcMetrics(values, limits.lower, limits.upper);
      const okCount = points.filter((point) => point.ok).length;
      const pct = metrics.n ? Math.round((okCount / metrics.n) * 100) : 0;
      const unitSuffix = characteristic.unit ? ` ${characteristic.unit}` : "";
      const cpkTargetStr = typeof normalizeCpkTarget === "function" ? normalizeCpkTarget(characteristic.cpkTarget) : (characteristic.cpkTarget || "1.33");
      const cpkTarget = Number(cpkTargetStr) || 1.33;
      const capState = resolveSpcCapabilityStatus(metrics, cpkTarget, okCount, metrics.n, limits);
      const rangeVal = metrics.max - metrics.min;
      const tolText = formatToleranceDisplay(characteristic, true);

      const legendItems = [
        ["is-line", t("Naměřeno")],
        ["is-limit", t("Meze")]
      ];
      if (Number.isFinite(metrics.average)) legendItems.push(["is-mean", t("Průměr (X̄)")]);
      if (Number.isFinite(limits.nominal)) legendItems.push(["is-nominal", t("Nominál")]);
      renderLegend(legendItems);

      stats.replaceChildren(
        renderSummaryCard({
          title: t("Způsobilost procesu"),
          headerBadge: capState.label,
          headerTone: capState.tone,
          bigMetrics: [
            { label: "Cpk", value: capState.cpkDisplay, tone: capState.cpkTone },
            { label: "Cp", value: capState.cpDisplay, tone: capState.cpTone }
          ],
          progress: { label: t("Vyhovuje"), text: `${okCount} / ${metrics.n} (${pct} %)`, pct }
        }),
        renderSummaryCard({
          title: t("Statistika hodnot"),
          rows: [
            [t("Počet měření"), String(metrics.n)],
            [t("Cílové Cpk"), `≥ ${formatHistoryNumber(cpkTarget)}`],
            [t("Průměr (X̄)"), `${formatHistoryNumber(Number(metrics.average.toFixed(4)))}${unitSuffix}`],
            [t("Sm. odchylka (s)"), metrics.stdDev !== null ? formatHistoryNumber(Number(metrics.stdDev.toFixed(4))) : "—"],
            [t("Pp / Ppk"), metrics.ppk !== null ? `${metrics.pp !== null ? formatHistoryNumber(Number(metrics.pp.toFixed(2))) : "—"} / ${formatHistoryNumber(Number(metrics.ppk.toFixed(2)))}` : "—"],
            [t("Minimum"), `${formatHistoryNumber(metrics.min)}${unitSuffix}`],
            [t("Maximum"), `${formatHistoryNumber(metrics.max)}${unitSuffix}`],
            [t("Rozpětí (R)"), `${formatHistoryNumber(Number(rangeVal.toFixed(4)))}${unitSuffix}`],
            [t("Toleranční meze"), tolText]
          ]
        })
      );
      status.textContent = truncatedStatusText;
      lastAnalysisRender = { partName: part.name, characteristic, points, limits, metrics, cpkTarget };
      drawAnalysisChart(canvas, characteristic, points, limits);
    }

    let lastChartHitPoints = [];
    let hoveredChartIndex = -1;

    function hexToRgba(hex, alpha, fallback) {
      const cleaned = String(hex || "").trim();
      const match = /^#([0-9a-f]{6})$/i.exec(cleaned);
      if (!match) {
        return fallback;
      }
      const num = Number.parseInt(match[1], 16);
      return `rgba(${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}, ${alpha})`;
    }

    function redrawActiveAnalysisChart() {
      if (typeof historyPage !== "undefined" && !historyPage.hidden && historyTab === "analysis" && lastAnalysisRender?.characteristic) {
        const canvas = document.querySelector("#analysis-chart");
        if (canvas) {
          drawAnalysisChart(canvas, lastAnalysisRender.characteristic, lastAnalysisRender.points, lastAnalysisRender.limits);
        }
      }
    }

    function drawAnalysisChart(canvas, characteristic, points, limits, forceLight = false, highlightIndex = -1) {
      const dpr = forceLight ? 2 : (window.devicePixelRatio || 1);
      const width = forceLight ? 900 : (canvas.clientWidth || 760);
      const height = 380;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      if (!forceLight) {
        canvas.style.height = `${height}px`;
      }
      const ctx = canvas.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const dark = !forceLight && document.body.dataset.theme === "dark";
      if (forceLight) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
      const computedAccent = !forceLight
        ? getComputedStyle(document.body).getPropertyValue("--accent").trim()
        : "";
      const textColor = dark ? "#9fb0c3" : "#526071";
      const labelBoldColor = dark ? "#e2e8f0" : "#1e293b";
      const axisColor = dark ? "rgba(148, 163, 184, 0.28)" : "rgba(30, 41, 59, 0.18)";
      const lineColor = forceLight ? "#0f766e" : (computedAccent || (dark ? "#2dd4bf" : "#0f766e"));
      const areaTopColor = hexToRgba(lineColor, dark ? 0.20 : 0.14, dark ? "rgba(45, 212, 191, 0.20)" : "rgba(15, 118, 110, 0.14)");
      const areaBottomColor = hexToRgba(lineColor, 0, dark ? "rgba(45, 212, 191, 0.00)" : "rgba(15, 118, 110, 0.00)");
      const okColor = dark ? "#34d399" : "#15803d";
      const nokColor = dark ? "#fb7185" : "#be123c";
      const meanColor = dark ? "#f59e0b" : "#b45309";
      const nominalColor = dark ? "#94a3b8" : "#475569";
      const bandColor = hexToRgba(lineColor, dark ? 0.11 : 0.075, dark ? "rgba(20, 184, 166, 0.11)" : "rgba(15, 118, 110, 0.075)");
      const gridColor = dark ? "rgba(148, 163, 184, 0.10)" : "rgba(15, 23, 42, 0.065)";
      const pointStroke = dark ? "#161e28" : "#ffffff";

      if (!forceLight) {
        lastChartHitPoints = [];
      }
      if (!characteristic || points.length === 0) {
        ctx.fillStyle = textColor;
        ctx.font = "500 14px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(t("Žádná data k zobrazení."), width / 2, height / 2);
        return;
      }
      const sampleNums = [
        ...points.map((p) => p.value),
        ...(Number.isFinite(limits?.lower) ? [limits.lower] : []),
        ...(Number.isFinite(limits?.upper) ? [limits.upper] : []),
        ...(Number.isFinite(limits?.nominal) ? [limits.nominal] : [])
      ];
      ctx.font = "500 11px system-ui, sans-serif";
      const maxLabelWidth = sampleNums.reduce((acc, v) => {
        const txt = typeof formatHistoryNumber === "function" ? formatHistoryNumber(Number(v.toFixed(4))) : String(v);
        return Math.max(acc, ctx.measureText(txt).width);
      }, 36);
      const margin = { left: Math.min(104, Math.max(58, Math.ceil(maxLabelWidth + 20))), right: 56, top: 24, bottom: 44 };
      const plotWidth = Math.max(120, width - margin.left - margin.right);
      const plotHeight = Math.max(120, height - margin.top - margin.bottom);
      const binary = characteristic.characteristicType === BINARY_CHARACTERISTIC_TYPE;

      function niceCeil(value, step) {
        return Math.ceil(value / step - 1e-9) * step;
      }
      function niceFloor(value, step) {
        return Math.floor(value / step + 1e-9) * step;
      }
      function niceStep(range, targetTicks = 5) {
        if (!Number.isFinite(range) || range <= 0) {
          return 1;
        }
        const raw = range / targetTicks;
        const magnitude = Math.pow(10, Math.floor(Math.log10(raw)));
        if (!Number.isFinite(magnitude) || magnitude <= 0) {
          return 1;
        }
        for (const factor of [1, 2, 2.5, 5, 10]) {
          if (factor * magnitude >= raw) {
            return factor * magnitude;
          }
        }
        return 10 * magnitude;
      }

      let yMin;
      let yMax;
      let yTicks;
      const meanVal = !binary && points.length > 0
        ? points.reduce((sum, p) => sum + p.value, 0) / points.length
        : null;

      if (binary) {
        yMin = -0.2;
        yMax = 1.2;
        yTicks = [0, 1];
      } else {
        let lo = Number.isFinite(limits.lower) ? limits.lower : Infinity;
        let hi = Number.isFinite(limits.upper) ? limits.upper : -Infinity;
        if (Number.isFinite(limits.nominal)) {
          if (limits.nominal < lo) lo = limits.nominal;
          if (limits.nominal > hi) hi = limits.nominal;
        }
        for (const point of points) {
          if (point.value < lo) lo = point.value;
          if (point.value > hi) hi = point.value;
        }
        const allNonNegative = lo >= 0 && (!Number.isFinite(limits.lower) || limits.lower >= 0);
        if (hi - lo < 1e-9) {
          const pad = Math.max(0.5, Math.abs(lo) * 0.05);
          hi += pad;
          lo -= pad;
        }
        const padding = (hi - lo) * 0.14;
        lo -= padding;
        hi += padding;
        if (allNonNegative && lo < 0) {
          lo = 0;
        }
        const step = niceStep(hi - lo, 5);
        yMin = niceFloor(lo, step);
        if (allNonNegative && yMin < 0) {
          yMin = 0;
        }
        yMax = niceCeil(hi, step);
        if (yMax - yMin < 1e-9) {
          yMax = yMin + step;
        }
        const yStep = niceStep(yMax - yMin, 5);
        yTicks = [];
        for (let i = 0, value = yMin; i < 30 && value <= yMax + yStep * 1e-6; i += 1, value = yMin + i * yStep) {
          yTicks.push(Number(value.toPrecision(12)));
        }
      }

      const xPad = points.length <= 1 ? 0 : Math.min(20, plotWidth * 0.03);
      const xAt = (index) => margin.left + (points.length === 1
        ? plotWidth / 2
        : xPad + (index / (points.length - 1)) * (plotWidth - xPad * 2));
      const yAt = (value) => margin.top + plotHeight - ((value - yMin) / (yMax - yMin)) * plotHeight;

      // Tolerance band (two-sided or one-sided)
      if (!binary && (Number.isFinite(limits.lower) || Number.isFinite(limits.upper))) {
        const yTop = Number.isFinite(limits.upper) ? yAt(limits.upper) : margin.top;
        const yBot = Number.isFinite(limits.lower) ? yAt(limits.lower) : (margin.top + plotHeight);
        ctx.fillStyle = bandColor;
        ctx.fillRect(margin.left, yTop, plotWidth, Math.max(1, yBot - yTop));
      }

      // Horizontal grid lines & Y axis labels
      ctx.font = "11px ui-monospace, system-ui, sans-serif";
      for (const value of yTicks) {
        const yy = yAt(value);
        ctx.strokeStyle = gridColor;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(margin.left, yy);
        ctx.lineTo(margin.left + plotWidth, yy);
        ctx.stroke();
        ctx.fillStyle = textColor;
        ctx.textAlign = "right";
        const tickLabel = binary ? (value === 1 ? "OK" : "NOK") : formatHistoryNumber(value);
        ctx.fillText(tickLabel, margin.left - 10, yy + 4);
      }

      // Axes
      ctx.strokeStyle = axisColor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(margin.left, margin.top);
      ctx.lineTo(margin.left, margin.top + plotHeight);
      ctx.lineTo(margin.left + plotWidth, margin.top + plotHeight);
      ctx.stroke();

      // X axis ticks (show every index when <= 15 points, otherwise evenly spaced)
      ctx.textAlign = "center";
      ctx.font = "11px ui-monospace, system-ui, sans-serif";
      let labelIndexes;
      if (points.length <= 15) {
        labelIndexes = points.map((_, idx) => idx);
      } else {
        const stepX = Math.ceil(points.length / 8);
        labelIndexes = [];
        for (let i = 0; i < points.length; i += stepX) labelIndexes.push(i);
        if (labelIndexes[labelIndexes.length - 1] !== points.length - 1) {
          labelIndexes.push(points.length - 1);
        }
      }
      for (const index of labelIndexes) {
        const xx = xAt(index);
        ctx.fillStyle = textColor;
        ctx.fillText(String(index + 1), xx, margin.top + plotHeight + 18);
      }
      ctx.font = "500 11px system-ui, sans-serif";
      ctx.fillStyle = textColor;
      ctx.fillText(t("č. měření"), margin.left + plotWidth / 2, margin.top + plotHeight + 36);

      // Right-edge reference line tags (avoid overlap with simple vertical spacing)
      const rightTags = [];
      const drawRefLine = (val, color, dash, tagText) => {
        if (!Number.isFinite(val)) return;
        const yy = yAt(val);
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.5;
        ctx.setLineDash(dash);
        ctx.beginPath();
        ctx.moveTo(margin.left, yy);
        ctx.lineTo(margin.left + plotWidth, yy);
        ctx.stroke();
        ctx.setLineDash([]);
        if (tagText) {
          rightTags.push({ y: yy, color, text: tagText });
        }
      };

      if (!binary) {
        drawRefLine(limits.upper, nokColor, [5, 4], "USL");
        drawRefLine(limits.lower, nokColor, [5, 4], "LSL");
        if (Number.isFinite(limits.nominal)) {
          drawRefLine(limits.nominal, nominalColor, [6, 4], "Nom");
        }
        if (Number.isFinite(meanVal)) {
          drawRefLine(meanVal, meanColor, [2, 3], "X̄");
        }
      }

      // Draw right-edge labels without collision
      rightTags.sort((a, b) => a.y - b.y);
      let lastTagY = -999;
      ctx.font = "700 10.5px ui-monospace, system-ui, sans-serif";
      ctx.textAlign = "left";
      for (const tag of rightTags) {
        const drawY = Math.max(tag.y, lastTagY + 13);
        lastTagY = drawY;
        ctx.fillStyle = tag.color;
        ctx.fillText(tag.text, margin.left + plotWidth + 7, drawY + 3.5);
      }

      // Soft gradient area fill under measurement trend
      if (points.length >= 2) {
        const grad = ctx.createLinearGradient(0, margin.top, 0, margin.top + plotHeight);
        grad.addColorStop(0, areaTopColor);
        grad.addColorStop(1, areaBottomColor);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(xAt(0), margin.top + plotHeight);
        points.forEach((point, index) => {
          ctx.lineTo(xAt(index), yAt(point.value));
        });
        ctx.lineTo(xAt(points.length - 1), margin.top + plotHeight);
        ctx.closePath();
        ctx.fill();
      }

      // Trend polyline
      ctx.strokeStyle = lineColor;
      ctx.lineWidth = 2.4;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.beginPath();
      points.forEach((point, index) => {
        const px = xAt(index);
        const py = yAt(point.value);
        if (index === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();

      // Hover vertical guide
      if (!forceLight && highlightIndex >= 0 && highlightIndex < points.length) {
        const hx = xAt(highlightIndex);
        ctx.strokeStyle = axisColor;
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(hx, margin.top);
        ctx.lineTo(hx, margin.top + plotHeight);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Data points + optional value labels when <= 16 points
      const showValueLabels = !binary && points.length <= 16;
      ctx.font = "600 10.5px ui-monospace, system-ui, sans-serif";
      ctx.textAlign = "center";
      for (const [index, point] of points.entries()) {
        const px = xAt(index);
        const py = yAt(point.value);
        const isHot = !forceLight && index === highlightIndex;
        if (!forceLight) {
          lastChartHitPoints.push({ index, x: px, y: py, point });
        }
        if (isHot) {
          ctx.fillStyle = point.ok ? "rgba(21, 128, 61, 0.22)" : "rgba(190, 18, 60, 0.24)";
          ctx.beginPath();
          ctx.arc(px, py, 10, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = point.ok ? okColor : nokColor;
        ctx.beginPath();
        ctx.arc(px, py, isHot ? 6 : 4.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = pointStroke;
        ctx.stroke();

        if (showValueLabels) {
          ctx.fillStyle = point.ok ? labelBoldColor : nokColor;
          const labelY = py - 10 < margin.top + 8 ? py + 17 : py - 10;
          ctx.fillText(formatHistoryNumber(point.value), px, labelY);
        }
      }
    }

    const analysisCanvasEl = document.querySelector("#analysis-chart");
    const analysisTooltipEl = document.querySelector("#analysis-tooltip");
    if (analysisCanvasEl && analysisTooltipEl) {
      analysisCanvasEl.addEventListener("click", (event) => {
        if (!lastAnalysisRender?.characteristic || lastChartHitPoints.length === 0) return;
        const rect = analysisCanvasEl.getBoundingClientRect();
        const mx = event.clientX - rect.left;
        const my = event.clientY - rect.top;
        let nearest = null;
        let minDist = 18;
        for (const hp of lastChartHitPoints) {
          const dist = Math.hypot(hp.x - mx, hp.y - my);
          if (dist < minDist) {
            minDist = dist;
            nearest = hp;
          }
        }
        if (nearest?.point?.sourceRecord && typeof openMeasurementDetail === "function") {
          openMeasurementDetail({ record: nearest.point.sourceRecord, local: false });
        }
      });
      analysisCanvasEl.addEventListener("mousemove", (event) => {
        if (!lastAnalysisRender?.characteristic || lastChartHitPoints.length === 0) {
          analysisTooltipEl.hidden = true;
          return;
        }
        const rect = analysisCanvasEl.getBoundingClientRect();
        const mx = event.clientX - rect.left;
        const my = event.clientY - rect.top;
        let nearest = null;
        let minDist = 28;
        for (const hp of lastChartHitPoints) {
          const dist = Math.hypot(hp.x - mx, hp.y - my);
          if (dist < minDist) {
            minDist = dist;
            nearest = hp;
          }
        }
        if (!nearest) {
          if (hoveredChartIndex !== -1) {
            hoveredChartIndex = -1;
            drawAnalysisChart(analysisCanvasEl, lastAnalysisRender.characteristic, lastAnalysisRender.points, lastAnalysisRender.limits, false, -1);
          }
          analysisTooltipEl.hidden = true;
          return;
        }
        if (hoveredChartIndex !== nearest.index) {
          hoveredChartIndex = nearest.index;
          drawAnalysisChart(analysisCanvasEl, lastAnalysisRender.characteristic, lastAnalysisRender.points, lastAnalysisRender.limits, false, hoveredChartIndex);
        }
        const binary = lastAnalysisRender.characteristic.characteristicType === BINARY_CHARACTERISTIC_TYPE;
        const unit = lastAnalysisRender.characteristic.unit ? ` ${lastAnalysisRender.characteristic.unit}` : "";
        const valText = binary ? (nearest.point.ok ? "OK" : "NOK") : `${formatHistoryNumber(nearest.point.value)}${unit}`;
        analysisTooltipEl.replaceChildren();
        const title = document.createElement("div");
        title.className = "spc-tooltip-head";
        const idxSpan = document.createElement("strong");
        idxSpan.textContent = t("Měření #{0}", nearest.index + 1);
        const badge = document.createElement("span");
        badge.className = `history-badge ${nearest.point.ok ? "ok" : "nok"}`;
        badge.textContent = nearest.point.ok ? "OK" : "NOK";
        title.append(idxSpan, badge);
        const valLine = document.createElement("div");
        valLine.className = "spc-tooltip-val";
        valLine.textContent = valText;
        const meta = document.createElement("div");
        meta.className = "spc-tooltip-meta";
        meta.textContent = [nearest.point.serialNumber, nearest.point.operator, formatHistoryDate(nearest.point.savedAt)].filter(Boolean).join(" · ");
        analysisTooltipEl.append(title, valLine, meta);
        analysisTooltipEl.hidden = false;
        const leftPos = Math.min(Math.max(12, nearest.x - 95), Math.max(12, rect.width - 210));
        const topPos = nearest.y > 120 ? nearest.y - 88 : nearest.y + 18;
        analysisTooltipEl.style.left = `${leftPos}px`;
        analysisTooltipEl.style.top = `${topPos}px`;
      });
      analysisCanvasEl.addEventListener("mouseleave", () => {
        analysisTooltipEl.hidden = true;
        if (hoveredChartIndex !== -1 && lastAnalysisRender?.characteristic) {
          hoveredChartIndex = -1;
          drawAnalysisChart(analysisCanvasEl, lastAnalysisRender.characteristic, lastAnalysisRender.points, lastAnalysisRender.limits, false, -1);
        }
      });
    }

    window.addEventListener("resize", () => {
      if (!historyPage.hidden && historyTab === "analysis" && lastAnalysisRender) {
        window.cancelAnimationFrame(analysisResizeFrame);
        analysisResizeFrame = window.requestAnimationFrame(() => {
          const canvas = document.querySelector("#analysis-chart");
          drawAnalysisChart(canvas, lastAnalysisRender.characteristic, lastAnalysisRender.points, lastAnalysisRender.limits);
        });
      }
    });

    document.querySelector("#close-about").addEventListener("click", () => {
      closeAppModal(document.querySelector("#about-modal"));
    });
    document.querySelector("#toggle-theme").addEventListener("click", () => {
      applyTheme(document.body.dataset.theme === "dark" ? "light" : "dark");
      if (!historyPage.hidden && historyTab === "analysis" && lastAnalysisRender) {
        drawAnalysisChart(document.querySelector("#analysis-chart"), lastAnalysisRender.characteristic, lastAnalysisRender.points, lastAnalysisRender.limits);
      }
      showSettingsSaveToast(document.body.dataset.theme === "dark"
        ? t("Tmavý režim byl zapnut.")
        : t("Světlý režim byl zapnut."));
    });

    function buildExportDateStamp(date = new Date()) {
      const pad = (n) => String(n).padStart(2, "0");
      return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}`;
    }

    async function saveExportedArtifact(filename, blobOrText, kind) {
      if (window.electronAPI?.saveExportFile) {
        const payload = typeof blobOrText === "string"
          ? blobOrText
          : new Uint8Array(await blobOrText.arrayBuffer());
        return window.electronAPI.saveExportFile(filename, payload, kind);
      }
      const blob = typeof blobOrText === "string"
        ? new Blob([blobOrText], { type: "text/csv;charset=utf-8" })
        : blobOrText;
      downloadBlob(blob, filename);
      return { saved: true, name: filename };
    }

    document.querySelector("#export-history-csv")?.addEventListener("click", async (event) => {
      const btn = event.currentTarget;
      if (btn.disabled) return;
      const statusEl = document.querySelector("#history-status");
      const items = filteredHistoryItems();
      if (items.length === 0) {
        if (statusEl) {
          statusEl.className = "hint error";
          statusEl.textContent = t("Pro aktuální filtr nejsou žádná měření k exportu.");
        }
        return;
      }
      btn.disabled = true;
      try {
        if (statusEl) {
          statusEl.className = "hint";
          statusEl.textContent = t("Připravuji export CSV...");
        }
        const records = [];
        const localArchiveCache = items.some((item) => item.local) ? loadLocalMeasurementArchive() : null;
        for (const item of items) {
          try {
            const record = await loadRecordForItem(item, localArchiveCache);
            if (record) {
              records.push({ ...record, allOk: item.allOk });
            }
          } catch {
            // Poškozený záznam při exportu přeskočíme.
          }
        }
        if (records.length === 0) {
          if (statusEl) {
            statusEl.className = "hint error";
            statusEl.textContent = t("Pro aktuální filtr nejsou žádná měření k exportu.");
          }
          return;
        }
        const csv = PlanCheckCore.buildHistoryCsv(records, {
          delimiter: PlanCheckI18n.language === "en" ? "," : ";",
          decimalSeparator: PlanCheckI18n.language === "en" ? "." : ",",
          binaryType: BINARY_CHARACTERISTIC_TYPE,
          formatDate: (iso) => formatHistoryDate(iso),
          labels: {
            date: t("Datum a čas"),
            part: t("Díl"),
            serialNumber: t("Sériové číslo"),
            operator: t("Obsluha"),
            result: t("Výsledek"),
            ok: "OK",
            nok: "NOK"
          }
        });
        const filename = t("plancheck-historie-{0}.csv", buildExportDateStamp());
        const outcome = await saveExportedArtifact(filename, csv, "csv");
        if (statusEl) {
          if (outcome?.saved) {
            statusEl.className = "hint success";
            statusEl.textContent = t("Export CSV byl uložen ({0} měření).", records.length);
          } else {
            statusEl.className = "hint";
            statusEl.textContent = t("Export byl zrušen.");
          }
        }
      } catch (error) {
        if (statusEl) {
          statusEl.className = "hint error";
          statusEl.textContent = t("Export CSV se nepodařil: {0}", error.message);
        }
      } finally {
        btn.disabled = false;
      }
    });

    function sanitizeExportSegment(value) {
      const cleaned = String(value || "")
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-zA-Z0-9._-]+/g, "_")
        .replace(/^_+|_+$/g, "")
        .slice(0, 40);
      return cleaned || "plancheck";
    }

    document.querySelector("#export-analysis-png")?.addEventListener("click", async (event) => {
      const btn = event.currentTarget;
      if (btn.disabled) return;
      const statusEl = document.querySelector("#analysis-status");
      if (!lastAnalysisRender?.characteristic || !lastAnalysisRender.points?.length) {
        if (statusEl) {
          statusEl.className = "hint error";
          statusEl.textContent = t("Nejsou dostupná žádná data pro export grafu.");
        }
        return;
      }
      btn.disabled = true;
      try {
        const exportCanvas = document.createElement("canvas");
        drawAnalysisChart(exportCanvas, lastAnalysisRender.characteristic, lastAnalysisRender.points, lastAnalysisRender.limits, true);
        const blob = await new Promise((resolve, reject) => {
          exportCanvas.toBlob((result) => {
            if (result) resolve(result);
            else reject(new Error(t("Graf se nepodařilo převést do PNG.")));
          }, "image/png");
        });
        const safePart = sanitizeExportSegment(lastAnalysisRender.partName);
        const filename = `plancheck-spc-${safePart}-${buildExportDateStamp()}.png`;
        const outcome = await saveExportedArtifact(filename, blob, "png");
        if (statusEl) {
          if (outcome?.saved) {
            statusEl.className = "hint success";
            statusEl.textContent = t("Graf analýzy byl uložen jako PNG.");
          } else {
            statusEl.className = "hint";
            statusEl.textContent = t("Export byl zrušen.");
          }
        }
      } catch (error) {
        if (statusEl) {
          statusEl.className = "hint error";
          statusEl.textContent = t("Export grafu se nepodařil: {0}", error.message);
        }
      } finally {
        btn.disabled = false;
      }
    });

    function renderSpcPdfPreview(container, statusEl) {
      if (!container) return;
      container.replaceChildren();
      if (!lastAnalysisRender?.characteristic || !lastAnalysisRender.points?.length) {
        if (statusEl) {
          statusEl.className = "hint error";
          statusEl.textContent = t("Nejsou dostupná žádná data pro SPC protokol.");
        }
        return;
      }
      const { partName, characteristic, limits, metrics, points } = lastAnalysisRender;
      const binary = characteristic.characteristicType === BINARY_CHARACTERISTIC_TYPE;
      const unitSuffix = characteristic.unit ? ` ${characteristic.unit}` : "";
      const targetCpk = Number(lastAnalysisRender.cpkTarget || characteristic.cpkTarget || 1.33) || 1.33;
      const safeMetrics = metrics || { n: points.length, average: null, stdDev: null, min: null, max: null, cp: null, cpk: null };
      const okCount = points.filter((p) => p.ok).length;
      const nokCount = points.length - okCount;
      const pct = points.length > 0 ? Math.round((okCount / points.length) * 100) : 0;
      const capState = binary
        ? { label: points.length ? `${pct} % OK` : "—", tone: nokCount === 0 && points.length > 0 ? "ok" : (nokCount > 0 ? "nok" : "") }
        : resolveSpcCapabilityStatus(safeMetrics, targetCpk, okCount, points.length, limits);

      const exportCanvas = document.createElement("canvas");
      drawAnalysisChart(exportCanvas, characteristic, points, limits, true);
      const chartDataUrl = exportCanvas.toDataURL("image/png");
      const charTitle = [characteristic.number, characteristic.name].filter(Boolean).join(" – ") || "—";
      const limitSummary = binary ? "OK / NOK" : formatToleranceDisplay(characteristic, true);

      const el = (tag, className, text) => {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
      };

      const sheet = el("article", "spc-preview-sheet");

      // Header bar
      const topbar = el("div", "spc-pv-topbar");
      const topLeft = el("div", "spc-pv-left");
      const logoImg = document.createElement("img");
      logoImg.className = "spc-pv-logo";
      logoImg.src = "app-icon.png";
      logoImg.alt = "PlanCheck";
      logoImg.width = 40;
      logoImg.height = 40;
      const topLeftText = el("div");
      topLeftText.append(
        el("div", "spc-pv-title", t("SPC protokol analýzy měření")),
        el("div", "spc-pv-sub", `${partName || "—"} · ${charTitle}`)
      );
      topLeft.append(logoImg, topLeftText);
      const topRight = el("div", "spc-pv-right");
      topRight.append(
        el("div", "spc-pv-brand", "PlanCheck"),
        el("div", "spc-pv-date", formatHistoryDate(new Date().toISOString()))
      );
      topbar.append(topLeft, topRight);
      sheet.append(topbar);

      // Meta grid (aligned 1:1 with exported SPC PDF)
      const meta = el("div", "spc-pv-meta");
      const metaEntries = [
        [t("Díl"), partName || "—"],
        [t("Charakteristika"), charTitle],
        [t("Typ charakteristiky"), displayCharacteristicType(characteristic.characteristicType) || "—"],
        [t("Toleranční meze"), limitSummary]
      ];
      for (const [k, v] of metaEntries) {
        const item = el("div", "spc-pv-meta-item");
        item.append(el("span", "", k), el("strong", "", v));
        meta.append(item);
      }
      sheet.append(meta);

      // Dashboard: chart + sidebar
      const dash = el("div", "spc-pv-dashboard");
      const chartCard = el("div", "spc-pv-chart-card");
      const chartHead = el("div", "spc-pv-chart-head");
      const chartTitleWrap = el("div");
      chartTitleWrap.append(
        el("div", "spc-pv-chart-title", charTitle),
        el("div", "spc-pv-chart-sub", partName || "")
      );
      const legend = el("div", "spc-pv-legend");
      const legendItems = binary
        ? [["is-line", t("Naměřeno")], ["is-ok", "OK"], ["is-nok", "NOK"]]
        : [
            ["is-line", t("Naměřeno")],
            ["is-limit", t("Meze")],
            ["is-mean", t("Průměr (X̄)")],
            ...(Number.isFinite(limits?.nominal) ? [["is-nom", t("Nominál")]] : [])
          ];
      for (const [cls, label] of legendItems) {
        legend.append(el("span", `spc-pv-leg ${cls}`, label));
      }
      chartHead.append(chartTitleWrap, legend);
      const chartBody = el("div", "spc-pv-chart-body");
      const chartImg = document.createElement("img");
      chartImg.src = chartDataUrl;
      chartImg.alt = charTitle;
      chartBody.append(chartImg);
      chartCard.append(chartHead, chartBody);

      const sidebar = el("div", "spc-pv-sidebar");
      const capCard = el("div", "spc-pv-side-card");
      const capHead = el("div", "spc-pv-card-head");
      capHead.append(
        el("span", "spc-pv-card-title", binary ? t("Výsledek") : t("Způsobilost procesu")),
        el("span", `spc-pv-pill${capState.tone ? ` is-${capState.tone}` : ""}`, capState.label)
      );
      capCard.append(capHead);
      if (!binary) {
        const pair = el("div", "spc-pv-cap-pair");
        const cpkBox = el("div", `spc-pv-cap-box${capState.cpkTone ? ` is-${capState.cpkTone}` : ""}`);
        cpkBox.append(
          el("span", "", "Cpk"),
          el("strong", "", capState.cpkDisplay)
        );
        const cpBox = el("div", `spc-pv-cap-box${capState.cpTone ? ` is-${capState.cpTone}` : ""}`);
        cpBox.append(
          el("span", "", "Cp"),
          el("strong", "", capState.cpDisplay)
        );
        pair.append(cpkBox, cpBox);
        capCard.append(pair);
      }
      const passBlock = el("div", "spc-pv-pass-block");
      const passTop = el("div", "spc-pv-pass-top");
      passTop.append(el("span", "", t("Vyhovuje")), el("strong", "", `${okCount} / ${points.length} (${pct} %)`));
      const prog = document.createElement("progress");
      prog.className = "spc-pv-progress";
      prog.max = 100;
      prog.value = pct;
      passBlock.append(passTop, prog);
      capCard.append(passBlock);
      sidebar.append(capCard);

      const statsCard = el("div", "spc-pv-side-card");
      const statsHead = el("div", "spc-pv-card-head");
      statsHead.append(el("span", "spc-pv-card-title", t("Statistika hodnot")));
      statsCard.append(statsHead);
      const rangeVal = (safeMetrics.max !== null && safeMetrics.min !== null) ? safeMetrics.max - safeMetrics.min : null;
      const kvRows = binary
        ? [
            [t("Počet měření"), String(points.length)],
            ["OK", String(okCount)],
            ["NOK", String(nokCount)]
          ]
        : [
            [t("Počet měření"), String(safeMetrics.n)],
            [t("Cílové Cpk"), `≥ ${formatHistoryNumber(targetCpk)}`],
            [t("Průměr (X̄)"), safeMetrics.average !== null ? `${formatHistoryNumber(Number(safeMetrics.average.toFixed(4)))}${unitSuffix}` : "—"],
            [t("Sm. odchylka (s)"), safeMetrics.stdDev !== null ? formatHistoryNumber(Number(safeMetrics.stdDev.toFixed(4))) : "—"],
            [t("Minimum"), safeMetrics.min !== null ? `${formatHistoryNumber(safeMetrics.min)}${unitSuffix}` : "—"],
            [t("Maximum"), safeMetrics.max !== null ? `${formatHistoryNumber(safeMetrics.max)}${unitSuffix}` : "—"],
            [t("Rozpětí (R)"), rangeVal !== null ? `${formatHistoryNumber(Number(rangeVal.toFixed(4)))}${unitSuffix}` : "—"],
            [t("Toleranční meze"), limitSummary]
          ];
      for (const [k, v] of kvRows) {
        const row = el("div", "spc-pv-kv-row");
        row.append(el("span", "", k), el("strong", "", v));
        statsCard.append(row);
      }
      sidebar.append(statsCard);
      dash.append(chartCard, sidebar);
      sheet.append(dash);

      // Measurement rows table (aligned 1:1 with exported SPC PDF)
      const table = el("table", "spc-pv-table");
      const thead = document.createElement("thead");
      const headTr = document.createElement("tr");
      for (const heading of ["#", t("Datum a čas"), t("Sériové číslo"), t("Obsluha"), t("Naměřeno"), t("Výsledek")]) {
        headTr.append(el("th", "", heading));
      }
      thead.append(headTr);
      table.append(thead);
      const tbody = document.createElement("tbody");
      points.forEach((point, index) => {
        const tr = el("tr", point.ok ? "" : "is-nok");
        const valText = binary ? (point.ok ? "OK" : "NOK") : `${formatHistoryNumber(point.value)}${unitSuffix}`;
        tr.append(
          el("td", "is-num", String(index + 1)),
          el("td", "", formatHistoryDate(point.savedAt)),
          el("td", "is-mono", point.serialNumber || "—"),
          el("td", "", point.operator || "—"),
          el("td", "is-mono", valText)
        );
        const resTd = el("td", "is-result");
        resTd.append(el("span", `spc-pv-res ${point.ok ? "is-ok" : "is-nok"}`, point.ok ? "OK" : "NOK"));
        tr.append(resTd);
        tbody.append(tr);
      });
      table.append(tbody);
      sheet.append(table);

      container.append(sheet);
      if (statusEl) {
        statusEl.className = "hint success";
        statusEl.textContent = t("Náhled odpovídá aktuální SPC analýze.");
      }
    }

    document.querySelector("#export-analysis-pdf")?.addEventListener("click", async (event) => {
      const btn = event.currentTarget;
      if (btn.disabled) return;
      const statusEl = document.querySelector("#analysis-status");
      if (!lastAnalysisRender?.characteristic || !lastAnalysisRender.points?.length) {
        if (statusEl) {
          statusEl.className = "hint error";
          statusEl.textContent = t("Nejsou dostupná žádná data pro SPC protokol.");
        }
        return;
      }
      btn.disabled = true;
      try {
        if (statusEl) {
          statusEl.className = "hint";
          statusEl.textContent = t("Vytvářím SPC protokol PDF...");
        }
        const exportCanvas = document.createElement("canvas");
        drawAnalysisChart(exportCanvas, lastAnalysisRender.characteristic, lastAnalysisRender.points, lastAnalysisRender.limits, true);
        const chartDataUrl = exportCanvas.toDataURL("image/png");
        const createdAt = new Date();
        let pdfBlob;
        if (window.electronAPI?.renderVectorPdf) {
          const spcHtml = buildSpcReportPdfHtml({
            partName: lastAnalysisRender.partName,
            characteristic: lastAnalysisRender.characteristic,
            limits: lastAnalysisRender.limits,
            metrics: lastAnalysisRender.metrics,
            points: lastAnalysisRender.points,
            chartDataUrl,
            createdAt,
            cpkTarget: lastAnalysisRender.cpkTarget
          });
          const bytes = await window.electronAPI.renderVectorPdf(spcHtml);
          pdfBlob = new Blob([bytes], { type: "application/pdf" });
        } else {
          // Fallback pro prohlížeč: vloží graf na A4 stránku bez deformace poměru stran.
          const a4Canvas = document.createElement("canvas");
          a4Canvas.width = 1240;
          a4Canvas.height = 1754;
          const a4Ctx = a4Canvas.getContext("2d");
          a4Ctx.fillStyle = "#ffffff";
          a4Ctx.fillRect(0, 0, a4Canvas.width, a4Canvas.height);
          a4Ctx.fillStyle = "#17202b";
          a4Ctx.font = "bold 28px system-ui, sans-serif";
          a4Ctx.fillText(t("SPC protokol analýzy měření"), 60, 72);
          const charTitle = [lastAnalysisRender.characteristic.number, lastAnalysisRender.characteristic.name].filter(Boolean).join(" – ");
          a4Ctx.fillStyle = "#526071";
          a4Ctx.font = "18px system-ui, sans-serif";
          a4Ctx.fillText(`${lastAnalysisRender.partName || "—"} · ${charTitle}`, 60, 108);
          const targetW = a4Canvas.width - 120;
          const targetH = Math.round((exportCanvas.height / exportCanvas.width) * targetW);
          a4Ctx.drawImage(exportCanvas, 60, 140, targetW, targetH);
          const jpegBlob = await new Promise((resolve, reject) => {
            a4Canvas.toBlob((res) => (res ? resolve(res) : reject(new Error(t("SPC protokol se nepodařilo vytvořit.")))), "image/jpeg", 0.92);
          });
          pdfBlob = createPdfBlob([new Uint8Array(await jpegBlob.arrayBuffer())], a4Canvas.width, a4Canvas.height);
        }
        const safePart = sanitizeExportSegment(lastAnalysisRender.partName);
        const filename = `plancheck-spc-${safePart}-${buildExportDateStamp(createdAt)}.pdf`;
        const outcome = await saveExportedArtifact(filename, pdfBlob, "pdf");
        if (statusEl) {
          if (outcome?.saved) {
            statusEl.className = "hint success";
            statusEl.textContent = t("SPC protokol PDF byl uložen.");
          } else {
            statusEl.className = "hint";
            statusEl.textContent = t("Export byl zrušen.");
          }
        }
      } catch (error) {
        if (statusEl) {
          statusEl.className = "hint error";
          statusEl.textContent = t("SPC protokol PDF se nepodařilo vytvořit: {0}", error.message);
        }
      } finally {
        btn.disabled = false;
      }
    });

    document.querySelector("#export-analysis-part-pdf")?.addEventListener("click", async (event) => {
      const btn = event.currentTarget;
      if (btn.disabled) return;
      const statusEl = document.querySelector("#analysis-status");
      const part = analysisSelectedPart();
      if (!part) {
        if (statusEl) {
          statusEl.className = "hint error";
          statusEl.textContent = t("Pro analýzu nejprve založte díl a vyberte ho výše.");
        }
        return;
      }
      if (!Array.isArray(part.characteristics) || part.characteristics.length === 0) {
        if (statusEl) {
          statusEl.className = "hint error";
          statusEl.textContent = t("Díl nemá žádnou měřenou charakteristiku.");
        }
        return;
      }
      const items = historyMeasurements
        .filter((item) => item.partId === part.id)
        .sort((a, b) => String(a.savedAt).localeCompare(String(b.savedAt)));
      if (items.length === 0) {
        if (statusEl) {
          statusEl.className = "hint error";
          statusEl.textContent = t("Pro vybraný díl zatím nejsou uložená žádná měření.");
        }
        return;
      }
      btn.disabled = true;
      try {
        if (statusEl) {
          statusEl.className = "hint";
          statusEl.textContent = t("Vytvářím kompletní SPC protokol PDF pro celý díl...");
        }
        const { records, shownCount } = await loadRecordsForItems(items);
        const sections = [];
        for (let idx = 0; idx < part.characteristics.length; idx++) {
          const characteristic = part.characteristics[idx];
          const { binary, limits, points } = buildSpcPointsForCharacteristic(records, characteristic, idx);
          const metrics = !binary && points.length > 0
            ? computeSpcMetrics(points.map((p) => p.value), limits.lower, limits.upper)
            : null;
          const cpkTarget = Number(typeof normalizeCpkTarget === "function" ? normalizeCpkTarget(characteristic.cpkTarget) : (characteristic.cpkTarget || 1.33)) || 1.33;
          const exportCanvas = document.createElement("canvas");
          drawAnalysisChart(exportCanvas, characteristic, points, limits, true);
          sections.push({
            characteristic,
            limits,
            metrics,
            points,
            cpkTarget,
            chartDataUrl: exportCanvas.toDataURL("image/png"),
            canvas: exportCanvas
          });
        }
        const createdAt = new Date();
        const sampleLimitSelect = document.querySelector("#analysis-sample-limit");
        const sampleRangeLabel = sampleLimitSelect?.selectedOptions?.[0]?.textContent?.trim()
          || String(shownCount || records.length);
        let pdfBlob;
        if (window.electronAPI?.renderVectorPdf) {
          const html = buildFullPartSpcReportPdfHtml({
            partName: part.name,
            sections,
            createdAt,
            sampleRangeLabel
          });
          const bytes = await window.electronAPI.renderVectorPdf(html);
          pdfBlob = new Blob([bytes], { type: "application/pdf" });
        } else {
          // Fallback pro prohlížeč: jedna A4 stránka na každou charakteristiku.
          const pageImages = [];
          for (const sec of sections) {
            const a4Canvas = document.createElement("canvas");
            a4Canvas.width = 1240;
            a4Canvas.height = 1754;
            const a4Ctx = a4Canvas.getContext("2d");
            a4Ctx.fillStyle = "#ffffff";
            a4Ctx.fillRect(0, 0, a4Canvas.width, a4Canvas.height);
            a4Ctx.fillStyle = "#17202b";
            a4Ctx.font = "bold 28px system-ui, sans-serif";
            a4Ctx.fillText(t("Kompletní SPC protokol dílu"), 60, 72);
            const charTitle = [sec.characteristic.number, sec.characteristic.name].filter(Boolean).join(" – ");
            a4Ctx.fillStyle = "#526071";
            a4Ctx.font = "18px system-ui, sans-serif";
            a4Ctx.fillText(`${part.name || "—"} · ${charTitle}`, 60, 108);
            const targetW = a4Canvas.width - 120;
            const targetH = Math.round((sec.canvas.height / sec.canvas.width) * targetW);
            a4Ctx.drawImage(sec.canvas, 60, 140, targetW, targetH);
            const jpegBlob = await new Promise((resolve, reject) => {
              a4Canvas.toBlob((res) => (res ? resolve(res) : reject(new Error(t("SPC protokol se nepodařilo vytvořit.")))), "image/jpeg", 0.92);
            });
            pageImages.push(new Uint8Array(await jpegBlob.arrayBuffer()));
          }
          pdfBlob = createPdfBlob(pageImages, 1240, 1754);
        }
        const safePart = sanitizeExportSegment(part.name);
        const filename = `plancheck-spc-${safePart}-komplet-${buildExportDateStamp(createdAt)}.pdf`;
        const outcome = await saveExportedArtifact(filename, pdfBlob, "pdf");
        if (statusEl) {
          if (outcome?.saved) {
            statusEl.className = "hint success";
            statusEl.textContent = t("Kompletní SPC protokol PDF pro celý díl byl uložen.");
          } else {
            statusEl.className = "hint";
            statusEl.textContent = t("Export byl zrušen.");
          }
        }
      } catch (error) {
        if (statusEl) {
          statusEl.className = "hint error";
          statusEl.textContent = t("SPC protokol PDF se nepodařilo vytvořit: {0}", error.message);
        }
      } finally {
        btn.disabled = false;
      }
    });

