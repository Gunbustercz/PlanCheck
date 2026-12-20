"use strict";

    function toNumberOrNull(value) {
      if (value === null || value === undefined || value === "") {
        return null;
      }
      const parsed = Number(String(value).replace(",", "."));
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
    let historyVisibleLimit = HISTORY_PAGE_SIZE;
    let analysisPartFilter = "";
    let analysisCharacteristicKey = "";
    let analysisRequestToken = 0;
    let lastAnalysisRender = null;
    let analysisResizeFrame = 0;
    let historyTab = "list";
    let detailRecord = null;
    let detailSource = null;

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
      renderAnalysisCharacteristicOptions();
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
      const loadMoreButton = document.querySelector("#history-load-more");
      list.replaceChildren();
      const items = filteredHistoryItems();
      if (items.length === 0) {
        const empty = document.createElement("p");
        empty.className = "hint";
        empty.textContent = t("Žádná uložená měření pro vybraný filtr.");
        list.append(empty);
        if (loadMoreButton) loadMoreButton.hidden = true;
        return;
      }
      const visible = items.slice(0, historyVisibleLimit);
      const fragment = document.createDocumentFragment();
      for (const item of visible) {
        const wrapper = document.createElement("div");
        wrapper.className = "history-item-wrap";
        wrapper.setAttribute("role", "listitem");
        const button = document.createElement("button");
        button.type = "button";
        button.className = "history-item";
        const date = document.createElement("span");
        date.className = "history-item-date";
        date.textContent = formatHistoryDate(item.savedAt);
        const serial = document.createElement("span");
        serial.className = "history-item-serial";
        serial.textContent = item.serialNumber || "—";
        const operator = document.createElement("span");
        operator.className = "history-item-operator";
        operator.textContent = item.operator || "—";
        const badge = document.createElement("span");
        badge.className = `history-badge ${item.allOk ? "ok" : "nok"}`;
        badge.textContent = item.allOk ? "OK" : "NOK";
        button.append(date, serial, operator, badge);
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
            : `${formatHistoryNumber(characteristic.lowerLimit)} – ${formatHistoryNumber(characteristic.upperLimit)}${characteristic.unit ? ` ${characteristic.unit}` : ""}`;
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
    document.querySelector("#create-pdf-from-history").addEventListener("click", async () => {
      const detailStatus = document.querySelector("#measurement-detail-status");
      if (!detailRecord) {
        return;
      }
      try {
        detailStatus.className = "hint";
        detailStatus.textContent = t("Vytvářím PDF protokol…");
        const snapshot = Array.isArray(detailRecord.characteristics) ? detailRecord.characteristics : [];
        const results = Array.isArray(detailRecord.results) ? detailRecord.results : [];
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
            tolerance: binary ? "" : `${characteristic.lowerLimit}–${characteristic.upperLimit}`,
            value: result ? String(result.value) : "",
            rawValue: result ? String(result.rawValue ?? result.value) : ""
          };
        });
        const parsedDate = new Date(detailRecord.savedAt);
        const createdAt = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;
        const headerOverride = {
          ...(detailRecord.header || {}),
          partName: detailRecord.header?.partName || detailRecord.partName || "",
          operator: detailRecord.operator || "",
          serialNumber: detailRecord.serialNumber || ""
        };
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

    let archivedPartCharacteristics = [];

    function analysisSelectedPart() {
      const livePart = parts.find((part) => part.id === analysisPartFilter);
      if (livePart) {
        return livePart;
      }
      if (analysisPartFilter && archivedPartCharacteristics.length > 0) {
        return { id: analysisPartFilter, characteristics: archivedPartCharacteristics };
      }
      return null;
    }

    function characteristicKey(characteristic, index) {
      return `${index}:${characteristic.number || ""}`;
    }

    async function renderAnalysisCharacteristicOptions() {
      const select = document.querySelector("#analysis-characteristic-select");
      archivedPartCharacteristics = [];
      let part = parts.find((entry) => entry.id === analysisPartFilter) || null;
      if (!part && analysisPartFilter) {
        const latestItem = historyMeasurements.find((item) => item.partId === analysisPartFilter);
        if (latestItem) {
          try {
            const latestRecord = await loadRecordForItem(latestItem);
            if (latestRecord && Array.isArray(latestRecord.characteristics)) {
              archivedPartCharacteristics = latestRecord.characteristics;
              part = { id: analysisPartFilter, characteristics: archivedPartCharacteristics };
            }
          } catch {
            // Nečitelný archivní záznam přeskočíme.
          }
        }
      }
      select.replaceChildren();
      if (!part || part.characteristics.length === 0) {
        analysisCharacteristicKey = "";
        return;
      }
      part.characteristics.forEach((characteristic, index) => {
        const option = document.createElement("option");
        option.value = characteristicKey(characteristic, index);
        option.textContent = `${characteristic.number ? `${characteristic.number} ` : ""}${characteristic.name || ""}`.trim();
        select.append(option);
      });
      analysisCharacteristicKey = select.value || "";
    }

    async function loadRecordsForItems(items) {
      const sliced = items.slice(-200);
      const localArchiveCache = sliced.some((item) => item.local) ? loadLocalMeasurementArchive() : null;
      const loaded = await Promise.all(sliced.map(async (item) => {
        try {
          return await loadRecordForItem(item, localArchiveCache);
        } catch {
          return null;
        }
      }));
      return loaded.filter(Boolean);
    }

    function computeSpcMetrics(values, lower, upper) {
      if (!values.length) {
        return null;
      }
      return PlanCheckCore.computeSpcMetrics(values, lower, upper);
    }

    async function renderAnalysis() {
      const token = ++analysisRequestToken;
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
      const records = await loadRecordsForItems(items);
      if (token !== analysisRequestToken) {
        return;
      }
      const binary = characteristic.characteristicType === BINARY_CHARACTERISTIC_TYPE;
      const points = [];
      for (const record of records) {
        const snapshot = Array.isArray(record.characteristics) ? record.characteristics : [];
        const results = Array.isArray(record.results) ? record.results : [];
        const byIndexResult = results[resolvedIndex];
        const byIndexSnapshot = snapshot[resolvedIndex];
        let result = null;
        if (byIndexResult && (!characteristic.number || byIndexResult.number === characteristic.number) &&
            (!byIndexSnapshot || byIndexSnapshot.name === characteristic.name)) {
          result = byIndexResult;
        } else {
          const snapshotIndex = snapshot.findIndex((entry) => entry && entry.number === characteristic.number && entry.name === characteristic.name);
          result = (snapshotIndex >= 0 ? results[snapshotIndex] : undefined)
            || results.find((entry) => characteristic.number && entry.number === characteristic.number)
            || results.find((entry) => entry.name && entry.name === characteristic.name)
            || null;
        }
        if (!result) {
          continue;
        }
        if (binary) {
          const ok = String(result.value).trim() === "0";
          points.push({
            savedAt: record.savedAt,
            serialNumber: record.serialNumber || "",
            operator: record.operator || "",
            value: ok ? 1 : 0,
            ok
          });
        } else {
          const numericValue = toNumberOrNull(result.rawValue ?? result.value);
          if (numericValue === null) {
            continue;
          }
          points.push({
            savedAt: record.savedAt,
            serialNumber: record.serialNumber || "",
            operator: record.operator || "",
            value: numericValue,
            ok: result.ok === true
          });
        }
      }
      const limits = {
        lower: toNumberOrNull(characteristic.lowerLimit),
        upper: toNumberOrNull(characteristic.upperLimit),
        nominal: toNumberOrNull(characteristic.nominalValue)
      };
      const renderStatTiles = (tiles) => {
        stats.replaceChildren();
        for (const tile of tiles) {
          const card = document.createElement("div");
          card.className = `spc-kpi${tile.tone ? ` is-${tile.tone}` : ""}`;
          const label = document.createElement("span");
          label.className = "spc-kpi-label";
          label.textContent = tile.label;
          const value = document.createElement("strong");
          value.className = "spc-kpi-value";
          value.textContent = tile.value;
          card.append(label, value);
          stats.append(card);
        }
      };
      if (binary) {
        const okCount = points.filter((point) => point.ok).length;
        const nokCount = points.length - okCount;
        const rate = points.length ? `${Math.round((okCount / points.length) * 100)} %` : "—";
        renderStatTiles([
          { label: t("Měření"), value: String(points.length) },
          { label: "OK", value: String(okCount), tone: okCount > 0 ? "ok" : "" },
          { label: "NOK", value: String(nokCount), tone: nokCount > 0 ? "nok" : "" },
          { label: t("Vyhovuje"), value: rate, tone: nokCount === 0 && points.length > 0 ? "ok" : "" }
        ]);
        status.textContent = items.length > 200 ? t("Zobrazeno posledních 200 z {0} měření.", items.length) : "";
        lastAnalysisRender = { partName: part.name, characteristic, points, limits, metrics: null };
        drawAnalysisChart(canvas, characteristic, points, limits);
        return;
      }
      if (points.length === 0) {
        status.textContent = t("Pro tuto charakteristiku nejsou žádné numerické hodnoty.");
        lastAnalysisRender = { partName: part.name, characteristic, points: [], limits, metrics: null };
        drawAnalysisChart(canvas, characteristic, [], limits);
        return;
      }
      const values = points.map((point) => point.value);
      const metrics = computeSpcMetrics(values, limits.lower, limits.upper);
      const okCount = points.filter((point) => point.ok).length;
      const unitSuffix = characteristic.unit ? ` ${characteristic.unit}` : "";
      const capTone = (val) => (val === null ? "" : (val >= 1.33 ? "ok" : (val < 1 ? "nok" : "warn")));
      renderStatTiles([
        { label: t("Měření"), value: String(metrics.n) },
        { label: t("Vyhovuje"), value: `${okCount} / ${metrics.n}`, tone: okCount === metrics.n ? "ok" : "nok" },
        { label: "Min", value: `${formatHistoryNumber(metrics.min)}${unitSuffix}` },
        { label: "Max", value: `${formatHistoryNumber(metrics.max)}${unitSuffix}` },
        { label: t("Průměr"), value: `${formatHistoryNumber(metrics.average)}${unitSuffix}` },
        { label: "s", value: metrics.stdDev !== null ? formatHistoryNumber(Number(metrics.stdDev.toFixed(4))) : "—" },
        { label: "Cp", value: metrics.cp !== null ? formatHistoryNumber(Number(metrics.cp.toFixed(2))) : "—", tone: capTone(metrics.cp) },
        { label: "Cpk", value: metrics.cpk !== null ? formatHistoryNumber(Number(metrics.cpk.toFixed(2))) : "—", tone: capTone(metrics.cpk) }
      ]);
      status.textContent = items.length > 200 ? t("Zobrazeno posledních 200 z {0} měření.", items.length) : "";
      lastAnalysisRender = { partName: part.name, characteristic, points, limits, metrics };
      drawAnalysisChart(canvas, characteristic, points, limits);
    }

    function drawAnalysisChart(canvas, characteristic, points, limits, forceLight = false) {
      const dpr = forceLight ? 2 : (window.devicePixelRatio || 1);
      const width = forceLight ? 900 : (canvas.clientWidth || 900);
      const height = 360;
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
      const textColor = dark ? "#cbd6e0" : "#526170";
      const axisColor = dark ? "#587087" : "#aebdca";
      const okColor = dark ? "#77dda7" : "#176b3a";
      const nokColor = dark ? "#ff9aa3" : "#a32121";
      const bandColor = dark ? "rgba(52, 120, 189, 0.18)" : "rgba(18, 103, 165, 0.10)";
      const gridColor = dark ? "rgba(255, 255, 255, 0.08)" : "rgba(23, 33, 43, 0.07)";
      if (!characteristic || points.length === 0) {
        ctx.fillStyle = textColor;
        ctx.font = "14px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(t("Žádná data k zobrazení."), width / 2, height / 2);
        return;
      }
      const margin = { left: 64, right: 20, top: 18, bottom: 42 };
      const plotWidth = width - margin.left - margin.right;
      const plotHeight = height - margin.top - margin.bottom;
      const binary = characteristic.characteristicType === BINARY_CHARACTERISTIC_TYPE;
      // Pěkné hodnoty na ose Y: rozsah podle tolerance a naměřených hodnot,
      // zaokrouhlený na "hezký" krok (1/2/2.5/5 × 10^n) tak, aby bylo cca 4–6 dílků.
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
      if (binary) {
        yMin = -0.2;
        yMax = 1.2;
        yTicks = [0, 1];
      } else {
        let lo = Number.isFinite(limits.lower) ? limits.lower : Infinity;
        let hi = Number.isFinite(limits.upper) ? limits.upper : -Infinity;
        for (const point of points) {
          if (point.value < lo) lo = point.value;
          if (point.value > hi) hi = point.value;
        }
        if (hi - lo < 1e-9) {
          const pad = Math.max(0.5, Math.abs(lo) * 0.05);
          hi += pad;
          lo -= pad;
        }
        const padding = (hi - lo) * 0.12;
        lo -= padding;
        hi += padding;
        const step = niceStep(hi - lo, 5);
        yMin = niceFloor(lo, step);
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
      const xAt = (index) => margin.left + (points.length === 1 ? plotWidth / 2 : (index / (points.length - 1)) * plotWidth);
      const yAt = (value) => margin.top + plotHeight - ((value - yMin) / (yMax - yMin)) * plotHeight;
      if (!binary && Number.isFinite(limits.lower) && Number.isFinite(limits.upper)) {
        ctx.fillStyle = bandColor;
        ctx.fillRect(margin.left, yAt(limits.upper), plotWidth, Math.max(1, yAt(limits.lower) - yAt(limits.upper)));
      }
      ctx.font = "11px system-ui, sans-serif";
      for (const value of yTicks) {
        const yy = yAt(value);
        ctx.strokeStyle = gridColor;
        ctx.beginPath();
        ctx.moveTo(margin.left, yy);
        ctx.lineTo(margin.left + plotWidth, yy);
        ctx.stroke();
        ctx.fillStyle = textColor;
        ctx.textAlign = "right";
        const tickLabel = binary ? (value === 1 ? "OK" : "NOK") : formatHistoryNumber(value);
        ctx.fillText(tickLabel, margin.left - 8, yy + 4);
      }
      ctx.strokeStyle = axisColor;
      ctx.beginPath();
      ctx.moveTo(margin.left, margin.top);
      ctx.lineTo(margin.left, margin.top + plotHeight);
      ctx.lineTo(margin.left + plotWidth, margin.top + plotHeight);
      ctx.stroke();
      ctx.textAlign = "center";
      const labelIndexes = points.length === 1 ? [0] : [0, Math.floor((points.length - 1) / 2), points.length - 1];
      for (const index of labelIndexes) {
        ctx.fillStyle = textColor;
        ctx.fillText(String(index + 1), xAt(index), margin.top + plotHeight + 18);
      }
      ctx.fillStyle = textColor;
      ctx.fillText(t("č. měření"), margin.left + plotWidth / 2, margin.top + plotHeight + 34);
      if (!binary && Number.isFinite(limits.nominal)) {
        ctx.strokeStyle = dark ? "#8fc4ef" : "#164b78";
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(margin.left, yAt(limits.nominal));
        ctx.lineTo(margin.left + plotWidth, yAt(limits.nominal));
        ctx.stroke();
        ctx.setLineDash([]);
      }
      if (!binary) {
        for (const limit of [limits.lower, limits.upper]) {
          if (!Number.isFinite(limit)) {
            continue;
          }
          ctx.strokeStyle = nokColor;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(margin.left, yAt(limit));
          ctx.lineTo(margin.left + plotWidth, yAt(limit));
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }
      ctx.strokeStyle = dark ? "#8fc4ef" : "#1267a5";
      ctx.lineWidth = 2;
      ctx.beginPath();
      points.forEach((point, index) => {
        if (index === 0) {
          ctx.moveTo(xAt(index), yAt(point.value));
        } else {
          ctx.lineTo(xAt(index), yAt(point.value));
        }
      });
      ctx.stroke();
      ctx.lineWidth = 1;
      for (const [index, point] of points.entries()) {
        ctx.fillStyle = point.ok ? okColor : nokColor;
        ctx.beginPath();
        ctx.arc(xAt(index), yAt(point.value), 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = dark ? "#0d1620" : "#fff";
        ctx.stroke();
      }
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

    document.querySelector("#export-history-csv")?.addEventListener("click", async () => {
      const statusEl = document.querySelector("#history-status");
      const items = filteredHistoryItems();
      if (items.length === 0) {
        if (statusEl) {
          statusEl.className = "hint error";
          statusEl.textContent = t("Pro aktuální filtr nejsou žádná měření k exportu.");
        }
        return;
      }
      try {
        if (statusEl) {
          statusEl.className = "hint";
          statusEl.textContent = t("Připravuji export CSV...");
        }
        const records = [];
        for (const item of items) {
          try {
            const record = await loadMeasurementRecord(item);
            records.push({ ...record, allOk: item.allOk });
          } catch {
            // Poškozený záznam při exportu přeskočíme.
          }
        }
        const csv = PlanCheckCore.buildHistoryCsv(records, {
          delimiter: PlanCheckI18n.language === "en" ? "," : ";",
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
        const filename = `plancheck-historie-${buildExportDateStamp()}.csv`;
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

    document.querySelector("#export-analysis-png")?.addEventListener("click", async () => {
      const statusEl = document.querySelector("#analysis-status");
      if (!lastAnalysisRender?.characteristic || !lastAnalysisRender.points?.length) {
        if (statusEl) {
          statusEl.className = "hint error";
          statusEl.textContent = t("Nejsou dostupná žádná data pro export grafu.");
        }
        return;
      }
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
      }
    });

    document.querySelector("#export-analysis-pdf")?.addEventListener("click", async () => {
      const statusEl = document.querySelector("#analysis-status");
      if (!lastAnalysisRender?.characteristic || !lastAnalysisRender.points?.length) {
        if (statusEl) {
          statusEl.className = "hint error";
          statusEl.textContent = t("Nejsou dostupná žádná data pro SPC protokol.");
        }
        return;
      }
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
            createdAt
          });
          const bytes = await window.electronAPI.renderVectorPdf(spcHtml);
          pdfBlob = new Blob([bytes], { type: "application/pdf" });
        } else {
          // Fallback pro prohlížeč: vloží vyrenderovaný graf jako stránku PDF.
          const jpegBlob = await new Promise((resolve, reject) => {
            exportCanvas.toBlob((res) => (res ? resolve(res) : reject(new Error(t("SPC protokol se nepodařilo vytvořit.")))), "image/jpeg", 0.92);
          });
          pdfBlob = createPdfBlob([new Uint8Array(await jpegBlob.arrayBuffer())], exportCanvas.width, exportCanvas.height);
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
      }
    });

