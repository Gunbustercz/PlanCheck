const { app, BrowserWindow, Menu, dialog, ipcMain, shell } = require("electron");
const fs = require("node:fs/promises");
const rawFs = require("original-fs");
const path = require("node:path");
const https = require("node:https");
const { spawn } = require("node:child_process");
const os = require("node:os");
const crypto = require("node:crypto");
const { pipeline } = require("node:stream/promises");
const { hashFile, validateSource, ensureSafeReplacement } = require("./portable-update.cjs");

const DIRECTORY_KINDS = new Set(["dfq", "pdf", "backup", "measurements"]);
const SETTINGS_FILENAME = "directories.json";
let mainWindow;
let autoUpdater = null;
let language = "cs";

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
  "Kontrola aktualizace byla zahájena.": "The update check has started.",
  "Záznam měření má neplatný formát.": "The measurement record has an invalid format.",
  "Neplatný název záznamu měření.": "Invalid measurement record name.",
  "Vyberte složku pro archiv měření": "Select the measurement archive folder",
};

function L(text, ...args) {
  const base = language === "en" && Object.hasOwn(MESSAGES_EN, text) ? MESSAGES_EN[text] : text;
  return base.replace(/\{(\d+)\}/g, (match, index) => (Number(index) < args.length ? String(args[index]) : match));
}

function assertDirectoryKind(kind) {
  if (!DIRECTORY_KINDS.has(kind)) {
    throw new Error(L("Neplatný typ cílové složky."));
  }
}

function settingsPath() {
  return path.join(app.getPath("userData"), SETTINGS_FILENAME);
}

async function readDirectories() {
  try {
    const contents = await fs.readFile(settingsPath(), "utf8");
    const parsed = JSON.parse(contents);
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
    if (error.code === "ENOENT") {
      return { dfq: null, pdf: null, measurements: null };
    }
    throw error;
  }
}

async function writeDirectories(directories) {
  const filePath = settingsPath();
  const temporaryPath = `${filePath}.tmp`;
  await fs.writeFile(temporaryPath, JSON.stringify({ ...directories, version: 2 }, null, 2), "utf8");
  await fs.rename(temporaryPath, filePath);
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
    title: L(kind === "dfq" ? "Vyberte cílovou složku pro DFQ" : kind === "measurements" ? "Vyberte složku pro archiv měření" : "Vyberte složku pro PDF"),
    defaultPath,
    properties: ["openDirectory", "createDirectory"]
  });
  if (result.canceled || result.filePaths.length === 0) {
    return null;
  }

  const selectedPath = result.filePaths[0];
  const directories = await readDirectories();
  directories[kind] = selectedPath;
  await writeDirectories(directories);

  return {
    name: path.basename(selectedPath),
    targetName: path.basename(selectedPath),
    parentPath: kind === "dfq" ? selectedPath : null
  };
}

async function clearDirectory(kind) {
  assertDirectoryKind(kind);
  const directories = await readDirectories();
  directories[kind] = null;
  await writeDirectories(directories);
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
    /[<>:"/\\|?*\u0000-\u001f]/.test(subfolderName) ||
    /[. ]$/.test(subfolderName) ||
    /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(subfolderName)
  )) {
    throw new Error(L("Neplatný název podsložky DFQ."));
  }
  return subfolderName;
}

async function writeOutputFile(kind, filename, data, requestedSubfolderName = "") {
  assertDirectoryKind(kind);
  const subfolderName = validateSubfolderName(requestedSubfolderName);
  if (typeof filename !== "string" || !filename || path.basename(filename) !== filename) {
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
  if (kind === "dfq") {
    const stat = await fs.stat(directoryPath);
    if (!stat.isDirectory()) {
      throw new Error(L("Vybraná cílová cesta DFQ není složka."));
    }
    if (subfolderName) {
      directoryPath = path.join(directoryPath, subfolderName);
      await fs.mkdir(directoryPath, { recursive: true });
    }
  }
  const contents = Buffer.from(data instanceof ArrayBuffer ? new Uint8Array(data) : data);
  await fs.writeFile(path.join(directoryPath, filename), contents);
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
  if (await isPortableInstallation()) {
    return executableDirectory();
  }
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
  const directories = await readDirectories();
  directories.backup = result.filePaths[0];
  await writeDirectories(directories);
  return result.filePaths[0];
}

async function saveBackupFile(filename, content) {
  if (typeof filename !== "string" || !filename || path.basename(filename) !== filename) {
    throw new Error(L("Neplatný název zálohy."));
  }
  const directoryPath = await getBackupDirectory();
  await fs.mkdir(directoryPath, { recursive: true });
  await fs.writeFile(path.join(directoryPath, filename), String(content), "utf8");
  return path.join(directoryPath, filename);
}

async function resetBackupDirectory() {
  const directories = await readDirectories();
  directories.backup = null;
  await writeDirectories(directories);
  return defaultBackupDirectory();
}

async function readDocumentation(kind) {
  if (!["license", "manual"].includes(kind)) {
    throw new Error(L("Neplatný typ dokumentace."));
  }
  const filename = kind === "license" ? "LICENSE.txt" : language === "en" ? "MANUAL.en.md" : "MANUAL.md";
  return fs.readFile(path.join(__dirname, filename), "utf8");
}

async function readDefaultSettings() {
  return fs.readFile(path.join(__dirname, "default-settings.json"), "utf8");
}

async function extractPortableUpdate(zipPath, extractDirectory) {
  const archive = await require("unzipper").Open.file(zipPath);
  const names = new Set();
  for (const entry of archive.files) {
    const name = entry.path;
    const components = name.replace(/\/$/, "").split("/");
    const isSymlink = ((entry.externalFileAttributes >>> 16) & 0xf000) === 0xa000;
    const key = name.replace(/\/$/, "").toLowerCase();
    if (!name || name.startsWith("..") || isSymlink || names.has(key) || components.some((component) =>
      !component || component === "." || component === ".." ||
      /[<>:"\\|?*\u0000-\u001f]/.test(component) ||
      /[. ]$/.test(component) ||
      /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(component)
    )) {
      throw new Error(L("Aktualizace obsahuje neplatnou položku ZIP archivu."));
    }
    names.add(key);
  }
  for (const entry of archive.files) {
    const destination = path.join(extractDirectory, ...entry.path.replace(/\/$/, "").split("/"));
    if (entry.type === "Directory") {
      await rawFs.promises.mkdir(destination, { recursive: true });
    } else if (entry.type === "File") {
      await rawFs.promises.mkdir(path.dirname(destination), { recursive: true });
      await pipeline(entry.stream(), rawFs.createWriteStream(destination, { flags: "wx" }));
    } else {
      throw new Error(L("Aktualizace obsahuje neplatnou položku ZIP archivu."));
    }
  }
}

function portableUrl(version) {
  if (typeof version !== "string" || !/^\d+\.\d+\.\d+$/.test(version)) {
    throw new Error(L("Neplatná verze portable aktualizace."));
  }
  return `https://github.com/Gunbustercz/PlanCheck-Updates/releases/latest/download/plancheck-portable-safe-${version}.zip`;
}

function getResponse(url, redirects = 0) {
  return new Promise((resolve, reject) => {
    const request = https.get(url, (response) => {
      if (response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
        response.resume();
        const next = new URL(response.headers.location, url);
        if (redirects >= 5 || next.protocol !== "https:") {
          reject(new Error("Invalid update download redirect"));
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
    request.setTimeout(30000, () => request.destroy(new Error("Update download timed out")));
    request.on("error", reject);
  });
}

async function fetchText(url) {
  const response = await getResponse(url);
  let data = "";
  response.setEncoding("utf8");
  for await (const chunk of response) {
    data += chunk;
    if (data.length > 100000) throw new Error("Update metadata is too large");
  }
  return data;
}

async function downloadPortableUpdate(latestVersion) {
  const zipUrl = portableUrl(latestVersion);
  const appDirectory = path.dirname(process.resourcesPath);
  const tempDirectory = await fs.mkdtemp(path.join(os.tmpdir(), "plancheck-update-"));
  let helperStarted = false;
  try {
    const relativeTemp = path.relative(appDirectory, tempDirectory);
    if (path.resolve(appDirectory) === path.parse(appDirectory).root || !relativeTemp ||
        (!relativeTemp.startsWith(`..${path.sep}`) && relativeTemp !== ".." && !path.isAbsolute(relativeTemp))) {
      throw new Error("The portable application cannot be updated from this folder");
    }
    const checksum = (await fetchText(`${zipUrl}.sha256`)).trim();
    if (!/^[a-f0-9]{64}$/.test(checksum)) throw new Error(L("Kontrolní součet portable aktualizace je neplatný."));
    const zipPath = path.join(tempDirectory, "plancheck-update.zip");
    const zipResponse = await getResponse(zipUrl);
    const zipTotal = Number(zipResponse.headers["content-length"]) || 0;
    let zipTransferred = 0;
    mainWindow?.webContents.send("updates:progress", { percent: 0, transferred: 0, total: zipTotal, bytesPerSecond: 0 });
    zipResponse.on("data", (chunk) => {
      zipTransferred += chunk.length;
      mainWindow?.webContents.send("updates:progress", {
        percent: zipTotal > 0 ? (zipTransferred / zipTotal) * 100 : 0,
        transferred: zipTransferred,
        total: zipTotal,
        bytesPerSecond: 0
      });
    });
    await pipeline(zipResponse, require("node:fs").createWriteStream(zipPath));
    mainWindow?.webContents.send("updates:progress", { percent: 100, transferred: zipTransferred, total: zipTransferred, bytesPerSecond: 0 });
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
      throw new Error(`The portable update helper could not start.${details ? ` ${details}` : ""}`);
    }
    child.unref();
    helperStarted = true;
    app.quit();
    return { status: "started", version: latestVersion };
  } finally {
    if (!helperStarted) await rawFs.promises.rm(tempDirectory, { recursive: true, force: true });
  }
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
      const latestVersion = versionMatch ? versionMatch[1].trim() : null;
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
        message: L("Kontrola aktualizace byla zahájena.")
      };
    } catch (error) {
      return { status: "error", message: error.message };
    }
  }
  try {
    if (!autoUpdater) {
      ({ autoUpdater } = require("electron-updater"));
      autoUpdater.autoDownload = false;
      autoUpdater.on("update-available", (info) => {
        mainWindow?.webContents.send("updates:available", info.version);
      });
      autoUpdater.on("update-not-available", (info) => {
        mainWindow?.webContents.send("updates:none", info.version);
      });
      autoUpdater.on("download-progress", (progress) => {
        mainWindow?.webContents.send("updates:progress", {
          percent: progress.percent,
          transferred: progress.transferred,
          total: progress.total,
          bytesPerSecond: progress.bytesPerSecond
        });
      });
      autoUpdater.on("update-downloaded", () => {
        mainWindow?.webContents.send("updates:downloaded");
      });
      autoUpdater.on("error", (error) => {
        mainWindow?.webContents.send("updates:error", error.message);
      });
    }
    const result = await autoUpdater.checkForUpdates();
    return {
      status: result && result.updateInfo ? "checked" : "none",
      message: L("Kontrola aktualizace byla zahájena.")
    };
  } catch (error) {
    return { status: "error", message: error.message };
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 900,
    minWidth: 760,
    minHeight: 600,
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

  mainWindow.setMenuBarVisibility(false);
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("https://")) {
      shell.openExternal(url);
    }
    return { action: "deny" };
  });
  const readyArgument = process.argv.find((argument) => argument.startsWith("--portable-update-ready="));
  if (readyArgument) {
    mainWindow.webContents.once("did-finish-load", () => {
      confirmPortableStartup(readyArgument.slice("--portable-update-ready=".length)).catch((error) => {
        dialog.showErrorBox("PlanCheck", `Portable update startup confirmation failed: ${error.message}`);
      });
    });
  }
  mainWindow.loadFile(path.join(__dirname, "index.html"));
}

async function cleanupPortableDownload(data) {
  const directory = data.cleanupDirectory;
  if (typeof directory !== "string" || path.dirname(directory).toLowerCase() !== os.tmpdir().toLowerCase() ||
      !path.basename(directory).startsWith("plancheck-update-") ||
      !Number.isSafeInteger(data.helperPid) || data.helperPid <= 0) {
    throw new Error("Invalid portable update cleanup parameters");
  }
  for (let attempt = 0; attempt < 600; attempt++) {
    try {
      process.kill(data.helperPid, 0);
    } catch (error) {
      if (error.code !== "ESRCH") throw error;
      await rawFs.promises.rm(directory, { recursive: true, force: true });
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`The update helper is still running. Temporary files: ${directory}`);
}

async function confirmPortableStartup(encoded) {
  const data = JSON.parse(Buffer.from(encoded, "base64").toString("utf8"));
  const expectedParent = path.dirname(executableDirectory());
  if (data.version !== app.getVersion() || typeof data.readyPath !== "string" ||
      path.basename(data.readyPath) !== "ready" ||
      !path.basename(path.dirname(data.readyPath)).startsWith(".plancheck-update-") ||
      path.dirname(path.dirname(data.readyPath)).toLowerCase() !== expectedParent.toLowerCase()) {
    throw new Error("Invalid portable update startup confirmation");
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
    await fs.rename(tempPath, finalPath);
  } catch (error) {
    await fs.rm(tempPath, { force: true }).catch(() => {});
    throw error;
  }
  return { file: filename, directory };
}

async function listMeasurementRecords() {
  const directory = await measurementsDirectory();
  let entries;
  try {
    entries = await fs.readdir(directory);
  } catch (error) {
    if (error.code === "ENOENT") {
      return { directory, items: [] };
    }
    throw error;
  }
  const items = [];
  for (const name of entries) {
    const safeName = safeMeasurementFilename(name);
    if (!safeName) {
      continue;
    }
    try {
      const record = JSON.parse(await fs.readFile(path.join(directory, safeName), "utf8"));
      const results = Array.isArray(record.results) ? record.results : [];
      items.push({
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
      });
    } catch {
      // Nečitelné záznamy přeskočíme.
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
  return { ok: true };
}

ipcMain.handle("directory:get", (_event, kind) => getDirectoryInfo(kind));
ipcMain.handle("directory:select", (_event, kind, defaultPath) => selectDirectory(kind, defaultPath));
ipcMain.handle("directory:clear", (_event, kind) => clearDirectory(kind));
ipcMain.handle("file:write", (_event, kind, filename, data, useFg4Subfolder) =>
  writeOutputFile(kind, filename, data, useFg4Subfolder));
ipcMain.handle("backup:getDirectory", () => getBackupDirectory());
ipcMain.handle("backup:selectDirectory", (_event, defaultPath) => selectBackupDirectory(defaultPath));
ipcMain.handle("backup:save", (_event, filename, content) => saveBackupFile(filename, content));
ipcMain.handle("backup:resetDirectory", () => resetBackupDirectory());
ipcMain.handle("app:setLanguage", (_event, nextLanguage) => {
  language = nextLanguage === "en" ? "en" : "cs";
});
ipcMain.handle("documentation:read", (_event, kind) => readDocumentation(kind));
const PDF_GUIDES = [
  "PlanCheck-skoleni-obsluhy-CS.pdf",
  "PlanCheck-skoleni-serizovace-a-spravce-CS.pdf",
  "PlanCheck-operator-training-EN.pdf",
  "PlanCheck-setup-admin-training-EN.pdf"
];
ipcMain.handle("docs:openPdf", async (_event, name) => {
  if (!PDF_GUIDES.includes(name)) throw new Error("Invalid PDF guide");
  const source = path.join(__dirname, "docs", name);
  const target = path.join(app.getPath("temp"), `plancheck-${name}`);
  await fs.copyFile(source, target);
  return shell.openPath(target);
});
ipcMain.handle("settings:getDefault", () => readDefaultSettings());
ipcMain.handle("updates:check", () => checkForUpdates());
ipcMain.handle("updates:download", () => autoUpdater?.downloadUpdate());
ipcMain.handle("updates:install", () => autoUpdater?.quitAndInstall());
ipcMain.handle("updates:portable", (_event, latestVersion) => downloadPortableUpdate(latestVersion));
ipcMain.handle("measurements:directory", async () => measurementsDirectory());
ipcMain.handle("measurements:save", (_event, record) => saveMeasurementRecord(record));
ipcMain.handle("measurements:list", () => listMeasurementRecords());
ipcMain.handle("measurements:load", (_event, filename) => loadMeasurementRecord(filename));
ipcMain.handle("measurements:delete", (_event, filename) => deleteMeasurementRecord(filename));

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  createWindow();
  const cleanupArgument = process.argv.find((argument) => argument.startsWith("--portable-update-cleanup="));
  if (cleanupArgument) {
    try {
      const data = JSON.parse(Buffer.from(cleanupArgument.slice("--portable-update-cleanup=".length), "base64").toString("utf8"));
      cleanupPortableDownload(data).catch((error) => {
        dialog.showErrorBox("PlanCheck", `Portable update cleanup failed: ${error.message}`);
      });
    } catch (error) {
      dialog.showErrorBox("PlanCheck", `Invalid portable update cleanup: ${error.message}`);
    }
  }
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
