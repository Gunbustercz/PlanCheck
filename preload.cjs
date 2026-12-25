const { contextBridge, ipcRenderer } = require("electron");

function subscribe(channel, callback) {
  if (typeof callback !== "function") {
    return () => {};
  }
  const listener = (_event, ...args) => callback(...args);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}

contextBridge.exposeInMainWorld("electronAPI", {
  getDirectory: (kind) => ipcRenderer.invoke("directory:get", kind),
  selectDirectory: (kind, defaultPath) => ipcRenderer.invoke("directory:select", kind, defaultPath),
  clearDirectory: (kind) => ipcRenderer.invoke("directory:clear", kind),
  writeFile: (kind, filename, data, subfolderName) =>
    ipcRenderer.invoke("file:write", kind, filename, data, subfolderName),
  getBackupDirectory: () => ipcRenderer.invoke("backup:getDirectory"),
  selectBackupDirectory: (defaultPath) => ipcRenderer.invoke("backup:selectDirectory", defaultPath),
  saveBackup: (filename, content) => ipcRenderer.invoke("backup:save", filename, content),
  resetBackupDirectory: () => ipcRenderer.invoke("backup:resetDirectory"),
  setLanguage: (language) => ipcRenderer.invoke("app:setLanguage", language),
  setUiPrefs: (prefs) => ipcRenderer.invoke("app:setUiPrefs", prefs),
  readDocumentation: (kind) => ipcRenderer.invoke("documentation:read", kind),
  openPdfGuide: (name) => ipcRenderer.invoke("docs:openPdf", name),
  getDefaultSettings: () => ipcRenderer.invoke("settings:getDefault"),
  checkForUpdates: () => ipcRenderer.invoke("updates:check"),
  downloadUpdate: () => ipcRenderer.invoke("updates:download"),
  installUpdate: () => ipcRenderer.invoke("updates:install"),
  downloadPortableUpdate: (latestVersion) => ipcRenderer.invoke("updates:portable", latestVersion),
  onUpdateAvailable: (callback) => subscribe("updates:available", callback),
  onUpdateNone: (callback) => subscribe("updates:none", callback),
  onUpdateProgress: (callback) => subscribe("updates:progress", callback),
  onUpdateDownloaded: (callback) => subscribe("updates:downloaded", callback),
  onUpdateError: (callback) => subscribe("updates:error", callback),
  getMeasurementsDirectory: () => ipcRenderer.invoke("measurements:directory"),
  saveMeasurement: (record) => ipcRenderer.invoke("measurements:save", record),
  listMeasurements: () => ipcRenderer.invoke("measurements:list"),
  hasDuplicateMeasurement: (partId, serialNumber) => ipcRenderer.invoke("measurements:hasDuplicate", partId, serialNumber),
  loadMeasurement: (filename) => ipcRenderer.invoke("measurements:load", filename),
  deleteMeasurement: (filename) => ipcRenderer.invoke("measurements:delete", filename),
  renderVectorPdf: (html) => ipcRenderer.invoke("pdf:renderHtml", html),
  saveExportFile: (defaultName, data, kind) => ipcRenderer.invoke("export:saveFile", defaultName, data, kind)
});
