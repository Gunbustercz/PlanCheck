"use strict";

    function openDirectoryDatabase() {
      return new Promise((resolve, reject) => {
        const request = indexedDB.open(DIRECTORY_DB_NAME, 1);
        request.onupgradeneeded = () => {
          request.result.createObjectStore(DIRECTORY_STORE_NAME);
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error || new Error(t("Databázi nastavení složky se nepodařilo otevřít.")));
      });
    }

    async function updateStoredDirectory(action, handle, key = DIRECTORY_HANDLE_KEY) {
      const database = await openDirectoryDatabase();
      return new Promise((resolve, reject) => {
        const transaction = database.transaction(DIRECTORY_STORE_NAME, "readwrite");
        const store = transaction.objectStore(DIRECTORY_STORE_NAME);
        let request;
        if (action === "get") {
          request = store.get(key);
        } else if (action === "put") {
          request = store.put(handle, key);
        } else {
          request = store.delete(key);
        }
        let result;
        request.onsuccess = () => {
          result = request.result;
        };
        transaction.oncomplete = () => {
          database.close();
          resolve(result);
        };
        transaction.onerror = () => {
          database.close();
          reject(transaction.error || new Error(t("Nastavení složky se nepodařilo uložit.")));
        };
        transaction.onabort = () => {
          database.close();
          reject(transaction.error || new Error(t("Ukládání nastavení složky bylo přerušeno.")));
        };
      });
    }

    function showDirectoryStatus(message, isError = false) {
      directoryStatus.textContent = message;
      directoryStatus.className = isError ? "hint error" : "hint";
    }

    function showSelectedDfqDirectoryStatus(directory, browserMode = !window.electronAPI) {
      const message = dfqSubfolderName
        ? browserMode
          ? t("Vybraná složka: {0}. DFQ se uloží do podsložky „{1}“; prohlížeč si případně vyžádá oprávnění.", directory.name, dfqSubfolderName)
          : t("Vybraná složka: {0}. Soubory DFQ se uloží do podsložky „{1}“.", directory.name, dfqSubfolderName)
        : browserMode
          ? t("Vybraná složka: {0}. DFQ se uloží přímo do této složky; prohlížeč si případně vyžádá oprávnění.", directory.name)
          : t("Vybraná složka: {0}. Soubory DFQ se uloží přímo do této složky.", directory.name);
      showDirectoryStatus(message);
    }

    function showPdfDirectoryStatus(message, isError = false) {
      pdfDirectoryStatus.textContent = message;
      pdfDirectoryStatus.className = isError ? "hint error" : "hint";
    }

    async function restoreDirectorySelection() {
      if (window.electronAPI) {
        try {
          targetDirectory = await window.electronAPI.getDirectory("dfq");
          if (targetDirectory) {
            showSelectedDfqDirectoryStatus(targetDirectory, false);
          }
        } catch (error) {
          showDirectoryStatus(t("Uloženou složku DFQ se nepodařilo načíst: {0}", error.message), true);
        }
        try {
          pdfTargetDirectory = await window.electronAPI.getDirectory("pdf");
          if (pdfTargetDirectory) {
            showPdfDirectoryStatus(t("Vybraná složka PDF: {0}.", pdfTargetDirectory.name));
          }
        } catch (error) {
          showPdfDirectoryStatus(t("Uloženou složku PDF se nepodařilo načíst: {0}", error.message), true);
        }
        return;
      }
      if (!("showDirectoryPicker" in window) || !("indexedDB" in window)) {
        document.querySelector("#choose-directory").disabled = true;
        document.querySelector("#choose-pdf-directory").disabled = true;
        showDirectoryStatus(t("Tento prohlížeč neumí vybrat cílovou složku. Soubory DFQ se budou stahovat obvyklým způsobem."));
        showPdfDirectoryStatus(t("Tento prohlížeč neumí vybrat cílovou složku. Soubory PDF se budou stahovat obvyklým způsobem."));
        return;
      }
      try {
        targetDirectory = await updateStoredDirectory("get");
        if (targetDirectory) {
          showSelectedDfqDirectoryStatus(targetDirectory, true);
        }
      } catch (error) {
        showDirectoryStatus(t("Uloženou složku se nepodařilo načíst: {0}", error.message), true);
      }
      try {
        pdfTargetDirectory = await updateStoredDirectory("get", undefined, PDF_DIRECTORY_HANDLE_KEY);
        if (pdfTargetDirectory) {
          showPdfDirectoryStatus(t("Vybraná složka: {0}. Pokud bude potřeba, prohlížeč si při uložení znovu vyžádá oprávnění.", pdfTargetDirectory.name));
        }
      } catch (error) {
        showPdfDirectoryStatus(t("Uloženou složku se nepodařilo načíst: {0}", error.message), true);
      }
    }

    async function saveToSelectedDirectory(
      blob,
      filename,
      directory = targetDirectory,
      kind = "dfq",
      subfolderName = dfqSubfolderName
    ) {
      if (!directory) {
        return false;
      }
      if (window.electronAPI) {
        await window.electronAPI.writeFile(
          kind,
          filename,
          await blob.arrayBuffer(),
          kind === "dfq" ? subfolderName : ""
        );
        return true;
      }
      let permission = await directory.queryPermission({ mode: "readwrite" });
      if (permission !== "granted") {
        permission = await directory.requestPermission({ mode: "readwrite" });
      }
      if (permission !== "granted") {
        throw new Error(t("Prohlížeč nepovolil zápis do vybrané složky. Zvolte jinou složku nebo zrušte její výběr."));
      }
      const outputDirectory = kind === "dfq" && subfolderName
        ? await directory.getDirectoryHandle(subfolderName, { create: true })
        : directory;
      const fileHandle = await outputDirectory.getFileHandle(filename, { create: true });
      const writable = await fileHandle.createWritable();
      await writable.write(blob);
      await writable.close();
      return true;
    }

    function downloadBlob(blob, filename) {
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    function validateDfqSubfolderName(value) {
      if (typeof value !== "string") {
        throw new Error(t("Název podsložky DFQ není platný."));
      }
      const name = value.trim();
      if (name && (
        name.length > 255 ||
        name === "." ||
        name === ".." ||
        /[<>:"/\\|?*\u0000-\u001f\u007f]/.test(name) ||
        /[. ]$/.test(name) ||
        /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name)
      )) {
        throw new Error(t("Název podsložky DFQ není platný."));
      }
      return name;
    }

    function readMeasurements() {
      const part = currentPart();
      if (!part) {
        throw new Error(t("Nejprve založte díl v Nastavení."));
      }
      return part.characteristics.map((definition, offset) => {
        const index = offset + 1;
        const rawValue = safeLine(form.elements[`value-${index}`].value, t("Hodnota {0}", index));
        if (definition.characteristicType === BINARY_CHARACTERISTIC_TYPE) {
          if (rawValue !== "0" && rawValue !== "1") {
            throw new Error(t("Vyberte OK nebo NOK u charakteristiky {0}.", index));
          }
          return { ...definition, index, tolerance: "", value: rawValue, rawValue };
        }
        const normalized = rawValue.replace(",", ".");
        const parsed = Number(normalized);
        if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(normalized) || !Number.isFinite(parsed) || Math.abs(parsed) >= 1e15) {
          throw new Error(t("Hodnota u charakteristiky {0} musí být platné číslo.", index));
        }
        return {
          ...definition,
          index,
          tolerance: typeof formatToleranceDisplay === "function"
            ? formatToleranceDisplay(definition, false)
            : `${definition.lowerLimit}–${definition.upperLimit}`,
          value: formatDfqDecimal(normalized),
          rawValue: normalized
        };
      });
    }

    function formatDfqDecimal(value) {
      const formatted = typeof PlanCheckCore !== "undefined"
        ? PlanCheckCore.formatDfqDecimalCore(value)
        : (() => {
            const text = String(value ?? "").trim();
            if (!/^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(text)) return null;
            const number = Number(text.replace(",", "."));
            if (!Number.isFinite(number) || Math.abs(number) >= 1e15) return null;
            const fixed = number.toFixed(3);
            return fixed === "-0.000" ? "0.000" : fixed;
          })();
      if (formatted === null) {
        throw new Error(t("Neplatná číselná hodnota: {0}", value));
      }
      return formatted;
    }

    function measurementPasses(definition, rawValue) {
      const normalized = String(rawValue).trim().replace(",", ".");
      if (definition.characteristicType === BINARY_CHARACTERISTIC_TYPE) {
        return normalized === "0" ? true : normalized === "1" ? false : null;
      }
      const value = Number(normalized);
      if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(normalized) || !Number.isFinite(value) || Math.abs(value) >= 1e15) {
        return null;
      }
      const hasLower = definition.lowerLimit !== "" && definition.lowerLimit !== null && definition.lowerLimit !== undefined;
      const hasUpper = definition.upperLimit !== "" && definition.upperLimit !== null && definition.upperLimit !== undefined;
      const lower = hasLower ? Number(String(definition.lowerLimit).replace(",", ".")) : null;
      const upper = hasUpper ? Number(String(definition.upperLimit).replace(",", ".")) : null;
      if ((lower !== null && !Number.isFinite(lower)) || (upper !== null && !Number.isFinite(upper))) {
        return null;
      }
      if (lower !== null && value < lower) {
        return false;
      }
      if (upper !== null && value > upper) {
        return false;
      }
      return true;
    }

    function updateToleranceStatus(index, rawValue, statusElement) {
      const definition = currentPart()?.characteristics[index - 1];
      if (!definition) {
        return;
      }
      const card = statusElement.closest?.(".measurement");
      const passes = measurementPasses(definition, rawValue);
      if (passes === null) {
        statusElement.className = "tolerance-status";
        statusElement.textContent = "";
        statusElement.removeAttribute("aria-label");
        card?.classList.remove("is-pass", "is-fail");
        updateMeasurementProgress();
        return;
      }
      statusElement.className = `tolerance-status ${passes ? "pass" : "fail"}`;
      statusElement.textContent = passes ? "✓ OK" : "✕ NOK";
      statusElement.removeAttribute("aria-label");
      card?.classList.toggle("is-pass", passes === true);
      card?.classList.toggle("is-fail", passes === false);
      updateMeasurementProgress();
    }

    function formatLocalizedDecimal(value) {
      const text = String(value ?? "").trim();
      if (!text || text === "—") return text || "—";
      if (PlanCheckI18n.language !== "en" && /^[+-]?\d+\.\d+$/.test(text)) {
        return text.replace(".", ",");
      }
      return text;
    }

    function formatToleranceDisplay(definition, includeUnit = true) {
      if (!definition || definition.characteristicType === BINARY_CHARACTERISTIC_TYPE) {
        return "—";
      }
      const lower = String(definition.lowerLimit ?? "").trim();
      const upper = String(definition.upperLimit ?? "").trim();
      const unitSuffix = includeUnit && definition.unit ? ` ${definition.unit}` : "";
      if (lower !== "" && upper !== "") {
        return `${formatLocalizedDecimal(lower)}–${formatLocalizedDecimal(upper)}${unitSuffix}`;
      }
      if (upper !== "") {
        return `≤ ${formatLocalizedDecimal(upper)}${unitSuffix}`;
      }
      if (lower !== "") {
        return `≥ ${formatLocalizedDecimal(lower)}${unitSuffix}`;
      }
      return "—";
    }

    function updateMeasurementProgress() {
      const el = document.querySelector("#measurement-progress");
      if (!el) return;
      const part = typeof currentPart === "function" ? currentPart() : null;
      if (!part || !part.characteristics.length) {
        el.textContent = "";
        el.className = "measurement-progress";
        return;
      }
      const total = part.characteristics.length;
      let filled = 0;
      let nok = 0;
      for (const [offset, def] of part.characteristics.entries()) {
        const input = form.elements[`value-${offset + 1}`];
        const raw = String(input?.value ?? "").trim();
        if (raw !== "") {
          const passes = measurementPasses(def, raw);
          if (passes !== null) {
            filled += 1;
            if (passes === false) nok += 1;
          }
        }
      }
      el.className = `measurement-progress${nok > 0 ? " has-nok" : filled === total ? " is-complete" : ""}`;
      el.textContent = nok > 0
        ? t("Vyplněno {0} / {1} · {2} NOK", filled, total, nok)
        : t("Vyplněno {0} / {1}", filled, total);
    }

    function formatTimestamp(date) {
      const pad = (number) => String(number).padStart(2, "0");
      return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}/${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
    }

    function formatFilenameTimestamp(date) {
      const pad = (number, width = 2) => String(number).padStart(width, "0");
      return `${pad(date.getDate())}-${pad(date.getMonth() + 1)}-${date.getFullYear()}_${pad(date.getHours())}-${pad(date.getMinutes())}-${pad(date.getSeconds())}-${pad(date.getMilliseconds(), 3)}`;
    }

    function getFilenameProductName() {
      const part = currentPart();
      if (!part) {
        throw new Error(t("Nejprve založte díl v Nastavení."));
      }
      return part.name.replace(/[<>:"/\\|?*\u0000-\u001f\u007f]/g, "_").trim() || "DFQ";
    }

    function sanitizeOutputFilenameBase(rendered, extensionRegex) {
      const cleaned = rendered
        .replace(extensionRegex, "")
        .replace(/[<>:"/\\|?*\u0000-\u001f\u007f]/g, "_")
        .replace(/\s+/g, " ")
        .replace(/[. ]+$/g, "")
        .trim()
        .slice(0, 200)
        .replace(/[. ]+$/g, "");
      if (!cleaned) {
        return "";
      }
      return /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(cleaned)
        ? `_${cleaned}`
        : cleaned;
    }

    function createDfqFilename(createdAt, headerOverride = null) {
      const values = {
        program: "",
        reportNumber: "",
        ...(headerOverride || readHeaderValues()),
        partName: (headerOverride && headerOverride.partName) || getFilenameProductName(),
        timestamp: formatFilenameTimestamp(createdAt)
      };
      const safeName = sanitizeOutputFilenameBase(renderTemplate(filenameTemplate, values), /\.dfq$/i);
      if (!safeName) {
        throw new Error(t("Název souboru DFQ je po dosazení proměnných prázdný."));
      }
      return `${safeName}.dfq`;
    }

    function createPdfFilename(createdAt, headerOverride = null) {
      const values = {
        program: "",
        reportNumber: "",
        ...(headerOverride || readHeaderValues()),
        partName: (headerOverride && headerOverride.partName) || getFilenameProductName(),
        timestamp: formatFilenameTimestamp(createdAt)
      };
      const safeName = sanitizeOutputFilenameBase(renderTemplate(pdfFilenameTemplate, values), /\.pdf$/i);
      if (!safeName) {
        throw new Error(t("Název souboru PDF je po dosazení proměnných prázdný."));
      }
      return `${safeName}.pdf`;
    }

