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

    function resolveSpcCapabilityStatus(metrics, targetCpk, okCount, totalCount, limits = null) {
      const roundCap = (val) => {
        if (val === null || val === undefined || !Number.isFinite(Number(val))) return null;
        return Number(Number(val).toFixed(2));
      };
      const fmtCap = (val) => {
        const rounded = roundCap(val);
        if (rounded === null) return "—";
        return typeof formatHistoryNumber === "function" ? formatHistoryNumber(rounded) : String(rounded);
      };
      const capTone = (val) => {
        const rounded = roundCap(val);
        if (rounded === null) return "";
        return rounded >= targetCpk ? "ok" : (rounded >= 1.0 ? "warn" : "nok");
      };
      if (metrics && metrics.n >= 2 && metrics.stdDev === 0) {
        const hasLower = Number.isFinite(limits?.lower);
        const hasUpper = Number.isFinite(limits?.upper);
        const twoSided = hasLower && hasUpper && limits.upper > limits.lower;
        const allPass = totalCount > 0 && okCount === totalCount;
        const onBoundary = Number.isFinite(metrics.average) &&
          ((hasLower && metrics.average <= limits.lower) || (hasUpper && metrics.average >= limits.upper));
        if (!allPass || onBoundary) {
          return {
            label: allPass ? t("Bez rozptylu") : t("Nezpůsobilý"),
            tone: "nok",
            cpkDisplay: "0",
            cpDisplay: "—",
            cpkTone: "nok",
            cpTone: "nok"
          };
        }
        return {
          label: t("Bez rozptylu"),
          tone: "ok",
          cpkDisplay: "∞",
          cpDisplay: twoSided ? "∞" : "—",
          cpkTone: "ok",
          cpTone: twoSided ? "ok" : ""
        };
      }
      if (!metrics || metrics.cpk === null || metrics.cpk === undefined) {
        return {
          label: t("Málo dat"),
          tone: "",
          cpkDisplay: "—",
          cpDisplay: fmtCap(metrics?.cp),
          cpkTone: "",
          cpTone: capTone(metrics?.cp)
        };
      }
      const roundedCpk = roundCap(metrics.cpk);
      return {
        label: roundedCpk >= targetCpk
          ? t("Způsobilý")
          : (roundedCpk >= 1.0 ? t("Hraniční") : t("Nezpůsobilý")),
        tone: capTone(metrics.cpk),
        cpkDisplay: fmtCap(metrics.cpk),
        cpDisplay: fmtCap(metrics.cp),
        cpkTone: capTone(metrics.cpk),
        cpTone: capTone(metrics.cp)
      };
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
        [t("Datum vytvoření protokolu"), dateText],
        [t("Obsluha"), header.operator],
        [t("Číslo stroje"), header.machineNumber],
        [t("Označení stroje"), header.machineName]
      ];
      const resolveHeader = (text) => (typeof displayPdfHeaderText === "function" ? displayPdfHeaderText(text) : t(text));
      const titleText = resolveHeader(pdfHeaderTitle);
      const subtitleText = pdfHeaderSubtitle ? resolveHeader(pdfHeaderSubtitle) : "";
      const evaluated = rows.map((row) => measurementPasses(row, row.rawValue ?? row.value)).filter((result) => result !== null);
      const overallPass = evaluated.length > 0 ? evaluated.every(Boolean) : null;
      const verdictHtml = overallPass === null
        ? ""
        : `<div class="banner-verdict ${overallPass ? "is-ok" : "is-nok"}">
            <span>${escapeHtmlText(t("Celkový výsledek"))}</span>
            <strong>${overallPass ? "OK" : "NOK"}</strong>
          </div>`;
      const detailHtml = details.map(([label, value]) =>
        `<div class="meta-item"><span class="meta-label">${escapeHtmlText(label)}:</span> <span class="meta-val">${escapeHtmlText(value || "—")}</span></div>`
      ).join("");
      const fmtDec = (val) => (typeof formatLocalizedDecimal === "function" ? formatLocalizedDecimal(val) : String(val ?? "—"));
      const tableRowsHtml = rows.map((row) => {
        const binary = row.characteristicType === BINARY_CHARACTERISTIC_TYPE;
        const passes = measurementPasses(row, row.rawValue ?? row.value);
        const toleranceText = binary
          ? "—"
          : (typeof formatToleranceDisplay === "function" ? formatToleranceDisplay(row, true) : `${row.lowerLimit}–${row.upperLimit} ${row.unit || ""}`.trim());
        const nominalText = binary || String(row.nominalValue ?? "").trim() === ""
          ? "—"
          : `${fmtDec(row.nominalValue)}${row.unit ? ` ${row.unit}` : ""}`;
        const measuredText = binary
          ? (row.value === "0" ? "OK" : row.value === "1" ? "NOK" : "—")
          : (row.value === "—" || row.value === "" ? "—" : `${fmtDec(row.value)}${row.unit ? ` ${row.unit}` : ""}`);
        const resultLabel = passes === null ? "—" : (passes ? "OK" : "NOK");
        const resultClass = passes === null ? "" : (passes ? "cell-ok" : "cell-nok");
        const nameHtml = row.measuredQuantity
          ? `${escapeHtmlText(row.name || "—")}<div class="sub-qty">${escapeHtmlText(row.measuredQuantity)}</div>`
          : escapeHtmlText(row.name || "—");
        return `<tr>
          <td>${escapeHtmlText(row.number || "—")}</td>
          <td>${nameHtml}</td>
          <td>${escapeHtmlText(displayCharacteristicType(row.characteristicType) || "—")}</td>
          <td>${escapeHtmlText(row.class || "—")}</td>
          <td class="mono-val">${escapeHtmlText(nominalText)}</td>
          <td class="mono-val">${escapeHtmlText(toleranceText)}</td>
          <td class="mono-val">${escapeHtmlText(measuredText)}</td>
          <td class="result-cell ${resultClass}">${escapeHtmlText(resultLabel)}</td>
        </tr>`;
      }).join("");
      return `<!doctype html>
<html lang="${escapeHtmlText(PlanCheckI18n.language)}">
<head>
<meta charset="utf-8">
<style>
  @page {
    size: A4 portrait;
    margin: 14mm 12mm 16mm 12mm;
    @bottom-right {
      content: counter(page) " / " counter(pages);
      font-family: "Segoe UI", "DejaVu Sans", system-ui, Arial, sans-serif;
      font-size: 7.5pt;
      color: #64748b;
    }
  }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: Arial, "Segoe UI", system-ui, sans-serif; color: #17212b; font-size: 9pt; line-height: 1.35; }
  .banner { display: flex; align-items: stretch; border: 1.5px solid #aeb8c2; border-radius: 4px; overflow: hidden; margin-bottom: 12px; }
  .brand { display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-right: 1.5px solid #aeb8c2; width: 32%; background: #f8fbff; }
  .brand-mark { width: 42px; height: 42px; border-radius: 12px; background: transparent; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
  .brand-name { font-size: 15pt; font-weight: 700; color: #17324d; line-height: 1.1; }
  .brand-sub { font-size: 7.4pt; color: #526170; margin-top: 2px; }
  .banner-title { flex: 1; display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center; padding: 10px 12px; }
  .banner-title h1 { margin: 0; font-size: 14.5pt; color: #164b78; }
  .banner-title p { margin: 4px 0 0; font-size: 9pt; color: #526170; }
  .banner-verdict { width: 17%; display: flex; flex-direction: column; justify-content: center; align-items: center; padding: 8px 10px; border-left: 1.5px solid #aeb8c2; text-align: center; }
  .banner-verdict span { font-size: 6.8pt; text-transform: uppercase; letter-spacing: 0.04em; font-weight: 700; opacity: 0.85; }
  .banner-verdict strong { font-size: 15pt; font-weight: 800; line-height: 1.1; margin-top: 2px; }
  .banner-verdict.is-ok { background: #e8f5ec; color: #146534; }
  .banner-verdict.is-nok { background: #fbeaea; color: #a32121; }
  .section-heading { font-size: 10pt; font-weight: 700; color: #164b78; margin: 0 0 6px; }
  .meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 4px 16px; padding: 9px 12px; border: 1px solid #d8e0e8; border-radius: 4px; background: #fbfcfe; margin-bottom: 13px; }
  .meta-item { font-size: 8.6pt; word-break: break-word; }
  .meta-label { font-weight: 700; color: #2d4356; }
  .meta-val { color: #17212b; }
  table { width: 100%; border-collapse: collapse; table-layout: fixed; }
  thead { display: table-header-group; }
  tr { break-inside: avoid; page-break-inside: avoid; }
  th { background: #245c91; color: #fff; font-weight: 700; text-align: left; padding: 5.5px 5px; border: 1px solid #5783ac; font-size: 8pt; }
  td { padding: 5.5px 5px; border: 1px solid #d8e0e8; font-size: 8.2pt; vertical-align: top; word-break: break-word; }
  tbody tr:nth-child(even) td { background: #f7f9fc; }
  .sub-qty { font-size: 7.2pt; color: #526170; margin-top: 2px; }
  .mono-val { font-variant-numeric: tabular-nums; }
  .result-cell { font-weight: 700; text-align: center; }
  .cell-ok { background: #e8f5ec !important; color: #176b3a; }
  .cell-nok { background: #fbeaea !important; color: #a32121; }
  .footer { margin-top: 12px; font-size: 7.8pt; color: #526170; display: flex; justify-content: space-between; border-top: 1px solid #d8e0e8; padding-top: 6px; }
</style>
</head>
<body>
  <div class="banner">
    <div class="brand">
      <div class="brand-mark">
        <svg width="42" height="42" viewBox="0 0 256 256">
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
    ${verdictHtml}
  </div>
  <h2 class="section-heading">${escapeHtmlText(t("Údaje o dílu a měření"))}</h2>
  <div class="meta-grid">${detailHtml}</div>
  <h2 class="section-heading">${escapeHtmlText(t("Naměřené hodnoty"))}</h2>
  <table>
    <thead>
      <tr>
        <th style="width: 7%">${escapeHtmlText(t("Číslo"))}</th>
        <th style="width: 20%">${escapeHtmlText(t("Charakteristika"))}</th>
        <th style="width: 15%">${escapeHtmlText(t("Typ charakteristiky"))}</th>
        <th style="width: 7%">${escapeHtmlText(t("Třída"))}</th>
        <th style="width: 11%">${escapeHtmlText(t("Nominál"))}</th>
        <th style="width: 16%">${escapeHtmlText(t("Toleranční meze"))}</th>
        <th style="width: 14%">${escapeHtmlText(t("Naměřeno"))}</th>
        <th style="width: 10%">${escapeHtmlText(t("Výsledek"))}</th>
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

    const SPC_PDF_LOGO_SVG = `<svg class="topbar-logo" width="42" height="42" viewBox="0 0 256 256">
        <rect x="34" y="28" width="174" height="206" rx="24" fill="#202e3e"/>
        <rect x="34" y="20" width="174" height="204" rx="24" fill="#415a77"/>
        <rect x="44" y="30" width="154" height="184" rx="16" fill="#354b65" stroke="#243447" stroke-width="2"/>
        <path d="M62 82 L68 62 L76 62 L76 82 L82 82 L82 146 L70 146 L62 126 Z" fill="#dce4ee"/>
        <rect x="62" y="88" width="136" height="22" rx="3" fill="#eef3f8"/>
        <path d="M98 82 L104 64 L112 64 L112 82 L128 82 L128 114 L112 114 L106 146 L96 146 L96 114 L92 114 L92 82 Z" fill="#dce4ee"/>
        <circle cx="184" cy="184" r="46" fill="#1b7a4e"/>
        <circle cx="184" cy="179" r="46" fill="#26a269"/>
        <path d="M162 180l15 15 30-32" fill="none" stroke="#ffffff" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>`;

    const SPC_PDF_STYLES = `
  @page {
    size: A4 portrait;
    margin: 11mm 11mm 14mm 11mm;
    @bottom-right {
      content: counter(page) " / " counter(pages);
      font-family: "Segoe UI", "DejaVu Sans", system-ui, Arial, sans-serif;
      font-size: 7.5pt;
      color: #64748b;
    }
  }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: "Segoe UI", Arial, system-ui, sans-serif; color: #17202b; background: #ffffff; font-size: 8.6pt; line-height: 1.35; }
  .spc-page-break { page-break-before: always; break-before: page; }
  .topbar { background: #1c2735; color: #f1f5f9; padding: 12px 16px; border-radius: 8px; display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 10px; border-bottom: 3px solid #0f766e; }
  .topbar-left { display: flex; align-items: center; gap: 12px; }
  .topbar-logo { width: 42px; height: 42px; flex-shrink: 0; display: block; }
  .topbar-brand { font-size: 13pt; font-weight: 800; letter-spacing: -0.02em; }
  .topbar-sub { font-size: 8pt; color: #9eb0c4; margin-top: 2px; }
  .topbar-right { text-align: right; flex-shrink: 0; }
  .topbar-app { font-size: 10pt; font-weight: 800; color: #5eead4; }
  .topbar-date { font-size: 7.6pt; color: #cbd5e1; margin-top: 2px; }
  .meta-bar { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; padding: 8px 12px; border: 1px solid #d8e0e8; border-radius: 7px; background: #f4f6f9; margin-bottom: 10px; }
  .meta-item span { display: block; font-size: 6.8pt; text-transform: uppercase; letter-spacing: 0.04em; color: #64748b; font-weight: 700; }
  .meta-item strong { display: block; font-size: 8.6pt; color: #17202b; margin-top: 1px; }
  .dashboard { display: grid; grid-template-columns: 1.78fr 1fr; gap: 10px; align-items: stretch; margin-bottom: 12px; }
  .chart-card { border: 1px solid #d8e0e8; border-radius: 8px; overflow: hidden; background: #ffffff; display: flex; flex-direction: column; }
  .chart-head { background: #ffffff; border-bottom: 1px solid #e2e8f0; padding: 8px 11px; display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; }
  .chart-title { font-size: 9.2pt; font-weight: 700; color: #17202b; }
  .chart-sub { font-size: 7.4pt; color: #64748b; }
  .legend { display: flex; gap: 8px; flex-wrap: wrap; font-size: 7pt; color: #475569; font-weight: 600; }
  .leg { display: inline-flex; align-items: center; gap: 4px; }
  .leg::before { content: ""; display: inline-block; width: 11px; height: 0; border-top: 2px solid #0f766e; }
  .leg-limit::before { border-top: 1.8px dashed #be123c; }
  .leg-mean::before { border-top: 1.8px dotted #b45309; }
  .leg-nom::before { border-top: 1.8px dashed #64748b; }
  .leg-ok::before { width: 7px; height: 7px; border: 0; border-radius: 50%; background: #15803d; }
  .leg-nok::before { width: 7px; height: 7px; border: 0; border-radius: 50%; background: #be123c; }
  .chart-body { flex: 1; display: flex; align-items: center; justify-content: center; padding: 10px; background: #ffffff; }
  .chart-body img { width: 100%; height: auto; display: block; margin: 0 auto; }
  .sidebar { display: grid; gap: 8px; }
  .side-card { border: 1px solid #d8e0e8; border-radius: 8px; padding: 9px 11px; background: #f8fafc; }
  .card-head { display: flex; justify-content: space-between; align-items: center; gap: 6px; margin-bottom: 7px; }
  .card-title { font-size: 7pt; font-weight: 800; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b; }
  .pill { padding: 1.5px 7px; border-radius: 999px; font-size: 7pt; font-weight: 700; background: #e5eaf0; color: #475569; white-space: nowrap; }
  .pill.is-ok { background: #ecfdf3; color: #146534; border: 1px solid #86efac; }
  .pill.is-warn { background: #fffbeb; color: #92400e; border: 1px solid #fcd34d; }
  .pill.is-nok { background: #fff1f2; color: #9f1239; border: 1px solid #fda4af; }
  .cap-pair { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-bottom: 8px; }
  .cap-box { border: 1px solid #d8e0e8; border-radius: 6px; padding: 6px 8px; background: #ffffff; }
  .cap-box span { display: block; font-size: 7pt; font-weight: 700; color: #64748b; }
  .cap-box strong { display: block; font-family: Consolas, monospace; font-size: 12pt; font-weight: 800; color: #17202b; margin-top: 1px; }
  .cap-box.is-ok { background: #ecfdf3; border-color: #86efac; }
  .cap-box.is-ok strong { color: #146534; }
  .cap-box.is-warn { background: #fffbeb; border-color: #fcd34d; }
  .cap-box.is-warn strong { color: #92400e; }
  .cap-box.is-nok { background: #fff1f2; border-color: #fda4af; }
  .cap-box.is-nok strong { color: #9f1239; }
  .pass-block { display: grid; gap: 4px; }
  .pass-top { display: flex; justify-content: space-between; font-size: 7.8pt; color: #475569; }
  .pass-top strong { color: #17202b; }
  .ratio-track { height: 5px; border-radius: 999px; background: #ffe4e6; overflow: hidden; }
  .ratio-fill { height: 100%; background: #15803d; border-radius: 999px; }
  .kv-row { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; padding: 4px 0; border-bottom: 1px solid #e2e8f0; font-size: 7.9pt; }
  .kv-row:last-child { border-bottom: 0; padding-bottom: 0; }
  .kv-row span { color: #475569; }
  .kv-row strong { font-family: Consolas, monospace; color: #17202b; font-weight: 700; text-align: right; }
  table { width: 100%; border-collapse: collapse; border: 1px solid #d8e0e8; border-radius: 6px; overflow: hidden; }
  thead { display: table-header-group; }
  tr { break-inside: avoid; page-break-inside: avoid; }
  th { background: #1c2735; color: #f8fafc; font-weight: 700; text-align: left; padding: 5.5px 7px; font-size: 7.4pt; text-transform: uppercase; letter-spacing: 0.03em; }
  td { padding: 4.5px 7px; border-bottom: 1px solid #e2e8f0; font-size: 7.9pt; }
  tbody tr:nth-child(even) td { background: #f8fafc; }
  tbody tr.row-nok td { background: #fff1f2; }
  .num-col { color: #64748b; width: 6%; }
  .mono-col { font-family: Consolas, monospace; font-weight: 600; }
  .result-col { text-align: center; width: 10%; }
  .res-badge { display: inline-block; min-width: 38px; padding: 1.5px 7px; border-radius: 999px; font-size: 7.2pt; font-weight: 800; text-align: center; }
  .res-badge.ok { background: #ecfdf3; color: #146534; border: 1px solid #86efac; }
  .res-badge.nok { background: #be123c; color: #ffffff; }
  .summary-empty { padding: 16px; border: 1px dashed #cbd5e1; border-radius: 8px; text-align: center; color: #64748b; font-size: 8.6pt; margin-bottom: 10px; }
  .footer { margin-top: 10px; font-size: 7.4pt; color: #64748b; display: flex; justify-content: space-between; border-top: 1px solid #e2e8f0; padding-top: 6px; }
`;

    function renderSpcCharacteristicSectionInner({ partName, characteristic, limits, metrics, points, chartDataUrl, dateText, cpkTarget }) {
      const binary = characteristic.characteristicType === BINARY_CHARACTERISTIC_TYPE;
      const unit = characteristic.unit || "";
      const unitSuffix = unit ? ` ${unit}` : "";
      const fmtNum = (val) => {
        if (val === null || val === undefined || !Number.isFinite(Number(val))) return "—";
        return typeof formatHistoryNumber === "function" ? formatHistoryNumber(val) : String(val);
      };
      const fmtDate = (iso) => (typeof formatHistoryDate === "function" ? formatHistoryDate(iso) : String(iso || "—"));
      const safeMetrics = metrics || { n: points.length, min: null, max: null, average: null, stdDev: null, cp: null, cpk: null, pp: null, ppk: null };
      const targetCpk = Number(cpkTarget || (typeof normalizeCpkTarget === "function" ? normalizeCpkTarget(characteristic.cpkTarget) : characteristic.cpkTarget) || 1.33);
      const okCount = points.filter((p) => p.ok).length;
      const nokCount = points.length - okCount;
      const pct = points.length > 0 ? Math.round((okCount / points.length) * 100) : 0;
      const capState = binary
        ? { label: points.length ? `${pct} % OK` : "—", tone: nokCount === 0 && points.length > 0 ? "ok" : (nokCount > 0 ? "nok" : "") }
        : resolveSpcCapabilityStatus(safeMetrics, targetCpk, okCount, points.length, limits);

      const limitSummary = binary
        ? "OK / NOK"
        : (typeof formatToleranceDisplay === "function"
          ? formatToleranceDisplay(characteristic, true)
          : `${Number.isFinite(limits?.lower) ? fmtNum(limits.lower) : "—"} – ${Number.isFinite(limits?.upper) ? fmtNum(limits.upper) : "—"}${unitSuffix}`);

      const rangeVal = (safeMetrics.max !== null && safeMetrics.min !== null) ? safeMetrics.max - safeMetrics.min : null;
      const kvRows = binary
        ? [
            [t("Počet měření"), String(points.length)],
            ["OK", String(okCount)],
            ["NOK", String(nokCount)]
          ]
        : [
            [t("Počet měření"), String(safeMetrics.n)],
            [t("Cílové Cpk"), `≥ ${fmtNum(targetCpk)}`],
            [t("Průměr (X̄)"), safeMetrics.average !== null ? `${fmtNum(Number(safeMetrics.average.toFixed(4)))}${unitSuffix}` : "—"],
            [t("Sm. odchylka (s)"), safeMetrics.stdDev !== null ? fmtNum(Number(safeMetrics.stdDev.toFixed(4))) : "—"],
            [t("Pp / Ppk"), safeMetrics.ppk !== null && safeMetrics.ppk !== undefined ? `${safeMetrics.pp !== null && safeMetrics.pp !== undefined ? fmtNum(Number(safeMetrics.pp.toFixed(2))) : "—"} / ${fmtNum(Number(safeMetrics.ppk.toFixed(2)))}` : "—"],
            [t("Minimum"), safeMetrics.min !== null ? `${fmtNum(safeMetrics.min)}${unitSuffix}` : "—"],
            [t("Maximum"), safeMetrics.max !== null ? `${fmtNum(safeMetrics.max)}${unitSuffix}` : "—"],
            [t("Rozpětí (R)"), rangeVal !== null ? `${fmtNum(Number(rangeVal.toFixed(4)))}${unitSuffix}` : "—"],
            [t("Toleranční meze"), limitSummary]
          ];
      const kvHtml = kvRows.map(([k, v]) =>
        `<div class="kv-row"><span>${escapeHtmlText(k)}</span><strong>${escapeHtmlText(v)}</strong></div>`
      ).join("");

      const capCardHtml = binary
        ? `<div class="side-card">
            <div class="card-head">
              <span class="card-title">${escapeHtmlText(t("Výsledek"))}</span>
              <span class="pill ${capState.tone ? `is-${capState.tone}` : ""}">${escapeHtmlText(capState.label)}</span>
            </div>
            <div class="pass-block">
              <div class="pass-top"><span>${escapeHtmlText(t("Vyhovuje"))}</span><strong>${okCount} / ${points.length} (${pct} %)</strong></div>
              <div class="ratio-track"><div class="ratio-fill" style="width:${pct}%"></div></div>
            </div>
          </div>`
        : `<div class="side-card">
            <div class="card-head">
              <span class="card-title">${escapeHtmlText(t("Způsobilost procesu"))}</span>
              <span class="pill ${capState.tone ? `is-${capState.tone}` : ""}">${escapeHtmlText(capState.label)}</span>
            </div>
            <div class="cap-pair">
              <div class="cap-box ${capState.cpkTone ? `is-${capState.cpkTone}` : ""}">
                <span>Cpk</span>
                <strong>${escapeHtmlText(capState.cpkDisplay)}</strong>
              </div>
              <div class="cap-box ${capState.cpTone ? `is-${capState.cpTone}` : ""}">
                <span>Cp</span>
                <strong>${escapeHtmlText(capState.cpDisplay)}</strong>
              </div>
            </div>
            <div class="pass-block">
              <div class="pass-top"><span>${escapeHtmlText(t("Vyhovuje"))}</span><strong>${okCount} / ${safeMetrics.n} (${pct} %)</strong></div>
              <div class="ratio-track"><div class="ratio-fill" style="width:${pct}%"></div></div>
            </div>
          </div>`;

      const legendHtml = binary
        ? `<span class="leg leg-line">${escapeHtmlText(t("Naměřeno"))}</span><span class="leg leg-ok">OK</span><span class="leg leg-nok">NOK</span>`
        : `<span class="leg leg-line">${escapeHtmlText(t("Naměřeno"))}</span><span class="leg leg-limit">${escapeHtmlText(t("Meze"))}</span><span class="leg leg-mean">${escapeHtmlText(t("Průměr (X̄)"))}</span>${Number.isFinite(limits?.nominal) ? `<span class="leg leg-nom">${escapeHtmlText(t("Nominál"))}</span>` : ""}`;

      const rowsHtml = points.map((point, index) => {
        const valText = binary ? (point.ok ? "OK" : "NOK") : `${fmtNum(point.value)}${unitSuffix}`;
        return `<tr class="${point.ok ? "" : "row-nok"}">
          <td class="num-col">${index + 1}</td>
          <td>${escapeHtmlText(fmtDate(point.savedAt))}</td>
          <td class="mono-col">${escapeHtmlText(point.serialNumber || "—")}</td>
          <td>${escapeHtmlText(point.operator || "—")}</td>
          <td class="mono-col">${escapeHtmlText(valText)}</td>
          <td class="result-col"><span class="res-badge ${point.ok ? "ok" : "nok"}">${point.ok ? "OK" : "NOK"}</span></td>
        </tr>`;
      }).join("");

      const charTitle = [characteristic.number, characteristic.name].filter(Boolean).join(" – ") || "—";
      const tableOrEmpty = points.length > 0
        ? `<table>
    <thead>
      <tr>
        <th style="width: 6%">#</th>
        <th style="width: 24%">${escapeHtmlText(t("Datum a čas"))}</th>
        <th style="width: 24%">${escapeHtmlText(t("Sériové číslo"))}</th>
        <th style="width: 20%">${escapeHtmlText(t("Obsluha"))}</th>
        <th style="width: 16%">${escapeHtmlText(t("Naměřeno"))}</th>
        <th style="width: 10%; text-align: center">${escapeHtmlText(t("Výsledek"))}</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>`
        : `<div class="summary-empty">${escapeHtmlText(t("Pro tuto charakteristiku nejsou zatím uložená žádná měření."))}</div>`;

      return `<div class="topbar">
    <div class="topbar-left">
      ${SPC_PDF_LOGO_SVG}
      <div>
        <div class="topbar-brand">${escapeHtmlText(t("SPC protokol analýzy měření"))}</div>
        <div class="topbar-sub">${escapeHtmlText(partName || "—")} · ${escapeHtmlText(charTitle)}</div>
      </div>
    </div>
    <div class="topbar-right">
      <div class="topbar-app">PlanCheck</div>
      <div class="topbar-date">${escapeHtmlText(dateText)}</div>
    </div>
  </div>
  <div class="meta-bar">
    <div class="meta-item"><span>${escapeHtmlText(t("Díl"))}</span><strong>${escapeHtmlText(partName || "—")}</strong></div>
    <div class="meta-item"><span>${escapeHtmlText(t("Charakteristika"))}</span><strong>${escapeHtmlText(charTitle)}</strong></div>
    <div class="meta-item"><span>${escapeHtmlText(t("Typ charakteristiky"))}</span><strong>${escapeHtmlText(displayCharacteristicType(characteristic.characteristicType) || "—")}</strong></div>
    <div class="meta-item"><span>${escapeHtmlText(t("Toleranční meze"))}</span><strong>${escapeHtmlText(limitSummary)}</strong></div>
  </div>
  <div class="dashboard">
    <div class="chart-card">
      <div class="chart-head">
        <div>
          <div class="chart-title">${escapeHtmlText(charTitle)}</div>
          <div class="chart-sub">${escapeHtmlText(partName || "")}</div>
        </div>
        <div class="legend">${legendHtml}</div>
      </div>
      <div class="chart-body">
        ${chartDataUrl ? `<img src="${chartDataUrl}" alt="SPC Chart">` : ""}
      </div>
    </div>
    <div class="sidebar">
      ${capCardHtml}
      <div class="side-card">
        <div class="card-head">
          <span class="card-title">${escapeHtmlText(t("Statistika hodnot"))}</span>
        </div>
        ${kvHtml}
      </div>
    </div>
  </div>
  ${tableOrEmpty}
  <div class="footer">
    <span>PlanCheck · ${escapeHtmlText(t("SPC protokol analýzy měření"))}</span>
    <span>${escapeHtmlText(dateText)}</span>
  </div>`;
    }

    function buildSpcReportPdfHtml({ partName, characteristic, limits, metrics, points, chartDataUrl, createdAt, cpkTarget }) {
      const dateText = new Intl.DateTimeFormat(PlanCheckI18n.locale, {
        dateStyle: "long",
        timeStyle: "medium"
      }).format(createdAt);
      const inner = renderSpcCharacteristicSectionInner({
        partName, characteristic, limits, metrics, points, chartDataUrl, dateText, cpkTarget
      });
      return `<!doctype html>
<html lang="${escapeHtmlText(PlanCheckI18n.language)}">
<head>
<meta charset="utf-8">
<style>${SPC_PDF_STYLES}</style>
</head>
<body>${inner}</body>
</html>`;
    }

    function buildFullPartSpcReportPdfHtml({ partName, sections, createdAt, sampleRangeLabel }) {
      const dateText = new Intl.DateTimeFormat(PlanCheckI18n.locale, {
        dateStyle: "long",
        timeStyle: "medium"
      }).format(createdAt);
      const fmtNum = (val) => {
        if (val === null || val === undefined || !Number.isFinite(Number(val))) return "—";
        return typeof formatHistoryNumber === "function" ? formatHistoryNumber(val) : String(val);
      };
      const summaryRowsHtml = sections.map((sec) => {
        const ch = sec.characteristic;
        const binary = ch.characteristicType === BINARY_CHARACTERISTIC_TYPE;
        const okCount = sec.points.filter((p) => p.ok).length;
        const total = sec.points.length;
        const pct = total > 0 ? Math.round((okCount / total) * 100) : 0;
        const targetCpk = Number(sec.cpkTarget || (typeof normalizeCpkTarget === "function" ? normalizeCpkTarget(ch.cpkTarget) : ch.cpkTarget) || 1.33);
        const capState = binary
          ? { label: total ? `${pct} % OK` : "—", tone: total > 0 && okCount === total ? "ok" : (total > 0 ? "nok" : ""), cpDisplay: "—", cpkDisplay: "—" }
          : resolveSpcCapabilityStatus(sec.metrics || { n: total, stdDev: null, cp: null, cpk: null }, targetCpk, okCount, total, sec.limits);
        const charTitle = [ch.number, ch.name].filter(Boolean).join(" – ") || "—";
        const tolText = binary ? "OK / NOK" : (typeof formatToleranceDisplay === "function" ? formatToleranceDisplay(ch, true) : "—");
        const meanText = !binary && sec.metrics?.average !== null && sec.metrics?.average !== undefined
          ? fmtNum(Number(sec.metrics.average.toFixed(4)))
          : "—";
        const stdText = !binary && sec.metrics?.stdDev !== null && sec.metrics?.stdDev !== undefined
          ? fmtNum(Number(sec.metrics.stdDev.toFixed(4)))
          : "—";
        return `<tr class="${capState.tone === "nok" ? "row-nok" : ""}">
          <td><strong>${escapeHtmlText(charTitle)}</strong></td>
          <td class="mono-col">${escapeHtmlText(tolText)}</td>
          <td class="mono-col">${total}</td>
          <td class="mono-col">${total ? `${okCount}/${total} (${pct} %)` : "—"}</td>
          <td class="mono-col">${escapeHtmlText(meanText)}</td>
          <td class="mono-col">${escapeHtmlText(stdText)}</td>
          <td class="mono-col">${escapeHtmlText(capState.cpDisplay)}</td>
          <td class="mono-col">${escapeHtmlText(capState.cpkDisplay)}</td>
          <td><span class="pill ${capState.tone ? `is-${capState.tone}` : ""}">${escapeHtmlText(capState.label)}</span></td>
        </tr>`;
      }).join("");

      const maxRecords = sections.reduce((m, s) => Math.max(m, s.points.length), 0);
      const summaryPageHtml = `<div class="topbar">
    <div class="topbar-left">
      ${SPC_PDF_LOGO_SVG}
      <div>
        <div class="topbar-brand">${escapeHtmlText(t("Kompletní SPC protokol dílu"))}</div>
        <div class="topbar-sub">${escapeHtmlText(partName || "—")} · ${escapeHtmlText(t("Souhrn všech charakteristik"))}</div>
      </div>
    </div>
    <div class="topbar-right">
      <div class="topbar-app">PlanCheck</div>
      <div class="topbar-date">${escapeHtmlText(dateText)}</div>
    </div>
  </div>
  <div class="meta-bar">
    <div class="meta-item"><span>${escapeHtmlText(t("Díl"))}</span><strong>${escapeHtmlText(partName || "—")}</strong></div>
    <div class="meta-item"><span>${escapeHtmlText(t("Počet charakteristik"))}</span><strong>${sections.length}</strong></div>
    <div class="meta-item"><span>${escapeHtmlText(t("Rozsah vzorků"))}</span><strong>${escapeHtmlText(sampleRangeLabel || String(maxRecords))}</strong></div>
    <div class="meta-item"><span>${escapeHtmlText(t("Datum vytvoření"))}</span><strong>${escapeHtmlText(dateText)}</strong></div>
  </div>
  <table>
    <thead>
      <tr>
        <th style="width: 24%">${escapeHtmlText(t("Charakteristika"))}</th>
        <th style="width: 14%">${escapeHtmlText(t("Tolerance"))}</th>
        <th style="width: 5%">n</th>
        <th style="width: 13%">OK / n</th>
        <th style="width: 9%">X̄</th>
        <th style="width: 9%">s</th>
        <th style="width: 7%">Cp</th>
        <th style="width: 7%">Cpk</th>
        <th style="width: 12%">${escapeHtmlText(t("Stav"))}</th>
      </tr>
    </thead>
    <tbody>${summaryRowsHtml}</tbody>
  </table>
  <div class="footer">
    <span>PlanCheck · ${escapeHtmlText(t("Kompletní SPC protokol dílu"))}</span>
    <span>${escapeHtmlText(dateText)}</span>
  </div>`;

      const detailPagesHtml = sections.map((sec) => {
        const inner = renderSpcCharacteristicSectionInner({
          partName,
          characteristic: sec.characteristic,
          limits: sec.limits,
          metrics: sec.metrics,
          points: sec.points,
          chartDataUrl: sec.chartDataUrl,
          dateText,
          cpkTarget: sec.cpkTarget
        });
        return `<section class="spc-page-break">${inner}</section>`;
      }).join("\n");

      return `<!doctype html>
<html lang="${escapeHtmlText(PlanCheckI18n.language)}">
<head>
<meta charset="utf-8">
<style>${SPC_PDF_STYLES}</style>
</head>
<body>${summaryPageHtml}${detailPagesHtml}</body>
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
        [t("Datum vytvoření protokolu"), new Intl.DateTimeFormat(PlanCheckI18n.locale, {
          dateStyle: "long",
          timeStyle: "medium"
        }).format(createdAt)],
        [t("Obsluha"), header.operator],
        [t("Číslo stroje"), header.machineNumber],
        [t("Označení stroje"), header.machineName]
      ];
      const dateText = new Intl.DateTimeFormat(PlanCheckI18n.locale, {
        dateStyle: "long",
        timeStyle: "medium"
      }).format(createdAt);
      const pageWidth = 1240;
      const pageHeight = 1754;
      const renderScale = 2;
      const margin = 80;
      const columns = [74, 214, 158, 72, 114, 174, 156, 118];
      const pageBottom = 1640;
      const pages = [];
      const evaluated = rows.map((row) => measurementPasses(row, row.rawValue ?? row.value)).filter((result) => result !== null);
      const overallPass = evaluated.length > 0 ? evaluated.every(Boolean) : null;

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
        const dividerX = margin + 350;
        const brandTextWidth = dividerX - 14 - brandTextX;
        context.textAlign = "left";
        context.textBaseline = "top";
        context.fillStyle = "#17324d";
        context.font = "bold 36px Arial, sans-serif";
        context.fillText("PlanCheck", brandTextX, 96, brandTextWidth);
        context.fillStyle = "#61798f";
        context.font = "16px Arial, sans-serif";
        context.fillText(t("Kontrola měření a kvality"), brandTextX, 146, brandTextWidth);
        context.beginPath();
        context.moveTo(dividerX, 65);
        context.lineTo(dividerX, 210);
        context.stroke();
        const verdictWidth = overallPass !== null ? 180 : 0;
        const titleRightX = pageWidth - margin - verdictWidth;
        const headerCenterX = dividerX + (titleRightX - dividerX) / 2;
        const headerWidth = titleRightX - dividerX - 30;
        context.textAlign = "center";
        const resolveHeader = (text) => (typeof displayPdfHeaderText === "function" ? displayPdfHeaderText(text) : t(text));
        const resolvedTitle = resolveHeader(pdfHeaderTitle);
        const title = continuation && resolvedTitle ? t("{0} – pokračování", resolvedTitle) : resolvedTitle;
        context.fillStyle = "#164b78";
        context.font = "bold 32px Arial, sans-serif";
        if (title) {
          context.fillText(title, headerCenterX, 100, headerWidth);
        }
        context.fillStyle = "#526170";
        context.font = "21px Arial, sans-serif";
        if (pdfHeaderSubtitle) {
          context.fillText(resolveHeader(pdfHeaderSubtitle), headerCenterX, 151, headerWidth);
        }
        if (overallPass !== null) {
          context.fillStyle = overallPass ? "#e8f5ec" : "#fbeaea";
          context.fillRect(titleRightX + 1, 66, verdictWidth - 2, 143);
          context.strokeStyle = "#aeb8c2";
          context.beginPath();
          context.moveTo(titleRightX, 65);
          context.lineTo(titleRightX, 210);
          context.stroke();
          context.fillStyle = overallPass ? "#146534" : "#a32121";
          context.font = "bold 14px Arial, sans-serif";
          context.fillText(t("Celkový výsledek").toUpperCase(), titleRightX + verdictWidth / 2, 98, verdictWidth - 16);
          context.font = "bold 38px Arial, sans-serif";
          context.fillText(overallPass ? "OK" : "NOK", titleRightX + verdictWidth / 2, 130, verdictWidth - 16);
        }
        context.textAlign = "left";
      };

      const drawTableHeader = (context, y) => {
        const labels = [
          t("Číslo"),
          t("Charakteristika"),
          t("Typ charakteristiky"),
          t("Třída"),
          t("Nominál"),
          t("Toleranční meze"),
          t("Naměřeno"),
          t("Výsledek")
        ];
        let x = margin;
        context.font = "bold 18px Arial, sans-serif";
        context.textBaseline = "top";
        for (const [index, label] of labels.entries()) {
          context.fillStyle = "#245c91";
          context.fillRect(x, y, columns[index], 64);
          context.strokeStyle = "#5783ac";
          context.strokeRect(x, y, columns[index], 64);
          context.fillStyle = "#fff";
          const lines = wrapCanvasText(context, label, columns[index] - 16);
          lines.forEach((line, lineIndex) => context.fillText(line, x + 8, y + 12 + lineIndex * 22));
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
      const fmtDec = (val) => (typeof formatLocalizedDecimal === "function" ? formatLocalizedDecimal(val) : String(val ?? "—"));
      const rowData = rows.map((row) => {
        const passes = measurementPasses(row, row.rawValue ?? row.value);
        const binary = row.characteristicType === BINARY_CHARACTERISTIC_TYPE;
        const nominalDisplay = binary || String(row.nominalValue ?? "").trim() === ""
          ? "—"
          : `${fmtDec(row.nominalValue)}${row.unit ? ` ${row.unit}` : ""}`;
        const toleranceDisplay = binary
          ? "—"
          : (typeof formatToleranceDisplay === "function" ? formatToleranceDisplay(row, true) : `${row.lowerLimit}–${row.upperLimit} ${row.unit || ""}`.trim());
        const valueDisplay = binary
          ? (passes === null ? "—" : passes ? "OK" : "NOK")
          : (row.value === "—" || row.value === "" ? "—" : `${fmtDec(row.value)}${row.unit ? ` ${row.unit}` : ""}`);
        const charLabel = row.measuredQuantity ? `${row.name || "—"} (${row.measuredQuantity})` : (row.name || "—");
        return {
          values: [
            row.number || "—",
            charLabel,
            displayCharacteristicType(row.characteristicType),
            row.class || "—",
            nominalDisplay,
            toleranceDisplay,
            valueDisplay,
            passes === null ? "—" : passes ? "OK" : "NOK"
          ],
          passes
        };
      });
      for (const [rowIndex, { values, passes }] of rowData.entries()) {
        page.context.font = "17px Arial, sans-serif";
        const wrappedCells = values.map((value, index) =>
          wrapCanvasText(page.context, value, columns[index] - 16)
        );
        const lineCount = Math.max(...wrappedCells.map((lines) => lines.length));
        const rowHeight = Math.max(52, lineCount * 23 + 18);
        const availableHeight = pageBottom - page.y;
        const continuationCapacity = pageBottom - (265 + 64);
        if (page.y + rowHeight > pageBottom && (rowHeight <= continuationCapacity || availableHeight < 52)) {
          page = createPage(true);
          page.context.font = "17px Arial, sans-serif";
        }
        let lineOffset = 0;
        while (lineOffset < lineCount) {
          const capacity = Math.floor((pageBottom - page.y - 18) / 23);
          if (capacity < 1 || pageBottom - page.y < 52) {
            page = createPage(true);
            continue;
          }
          const segmentLines = Math.min(capacity, lineCount - lineOffset);
          const segmentHeight = Math.max(52, segmentLines * 23 + 18);
          let x = margin;
          for (const [index, lines] of wrappedCells.entries()) {
            const isResultCol = index === 7;
            page.context.fillStyle = isResultCol && passes !== null
              ? (passes ? "#e8f5ec" : "#fbeaea")
              : (rowIndex % 2 ? "#f7f9fc" : "#fff");
            page.context.fillRect(x, page.y, columns[index], segmentHeight);
            page.context.strokeStyle = "#d8e0e8";
            page.context.strokeRect(x, page.y, columns[index], segmentHeight);
            page.context.fillStyle = isResultCol && passes !== null ? (passes ? "#176b3a" : "#a32121") : "#17212b";
            page.context.font = isResultCol ? "bold 17px Arial, sans-serif" : "17px Arial, sans-serif";
            lines.slice(lineOffset, lineOffset + segmentLines).forEach((line, lineIndex) =>
              page.context.fillText(line, x + 8, page.y + 10 + lineIndex * 23, columns[index] - 16)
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
          tolerance: formatToleranceDisplay(definition, false),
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
      const modalTitle = document.querySelector("#pdf-preview-modal-title");
      previewStatus.className = "hint";
      previewStatus.textContent = t("Náhled se aktualizuje...");
      try {
        const onHistory = typeof historyPage !== "undefined" && historyPage && !historyPage.hidden;
        if (onHistory) {
          if (typeof historyTab !== "undefined" && historyTab === "analysis") {
            if (modalTitle) modalTitle.textContent = t("Náhled SPC protokolu PDF");
            if (typeof renderSpcPdfPreview === "function") {
              renderSpcPdfPreview(previewPages, previewStatus);
            }
            return;
          }
          if (modalTitle) modalTitle.textContent = t("Náhled PDF protokolu měření");
          const detailModal = document.querySelector("#measurement-detail-modal");
          let record = (detailModal && !detailModal.hidden && typeof detailRecord !== "undefined" && detailRecord)
            ? detailRecord
            : null;
          if (!record && typeof filteredHistoryItems === "function") {
            const items = filteredHistoryItems();
            if (items.length > 0 && typeof loadRecordForItem === "function") {
              record = await loadRecordForItem(items[0]);
            }
          }
          if (requestId !== mainPdfPreviewRequestId) {
            return;
          }
          if (!record || typeof buildPdfPayloadFromRecord !== "function") {
            clearPdfPreview(previewPages);
            previewStatus.className = "hint error";
            previewStatus.textContent = t("Pro náhled PDF zatím není v historii žádné měření.");
            return;
          }
          const { rows, createdAt, header } = buildPdfPayloadFromRecord(record);
          await createPdf(rows, createdAt, header, previewPages);
          if (requestId !== mainPdfPreviewRequestId) {
            return;
          }
          const label = [record.partName || header.partName, record.serialNumber].filter(Boolean).join(" · ")
            || (typeof formatHistoryDate === "function" ? formatHistoryDate(record.savedAt) : "");
          previewStatus.className = "hint success";
          previewStatus.textContent = t("Náhled odpovídá uloženému měření ({0}).", label);
          return;
        }
        if (modalTitle) modalTitle.textContent = t("Náhled aktuálního PDF protokolu");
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
        clearPdfPreview(previewPages);
        previewStatus.className = "hint error";
        previewStatus.textContent = t("Náhled se nepodařilo vytvořit: {0}", error.message);
      }
    }

