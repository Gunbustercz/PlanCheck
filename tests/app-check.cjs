"use strict";

const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(root, "Měření Drsností.html"), "utf8");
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
assert.match(html, /language-select/, "Aplikace musí nabídnout přepínač jazyků.");
assert.match(html, /about-license/, "Licence musí být dostupná v záložce O aplikaci.");
assert.match(main, /downloadPortableUpdate/, "Portable verze musí podporovat automatickou aktualizaci ZIP.");
assert.match(fs.readFileSync(path.join(root, "i18n.js"), "utf8"), /Nastavení/, "Překladový modul musí obsahovat češtinu.");
assert.match(fs.readFileSync(path.join(root, "i18n.js"), "utf8"), /characteristic-row/, "Překlady nesmí měnit názvy charakteristik.");
assert.ok(fs.existsSync(path.join(root, "Příprava nového dílu.html")), "Příprava dílu musí být součástí projektu.");
assert.ok(packageJson.build.files.includes("Příprava nového dílu.html"), "Příprava dílu musí být ve Windows balíku.");

console.log("Kontrola aplikace: OK");
