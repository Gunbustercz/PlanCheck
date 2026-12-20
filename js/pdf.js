"use strict";

    function wrapCanvasText(context, text, maxWidth) {
      const source = String(text || "—");
      const tokens = source.split(/(\s+)/).filter(Boolean);
      const lines = [];
      let line = "";
      for (const token of tokens) {
        const candidate = line + token;
        if (line && context.measureText(candidate).width > maxWidth) {
          lines.push(line.trimEnd());
          line = token.trimStart();
        } else {
          line = candidate;
        }
        while (line && context.measureText(line).width > maxWidth) {
          let splitAt = line.length;
          while (splitAt > 1 && context.measureText(line.slice(0, splitAt)).width > maxWidth) {
            splitAt -= 1;
          }
          lines.push(line.slice(0, splitAt));
          line = line.slice(splitAt);
        }
      }
      if (line) {
        lines.push(line);
      }
      return lines;
    }

    function escapeHtmlText(text) {
      return String(text ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    }

    function buildMeasurementPdfHtml(rows, createdAt, header) {
      const dateText = new Intl.DateTimeFormat(PlanCheckI18n.locale, {
        dateStyle: "long",
        timeStyle: "medium"
      }).format(createdAt);
      const details = [
        [t("Označení výrobku"), header.partName],
        [t("Číslo výrobku"), header.articleNumber],
        [t("Číslo výkresu"), header.drawingNumber],
        [t("Revize výkresu"), header.drawingRevision],
        [t("Stav výkresu"), header.drawingStatus],
        [t("Sériové číslo"), header.serialNumber],
        [t("Číslo protokolu"), header.reportNumber],
        [t("Datum vytvoření protokolu"), dateText],
        [t("Obsluha"), header.operator],
        [t("Číslo stroje"), header.machineNumber],
        [t("Označení stroje"), header.machineName],
        [t("Měřicí program"), header.program]
      ];
      const resolveHeader = (text) => (typeof displayPdfHeaderText === "function" ? displayPdfHeaderText(text) : t(text));
      const titleText = resolveHeader(pdfHeaderTitle);
      const subtitleText = pdfHeaderSubtitle ? resolveHeader(pdfHeaderSubtitle) : "";
      const detailHtml = details.map(([label, value]) =>
        `<div class="meta-item"><span class="meta-label">${escapeHtmlText(label)}:</span> <span class="meta-val">${escapeHtmlText(value || "—")}</span></div>`
      ).join("");
      const tableRowsHtml = rows.map((row) => {
        const binary = row.characteristicType === BINARY_CHARACTERISTIC_TYPE;
        const passes = measurementPasses(row, row.rawValue ?? row.value);
        const toleranceText = binary ? "—" : `${row.lowerLimit}–${row.upperLimit} ${row.unit || ""}`.trim();
        const measuredText = binary
          ? (row.value === "0" ? "OK" : row.value === "1" ? "NOK" : "—")
          : (row.value === "—" || row.value === "" ? "—" : `${row.value} ${row.unit || ""}`.trim());
        const resultLabel = passes === null ? "—" : (passes ? "OK" : "NOK");
        const resultClass = passes === null ? "" : (passes ? "cell-ok" : "cell-nok");
        return `<tr>
          <td>${escapeHtmlText(row.number || "—")}</td>
          <td>${escapeHtmlText(row.name || "—")}</td>
          <td>${escapeHtmlText(displayCharacteristicType(row.characteristicType) || "—")}</td>
          <td>${escapeHtmlText(row.class || "—")}</td>
          <td>${escapeHtmlText(toleranceText)}</td>
          <td>${escapeHtmlText(measuredText)}</td>
          <td class="result-cell ${resultClass}">${escapeHtmlText(resultLabel)}</td>
        </tr>`;
      }).join("");
      return `<!doctype html>
<html lang="${escapeHtmlText(PlanCheckI18n.language)}">
<head>
<meta charset="utf-8">
<style>
  @page { size: A4 portrait; margin: 14mm 13mm 15mm 13mm; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: Arial, "Segoe UI", system-ui, sans-serif; color: #17212b; font-size: 9.5pt; line-height: 1.35; }
  .banner { display: flex; align-items: stretch; border: 1.5px solid #aeb8c2; border-radius: 4px; overflow: hidden; margin-bottom: 12px; }
  .brand { display: flex; align-items: center; gap: 10px; padding: 10px 14px; border-right: 1.5px solid #aeb8c2; width: 34%; background: #f8fbff; }
  .brand-mark { width: 42px; height: 42px; border-radius: 12px; background: #dceafb; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
  .brand-name { font-size: 16pt; font-weight: 700; color: #17324d; line-height: 1.1; }
  .brand-sub { font-size: 7.5pt; color: #526170; margin-top: 2px; }
  .banner-title { flex: 1; display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center; padding: 10px 14px; }
  .banner-title h1 { margin: 0; font-size: 15pt; color: #164b78; }
  .banner-title p { margin: 4px 0 0; font-size: 9.5pt; color: #526170; }
  .meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 4px 16px; padding: 10px 12px; border: 1px solid #d8e0e8; border-radius: 4px; background: #fbfcfe; margin-bottom: 14px; }
  .meta-item { font-size: 8.8pt; word-break: break-word; }
  .meta-label { font-weight: 700; color: #2d4356; }
  .meta-val { color: #17212b; }
  table { width: 100%; border-collapse: collapse; table-layout: fixed; }
  thead { display: table-header-group; }
  tr { break-inside: avoid; page-break-inside: avoid; }
  th { background: #245c91; color: #fff; font-weight: 700; text-align: left; padding: 6px 6px; border: 1px solid #5783ac; font-size: 8.5pt; }
  td { padding: 6px 6px; border: 1px solid #d8e0e8; font-size: 8.5pt; vertical-align: top; word-break: break-word; }
  tbody tr:nth-child(even) td { background: #f7f9fc; }
  .result-cell { font-weight: 700; text-align: center; }
  .cell-ok { background: #e8f5ec !important; color: #176b3a; }
  .cell-nok { background: #fbeaea !important; color: #a32121; }
  .footer { margin-top: 12px; font-size: 8pt; color: #526170; display: flex; justify-content: space-between; border-top: 1px solid #d8e0e8; padding-top: 6px; }
</style>
</head>
<body>
  <div class="banner">
    <div class="brand">
      <div class="brand-mark" style="background: transparent; width: 44px; height: 44px;">
        <svg width="44" height="44" viewBox="0 0 256 256">
          <rect x="34" y="28" width="174" height="206" rx="24" fill="#202e3e"/>
          <rect x="34" y="20" width="174" height="204" rx="24" fill="#415a77"/>
          <rect x="44" y="30" width="154" height="184" rx="16" fill="#354b65" stroke="#243447" stroke-width="2"/>
          <path d="M62 82 L68 62 L76 62 L76 82 L82 82 L82 146 L70 146 L62 126 Z" fill="#dce4ee"/>
          <rect x="62" y="88" width="136" height="22" rx="3" fill="#eef3f8"/>
          <path d="M98 82 L104 64 L112 64 L112 82 L128 82 L128 114 L112 114 L106 146 L96 146 L96 114 L92 114 L92 82 Z" fill="#dce4ee"/>
          <circle cx="184" cy="184" r="46" fill="#1b7a4e"/>
          <circle cx="184" cy="179" r="46" fill="#26a269"/>
          <path d="M162 180l15 15 30-32" fill="none" stroke="#ffffff" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </div>
      <div>
        <div class="brand-name">PlanCheck</div>
        <div class="brand-sub">${escapeHtmlText(t("Kontrola měření a kvality"))}</div>
      </div>
    </div>
    <div class="banner-title">
      <h1>${escapeHtmlText(titleText || "PlanCheck")}</h1>
      ${subtitleText ? `<p>${escapeHtmlText(subtitleText)}</p>` : ""}
    </div>
  </div>
  <div class="meta-grid">${detailHtml}</div>
  <table>
    <thead>
      <tr>
        <th style="width: 8%">${escapeHtmlText(t("Číslo"))}</th>
        <th style="width: 21%">${escapeHtmlText(t("Charakteristika"))}</th>
        <th style="width: 17%">${escapeHtmlText(t("Typ charakteristiky"))}</th>
        <th style="width: 8%">${escapeHtmlText(t("Třída"))}</th>
        <th style="width: 17%">${escapeHtmlText(t("Toleranční meze"))}</th>
        <th style="width: 17%">${escapeHtmlText(t("Naměřeno"))}</th>
        <th style="width: 12%">${escapeHtmlText(t("Výsledek"))}</th>
      </tr>
    </thead>
    <tbody>${tableRowsHtml}</tbody>
  </table>
  <div class="footer">
    <span>${escapeHtmlText(t("Protokol vytvořen {0}", dateText))}</span>
    <span>PlanCheck</span>
  </div>
</body>
</html>`;
    }

    function buildSpcReportPdfHtml({ partName, characteristic, limits, metrics, points, chartDataUrl, createdAt }) {
      const dateText = new Intl.DateTimeFormat(PlanCheckI18n.locale, {
        dateStyle: "long",
        timeStyle: "medium"
      }).format(createdAt);
      const binary = characteristic.characteristicType === BINARY_CHARACTERISTIC_TYPE;
      const unit = characteristic.unit || "";
      const fmtNum = (val) => {
        if (val === null || val === undefined || !Number.isFinite(Number(val))) return "—";
        return typeof formatHistoryNumber === "function" ? formatHistoryNumber(val) : String(val);
      };
      const fmtDate = (iso) => (typeof formatHistoryDate === "function" ? formatHistoryDate(iso) : String(iso || "—"));
      const safeMetrics = metrics || { n: points.length, min: null, max: null, average: null, stdDev: null, cp: null, cpk: null };
      const statCards = binary
        ? [
            [t("Měření"), String(points.length)],
            ["OK", String(points.filter((p) => p.ok).length)],
            ["NOK", String(points.filter((p) => !p.ok).length)]
          ]
        : [
            [t("Měření"), String(safeMetrics.n)],
            ["Min", safeMetrics.min !== null ? `${fmtNum(safeMetrics.min)} ${unit}`.trim() : "—"],
            ["Max", safeMetrics.max !== null ? `${fmtNum(safeMetrics.max)} ${unit}`.trim() : "—"],
            [t("Průměr"), safeMetrics.average !== null ? `${fmtNum(safeMetrics.average)} ${unit}`.trim() : "—"],
            ["s", safeMetrics.stdDev !== null ? fmtNum(Number(safeMetrics.stdDev.toFixed(4))) : "—"],
            ["Cp", safeMetrics.cp !== null ? safeMetrics.cp.toFixed(2) : "—"],
            ["Cpk", safeMetrics.cpk !== null ? safeMetrics.cpk.toFixed(2) : "—"]
          ];
      const statsHtml = statCards.map(([label, val]) =>
        `<div class="stat-box"><div class="stat-label">${escapeHtmlText(label)}</div><div class="stat-val">${escapeHtmlText(val)}</div></div>`
      ).join("");
      const limitSummary = binary
        ? "OK / NOK"
        : `${Number.isFinite(limits?.lower) ? fmtNum(limits.lower) : "—"} .. ${Number.isFinite(limits?.upper) ? fmtNum(limits.upper) : "—"} ${unit}`.trim();
      const rowsHtml = points.map((point, index) => {
        const valText = binary ? (point.ok ? "OK" : "NOK") : `${fmtNum(point.value)} ${unit}`.trim();
        return `<tr>
          <td>${index + 1}</td>
          <td>${escapeHtmlText(fmtDate(point.savedAt))}</td>
          <td>${escapeHtmlText(point.serialNumber || "—")}</td>
          <td>${escapeHtmlText(point.operator || "—")}</td>
          <td>${escapeHtmlText(valText)}</td>
          <td class="result-cell ${point.ok ? "cell-ok" : "cell-nok"}">${point.ok ? "OK" : "NOK"}</td>
        </tr>`;
      }).join("");
      return `<!doctype html>
<html lang="${escapeHtmlText(PlanCheckI18n.language)}">
<head>
<meta charset="utf-8">
<style>
  @page { size: A4 portrait; margin: 14mm 13mm 15mm 13mm; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: Arial, "Segoe UI", system-ui, sans-serif; color: #17212b; font-size: 9.5pt; line-height: 1.35; }
  h1 { margin: 0 0 4px; font-size: 15pt; color: #164b78; }
  .sub { margin: 0 0 12px; color: #526170; font-size: 9pt; }
  .meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 4px 16px; padding: 10px 12px; border: 1px solid #d8e0e8; border-radius: 4px; background: #fbfcfe; margin-bottom: 12px; }
  .stats-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(84px, 1fr)); gap: 8px; margin-bottom: 12px; }
  .stat-box { border: 1px solid #c5d5e6; border-radius: 4px; padding: 6px 8px; background: #f4f8fc; text-align: center; }
  .stat-label { font-size: 7.5pt; color: #526170; font-weight: 700; text-transform: uppercase; }
  .stat-val { font-size: 11pt; font-weight: 700; color: #164b78; margin-top: 2px; }
  .chart-wrap { border: 1px solid #d8e0e8; border-radius: 4px; padding: 8px; background: #fff; margin-bottom: 14px; text-align: center; }
  .chart-wrap img { max-width: 100%; height: auto; display: block; margin: 0 auto; }
  table { width: 100%; border-collapse: collapse; }
  thead { display: table-header-group; }
  tr { break-inside: avoid; page-break-inside: avoid; }
  th { background: #245c91; color: #fff; font-weight: 700; text-align: left; padding: 5px 6px; border: 1px solid #5783ac; font-size: 8.5pt; }
  td { padding: 5px 6px; border: 1px solid #d8e0e8; font-size: 8.5pt; }
  tbody tr:nth-child(even) td { background: #f7f9fc; }
  .result-cell { font-weight: 700; text-align: center; }
  .cell-ok { background: #e8f5ec !important; color: #176b3a; }
  .cell-nok { background: #fbeaea !important; color: #a32121; }
  .footer { margin-top: 12px; font-size: 8pt; color: #526170; display: flex; justify-content: space-between; border-top: 1px solid #d8e0e8; padding-top: 6px; }
</style>
</head>
<body>
  <h1>${escapeHtmlText(t("SPC protokol analýzy měření"))}</h1>
  <p class="sub">${escapeHtmlText(t("Protokol vytvořen {0}", dateText))}</p>
  <div class="meta-grid">
    <div><strong>${escapeHtmlText(t("Díl"))}:</strong> ${escapeHtmlText(partName || "—")}</div>
    <div><strong>${escapeHtmlText(t("Charakteristika"))}:</strong> ${escapeHtmlText([characteristic.number, characteristic.name].filter(Boolean).join(" – ") || "—")}</div>
    <div><strong>${escapeHtmlText(t("Typ charakteristiky"))}:</strong> ${escapeHtmlText(displayCharacteristicType(characteristic.characteristicType) || "—")}</div>
    <div><strong>${escapeHtmlText(t("Toleranční meze"))}:</strong> ${escapeHtmlText(limitSummary)}</div>
  </div>
  <div class="stats-grid">${statsHtml}</div>
  ${chartDataUrl ? `<div class="chart-wrap"><img src="${chartDataUrl}" alt="SPC Chart"></div>` : ""}
  <table>
    <thead>
      <tr>
        <th style="width: 7%">#</th>
        <th style="width: 24%">${escapeHtmlText(t("Datum a čas"))}</th>
        <th style="width: 24%">${escapeHtmlText(t("Sériové číslo"))}</th>
        <th style="width: 19%">${escapeHtmlText(t("Obsluha"))}</th>
        <th style="width: 16%">${escapeHtmlText(t("Naměřeno"))}</th>
        <th style="width: 10%">${escapeHtmlText(t("Výsledek"))}</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  <div class="footer">
    <span>PlanCheck</span>
    <span>${escapeHtmlText(dateText)}</span>
  </div>
</body>
</html>`;
    }

    async function createPdf(rows, createdAt, headerOverride = null, previewContainer = null) {
      const header = headerOverride || readHeaderValues();
      if (!previewContainer && typeof window !== "undefined" && window.electronAPI?.renderVectorPdf) {
        try {
          const vectorHtml = buildMeasurementPdfHtml(rows, createdAt, header);
          const bytes = await window.electronAPI.renderVectorPdf(vectorHtml);
          if (bytes && bytes.length > 0) {
            return new Blob([bytes], { type: "application/pdf" });
          }
        } catch (error) {
          console.warn("Vector PDF fallback to canvas:", error);
        }
      }
      const details = [
        [t("Označení výrobku"), header.partName],
        [t("Číslo výrobku"), header.articleNumber],
        [t("Číslo výkresu"), header.drawingNumber],
        [t("Revize výkresu"), header.drawingRevision],
        [t("Stav výkresu"), header.drawingStatus],
        [t("Sériové číslo"), header.serialNumber],
        [t("Číslo protokolu"), header.reportNumber],
        [t("Datum vytvoření protokolu"), new Intl.DateTimeFormat(PlanCheckI18n.locale, {
          dateStyle: "long",
          timeStyle: "medium"
        }).format(createdAt)],
        [t("Obsluha"), header.operator],
        [t("Číslo stroje"), header.machineNumber],
        [t("Označení stroje"), header.machineName],
        [t("Měřicí program"), header.program]
      ];
      const dateText = new Intl.DateTimeFormat(PlanCheckI18n.locale, {
        dateStyle: "long",
        timeStyle: "medium"
      }).format(createdAt);
      const pageWidth = 1240;
      const pageHeight = 1754;
      const renderScale = 2;
      const margin = 80;
      const columns = [80, 200, 185, 90, 175, 180, 170];
      const pageBottom = 1640;
      const pages = [];

      // Logo shodné s novou ikonou aplikace: měřicí plán s posuvkou a zelenou fajfkou.
      const drawBrandLogo = (context, x, y, size) => {
        context.save();
        const s = size / 256;
        context.translate(x, y);
        context.scale(s, s);
        context.fillStyle = "#202e3e";
        context.beginPath();
        context.roundRect(34, 28, 174, 206, 24);
        context.fill();
        context.fillStyle = "#415a77";
        context.beginPath();
        context.roundRect(34, 20, 174, 204, 24);
        context.fill();
        context.fillStyle = "#354b65";
        context.beginPath();
        context.roundRect(44, 30, 154, 184, 16);
        context.fill();
        context.fillStyle = "#dce4ee";
        context.fill(new Path2D("M62 82 L68 62 L76 62 L76 82 L82 82 L82 146 L70 146 L62 126 Z"));
        context.fillStyle = "#eef3f8";
        context.beginPath();
        context.roundRect(62, 88, 136, 22, 3);
        context.fill();
        context.fillStyle = "#dce4ee";
        context.fill(new Path2D("M98 82 L104 64 L112 64 L112 82 L128 82 L128 114 L112 114 L106 146 L96 146 L96 114 L92 114 L92 82 Z"));
        context.fillStyle = "#1b7a4e";
        context.beginPath();
        context.arc(184, 184, 46, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = "#26a269";
        context.beginPath();
        context.arc(184, 179, 46, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = "#ffffff";
        context.lineWidth = 12;
        context.lineCap = "round";
        context.lineJoin = "round";
        context.stroke(new Path2D("M162 180l15 15 30-32"));
        context.restore();
      };

      const drawPageHeader = (context, continuation) => {
        context.fillStyle = "#fff";
        context.fillRect(0, 0, pageWidth, pageHeight);
        context.strokeStyle = "#aeb8c2";
        context.lineWidth = 2;
        context.strokeRect(margin, 65, pageWidth - 2 * margin, 145);
        drawBrandLogo(context, margin + 24, 65 + (145 - 86) / 2, 86);
        const brandTextX = margin + 24 + 86 + 18;
        const brandTextWidth = margin + 365 - 14 - brandTextX;
        context.textAlign = "left";
        context.textBaseline = "top";
        context.fillStyle = "#17324d";
        context.font = "bold 38px Arial, sans-serif";
        context.fillText("PlanCheck", brandTextX, 96, brandTextWidth);
        context.fillStyle = "#61798f";
        context.font = "16px Arial, sans-serif";
        context.fillText(t("Kontrola měření a kvality"), brandTextX, 146, brandTextWidth);
        const dividerX = margin + 365;
        context.beginPath();
        context.moveTo(dividerX, 65);
        context.lineTo(dividerX, 210);
        context.stroke();
        const headerCenterX = dividerX + (pageWidth - margin - dividerX) / 2;
        const headerWidth = pageWidth - margin - dividerX - 36;
        context.textAlign = "center";
        const resolveHeader = (text) => (typeof displayPdfHeaderText === "function" ? displayPdfHeaderText(text) : t(text));
        const resolvedTitle = resolveHeader(pdfHeaderTitle);
        const title = continuation && resolvedTitle ? t("{0} – pokračování", resolvedTitle) : resolvedTitle;
        context.fillStyle = "#164b78";
        context.font = "bold 34px Arial, sans-serif";
        if (title) {
          context.fillText(title, headerCenterX, 100, headerWidth);
        }
        context.fillStyle = "#526170";
        context.font = "22px Arial, sans-serif";
        if (pdfHeaderSubtitle) {
          context.fillText(resolveHeader(pdfHeaderSubtitle), headerCenterX, 151, headerWidth);
        }
        context.textAlign = "left";
      };

      const drawTableHeader = (context, y) => {
        const labels = [t("Číslo"), t("Charakteristika"), t("Typ charakteristiky"), t("Třída"), t("Toleranční meze"), t("Naměřeno"), t("Výsledek")];
        let x = margin;
        context.font = "bold 20px Arial, sans-serif";
        context.textBaseline = "top";
        for (const [index, label] of labels.entries()) {
          context.fillStyle = "#245c91";
          context.fillRect(x, y, columns[index], 64);
          context.strokeStyle = "#5783ac";
          context.strokeRect(x, y, columns[index], 64);
          context.fillStyle = "#fff";
          const lines = wrapCanvasText(context, label, columns[index] - 20);
          lines.forEach((line, lineIndex) => context.fillText(line, x + 10, y + 12 + lineIndex * 24));
          x += columns[index];
        }
        return y + 64;
      };

      const createPage = (continuation = false) => {
        const canvas = document.createElement("canvas");
        canvas.width = pageWidth * renderScale;
        canvas.height = pageHeight * renderScale;
        const context = canvas.getContext("2d");
        if (!context) {
          throw new Error(t("Pro vytvoření PDF se nepodařilo připravit stránku."));
        }
        context.scale(renderScale, renderScale);
        context.imageSmoothingEnabled = true;
        context.imageSmoothingQuality = "high";
        drawPageHeader(context, continuation);
        let y;
        if (!continuation) {
          context.fillStyle = "#164b78";
          context.font = "bold 26px Arial, sans-serif";
          context.fillText(t("Údaje o dílu a měření"), margin, 245);
          const detailsY = 285;
          const cellWidth = (pageWidth - 2 * margin) / 2;
          let cellY = detailsY;
          for (let index = 0; index < details.length; index += 2) {
            context.font = "bold 20px Arial, sans-serif";
            const cellLines = details.slice(index, index + 2).map(([, value]) =>
              wrapCanvasText(context, value, cellWidth - 24).slice(0, 2)
            );
            const cellHeight = 35 + 22 * Math.max(...cellLines.map((lines) => lines.length));
            for (let column = 0; column < 2; column += 1) {
              const [label] = details[index + column];
              const x = margin + column * cellWidth;
              context.fillStyle = "#f7f9fb";
              context.fillRect(x, cellY, cellWidth, cellHeight);
              context.strokeStyle = "#d8e0e8";
              context.strokeRect(x, cellY, cellWidth, cellHeight);
              context.fillStyle = "#526170";
              context.font = "16px Arial, sans-serif";
              context.fillText(label, x + 12, cellY + 6);
              context.fillStyle = "#17212b";
              context.font = "bold 20px Arial, sans-serif";
              cellLines[column].forEach((line, lineIndex) =>
                context.fillText(line, x + 12, cellY + 28 + lineIndex * 22)
              );
            }
            cellY += cellHeight;
          }
          y = cellY + 48;
          context.fillStyle = "#164b78";
          context.font = "bold 26px Arial, sans-serif";
          context.fillText(t("Naměřené hodnoty"), margin, y - 36);
        } else {
          y = 275;
          context.fillStyle = "#164b78";
          context.font = "bold 26px Arial, sans-serif";
          context.fillText(t("Naměřené hodnoty – pokračování"), margin, 235);
        }
        y = drawTableHeader(context, y);
        const page = { canvas, context, y };
        pages.push(page);
        return page;
      };

      let page = createPage();
      const rowData = rows.map((row) => {
        const passes = measurementPasses(row, row.rawValue ?? row.value);
        const binary = row.characteristicType === BINARY_CHARACTERISTIC_TYPE;
        const valueDisplay = binary
          ? (passes === null ? "—" : passes ? "OK" : "NOK")
          : (row.value === "—" || row.value === "" ? "—" : `${row.value} ${row.unit}`);
        return {
          values: [
            row.number,
            row.name,
            displayCharacteristicType(row.characteristicType),
            row.class,
            binary ? "—" : `${row.lowerLimit}–${row.upperLimit} ${row.unit}`,
            valueDisplay,
            passes === null ? "—" : passes ? "OK" : "NOK"
          ],
          passes
        };
      });
      for (const [rowIndex, { values, passes }] of rowData.entries()) {
        page.context.font = "18px Arial, sans-serif";
        const wrappedCells = values.map((value, index) =>
          wrapCanvasText(page.context, value, columns[index] - 20)
        );
        const lineCount = Math.max(...wrappedCells.map((lines) => lines.length));
        const rowHeight = Math.max(54, lineCount * 24 + 18);
        const availableHeight = pageBottom - page.y;
        const continuationCapacity = pageBottom - (265 + 64);
        if (page.y + rowHeight > pageBottom && (rowHeight <= continuationCapacity || availableHeight < 54)) {
          page = createPage(true);
          page.context.font = "18px Arial, sans-serif";
        }
        let lineOffset = 0;
        while (lineOffset < lineCount) {
          const capacity = Math.floor((pageBottom - page.y - 18) / 24);
          if (capacity < 1 || pageBottom - page.y < 54) {
            page = createPage(true);
            continue;
          }
          const segmentLines = Math.min(capacity, lineCount - lineOffset);
          const segmentHeight = Math.max(54, segmentLines * 24 + 18);
          let x = margin;
          for (const [index, lines] of wrappedCells.entries()) {
            page.context.fillStyle = index === 6 && passes !== null
              ? (passes ? "#e8f5ec" : "#fbeaea")
              : (rowIndex % 2 ? "#f7f9fc" : "#fff");
            page.context.fillRect(x, page.y, columns[index], segmentHeight);
            page.context.strokeStyle = "#d8e0e8";
            page.context.strokeRect(x, page.y, columns[index], segmentHeight);
            page.context.fillStyle = index === 6 && passes !== null ? (passes ? "#176b3a" : "#a32121") : "#17212b";
            page.context.font = index === 6 ? "bold 18px Arial, sans-serif" : "18px Arial, sans-serif";
            lines.slice(lineOffset, lineOffset + segmentLines).forEach((line, lineIndex) =>
              page.context.fillText(line, x + 10, page.y + 10 + lineIndex * 24, columns[index] - 20)
            );
            x += columns[index];
          }
          page.y += segmentHeight;
          lineOffset += segmentLines;
        }
      }

      for (const [index, item] of pages.entries()) {
        item.context.fillStyle = "#526170";
        item.context.font = "16px Arial, sans-serif";
        item.context.fillText(t("Protokol vytvořen {0}", dateText), margin, 1680);
        item.context.textAlign = "right";
        item.context.fillText(t("Stránka {0} z {1}", index + 1, pages.length), pageWidth - margin, 1680);
        item.context.textAlign = "left";
      }

      const pageImages = await Promise.all(pages.map(async ({ canvas }) => {
        const image = await new Promise((resolve, reject) => {
          canvas.toBlob((blob) => {
            if (blob) {
              resolve(blob);
            } else {
              reject(new Error(t("Stránku protokolu se nepodařilo převést do PDF.")));
            }
          }, "image/jpeg", 0.9);
        });
        return { blob: image, bytes: new Uint8Array(await image.arrayBuffer()) };
      }));
      if (previewContainer) {
        displayPdfPreview(previewContainer, pageImages.map(({ blob }) => blob));
      }
      return createPdfBlob(pageImages.map(({ bytes }) => bytes), pageWidth * renderScale, pageHeight * renderScale);
    }

    function displayPdfPreview(container, pageBlobs) {
      for (const url of pdfPreviewUrls.get(container) || []) {
        URL.revokeObjectURL(url);
      }
      const images = pageBlobs.map((blob, index) => {
        const image = document.createElement("img");
        image.className = "pdf-preview-page";
        image.alt = t("Stránka {0} z {1}", index + 1, pageBlobs.length);
        image.src = URL.createObjectURL(blob);
        return image;
      });
      pdfPreviewUrls.set(container, images.map((image) => image.src));
      container.replaceChildren(...images);
    }

    function clearPdfPreview(container) {
      for (const url of pdfPreviewUrls.get(container) || []) {
        URL.revokeObjectURL(url);
      }
      pdfPreviewUrls.delete(container);
      container.replaceChildren();
    }

    function createPdfBlob(images, imageWidth, imageHeight) {
      const encoder = new TextEncoder();
      const chunks = [];
      const offsets = [0];
      let byteLength = 0;
      const append = (bytes) => {
        chunks.push(bytes);
        byteLength += bytes.length;
      };
      const appendText = (text) => append(encoder.encode(text));
      const appendObject = (number, parts) => {
        offsets[number] = byteLength;
        appendText(`${number} 0 obj\n`);
        for (const part of parts) {
          if (typeof part === "string") {
            appendText(part);
          } else {
            append(part);
          }
        }
        appendText("\nendobj\n");
      };
      appendText("%PDF-1.4\n% report\n");
      appendObject(1, ["<< /Type /Catalog /Pages 2 0 R >>"]);
      const pageReferences = images.map((_image, index) => `${3 + index * 3} 0 R`).join(" ");
      appendObject(2, [`<< /Type /Pages /Kids [${pageReferences}] /Count ${images.length} >>`]);
      images.forEach((image, index) => {
        const pageObject = 3 + index * 3;
        const imageObject = pageObject + 1;
        const contentObject = pageObject + 2;
        appendObject(pageObject, [
          `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 ${imageObject} 0 R >> >> /Contents ${contentObject} 0 R >>`
        ]);
        appendObject(imageObject, [
          `<< /Type /XObject /Subtype /Image /Width ${imageWidth} /Height ${imageHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.length} >>\nstream\n`,
          image,
          "\nendstream"
        ]);
        const stream = encoder.encode("q\n595.28 0 0 841.89 0 0 cm\n/Im0 Do\nQ");
        appendObject(contentObject, [
          `<< /Length ${stream.length} >>\nstream\n`,
          stream,
          "\nendstream"
        ]);
      });
      const xrefOffset = byteLength;
      appendText(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
      for (let index = 1; index < offsets.length; index += 1) {
        appendText(`${String(offsets[index]).padStart(10, "0")} 00000 n \n`);
      }
      appendText(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`);
      return new Blob(chunks, { type: "application/pdf" });
    }

    function readHeaderValues() {
      const part = currentPart();
      if (!part) {
        throw new Error(t("Nejprve založte díl v Nastavení."));
      }
      const values = {
        ...part.header,
        partName: part.header.partName || part.name,
        variantName: part.name,
        operator: safeLine(form.elements.operator.value, t("Obsluha")),
        serialNumber: safeLine(form.elements.serialNumber.value, t("Sériové číslo"))
      };
      for (const field of form.elements) {
        if (field.name && Object.hasOwn(values, field.name)) {
          values[field.name] = safeLine(field.value, field.labels?.[0]?.textContent || field.name);
        }
      }
      if (!values.serialNumber) {
        throw new Error(t("Vyplňte sériové číslo."));
      }
      return values;
    }

    function readPdfPreviewData() {
      const part = currentPart();
      if (!part) {
        throw new Error(t("Nejprve založte díl v Nastavení."));
      }
      const header = {
        ...part.header,
        partName: part.header.partName || part.name,
        variantName: part.name,
        operator: form.elements.operator.value.trim() || "—",
        serialNumber: form.elements.serialNumber.value.trim() || "—"
      };
      const rows = part.characteristics.map((definition, offset) => {
        const index = offset + 1;
        const rawValue = (form.elements[`value-${index}`]?.value ?? "").trim().replace(",", ".");
        if (definition.characteristicType === BINARY_CHARACTERISTIC_TYPE) {
          return { ...definition, index, tolerance: "", value: rawValue === "0" || rawValue === "1" ? rawValue : "—", rawValue };
        }
        const parsed = Number(rawValue);
        const validValue = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(rawValue) &&
          Number.isFinite(parsed) && Math.abs(parsed) < 1e15;
        return {
          ...definition,
          index,
          tolerance: `${definition.lowerLimit}–${definition.upperLimit}`,
          value: validValue ? formatDfqDecimal(rawValue) : "—",
          rawValue: validValue ? rawValue : "—"
        };
      });
      return { header, rows };
    }

    let pdfPreviewRequestId = 0;
    let mainPdfPreviewRequestId = 0;

    async function refreshPdfPreview() {
      const requestId = ++pdfPreviewRequestId;
      const previewPages = document.querySelector("#pdf-preview-pages");
      const previewStatus = document.querySelector("#pdf-preview-status");
      previewStatus.className = "hint";
      previewStatus.textContent = t("Náhled se aktualizuje...");
      try {
        const { header, rows } = readPdfPreviewData();
        await createPdf(rows, new Date(), header, previewPages);
        if (requestId !== pdfPreviewRequestId) {
          return;
        }
        previewStatus.className = "hint success";
        previewStatus.textContent = t("Náhled odpovídá aktuálním údajům měření.");
      } catch (error) {
        if (requestId !== pdfPreviewRequestId) {
          return;
        }
        previewStatus.className = "hint error";
        previewStatus.textContent = t("Náhled se nepodařilo vytvořit: {0}", error.message);
      }
    }

    function schedulePdfPreviewRefresh() {
      window.clearTimeout(pdfPreviewRefreshTimer);
      pdfPreviewRefreshTimer = window.setTimeout(() => {
        if (!document.querySelector("#pdf-panel").hidden) {
          refreshPdfPreview();
        }
        if (!document.querySelector("#pdf-preview-modal").hidden) {
          refreshMainPdfPreview();
        }
      }, 250);
    }

    async function refreshMainPdfPreview() {
      const requestId = ++mainPdfPreviewRequestId;
      const previewPages = document.querySelector("#main-pdf-preview-pages");
      const previewStatus = document.querySelector("#main-pdf-preview-status");
      previewStatus.className = "hint";
      previewStatus.textContent = t("Náhled se aktualizuje...");
      try {
        const { header, rows } = readPdfPreviewData();
        await createPdf(rows, new Date(), header, previewPages);
        if (requestId !== mainPdfPreviewRequestId) {
          return;
        }
        previewStatus.className = "hint success";
        previewStatus.textContent = t("Náhled odpovídá aktuálním údajům měření.");
      } catch (error) {
        if (requestId !== mainPdfPreviewRequestId) {
          return;
        }
        previewStatus.className = "hint error";
        previewStatus.textContent = t("Náhled se nepodařilo vytvořit: {0}", error.message);
      }
    }

