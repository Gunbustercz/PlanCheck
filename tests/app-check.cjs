"use strict";

const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const jsDir = path.join(root, "js");
const readText = (filePath) => fs.readFileSync(filePath, "utf8").replace(/\r\n/g, "\n");
const jsFiles = fs.readdirSync(jsDir).filter((name) => name.endsWith(".js")).sort();
const jsSources = jsFiles.map((name) => ({ name, source: readText(path.join(jsDir, name)) }));
const html = readText(path.join(root, "index.html"))
  + "\n" + readText(path.join(root, "styles.css"))
  + "\n" + jsSources.map(({ source }) => source).join("\n");
const main = readText(path.join(root, "main.cjs"));
const preload = readText(path.join(root, "preload.cjs"));
const packageJson = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const defaultSettings = JSON.parse(fs.readFileSync(path.join(root, "default-settings.json"), "utf8"));
const inlineScript = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)]
  .map((match) => match[1])
  .filter((script) => script.trim())
  .at(-1);

assert.ok(jsSources.length > 0, "Aplikace musí mít JS moduly v adresáři js/.");
assert.ok(packageJson.build.files.includes("js"), "Adresář js/ musí být součástí balíku.");
assert.ok(packageJson.build.files.includes("docs/*.pdf"), "Školicí PDF (docs/*.pdf) musí být součástí balíku.");
assert.ok(fs.readdirSync(path.join(root, "docs")).filter((name) => name.endsWith(".pdf")).length >= 4, "V docs/ musí být čtyři školicí PDF.");
for (const pdf of ["PlanCheck-skoleni-obsluhy-CS.pdf", "PlanCheck-skoleni-serizovace-a-spravce-CS.pdf", "PlanCheck-operator-training-EN.pdf", "PlanCheck-setup-admin-training-EN.pdf"]) {
  assert.ok(html.includes(`data-pdf-guide="${pdf}"`), `O aplikaci musí odkazovat na ${pdf}.`);
}
assert.match(main, /docs:openPdf/, "Electron musí umět otevřít zabalené PDF příručky.");
for (const { name, source } of jsSources) {
  assert.doesNotThrow(() => new vm.Script(source, { filename: name }), `JS modul ${name} musí mít platnou syntaxi.`);
}
const htmlSource = fs.readFileSync(path.join(root, "index.html"), "utf8");
for (const file of ["i18n.js", ...jsFiles]) {
  assert.ok(htmlSource.includes(`src="${file.startsWith("js/") ? file : file}"`) || htmlSource.includes(`src="js/${file}"`) || htmlSource.includes(`src="${file}"`), `index.html musí načítat ${file}.`);
}
assert.ok(!inlineScript, "Hlavní logika nesmí být inline v index.html.");
assert.match(htmlSource, /<script src="js\/app\.js"><\/script>/, "index.html musí načítat js/app.js jako poslední modul.");

// Regrese: všechny skripty musí jít spustit ve sdíleném kontextu ve stejném pořadí,
// v jakém je načítá index.html (jinak hrozí TDZ chyby mezi moduly).
{
  const stub = new Proxy(function () {}, {
    get(target, prop) { if (prop === Symbol.toPrimitive) return () => ""; return stub; },
    apply() { return stub; },
    set() { return true; },
  });
  const sharedContext = vm.createContext({
    document: stub, localStorage: stub, sessionStorage: stub, navigator: stub, indexedDB: stub,
    location: stub, history: stub, Image: stub, MutationObserver: stub, ResizeObserver: stub,
    structuredClone: (value) => JSON.parse(JSON.stringify(value)),
    fetch: () => Promise.resolve(stub), console, setTimeout, clearTimeout,
    URL, Blob: stub, FileReader: stub, crypto: stub,
    addEventListener: () => {}, removeEventListener: () => {},
    matchMedia: () => stub, getComputedStyle: () => stub,
    requestAnimationFrame: (cb) => setTimeout(cb, 0),
    devicePixelRatio: 1, innerWidth: 1280, innerHeight: 900,
  });
  sharedContext.window = sharedContext;
  sharedContext.self = sharedContext;
  const loadOrder = [...htmlSource.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
  assert.ok(loadOrder.length > 0, "index.html musí načítat externí skripty.");
  for (const file of loadOrder) {
    const source = fs.readFileSync(path.join(root, file), "utf8");
    assert.doesNotThrow(
      () => vm.runInContext(source, sharedContext, { filename: file }),
      `Skript ${file} musí jít spustit ve sdíleném kontextu po předchozích modulech (pořadí v index.html).`,
    );
  }
}
assert.doesNotMatch(html, /settings-password|exportUnlocked|pendingProtectedTab/, "Nastavení nesmí být chráněné heslem.");
assert.doesNotMatch(main, /SETTINGS_PASSWORD_HASH|verifySettingsPassword|settings:verifyPassword/, "Electron nesmí ověřovat heslo nastavení.");
assert.doesNotMatch(fs.readFileSync(path.join(root, "preload.cjs"), "utf8"), /verifySettingsPassword/, "Preload nesmí zpřístupňovat ověření hesla.");
assert.match(html, /Vrátit zpět/, "Musí existovat možnost vrátit mazání zpět.");
assert.match(html, /plancheck-zaloha-/, "Záloha musí používat nový výchozí název souboru.");
assert.match(html, /id="pdf-header-title"/, "Nastavení PDF musí umožňovat upravit hlavní nadpis.");
assert.match(html, /id="pdf-header-subtitle"/, "Nastavení PDF musí umožňovat upravit podnadpis.");
assert.doesNotMatch(html, /Artikelnummer|Zeichnungsnummer|Zeichnungsstand/, "Hlavička dílu nesmí zobrazovat německé popisky v závorkách.");
assert.deepEqual(defaultSettings.parts, [], "Výchozí instalace nesmí obsahovat předvyplněné díly.");
assert.deepEqual(defaultSettings.operators, [], "Výchozí instalace nesmí obsahovat předvyplněné obsluhy.");
assert.equal(defaultSettings.dfqSubfolderName, "", "Výchozí nastavení DFQ nesmí používat podsložku.");
assert.match(html, /id="dfq-subfolder-name"/, "Nastavení DFQ musí umožňovat zadat vlastní podsložku.");
assert.match(html, /id="save-dfq-subfolder"/, "Vlastní podsložku DFQ musí jít uložit samostatným tlačítkem.");
assert.match(html, /data\.dfqSubfolderName = legacySubfolderSetting \? "FG4" : ""/, "Starší zálohy s volbou FG4 musí zůstat kompatibilní.");
assert.match(html, /LEGACY_DFQ_USE_FG4_SUBFOLDER_STORAGE_KEY\) === "true" \? "FG4" : ""/, "Starší nastavení FG4 musí zůstat kompatibilní.");
assert.match(html, /DFQ_SUBFOLDER_NAME_STORAGE_KEY, data\.dfqSubfolderName/, "Záloha musí obnovit nastavení vlastní podsložky.");
assert.match(html, /dfqParentPath,\s*dfqSubfolderName,/, "Export zálohy musí obsahovat nastavení vlastní podsložky.");
assert.match(html, /kind === "dfq" && subfolderName\s*\?\s*await directory\.getDirectoryHandle\(subfolderName, \{ create: true \}\)/, "Prohlížeč musí vytvořit zadanou podsložku pouze pokud není prázdná.");
assert.match(main, /if \(subfolderName\) \{\s*directoryPath = path\.join\(directoryPath, subfolderName\)/, "Electron musí vytvořit zadanou podsložku pouze pokud není prázdná.");
assert.match(preload, /writeFile: \(kind, filename, data, subfolderName\)/, "Preload musí předat název podsložky do Electronu.");
assert.match(html, /function updateMeasurementAvailability/, "Prázdný seznam dílů a obsluh musí zobrazit pokyny pro první nastavení.");
assert.doesNotMatch(html, /Statorhuelse|Koranda Štěpán|Bartošík Pavel|Nagy Petr|Chlup Jan/, "Výchozí kód nesmí obsahovat původní díly ani jména obsluh.");
assert.match(html, /function persistPdfHeader/, "Hlavička PDF musí mít vlastní ukládání.");
assert.match(html, /pdfHeaderTitle,\s*pdfHeaderSubtitle/, "Záloha musí obsahovat upravenou hlavičku PDF.");
assert.match(html, /function wrapCanvasText/, "PDF generátor musí mít zalamování textu.");
assert.match(html, /context\.imageSmoothingQuality = "high"/, "PDF musí používat kvalitní vykreslování.");
assert.match(main, /electron-updater/, "Electron musí obsahovat infrastrukturu aktualizací.");
assert.match(html, /PlanCheck/, "Aplikace musí používat nový název PlanCheck.");
const appHeader = html.match(/<header class="app-topbar">([\s\S]*?)<\/header>/)?.[1];
assert.ok(appHeader, "Aplikace musí mít hlavní hlavičku.");
assert.doesNotMatch(appHeader, /Zkušební plán|Prüfplan/, "Hlavní hlavička nesmí zobrazovat název zkušebního plánu.");
assert.match(appHeader, /class="company-logo"/, "Hlavní hlavička musí obsahovat logo aplikace.");
assert.match(html, /about-license/, "Licence musí být dostupná v záložce O aplikaci.");
const kofiLink = html.match(/<a id="support-ko-fi"([^>]+)>/);
assert.ok(kofiLink, "V záložce O aplikaci musí být odkaz na podporu přes Ko-fi.");
assert.match(kofiLink[1], /href="https:\/\/ko-fi\.com\/V1A12C5ZHD"/, "Odkaz na Ko-fi musí odpovídat profilu autora.");
assert.match(kofiLink[1], /target="_blank"[^>]*rel="noopener noreferrer"/, "Ko-fi se musí otevřít odděleně a bez oprávnění k původnímu oknu.");
assert.doesNotMatch(html, /id="kofiframe"/, "V okně O aplikaci nesmí být vložený Ko-fi iframe.");
assert.match(main, /Menu\.setApplicationMenu\(null\)/, "Aplikace nesmí zobrazovat nativní aplikační menu.");
assert.match(main, /autoHideMenuBar:\s*true/, "Nativní menu musí zůstat skryté i ve Windows.");
assert.match(main, /setWindowOpenHandler/, "Externí odkaz musí být otevřen v systémovém prohlížeči.");
assert.doesNotMatch(html, /language-select/, "Přepínač jazyků nesmí být součástí aplikace.");
assert.match(html, /id="text-prompt-dialog"/, "Vstupní dialog musí fungovat i v Electronu.");
assert.doesNotMatch(html, /window\.prompt/, "Textové vstupy nesmí záviset na nativním promptu.");
assert.doesNotMatch(html, /Zkušební plán|Prüfplan/, "Výchozí hlavička PDF nesmí obsahovat starý název.");
assert.match(main, /downloadPortableUpdate/, "Portable verze musí podporovat automatickou aktualizaci ZIP.");
assert.ok(packageJson.build.files.includes("index.html"), "Hlavní stránka musí být součástí Windows balíku.");
assert.match(main, /loadFile\(path\.join\(__dirname, "index\.html"\)\)/, "Electron musí načítat hlavní stránku aplikace.");

const i18n = require(path.join(root, "i18n.js"));
const wrappedKeys = [...html.matchAll(/\bt\("((?:[^"\\]|\\.)*)"/g)].map((match) => JSON.parse(`"${match[1]}"`));
const untranslated = wrappedKeys.filter((key) => !Object.hasOwn(i18n.EN, key));
assert.deepStrictEqual(untranslated, [], "Každý řetězec t() musí mít anglický překlad.");
const untranslatedDe = wrappedKeys.filter((key) => !Object.hasOwn(i18n.DE, key));
assert.deepStrictEqual(untranslatedDe, [], "Každý řetězec t() musí mít německý překlad.");
const missingDeFromEn = Object.keys(i18n.EN).filter((key) => !Object.hasOwn(i18n.DE, key));
assert.deepStrictEqual(missingDeFromEn, [], "Každý klíč v i18n.EN musí mít i německý překlad v i18n.DE.");
assert.ok(fs.existsSync(path.join(root, "MANUAL.en.md")), "Musí existovat anglický manuál.");
assert.ok(fs.existsSync(path.join(root, "MANUAL.de.md")), "Musí existovat německý manuál.");
assert.ok(packageJson.build.files.includes("i18n.js") && packageJson.build.files.includes("MANUAL.en.md") && packageJson.build.files.includes("MANUAL.de.md"), "Jazykové soubory musí být součástí balíku.");
assert.match(html, /id="toggle-language"/, "Aplikace musí mít přepínač jazyka.");
assert.match(html, /id="generate-dfq"/, "Nastavení DFQ musí obsahovat přepínač generování souboru DFQ.");
assert.match(html, /id="generate-pdf"/, "Nastavení PDF musí obsahovat přepínač generování protokolu PDF.");
assert.match(html, /id="update-progress"/, "Aplikace musí obsahovat ukazatel průběhu stahování aktualizace.");
assert.match(html, /onUpdateProgress/, "Aplikace musí ošetřovat průběh stahování aktualizace.");
assert.match(main, /download-progress/, "Electron musí předávat průběh stahování aktualizace.");
assert.match(main, /updates:progress/, "Electron musí posílat průběh stahování (updates:progress).");
assert.match(main, /async function downloadPortableUpdate[\s\S]*?updates:progress/, "Portable aktualizace musí hlásit průběh stahování ZIP.");
assert.match(preload, /onUpdateProgress/, "Preload musí zpřístupnit průběh stahování aktualizace.");
assert.match(main, /app\.getPath\("documents"\)[\s\S]*?PlanCheck[\s\S]*?measurements/, "Výchozí složka měření musí být Dokumenty/PlanCheck/measurements, ne Program Files.");
assert.match(main, /DIRECTORY_KINDS = new Set\(\[[^\]]*"measurements"/, "Nastavení musí umožnit vlastní složku archivu měření.");
assert.match(html, /id="choose-measurements-directory"/, "Nastavení musí obsahovat výběr složky archivu měření.");
assert.match(html, /id="reset-measurements-directory"/, "Nastavení musí obsahovat obnovu výchozí složky měření.");
assert.match(html, /#history-page \.settings-tab-group \{ grid-template-columns: minmax\(0, 1fr\); \}/, "Taby historie musí být na plnou šířku (ne v úzkém sloupci).");
assert.match(html, /\.toggle-field input\.switch\s*\{[^}]*min-height: 0/, "Přepínač musí mít min-height: 0 (jinak je z něj kolečko).");
assert.match(html, /#measurement-detail-modal \.preview-dialog \{ width: min\(980px/, "Detail měření musí mít širší okno, aby tabulka nepřetékala.");
assert.match(html, /id="create-pdf-from-history"/, "Detail měření v historii musí umožnit vytvořit PDF protokol.");
assert.match(html, /function niceStep\(/, "Graf analýzy musí mít algoritmus na hezké hodnoty osy Y.");
assert.match(html, /fillText\(String\(index \+ 1\)/, "Osa X grafu musí ukazovat čísla měření (1,2,3…).");
assert.match(html, /GENERATE_DFQ_STORAGE_KEY, data\.generateDfq/, "Záloha musí obsahovat přepínač generování DFQ.");
assert.match(html, /GENERATE_PDF_STORAGE_KEY, data\.generatePdf/, "Záloha musí obsahovat přepínač generování PDF.");
assert.match(html, /drawBrandLogo = \(context/, "PDF musí používat logo aplikace.");

function checkCharacteristicTypes() {
  const extract = (name, next) => {
    const start = html.indexOf(`function ${name}(`);
    const end = html.indexOf(`\n    function ${next}(`, start);
    assert.ok(start >= 0, `Nelze najít funkci ${name}.`);
    return html.slice(start, end > start ? end : undefined);
  };
  const binaryType = "Rozměr OK / NOK";
  const defaults = defaultSettings.characteristicTypeK2009;
  const context = {
    BINARY_CHARACTERISTIC_TYPE: binaryType,
    builtinCharacteristicTypes: Object.keys(defaults),
    t: (message, ...args) => message.replace(/\{(\d+)\}/g, (_match, index) => String(args[index])),
    safeLine: (value) => value.trim(),
    structuredClone,
    dfqSettingsLoadError: "",
    characteristicFields: [],
    characteristicTypeK2009: defaults
  };
  context.formatDfqDecimal = vm.runInNewContext(`(${extract("formatDfqDecimal", "measurementPasses")})`, context);
  const validateTypes = vm.runInNewContext(`(${extract("validateCharacteristicTypeK2009", "loadCharacteristicTypeK2009")})`, context);
  const legacy = { ...defaults };
  delete legacy[binaryType];
  const migrated = validateTypes(legacy);
  assert.equal(migrated[binaryType], "");
  assert.equal(migrated.Drsnost, "150");
  assert.equal(validateTypes({ ...migrated, "Vlastní typ": "999" })["Vlastní typ"], "999");
  assert.throws(() => validateTypes({ ...migrated, "Vlastní typ": "-1" }));
  assert.throws(() => validateTypes({ ...migrated, drsnost: "5" }));
  assert.throws(() => validateTypes({ ...migrated, Drsnost: "" }));

  const validateCharacteristics = vm.runInNewContext(`(${extract("validateCharacteristics", "showSettingsTab")})`, context);
  const binary = {
    number: "1", name: "Kontrola", characteristicType: binaryType,
    unit: "", lowerLimit: "", upperLimit: "", nominalValue: ""
  };
  const custom = {
    number: "2", name: "Tvar", characteristicType: "Vlastní typ",
    unit: "mm", lowerLimit: "0", upperLimit: "2", nominalValue: "1"
  };
  const types = validateTypes({ ...migrated, "Vlastní typ": "999" });
  validateCharacteristics([binary, custom], types);
  assert.equal(binary.unit, "");
  assert.equal(binary.lowerLimit, "0.000");
  assert.equal(binary.upperLimit, "0.000");
  assert.equal(binary.nominalValue, "0.000");
  assert.throws(() => validateCharacteristics([{ ...custom, characteristicType: "Neznámý" }], types));
  const passes = vm.runInNewContext(`(${extract("measurementPasses", "updateToleranceStatus")})`, context);
  assert.equal(passes(binary, "0"), true);
  assert.equal(passes(binary, "1"), false);
  assert.equal(passes(binary, ""), null);
  assert.equal(passes(binary, "2"), null);
  assert.equal(passes(custom, "2"), true);
  assert.equal(passes(custom, "3"), false);

  context.currentPart = () => ({ characteristics: [binary, custom] });
  context.form = { elements: { "value-1": { value: "0" }, "value-2": { value: "1" } } };
  const readMeasurements = vm.runInNewContext(`(${extract("readMeasurements", "formatDfqDecimal")})`, context);
  const rows = readMeasurements();
  assert.equal(rows[0].value, "0");
  assert.equal(rows[1].value, "1.000");
  context.form.elements["value-1"].value = "";
  assert.throws(() => readMeasurements(), /OK nebo NOK/);
  context.form.elements["value-1"].value = "1";
  assert.equal(readMeasurements()[0].value, "1");

  context.characteristicTypeK2009 = types;
  context.dfqSettings = structuredClone(defaultSettings.dfqSettings);
  context.validateSettings = vm.runInNewContext(`(${extract("validateSettings", "createDfq")})`, context);
  context.createDfqTypeSettings = vm.runInNewContext(`(${extract("createDfqTypeSettings", "validateDfqTypeSettings")})`, context);
  context.validateDfqTypeSettings = vm.runInNewContext(`(${extract("validateDfqTypeSettings", "loadDfqTypeSettings")})`, context);
  context.migrateK2004 = vm.runInNewContext(`(${extract("migrateK2004", "configureQdasProfiles")})`, context);
  const unitStart = html.indexOf("function migrateCharacteristicUnitSettings(");
  const unitEnd = html.indexOf("\n    const characteristicFields", unitStart);
  assert.ok(unitStart >= 0 && unitEnd > unitStart);
  context.migrateCharacteristicUnitSettings = vm.runInNewContext(`(${html.slice(unitStart, unitEnd)})`, context);
  context.configureQdasProfiles = vm.runInNewContext(`(${extract("configureQdasProfiles", "migrateUpperToleranceSettings")})`, context);
  context.migrateUpperToleranceSettings = vm.runInNewContext(`(${extract("migrateUpperToleranceSettings", "validateFilenameTemplate")})`, context);
  context.dfqTypeSettings = context.createDfqTypeSettings(context.dfqSettings, types);
  ({ settings: context.dfqSettings, typeSettings: context.dfqTypeSettings } =
    context.configureQdasProfiles(context.dfqSettings, context.dfqTypeSettings));
  const defaultStart = html.indexOf("const defaultSettings = [");
  const defaultEnd = html.indexOf("\n\n    function migrateCharacteristicToleranceSettings", defaultStart);
  const appDefaults = vm.runInNewContext(`(() => { ${html.slice(defaultStart, defaultEnd)}; return defaultSettings; })()`, context);
  assert.equal(appDefaults.find((item) => item.code === "K2121/{i}").value, "1");
  context.dfqTypeSettings[binaryType].find((item) => item.code === "K2008/{i}").value = "atributivni";
  context.dfqTypeSettings["Vlastní typ"].find((item) => item.code === "K2008/{i}").value = "ciselny";
  context.dfqTypeSettings[binaryType].push({ code: "K0002/{i}", value: "attr", group: "result" });
  const placeholders = [...JSON.stringify(defaultSettings.dfqSettings).matchAll(/\{\{([a-zA-Z][a-zA-Z0-9]*)\}\}/g)];
  context.readHeaderValues = () => Object.fromEntries(placeholders.map((match) => [match[1], ""]));
  context.formatTimestamp = () => "2026-01-01/12:00:00";
  context.renderTemplate = vm.runInNewContext(`(${extract("renderTemplate", "createDfq")})`, context);
  const createDfq = vm.runInNewContext(`(${extract("createDfq", "encodeWindows1250")})`, context);
  const dfq = createDfq(readMeasurements(), new Date());
  assert.match(dfq, /K2009\/1 \r\n/);
  assert.match(dfq, /K2009\/2 999\r\n/);
  assert.match(dfq, /K2004\/1 1\r\n/);
  assert.match(dfq, /K2004\/2 0\r\n/);
  assert.doesNotMatch(dfq, /K2004\/0 /);
  assert.match(dfq, /K8500\/1 1\r\n/);
  assert.match(dfq, /K8501\/1 1\r\n/);
  assert.match(dfq, /K8503\/1 2\r\n/);
  assert.match(dfq, /K0020\/1 1000\r\nK0021\/1 1\r\nK0001\/2 1\.000\r\n/);
  assert.doesNotMatch(dfq, /K0001\/1 /);
  assert.doesNotMatch(dfq, /K2110\/1 /);
  assert.doesNotMatch(dfq, /K2121\/1 /);
  assert.match(dfq, /K2111\/2 2\.000\r\n/);
  assert.match(dfq, /K2121\/2 1\r\n/);
  assert.doesNotMatch(dfq, /K2213\/[12] /);
  assert.match(dfq, /K2142\/2 mm\r\n/);
  assert.ok(dfq.indexOf("K0001/2 ") < dfq.indexOf("K0004/1 "));
  assert.match(dfq, /K2008\/1 atributivni\r\n/);
  assert.match(dfq, /K2008\/2 ciselny\r\n/);
  assert.match(dfq, /K0002\/1 attr\r\n/);
  assert.doesNotMatch(dfq, /K0002\/2 /);
  context.form.elements["value-1"].value = "0";
  assert.match(createDfq(readMeasurements(), new Date()), /K0020\/1 1000\r\nK0021\/1 0\r\n/);
  const secondBinary = { ...readMeasurements()[0], index: 3, value: "1" };
  const mixedDfq = createDfq([...readMeasurements(), secondBinary], new Date());
  assert.match(mixedDfq, /K0020\/1 1000\r\nK0021\/1 0\r\nK0001\/2 1\.000\r\nK0020\/3 1000\r\nK0021\/3 1\r\n/);
  assert.ok(mixedDfq.indexOf("K0021/3 ") < mixedDfq.indexOf("K0004/1 "));

  const headerFirst = context.dfqSettings.findIndex((item) => item.code === "K1001");
  const headerSecond = context.dfqSettings.findIndex((item) => item.code === "K1002");
  [context.dfqSettings[headerFirst], context.dfqSettings[headerSecond]] = [context.dfqSettings[headerSecond], context.dfqSettings[headerFirst]];
  const binaryFields = context.dfqTypeSettings[binaryType];
  const typeFirst = binaryFields.findIndex((item) => item.code === "K2008/{i}");
  const typeSecond = binaryFields.findIndex((item) => item.code === "K2009/{i}");
  [binaryFields[typeFirst], binaryFields[typeSecond]] = [binaryFields[typeSecond], binaryFields[typeFirst]];
  const orderedDfq = createDfq(readMeasurements(), new Date());
  assert.ok(orderedDfq.indexOf("K1002 ") < orderedDfq.indexOf("K1001 "));
  assert.ok(orderedDfq.indexOf("K2009/1 ") < orderedDfq.indexOf("K2008/1 "));

  Object.assign(context, {
    defaultCharacteristicTypeK2009: defaults,
    defaultOperators: [],
    DEFAULT_FILENAME_TEMPLATE: "{{partName}}",
    DEFAULT_PDF_FILENAME_TEMPLATE: "{{partName}}",
    DEFAULT_PDF_HEADER_TITLE: "Protokol",
    DEFAULT_PDF_HEADER_SUBTITLE: "",
    DEFAULT_DFQ_PARENT_PATH: "D:\\output",
    characteristicFields: Object.keys(binary).map((field) => [field, field]),
    headerFields: [],
    validateFilenameTemplate: (value) => value,
    validatePdfHeaderText: (value) => value,
    validateDfqSubfolderName: (value) => value,
    validateCharacteristicTypeK2009: validateTypes,
    validateCharacteristics,
    migrateCharacteristicUnits: () => {},
    migrateCharacteristicNominal: () => {}
  });
  context.migrateCharacteristicToleranceSettings = vm.runInNewContext(`(${extract("migrateCharacteristicToleranceSettings", "migrateCharacteristicUnitSettings")})`, context);
  context.characteristicTypeK2009 = defaults;
  const validateBackup = vm.runInNewContext(`(${extract("validateBackup", "persistDfqConfiguration")})`, context);
  const backup = {
    format: "schlote-dfq-settings", version: 1, selectedPartId: "part",
    parts: [{ id: "part", name: "Díl", header: {}, characteristics: [binary, custom] }],
    dfqSettings: structuredClone(defaultSettings.dfqSettings), characteristicTypeK2009: types
  };
  const restored = validateBackup(structuredClone(backup));
  assert.equal(restored.characteristicTypeK2009["Vlastní typ"], "999");
  assert.equal(restored.parts[0].characteristics[0].unit, "");
  const invalidBackup = structuredClone(backup);
  delete invalidBackup.characteristicTypeK2009["Vlastní typ"];
  assert.throws(() => validateBackup(invalidBackup), /podporovaný typ/);
  const oldBackup = { ...structuredClone(backup), parts: [], selectedPartId: "", characteristicTypeK2009: legacy };
  oldBackup.dfqSettings = oldBackup.dfqSettings.filter((item) => !["K2004/{i}", "K2142/{i}"].includes(item.code));
  oldBackup.dfqSettings.push({ code: "K2004/0", value: "42", group: "header" });
  oldBackup.dfqSettings.push({ code: "K2141/{i}", value: "{{unit}}", group: "characteristic" });
  oldBackup.dfqSettings.push({ code: "K2213/{i}", value: "{{measurementValue}}", group: "characteristic" });
  oldBackup.dfqSettings.find((item) => item.code === "K2001/{i}").value = "";
  oldBackup.dfqSettings.find((item) => item.code === "K2110/{i}").value = "42";
  oldBackup.dfqSettings.find((item) => item.code === "K2009/{i}").value = "150";
  oldBackup.dfqSettings.push({ code: "K2141/{i}", value: "42", group: "characteristic" });
  const restoredLegacy = validateBackup(oldBackup);
  assert.ok(!restoredLegacy.dfqSettings.some((item) => item.code === "K2004/0"));
  assert.equal(restoredLegacy.dfqTypeSettings[binaryType].find((item) => item.code === "K2004/{i}").value, "1");
  assert.equal(restoredLegacy.dfqTypeSettings.Drsnost.find((item) => item.code === "K2004/{i}").value, "0");
  assert.equal(restoredLegacy.dfqTypeSettings.Drsnost.find((item) => item.code === "K2142/{i}").value, "{{unit}}");
  assert.equal(restoredLegacy.dfqTypeSettings.Drsnost.find((item) => item.code === "K2001/{i}").value, "{{characteristicNumber}}");
  assert.ok(!restoredLegacy.dfqTypeSettings.Drsnost.some((item) => item.code === "K2213/{i}"));
  assert.equal(restoredLegacy.dfqTypeSettings[binaryType].find((item) => item.code === "K0020/{i}").value, "1000");
  assert.equal(restoredLegacy.dfqTypeSettings[binaryType].find((item) => item.code === "K0021/{i}").value, "{{measurementValue}}");
  assert.equal(restoredLegacy.characteristicTypeK2009[binaryType], "");
  assert.equal(restoredLegacy.dfqTypeSettings[binaryType].find((item) => item.code === "K2008/{i}").value, "");
  assert.equal(restoredLegacy.dfqTypeSettings[binaryType].find((item) => item.code === "K2110/{i}").value, "42");
  assert.equal(restoredLegacy.dfqTypeSettings[binaryType].find((item) => item.code === "K2009/{i}").value, "150");
  assert.equal(restoredLegacy.dfqTypeSettings[binaryType].find((item) => item.code === "K2141/{i}").value, "42");

  const newBackup = { ...structuredClone(backup), version: 4, dfqSettings: structuredClone(context.dfqSettings), dfqTypeSettings: structuredClone(context.dfqTypeSettings) };
  const restoredNew = validateBackup(structuredClone(newBackup));
  assert.equal(restoredNew.dfqSettings[headerFirst].code, "K1002");
  assert.equal(restoredNew.dfqTypeSettings[binaryType][typeFirst].code, "K2009/{i}");
  assert.equal(restoredNew.dfqTypeSettings[binaryType].find((item) => item.code === "K2008/{i}").value, "atributivni");
  assert.equal(restoredNew.dfqTypeSettings["Vlastní typ"].find((item) => item.code === "K2008/{i}").value, "ciselny");
  const oldToleranceBackup = structuredClone(newBackup);
  oldToleranceBackup.version = 3;
  const upperFlag = (fields) => fields.find((item) => item.code === "K2121/{i}");
  upperFlag(oldToleranceBackup.dfqSettings).value = "";
  upperFlag(oldToleranceBackup.dfqTypeSettings.Drsnost).value = "";
  upperFlag(oldToleranceBackup.dfqTypeSettings["Vlastní typ"]).value = "2";
  oldToleranceBackup.dfqTypeSettings[binaryType].push({ code: "K2121/{i}", value: "", group: "characteristic" });
  const restoredTolerance = validateBackup(oldToleranceBackup);
  assert.equal(upperFlag(restoredTolerance.dfqSettings).value, "1");
  assert.equal(upperFlag(restoredTolerance.dfqTypeSettings.Drsnost).value, "1");
  assert.equal(upperFlag(restoredTolerance.dfqTypeSettings["Vlastní typ"]).value, "2");
  assert.equal(upperFlag(restoredTolerance.dfqTypeSettings[binaryType]).value, "");
  assert.equal(context.migrateUpperToleranceSettings(restoredTolerance.dfqSettings, restoredTolerance.dfqTypeSettings), false);
  const explicitNoLimit = structuredClone(newBackup);
  explicitNoLimit.version = 3;
  upperFlag(explicitNoLimit.dfqTypeSettings.Drsnost).value = "0";
  assert.equal(upperFlag(validateBackup(explicitNoLimit).dfqTypeSettings.Drsnost).value, "0");
  const deliberatelyBlank = structuredClone(newBackup);
  upperFlag(deliberatelyBlank.dfqTypeSettings.Drsnost).value = "";
  assert.equal(upperFlag(validateBackup(deliberatelyBlank).dfqTypeSettings.Drsnost).value, "");
  const noUpperMapping = structuredClone(newBackup);
  noUpperMapping.version = 3;
  upperFlag(noUpperMapping.dfqTypeSettings.Drsnost).value = "";
  noUpperMapping.dfqTypeSettings.Drsnost.find((item) => item.code === "K2111/{i}").value = "";
  assert.equal(upperFlag(validateBackup(noUpperMapping).dfqTypeSettings.Drsnost).value, "");
  const oldTypeBackup = structuredClone(newBackup);
  oldTypeBackup.version = 2;
  oldTypeBackup.dfqSettings.push({ code: "K2004/0", value: "42", group: "header" });
  oldTypeBackup.dfqTypeSettings.Drsnost.splice(oldTypeBackup.dfqTypeSettings.Drsnost.findIndex((item) => item.code === "K2004/{i}"), 1);
  const restoredTypeBackup = validateBackup(oldTypeBackup);
  assert.equal(restoredTypeBackup.dfqTypeSettings.Drsnost.find((item) => item.code === "K2004/{i}").value, "0");
  assert.equal(restoredTypeBackup.dfqTypeSettings[binaryType].find((item) => item.code === "K2004/{i}").value, "1");
  assert.ok(!restoredTypeBackup.dfqSettings.some((item) => item.code === "K2004/0"));
  const migratedAgain = context.migrateK2004(restoredTypeBackup.dfqSettings, restoredTypeBackup.dfqTypeSettings);
  assert.deepEqual(migratedAgain.typeSettings, restoredTypeBackup.dfqTypeSettings);
  const withoutK2004 = structuredClone(newBackup);
  withoutK2004.dfqSettings = withoutK2004.dfqSettings.filter((item) => item.code !== "K2004/{i}");
  for (const fields of Object.values(withoutK2004.dfqTypeSettings)) {
    const index = fields.findIndex((item) => item.code === "K2004/{i}");
    fields.splice(index, 1);
  }
  const restoredWithoutK2004 = validateBackup(withoutK2004);
  assert.ok(!restoredWithoutK2004.dfqTypeSettings.Drsnost.some((item) => item.code === "K2004/{i}"));
  const missingType = structuredClone(newBackup);
  delete missingType.dfqTypeSettings[binaryType];
  assert.throws(() => validateBackup(missingType), /typy charakteristik není platné/);
  const badGroup = structuredClone(newBackup);
  badGroup.dfqTypeSettings[binaryType][0].group = "header";
  assert.throws(() => validateBackup(badGroup), /typy charakteristik není platné/);
  const missingK2009 = structuredClone(newBackup);
  delete missingK2009.characteristicTypeK2009;
  assert.throws(() => validateBackup(missingK2009), /K2009 není platné/);
  const exactBackup = structuredClone(newBackup);
  exactBackup.dfqSettings.find((item) => item.code === "K1002").value = "";
  exactBackup.dfqTypeSettings[binaryType].find((item) => item.code === "K2009/{i}").value = "150";
  exactBackup.dfqTypeSettings[binaryType].find((item) => item.code === "K8500/{i}").value = "7";
  const exactRestored = validateBackup(exactBackup);
  assert.equal(exactRestored.dfqSettings.find((item) => item.code === "K1002").value, "");
  assert.equal(exactRestored.dfqTypeSettings[binaryType].find((item) => item.code === "K2009/{i}").value, "150");
  assert.equal(exactRestored.dfqTypeSettings[binaryType].find((item) => item.code === "K8500/{i}").value, "7");

  const store = new Map([
    ["shared", "old-shared"], ["types", "old-types"], ["version", "old-version"], ["filename", "old-name"],
    ["k2009", "old-k2009"], ["subfolder", "old-subfolder"]
  ]);
  let failOnce = true;
  Object.assign(context, {
    DFQ_SHARED_SETTINGS_STORAGE_KEY: "shared",
    DFQ_TYPE_SETTINGS_STORAGE_KEY: "types",
    DFQ_PROFILE_VERSION_STORAGE_KEY: "version",
    FILENAME_TEMPLATE_STORAGE_KEY: "filename",
    CHARACTERISTIC_TYPE_K2009_STORAGE_KEY: "k2009",
    DFQ_SUBFOLDER_NAME_STORAGE_KEY: "subfolder",
    localStorage: {
      getItem: (key) => store.get(key) ?? null,
      setItem: (key, value) => {
        if (key === "k2009" && failOnce) {
          failOnce = false;
          throw new Error("storage failure");
        }
        store.set(key, value);
      },
      removeItem: (key) => store.delete(key)
    }
  });
  const persist = vm.runInNewContext(`(${extract("persistDfqConfiguration", "persistPdfHeader")})`, context);
  assert.throws(() => persist([], "new-name", types, "", context.dfqTypeSettings), /storage failure/);
  assert.deepEqual([...store.values()], ["old-shared", "old-types", "old-version", "old-name", "old-k2009", "old-subfolder"]);
}

checkCharacteristicTypes();

function checkTouchMode() {
  const start = html.indexOf("function setTouchMode(");
  const end = html.indexOf("\n    setTouchMode(", start);
  assert.ok(start >= 0 && end > start);
  const saved = new Map();
  const label = { textContent: "" };
  const context = {
    TOUCH_MODE_STORAGE_KEY: "touch",
    measurementPage: { dataset: {} },
    touchModeButton: {
      setAttribute: (_name, value) => { context.pressed = value; },
      querySelector: () => label
    },
    localStorage: { setItem: (key, value) => saved.set(key, value) },
    touchModeStatus: { hidden: true },
    t: (message, value) => message.replace("{0}", value)
  };
  const setTouchMode = vm.runInNewContext(`(${html.slice(start, end)})`, context);
  setTouchMode(true);
  assert.equal(saved.get("touch"), "on");
  assert.equal(context.measurementPage.dataset.touchMode, "on");
  assert.equal(context.pressed, "true");
  assert.equal(label.textContent, "Zapnuto");
  setTouchMode(false, false);
  assert.equal(saved.get("touch"), "on");
  assert.equal(context.measurementPage.dataset.touchMode, "off");
  context.localStorage.setItem = () => { throw new Error("storage failure"); };
  setTouchMode(true);
  assert.equal(context.measurementPage.dataset.touchMode, "off");
  assert.equal(context.touchModeStatus.hidden, false);
  assert.match(context.touchModeStatus.textContent, /storage failure/);
  setTouchMode(false);
  assert.equal(context.touchModeStatus.hidden, false);
  context.localStorage.setItem = (key, value) => saved.set(key, value);
  setTouchMode(true);
  assert.equal(context.touchModeStatus.hidden, true);
}

checkTouchMode();

async function checkPdfClasses() {
  const start = html.indexOf("function wrapCanvasText(");
  const end = html.indexOf("\n    function displayPdfPreview(", start);
  assert.ok(start >= 0 && end > start);
  const pages = [];
  const noop = () => {};
  const context = {
    PlanCheckI18n: { locale: "cs-CZ" },
    BINARY_CHARACTERISTIC_TYPE: "Rozměr OK / NOK",
    pdfHeaderTitle: "Protokol",
    pdfHeaderSubtitle: "",
    t: (message, ...args) => message.replace(/\{(\d+)\}/g, (_match, index) => String(args[index])),
    displayCharacteristicType: (type) => type,
    measurementPasses: (_row, value) => value === "0" ? true : value === "1" ? false : null,
    Path2D: class {},
    createPdfBlob: (images) => images.length,
    document: {
      createElement: () => {
        const text = [];
        pages.push(text);
        const drawing = {
          save: noop, restore: noop, beginPath: noop, roundRect: noop, fill: noop,
          translate: noop, scale: noop, arc: noop, stroke: noop, fillRect: noop,
          strokeRect: noop, moveTo: noop, lineTo: noop,
          measureText: (value) => ({ width: String(value).length * 10 }),
          fillText: (value, x, y) => text.push({ value: String(value), x, y })
        };
        return {
          getContext: () => drawing,
          toBlob: (callback) => callback({ arrayBuffer: async () => new Uint8Array([1]).buffer })
        };
      }
    }
  };
  const createPdf = vm.runInNewContext(`(() => { ${html.slice(start, end)}; return createPdf; })()`, context);
  const longClass = "A".repeat(900) + "END";
  const rows = [
    { number: "1", name: "Rozměr", class: "N", characteristicType: "Drsnost", lowerLimit: "0", upperLimit: "2", unit: "mm", value: "0" },
    { number: "2", name: "Kontrola", class: "C", characteristicType: "Rozměr OK / NOK", value: "1" },
    { number: "3", name: "Dlouhá třída", class: longClass, characteristicType: "Drsnost", lowerLimit: "0", upperLimit: "2", unit: "mm", value: "0" }
  ];
  const pageCount = await createPdf(rows, new Date("2026-01-01T12:00:00Z"), {});
  assert.ok(pageCount > 1, "Dlouhá třída musí pokračovat na dalších stránkách.");
  const classColumn = pages[0].find((item) => item.value === "Třída");
  assert.ok(classColumn);
  const classText = pages.flat().filter((item) => item.x === classColumn.x && item.y < 1640 && item.value !== "Třída").map((item) => item.value).join("");
  assert.ok(classText.includes("N") && classText.includes("C") && classText.includes(longClass));
  assert.ok(pages.flat().some((item) => item.value === "NOK"));
  assert.ok(pages.flat().filter((item) => item.x === classColumn.x).every((item) => item.y < 1640));
}

async function checkOutputDirectories() {
  const writes = [];
  const directory = (name) => ({
    queryPermission: async () => "granted",
    getDirectoryHandle: async (child) => {
      writes.push(`mkdir:${child}`);
      return directory(child);
    },
    getFileHandle: async (filename) => ({
      createWritable: async () => ({
        write: async () => writes.push(`write:${name}/${filename}`),
        close: async () => {}
      })
    })
  });
  const browserStart = html.indexOf("async function saveToSelectedDirectory(");
  const browserEnd = html.indexOf("\n    function downloadBlob(", browserStart);
  assert.ok(browserStart >= 0 && browserEnd > browserStart);
  const save = vm.runInNewContext(`(${html.slice(browserStart, browserEnd)})`, {
    window: {}, dfqSubfolderName: ""
  });
  const target = directory("root");
  await save(new Blob(["data"]), "direct.dfq", target, "dfq", "");
  await save(new Blob(["data"]), "nested.dfq", target, "dfq", "custom");
  await save(new Blob(["data"]), "report.pdf", target, "pdf", "ignored");
  assert.deepEqual(writes, [
    "write:root/direct.dfq", "mkdir:custom", "write:custom/nested.dfq", "write:root/report.pdf"
  ]);

  const electronWrites = [];
  const subfolderValidatorStart = main.indexOf("function validateSubfolderName(");
  const subfolderValidatorEnd = main.indexOf("\nasync function writeOutputFile(", subfolderValidatorStart);
  const validateSubfolderName = vm.runInNewContext(`(${main.slice(subfolderValidatorStart, subfolderValidatorEnd)})`, {
    L: (message) => message
  });
  const electronStart = main.indexOf("async function writeOutputFile(");
  const electronEnd = main.indexOf("\nfunction executableDirectory()", electronStart);
  assert.ok(electronStart >= 0 && electronEnd > electronStart);
  const write = vm.runInNewContext(`(${main.slice(electronStart, electronEnd)})`, {
    assertDirectoryKind: () => {},
    L: (message) => message,
    path,
    fs: {
      stat: async () => ({ isDirectory: () => true }),
      mkdir: async (folder) => electronWrites.push(`mkdir:${folder}`),
      writeFile: async (filename) => electronWrites.push(`write:${filename}`)
    },
    readDirectories: async () => ({ dfq: "/output", pdf: "/pdf" }),
    validateSubfolderName,
    Buffer, ArrayBuffer
  });
  const contents = Buffer.from("data");
  await write("dfq", "direct.dfq", contents);
  await write("dfq", "nested.dfq", contents, "custom");
  await write("pdf", "report.pdf", contents);
  await assert.rejects(() => write("dfq", "invalid.dfq", contents, "../outside"), /Neplatný název podsložky/);
  await assert.rejects(() => write("dfq", "invalid-reserved.dfq", contents, "CON"), /Neplatný název podsložky/);
  assert.deepEqual(electronWrites, [
    `write:${path.join("/output", "direct.dfq")}`, `mkdir:${path.join("/output", "custom")}`,
    `write:${path.join("/output", "custom", "nested.dfq")}`, `write:${path.join("/pdf", "report.pdf")}`
  ]);

  const selectStart = main.indexOf("async function selectDirectory(");
  const selectEnd = main.indexOf("\nasync function clearDirectory(", selectStart);
  let directoryDialogOptions;
  const selectDirectory = vm.runInNewContext(`(${main.slice(selectStart, selectEnd)})`, {
    app: { getPath: () => "C:/Documents" },
    assertDirectoryKind: () => {},
    dialog: {
      showOpenDialog: async (_window, options) => {
        directoryDialogOptions = options;
        return { canceled: true, filePaths: [] };
      }
    },
    fs: {
      stat: async () => {
        throw Object.assign(new Error("UNKNOWN"), { code: "UNKNOWN" });
      }
    },
    L: (message) => message,
    mainWindow: null,
    path
  });
  await selectDirectory("dfq", "D:\\zetraler_upload_in");
  assert.equal(directoryDialogOptions.defaultPath, "C:/Documents", "Neplatná uložená cesta musí pouze změnit výchozí adresář dialogu.");
}

async function checkPortableExtraction() {
  const start = main.indexOf("async function extractPortableUpdate(");
  const end = main.indexOf("\nfunction portableUrl(", start);
  assert.ok(start >= 0 && end > start);
  const extract = vm.runInNewContext(`(${main.slice(start, end)})`, {
    require,
    rawFs: require("node:fs"),
    path,
    pipeline: require("node:stream/promises").pipeline,
    L: (message) => message
  });
  const fixture = Buffer.from("UEsDBBQAAAAIAFW5il0F6eDGCAAAAAYAAAAgAAAAUGxhbkNoZWNrLXBvcnRhYmxlL1BsYW5DaGVjay5leGVLysxLLKoEAFBLAwQUAAAACABVuYpdZKZtwgoAAAAIAAAAIgAAAFBsYW5DaGVjay1wb3J0YWJsZS9wb3J0YWJsZS5tYXJrZXIryC8qSUzKSQUAUEsBAhQDFAAAAAgAVbmKXQXp4MYIAAAABgAAACAAAAAAAAAAAAAAAIABAAAAAFBsYW5DaGVjay1wb3J0YWJsZS9QbGFuQ2hlY2suZXhlUEsBAhQDFAAAAAgAVbmKXWSmbcIKAAAACAAAACIAAAAAAAAAAAAAAIABRgAAAFBsYW5DaGVjay1wb3J0YWJsZS9wb3J0YWJsZS5tYXJrZXJQSwUGAAAAAAIAAgCeAAAAkAAAAAAA", "base64");
  const temporaryDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "plancheck-test-"));
  try {
    const archivePath = path.join(temporaryDirectory, "update.zip");
    const output = path.join(temporaryDirectory, "output");
    fs.writeFileSync(archivePath, fixture);
    await extract(archivePath, output);
    assert.equal(fs.readFileSync(path.join(output, "PlanCheck-portable", "PlanCheck.exe"), "utf8"), "binary");
    assert.equal(fs.readFileSync(path.join(output, "PlanCheck-portable", "portable.marker"), "utf8"), "portable");

    const traversal = Buffer.from(fixture);
    const originalName = Buffer.from("PlanCheck-portable/PlanCheck.exe");
    const invalidName = Buffer.from(`../${"x".repeat(originalName.length - 3)}`);
    for (let offset = traversal.indexOf(originalName); offset !== -1; offset = traversal.indexOf(originalName, offset + originalName.length)) {
      invalidName.copy(traversal, offset);
    }
    fs.writeFileSync(archivePath, traversal);
    await assert.rejects(() => extract(archivePath, path.join(temporaryDirectory, "invalid")), /neplatnou položku ZIP/);
    assert.equal(fs.existsSync(path.join(temporaryDirectory, "invalid")), false);

    const symlink = Buffer.from(fixture);
    const centralHeader = symlink.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]));
    assert.ok(centralHeader >= 0);
    symlink.writeUInt32LE(0xa1ff0000, centralHeader + 38);
    fs.writeFileSync(archivePath, symlink);
    await assert.rejects(() => extract(archivePath, path.join(temporaryDirectory, "link")), /neplatnou položku ZIP/);
    assert.equal(fs.existsSync(path.join(temporaryDirectory, "link")), false);
  } finally {
    fs.rmSync(temporaryDirectory, { recursive: true, force: true });
  }
}

async function checkPortableUpdateAvailability() {
  const urlStart = main.indexOf("function portableUrl(");
  const urlEnd = main.indexOf("\nfunction getResponse(", urlStart);
  const portableUrl = vm.runInNewContext(`(${main.slice(urlStart, urlEnd)})`, { L: (message) => message });
  const start = main.indexOf("async function checkForUpdates(");
  const end = main.indexOf("\nfunction createWindow(", start);
  let latest = "0.9.6";
  let checksumAvailable = true;
  const urls = [];
  const check = vm.runInNewContext(`(${main.slice(start, end)})`, {
    app: { isPackaged: true, getVersion: () => "0.9.5" },
    process: { resourcesPath: "/app/resources" },
    fs: { stat: async () => ({}) },
    path,
    L: (message) => message,
    portableUrl,
    fetchText: async (url) => {
      urls.push(url);
      if (url.endsWith("latest.yml")) return `version: ${latest}`;
      if (!checksumAvailable) throw new Error("HTTP 404");
      return "a".repeat(64);
    }
  });
  assert.equal((await check()).status, "portable-available");
  assert.match(urls.at(-1), /plancheck-portable-safe-0\.9\.6\.zip\.sha256$/);
  checksumAvailable = false;
  const missing = await check();
  assert.equal(missing.status, "error");
  assert.match(missing.message, /ručně/);
  latest = "0.9.4";
  assert.equal((await check()).status, "none");
}

Promise.all([checkPdfClasses(), checkOutputDirectories(), checkPortableExtraction(), checkPortableUpdateAvailability()]).then(() => {
  console.log("Kontrola aplikace: OK");
}).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
