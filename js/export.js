"use strict";

    function renderTemplate(template, values) {
      return template.replace(/\{\{([a-zA-Z][a-zA-Z0-9]*)\}\}/g, (_match, key) => {
        if (!Object.hasOwn(values, key)) {
          throw new Error(t("Neznámá proměnná v nastavení DFQ: {{{0}}}.", key));
        }
        return safeLine(String(values[key]), key);
      });
    }

    function createDfq(rows, createdAt, headerOverride = null) {
      if (dfqSettingsLoadError) {
        throw new Error(t("Nastavení DFQ je poškozené. Obnovte zálohu nebo výchozí nastavení: {0}", dfqSettingsLoadError));
      }
      validateDfqTypeSettings(dfqTypeSettings, characteristicTypeK2009, dfqSettings.filter((setting) => setting.group === "header"));
      const rawHeaderValues = headerOverride || readHeaderValues();
      const headerValues = {
        program: "",
        reportNumber: "",
        ...rawHeaderValues
      };
      const timestamp = formatTimestamp(createdAt);
      const headerSettings = dfqSettings.filter((setting) => setting.group === "header");
      const renderSetting = (setting, values) =>
        `${setting.code.replaceAll("{i}", String(values.index ?? ""))} ${renderTemplate(setting.value, values)}`;
      const header = [
        `K0100 ${rows.length}`,
        ...headerSettings
          .filter((setting) => setting.code !== "K0100")
          .map((setting) => renderSetting(setting, {
            ...headerValues,
            timestamp,
            characteristicCount: rows.length
          }))
      ];
      const safeDeviation = (limitStr, nominalStr) => {
        const cleanLimit = String(limitStr ?? "").trim().replace(",", ".");
        const cleanNominal = String(nominalStr ?? "").trim().replace(",", ".");
        if (cleanLimit === "" || cleanNominal === "") {
          return "";
        }
        const diff = Number(cleanLimit) - Number(cleanNominal);
        return Number.isFinite(diff) ? formatDfqDecimal(diff) : "";
      };
      const formatDfqToleranceAscii = (row) => {
        if (row.characteristicType === BINARY_CHARACTERISTIC_TYPE) return "";
        const lower = String(row.lowerLimit ?? "").trim().replace(",", ".");
        const upper = String(row.upperLimit ?? "").trim().replace(",", ".");
        if (lower && upper) return `${lower}-${upper}`;
        if (upper) return `<= ${upper}`;
        if (lower) return `>= ${lower}`;
        return String(row.tolerance ?? "").replace(/≤/g, "<=").replace(/≥/g, ">=").replace(/–/g, "-").replace(/,/g, ".");
      };
      const renderRowSettings = (row, group, measuredValues = false) => {
        if (!Object.hasOwn(dfqTypeSettings, row.characteristicType)) {
          throw new Error(t("Chybí nastavení DFQ pro typ „{0}“.", row.characteristicType));
        }
        const hasLowerLimit = String(row.lowerLimit ?? "").trim() !== "";
        const hasUpperLimit = String(row.upperLimit ?? "").trim() !== "";
        const values = {
          ...headerValues,
          timestamp,
          characteristicCount: rows.length,
          index: row.index,
          characteristicNumber: row.number,
          characteristicName: row.name,
          characteristicDescription: row.description ?? row.name ?? "",
          characteristicType: row.characteristicType,
          characteristicClass: row.class,
          unit: row.unit,
          characteristicTolerance: formatDfqToleranceAscii(row),
          characteristicLowerLimit: row.lowerLimit ?? "",
          characteristicUpperLimit: row.upperLimit ?? "",
          characteristicLowerLimitType: hasLowerLimit ? "1" : "0",
          characteristicUpperLimitType: hasUpperLimit ? "1" : "0",
          characteristicLowerDeviation: safeDeviation(row.lowerLimit, row.nominalValue),
          characteristicUpperDeviation: safeDeviation(row.upperLimit, row.nominalValue),
          characteristicNominal: row.nominalValue ?? "",
          characteristicTypeK2009: characteristicTypeK2009[row.characteristicType],
          measuredQuantity: row.measuredQuantity ?? "",
          measurementValue: row.value
        };
        const fields = dfqTypeSettings[row.characteristicType]
          .filter((setting) => setting.group === group && setting.code !== "K0100" &&
            (group !== "result" || ["K0001", "K0020", "K0021"].includes(setting.code.split("/")[0]) === measuredValues));
        if (group === "result" && measuredValues && row.characteristicType === BINARY_CHARACTERISTIC_TYPE) {
          fields.sort((a, b) => ["K0020", "K0021"].indexOf(a.code.split("/")[0]) - ["K0020", "K0021"].indexOf(b.code.split("/")[0]));
        }
        return fields
          .map((setting) => {
            if (group === "characteristic" && row.characteristicType !== BINARY_CHARACTERISTIC_TYPE && setting.value.trim() === "1") {
              if (setting.code === "K2120/{i}" && !hasLowerLimit) {
                return renderSetting({ ...setting, value: "0" }, values);
              }
              if (setting.code === "K2121/{i}" && !hasUpperLimit) {
                return renderSetting({ ...setting, value: "0" }, values);
              }
            }
            return renderSetting(setting, values);
          });
      };
      const characteristicRecords = rows.flatMap((row) => renderRowSettings(row, "characteristic"));
      const resultRecords = [
        ...rows.flatMap((row) => renderRowSettings(row, "result", true)),
        ...rows.flatMap((row) => renderRowSettings(row, "result"))
      ];
      return [...header, ...characteristicRecords, "", ...resultRecords, ""].join("\r\n");
    }

    function encodeWindows1250(text) {
      let byteByCodePoint = encodeWindows1250._byteByCodePoint;
      if (!byteByCodePoint) {
        const windows1250CodePoints = [
          0x20AC, null, 0x201A, null, 0x201E, 0x2026, 0x2020, 0x2021,
          null, 0x2030, 0x0160, 0x2039, 0x015A, 0x0164, 0x017D, 0x0179,
          null, 0x2018, 0x2019, 0x201C, 0x201D, 0x2022, 0x2013, 0x2014,
          null, 0x2122, 0x0161, 0x203A, 0x015B, 0x0165, 0x017E, 0x017A,
          0x00A0, 0x02C7, 0x02D8, 0x0141, 0x00A4, 0x0104, 0x00A6, 0x00A7,
          0x00A8, 0x00A9, 0x015E, 0x00AB, 0x00AC, 0x00AD, 0x00AE, 0x017B,
          0x00B0, 0x00B1, 0x02DB, 0x0142, 0x00B4, 0x00B5, 0x00B6, 0x00B7,
          0x00B8, 0x0105, 0x015F, 0x00BB, 0x013D, 0x02DD, 0x013E, 0x017C,
          0x0154, 0x00C1, 0x00C2, 0x0102, 0x00C4, 0x0139, 0x0106, 0x00C7,
          0x010C, 0x00C9, 0x0118, 0x00CB, 0x011A, 0x00CD, 0x00CE, 0x010E,
          0x0110, 0x0143, 0x0147, 0x00D3, 0x00D4, 0x0150, 0x00D6, 0x00D7,
          0x0158, 0x016E, 0x00DA, 0x0170, 0x00DC, 0x00DD, 0x0162, 0x00DF,
          0x0155, 0x00E1, 0x00E2, 0x0103, 0x00E4, 0x013A, 0x0107, 0x00E7,
          0x010D, 0x00E9, 0x0119, 0x00EB, 0x011B, 0x00ED, 0x00EE, 0x010F,
          0x0111, 0x0144, 0x0148, 0x00F3, 0x00F4, 0x0151, 0x00F6, 0x00F7,
          0x0159, 0x016F, 0x00FA, 0x0171, 0x00FC, 0x00FD, 0x0163, 0x02D9
        ];
        byteByCodePoint = new Map();
        windows1250CodePoints.forEach((codePoint, index) => {
          if (codePoint !== null) {
            byteByCodePoint.set(codePoint, index + 0x80);
          }
        });
        // Řecké μ (U+03BC) zkopírované z PDF/Excelu se mapuje na mikro znak µ (U+00B5).
        byteByCodePoint.set(0x03BC, 0xB5);
        encodeWindows1250._byteByCodePoint = byteByCodePoint;
      }
      const bytes = [];
      for (const character of text.normalize("NFC")) {
        const code = character.codePointAt(0);
        if (code <= 0x7F) {
          bytes.push(code);
        } else if (byteByCodePoint.has(code)) {
          bytes.push(byteByCodePoint.get(code));
        } else {
          throw new Error(t("Znak „{0}“ nelze uložit v kódování Windows-1250.", character));
        }
      }
      return new Uint8Array(bytes);
    }

    function findUnsupportedWindows1250Chars(values) {
      encodeWindows1250("");
      const byteByCodePoint = encodeWindows1250._byteByCodePoint;
      const unsupported = [];
      const seen = new Set();
      for (const raw of values) {
        for (const character of String(raw ?? "").normalize("NFC")) {
          const code = character.codePointAt(0);
          if (code > 0x7F && !byteByCodePoint.has(code) && !seen.has(character)) {
            seen.add(character);
            unsupported.push(character);
          }
        }
      }
      return unsupported;
    }

    function renderPlaceholderReference() {
      const body = document.querySelector("#placeholder-reference-rows");
      body.replaceChildren();
      const groupLabels = {
        header: t("Hlavička"),
        characteristic: t("Charakteristika"),
        result: t("Výsledek")
      };

      for (const group of placeholderGroups) {
        const groupRow = document.createElement("tr");
        groupRow.className = "group-row";
        const groupHeading = document.createElement("th");
        groupHeading.colSpan = 3;
        groupHeading.textContent = group.title;
        groupRow.append(groupHeading);
        body.append(groupRow);

        for (const [key, source] of group.variables) {
          const row = document.createElement("tr");
          const variableCell = document.createElement("td");
          const variableCode = document.createElement("code");
          variableCode.textContent = `{{${key}}}`;
          variableCell.append(variableCode);

          const sourceCell = document.createElement("td");
          sourceCell.textContent = source;

          const kCell = document.createElement("td");
          const token = `{{${key}}}`;
          const fields = [
            ...dfqSettings.filter((setting) => setting.group === "header"),
            ...(dfqTypeSettings && Object.hasOwn(dfqTypeSettings, selectedDfqType)
              ? dfqTypeSettings[selectedDfqType] : [])
          ]
            .filter((setting) => setting.value.includes(token))
            .map((setting) => {
              const count = currentPart()?.characteristics.length || 0;
              let code = setting.code;
              if (code.includes("{i}")) {
                const first = code.replace("{i}", "1");
                const last = code.replace("{i}", String(count));
                code = count > 1 ? t("{0} → {1} až {2}", setting.code, first, last) : first;
              }
              return `${code} (${groupLabels[setting.group]})`;
            });
          kCell.textContent = [...new Set(fields)].join(", ") || t("Nepoužívá se v žádném poli K");

          row.append(variableCell, sourceCell, kCell);
          body.append(row);
        }
      }
    }

