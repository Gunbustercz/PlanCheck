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
  const NUMBER_PATTERN = /^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)$/;
  const PLAIN_SIGNED_NUMBER = /^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)$/;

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

  function normalizeDmcText(value) {
    return String(value ?? "").trim().replace(/\s+/g, " ").toLowerCase().slice(0, 200);
  }

  function longestCommonSubstringLength(a, b) {
    if (!a || !b) return 0;
    const prev = new Uint16Array(b.length + 1);
    const curr = new Uint16Array(b.length + 1);
    let best = 0;
    for (let i = 1; i <= a.length; i++) {
      const chA = a.charCodeAt(i - 1);
      for (let j = 1; j <= b.length; j++) {
        if (chA === b.charCodeAt(j - 1)) {
          const val = prev[j - 1] + 1;
          curr[j] = val;
          if (val > best) best = val;
        } else {
          curr[j] = 0;
        }
      }
      prev.set(curr);
      curr.fill(0);
    }
    return best;
  }

  function wildcardMatches(text, pattern) {
    let tIdx = 0;
    let pIdx = 0;
    let starIdx = -1;
    let matchIdx = 0;
    while (tIdx < text.length) {
      if (pIdx < pattern.length && (pattern[pIdx] === "?" || pattern[pIdx] === text[tIdx])) {
        tIdx += 1;
        pIdx += 1;
      } else if (pIdx < pattern.length && pattern[pIdx] === "*") {
        starIdx = pIdx;
        matchIdx = tIdx;
        pIdx += 1;
      } else if (starIdx !== -1) {
        pIdx = starIdx + 1;
        matchIdx += 1;
        tIdx = matchIdx;
      } else {
        return false;
      }
    }
    while (pIdx < pattern.length && pattern[pIdx] === "*") {
      pIdx += 1;
    }
    return pIdx === pattern.length;
  }

  function scoreDmcMatch(scannedRaw, sampleRaw) {
    const a = normalizeDmcText(scannedRaw);
    const b = normalizeDmcText(sampleRaw);
    if (!a || !b) {
      return 0;
    }
    // Optional explicit wildcard master pattern (* or ?)
    if (/[*?]/.test(b)) {
      const fixedChars = b.replace(/[*?\s]/g, "");
      if (fixedChars.length >= 2 && wildcardMatches(a, b)) {
        return 8000 + fixedChars.length * 30;
      }
      return 0;
    }
    if (a === b) {
      return 10000;
    }
    if (b.length >= 3 && a.includes(b)) {
      return 5000 + b.length * 20;
    }
    if (a.length >= 3 && b.includes(a) && (/[a-z]/.test(a) || a.length >= Math.max(6, Math.ceil(b.length * 0.5)))) {
      return 4000 + a.length * 20;
    }

    const minLen = Math.min(a.length, b.length);
    const maxLen = Math.max(a.length, b.length);

    // 1. Fixed beginning (common prefix)
    let prefixLen = 0;
    while (prefixLen < minLen && a.charCodeAt(prefixLen) === b.charCodeAt(prefixLen)) {
      prefixLen += 1;
    }

    // 2. Fixed end (common suffix)
    let suffixLen = 0;
    while (
      suffixLen < minLen - prefixLen &&
      a.charCodeAt(a.length - 1 - suffixLen) === b.charCodeAt(b.length - 1 - suffixLen)
    ) {
      suffixLen += 1;
    }

    // 3. Longest common contiguous substring (fixed middle / anywhere)
    const lcsLen = longestCommonSubstringLength(a, b);

    // 4. Shared non-trivial delimiter-separated tokens
    const tokensA = new Set(a.split(/[\s|;/,:_+-]+/).filter((tok) => tok.length >= 3));
    const tokensB = b.split(/[\s|;/,:_+-]+/).filter((tok) => tok.length >= 3);
    let sharedTokenScore = 0;
    let hasStrongToken = false;
    const seen = new Set();
    for (const tok of tokensB) {
      if (seen.has(tok) || !tokensA.has(tok)) continue;
      seen.add(tok);
      const hasAlpha = /[a-z]/.test(tok);
      if ((tok.length >= 4 && hasAlpha) || (tok.length >= 3 && hasAlpha) || (tok.length >= 6 && !/^\d{6,8}$/.test(tok))) {
        hasStrongToken = true;
      }
      sharedTokenScore += tok.length * (hasAlpha ? 18 : 12);
    }

    // 5. Left-aligned and right-aligned positional matches (handles fixed-width DMC with variable serial in middle/start/end)
    let leftPosMatches = 0;
    let rightPosMatches = 0;
    if (Math.abs(a.length - b.length) <= 4) {
      for (let i = 0; i < minLen; i++) {
        if (a.charCodeAt(i) === b.charCodeAt(i)) {
          leftPosMatches += 1;
        }
        if (a.charCodeAt(a.length - 1 - i) === b.charCodeAt(b.length - 1 - i)) {
          rightPosMatches += 1;
        }
      }
    }
    const posMatches = Math.max(leftPosMatches, rightPosMatches);
    const posRatio = maxLen > 0 ? posMatches / maxLen : 0;

    // Bonus for letters in prefix/suffix (distinguishes fixed part IDs from generic numeric counters/dates)
    const prefixHasAlpha = prefixLen >= 3 && /[a-z]/.test(a.slice(0, prefixLen));
    const suffixHasAlpha = suffixLen >= 3 && /[a-z]/.test(a.slice(a.length - suffixLen));
    const edgeFixedLen = prefixLen + suffixLen;
    const lcsStrong = lcsLen >= 4 && (/[a-z]/.test(a) && /[a-z]/.test(b) ? lcsLen >= Math.max(5, Math.ceil(maxLen * 0.35)) : lcsLen >= Math.max(6, Math.ceil(maxLen * 0.5)));

    const qualifies =
      prefixHasAlpha ||
      suffixHasAlpha ||
      prefixLen >= Math.max(5, Math.ceil(maxLen * 0.45)) ||
      suffixLen >= Math.max(5, Math.ceil(maxLen * 0.45)) ||
      edgeFixedLen >= Math.max(6, Math.ceil(maxLen * 0.5)) ||
      lcsStrong ||
      hasStrongToken ||
      (posMatches >= 4 && posRatio >= 0.45);
    if (!qualifies) {
      return 0;
    }
    return (
      prefixLen * (prefixHasAlpha ? 18 : 13) +
      suffixLen * (suffixHasAlpha ? 18 : 13) +
      lcsLen * 11 +
      sharedTokenScore +
      posMatches * 7 +
      (a.length === b.length ? 15 : 0)
    );
  }

  function matchPartByDmcSample(scannedRaw, parts, currentPartId = "") {
    if (!Array.isArray(parts) || !String(scannedRaw ?? "").trim()) {
      return null;
    }
    let bestPart = null;
    let bestScore = 0;
    let tied = false;
    for (const part of parts) {
      if (!part || typeof part !== "object") continue;
      const sample = typeof part.dmcSample === "string"
        ? part.dmcSample
        : (typeof part.header?.dmcSample === "string" ? part.header.dmcSample : "");
      if (!sample.trim()) continue;
      const score = scoreDmcMatch(scannedRaw, sample);
      if (score <= 0) continue;
      if (score > bestScore) {
        bestScore = score;
        bestPart = part;
        tied = false;
      } else if (score === bestScore) {
        if (part.id === currentPartId) {
          bestPart = part;
          tied = false;
        } else if (bestPart?.id !== currentPartId) {
          tied = true;
        }
      }
    }
    if (!bestPart || tied) {
      return null;
    }
    return { part: bestPart, score: bestScore };
  }

  function parseBarcodePayload(rawInput, parts, options = {}) {
    const trimmed = String(rawInput ?? "").trim();
    if (!trimmed) {
      return { matchedPartId: null, matchedPartName: "", serialNumber: "", partMatchedOnly: false, matchedByDmc: false };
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
          partMatchedOnly: false,
          matchedByDmc: false
        };
      }
    }
    const exactPart = findPartByCode(parts, trimmed);
    if (exactPart) {
      return {
        matchedPartId: exactPart.id,
        matchedPartName: exactPart.name || trimmed,
        serialNumber: "",
        partMatchedOnly: true,
        matchedByDmc: false
      };
    }
    if (options.allowDmcMatch !== false) {
      const dmcMatch = matchPartByDmcSample(trimmed, parts, options.currentPartId || "");
      if (dmcMatch) {
        return {
          matchedPartId: dmcMatch.part.id,
          matchedPartName: dmcMatch.part.name || "",
          serialNumber: trimmed,
          partMatchedOnly: false,
          matchedByDmc: true
        };
      }
    }
    return {
      matchedPartId: null,
      matchedPartName: "",
      serialNumber: trimmed,
      partMatchedOnly: false,
      matchedByDmc: false
    };
  }

  function computeSpcMetrics(values, lower, upper) {
    const n = values.length;
    if (n === 0) {
      return { n: 0, min: null, max: null, average: null, stdDev: null, withinStdDev: null, cp: null, cpk: null, pp: null, ppk: null };
    }
    const min = Math.min(...values);
    const max = Math.max(...values);
    const average = values.reduce((sum, v) => sum + v, 0) / n;
    let stdDev = null;
    let withinStdDev = null;
    if (n >= 2) {
      const variance = values.reduce((sum, v) => sum + (v - average) ** 2, 0) / (n - 1);
      stdDev = Math.sqrt(variance);
      let mrSum = 0;
      for (let i = 1; i < n; i++) {
        mrSum += Math.abs(values[i] - values[i - 1]);
      }
      withinStdDev = (mrSum / (n - 1)) / 1.128;
    }
    const hasLower = Number.isFinite(lower);
    const hasUpper = Number.isFinite(upper);
    const capabilityFor = (sigma) => {
      if (sigma === null || sigma <= 0) return { p: null, pk: null };
      if (hasLower && hasUpper) {
        if (upper > lower) {
          return {
            p: (upper - lower) / (6 * sigma),
            pk: Math.min((upper - average) / (3 * sigma), (average - lower) / (3 * sigma))
          };
        }
        return { p: null, pk: null };
      }
      if (hasUpper && !hasLower) {
        return { p: null, pk: (upper - average) / (3 * sigma) };
      }
      if (hasLower && !hasUpper) {
        return { p: null, pk: (average - lower) / (3 * sigma) };
      }
      return { p: null, pk: null };
    };
    const overall = capabilityFor(stdDev);
    const within = capabilityFor(withinStdDev);
    return {
      n,
      min,
      max,
      average,
      stdDev,
      withinStdDev,
      cp: overall.p,
      cpk: overall.pk,
      pp: overall.p,
      ppk: overall.pk,
      cpWithin: within.p,
      cpkWithin: within.pk
    };
  }

  function escapeCsvCell(value, delimiter) {
    let text = String(value ?? "");
    // Ochrana proti CSV formula injection v Excelu (mimo obyčejná podepsaná čísla jako -0.250 nebo -.5).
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
    const decimalSeparator = options.decimalSeparator || ".";
    const binaryType = options.binaryType || "Rozměr OK / NOK";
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
    const recordColKeys = (results) => {
      const counts = new Map();
      return results.map((row, index) => {
        const baseKey = `${row?.number ?? index}|${row?.name ?? ""}`;
        const occ = counts.get(baseKey) || 0;
        counts.set(baseKey, occ + 1);
        return occ === 0 ? baseKey : `${baseKey}#${occ + 1}`;
      });
    };
    for (const record of records) {
      const results = Array.isArray(record?.results) ? record.results : [];
      const keys = recordColKeys(results);
      results.forEach((row, index) => {
        const key = keys[index];
        if (!seenCols.has(key)) {
          const baseHeader = [row?.number, row?.name].filter(Boolean).join(" ").trim() || `#${index + 1}`;
          const dupSuffix = key.includes("#") ? ` (${key.slice(key.lastIndexOf("#"))})` : "";
          seenCols.set(key, charColumns.length);
          charColumns.push({ key, header: `${baseHeader}${dupSuffix}` });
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
      const snapshot = Array.isArray(record?.characteristics) ? record.characteristics : [];
      const results = Array.isArray(record?.results) ? record.results : [];
      const keys = recordColKeys(results);
      const rowValues = new Array(charColumns.length).fill("");
      let allOk = true;
      results.forEach((row, index) => {
        if (row?.ok === false) {
          allOk = false;
        }
        const key = keys[index];
        const colIndex = seenCols.get(key);
        if (colIndex !== undefined) {
          const byOffset = snapshot[index];
          const matchedChar = (byOffset && (!row?.number || byOffset.number === row.number))
            ? byOffset
            : (snapshot.find((c) => c && ((row?.number && c.number === row.number) || (row?.name && c.name === row.name))) || null);
          const isBinary = matchedChar?.characteristicType === binaryType;
          let val = String(row?.rawValue ?? row?.value ?? "").trim();
          if (isBinary) {
            val = val === "0" ? labels.ok : val === "1" ? labels.nok : val;
          } else if (/^[+-]?(?:\d+[.,]\d*|[.,]\d+)$/.test(val)) {
            val = val.replace(",", ".");
            if (/^[+-]?\./.test(val)) {
              val = val.replace(/^([+-]?)\./, "$10.");
            }
            if (val.endsWith(".")) {
              val = val.slice(0, -1);
            }
            if (decimalSeparator !== "." && val.includes(".")) {
              val = val.replace(".", decimalSeparator);
            }
          }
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
    scoreDmcMatch,
    matchPartByDmcSample,
    parseBarcodePayload,
    computeSpcMetrics,
    escapeCsvCell,
    buildHistoryCsv,
    formatDfqDecimalCore
  };
});
