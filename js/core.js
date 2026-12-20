"use strict";

(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.PlanCheckCore = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const PIN_PATTERN = /^\d{4,12}$/;
  const NUMBER_PATTERN = /^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/;
  const PLAIN_SIGNED_NUMBER = /^[+-]?\d+(?:[.,]\d+)?$/;

  function validatePinFormat(pin) {
    return typeof pin === "string" && PIN_PATTERN.test(pin);
  }

  function bytesToHex(bytes) {
    return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  }

  function generatePinSaltHex(randomBytesFn) {
    const bytes = new Uint8Array(16);
    if (typeof randomBytesFn === "function") {
      bytes.set(randomBytesFn(16));
    } else if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
      crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < bytes.length; i++) {
        bytes[i] = Math.floor(Math.random() * 256);
      }
    }
    return bytesToHex(bytes);
  }

  async function hashPinWithSalt(pin, saltHex, subtleOverride) {
    if (!validatePinFormat(pin)) {
      throw new Error("PIN musí mít 4 až 12 číslic.");
    }
    if (typeof saltHex !== "string" || saltHex.length < 16) {
      throw new Error("Neplatná sůl pro PIN.");
    }
    const payload = `${saltHex}:${pin}`;
    const subtle = subtleOverride || (typeof crypto !== "undefined" ? crypto.subtle : null);
    if (subtle && typeof subtle.digest === "function") {
      const data = new TextEncoder().encode(payload);
      const digest = await subtle.digest("SHA-256", data);
      return bytesToHex(new Uint8Array(digest));
    }
    if (typeof require === "function") {
      const nodeCrypto = require("node:crypto");
      return nodeCrypto.createHash("sha256").update(payload, "utf8").digest("hex");
    }
    throw new Error("Šifrovací rozhraní SHA-256 není dostupné.");
  }

  async function verifyPinRecord(pin, record, subtleOverride) {
    if (!record || typeof record.salt !== "string" || typeof record.hash !== "string") {
      return false;
    }
    if (!validatePinFormat(pin)) {
      return false;
    }
    const candidate = await hashPinWithSalt(pin, record.salt, subtleOverride);
    if (candidate.length !== record.hash.length) {
      return false;
    }
    let diff = 0;
    for (let i = 0; i < candidate.length; i++) {
      diff |= candidate.charCodeAt(i) ^ record.hash.charCodeAt(i);
    }
    return diff === 0;
  }

  function findPartByCode(parts, code) {
    if (!Array.isArray(parts) || typeof code !== "string") {
      return null;
    }
    const needle = code.trim().toLowerCase();
    if (!needle) {
      return null;
    }
    return parts.find((part) => {
      if (!part || typeof part !== "object") {
        return false;
      }
      const candidates = [
        part.header?.articleNumber,
        part.header?.partNumber,
        part.header?.drawingNumber,
        part.header?.partName,
        part.name,
        part.header?.program
      ];
      return candidates.some((item) => typeof item === "string" && item.trim().toLowerCase() === needle);
    }) || null;
  }

  function parseBarcodePayload(rawInput, parts) {
    const trimmed = String(rawInput ?? "").trim();
    if (!trimmed) {
      return { matchedPartId: null, matchedPartName: "", serialNumber: "", partMatchedOnly: false };
    }
    const delimiterMatch = trimmed.match(/^([^|;\t]+)[|;\t]+(.+)$/);
    if (delimiterMatch) {
      const partToken = delimiterMatch[1].trim();
      const serialToken = delimiterMatch[2].trim();
      const matched = findPartByCode(parts, partToken);
      if (matched) {
        return {
          matchedPartId: matched.id,
          matchedPartName: matched.name || partToken,
          serialNumber: serialToken,
          partMatchedOnly: false
        };
      }
    }
    const exactPart = findPartByCode(parts, trimmed);
    if (exactPart) {
      return {
        matchedPartId: exactPart.id,
        matchedPartName: exactPart.name || trimmed,
        serialNumber: "",
        partMatchedOnly: true
      };
    }
    return {
      matchedPartId: null,
      matchedPartName: "",
      serialNumber: trimmed,
      partMatchedOnly: false
    };
  }

  function computeSpcMetrics(values, lower, upper) {
    const n = values.length;
    if (n === 0) {
      return { n: 0, min: null, max: null, average: null, stdDev: null, cp: null, cpk: null };
    }
    const min = Math.min(...values);
    const max = Math.max(...values);
    const average = values.reduce((sum, v) => sum + v, 0) / n;
    let stdDev = null;
    if (n >= 2) {
      const variance = values.reduce((sum, v) => sum + (v - average) ** 2, 0) / (n - 1);
      stdDev = Math.sqrt(variance);
    }
    const hasLower = Number.isFinite(lower);
    const hasUpper = Number.isFinite(upper);
    let cp = null;
    let cpk = null;
    if (stdDev !== null && stdDev > 0) {
      if (hasLower && hasUpper && upper > lower) {
        cp = (upper - lower) / (6 * stdDev);
        cpk = Math.min((upper - average) / (3 * stdDev), (average - lower) / (3 * stdDev));
      } else if (hasUpper) {
        cpk = (upper - average) / (3 * stdDev);
      } else if (hasLower) {
        cpk = (average - lower) / (3 * stdDev);
      }
    }
    return { n, min, max, average, stdDev, cp, cpk };
  }

  function escapeCsvCell(value, delimiter) {
    let text = String(value ?? "");
    // Ochrana proti CSV formula injection v Excelu (mimo obyčejná podepsaná čísla jako -0.250).
    if (/^[=+\-@\t\r]/.test(text) && !PLAIN_SIGNED_NUMBER.test(text)) {
      text = `'${text}`;
    }
    if (text.includes('"') || text.includes("\n") || text.includes("\r") || text.includes(delimiter)) {
      return `"${text.replace(/"/g, '""')}"`;
    }
    return text;
  }

  function buildHistoryCsv(records, options = {}) {
    const delimiter = options.delimiter || ";";
    const labels = options.labels || {
      date: "Datum a čas",
      part: "Díl",
      serialNumber: "Sériové číslo",
      operator: "Obsluha",
      result: "Výsledek",
      ok: "OK",
      nok: "NOK"
    };
    const charColumns = [];
    const seenCols = new Map();
    for (const record of records) {
      const results = Array.isArray(record?.results) ? record.results : [];
      results.forEach((row, index) => {
        const key = `${row?.number ?? index}|${row?.name ?? ""}`;
        if (!seenCols.has(key)) {
          const header = [row?.number, row?.name].filter(Boolean).join(" ").trim() || `#${index + 1}`;
          seenCols.set(key, charColumns.length);
          charColumns.push({ key, header });
        }
      });
    }
    const headerRow = [
      labels.date,
      labels.part,
      labels.serialNumber,
      labels.operator,
      labels.result,
      ...charColumns.map((col) => col.header)
    ];
    const lines = [headerRow.map((cell) => escapeCsvCell(cell, delimiter)).join(delimiter)];
    for (const record of records) {
      const results = Array.isArray(record?.results) ? record.results : [];
      const rowValues = new Array(charColumns.length).fill("");
      let allOk = true;
      results.forEach((row, index) => {
        if (row?.ok === false) {
          allOk = false;
        }
        const key = `${row?.number ?? index}|${row?.name ?? ""}`;
        const colIndex = seenCols.get(key);
        if (colIndex !== undefined) {
          const val = row?.rawValue ?? row?.value ?? "";
          rowValues[colIndex] = val;
        }
      });
      const okFlag = typeof record?.allOk === "boolean" ? record.allOk : allOk;
      const dateText = options.formatDate
        ? options.formatDate(record?.savedAt)
        : String(record?.savedAt ?? "");
      const row = [
        dateText,
        record?.partName ?? "",
        record?.serialNumber ?? "",
        record?.operator ?? "",
        okFlag ? labels.ok : labels.nok,
        ...rowValues
      ];
      lines.push(row.map((cell) => escapeCsvCell(cell, delimiter)).join(delimiter));
    }
    return `\uFEFF${lines.join("\r\n")}\r\n`;
  }

  function formatDfqDecimalCore(value) {
    const text = String(value ?? "").trim();
    if (!NUMBER_PATTERN.test(text)) {
      return null;
    }
    const number = Number(text.replace(",", "."));
    if (!Number.isFinite(number) || Math.abs(number) >= 1e15) {
      return null;
    }
    const fixed = number.toFixed(3);
    return fixed === "-0.000" ? "0.000" : fixed;
  }

  return {
    PIN_PATTERN,
    validatePinFormat,
    generatePinSaltHex,
    hashPinWithSalt,
    verifyPinRecord,
    findPartByCode,
    parseBarcodePayload,
    computeSpcMetrics,
    escapeCsvCell,
    buildHistoryCsv,
    formatDfqDecimalCore
  };
});
