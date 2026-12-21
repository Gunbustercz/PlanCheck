"use strict";

const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

if (!process.versions.electron) {
  const electronBinary = require("electron");
  const args = ["--no-sandbox", "--disable-gpu", __filename];
  const result = spawnSync(electronBinary, args, {
    stdio: "inherit",
    env: { ...process.env, ELECTRON_ENABLE_LOGGING: "0" }
  });
  process.exit(result.status ?? 1);
}

const { app, dialog } = require("electron");
const repoRoot = path.resolve(__dirname, "..");
const tempBase = fs.mkdtempSync(path.join(os.tmpdir(), "plancheck-e2e-"));
const tempUserData = path.join(tempBase, "userdata");
const tempDocs = path.join(tempBase, "documents");
fs.mkdirSync(tempUserData, { recursive: true });
fs.mkdirSync(tempDocs, { recursive: true });

app.disableHardwareAcceleration();
app.setPath("userData", tempUserData);
app.setPath("documents", tempDocs);

const exportedFiles = [];
dialog.showSaveDialog = async (_win, opts) => {
  const target = path.join(tempBase, path.basename(opts?.defaultPath || "export.bin"));
  exportedFiles.push(target);
  return { canceled: false, filePath: target };
};

const consoleErrors = [];
let loadCount = 0;

function cleanupAndExit(code) {
  try {
    fs.rmSync(tempBase, { recursive: true, force: true });
  } catch {
    // Dočasný adresář uklidí OS.
  }
  app.exit(code);
}

const safetyTimer = setTimeout(() => {
  console.error("E2E timeout exceeded (45s). Console errors:", consoleErrors);
  cleanupAndExit(1);
}, 45000);
safetyTimer.unref();

let splashSeen = false;
let splashClosed = false;
let attachedMainWin = false;

app.on("browser-window-created", (_event, win) => {
  win.webContents.on("console-message", (details) => {
    if (details.level === "error" || details.level === "warning") {
      consoleErrors.push(`[${details.level}] ${details.message} (${details.sourceId}:${details.lineNumber})`);
    }
  });
  win.webContents.on("did-fail-load", (_e, code, desc) => {
    consoleErrors.push(`[did-fail-load] ${code} ${desc}`);
  });
  win.webContents.on("render-process-gone", (_e, details) => {
    consoleErrors.push(`[render-process-gone] ${JSON.stringify(details)}`);
  });

  win.webContents.on("did-finish-load", async () => {
    const loadedUrl = win.webContents.getURL();
    if (loadedUrl.includes("splash.html")) {
      splashSeen = true;
      win.once("closed", () => {
        splashClosed = true;
      });
      return;
    }
    if (!loadedUrl.includes("index.html")) {
      return;
    }
    if (!attachedMainWin) {
      attachedMainWin = true;
    }
    loadCount += 1;
    try {
      await new Promise((r) => setTimeout(r, 700));
      if (loadCount === 1) {
        const result1 = await win.webContents.executeJavaScript(`(async () => {
          // 1. Verify external CSS, strict CSP, and core bridges
          const styleLink = Boolean(document.querySelector('link[rel="stylesheet"][href="styles.css"]'));
          const csp = document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.getAttribute("content") || "";
          const strictCsp = csp.includes("style-src 'self'") && !csp.includes("'unsafe-inline'");
          const bodyBg = getComputedStyle(document.body).backgroundColor;
          const hasCore = Boolean(window.PlanCheckCore && typeof window.PlanCheckCore.buildHistoryCsv === "function");
          const hasVectorPdf = Boolean(window.electronAPI && typeof window.electronAPI.renderVectorPdf === "function");

          // 1b. Verify First-Run Administrator & PIN setup modal opens on clean start
          const firstRunOpened = !document.getElementById("first-run-modal").hidden;
          document.getElementById("setup-admin-name").value = "Správce E2E";
          document.getElementById("setup-admin-pin").value = "1234";
          document.getElementById("setup-admin-pin-confirm").value = "1234";
          document.getElementById("first-run-form").dispatchEvent(new Event("submit", { cancelable: true }));
          await new Promise((r) => setTimeout(r, 180));
          const firstRunClosed = document.getElementById("first-run-modal").hidden;
          const adminAddedToOperators = JSON.parse(localStorage.getItem("schlote-dfq-operators-v1") || "[]").includes("Správce E2E");
          const adminInOperatorSelect = [...document.getElementById("operator").options].some((o) => o.value === "Správce E2E");

          // 2. Seed two parts + operators so we can exercise full measurement, scanner, PIN, vector PDF & SPC
          const seededParts = [
            {
              id: "part-e2e-1",
              name: "Hřídel E2E",
              header: {
                partName: "Hřídel E2E",
                articleNumber: "ART-100",
                drawingNumber: "DRW-100",
                drawingRevision: "A",
                drawingStatus: "Uvolněno",
                operationSequence: "OP-10",
                firstIssueDate: "2026-01-01",
                changeDate: "",
                revisionStatus: "0",
                machineNumber: "M-01",
                machineName: "CNC 1",
                operator: "Novák Jan"
              },
              characteristics: [
                { number: "1", name: "Průměr Ø20", measuredQuantity: "Průměr", characteristicType: "Průměr", class: "A", unit: "mm", lowerLimit: "19.95", upperLimit: "20.05", nominalValue: "20.00", cpkTarget: "1.67" },
                { number: "2", name: "Vizuální kontrola", measuredQuantity: "Rozměr OK / NOK", characteristicType: "Rozměr OK / NOK", class: "B", unit: "", lowerLimit: "", upperLimit: "", nominalValue: "" }
              ]
            },
            {
              id: "part-e2e-2",
              name: "Příruba E2E",
              header: {
                partName: "Příruba E2E",
                articleNumber: "ART-200",
                drawingNumber: "DRW-200",
                drawingRevision: "B",
                drawingStatus: "Uvolněno",
                operationSequence: "OP-20",
                firstIssueDate: "2026-01-01",
                changeDate: "",
                revisionStatus: "0",
                machineNumber: "M-02",
                machineName: "CNC 2",
                operator: "Novák Jan"
              },
              characteristics: [
                { number: "1", name: "Drsnost Ra", measuredQuantity: "Drsnost", characteristicType: "Drsnost", class: "A", unit: "µm", lowerLimit: "", upperLimit: "1.6", nominalValue: "", cpkTarget: "1.33" }
              ]
            }
          ];
          localStorage.setItem("schlote-dfq-parts-v1", JSON.stringify(seededParts));
          localStorage.setItem("schlote-dfq-parts-v1-selected", "part-e2e-1");
          localStorage.setItem("schlote-dfq-operators-v1", JSON.stringify(["Správce E2E", "Jan Novák"]));
          // Disable file-picker outputs so submit archives cleanly without browser downloads
          localStorage.setItem("schlote-generate-dfq", "false");
          localStorage.setItem("schlote-generate-pdf", "false");

          // 3. Test Settings Admin & PIN lock flow + DFQ/PDF toggle switch geometry
          document.getElementById("show-settings").click();
          document.querySelector('[data-settings-tab="dfq"]').click();
          const dfqSwitchRect = document.getElementById("generate-dfq").getBoundingClientRect();
          document.querySelector('[data-settings-tab="pdf"]').click();
          const pdfSwitchRect = document.getElementById("generate-pdf").getBoundingClientRect();
          const switchesProperSize = Math.round(dfqSwitchRect.height) === 24 && Math.round(pdfSwitchRect.height) === 24;

          document.querySelector('[data-settings-tab="security"]').click();
          const adminNameLoaded = document.getElementById("admin-name-input").value === "Správce E2E";
          const pinBadgeActive = document.getElementById("pin-status-badge").classList.contains("is-ok");
          // Change PIN from initial 1234 to 2580
          document.getElementById("pin-current-input").value = "1234";
          document.getElementById("pin-new-input").value = "2580";
          document.getElementById("pin-confirm-input").value = "2580";
          document.getElementById("save-pin-lock").click();
          await new Promise((r) => setTimeout(r, 150));
          const pinStored = Boolean(localStorage.getItem("plancheck-settings-pin"));
          const lockBtnVisible = !document.getElementById("lock-settings").hidden;
          document.getElementById("lock-settings").click();
          const returnedToMeasurementAfterLock = !document.getElementById("measurement-page").hidden;
          document.getElementById("show-settings").click();
          const pinModalOpened = !document.getElementById("pin-modal").hidden && document.getElementById("settings-page").hidden;
          document.getElementById("pin-unlock-input").value = "0000";
          document.getElementById("pin-unlock-form").dispatchEvent(new Event("submit", { cancelable: true }));
          await new Promise((r) => setTimeout(r, 120));
          const wrongPinRejected = !document.getElementById("pin-modal").hidden && document.getElementById("pin-unlock-status").textContent.length > 0;
          document.getElementById("pin-unlock-input").value = "2580";
          document.getElementById("pin-unlock-form").dispatchEvent(new Event("submit", { cancelable: true }));
          await new Promise((r) => setTimeout(r, 150));
          const rightPinUnlocked = document.getElementById("pin-modal").hidden && !document.getElementById("settings-page").hidden;
          // Remove PIN cleanly
          document.querySelector('[data-settings-tab="security"]').click();
          document.getElementById("pin-current-input").value = "2580";
          document.getElementById("remove-pin-lock").click();
          await new Promise((r) => setTimeout(r, 150));
          const pinRemoved = localStorage.getItem("plancheck-settings-pin") === null;

          // 4. Test real Electron vector PDF rendering IPC
          const vectorBytes = await window.electronAPI.renderVectorPdf("<!doctype html><html><body><h1>PlanCheck E2E Vector PDF</h1><p>Test text 20.015 mm</p></body></html>");
          const pdfHeader = new TextDecoder().decode(vectorBytes.slice(0, 5));
          const vectorPdfValid = pdfHeader === "%PDF-" && vectorBytes.length > 1500;

          // 5. Save 3 measurement records for SPC (s, Cp, Cpk) via real IPC
          for (const [idx, val] of [["SN-01", "19.99"], ["SN-02", "20.01"], ["SN-03", "20.00"]].entries()) {
            await window.electronAPI.saveMeasurement({
              version: 1,
              savedAt: new Date(Date.now() - (3 - idx) * 60000).toISOString(),
              partId: "part-e2e-1",
              partName: "Hřídel E2E",
              header: seededParts[0].header,
              operator: "Jan Novák",
              serialNumber: val[0],
              characteristics: seededParts[0].characteristics,
              results: [
                { index: 1, number: "1", name: "Průměr Ø20", value: Number(val[1]).toFixed(3), rawValue: val[1], ok: true },
                { index: 2, number: "2", name: "Vizuální kontrola", value: "0", rawValue: "0", ok: true }
              ]
            });
          }

          // Reload once to pick up seeded parts cleanly and test scanner + draft + history + dark mode + language dropdown
          document.getElementById("show-history").click();
          await new Promise((r) => setTimeout(r, 250));
          document.getElementById("toggle-theme").click();
          const darkThemeKey = localStorage.getItem("plancheck-theme");

          setTimeout(() => {
            document.getElementById("toggle-language").click();
            document.querySelector('#language-menu [data-lang="en"]')?.click();
          }, 20);
          return {
            styleLink, strictCsp, bodyBgNonEmpty: Boolean(bodyBg), hasCore, hasVectorPdf,
            firstRunOpened, firstRunClosed, adminAddedToOperators, adminInOperatorSelect,
            switchesProperSize, adminNameLoaded, pinBadgeActive,
            pinStored, lockBtnVisible, returnedToMeasurementAfterLock, pinModalOpened,
            wrongPinRejected, rightPinUnlocked, pinRemoved, vectorPdfValid,
            darkThemeKey
          };
        })()`);
        for (const [k, v] of Object.entries(result1)) {
          if (k === "darkThemeKey") {
            assert.equal(v, "dark", "Motiv musí být uložen pod klíčem plancheck-theme.");
          } else {
            assert.equal(v, true, `E2E krok 1 selhal na: ${k}`);
          }
        }
      } else if (loadCount === 2) {
        const result2 = await win.webContents.executeJavaScript(`(async () => {
          const langIsEn = document.documentElement.lang === "en";
          const darkPersisted = document.body.dataset.theme === "dark";
          const stayedOnHistory = !document.getElementById("history-page").hidden;

          // Verify seeded measurements loaded in History & CSV export actually exports all records
          await new Promise((r) => setTimeout(r, 300));
          const historyItemsCount = document.querySelectorAll("#history-measurement-list .history-item").length;
          const previewVisibleOnHistory = !document.getElementById("show-pdf-preview").hidden;
          document.getElementById("export-history-csv").click();
          await new Promise((r) => setTimeout(r, 400));
          const csvStatusOk = document.getElementById("history-status").classList.contains("success");

          // Verify History date filter & measurement detail DFQ re-export button
          const dateFromEl = document.getElementById("history-date-from");
          dateFromEl.value = "2099-01-01";
          dateFromEl.dispatchEvent(new Event("change", { bubbles: true }));
          const dateFilterHidesAll = document.querySelectorAll("#history-measurement-list .history-item").length === 0;
          dateFromEl.value = "";
          dateFromEl.dispatchEvent(new Event("change", { bubbles: true }));
          const dateFilterRestored = document.querySelectorAll("#history-measurement-list .history-item").length >= 3;
          document.querySelector("#history-measurement-list .history-item")?.click();
          await new Promise((r) => setTimeout(r, 200));
          const hasDfqReexportBtn = Boolean(document.getElementById("create-dfq-from-history")) &&
            !document.getElementById("measurement-detail-modal").hidden;
          document.getElementById("close-measurement-detail").click();

          // Verify History -> List PDF preview opens measurement protocol preview
          document.getElementById("show-pdf-preview").click();
          for (let attempt = 0; attempt < 15; attempt += 1) {
            await new Promise((r) => setTimeout(r, 100));
            if (document.getElementById("main-pdf-preview-status").classList.contains("success") ||
                document.getElementById("main-pdf-preview-status").classList.contains("error")) {
              break;
            }
          }
          const historyListPdfPreviewOk = !document.getElementById("pdf-preview-modal").hidden &&
            document.getElementById("main-pdf-preview-status").classList.contains("success");
          document.getElementById("close-pdf-preview").click();

          // Verify SPC Analysis computes Cp/Cpk, supports sample limit selector & context-aware PDF preview renders SPC sheet
          document.querySelector('[data-history-tab="analysis"]').click();
          const analysisPartSelect = document.getElementById("analysis-part-select");
          analysisPartSelect.value = "part-e2e-1";
          analysisPartSelect.dispatchEvent(new Event("change", { bubbles: true }));
          const sampleLimitEl = document.getElementById("analysis-sample-limit");
          sampleLimitEl.value = "25";
          sampleLimitEl.dispatchEvent(new Event("change", { bubbles: true }));
          await new Promise((r) => setTimeout(r, 350));
          const spcText = document.getElementById("analysis-stats").textContent || "";
          const hasSpcCpCpk = spcText.includes("Cp") && spcText.includes("Cpk");
          document.getElementById("show-pdf-preview").click();
          await new Promise((r) => setTimeout(r, 250));
          const spcPreviewRendered = Boolean(document.querySelector("#main-pdf-preview-pages .spc-preview-sheet")) &&
            document.getElementById("main-pdf-preview-status").classList.contains("success");
          document.getElementById("close-pdf-preview").click();

          // Verify real SPC PDF report & PNG chart export
          document.getElementById("export-analysis-pdf").click();
          await new Promise((r) => setTimeout(r, 1800));
          const spcPdfStatusOk = document.getElementById("analysis-status").classList.contains("success");
          document.getElementById("export-analysis-png").click();
          await new Promise((r) => setTimeout(r, 600));
          const spcPngStatusOk = document.getElementById("analysis-status").classList.contains("success");

          // Verify Barcode scanner mode switches part & fills serial on Enter + one-sided pill + progress badge
          document.getElementById("show-measurement").click();
          await new Promise((r) => setTimeout(r, 150));
          const previewVisibleOnMeasurement = !document.getElementById("show-pdf-preview").hidden;
          document.getElementById("toggle-scanner-mode").click();
          const scannerOn = document.getElementById("measurement-page").dataset.scannerMode === "on";
          const serialInput = document.getElementById("serial-number");
          serialInput.value = "ART-200|SN-SCAN-77";
          serialInput.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
          await new Promise((r) => setTimeout(r, 150));
          const switchedPart = document.getElementById("part-select").value === "part-e2e-2";
          const parsedSerial = document.getElementById("serial-number").value === "SN-SCAN-77";
          const oneSidedPillOk = (document.querySelector(".measurement-tolerance-pill")?.textContent || "").includes("≤ 1.6 µm");
          const val1 = document.querySelector('#measurements [name="value-1"]');
          if (val1) {
            val1.value = "0.9";
            val1.dispatchEvent(new Event("input", { bubbles: true }));
          }
          const progressBadgeOk = (document.getElementById("measurement-progress")?.textContent || "").includes("1 / 1") &&
            document.getElementById("measurement-progress")?.classList.contains("is-complete");

          // Verify Draft autosave stored in localStorage
          const drafts = JSON.parse(localStorage.getItem("plancheck-measurement-drafts") || "{}");
          const draftSaved = drafts["part-e2e-2"]?.serialNumber === "SN-SCAN-77";

          // Verify Settings hides PDF preview button + Duplicate part & Characteristic reorder buttons + Appearance palette picker + toast outside hidden settings
          document.getElementById("show-settings").click();
          const toastOutsideSettings = !document.getElementById("settings-page").contains(document.getElementById("settings-save-toast"));
          const previewHiddenOnSettings = document.getElementById("show-pdf-preview").hidden === true;
          const hasDuplicatePartBtn = [...document.querySelectorAll("#part-list .part-row-actions button")].some((b) => (b.textContent || "").includes("Duplicate"));
          document.querySelector('[data-settings-tab="characteristics"]').click();
          const hasReorderBtns = document.querySelectorAll("#characteristic-list .characteristic-move-btn").length >= 2;
          document.querySelector('[data-settings-tab="appearance"]').click();
          document.querySelector('.palette-card[data-palette="steel"]').click();
          const paletteApplied = document.body.dataset.palette === "steel" &&
            localStorage.getItem("plancheck-palette") === "steel";

          // Verify sample DMC save in Settings -> Header + auto-date tracking + removed reportNumber/program
          document.querySelector('[data-settings-tab="header"]').click();
          const removedReportAndProgram = !document.getElementById("part-header-reportNumber") &&
            !document.getElementById("part-header-program");
          const datesReadOnly = document.getElementById("part-header-firstIssueDate")?.readOnly === true &&
            document.getElementById("part-header-changeDate")?.readOnly === true;
          document.getElementById("part-dmc-sample").value = "04E103064K 260415000100B";
          document.getElementById("save-part-header").click();
          await new Promise((r) => setTimeout(r, 100));
          const savedPart2 = JSON.parse(localStorage.getItem("schlote-dfq-parts-v1") || "[]")
            .find((p) => p.id === "part-e2e-2");
          const dmcSampleSaved = savedPart2?.dmcSample === "04E103064K 260415000100B";
          const autoDatesUpdated = savedPart2?.header?.firstIssueDate === "2026-01-01" &&
            /^\\d{2}\\.\\d{2}\\.\\d{4}$/.test(savedPart2?.header?.changeDate || "");

          document.getElementById("show-measurement").click();
          const partSelect = document.getElementById("part-select");
          partSelect.value = "part-e2e-1";
          partSelect.dispatchEvent(new Event("change", { bubbles: true }));
          await new Promise((r) => setTimeout(r, 100));
          serialInput.value = "04E103064K 261220000999B";
          serialInput.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
          await new Promise((r) => setTimeout(r, 150));
          const dmcAutoSwitched = document.getElementById("part-select").value === "part-e2e-2";
          const dmcKeptSerial = document.getElementById("serial-number").value === "04E103064K 261220000999B";
          // Manual override right after auto-switch preserves the scanned DMC
          partSelect.value = "part-e2e-1";
          partSelect.dispatchEvent(new Event("change", { bubbles: true }));
          await new Promise((r) => setTimeout(r, 100));
          const dmcManualOverrideKeptSerial = document.getElementById("part-select").value === "part-e2e-1" &&
            document.getElementById("serial-number").value === "04E103064K 261220000999B";

          // Verify About modal + GitHub link + Escape close
          document.getElementById("show-about").click();
          await new Promise((r) => setTimeout(r, 100));
          const aboutOpened = !document.getElementById("about-modal").hidden;
          const githubLinkOk = document.getElementById("about-github-link")?.href === "https://github.com/Gunbustercz/PlanCheck";
          document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
          await new Promise((r) => setTimeout(r, 100));
          const aboutClosed = document.getElementById("about-modal").hidden;

          // Enable real DFQ & PDF output for load 3 (target dirs are seeded in userdata/directories.json)
          localStorage.setItem("schlote-generate-dfq", "true");
          localStorage.setItem("schlote-generate-pdf", "true");

          setTimeout(() => {
            document.getElementById("toggle-language").click();
            document.querySelector('#language-menu [data-lang="de"]')?.click();
          }, 20);
          return {
            langIsEn, darkPersisted, stayedOnHistory,
            historyItemsOk: historyItemsCount >= 3,
            previewVisibleOnHistory, csvStatusOk,
            dateFilterHidesAll, dateFilterRestored, hasDfqReexportBtn,
            historyListPdfPreviewOk,
            hasSpcCpCpk, spcPreviewRendered, spcPdfStatusOk, spcPngStatusOk,
            previewVisibleOnMeasurement, scannerOn, switchedPart, parsedSerial,
            oneSidedPillOk, progressBadgeOk,
            draftSaved, toastOutsideSettings, previewHiddenOnSettings, hasDuplicatePartBtn, hasReorderBtns, paletteApplied,
            removedReportAndProgram, datesReadOnly, autoDatesUpdated,
            dmcSampleSaved, dmcAutoSwitched, dmcKeptSerial, dmcManualOverrideKeptSerial,
            aboutOpened, githubLinkOk, aboutClosed
          };
        })()`);
        for (const [k, v] of Object.entries(result2)) {
          assert.equal(v, true, `E2E krok 2 selhal na: ${k}`);
        }
        // Seed real target DFQ & PDF output directories for step 3 end-to-end export verification
        const tempDfqDir = path.join(tempBase, "out-dfq");
        const tempPdfDir = path.join(tempBase, "out-pdf");
        fs.mkdirSync(tempDfqDir, { recursive: true });
        fs.mkdirSync(tempPdfDir, { recursive: true });
        fs.writeFileSync(
          path.join(tempUserData, "directories.json"),
          JSON.stringify({ dfq: tempDfqDir, pdf: tempPdfDir }),
          "utf8"
        );
      } else if (loadCount === 3) {
        const result3 = await win.webContents.executeJavaScript(`(async () => {
          const langIsDe = document.documentElement.lang === "de";
          const palettePersisted = document.body.dataset.palette === "steel";
          const measureBtnDe = (document.getElementById("show-measurement").textContent || "").includes("Messung");
          const settingsBtnDe = (document.getElementById("show-settings").textContent || "").includes("Einstellungen");
          const currentLangBadgeIsDe = (document.querySelector("#toggle-language .lang-code-label")?.textContent || "").trim() === "DE";
          const manualDe = await window.electronAPI.readDocumentation("manual");
          const manualDeLoaded = manualDe.includes("Benutzerhandbuch");

          // Perform a REAL measurement form submission on part-e2e-2 (one-sided roughness <= 1.6) generating both DFQ and vector PDF
          document.getElementById("show-measurement").click();
          await new Promise((r) => setTimeout(r, 150));
          const partSel = document.getElementById("part-select");
          partSel.value = "part-e2e-2";
          partSel.dispatchEvent(new Event("change", { bubbles: true }));
          await new Promise((r) => setTimeout(r, 100));
          const opSel = document.getElementById("operator");
          opSel.value = "Správce E2E";
          opSel.dispatchEvent(new Event("change", { bubbles: true }));
          const snInput = document.getElementById("serial-number");
          snInput.value = "SN-REAL-E2E-1";
          snInput.dispatchEvent(new Event("input", { bubbles: true }));
          const v1 = document.querySelector('#measurements [name="value-1"]');
          v1.value = "0,85";
          v1.dispatchEvent(new Event("input", { bubbles: true }));
          document.getElementById("measurement-form").dispatchEvent(new Event("submit", { cancelable: true }));
          await new Promise((r) => setTimeout(r, 2200));
          const submitStatusOk = document.getElementById("status").classList.contains("success");
          const formClearedAfterSubmit = document.getElementById("serial-number").value === "";

          // Also verify History -> Re-export DFQ button works end-to-end
          document.getElementById("show-history").click();
          await new Promise((r) => setTimeout(r, 350));
          document.querySelector("#history-measurement-list .history-item")?.click();
          await new Promise((r) => setTimeout(r, 200));
          document.getElementById("create-dfq-from-history")?.click();
          await new Promise((r) => setTimeout(r, 500));
          const historyDfqReexportOk = document.getElementById("measurement-detail-status").classList.contains("success");
          document.getElementById("close-measurement-detail")?.click();

          const adminNamePersisted = localStorage.getItem("plancheck-admin-name") === "Správce E2E";

          return {
            langIsDe, palettePersisted, measureBtnDe, settingsBtnDe, currentLangBadgeIsDe, manualDeLoaded,
            submitStatusOk, formClearedAfterSubmit, historyDfqReexportOk, adminNamePersisted
          };
        })()`);
        for (const [k, v] of Object.entries(result3)) {
          assert.equal(v, true, `E2E krok 3 (DE + reálný export) selhal na: ${k}`);
        }
        const uiPrefsPath = path.join(tempUserData, "ui-prefs.json");
        assert.ok(fs.existsSync(uiPrefsPath), "ui-prefs.json musí být uložen pro synchronizaci splash obrazovky.");
        const uiPrefs = JSON.parse(fs.readFileSync(uiPrefsPath, "utf8"));
        assert.equal(uiPrefs.language, "de", "ui-prefs.json musí obsahovat aktuální jazyk.");
        assert.equal(uiPrefs.theme, "dark", "ui-prefs.json musí obsahovat aktuální motiv.");
        assert.equal(uiPrefs.palette, "steel", "ui-prefs.json musí obsahovat aktuální barevnou paletu.");
        // Verify real DFQ and PDF files produced by form submission + one-sided K2120/1 0
        const dfqOutDir = path.join(tempBase, "out-dfq");
        const pdfOutDir = path.join(tempBase, "out-pdf");
        const dfqFiles = fs.readdirSync(dfqOutDir).filter((f) => f.endsWith(".dfq"));
        const pdfFiles = fs.readdirSync(pdfOutDir).filter((f) => f.endsWith(".pdf"));
        assert.ok(dfqFiles.length >= 1, "Odeslání formuláře musí reálně vytvořit soubor .dfq v cílové složce.");
        assert.ok(pdfFiles.length >= 1, "Odeslání formuláře musí reálně vytvořit vektorový protokol .pdf v cílové složce.");
        const realDfqContent = fs.readFileSync(path.join(dfqOutDir, dfqFiles[0]), "latin1");
        assert.ok(realDfqContent.includes("K2120/1 0"), "Jednostranná horní tolerance musí do DFQ automaticky zapsat K2120/1 0.");
        assert.ok(realDfqContent.includes("K2121/1 1"), "Jednostranná horní tolerance musí zachovat K2121/1 1.");
        assert.ok(realDfqContent.includes("K0001/1 0.850"), "Soubor DFQ musí obsahovat zformátovanou naměřenou hodnotu 0.850.");
        const realPdfBuf = fs.readFileSync(path.join(pdfOutDir, pdfFiles[0]));
        assert.equal(realPdfBuf.subarray(0, 5).toString("ascii"), "%PDF-", "Vygenerovaný protokol měření musí mít hlavičku %PDF-.");
        assert.ok(realPdfBuf.length > 5000, "Vygenerovaný protokol měření nesmí být prázdný.");

        const exportedCsvPath = exportedFiles.find((filePath) => filePath.endsWith(".csv"));
        assert.ok(exportedCsvPath && fs.existsSync(exportedCsvPath), "CSV soubor historie musí být reálně uložen.");
        const exportedCsvText = fs.readFileSync(exportedCsvPath, "utf8");
        assert.ok(exportedCsvText.includes("SN-01") && exportedCsvText.includes("SN-02") && exportedCsvText.includes("SN-03"), "Exportované CSV musí obsahovat všechna 3 měření.");
        assert.ok(exportedCsvText.includes(",19.99,OK\r\n"), "Exportované CSV musí pro atributivní znak vypsat OK místo 0.");
        const exportedPdfPath = exportedFiles.find((filePath) => filePath.endsWith(".pdf"));
        const exportedPngPath = exportedFiles.find((filePath) => filePath.endsWith(".png"));
        assert.ok(exportedPdfPath && fs.existsSync(exportedPdfPath), "SPC PDF soubor musí být reálně uložen.");
        const exportedPdfBuf = fs.readFileSync(exportedPdfPath);
        assert.equal(exportedPdfBuf.subarray(0, 5).toString("ascii"), "%PDF-", "Exportovaný SPC PDF musí mít platnou hlavičku %PDF-.");
        assert.ok(exportedPdfBuf.length > 5000, "Exportovaný SPC PDF nesmí být prázdný.");
        assert.ok(exportedPngPath && fs.existsSync(exportedPngPath), "SPC PNG soubor musí být reálně uložen.");
        assert.equal(splashSeen, true, "Úvodní načítací obrazovka (splash) se musí při startu zobrazit.");
        assert.equal(splashClosed, true, "Úvodní načítací obrazovka (splash) se musí po načtení hlavního okna zavřít.");
        assert.deepEqual(consoleErrors, [], `E2E zaznamenal chyby/varování v konzoli: ${consoleErrors.join("; ")}`);
        const savedFiles = fs.readdirSync(path.join(tempDocs, "PlanCheck", "measurements")).filter((f) => f.endsWith(".json"));
        assert.ok(savedFiles.length >= 4, "V archivu musí být uloženy minimálně 4 JSON soubory (3 seed + 1 odeslaný formulář).");
        console.log("E2E kontrola Electron aplikace: OK");
        cleanupAndExit(0);
      }
    } catch (error) {
      console.error("E2E FAILED:", error);
      console.error("Console errors:", consoleErrors);
      cleanupAndExit(1);
    }
  });
});

require(path.join(repoRoot, "main.cjs"));
