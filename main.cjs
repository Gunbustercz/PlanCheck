const { app, BrowserWindow, Menu, dialog, ipcMain, shell } = require("electron");
const fs = require("node:fs/promises");
const path = require("node:path");
const https = require("node:https");
const { spawn } = require("node:child_process");
const os = require("node:os");

const DIRECTORY_KINDS = new Set(["dfq", "pdf", "backup"]);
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
  "Používaná verze je aktuální.": "The version in use is up to date.",
  "Kontrola aktualizace byla zahájena.": "The update check has started."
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
      backup: typeof parsed.backup === "string" ? parsed.backup : null
    };
  } catch (error) {
    if (error.code === "ENOENT") {
      return { dfq: null, pdf: null };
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
  const directoryPath = directories[kind];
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
    title: L(kind === "dfq" ? "Vyberte cílovou složku pro DFQ" : "Vyberte složku pro PDF"),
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

async function getBackupDirectory() {
  const directories = await readDirectories();
  return directories.backup || executableDirectory();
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
  directories.backup = executableDirectory();
  await writeDirectories(directories);
  return directories.backup;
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
  for (const entry of archive.files) {
    const name = entry.path;
    const components = name.replace(/\/$/, "").split("/");
    const isSymlink = ((entry.externalFileAttributes >>> 16) & 0xf000) === 0xa000;
    if (!name || name.startsWith("..") || isSymlink || components.some((component) =>
      !component || component === "." || component === ".." ||
      /[<>:"\\|?*\u0000-\u001f]/.test(component) ||
      /[. ]$/.test(component) ||
      /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(component)
    )) {
      throw new Error(L("Aktualizace obsahuje neplatnou položku ZIP archivu."));
    }
  }
  await archive.extract({ path: extractDirectory });
}

async function downloadPortableUpdate(zipUrl, latestVersion) {
  const appDirectory = path.dirname(process.resourcesPath);
  const tempDirectory = await fs.mkdtemp(path.join(os.tmpdir(), "plancheck-update-"));
  const zipPath = path.join(tempDirectory, "plancheck-update.zip");
  await new Promise((resolve, reject) => {
    const download = (url) => {
      https.get(url, (response) => {
        if (response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
          download(response.headers.location);
          return;
        }
        if (response.statusCode !== 200) {
          reject(new Error(L("Stažení aktualizace skončilo kódem {0}.", response.statusCode)));
          return;
        }
        const file = require("node:fs").createWriteStream(zipPath);
        response.pipe(file);
        file.on("finish", () => file.close(resolve));
        file.on("error", reject);
      }).on("error", reject);
    };
    download(zipUrl);
  });

  const extractDirectory = path.join(tempDirectory, "extracted");
  await fs.mkdir(extractDirectory, { recursive: true });
  await extractPortableUpdate(zipPath, extractDirectory);
  let sourceDirectory = extractDirectory;
  const entries = await fs.readdir(extractDirectory, { withFileTypes: true });
  if (entries.length === 1 && entries[0].isDirectory()) {
    sourceDirectory = path.join(extractDirectory, entries[0].name);
  }

  const executablePath = process.execPath;
  const scriptPath = path.join(tempDirectory, "apply-update.ps1");
  const script = [
    "Start-Sleep -Seconds 3",
    `$root = ${JSON.stringify(appDirectory)}`,
    `$source = ${JSON.stringify(sourceDirectory)}`,
    `$exe = ${JSON.stringify(executablePath)}`,
    "Get-ChildItem -LiteralPath $root -Force | Remove-Item -Recurse -Force",
    "Get-ChildItem -LiteralPath $source -Force | Copy-Item -Destination $root -Recurse -Force",
    "Start-Process -FilePath $exe",
  ].join("\r\n");
  await fs.writeFile(scriptPath, script, "utf8");
  spawn("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", scriptPath], {
    detached: true,
    stdio: "ignore",
    windowsHide: true
  }).unref();
  app.quit();
  return { status: "started", version: latestVersion };
}

async function checkForUpdates() {
  if (!app.isPackaged) {
    return { status: "development", message: L("Automatická kontrola je v instalované aplikaci dostupná.") };
  }
  const appDirectory = path.dirname(process.resourcesPath);
  if (fs && await fs.stat(path.join(appDirectory, "portable.marker")).then(() => true).catch(() => false)) {
    try {
      const latestUrl = "https://github.com/Gunbustercz/PlanCheck-Updates/releases/latest/download/latest.yml";
      const fetchText = (url, redirects = 0) => new Promise((resolve, reject) => {
        https.get(url, (response) => {
          if (response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
            response.resume();
            if (redirects >= 5) {
              reject(new Error("Too many redirects"));
              return;
            }
            resolve(fetchText(new URL(response.headers.location, url).toString(), redirects + 1));
            return;
          }
          if (response.statusCode !== 200) {
            response.resume();
            reject(new Error(`HTTP ${response.statusCode}`));
            return;
          }
          let data = "";
          response.setEncoding("utf8");
          response.on("data", (chunk) => { data += chunk; });
          response.on("end", () => resolve(data));
        }).on("error", reject);
      });
      const latestText = await fetchText(latestUrl);
      const versionMatch = latestText.match(/^version:\s*(.+)$/m);
      const latestVersion = versionMatch ? versionMatch[1].trim() : null;
      if (!latestVersion) {
        throw new Error(L("Metadata aktualizace neobsahují verzi."));
      }
      const currentVersion = app.getVersion();
      if (latestVersion === currentVersion) {
        return { status: "none", message: L("Používaná verze je aktuální.") };
      }
      return {
        status: "portable-available",
        version: latestVersion,
        zipUrl: `https://github.com/Gunbustercz/PlanCheck-Updates/releases/latest/download/plancheck-portable-${latestVersion}.zip`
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
  mainWindow.loadFile(path.join(__dirname, "index.html"));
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
ipcMain.handle("settings:getDefault", () => readDefaultSettings());
ipcMain.handle("updates:check", () => checkForUpdates());
ipcMain.handle("updates:download", () => autoUpdater?.downloadUpdate());
ipcMain.handle("updates:install", () => autoUpdater?.quitAndInstall());
ipcMain.handle("updates:portable", (_event, zipUrl, latestVersion) => downloadPortableUpdate(zipUrl, latestVersion));

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  createWindow();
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
