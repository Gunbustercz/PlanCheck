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
        return row.value === "1";
      }
      const value = toNumberOrNull(row.value);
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

    let historyMeasurements = [];
    let historyPartFilter = "";
    let analysisPartFilter = "";
    let analysisCharacteristicKey = "";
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
      await loadHistoryMeasurements();
      renderHistoryPartOptions();
      renderHistoryList();
      renderAnalysisCharacteristicOptions();
      renderAnalysis();
    }

    async function loadHistoryMeasurements() {
      const status = document.querySelector("#history-status");
      try {
        if (window.electronAPI?.listMeasurements) {
          const response = await window.electronAPI.listMeasurements();
          historyMeasurements = (response.items || []).map((item) => ({ ...item, local: false }));
        } else {
          historyMeasurements = loadLocalMeasurementArchive().map((record, localIndex) => ({
            file: null,
            local: true,
            localIndex,
            savedAt: record.savedAt ?? "",
            partId: record.partId ?? "",
            partName: record.partName ?? "",
            serialNumber: record.serialNumber ?? "",
            operator: record.operator ?? "",
            resultCount: Array.isArray(record.results) ? record.results.length : 0,
            allOk: Array.isArray(record.results) && record.results.length > 0
              ? record.results.every((result) => result && result.ok === true)
              : false
          })).sort((a, b) => String(b.savedAt).localeCompare(String(a.savedAt)));
        }
        status.className = "hint";
        status.textContent = t("Načteno {0} měření.", historyMeasurements.length);
      } catch (error) {
        status.className = "hint error";
        status.textContent = t("Historii se nepodařilo načíst: {0}", error.message);
      }
    }

    function renderHistoryPartOptions() {
      const historySelect = document.querySelector("#history-part-select");
      const analysisSelect = document.querySelector("#analysis-part-select");
      for (const [select, previous] of [[historySelect, historyPartFilter], [analysisSelect, analysisPartFilter]]) {
        select.replaceChildren();
        const allOption = document.createElement("option");
        allOption.value = "";
        allOption.textContent = t("Všechny díly");
        select.append(allOption);
        for (const part of parts) {
          const option = document.createElement("option");
          option.value = part.id;
          option.textContent = part.name;
          select.append(option);
        }
        select.value = parts.some((part) => part.id === previous) ? previous : "";
      }
      historyPartFilter = historySelect.value;
      analysisPartFilter = analysisSelect.value;
    }

    function renderHistoryList() {
      const list = document.querySelector("#history-measurement-list");
      list.replaceChildren();
      const items = historyMeasurements.filter((item) => !historyPartFilter || item.partId === historyPartFilter);
      if (items.length === 0) {
        const empty = document.createElement("p");
        empty.className = "hint";
        empty.textContent = t("Žádná uložená měření pro vybraný díl.");
        list.append(empty);
        return;
      }
      for (const item of items) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "history-item";
        button.setAttribute("role", "listitem");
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
        list.append(button);
      }
    }

    async function loadRecordForItem(item) {
      if (item.local) {
        return loadLocalMeasurementArchive()[item.localIndex] || null;
      }
      return window.electronAPI.loadMeasurement(item.file);
    }

    async function openMeasurementDetail(item) {
      const status = document.querySelector("#history-status");
      try {
        const record = await loadRecordForItem(item);
        if (!record) {
          throw new Error(t("Záznam měření nebyl nalezen."));
        }
        detailRecord = record;
        detailSource = item;
        renderMeasurementDetail(record);
        document.querySelector("#measurement-detail-modal").hidden = false;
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
      for (const result of record.results || []) {
        const characteristic = snapshot.find((entry) => entry.number && entry.number === result.number)
          || snapshot[Number(result.index) - 1]
          || null;
        const tr = document.createElement("tr");
        const label = `${result.number ? `${result.number} ` : ""}${result.name || ""}`.trim() || `#${result.index}`;
        const cells = [label, formatHistoryNumber(result.value), "", ""];
        cells.forEach((text, cellIndex) => {
          const td = document.createElement("td");
          td.textContent = text;
          if (cellIndex === 2 && characteristic) {
            td.textContent = `${formatHistoryNumber(characteristic.lowerLimit)} – ${formatHistoryNumber(characteristic.upperLimit)}`;
          }
          if (cellIndex === 3) {
            td.textContent = result.ok ? "OK" : "NOK";
            td.className = result.ok ? "result-ok" : "result-nok";
          }
          tr.append(td);
        });
        body.append(tr);
      }
      table.append(body);
      container.append(table);
    }

    document.querySelector("#close-measurement-detail").addEventListener("click", () => {
      document.querySelector("#measurement-detail-modal").hidden = true;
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
        const rows = snapshot.map((characteristic, offset) => {
          const index = offset + 1;
          const result = (detailRecord.results || []).find((entry) => entry.number && entry.number === characteristic.number)
            || (detailRecord.results || [])[offset]
            || null;
          const binary = characteristic.characteristicType === BINARY_CHARACTERISTIC_TYPE;
          return {
            ...characteristic,
            index,
            tolerance: binary ? "" : `${characteristic.lowerLimit}–${characteristic.upperLimit}`,
            value: result ? String(result.value) : ""
          };
        });
        const parsedDate = new Date(detailRecord.savedAt);
        const createdAt = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;
        const headerOverride = {
          ...(detailRecord.header || {}),
          partName: detailRecord.partName || detailRecord.header?.partName || "",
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
        document.querySelector("#measurement-detail-modal").hidden = true;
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
      renderHistoryList();
    });
    document.querySelector("#analysis-part-select").addEventListener("change", (event) => {
      analysisPartFilter = event.target.value;
      renderAnalysisCharacteristicOptions();
      renderAnalysis();
    });
    document.querySelector("#analysis-characteristic-select").addEventListener("change", (event) => {
      analysisCharacteristicKey = event.target.value;
      renderAnalysis();
    });

    function analysisSelectedPart() {
      return parts.find((part) => part.id === analysisPartFilter) || null;
    }

    function characteristicKey(characteristic, index) {
      return characteristic.number || String(index + 1);
    }

    function renderAnalysisCharacteristicOptions() {
      const select = document.querySelector("#analysis-characteristic-select");
      const part = analysisSelectedPart();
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
      const records = [];
      for (const item of items.slice(-200)) {
        try {
          const record = await loadRecordForItem(item);
          if (record) {
            records.push(record);
          }
        } catch {
          // Nečitelný záznam přeskočíme.
        }
      }
      return records;
    }

    async function renderAnalysis() {
      const status = document.querySelector("#analysis-status");
      const stats = document.querySelector("#analysis-stats");
      const canvas = document.querySelector("#analysis-chart");
      stats.replaceChildren();
      const part = analysisSelectedPart();
      if (!part) {
        status.textContent = t("Pro analýzu nejprve založte díl a vyberte ho výše.");
        drawAnalysisChart(canvas, null, [], {});
        return;
      }
      const characteristic = part.characteristics.find((entry, index) => characteristicKey(entry, index) === analysisCharacteristicKey)
        || part.characteristics[0]
        || null;
      if (!characteristic) {
        status.textContent = t("Díl nemá žádnou měřenou charakteristiku.");
        drawAnalysisChart(canvas, null, [], {});
        return;
      }
      const items = historyMeasurements
        .filter((item) => item.partId === part.id)
        .sort((a, b) => String(a.savedAt).localeCompare(String(b.savedAt)));
      if (items.length === 0) {
        status.textContent = t("Pro vybraný díl zatím nejsou uložená žádná měření.");
        drawAnalysisChart(canvas, characteristic, [], {});
        return;
      }
      const records = await loadRecordsForItems(items);
      const binary = characteristic.characteristicType === BINARY_CHARACTERISTIC_TYPE;
      const points = [];
      for (const record of records) {
        const snapshot = Array.isArray(record.characteristics) ? record.characteristics : [];
        const snapshotIndex = snapshot.findIndex((entry) => entry.number && entry.number === characteristic.number);
        const result = (record.results || []).find((entry) => characteristic.number && entry.number === characteristic.number)
          || (snapshotIndex >= 0 ? (record.results || [])[snapshotIndex] : undefined)
          || (record.results || []).find((entry) => entry.name && entry.name === characteristic.name);
        if (!result) {
          continue;
        }
        points.push({
          savedAt: record.savedAt,
          value: binary ? (result.value === "1" ? 1 : 0) : toNumberOrNull(result.value),
          ok: result.ok !== false
        });
      }
      const limits = {
        lower: toNumberOrNull(characteristic.lowerLimit),
        upper: toNumberOrNull(characteristic.upperLimit),
        nominal: toNumberOrNull(characteristic.nominalValue)
      };
      if (binary) {
        const okCount = points.filter((point) => point.ok).length;
        stats.textContent = t("Binární charakteristika: vyhovuje {0} z {1} měření.", okCount, points.length);
        status.textContent = "";
        drawAnalysisChart(canvas, characteristic, points, limits);
        return;
      }
      const values = points.map((point) => point.value).filter((value) => value !== null);
      if (values.length === 0) {
        status.textContent = t("Pro tuto charakteristiku nejsou žádné numerické hodnoty.");
        drawAnalysisChart(canvas, characteristic, [], limits);
        return;
      }
      const min = Math.min(...values);
      const max = Math.max(...values);
      const average = values.reduce((sum, value) => sum + value, 0) / values.length;
      const okCount = points.filter((point) => point.ok).length;
      stats.textContent = t(
        "Počet měření {0}: minimum {1}, maximum {2}, průměr {3}, vyhovuje {4} z {5}.",
        values.length,
        formatHistoryNumber(min),
        formatHistoryNumber(max),
        formatHistoryNumber(average),
        okCount,
        values.length
      );
      status.textContent = "";
      drawAnalysisChart(canvas, characteristic, points, limits);
    }

    function drawAnalysisChart(canvas, characteristic, points, limits) {
      const dpr = window.devicePixelRatio || 1;
      const width = canvas.clientWidth || 900;
      const height = 360;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.height = `${height}px`;
      const ctx = canvas.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      const dark = document.body.dataset.theme === "dark";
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
      const values = points.map((point) => point.value ?? 0);
      // Pěkné hodnoty na ose Y: rozsah podle tolerance a naměřených hodnot,
      // zaokrouhlený na "hezký" krok (1/2/2.5/5 × 10^n) tak, aby bylo cca 4–6 dílků.
      function niceCeil(value, step) {
        return Math.ceil(value / step - 1e-9) * step;
      }
      function niceFloor(value, step) {
        return Math.floor(value / step + 1e-9) * step;
      }
      function niceStep(range, targetTicks = 5) {
        const raw = range / targetTicks;
        const magnitude = Math.pow(10, Math.floor(Math.log10(raw)));
        for (const factor of [1, 2, 2.5, 5, 10]) {
          if (factor * magnitude >= raw) {
            return factor * magnitude;
          }
        }
        return 10 * magnitude;
      }
      let yMin;
      let yMax;
      if (binary) {
        yMin = -0.1;
        yMax = 1.1;
      } else {
        let lo = Math.min(limits.lower ?? Infinity, ...values);
        let hi = Math.max(limits.upper ?? -Infinity, ...values);
        if (!Number.isFinite(lo)) lo = Math.min(...values);
        if (!Number.isFinite(hi)) hi = Math.max(...values);
        if (hi - lo < 1e-9) {
          hi += 0.5;
          lo -= 0.5;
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
      }
      const yStep = niceStep(yMax - yMin, 5);
      const yTicks = [];
      for (let value = yMin; value <= yMax + yStep * 1e-6; value += yStep) {
        yTicks.push(Number(value.toPrecision(12)));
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
        ctx.fillText(formatHistoryNumber(value), margin.left - 8, yy + 4);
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
          ctx.moveTo(xAt(index), yAt(point.value ?? 0));
        } else {
          ctx.lineTo(xAt(index), yAt(point.value ?? 0));
        }
      });
      ctx.stroke();
      ctx.lineWidth = 1;
      for (const [index, point] of points.entries()) {
        ctx.fillStyle = point.ok ? okColor : nokColor;
        ctx.beginPath();
        ctx.arc(xAt(index), yAt(point.value ?? 0), 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = dark ? "#0d1620" : "#fff";
        ctx.stroke();
      }
    }

    window.addEventListener("resize", () => {
      if (!historyPage.hidden && historyTab === "analysis") {
        renderAnalysis();
      }
    });

    document.querySelector("#close-about").addEventListener("click", () => {
      document.querySelector("#about-modal").hidden = true;
      document.querySelector("#show-about").focus();
    });
    document.querySelector("#toggle-theme").addEventListener("click", () => {
      applyTheme(document.body.dataset.theme === "dark" ? "light" : "dark");
      showSettingsSaveToast(document.body.dataset.theme === "dark"
        ? t("Tmavý režim byl zapnut.")
        : t("Světlý režim byl zapnut."));
    });

