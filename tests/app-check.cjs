"use strict";

const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const main = fs.readFileSync(path.join(root, "main.cjs"), "utf8");
const preload = fs.readFileSync(path.join(root, "preload.cjs"), "utf8");
const packageJson = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const defaultSettings = JSON.parse(fs.readFileSync(path.join(root, "default-settings.json"), "utf8"));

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
assert.equal(defaultSettings.dfqUseFg4Subfolder, false, "Ukládání DFQ do podsložky FG4 musí být ve výchozím stavu vypnuté.");
assert.match(html, /id="dfq-use-fg4-subfolder" type="checkbox"/, "Nastavení DFQ musí obsahovat volbu podsložky FG4.");
assert.match(html, /data\.dfqUseFg4Subfolder = data\.dfqUseFg4Subfolder \?\? false/, "Starší zálohy bez volby FG4 musí zůstat kompatibilní.");
assert.match(html, /DFQ_USE_FG4_SUBFOLDER_STORAGE_KEY, String\(data\.dfqUseFg4Subfolder\)/, "Záloha musí obnovit nastavení podsložky FG4.");
assert.match(html, /dfqParentPath,\s*dfqUseFg4Subfolder,/, "Export zálohy musí obsahovat nastavení podsložky FG4.");
assert.match(html, /kind === "dfq" && useFg4Subfolder\s*\?\s*await directory\.getDirectoryHandle\("FG4"/, "Prohlížeč smí použít podsložku FG4 pouze při zapnuté volbě.");
assert.match(main, /if \(useFg4Subfolder\) \{\s*directoryPath = path\.join\(directoryPath, "FG4"\)/, "Electron smí použít podsložku FG4 pouze při zapnuté volbě.");
assert.match(preload, /writeFile: \(kind, filename, data, useFg4Subfolder\)/, "Preload musí předat volbu podsložky do Electronu.");
assert.match(html, /function updateMeasurementAvailability/, "Prázdný seznam dílů a obsluh musí zobrazit pokyny pro první nastavení.");
assert.doesNotMatch(html, /Statorhuelse|Koranda Štěpán|Bartošík Pavel|Nagy Petr|Chlup Jan/, "Výchozí kód nesmí obsahovat původní díly ani jména obsluh.");
assert.match(html, /function persistPdfHeader/, "Hlavička PDF musí mít vlastní ukládání.");
assert.match(html, /pdfHeaderTitle,\s*pdfHeaderSubtitle/, "Záloha musí obsahovat upravenou hlavičku PDF.");
assert.match(html, /function wrapCanvasText/, "PDF generátor musí mít zalamování textu.");
assert.match(html, /context\.imageSmoothingQuality = "high"/, "PDF musí používat kvalitní vykreslování.");
assert.match(main, /electron-updater/, "Electron musí obsahovat infrastrukturu aktualizací.");
assert.match(html, /PlanCheck/, "Aplikace musí používat nový název PlanCheck.");
const appHeader = html.match(/<header class="report-heading">([\s\S]*?)<\/header>/)?.[1];
assert.ok(appHeader, "Aplikace musí mít hlavní hlavičku.");
assert.doesNotMatch(appHeader, /Zkušební plán|Prüfplan/, "Hlavní hlavička nesmí zobrazovat název zkušebního plánu.");
assert.match(appHeader, /class="hero-graphic"/, "Hlavní hlavička musí obsahovat ilustrační grafiku.");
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
assert.ok(fs.existsSync(path.join(root, "MANUAL.en.md")), "Musí existovat anglický manuál.");
assert.ok(packageJson.build.files.includes("i18n.js") && packageJson.build.files.includes("MANUAL.en.md"), "Jazykové soubory musí být součástí balíku.");
assert.match(html, /id="toggle-language"/, "Aplikace musí mít přepínač jazyka.");
assert.match(html, /drawBrandLogo = \(context/, "PDF musí používat logo aplikace.");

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
    window: {}, dfqUseFg4Subfolder: false
  });
  const target = directory("root");
  await save(new Blob(["data"]), "direct.dfq", target, "dfq", false);
  await save(new Blob(["data"]), "nested.dfq", target, "dfq", true);
  await save(new Blob(["data"]), "report.pdf", target, "pdf", true);
  assert.deepEqual(writes, [
    "write:root/direct.dfq", "mkdir:FG4", "write:FG4/nested.dfq", "write:root/report.pdf"
  ]);

  const electronWrites = [];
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
    Buffer, ArrayBuffer
  });
  const contents = Buffer.from("data");
  await write("dfq", "direct.dfq", contents);
  await write("dfq", "nested.dfq", contents, true);
  await write("pdf", "report.pdf", contents, true);
  await assert.rejects(() => write("dfq", "invalid.dfq", contents, "true"), /FG4/);
  assert.deepEqual(electronWrites, [
    `write:${path.join("/output", "direct.dfq")}`, `mkdir:${path.join("/output", "FG4")}`,
    `write:${path.join("/output", "FG4", "nested.dfq")}`, `write:${path.join("/pdf", "report.pdf")}`
  ]);
}

checkOutputDirectories().then(() => {
  console.log("Kontrola aplikace: OK");
}).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
