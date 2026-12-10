"use strict";

const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const main = fs.readFileSync(path.join(root, "main.cjs"), "utf8");
const packageJson = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));

assert.match(html, /exportUnlocked\s*= false/, "Systémové záložky musí být standardně zamčené.");
assert.match(html, /settings-password-form/, "Musí existovat formulář hesla nastavení.");
assert.match(html, /Vrátit zpět/, "Musí existovat možnost vrátit mazání zpět.");
assert.match(html, /schlote-nastaveni/, "Kontrola názvu zálohy.");
assert.match(html, /function wrapCanvasText/, "PDF generátor musí mít zalamování textu.");
assert.match(html, /context\.imageSmoothingQuality = "high"/, "PDF musí používat kvalitní vykreslování.");
assert.match(main, /electron-updater/, "Electron musí obsahovat infrastrukturu aktualizací.");
assert.match(main, /verifySettingsPassword/, "Ověření hesla musí probíhat v Electron procesu.");
assert.match(html, /PlanCheck/, "Aplikace musí používat nový název PlanCheck.");
const appHeader = html.match(/<header class="report-heading">([\s\S]*?)<\/header>/)?.[1];
assert.ok(appHeader, "Aplikace musí mít hlavní hlavičku.");
assert.doesNotMatch(appHeader, /Zkušební plán|Prüfplan/, "Hlavní hlavička nesmí zobrazovat název zkušebního plánu.");
assert.match(appHeader, /class="hero-graphic"/, "Hlavní hlavička musí obsahovat ilustrační grafiku.");
assert.match(html, /about-license/, "Licence musí být dostupná v záložce O aplikaci.");
assert.doesNotMatch(html, /language-select/, "Přepínač jazyků nesmí být součástí aplikace.");
assert.match(html, /id="text-prompt-dialog"/, "Vstupní dialog musí fungovat i v Electronu.");
assert.doesNotMatch(html, /window\.prompt/, "Textové vstupy nesmí záviset na nativním promptu.");
assert.match(html, /passwordInput\.readOnly = false/, "Pole hesla musí být po otevření opětovně upravitelné.");
assert.match(main, /downloadPortableUpdate/, "Portable verze musí podporovat automatickou aktualizaci ZIP.");
assert.ok(packageJson.build.files.includes("index.html"), "Hlavní stránka musí být součástí Windows balíku.");
assert.match(main, /loadFile\(path\.join\(__dirname, "index\.html"\)\)/, "Electron musí načítat hlavní stránku aplikace.");

console.log("Kontrola aplikace: OK");
