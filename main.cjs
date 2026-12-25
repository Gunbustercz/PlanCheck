const { app, BrowserWindow, Menu, dialog, ipcMain, session, shell } = require("electron");
const fs = require("node:fs/promises");
const rawFs = require("original-fs");
const path = require("node:path");
const https = require("node:https");
const { spawn } = require("node:child_process");
const os = require("node:os");
const crypto = require("node:crypto");
const { pipeline } = require("node:stream/promises");
const { pathToFileURL } = require("node:url");
const { hashFile, validateSource, ensureSafeReplacement } = require("./portable-update.cjs");

const APP_INDEX_URL = pathToFileURL(path.join(__dirname, "index.html")).href;
const DIRECTORY_KINDS = new Set(["dfq", "pdf", "backup", "measurements"]);
const SETTINGS_FILENAME = "directories.json";
const ALLOWED_UPDATE_HOSTS = new Set([
  "github.com",
  "objects.githubusercontent.com",
  "release-assets.githubusercontent.com",
  "raw.githubusercontent.com"
]);
let mainWindow;
let splashWindow = null;
const SPLASH_MIN_DURATION_MS = 950;
let autoUpdater = null;
let language = "cs";
let portableUpdateInFlight = false;
let flatpakUpdateInFlight = false;
let pendingFlatpakVersion = null;
let downloadedFlatpakPath = null;

const MESSAGES_EN = {
  "Neplatný typ cílové složky.": "Invalid target folder type.",
  "Vyberte cílovou složku pro DFQ": "Select the DFQ target folder",
  "Vyberte složku pro PDF": "Select the PDF folder",
  "Neplatný název výstupního souboru.": "Invalid output file name.",
  "Neplatný název podsložky DFQ.": "Invalid DFQ subfolder name.",
  "Obsah souboru má neplatný formát.": "The file content has an invalid format.",
  "Cílová složka není vybraná. Vyberte ji v nastavení aplikace.": "No target folder is selected. Select it in the application settings.",
  "Vybraná cílová cesta DFQ není složka.": "The selected DFQ target path is not a folder.",
  "Vyberte složku pro zálohy": "Select the backup folder",
  "Neplatný název zálohy.": "Invalid backup name.",
  "Neplatný typ dokumentace.": "Invalid documentation type.",
  "Aktualizace obsahuje neplatnou položku ZIP archivu.": "The update contains an invalid ZIP archive entry.",
  "Stažení aktualizace skončilo kódem {0}.": "Downloading the update ended with status code {0}.",
  "Automatická kontrola je v instalované aplikaci dostupná.": "Automatic checking is available in the installed application.",
  "Metadata aktualizace neobsahují verzi.": "The update metadata does not contain a version.",
  "Bezpečná portable aktualizace není k dispozici. Aktualizujte aplikaci ručně podle návodu.": "A safe portable update is not available. Update the application manually as described in the manual.",
  "Kontrolní součet portable aktualizace je neplatný.": "The portable update checksum is invalid.",
  "Kontrola stažené portable aktualizace selhala.": "The downloaded portable update failed verification.",
  "Neplatná verze portable aktualizace.": "Invalid portable update version.",
  "Portable aktualizaci nelze bezpečně provést. Zálohujte data a aktualizujte aplikaci ručně podle návodu.": "The portable update cannot be applied safely. Back up your data and update the application manually as described in the manual.",
  "Používaná verze je aktuální.": "The version in use is up to date.",
  "Používaná verze {0} je aktuální.": "The version in use, {0}, is up to date.",
  "Kontrola aktualizace byla zahájena.": "The update check has started.",
  "Záznam měření má neplatný formát.": "The measurement record has an invalid format.",
  "Neplatný název záznamu měření.": "Invalid measurement record name.",
  "Vyberte složku pro archiv měření": "Select the measurement archive folder",
  "Neplatné přesměrování při stahování aktualizace.": "Invalid update download redirect.",
  "Stahování aktualizace vypršelo.": "Update download timed out.",
  "Metadata aktualizace jsou příliš velká.": "Update metadata is too large.",
  "Balíček aktualizace překračuje maximální povolenou velikost.": "The update package exceeds the maximum allowed size.",
  "Portable aktualizaci lze spustit pouze z portable verze aplikace.": "A portable update can only be started from the portable edition.",
  "Portable aktualizace již probíhá.": "A portable update is already in progress.",
  "Portable aplikaci nelze z této složky aktualizovat.": "The portable application cannot be updated from this folder.",
  "Pomocný proces portable aktualizace se nepodařilo spustit.{0}": "The portable update helper could not start.{0}",
  "Je dostupná aktualizace {0}.": "Update {0} is available.",
  "Neplatná verze aktualizace Flatpak.": "Invalid Flatpak update version.",
  "Aktualizace Flatpak zatím není k dispozici. Stáhněte ji ručně ze stránky Releases.": "A Flatpak update package is not yet available. Download it manually from Releases.",
  "Kontrolní součet aktualizace Flatpak je neplatný.": "The Flatpak update checksum is invalid.",
  "Kontrola stažené aktualizace Flatpak selhala.": "The downloaded Flatpak update failed checksum verification.",
  "Stahování aktualizace Flatpak již probíhá.": "A Flatpak update download is already in progress.",
  "Nejprve zkontrolujte dostupnost aktualizace.": "Check for updates first.",
  "Stažený balíček Flatpak nebyl nalezen.": "The downloaded Flatpak package was not found.",
  "Balíček Flatpak se nepodařilo otevřít ({0}). Uložený soubor: {1}": "The Flatpak package could not be opened ({0}). Saved file: {1}",
  "V rozbalené linuxové verzi (tar.gz) stáhněte novou verzi ručně ze stránky Releases.": "In the unpacked Linux (tar.gz) edition, download the new version manually from Releases.",
  "Neplatná školicí příručka PDF.": "Invalid PDF guide.",
  "PDF příručku se nepodařilo otevřít: {0}": "The PDF guide could not be opened: {0}",
  "Potvrzení spuštění portable aktualizace selhalo: {0}": "Portable update startup confirmation failed: {0}",
  "Neplatné parametry čištění portable aktualizace.": "Invalid portable update cleanup parameters.",
  "Pomocný proces aktualizace stále běží. Dočasné soubory: {0}": "The update helper is still running. Temporary files: {0}",
  "Neplatné potvrzení spuštění portable aktualizace.": "Invalid portable update startup confirmation.",
  "Úklid dočasných souborů portable aktualizace selhal: {0}": "Portable update cleanup failed: {0}",
  "Neplatný obsah pro vytvoření PDF.": "Invalid content for PDF generation.",
  "Neplatný typ exportovaného souboru.": "Invalid export file type.",
  "Uložit exportovaný soubor": "Save exported file",
  "Aktualizační služba není připravena. Zkontrolujte aktualizace znovu.": "Update service is not ready. Please check for updates again.",
  "Vybraná cílová cesta není složka.": "The selected target path is not a folder.",
  "Načtení šablony PDF překročilo časový limit.": "Loading the PDF template timed out.",
  "Generování PDF překročilo časový limit.": "PDF generation timed out."
};

const MESSAGES_DE = {
  "Neplatný typ cílové složky.": "Ungültiger Zielordnertyp.",
  "Vyberte cílovou složku pro DFQ": "DFQ-Zielordner auswählen",
  "Vyberte složku pro PDF": "PDF-Ordner auswählen",
  "Neplatný název výstupního souboru.": "Ungültiger Ausgabedateiname.",
  "Neplatný název podsložky DFQ.": "Ungültiger DFQ-Unterordnername.",
  "Obsah souboru má neplatný formát.": "Der Dateiinhalt hat ein ungültiges Format.",
  "Cílová složka není vybraná. Vyberte ji v nastavení aplikace.": "Kein Zielordner ausgewählt. Wählen Sie ihn in den Einstellungen aus.",
  "Vybraná cílová cesta DFQ není složka.": "Der gewählte DFQ-Zielpfad ist kein Ordner.",
  "Vyberte složku pro zálohy": "Sicherungsordner auswählen",
  "Neplatný název zálohy.": "Ungültiger Sicherungsname.",
  "Neplatný typ dokumentace.": "Ungültiger Dokumentationstyp.",
  "Aktualizace obsahuje neplatnou položku ZIP archivu.": "Das Update enthält einen ungültigen ZIP-Archiveintrag.",
  "Stažení aktualizace skončilo kódem {0}.": "Download des Updates endete mit Statuscode {0}.",
  "Automatická kontrola je v instalované aplikaci dostupná.": "Die automatische Update-Prüfung ist in der installierten Anwendung verfügbar.",
  "Metadata aktualizace neobsahují verzi.": "Die Update-Metadaten enthalten keine Version.",
  "Bezpečná portable aktualizace není k dispozici. Aktualizujte aplikaci ručně podle návodu.": "Ein sicheres Portable-Update ist nicht verfügbar. Aktualisieren Sie die Anwendung manuell gemäß Handbuch.",
  "Kontrolní součet portable aktualizace je neplatný.": "Die Prüfsumme des Portable-Updates ist ungültig.",
  "Kontrola stažené portable aktualizace selhala.": "Die Überprüfung des heruntergeladenen Portable-Updates ist fehlgeschlagen.",
  "Neplatná verze portable aktualizace.": "Ungültige Version des Portable-Updates.",
  "Portable aktualizaci nelze bezpečně provést. Zálohujte data a aktualizujte aplikaci ručně podle návodu.": "Das Portable-Update kann nicht sicher durchgeführt werden. Sichern Sie Ihre Daten und aktualisieren Sie manuell gemäß Handbuch.",
  "Používaná verze je aktuální.": "Die verwendete Version ist aktuell.",
  "Používaná verze {0} je aktuální.": "Die verwendete Version {0} ist aktuell.",
  "Kontrola aktualizace byla zahájena.": "Update-Prüfung wurde gestartet.",
  "Záznam měření má neplatný formát.": "Der Messdatensatz hat ein ungültiges Format.",
  "Neplatný název záznamu měření.": "Ungültiger Name des Messdatensatzes.",
  "Vyberte složku pro archiv měření": "Ordner für das Messarchiv auswählen",
  "Neplatné přesměrování při stahování aktualizace.": "Ungültige Weiterleitung beim Update-Download.",
  "Stahování aktualizace vypršelo.": "Zeitüberschreitung beim Update-Download.",
  "Metadata aktualizace jsou příliš velká.": "Die Update-Metadaten sind zu groß.",
  "Balíček aktualizace překračuje maximální povolenou velikost.": "Das Update-Paket überschreitet die maximal zulässige Größe.",
  "Portable aktualizaci lze spustit pouze z portable verze aplikace.": "Ein Portable-Update kann nur aus der Portable-Version gestartet werden.",
  "Portable aktualizace již probíhá.": "Ein Portable-Update läuft bereits.",
  "Portable aplikaci nelze z této složky aktualizovat.": "Die Portable-Anwendung kann aus diesem Ordner nicht aktualisiert werden.",
  "Pomocný proces portable aktualizace se nepodařilo spustit.{0}": "Der Hilfsprozess für das Portable-Update konnte nicht gestartet werden.{0}",
  "Je dostupná aktualizace {0}.": "Update {0} ist verfügbar.",
  "Neplatná verze aktualizace Flatpak.": "Ungültige Version des Flatpak-Updates.",
  "Aktualizace Flatpak zatím není k dispozici. Stáhněte ji ručně ze stránky Releases.": "Ein Flatpak-Updatepaket ist noch nicht verfügbar. Laden Sie es manuell von der Releases-Seite herunter.",
  "Kontrolní součet aktualizace Flatpak je neplatný.": "Die Prüfsumme des Flatpak-Updates ist ungültig.",
  "Kontrola stažené aktualizace Flatpak selhala.": "Die Prüfsummenprüfung des heruntergeladenen Flatpak-Updates ist fehlgeschlagen.",
  "Stahování aktualizace Flatpak již probíhá.": "Ein Flatpak-Update-Download läuft bereits.",
  "Nejprve zkontrolujte dostupnost aktualizace.": "Prüfen Sie zuerst auf verfügbare Updates.",
  "Stažený balíček Flatpak nebyl nalezen.": "Das heruntergeladene Flatpak-Paket wurde nicht gefunden.",
  "Balíček Flatpak se nepodařilo otevřít ({0}). Uložený soubor: {1}": "Das Flatpak-Paket konnte nicht geöffnet werden ({0}). Gespeicherte Datei: {1}",
  "V rozbalené linuxové verzi (tar.gz) stáhněte novou verzi ručně ze stránky Releases.": "Laden Sie bei der entpackten Linux-Version (tar.gz) die neue Version manuell von der Releases-Seite herunter.",
  "Neplatná školicí příručka PDF.": "Ungültiges PDF-Schulungshandbuch.",
  "PDF příručku se nepodařilo otevřít: {0}": "PDF-Handbuch konnte nicht geöffnet werden: {0}",
  "Potvrzení spuštění portable aktualizace selhalo: {0}": "Startbestätigung des Portable-Updates fehlgeschlagen: {0}",
  "Neplatné parametry čištění portable aktualizace.": "Ungültige Bereinigungsparameter für das Portable-Update.",
  "Pomocný proces aktualizace stále běží. Dočasné soubory: {0}": "Der Update-Hilfsprozess läuft noch. Temporäre Dateien: {0}",
  "Neplatné potvrzení spuštění portable aktualizace.": "Ungültige Startbestätigung für das Portable-Update.",
  "Úklid dočasných souborů portable aktualizace selhal: {0}": "Bereinigung temporärer Dateien des Portable-Updates fehlgeschlagen: {0}",
  "Neplatný obsah pro vytvoření PDF.": "Ungültiger Inhalt für die PDF-Erstellung.",
  "Neplatný typ exportovaného souboru.": "Ungültiger Exportdateityp.",
  "Uložit exportovaný soubor": "Exportdatei speichern",
  "Aktualizační služba není připravena. Zkontrolujte aktualizace znovu.": "Der Update-Dienst ist nicht bereit. Bitte prüfen Sie erneut auf Updates.",
  "Vybraná cílová cesta není složka.": "Der gewählte Zielpfad ist kein Ordner.",
  "Načtení šablony PDF překročilo časový limit.": "Zeitüberschreitung beim Laden der PDF-Vorlage.",
  "Generování PDF překročilo časový limit.": "Zeitüberschreitung bei der PDF-Erzeugung."
};

function L(text, ...args) {
  const dict = language === "de" ? MESSAGES_DE : language === "en" ? MESSAGES_EN : null;
  const base = dict && Object.hasOwn(dict, text) ? dict[text] : text;
  return base.replace(/\{(\d+)\}/g, (match, index) => (Number(index) < args.length ? String(args[index]) : match));
}

function sendToMainWindow(channel, ...args) {
  if (mainWindow && !mainWindow.isDestroyed() && !mainWindow.webContents.isDestroyed()) {
    mainWindow.webContents.send(channel, ...args);
  }
}

function assertDirectoryKind(kind) {
  if (!DIRECTORY_KINDS.has(kind)) {
    throw new Error(L("Neplatný typ cílové složky."));
  }
}

function settingsPath() {
  return path.join(app.getPath("userData"), SETTINGS_FILENAME);
}

const UI_PREFS_FILENAME = "ui-prefs.json";
const ALLOWED_PALETTES = new Set(["teal", "steel", "indigo", "amber", "emerald"]);
let uiPrefs = { language: null, theme: "light", palette: "teal" };

function uiPrefsPath() {
  return path.join(app.getPath("userData"), UI_PREFS_FILENAME);
}

function loadUiPrefsSync() {
  try {
    const raw = rawFs.readFileSync(uiPrefsPath(), "utf8");
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      if (parsed.language === "cs" || parsed.language === "en" || parsed.language === "de") {
        uiPrefs.language = parsed.language;
        language = parsed.language;
      }
      if (parsed.theme === "light" || parsed.theme === "dark") {
        uiPrefs.theme = parsed.theme;
      }
      if (typeof parsed.palette === "string" && ALLOWED_PALETTES.has(parsed.palette)) {
        uiPrefs.palette = parsed.palette;
      }
    }
  } catch {
    // Soubor preferencí zatím neexistuje nebo není čitelný.
  }
  return uiPrefs;
}

let uiPrefsWriteQueue = Promise.resolve();
let directoriesWriteQueue = Promise.resolve();

async function renameWithRetry(from, to) {
  for (let attempt = 0; ; attempt++) {
    try {
      await fs.rename(from, to);
      return;
    } catch (error) {
      if (attempt >= 9 || !["EBUSY", "EPERM", "EACCES"].includes(error.code)) throw error;
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
  }
}

function saveUiPrefs(patch) {
  if (!patch || typeof patch !== "object") return Promise.resolve();
  let changed = false;
  if ((patch.language === "cs" || patch.language === "en" || patch.language === "de") &&
      (uiPrefs.language !== patch.language || language !== patch.language)) {
    uiPrefs.language = patch.language;
    language = patch.language;
    changed = true;
  }
  if ((patch.theme === "light" || patch.theme === "dark") && uiPrefs.theme !== patch.theme) {
    uiPrefs.theme = patch.theme;
    changed = true;
  }
  if (typeof patch.palette === "string" && ALLOWED_PALETTES.has(patch.palette) && uiPrefs.palette !== patch.palette) {
    uiPrefs.palette = patch.palette;
    changed = true;
  }
  if (!changed) return Promise.resolve();
  const snapshot = JSON.stringify(uiPrefs, null, 2);
  uiPrefsWriteQueue = uiPrefsWriteQueue.then(async () => {
    const targetPath = uiPrefsPath();
    const dir = path.dirname(targetPath);
    await fs.mkdir(dir, { recursive: true });
    const tempPath = path.join(dir, `.ui-prefs-${crypto.randomBytes(6).toString("hex")}.tmp`);
    try {
      await fs.writeFile(tempPath, snapshot, { encoding: "utf8", mode: 0o600 });
      await renameWithRetry(tempPath, targetPath);
    } catch {
      await fs.rm(tempPath, { force: true }).catch(() => {});
    }
  }).catch(() => {
    // Uložení UI preferencí pro start není kritické.
  });
  return uiPrefsWriteQueue;
}

async function readDirectories() {
  try {
    const contents = await fs.readFile(settingsPath(), "utf8");
    const parsed = JSON.parse(contents);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { dfq: null, pdf: null, backup: null, measurements: null };
    }
    const storedDfqPath = typeof parsed.dfq === "string" ? parsed.dfq : null;
    return {
      version: 2,
      dfq: parsed.version === 2 || path.basename(storedDfqPath || "") !== "FG4"
        ? storedDfqPath
        : path.dirname(storedDfqPath),
      pdf: typeof parsed.pdf === "string" ? parsed.pdf : null,
      backup: typeof parsed.backup === "string" ? parsed.backup : null,
      measurements: typeof parsed.measurements === "string" ? parsed.measurements : null
    };
  } catch (error) {
    if (error.code === "ENOENT" || error instanceof SyntaxError) {
      return { dfq: null, pdf: null, backup: null, measurements: null };
    }
    throw error;
  }
}

async function writeDirectories(directories) {
  const filePath = settingsPath();
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  const temporaryPath = `${filePath}.${crypto.randomUUID()}.tmp`;
  try {
    await fs.writeFile(temporaryPath, JSON.stringify({ ...directories, version: 2 }, null, 2), "utf8");
    await renameWithRetry(temporaryPath, filePath);
  } catch (error) {
    await fs.rm(temporaryPath, { force: true }).catch(() => {});
    throw error;
  }
}

function mutateDirectories(mutator) {
  const run = directoriesWriteQueue.then(async () => {
    const directories = await readDirectories();
    const result = await mutator(directories);
    await writeDirectories(directories);
    return result;
  });
  directoriesWriteQueue = run.catch(() => {});
  return run;
}

async function getDirectoryInfo(kind) {
  assertDirectoryKind(kind);
  const directories = await readDirectories();
  const directoryPath = directories[kind] || (kind === "measurements" ? defaultMeasurementsDirectory() : null);
  if (!directoryPath) {
    return null;
  }
  return {
    name: path.basename(directoryPath),
    targetName: path.basename(directoryPath),
    parentPath: kind === "dfq" ? directoryPath : null
  };
}

async function selectDirectory(kind, requestedDefaultPath) {
  assertDirectoryKind(kind);
  let defaultPath = typeof requestedDefaultPath === "string" && requestedDefaultPath.trim()
    ? path.resolve(requestedDefaultPath.trim())
    : app.getPath("documents");
  try {
    const stat = await fs.stat(defaultPath);
    if (!stat.isDirectory()) {
      defaultPath = app.getPath("documents");
    }
  } catch {
    defaultPath = app.getPath("documents");
  }

  const result = await dialog.showOpenDialog(mainWindow, {
    title: L(
      kind === "dfq"
        ? "Vyberte cílovou složku pro DFQ"
        : kind === "measurements"
          ? "Vyberte složku pro archiv měření"
          : kind === "backup"
            ? "Vyberte složku pro zálohy"
            : "Vyberte složku pro PDF"
    ),
    defaultPath,
    properties: ["openDirectory", "createDirectory"]
  });
  if (result.canceled || result.filePaths.length === 0) {
    return null;
  }

  const selectedPath = result.filePaths[0];
  await mutateDirectories((directories) => {
    directories[kind] = selectedPath;
  });

  return {
    name: path.basename(selectedPath),
    targetName: path.basename(selectedPath),
    parentPath: kind === "dfq" && !/^\/run\/user\/\d+\/doc\//.test(selectedPath) ? selectedPath : null
  };
}

async function clearDirectory(kind) {
  assertDirectoryKind(kind);
  await mutateDirectories((directories) => {
    directories[kind] = null;
  });
}

function validateSubfolderName(name) {
  if (typeof name !== "string") {
    throw new Error(L("Neplatný název podsložky DFQ."));
  }
  const subfolderName = name.trim();
  if (subfolderName && (
    subfolderName.length > 255 ||
    subfolderName === "." ||
    subfolderName === ".." ||
    /[<>:"/\\|?*\u0000-\u001f\u007f]/.test(subfolderName) ||
    /[. ]$/.test(subfolderName) ||
    /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(subfolderName)
  )) {
    throw new Error(L("Neplatný název podsložky DFQ."));
  }
  return subfolderName;
}

async function writeOutputFile(kind, filename, data, requestedSubfolderName = "") {
  assertDirectoryKind(kind);
  if (kind !== "dfq" && kind !== "pdf") {
    throw new Error(L("Neplatný typ cílové složky."));
  }
  const subfolderName = validateSubfolderName(requestedSubfolderName);
  const expectedExt = kind === "dfq" ? ".dfq" : ".pdf";
  if (typeof filename !== "string" || !filename || filename.length > 255 ||
      filename === "." || filename === ".." ||
      path.basename(filename) !== filename ||
      /[<>:"/\\|?*\u0000-\u001f\u007f]/.test(filename) ||
      /[. ]$/.test(filename) ||
      /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(filename) ||
      !filename.toLowerCase().endsWith(expectedExt)) {
    throw new Error(L("Neplatný název výstupního souboru."));
  }
  if (!(data instanceof ArrayBuffer) && !ArrayBuffer.isView(data)) {
    throw new Error(L("Obsah souboru má neplatný formát."));
  }

  const directories = await readDirectories();
  let directoryPath = directories[kind];
  if (!directoryPath) {
    throw new Error(L("Cílová složka není vybraná. Vyberte ji v nastavení aplikace."));
  }
  if (typeof fs.stat === "function") {
    const stat = await fs.stat(directoryPath);
    if (!stat.isDirectory()) {
      throw new Error(L("Vybraná cílová cesta není složka."));
    }
  }
  if (kind === "dfq") {
    if (subfolderName) {
      directoryPath = path.join(directoryPath, subfolderName);
      await fs.mkdir(directoryPath, { recursive: true });
    }
  }
  const contents = data instanceof ArrayBuffer
    ? Buffer.from(new Uint8Array(data))
    : Buffer.from(data.buffer, data.byteOffset, data.byteLength);
  const targetPath = path.join(directoryPath, filename);
  if (path.dirname(path.resolve(targetPath)) !== path.resolve(directoryPath)) {
    throw new Error(L("Neplatný název výstupního souboru."));
  }
  if (typeof fs.rename === "function" && typeof crypto !== "undefined") {
    const tempPath = path.join(directoryPath, `.plancheck-tmp-${crypto.randomUUID()}`);
    try {
      await fs.writeFile(tempPath, contents);
      if (typeof renameWithRetry === "function") {
        await renameWithRetry(tempPath, targetPath);
      } else {
        await fs.rename(tempPath, targetPath);
      }
    } catch (error) {
      if (typeof fs.rm === "function") {
        await fs.rm(tempPath, { force: true }).catch(() => {});
      }
      throw error;
    }
  } else {
    await fs.writeFile(targetPath, contents);
  }
}

function executableDirectory() {
  return app.isPackaged ? path.dirname(process.execPath) : __dirname;
}

async function isPortableInstallation() {
  if (!app.isPackaged) {
    return false;
  }
  try {
    await fs.stat(path.join(path.dirname(process.resourcesPath), "portable.marker"));
    return true;
  } catch {
    return false;
  }
}

async function defaultBackupDirectory() {
  return path.join(app.getPath("documents"), "PlanCheck", "backups");
}

async function getBackupDirectory() {
  const directories = await readDirectories();
  return directories.backup || await defaultBackupDirectory();
}

async function selectBackupDirectory(requestedDefaultPath) {
  let defaultPath = typeof requestedDefaultPath === "string" && requestedDefaultPath.trim()
    ? path.resolve(requestedDefaultPath.trim())
    : await getBackupDirectory();
  try {
    const stat = await fs.stat(defaultPath);
    if (!stat.isDirectory()) {
      defaultPath = await getBackupDirectory();
    }
  } catch {
    defaultPath = await getBackupDirectory();
  }
  const result = await dialog.showOpenDialog(mainWindow, {
    title: L("Vyberte složku pro zálohy"),
    defaultPath,
    properties: ["openDirectory", "createDirectory"]
  });
  if (result.canceled || result.filePaths.length === 0) {
    return null;
  }
  await mutateDirectories((directories) => {
    directories.backup = result.filePaths[0];
  });
  return result.filePaths[0];
}

async function saveBackupFile(filename, content) {
  if (typeof filename !== "string" || !filename || filename.length > 255 ||
      filename === "." || filename === ".." ||
      path.basename(filename) !== filename ||
      /[<>:"/\\|?*\u0000-\u001f\u007f]/.test(filename) ||
      /[. ]$/.test(filename) ||
      /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(filename) ||
      !filename.toLowerCase().endsWith(".json")) {
    throw new Error(L("Neplatný název zálohy."));
  }
  if (typeof content !== "string") {
    throw new Error(L("Obsah souboru má neplatný formát."));
  }
  const directoryPath = await getBackupDirectory();
  await fs.mkdir(directoryPath, { recursive: true });
  const targetPath = path.join(directoryPath, filename);
  if (path.dirname(path.resolve(targetPath)) !== path.resolve(directoryPath)) {
    throw new Error(L("Neplatný název zálohy."));
  }
  const tempPath = path.join(directoryPath, `.plancheck-backup-${crypto.randomUUID()}.tmp`);
  try {
    await fs.writeFile(tempPath, content, "utf8");
    await renameWithRetry(tempPath, targetPath);
  } catch (error) {
    await fs.rm(tempPath, { force: true }).catch(() => {});
    throw error;
  }
  return targetPath;
}

async function resetBackupDirectory() {
  await mutateDirectories((directories) => {
    directories.backup = null;
  });
  return defaultBackupDirectory();
}

async function readDocumentation(kind) {
  if (!["license", "manual"].includes(kind)) {
    throw new Error(L("Neplatný typ dokumentace."));
  }
  const filename = kind === "license"
    ? "LICENSE.txt"
    : language === "en"
      ? "MANUAL.en.md"
      : language === "de"
        ? "MANUAL.de.md"
        : "MANUAL.md";
  return fs.readFile(path.join(__dirname, filename), "utf8");
}

async function readDefaultSettings() {
  return fs.readFile(path.join(__dirname, "default-settings.json"), "utf8");
}

async function extractPortableUpdate(zipPath, extractDirectory) {
  const archive = await require("unzipper").Open.file(zipPath);
  const MAX_ENTRIES = 5000;
  const MAX_UNCOMPRESSED_BYTES = 1024 * 1024 * 1024;
  if (archive.files.length > MAX_ENTRIES) {
    throw new Error(L("Balíček aktualizace překračuje maximální povolenou velikost."));
  }
  const resolvedExtract = path.resolve(extractDirectory);
  const names = new Set();
  let totalUncompressed = 0;
  for (const entry of archive.files) {
    const name = entry.path;
    const components = name.replace(/\/$/, "").split("/");
    const isSymlink = ((entry.externalFileAttributes >>> 16) & 0xf000) === 0xa000;
    const isEncrypted = Boolean(entry.flags & 1);
    const key = name.replace(/\/$/, "").toLowerCase();
    totalUncompressed += Number(entry.uncompressedSize) || 0;
    if (totalUncompressed > MAX_UNCOMPRESSED_BYTES) {
      throw new Error(L("Balíček aktualizace překračuje maximální povolenou velikost."));
    }
    if (!name || name.startsWith("..") || isSymlink || isEncrypted ||
        (entry.type === "File" && name.endsWith("/")) ||
        names.has(key) || components.some((component) =>
      !component || component === "." || component === ".." ||
      /[<>:"\\|?*\u0000-\u001f\u007f]/.test(component) ||
      /[. ]$/.test(component) ||
      /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(component)
    )) {
      throw new Error(L("Aktualizace obsahuje neplatnou položku ZIP archivu."));
    }
    const resolvedDest = path.resolve(resolvedExtract, ...components);
    const rel = path.relative(resolvedExtract, resolvedDest);
    if (!rel || rel.startsWith(`..${path.sep}`) || rel === ".." || path.isAbsolute(rel)) {
      throw new Error(L("Aktualizace obsahuje neplatnou položku ZIP archivu."));
    }
    names.add(key);
  }
  let streamedUncompressed = 0;
  for (const entry of archive.files) {
    const destination = path.join(extractDirectory, ...entry.path.replace(/\/$/, "").split("/"));
    if (entry.type === "Directory") {
      await rawFs.promises.mkdir(destination, { recursive: true });
    } else if (entry.type === "File") {
      await rawFs.promises.mkdir(path.dirname(destination), { recursive: true });
      const entryStream = entry.stream();
      entryStream.on("data", (chunk) => {
        streamedUncompressed += chunk.length;
        if (streamedUncompressed > MAX_UNCOMPRESSED_BYTES) {
          entryStream.destroy(new Error(L("Balíček aktualizace překračuje maximální povolenou velikost.")));
        }
      });
      await pipeline(entryStream, rawFs.createWriteStream(destination, { flags: "wx" }));
    } else {
      throw new Error(L("Aktualizace obsahuje neplatnou položku ZIP archivu."));
    }
  }
}

function portableUrl(version) {
  if (typeof version !== "string" || !/^\d+\.\d+\.\d+$/.test(version)) {
    throw new Error(L("Neplatná verze portable aktualizace."));
  }
  return `https://github.com/Gunbustercz/PlanCheck-Updates/releases/download/v${version}/plancheck-portable-safe-${version}.zip`;
}

function getResponse(url, redirects = 0) {
  return new Promise((resolve, reject) => {
    const request = https.get(url, (response) => {
      if (response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
        response.resume();
        let next;
        try {
          next = new URL(response.headers.location, url);
        } catch {
          reject(new Error(L("Neplatné přesměrování při stahování aktualizace.")));
          return;
        }
        if (redirects >= 5 || next.protocol !== "https:" || !ALLOWED_UPDATE_HOSTS.has(next.hostname.toLowerCase())) {
          reject(new Error(L("Neplatné přesměrování při stahování aktualizace.")));
        } else {
          resolve(getResponse(next.toString(), redirects + 1));
        }
        return;
      }
      if (response.statusCode !== 200) {
        response.resume();
        reject(new Error(L("Stažení aktualizace skončilo kódem {0}.", response.statusCode)));
        return;
      }
      resolve(response);
    });
    request.setTimeout(30000, () => request.destroy(new Error(L("Stahování aktualizace vypršelo."))));
    request.on("error", reject);
  });
}

async function fetchText(url) {
  const response = await getResponse(url);
  let data = "";
  response.setEncoding("utf8");
  for await (const chunk of response) {
    data += chunk;
    if (data.length > 100000) throw new Error(L("Metadata aktualizace jsou příliš velká."));
  }
  return data;
}

function isNewerSemver(latestVersion, currentVersion) {
  if (!/^\d+\.\d+\.\d+$/.test(latestVersion) || !/^\d+\.\d+\.\d+$/.test(currentVersion)) {
    throw new Error(L("Neplatná verze portable aktualizace."));
  }
  const latestParts = latestVersion.split(".").map(BigInt);
  const currentParts = currentVersion.split(".").map(BigInt);
  const diff = latestParts.findIndex((part, index) => part !== currentParts[index]);
  return diff !== -1 && latestParts[diff] > currentParts[diff];
}

async function downloadPortableUpdate(latestVersion) {
  if (!await isPortableInstallation()) {
    throw new Error(L("Portable aktualizaci lze spustit pouze z portable verze aplikace."));
  }
  const zipUrl = portableUrl(latestVersion);
  if (!isNewerSemver(latestVersion, app.getVersion())) {
    throw new Error(L("Používaná verze je aktuální."));
  }
  if (portableUpdateInFlight) {
    throw new Error(L("Portable aktualizace již probíhá."));
  }
  portableUpdateInFlight = true;
  const appDirectory = path.dirname(process.resourcesPath);
  let tempDirectory = null;
  let helperStarted = false;
  try {
    tempDirectory = await fs.mkdtemp(path.join(os.tmpdir(), "plancheck-update-"));
    const relativeTemp = path.relative(appDirectory, tempDirectory);
    if (path.resolve(appDirectory) === path.parse(appDirectory).root || !relativeTemp ||
        (!relativeTemp.startsWith(`..${path.sep}`) && relativeTemp !== ".." && !path.isAbsolute(relativeTemp))) {
      throw new Error(L("Portable aplikaci nelze z této složky aktualizovat."));
    }
    const checksum = (await fetchText(`${zipUrl}.sha256`)).trim();
    if (!/^[a-f0-9]{64}$/.test(checksum)) throw new Error(L("Kontrolní součet portable aktualizace je neplatný."));
    const zipPath = path.join(tempDirectory, "plancheck-update.zip");
    const zipResponse = await getResponse(zipUrl);
    const MAX_ZIP_BYTES = 500 * 1024 * 1024;
    const zipTotal = Number(zipResponse.headers["content-length"]) || 0;
    if (zipTotal > MAX_ZIP_BYTES) {
      zipResponse.resume();
      throw new Error(L("Balíček aktualizace překračuje maximální povolenou velikost."));
    }
    let zipTransferred = 0;
    let lastProgressAt = 0;
    sendToMainWindow("updates:progress", { percent: 0, transferred: 0, total: zipTotal, bytesPerSecond: 0 });
    zipResponse.on("data", (chunk) => {
      zipTransferred += chunk.length;
      if (zipTransferred > MAX_ZIP_BYTES) {
        zipResponse.destroy(new Error(L("Balíček aktualizace překračuje maximální povolenou velikost.")));
        return;
      }
      const now = Date.now();
      if (now - lastProgressAt >= 100) {
        lastProgressAt = now;
        sendToMainWindow("updates:progress", {
          percent: zipTotal > 0 ? (zipTransferred / zipTotal) * 100 : 0,
          transferred: zipTransferred,
          total: zipTotal,
          bytesPerSecond: 0
        });
      }
    });
    await pipeline(zipResponse, rawFs.createWriteStream(zipPath));
    sendToMainWindow("updates:progress", { percent: 100, transferred: zipTransferred, total: zipTransferred, bytesPerSecond: 0 });
    if (await hashFile(zipPath) !== checksum) throw new Error(L("Kontrola stažené portable aktualizace selhala."));

    const extractDirectory = path.join(tempDirectory, "extracted");
    await fs.mkdir(extractDirectory, { recursive: true });
    await extractPortableUpdate(zipPath, extractDirectory);
    let sourceDirectory = extractDirectory;
    const entries = await fs.readdir(extractDirectory, { withFileTypes: true });
    if (entries.length === 1 && entries[0].isDirectory()) {
      sourceDirectory = path.join(extractDirectory, entries[0].name);
    }
    const executableName = path.basename(process.execPath);
    const manifest = await validateSource(sourceDirectory, executableName);
    try {
      await ensureSafeReplacement(appDirectory, manifest);
    } catch (error) {
      throw new Error(`${L("Portable aktualizaci nelze bezpečně provést. Zálohujte data a aktualizujte aplikaci ručně podle návodu.")} ${error.message}`);
    }
    await Promise.all(["portable-update.cjs", "portable-update-runner.cjs"].map((name) =>
      fs.copyFile(path.join(__dirname, name), path.join(tempDirectory, name))
    ));
    const configPath = path.join(tempDirectory, "config.json");
    await fs.writeFile(configPath, JSON.stringify({
      root: appDirectory, source: sourceDirectory, executableName,
      version: latestVersion, pid: process.pid, cleanupDirectory: tempDirectory, language
    }), "utf8");
    const logPath = path.join(tempDirectory, "update.log");
    const log = await fs.open(logPath, "w");
    let child;
    try {
      child = spawn(path.join(sourceDirectory, executableName), [
        path.join(tempDirectory, "portable-update-runner.cjs"), configPath
      ], {
        detached: true, stdio: ["ignore", log.fd, log.fd], cwd: tempDirectory,
        env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" }
      });
      await new Promise((resolve, reject) => {
        child.once("spawn", resolve);
        child.once("error", reject);
      });
    } finally {
      await log.close();
    }
    let ready = false;
    for (let attempt = 0; attempt < 300; attempt++) {
      try {
        await fs.access(path.join(tempDirectory, "helper-ready"));
        ready = true;
        break;
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
      }
      if (child.exitCode !== null || child.signalCode !== null) break;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    if (!ready || child.exitCode !== null || child.signalCode !== null) {
      if (child.exitCode === null && child.signalCode === null) {
        child.kill();
        await new Promise((resolve) => {
          if (child.exitCode !== null || child.signalCode !== null) return resolve();
          child.once("exit", resolve);
          setTimeout(resolve, 10000).unref();
        });
      }
      const details = (await fs.readFile(logPath, "utf8")).trim();
      throw new Error(L("Pomocný proces portable aktualizace se nepodařilo spustit.{0}", details ? ` ${details}` : ""));
    }
    child.unref();
    helperStarted = true;
    app.quit();
    return { status: "started", version: latestVersion };
  } finally {
    portableUpdateInFlight = false;
    if (!helperStarted && tempDirectory) {
      await rawFs.promises.rm(tempDirectory, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
    }
  }
}

function flatpakUrl(version) {
  if (typeof version !== "string" || !/^\d+\.\d+\.\d+$/.test(version)) {
    throw new Error(L("Neplatná verze aktualizace Flatpak."));
  }
  return `https://github.com/Gunbustercz/PlanCheck-Updates/releases/download/v${version}/plancheck-linux-${version}.flatpak`;
}

async function checkFlatpakUpdates() {
  try {
    const latestUrl = "https://github.com/Gunbustercz/PlanCheck-Updates/releases/latest/download/latest-linux.yml";
    const latestText = await fetchText(latestUrl);
    const versionMatch = latestText.match(/^version:\s*(.+)$/m);
    const latestVersion = versionMatch ? versionMatch[1].trim().replace(/^['"]|['"]$/g, "") : null;
    if (!latestVersion) {
      throw new Error(L("Metadata aktualizace neobsahují verzi."));
    }
    const currentVersion = app.getVersion();
    flatpakUrl(latestVersion);
    if (!isNewerSemver(latestVersion, currentVersion)) {
      pendingFlatpakVersion = null;
      sendToMainWindow("updates:none", currentVersion);
      return { status: "none", message: L("Používaná verze je aktuální.") };
    }
    let checksum;
    try {
      checksum = (await fetchText(`${flatpakUrl(latestVersion)}.sha256`)).trim();
    } catch {
      throw new Error(L("Aktualizace Flatpak zatím není k dispozici. Stáhněte ji ručně ze stránky Releases."));
    }
    if (!/^[a-f0-9]{64}$/.test(checksum)) {
      throw new Error(L("Kontrolní součet aktualizace Flatpak je neplatný."));
    }
    pendingFlatpakVersion = latestVersion;
    downloadedFlatpakPath = null;
    sendToMainWindow("updates:available", latestVersion);
    return {
      status: "flatpak-available",
      version: latestVersion,
      message: L("Je dostupná aktualizace {0}.", latestVersion)
    };
  } catch (error) {
    return { status: "error", message: error.message };
  }
}

async function downloadFlatpakUpdate() {
  const version = pendingFlatpakVersion;
  if (!version) {
    throw new Error(L("Nejprve zkontrolujte dostupnost aktualizace."));
  }
  if (!isNewerSemver(version, app.getVersion())) {
    throw new Error(L("Používaná verze je aktuální."));
  }
  if (flatpakUpdateInFlight) {
    throw new Error(L("Stahování aktualizace Flatpak již probíhá."));
  }
  flatpakUpdateInFlight = true;
  const bundleUrl = flatpakUrl(version);
  const updatesDir = path.join(app.getPath("documents"), "PlanCheck", "updates");
  const tempPath = path.join(updatesDir, `.plancheck-flatpak-${crypto.randomUUID()}.tmp`);
  const finalPath = path.join(updatesDir, `plancheck-linux-${version}.flatpak`);
  try {
    await fs.mkdir(updatesDir, { recursive: true });
    const checksum = (await fetchText(`${bundleUrl}.sha256`)).trim();
    if (!/^[a-f0-9]{64}$/.test(checksum)) {
      throw new Error(L("Kontrolní součet aktualizace Flatpak je neplatný."));
    }
    const response = await getResponse(bundleUrl);
    const MAX_FLATPAK_BYTES = 500 * 1024 * 1024;
    const total = Number(response.headers["content-length"]) || 0;
    if (total > MAX_FLATPAK_BYTES) {
      response.resume();
      throw new Error(L("Balíček aktualizace překračuje maximální povolenou velikost."));
    }
    let transferred = 0;
    let lastProgressAt = 0;
    sendToMainWindow("updates:progress", { percent: 0, transferred: 0, total, bytesPerSecond: 0 });
    response.on("data", (chunk) => {
      transferred += chunk.length;
      if (transferred > MAX_FLATPAK_BYTES) {
        response.destroy(new Error(L("Balíček aktualizace překračuje maximální povolenou velikost.")));
        return;
      }
      const now = Date.now();
      if (now - lastProgressAt >= 100) {
        lastProgressAt = now;
        sendToMainWindow("updates:progress", {
          percent: total > 0 ? (transferred / total) * 100 : 0,
          transferred,
          total,
          bytesPerSecond: 0
        });
      }
    });
    await pipeline(response, rawFs.createWriteStream(tempPath));
    sendToMainWindow("updates:progress", { percent: 100, transferred, total: transferred, bytesPerSecond: 0 });
    if (await hashFile(tempPath) !== checksum) {
      throw new Error(L("Kontrola stažené aktualizace Flatpak selhala."));
    }
    await fs.rename(tempPath, finalPath);
    // Uklidíme starší stažené Flatpak balíčky ve složce updates.
    const existing = await fs.readdir(updatesDir).catch(() => []);
    for (const entry of existing) {
      if (entry.startsWith("plancheck-linux-") && entry.endsWith(".flatpak") && entry !== path.basename(finalPath)) {
        await fs.rm(path.join(updatesDir, entry), { force: true }).catch(() => {});
      }
    }
    downloadedFlatpakPath = finalPath;
    sendToMainWindow("updates:downloaded", { flatpakPath: finalPath, version });
    return { status: "downloaded", path: finalPath, version };
  } catch (error) {
    await fs.rm(tempPath, { force: true }).catch(() => {});
    throw error;
  } finally {
    flatpakUpdateInFlight = false;
  }
}

async function installFlatpakUpdate() {
  if (!downloadedFlatpakPath) {
    throw new Error(L("Stažený balíček Flatpak nebyl nalezen."));
  }
  try {
    await fs.access(downloadedFlatpakPath);
  } catch {
    throw new Error(L("Stažený balíček Flatpak nebyl nalezen."));
  }
  const openError = await shell.openPath(downloadedFlatpakPath);
  if (openError) {
    throw new Error(L("Balíček Flatpak se nepodařilo otevřít ({0}). Uložený soubor: {1}", openError, downloadedFlatpakPath));
  }
  return { status: "opened", path: downloadedFlatpakPath };
}

async function checkForUpdates() {
  if (!app.isPackaged) {
    return { status: "development", message: L("Automatická kontrola je v instalované aplikaci dostupná.") };
  }
  const appDirectory = path.dirname(process.resourcesPath);
  if (fs && await fs.stat(path.join(appDirectory, "portable.marker")).then(() => true).catch(() => false)) {
    try {
      const latestUrl = "https://github.com/Gunbustercz/PlanCheck-Updates/releases/latest/download/latest.yml";
      const latestText = await fetchText(latestUrl);
      const versionMatch = latestText.match(/^version:\s*(.+)$/m);
      const latestVersion = versionMatch ? versionMatch[1].trim().replace(/^['"]|['"]$/g, "") : null;
      if (!latestVersion) {
        throw new Error(L("Metadata aktualizace neobsahují verzi."));
      }
      const currentVersion = app.getVersion();
      portableUrl(latestVersion);
      if (!/^\d+\.\d+\.\d+$/.test(currentVersion)) throw new Error(L("Neplatná verze portable aktualizace."));
      const currentParts = currentVersion.split(".").map(BigInt);
      const latestParts = latestVersion.split(".").map(BigInt);
      const comparison = latestParts.findIndex((part, index) => part !== currentParts[index]);
      if (comparison === -1 || latestParts[comparison] < currentParts[comparison]) {
        return { status: "none", message: L("Používaná verze je aktuální.") };
      }
      const checksumUrl = `${portableUrl(latestVersion)}.sha256`;
      let checksum;
      try {
        checksum = (await fetchText(checksumUrl)).trim();
      } catch (error) {
        throw new Error(`${L("Bezpečná portable aktualizace není k dispozici. Aktualizujte aplikaci ručně podle návodu.")} ${error.message}`);
      }
      if (!/^[a-f0-9]{64}$/.test(checksum)) throw new Error(L("Kontrolní součet portable aktualizace je neplatný."));
      return {
        status: "portable-available",
        version: latestVersion,
        message: L("Je dostupná aktualizace {0}.", latestVersion)
      };
    } catch (error) {
      return { status: "error", message: error.message };
    }
  }
  if (process.env && process.env.FLATPAK_ID) {
    return checkFlatpakUpdates();
  }
  if (process.platform === "linux" && !(process.env && process.env.APPIMAGE)) {
    return { status: "unsupported", message: L("V rozbalené linuxové verzi (tar.gz) stáhněte novou verzi ručně ze stránky Releases.") };
  }
  try {
    if (!autoUpdater) {
      ({ autoUpdater } = require("electron-updater"));
      autoUpdater.autoDownload = false;
      autoUpdater.on("update-available", (info) => {
        sendToMainWindow("updates:available", info.version);
      });
      autoUpdater.on("update-not-available", (info) => {
        sendToMainWindow("updates:none", info.version);
      });
      autoUpdater.on("download-progress", (progress) => {
        sendToMainWindow("updates:progress", {
          percent: progress.percent,
          transferred: progress.transferred,
          total: progress.total,
          bytesPerSecond: progress.bytesPerSecond
        });
      });
      autoUpdater.on("update-downloaded", () => {
        sendToMainWindow("updates:downloaded");
      });
      autoUpdater.on("error", (error) => {
        sendToMainWindow("updates:error", error.message);
      });
    }
    const result = await autoUpdater.checkForUpdates();
    const remoteVersion = result && result.updateInfo && typeof result.updateInfo.version === "string"
      ? result.updateInfo.version.trim()
      : "";
    const currentVersion = app.getVersion();
    if (remoteVersion && /^\d+\.\d+\.\d+$/.test(remoteVersion) && /^\d+\.\d+\.\d+$/.test(currentVersion)) {
      if (isNewerSemver(remoteVersion, currentVersion)) {
        return {
          status: "available",
          version: remoteVersion,
          message: L("Je dostupná aktualizace {0}.", remoteVersion)
        };
      }
      return {
        status: "none",
        version: currentVersion,
        message: L("Používaná verze {0} je aktuální.", currentVersion)
      };
    }
    return {
      status: "none",
      version: currentVersion,
      message: L("Používaná verze {0} je aktuální.", currentVersion)
    };
  } catch (error) {
    return { status: "error", message: error.message };
  }
}

function createWindow() {
  loadUiPrefsSync();
  const splashStartedAt = createSplashWindow();
  const mainBg = uiPrefs.theme === "dark" ? "#0f151c" : "#eef1f5";
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 900,
    minWidth: 760,
    minHeight: 600,
    show: false,
    backgroundColor: mainBg,
    autoHideMenuBar: true,
    title: "PlanCheck",
    icon: path.join(__dirname, "app-icon.png"),
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  let mainRevealed = false;
  let revealTimer = null;
  let fallbackTimer = null;
  const revealMainWindow = () => {
    if (mainRevealed) {
      return;
    }
    mainRevealed = true;
    if (fallbackTimer) {
      clearTimeout(fallbackTimer);
      fallbackTimer = null;
    }
    if (revealTimer) {
      clearTimeout(revealTimer);
      revealTimer = null;
    }
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (!mainWindow.isVisible()) {
        mainWindow.show();
      }
      mainWindow.focus();
    }
    closeSplashWindow();
  };

  const scheduleReveal = () => {
    if (mainRevealed || revealTimer) {
      return;
    }
    const elapsed = Date.now() - splashStartedAt;
    const remaining = Math.max(0, SPLASH_MIN_DURATION_MS - elapsed);
    revealTimer = setTimeout(revealMainWindow, remaining);
  };

  fallbackTimer = setTimeout(revealMainWindow, 5000);
  fallbackTimer.unref();

  mainWindow.once("ready-to-show", scheduleReveal);
  mainWindow.setMenuBarVisibility(false);
  mainWindow.on("closed", () => {
    clearTimeout(fallbackTimer);
    if (revealTimer) {
      clearTimeout(revealTimer);
      revealTimer = null;
    }
    closeSplashWindow();
    mainWindow = null;
  });
  mainWindow.webContents.on("will-prevent-unload", (event) => {
    // Rozepsaný koncept měření se ukládá automaticky v beforeunload; nezablokujeme zavření okna ani aktualizace.
    event.preventDefault();
  });
  mainWindow.webContents.on("will-navigate", (event, url) => {
    if (url !== APP_INDEX_URL) {
      event.preventDefault();
    }
  });
  mainWindow.webContents.on("will-attach-webview", (event) => {
    event.preventDefault();
  });
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    try {
      const parsed = new URL(url);
      if (parsed.protocol === "https:") {
        shell.openExternal(parsed.toString()).catch(() => {});
      }
    } catch {
      // Neplatnou adresu ignorujeme.
    }
    return { action: "deny" };
  });
  const readyArgument = process.argv.find((argument) => argument.startsWith("--portable-update-ready="));
  if (readyArgument) {
    mainWindow.webContents.once("did-finish-load", () => {
      confirmPortableStartup(readyArgument.slice("--portable-update-ready=".length)).catch((error) => {
        dialog.showErrorBox("PlanCheck", L("Potvrzení spuštění portable aktualizace selhalo: {0}", error.message));
      });
    });
  }
  mainWindow.loadFile(path.join(__dirname, "index.html")).catch((error) => {
    console.error("Failed to load index.html:", error);
    revealMainWindow();
  });
}

function closeSplashWindow() {
  if (splashWindow && !splashWindow.isDestroyed()) {
    splashWindow.close();
  }
  splashWindow = null;
}

function createSplashWindow() {
  closeSplashWindow();
  const splashBg = uiPrefs.theme === "light" ? "#f4f7fa" : "#141f2c";
  splashWindow = new BrowserWindow({
    width: 440,
    height: 286,
    frame: false,
    resizable: false,
    minimizable: false,
    maximizable: false,
    center: true,
    alwaysOnTop: true,
    show: false,
    backgroundColor: splashBg,
    title: "PlanCheck",
    icon: path.join(__dirname, "app-icon.png"),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  splashWindow.setMenuBarVisibility(false);
  splashWindow.on("closed", () => {
    splashWindow = null;
  });
  splashWindow.webContents.on("will-navigate", (event) => {
    event.preventDefault();
  });
  splashWindow.webContents.on("will-attach-webview", (event) => {
    event.preventDefault();
  });
  splashWindow.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  splashWindow.once("ready-to-show", () => {
    if (splashWindow && !splashWindow.isDestroyed()) {
      splashWindow.show();
    }
  });
  const startupLocale = uiPrefs.language || "cs";
  splashWindow.loadFile(path.join(__dirname, "splash.html"), {
    query: {
      v: app.getVersion(),
      lang: startupLocale,
      theme: uiPrefs.theme,
      palette: uiPrefs.palette
    }
  }).catch(() => {});
  return Date.now();
}

async function cleanupPortableDownload(data) {
  const directory = data.cleanupDirectory;
  const resolvedTmp = path.resolve(os.tmpdir());
  const resolvedParent = typeof directory === "string" ? path.resolve(path.dirname(directory)) : "";
  const sameParent = process.platform === "win32"
    ? resolvedParent.toLowerCase() === resolvedTmp.toLowerCase()
    : resolvedParent === resolvedTmp;
  if (typeof directory !== "string" || !sameParent ||
      !path.basename(directory).startsWith("plancheck-update-") ||
      !Number.isSafeInteger(data.helperPid) || data.helperPid <= 0) {
    throw new Error(L("Neplatné parametry čištění portable aktualizace."));
  }
  for (let attempt = 0; attempt < 600; attempt++) {
    try {
      process.kill(data.helperPid, 0);
    } catch (error) {
      if (error.code !== "ESRCH" && error.code !== "EPERM") throw error;
      try {
        const cwdResolved = path.resolve(process.cwd());
        const dirResolved = path.resolve(directory);
        const rel = path.relative(dirResolved, cwdResolved);
        if (!rel || (!rel.startsWith(`..${path.sep}`) && rel !== ".." && !path.isAbsolute(rel))) {
          process.chdir(executableDirectory());
        }
      } catch {
        // Ignoruj chybu chdir a pokus se o smazání složky.
      }
      await rawFs.promises.rm(directory, { recursive: true, force: true, maxRetries: 5, retryDelay: 250 });
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(L("Pomocný proces aktualizace stále běží. Dočasné soubory: {0}", directory));
}

async function confirmPortableStartup(encoded) {
  const data = JSON.parse(Buffer.from(encoded, "base64").toString("utf8"));
  const expectedParent = path.resolve(path.dirname(executableDirectory()));
  const actualParent = typeof data.readyPath === "string" ? path.resolve(path.dirname(path.dirname(data.readyPath))) : "";
  const sameParent = process.platform === "win32"
    ? actualParent.toLowerCase() === expectedParent.toLowerCase()
    : actualParent === expectedParent;
  if (data.version !== app.getVersion() || typeof data.readyPath !== "string" ||
      path.basename(data.readyPath) !== "ready" ||
      !path.basename(path.dirname(data.readyPath)).startsWith(".plancheck-update-") ||
      !sameParent) {
    throw new Error(L("Neplatné potvrzení spuštění portable aktualizace."));
  }
  await fs.writeFile(data.readyPath, data.version, { encoding: "utf8", flag: "wx" });
  await cleanupPortableDownload(data);
}

const MEASUREMENTS_DIR_NAME = "measurements";
const MEASUREMENT_FILENAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*\.json$/;

function defaultMeasurementsDirectory() {
  return path.join(app.getPath("documents"), "PlanCheck", MEASUREMENTS_DIR_NAME);
}

async function measurementsDirectory() {
  const directories = await readDirectories();
  return directories.measurements || defaultMeasurementsDirectory();
}

function safeMeasurementFilename(name) {
  return typeof name === "string" && MEASUREMENT_FILENAME_PATTERN.test(name) && !name.includes("..")
    ? name
    : null;
}

const BINARY_CHARACTERISTIC_TYPE = "Rozměr OK / NOK";

function sanitizeArchiveToken(value) {
  return String(value ?? "")
    .replace(/[^A-Za-z0-9._-]+/g, "_")
    .replace(/\.+/g, ".")
    .replace(/^\.+|\.+$/g, "")
    .slice(0, 60) || "bez";
}

function recordResultOk(record, result, fallbackIndex) {
  const snapshot = Array.isArray(record.characteristics) ? record.characteristics : [];
  const indexOffset = Number.isInteger(Number(result?.index)) ? Number(result.index) - 1 : fallbackIndex;
  const byIndex = indexOffset >= 0 && indexOffset < snapshot.length ? snapshot[indexOffset] : null;
  const characteristic = (byIndex && (!result?.number || byIndex.number === result.number))
    ? byIndex
    : (snapshot.find((entry) => entry && result?.number && entry.number === result.number) || byIndex || null);
  if (characteristic?.characteristicType === BINARY_CHARACTERISTIC_TYPE) {
    return String(result?.value ?? "").trim() === "0";
  }
  return result?.ok === true;
}

async function saveMeasurementRecord(record) {
  if (!record || typeof record !== "object" || typeof record.savedAt !== "string" ||
      typeof record.partId !== "string" || !Array.isArray(record.results) || !Array.isArray(record.characteristics)) {
    throw new Error(L("Záznam měření má neplatný formát."));
  }
  const directory = await measurementsDirectory();
  await fs.mkdir(directory, { recursive: true });
  const rawDigits = record.savedAt.replace(/[^0-9]/g, "");
  const fallbackDigits = new Date().toISOString().replace(/[^0-9]/g, "");
  const stamp = (rawDigits.length >= 14 ? rawDigits : fallbackDigits).slice(0, 17).padEnd(17, "0");
  const suffix = crypto.randomBytes(3).toString("hex");
  const filename = `${stamp}_${sanitizeArchiveToken(record.serialNumber)}_${suffix}.json`;
  if (!safeMeasurementFilename(filename)) {
    throw new Error(L("Neplatný název záznamu měření."));
  }
  const finalPath = path.join(directory, filename);
  const tempPath = path.join(directory, `.tmp-${crypto.randomUUID()}`);
  try {
    await fs.writeFile(tempPath, JSON.stringify(record, null, 2), { encoding: "utf8" });
    await renameWithRetry(tempPath, finalPath);
    if (cachedMeasurementsDir === directory) {
      const stat = await fs.stat(finalPath).catch(() => null);
      if (stat) {
        const results = Array.isArray(record.results) ? record.results : [];
        measurementSummaryCache.set(filename, {
          mtimeMs: stat.mtimeMs,
          size: stat.size,
          summary: {
            file: filename,
            savedAt: typeof record.savedAt === "string" ? record.savedAt : "",
            partId: typeof record.partId === "string" ? record.partId : "",
            partName: typeof record.partName === "string" ? record.partName : "",
            serialNumber: typeof record.serialNumber === "string" ? record.serialNumber : "",
            operator: typeof record.operator === "string" ? record.operator : "",
            resultCount: results.length,
            allOk: results.length > 0
              ? results.every((result, idx) => result && recordResultOk(record, result, idx))
              : false
          }
        });
      }
    }
  } catch (error) {
    await fs.rm(tempPath, { force: true }).catch(() => {});
    throw error;
  }
  return { file: filename, directory };
}

const measurementSummaryCache = new Map();
let cachedMeasurementsDir = "";

async function listMeasurementRecords() {
  const directory = await measurementsDirectory();
  if (cachedMeasurementsDir !== directory) {
    measurementSummaryCache.clear();
    cachedMeasurementsDir = directory;
  }
  let entries;
  try {
    entries = await fs.readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (error.code === "ENOENT") {
      measurementSummaryCache.clear();
      return { directory, items: [] };
    }
    throw error;
  }
  const filenames = [];
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const safeName = safeMeasurementFilename(entry.name);
    if (safeName) filenames.push(safeName);
  }
  const activeSet = new Set(filenames);
  for (const cachedKey of measurementSummaryCache.keys()) {
    if (!activeSet.has(cachedKey)) {
      measurementSummaryCache.delete(cachedKey);
    }
  }
  const items = [];
  const CONCURRENCY = 16;
  for (let offset = 0; offset < filenames.length; offset += CONCURRENCY) {
    const batch = filenames.slice(offset, offset + CONCURRENCY);
    const resultsBatch = await Promise.all(batch.map(async (safeName) => {
      const fullPath = path.join(directory, safeName);
      try {
        const stat = await fs.stat(fullPath);
        const cached = measurementSummaryCache.get(safeName);
        if (cached && cached.mtimeMs === stat.mtimeMs && cached.size === stat.size) {
          return cached.summary;
        }
        const record = JSON.parse(await fs.readFile(fullPath, "utf8"));
        const results = Array.isArray(record.results) ? record.results : [];
        const summary = {
          file: safeName,
          savedAt: typeof record.savedAt === "string" ? record.savedAt : "",
          partId: typeof record.partId === "string" ? record.partId : "",
          partName: typeof record.partName === "string" ? record.partName : "",
          serialNumber: typeof record.serialNumber === "string" ? record.serialNumber : "",
          operator: typeof record.operator === "string" ? record.operator : "",
          resultCount: results.length,
          allOk: results.length > 0
            ? results.every((result, idx) => result && recordResultOk(record, result, idx))
            : false
        };
        measurementSummaryCache.set(safeName, { mtimeMs: stat.mtimeMs, size: stat.size, summary });
        return summary;
      } catch {
        measurementSummaryCache.delete(safeName);
        return null;
      }
    }));
    for (const item of resultsBatch) {
      if (item) items.push(item);
    }
  }
  items.sort((a, b) => String(b.savedAt).localeCompare(String(a.savedAt)));
  return { directory, items };
}

async function loadMeasurementRecord(filename) {
  const safeName = safeMeasurementFilename(filename);
  if (!safeName) {
    throw new Error(L("Neplatný název záznamu měření."));
  }
  const resolvedDirectory = path.resolve(await measurementsDirectory());
  const filePath = path.resolve(resolvedDirectory, safeName);
  if (path.dirname(filePath) !== resolvedDirectory) {
    throw new Error(L("Neplatný název záznamu měření."));
  }
  const record = JSON.parse(await fs.readFile(filePath, "utf8"));
  if (!record || typeof record !== "object" || !Array.isArray(record.results)) {
    throw new Error(L("Záznam měření má neplatný formát."));
  }
  return record;
}

async function deleteMeasurementRecord(filename) {
  const safeName = safeMeasurementFilename(filename);
  if (!safeName) {
    throw new Error(L("Neplatný název záznamu měření."));
  }
  await fs.rm(path.join(await measurementsDirectory(), safeName), { force: true });
  measurementSummaryCache.delete(safeName);
  return { ok: true };
}

function handleIpc(channel, handler) {
  ipcMain.handle(channel, (event, ...args) => {
    if (!mainWindow || mainWindow.isDestroyed() || event.senderFrame !== mainWindow.webContents.mainFrame) {
      throw new Error("Unauthorized IPC sender");
    }
    return handler(event, ...args);
  });
}

handleIpc("directory:get", (_event, kind) => getDirectoryInfo(kind));
handleIpc("directory:select", (_event, kind, defaultPath) => selectDirectory(kind, defaultPath));
handleIpc("directory:clear", (_event, kind) => clearDirectory(kind));
handleIpc("file:write", (_event, kind, filename, data, subfolderName) =>
  writeOutputFile(kind, filename, data, subfolderName));
handleIpc("backup:getDirectory", () => getBackupDirectory());
handleIpc("backup:selectDirectory", (_event, defaultPath) => selectBackupDirectory(defaultPath));
handleIpc("backup:save", (_event, filename, content) => saveBackupFile(filename, content));
handleIpc("backup:resetDirectory", () => resetBackupDirectory());
handleIpc("app:setLanguage", (_event, nextLanguage) => {
  const resolved = nextLanguage === "en" ? "en" : nextLanguage === "de" ? "de" : "cs";
  language = resolved;
  return saveUiPrefs({ language: resolved });
});
handleIpc("app:setUiPrefs", (_event, prefs) => saveUiPrefs(prefs));
handleIpc("documentation:read", (_event, kind) => readDocumentation(kind));
const PDF_GUIDES = [
  "PlanCheck-skoleni-obsluhy-CS.pdf",
  "PlanCheck-skoleni-serizovace-a-spravce-CS.pdf",
  "PlanCheck-operator-training-EN.pdf",
  "PlanCheck-setup-admin-training-EN.pdf"
];
handleIpc("docs:openPdf", async (_event, name) => {
  if (!PDF_GUIDES.includes(name)) throw new Error(L("Neplatná školicí příručka PDF."));
  const source = path.join(__dirname, "docs", name);
  const cacheDir = path.join(app.getPath("userData"), "docs-cache", app.getVersion());
  await fs.mkdir(cacheDir, { recursive: true, mode: 0o700 });
  const target = path.join(cacheDir, name);
  const sourceStat = await fs.stat(source);
  const targetStat = await fs.stat(target).catch(() => null);
  if (!targetStat || targetStat.size !== sourceStat.size || targetStat.mtimeMs < sourceStat.mtimeMs) {
    const tempTarget = path.join(cacheDir, `.${name}.${crypto.randomBytes(4).toString("hex")}.tmp`);
    try {
      await fs.copyFile(source, tempTarget);
      await renameWithRetry(tempTarget, target);
    } catch (error) {
      await fs.rm(tempTarget, { force: true }).catch(() => {});
      if (!targetStat) throw error;
    }
  }
  const openError = await shell.openPath(target);
  if (openError) {
    throw new Error(L("PDF příručku se nepodařilo otevřít: {0}", openError));
  }
  return "";
});
handleIpc("settings:getDefault", () => readDefaultSettings());
let autoUpdateDownloadInFlight = false;
handleIpc("updates:check", () => checkForUpdates());
handleIpc("updates:download", async () => {
  if (process.env && process.env.FLATPAK_ID) {
    return downloadFlatpakUpdate();
  }
  if (!autoUpdater) {
    throw new Error(L("Aktualizační služba není připravena. Zkontrolujte aktualizace znovu."));
  }
  if (autoUpdateDownloadInFlight) {
    return;
  }
  autoUpdateDownloadInFlight = true;
  try {
    return await autoUpdater.downloadUpdate();
  } finally {
    autoUpdateDownloadInFlight = false;
  }
});
handleIpc("updates:install", async () => {
  if (process.env && process.env.FLATPAK_ID) {
    return installFlatpakUpdate();
  }
  if (!autoUpdater) {
    throw new Error(L("Aktualizační služba není připravena. Zkontrolujte aktualizace znovu."));
  }
  return autoUpdater.quitAndInstall();
});
handleIpc("updates:portable", (_event, latestVersion) => downloadPortableUpdate(latestVersion));
const EXPORT_KIND_FILTERS = {
  csv: { ext: ".csv", name: "CSV", extensions: ["csv"] },
  png: { ext: ".png", name: "PNG", extensions: ["png"] },
  pdf: { ext: ".pdf", name: "PDF", extensions: ["pdf"] }
};

let pdfPrintSessionConfigured = false;
const activePdfRenderUrls = new Set();
let pdfRenderQueue = Promise.resolve();

function withTimeout(promise, ms, message) {
  let timer;
  const timeoutPromise = new Promise((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error(message)), ms);
    timer.unref();
  });
  return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timer));
}

function renderVectorPdfFromHtml(html) {
  const run = pdfRenderQueue.then(() => renderVectorPdfFromHtmlInner(html));
  pdfRenderQueue = run.catch(() => {});
  return run;
}

async function renderVectorPdfFromHtmlInner(html) {
  if (typeof html !== "string" || !html.trim() || Buffer.byteLength(html, "utf8") > 10 * 1024 * 1024) {
    throw new Error(L("Neplatný obsah pro vytvoření PDF."));
  }
  const printDir = path.join(app.getPath("userData"), "pdf-render-tmp");
  await fs.mkdir(printDir, { recursive: true, mode: 0o700 });
  const tempHtmlPath = path.join(printDir, `plancheck-pdf-${crypto.randomBytes(8).toString("hex")}.html`);
  const allowedFileUrl = pathToFileURL(tempHtmlPath).href;
  const printPartition = "plancheck-pdf-print";
  const printSession = session.fromPartition(printPartition, { cache: false });
  if (!pdfPrintSessionConfigured) {
    pdfPrintSessionConfigured = true;
    printSession.setPermissionRequestHandler((_wc, _p, cb) => cb(false));
    printSession.setPermissionCheckHandler(() => false);
    printSession.webRequest.onBeforeRequest((details, callback) => {
      const url = details.url || "";
      const isData = url.startsWith("data:image/");
      const isAllowedTempHtml = activePdfRenderUrls.has(url);
      callback({ cancel: !(isData || isAllowedTempHtml) });
    });
  }
  activePdfRenderUrls.add(allowedFileUrl);
  let printWin = null;
  try {
    await fs.writeFile(tempHtmlPath, html, { encoding: "utf8", mode: 0o600 });
    printWin = new BrowserWindow({
      show: false,
      width: 794,
      height: 1123,
      webPreferences: {
        partition: printPartition,
        javascript: false,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        webSecurity: true
      }
    });
    printWin.webContents.on("will-navigate", (event, url) => {
      if (url !== allowedFileUrl) event.preventDefault();
    });
    printWin.webContents.on("will-attach-webview", (event) => event.preventDefault());
    printWin.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    await withTimeout(printWin.loadFile(tempHtmlPath), 20000, L("Načtení šablony PDF překročilo časový limit."));
    const pdfBuffer = await withTimeout(printWin.webContents.printToPDF({
      printBackground: true,
      pageSize: "A4",
      preferCSSPageSize: true,
      margins: { top: 0, bottom: 0, left: 0, right: 0 }
    }), 30000, L("Generování PDF překročilo časový limit."));
    return new Uint8Array(pdfBuffer);
  } finally {
    activePdfRenderUrls.delete(allowedFileUrl);
    if (printWin && !printWin.isDestroyed()) {
      printWin.destroy();
    }
    await fs.unlink(tempHtmlPath).catch(() => {});
  }
}

function isPortalSingleFilePath(targetPath) {
  return /^\/run\/user\/\d+\/doc\//.test(String(targetPath || ""));
}

async function saveExportFile(defaultName, data, kind) {
  const spec = EXPORT_KIND_FILTERS[kind];
  if (!spec) {
    throw new Error(L("Neplatný typ exportovaného souboru."));
  }
  const cleanBase = path.basename(String(defaultName || `plancheck-export${spec.ext}`))
    .replace(/[<>:"/\\|?*\u0000-\u001f\u007f]/g, "_")
    .slice(0, 180) || `plancheck-export${spec.ext}`;
  const suggested = cleanBase.toLowerCase().endsWith(spec.ext) ? cleanBase : `${cleanBase}${spec.ext}`;
  const result = await dialog.showSaveDialog(mainWindow, {
    title: L("Uložit exportovaný soubor"),
    defaultPath: path.join(app.getPath("documents"), suggested),
    filters: [{ name: spec.name, extensions: spec.extensions }]
  });
  if (result.canceled || !result.filePath) {
    return { saved: false };
  }
  const portalPath = isPortalSingleFilePath(result.filePath);
  let targetPath = result.filePath;
  if (!portalPath && !path.extname(targetPath)) {
    targetPath = `${targetPath}${spec.ext}`;
  }
  let buffer;
  if (typeof data === "string") {
    buffer = Buffer.from(data, "utf8");
  } else if (ArrayBuffer.isView(data)) {
    buffer = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
  } else if (data instanceof ArrayBuffer) {
    buffer = Buffer.from(data);
  } else {
    throw new Error(L("Obsah souboru má neplatný formát."));
  }
  if (portalPath) {
    // xdg-document-portal uděluje oprávnění jen k jednomu souboru a sám zajišťuje atomickou výměnu.
    await fs.writeFile(targetPath, buffer);
  } else {
    const tempPath = `${targetPath}.${crypto.randomBytes(6).toString("hex")}.tmp`;
    try {
      await fs.writeFile(tempPath, buffer);
      await renameWithRetry(tempPath, targetPath);
    } catch (error) {
      await fs.rm(tempPath, { force: true }).catch(() => {});
      throw error;
    }
  }
  return { saved: true, path: targetPath, name: path.basename(targetPath) };
}

async function hasDuplicateSerialInArchive(partId, serialNumber) {
  const targetPartId = typeof partId === "string" ? partId : "";
  const targetSerial = typeof serialNumber === "string" ? serialNumber.trim().toLowerCase() : "";
  if (!targetPartId || !targetSerial) return false;
  const directory = await measurementsDirectory();
  if (cachedMeasurementsDir !== directory || measurementSummaryCache.size === 0) {
    await listMeasurementRecords();
  }
  for (const entry of measurementSummaryCache.values()) {
    const item = entry.summary;
    if (item && item.partId === targetPartId && String(item.serialNumber || "").trim().toLowerCase() === targetSerial) {
      return true;
    }
  }
  return false;
}

handleIpc("measurements:directory", async () => measurementsDirectory());
handleIpc("measurements:save", (_event, record) => saveMeasurementRecord(record));
handleIpc("measurements:list", () => listMeasurementRecords());
handleIpc("measurements:hasDuplicate", (_event, partId, serialNumber) => hasDuplicateSerialInArchive(partId, serialNumber));
handleIpc("measurements:load", (_event, filename) => loadMeasurementRecord(filename));
handleIpc("measurements:delete", (_event, filename) => deleteMeasurementRecord(filename));
handleIpc("pdf:renderHtml", (_event, html) => renderVectorPdfFromHtml(html));
handleIpc("export:saveFile", (_event, defaultName, data, kind) => saveExportFile(defaultName, data, kind));

async function pruneOldDocsCache() {
  const cacheRoot = path.join(app.getPath("userData"), "docs-cache");
  const currentVersion = app.getVersion();
  const entries = await fs.readdir(cacheRoot, { withFileTypes: true }).catch(() => []);
  for (const entry of entries) {
    if (entry.isDirectory() && entry.name !== currentVersion) {
      await fs.rm(path.join(cacheRoot, entry.name), { recursive: true, force: true }).catch(() => {});
    }
  }
}

const hasSingleInstanceLock = app.requestSingleInstanceLock();
if (!hasSingleInstanceLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible()) {
      if (mainWindow.isMinimized()) {
        mainWindow.restore();
      }
      mainWindow.focus();
    } else if (splashWindow && !splashWindow.isDestroyed()) {
      splashWindow.focus();
    }
  });
  app.whenReady().then(() => {
    if (process.env && process.env.FLATPAK_ID && typeof app.setDesktopName === "function") {
      app.setDesktopName(`${process.env.FLATPAK_ID}.desktop`);
    }
    Menu.setApplicationMenu(null);
    session.defaultSession.setPermissionRequestHandler((_webContents, _permission, callback) => callback(false));
    session.defaultSession.setPermissionCheckHandler(() => false);
    fs.rm(path.join(app.getPath("userData"), "pdf-render-tmp"), { recursive: true, force: true }).catch(() => {});
    pruneOldDocsCache().catch(() => {});
    createWindow();
    const cleanupArgument = process.argv.find((argument) => argument.startsWith("--portable-update-cleanup="));
    if (cleanupArgument) {
      try {
        const data = JSON.parse(Buffer.from(cleanupArgument.slice("--portable-update-cleanup=".length), "base64").toString("utf8"));
        cleanupPortableDownload(data).catch((error) => {
          dialog.showErrorBox("PlanCheck", L("Úklid dočasných souborů portable aktualizace selhal: {0}", error.message));
        });
      } catch (error) {
        dialog.showErrorBox("PlanCheck", L("Úklid dočasných souborů portable aktualizace selhal: {0}", error.message));
      }
    }
    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
      }
    });
  }).catch((error) => {
    console.error("Failed to initialize application:", error);
  });
}

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
