"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const readText = (filePath) => fs.readFileSync(filePath, "utf8").replace(/\r\n/g, "\n");
const html = readText(path.join(root, "index.html"));
const stylesCss = readText(path.join(root, "styles.css"));
const main = readText(path.join(root, "main.cjs"));
const preload = readText(path.join(root, "preload.cjs"));
const pkg = JSON.parse(readText(path.join(root, "package.json")));
const i18n = require(path.join(root, "i18n.js"));
const bootJs = readText(path.join(root, "js", "boot.js"));
const utilsJs = readText(path.join(root, "js", "utils.js"));
const directoryJs = readText(path.join(root, "js", "directory.js"));
const exportJs = readText(path.join(root, "js", "export.js"));
const historyJs = readText(path.join(root, "js", "history.js"));
const pdfJs = readText(path.join(root, "js", "pdf.js"));
const readme = readText(path.join(root, "README.md"));
const manualCs = readText(path.join(root, "MANUAL.md"));
const manualEn = readText(path.join(root, "MANUAL.en.md"));
const manualDe = readText(path.join(root, "MANUAL.de.md"));

function extractFunction(source, name) {
  const regex = new RegExp(`(?:async\\s+)?function\\s+${name}\\s*\\(`);
  const match = regex.exec(source);
  assert.ok(match, `Nelze najít funkci ${name}.`);
  let index = source.indexOf("{", match.index);
  let depth = 0;
  let inString = null;
  let escaped = false;
  for (; index < source.length; index++) {
    const ch = source[index];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === "\\") {
        escaped = true;
      } else if (ch === inString) {
        inString = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      inString = ch;
    } else if (ch === "{") {
      depth++;
    } else if (ch === "}") {
      depth--;
      if (depth === 0) {
        return source.slice(match.index, index + 1);
      }
    }
  }
  throw new Error(`Neukončená funkce ${name}.`);
}

// 1. Security & UI hardening checks
assert.match(html, /http-equiv="Content-Security-Policy"/, "index.html musí obsahovat CSP hlavičku.");
assert.ok(!html.includes("'unsafe-inline'"), "CSP nesmí používat 'unsafe-inline'.");
assert.match(html, /<link rel="stylesheet" href="styles\.css">/, "index.html musí načítat externí styles.css.");
assert.ok(!html.includes("<style>"), "index.html nesmí obsahovat inline blok <style>.");
assert.ok(pkg.build.files.includes("styles.css"), "styles.css musí být součástí balíku.");
const splashHtml = readText(path.join(root, "splash.html"));
assert.match(splashHtml, /http-equiv="Content-Security-Policy"/, "splash.html musí obsahovat CSP hlavičku.");
assert.ok(!splashHtml.includes("'unsafe-inline'") && !splashHtml.includes("<style>"), "splash.html nesmí používat inline styly.");
assert.ok(pkg.build.files.includes("splash.html") && pkg.build.files.includes("splash.css") && pkg.build.files.includes("splash.js"), "Soubory úvodní obrazovky (splash) musí být součástí balíku.");
assert.equal(pkg.desktopName, "PlanCheck.desktop", "package.json musí definovat desktopName.");
assert.equal(pkg.build.linux.syncDesktopName, true, "package.json musí mít linux.syncDesktopName: true.");
assert.match(stylesCss, /\.settings-save-toast\.visible\s*\{[^}]*pointer-events:\s*auto/, "Viditelný Undo toast musí mít pointer-events: auto.");
assert.match(html, /data-key="sign"/, "Dotyková klávesnice musí mít klávesu pro znaménko (±).");
assert.match(html, /data-key="close"/, "Dotyková klávesnice musí mít tlačítko pro skrytí.");
assert.match(main, /on\("will-navigate",\s*\(event,\s*url\)\s*=>\s*\{\s*if\s*\(url !== APP_INDEX_URL\)\s*\{\s*event\.preventDefault\(\);/, "Electron musí blokovat nechtěnou navigaci okna mimo index.html.");
assert.match(main, /on\("will-prevent-unload"/, "Electron musí povolit zavření okna bez tichého zaseknutí na beforeunload.");
assert.match(main, /on\("will-attach-webview"/, "Electron musí blokovat webview.");
assert.match(main, /setPermissionRequestHandler/, "Electron musí zamítat nevyžádaná oprávnění.");
assert.match(main, /requestSingleInstanceLock/, "Aplikace musí mít jednoinstanční zámek.");
assert.match(preload, /removeListener/, "Preload musí vracet funkci pro odhlášení IPC listeneru.");

// 2. Version synchronization across manifests and docs
const version = pkg.version;
assert.match(bootJs, new RegExp(`APP_VERSION = "${version.replace(/\./g, "\\.")}"`), "js/boot.js musí odpovídat verzi z package.json.");
assert.match(readme, new RegExp(`version-${version.replace(/\./g, "\\.")}`), "README.md badge musí odpovídat verzi z package.json.");
assert.match(manualCs, new RegExp(`Verze\\s+${version.replace(/\./g, "\\.")}`), "MANUAL.md musí odpovídat verzi z package.json.");
assert.match(manualEn, new RegExp(`Version\\s+${version.replace(/\./g, "\\.")}`), "MANUAL.en.md musí odpovídat verzi z package.json.");
assert.match(manualDe, new RegExp(`Version\\s+${version.replace(/\./g, "\\.")}`), "MANUAL.de.md musí odpovídat verzi z package.json.");

// 3. Binary & numeric tolerance evaluation in History (regression for inverted OK/NOK & 3-decimal mismatch)
{
  const ctx = {
    BINARY_CHARACTERISTIC_TYPE: "Rozměr OK / NOK",
    t: (msg, ...args) => msg.replace(/\{(\d+)\}/g, (_m, idx) => String(args[idx]))
  };
  const toNumberOrNull = vm.runInNewContext(`(${extractFunction(historyJs, "toNumberOrNull")})`, ctx);
  ctx.toNumberOrNull = toNumberOrNull;
  const measurementRowOk = vm.runInNewContext(`(${extractFunction(historyJs, "measurementRowOk")})`, ctx);
  const formatDfqDecimal = vm.runInNewContext(`(${extractFunction(directoryJs, "formatDfqDecimal")})`, ctx);
  const measurementPasses = vm.runInNewContext(`(${extractFunction(directoryJs, "measurementPasses")})`, ctx);

  // Binary: "0" = OK, "1" = NOK
  assert.equal(measurementRowOk({ characteristicType: "Rozměr OK / NOK", value: "0" }), true);
  assert.equal(measurementRowOk({ characteristicType: "Rozměr OK / NOK", value: "1" }), false);
  // Numeric: rawValue 1.0004 rounded to "1.000" must STILL evaluate as NOK against upperLimit 1.000
  assert.equal(
    measurementRowOk({ characteristicType: "Drsnost", value: "1.000", rawValue: "1.0004", lowerLimit: "0.000", upperLimit: "1.000" }),
    false
  );
  assert.equal(
    measurementRowOk({ characteristicType: "Drsnost", value: "1.000", rawValue: "1.000", lowerLimit: "0.000", upperLimit: "1.000" }),
    true
  );
  // One-sided tolerances
  assert.equal(measurementPasses({ characteristicType: "Drsnost", lowerLimit: "", upperLimit: "1.6" }, "0.8"), true);
  assert.equal(measurementPasses({ characteristicType: "Drsnost", lowerLimit: "", upperLimit: "1.6" }, "1.7"), false);
  assert.equal(measurementPasses({ characteristicType: "Vzdálenost", lowerLimit: "10.0", upperLimit: "" }, "10.5"), true);
  assert.equal(measurementPasses({ characteristicType: "Vzdálenost", lowerLimit: "10.0", upperLimit: "" }, "9.9"), false);
  // Negative zero normalization & scientific notation rejection
  assert.equal(formatDfqDecimal("-0.0001"), "0.000");
  assert.equal(formatDfqDecimal("1,25"), "1.250");
  assert.throws(() => formatDfqDecimal("1e21"));
  assert.equal(measurementPasses({ characteristicType: "Drsnost", lowerLimit: "-0.500", upperLimit: "-0.100" }, "-0,25"), true);
  assert.equal(measurementPasses({ characteristicType: "Drsnost", lowerLimit: "0", upperLimit: "1" }, "1e2"), null);
}

// 4. Windows-1250 encoding (Czech diacritics + Greek mu -> micro sign + unsupported char rejection)
{
  const ctx = {
    Uint8Array,
    t: (msg, ...args) => msg.replace(/\{(\d+)\}/g, (_m, idx) => String(args[idx]))
  };
  const encodeWindows1250 = vm.runInNewContext(`(${extractFunction(exportJs, "encodeWindows1250")})`, ctx);
  const encoded = encodeWindows1250("Měření µm μm €");
  assert.ok(encoded instanceof Uint8Array);
  assert.ok(encoded.includes(0xB5), "Mikro znak µ musí být zakódován jako 0xB5.");
  assert.equal(encoded.filter((b) => b === 0xB5).length, 2, "Řecké μ (U+03BC) se musí převést na µ (0xB5).");
  assert.throws(() => encodeWindows1250("Test 😀"), /Windows-1250/);
}

// 5. SPC metrics (s, Cp, Cpk)
{
  const PlanCheckCore = require(path.join(root, "js", "core.js"));
  const computeSpcMetrics = vm.runInNewContext(`(${extractFunction(historyJs, "computeSpcMetrics")})`, { PlanCheckCore });
  const metrics = computeSpcMetrics([10.0, 10.2, 9.8, 10.1, 9.9], 9.0, 11.0);
  assert.equal(metrics.n, 5);
  assert.equal(metrics.min, 9.8);
  assert.equal(metrics.max, 10.2);
  assert.ok(Math.abs(metrics.average - 10.0) < 1e-9);
  assert.ok(Math.abs(metrics.stdDev - Math.sqrt(0.025)) < 1e-9);
  assert.ok(Math.abs(metrics.cp - (2.0 / (6 * Math.sqrt(0.025)))) < 1e-9);
  assert.ok(Math.abs(metrics.cpk - metrics.cp) < 1e-9);

  // Single sample: no stdDev/Cp/Cpk
  const single = computeSpcMetrics([5.0], 0, 10);
  assert.equal(single.stdDev, null);
  assert.equal(single.cp, null);
  // Zero variance: stdDev = 0, no division by zero
  const flat = computeSpcMetrics([5.0, 5.0, 5.0], 0, 10);
  assert.equal(flat.stdDev, 0);
  assert.equal(flat.cp, null);
  assert.equal(flat.cpk, null);
}

// 6. Measurement archive filename sanitization (must never create ".." or hidden files)
{
  const ctx = { MEASUREMENT_FILENAME_PATTERN: /^[A-Za-z0-9][A-Za-z0-9._-]*\.json$/ };
  const sanitizeArchiveToken = vm.runInNewContext(`(${extractFunction(main, "sanitizeArchiveToken")})`, ctx);
  const safeMeasurementFilename = vm.runInNewContext(`(${extractFunction(main, "safeMeasurementFilename")})`, ctx);
  for (const serial of ["SN..01", "123.", "...", "../etc/passwd", "   ", "A/B\\C"]) {
    const token = sanitizeArchiveToken(serial);
    const filename = `20261219224749123_${token}_a1b2c3.json`;
    assert.ok(safeMeasurementFilename(filename), `Token pro „${serial}“ vytvořil neplatný název: ${filename}`);
  }
}

// 7. validateSettings rejects {i} in header K-codes
{
  const ctx = {
    t: (msg, ...args) => msg.replace(/\{(\d+)\}/g, (_m, idx) => String(args[idx]))
  };
  const validateSettings = vm.runInNewContext(`(${extractFunction(utilsJs, "validateSettings")})`, ctx);
  assert.throws(
    () => validateSettings([{ code: "K2005/{i}", value: "3", group: "header" }]),
    /nesmí obsahovat index/
  );
  assert.doesNotThrow(() => validateSettings([{ code: "K2005/{i}", value: "3", group: "characteristic" }]));
}

// 8. PDF Blob structural check (%PDF-1.4, xref, %%EOF)
async function checkPdfBlob() {
  const createPdfBlob = vm.runInNewContext(`(${extractFunction(pdfJs, "createPdfBlob")})`, {
    TextEncoder,
    Blob
  });
  const blob = createPdfBlob([new Uint8Array([0xFF, 0xD8, 0xFF, 0xD9])], 1240, 1754);
  const text = await blob.text();
  assert.ok(text.startsWith("%PDF-1.4\n"));
  assert.ok(text.includes("/Type /Catalog"));
  assert.ok(text.includes("/Kids [3 0 R]"));
  assert.ok(text.includes("xref\n"));
  assert.ok(text.trimEnd().endsWith("%%EOF"));
}

// 9. i18n multiline t(), static HTML translations, and plural helper
{
  const allJs = fs.readdirSync(path.join(root, "js"))
    .filter((f) => f.endsWith(".js"))
    .map((f) => fs.readFileSync(path.join(root, "js", f), "utf8"))
    .join("\n");
  const multilineMatches = [...allJs.matchAll(/\bt\(\s*"((?:[^"\\]|\\.)*)"/g)].map((m) => JSON.parse(`"${m[1]}"`));
  const missingMultiline = multilineMatches.filter((key) => !Object.hasOwn(i18n.EN, key));
  assert.deepEqual(missingMultiline, [], "Všechna (i víceřádková) volání t() musí mít EN překlad.");

  for (const staticKey of [
    "Školicí příručky (PDF)",
    "↵ Další",
    "Historie a analýza měření",
    "Numerická klávesnice",
    "Změnit znaménko",
    "Skrýt klávesnici",
    "Hledat (sériové č., obsluha, díl)",
    "Pouze OK",
    "Pouze NOK"
  ]) {
    assert.ok(Object.hasOwn(i18n.EN, staticKey), `Chybí EN překlad statického textu: ${staticKey}`);
  }
  assert.equal(typeof i18n.plural, "function");
  assert.equal(
    i18n.plural(1, { one: "{0} díl", few: "{0} díly", other: "{0} dílů" }, { one: "{0} part", other: "{0} parts" }),
    "1 díl"
  );
  assert.equal(
    i18n.plural(3, { one: "{0} díl", few: "{0} díly", other: "{0} dílů" }, { one: "{0} part", other: "{0} parts" }),
    "3 díly"
  );
  assert.equal(
    i18n.plural(5, { one: "{0} díl", few: "{0} díly", other: "{0} dílů" }, { one: "{0} part", other: "{0} parts" }),
    "5 dílů"
  );
}

// 10. Flatpak sandbox, AppStream metadata, icons & updater checks
assert.equal(pkg.build.flatpak.branch, "stable", "Flatpak musí používat větev stable.");
assert.ok(pkg.build.flatpak.finishArgs.includes("--socket=fallback-x11"), "Flatpak musí používat --socket=fallback-x11.");
assert.ok(!pkg.build.flatpak.finishArgs.includes("--socket=x11"), "Flatpak nesmí používat neomezený --socket=x11.");
assert.ok(pkg.build.flatpak.finishArgs.includes("--filesystem=xdg-documents/PlanCheck:create"), "Flatpak má mít zúžený přístup k Dokumenty/PlanCheck.");
{
  const metainfo = fs.readFileSync(path.join(root, "build/flatpak/io.github.gunbustercz.PlanCheck.metainfo.xml"), "utf8");
  assert.ok(metainfo.includes("<id>io.github.gunbustercz.PlanCheck</id>"), "AppStream metainfo musí obsahovat ID aplikace.");
  assert.ok(metainfo.includes("<name>PlanCheck</name>"), "AppStream metainfo musí obsahovat název PlanCheck.");
  assert.ok(metainfo.includes("<project_license>GPL-3.0-only</project_license>"), "AppStream metainfo musí obsahovat licenci GPL-3.0-only.");
  assert.ok(metainfo.includes("<screenshots>"), "AppStream metainfo musí obsahovat screenshoty.");
  assert.ok(metainfo.includes('type="oars-1.1"'), "AppStream metainfo musí obsahovat hodnocení věku OARS 1.1.");
  assert.ok(metainfo.includes(`<release version="${pkg.version}"`), `AppStream metainfo musí obsahovat release pro verzi ${pkg.version}.`);
  for (const size of [64, 128, 256, 512]) {
    const iconBuf = fs.readFileSync(path.join(root, `build/flatpak/icons/${size}x${size}/io.github.gunbustercz.PlanCheck.png`));
    assert.equal(iconBuf.subarray(0, 8).toString("hex"), "89504e470d0a1a0a", `Flatpak ikona ${size}x${size} musí být PNG.`);
    assert.equal(iconBuf.readUInt32BE(16), size, `Flatpak ikona ${size}x${size} musí mít šířku ${size} px.`);
    assert.equal(iconBuf.readUInt32BE(20), size, `Flatpak ikona ${size}x${size} musí mít výšku ${size} px.`);
  }
  const mainCode = fs.readFileSync(path.join(root, "main.cjs"), "utf8");
  assert.ok(mainCode.includes("async function checkFlatpakUpdates()"), "main.cjs musí podporovat kontrolu aktualizací pro Flatpak.");
  assert.ok(mainCode.includes("async function downloadFlatpakUpdate()"), "main.cjs musí podporovat stahování a SHA-256 ověření aktualizací Flatpak.");
  assert.ok(mainCode.includes("async function installFlatpakUpdate()"), "main.cjs musí umět otevřít stažený balíček Flatpak.");

  const png = fs.readFileSync(path.join(root, "app-icon.png"));
  assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a", "app-icon.png musí mít platnou PNG hlavičku.");
  assert.equal(png.readUInt32BE(16), 512, "app-icon.png musí mít šířku 512 px.");
  assert.equal(png.readUInt32BE(20), 512, "app-icon.png musí mít výšku 512 px.");
  const ico = fs.readFileSync(path.join(root, "app-icon.ico"));
  assert.equal(ico.readUInt16LE(0), 0, "app-icon.ico musí mít platnou ICO hlavičku.");
  assert.equal(ico.readUInt16LE(2), 1, "app-icon.ico musí být typu ICO.");
  assert.ok(ico.readUInt16LE(4) >= 7, "app-icon.ico musí obsahovat více rozlišení (min. 7).");

  // 11. v3.0.1 regression checks: training PDF freshness, SPC zero-variance boundaries, Windows-1250 detector, Flatpak portal & status
  for (const pdfFile of [
    "PlanCheck-skoleni-obsluhy-CS.pdf",
    "PlanCheck-skoleni-serizovace-a-spravce-CS.pdf",
    "PlanCheck-operator-training-EN.pdf",
    "PlanCheck-setup-admin-training-EN.pdf"
  ]) {
    const pdfRaw = fs.readFileSync(path.join(root, "docs", pdfFile), "latin1");
    assert.ok(pdfRaw.includes(`PlanCheck ${version}`), `Školicí PDF ${pdfFile} musí odpovídat aktuální verzi ${version}.`);
  }

  const win1250Helper = vm.runInNewContext(
    `(() => { ${extractFunction(exportJs, "encodeWindows1250")}\n${extractFunction(exportJs, "findUnsupportedWindows1250Chars")}\nreturn findUnsupportedWindows1250Chars; })()`,
    { Set, Map, Uint8Array, t: (msg) => msg }
  );
  assert.deepEqual([...win1250Helper(["Měření µm μm €"])], []);
  assert.deepEqual([...win1250Helper(["Test 😀"])], ["😀"]);

  const spcStatusCtx = {
    t: (msg) => msg,
    formatSpcNumber: (v) => (v == null ? "—" : String(v))
  };
  const resolveSpcCapabilityStatus = vm.runInNewContext(`(${extractFunction(pdfJs, "resolveSpcCapabilityStatus")})`, spcStatusCtx);
  const oneSidedZeroVarOk = resolveSpcCapabilityStatus(
    { n: 5, stdDev: 0, cp: null, cpk: null, average: 0.8 },
    1.33,
    5,
    5,
    { lower: NaN, upper: 1.6 }
  );
  assert.equal(oneSidedZeroVarOk.cpDisplay, "—", "Jednostranná tolerance s s=0 nesmí zobrazovat Cp = ∞.");
  assert.equal(oneSidedZeroVarOk.cpkDisplay, "∞");
  assert.equal(oneSidedZeroVarOk.tone, "ok");

  const boundaryZeroVar = resolveSpcCapabilityStatus(
    { n: 5, stdDev: 0, cp: null, cpk: null, average: 1.6 },
    1.33,
    5,
    5,
    { lower: NaN, upper: 1.6 }
  );
  assert.equal(boundaryZeroVar.cpkDisplay, "0", "Hodnota přesně na toleranční mezi s s=0 musí dát Cpk = 0, ne ∞.");
  assert.equal(boundaryZeroVar.tone, "nok");

  assert.match(exportJs, /characteristicLowerLimitType/, "Export DFQ musí podporovat zástupnou proměnnou characteristicLowerLimitType.");
  assert.match(exportJs, /code === "K2120\/\{i\}"[\s\S]*?!hasLower/, "Export DFQ musí pro prázdnou dolní mez automaticky nastavit K2120/{i} na 0.");
  assert.match(exportJs, /code === "K2121\/\{i\}"[\s\S]*?!hasUpper/, "Export DFQ musí pro prázdnou horní mez automaticky nastavit K2121/{i} na 0.");
  assert.ok(mainCode.includes("function isPortalSingleFilePath("), "main.cjs musí rozpoznat jedno-souborové cesty xdg-document-portal pro Flatpak.");
  assert.ok(!mainCode.includes('return Boolean(process.env && process.env.FLATPAK_ID) || /^\\/run\\/user\\/\\d+\\/doc\\//'), "isPortalSingleFilePath nesmí označit všechny Flatpak cesty jako single-file portal.");
  assert.ok(mainCode.includes('status: "flatpak-available"'), "checkFlatpakUpdates() musí vracet status 'flatpak-available' shodný s rendererem.");
  assert.ok(mainCode.includes("pdfRenderQueue"), "main.cjs musí serializovat generování vektorových PDF.");
  assert.ok(mainCode.includes("measurementSummaryCache"), "main.cjs musí cachovat souhrny historie měření.");
  assert.ok(mainCode.includes('"measurements:hasDuplicate"'), "main.cjs musí poskytovat rychlý IPC kanál measurements:hasDuplicate.");
  assert.ok(mainCode.includes("setDesktopName"), "main.cjs musí nastavit FLATPAK_ID desktopName pro Wayland.");
  assert.ok(bootJs.includes("function getAdminName()"), "js/boot.js musí definovat getAdminName() pro export zálohy.");
  assert.ok(exportJs.includes("formatDfqToleranceAscii"), "js/export.js musí převádět toleranci do ASCII bezpečného formátu pro Windows-1250.");
  assert.ok(pdfJs.includes("counter(page)"), "Vektorové PDF protokoly musí mít číslování stránek.");
  assert.ok(html.includes('id="export-analysis-part-pdf"'), "Stránka Analýza musí obsahovat tlačítko pro kompletní SPC PDF celého dílu.");
  assert.ok(pdfJs.includes("function buildFullPartSpcReportPdfHtml("), "js/pdf.js musí obsahovat generátor kompletního SPC PDF pro celý díl.");
  const roundedCap = resolveSpcCapabilityStatus(
    { n: 10, stdDev: 0.1, cp: 1.326, cpk: 1.326, average: 10 },
    1.33,
    10,
    10,
    { lower: 9.6, upper: 10.4 }
  );
  assert.equal(roundedCap.cpkDisplay, "1.33");
  assert.equal(roundedCap.tone, "ok", "Štítek Cpk musí odpovídat zaokrouhlené zobrazené hodnotě (1.33 >= 1.33).");
  const settingsPageIdx = html.indexOf('id="settings-page"');
  const toastIdx = html.indexOf('id="settings-save-toast"');
  const settingsEndIdx = html.indexOf("</section>", settingsPageIdx);
  assert.ok(toastIdx > settingsEndIdx || toastIdx < settingsPageIdx, "Toast notifikace #settings-save-toast musí být mimo skrytou sekci #settings-page.");
}

checkPdfBlob().then(() => {
  console.log("Kontrola regresí a bezpečnosti: OK");
}).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
