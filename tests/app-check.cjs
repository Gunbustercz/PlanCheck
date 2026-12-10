"use strict";

const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const main = fs.readFileSync(path.join(root, "main.cjs"), "utf8");
const packageJson = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const defaultSettings = JSON.parse(fs.readFileSync(path.join(root, "default-settings.json"), "utf8"));

assert.doesNotMatch(html, /settings-password|exportUnlocked|pendingProtectedTab/, "Nastavení nesmí být chráněné heslem.");
assert.doesNotMatch(main, /SETTINGS_PASSWORD_HASH|verifySettingsPassword|settings:verifyPassword/, "Electron nesmí ověřovat heslo nastavení.");
assert.doesNotMatch(fs.readFileSync(path.join(root, "preload.cjs"), "utf8"), /verifySettingsPassword/, "Preload nesmí zpřístupňovat ověření hesla.");
assert.match(html, /Vrátit zpět/, "Musí existovat možnost vrátit mazání zpět.");
assert.match(html, /plancheck-zaloha-/, "Záloha musí používat nový výchozí název souboru.");
assert.match(html, /id="pdf-header-title"/, "Nastavení PDF musí umožňovat upravit hlavní nadpis.");
assert.match(html, /id="pdf-header-subtitle"/, "Nastavení PDF musí umožňovat upravit podnadpis.");
assert.deepEqual(defaultSettings.parts, [], "Výchozí instalace nesmí obsahovat předvyplněné díly.");
assert.deepEqual(defaultSettings.operators, [], "Výchozí instalace nesmí obsahovat předvyplněné obsluhy.");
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
assert.match(html, /<iframe id="kofiframe" src="https:\/\/ko-fi\.com\/V1A12C5ZHD\/\?hidefeed=true&amp;widget=true&amp;embed=true&amp;preview=true"[^>]*height="712"/, "O aplikaci musí obsahovat Ko-fi widget autora.");
assert.match(html, /id="kofiframe"[^>]*loading="lazy"/, "Ko-fi widget se má načítat až při zobrazení.");
assert.doesNotMatch(html, /id="support-ko-fi"/, "Samostatné tlačítko Ko-fi má být nahrazené widgetem.");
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

console.log("Kontrola aplikace: OK");
