const { contextBridge, ipcRenderer } = require("electron");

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
  readDocumentation: (kind) => ipcRenderer.invoke("documentation:read", kind),
  openPdfGuide: (name) => ipcRenderer.invoke("docs:openPdf", name),
  getDefaultSettings: () => ipcRenderer.invoke("settings:getDefault"),
  checkForUpdates: () => ipcRenderer.invoke("updates:check"),
  downloadUpdate: () => ipcRenderer.invoke("updates:download"),
  installUpdate: () => ipcRenderer.invoke("updates:install"),
  downloadPortableUpdate: (latestVersion) => ipcRenderer.invoke("updates:portable", latestVersion),
  onUpdateAvailable: (callback) => ipcRenderer.on("updates:available", (_event, version) => callback(version)),
  onUpdateNone: (callback) => ipcRenderer.on("updates:none", (_event, version) => callback(version)),
  onUpdateProgress: (callback) => ipcRenderer.on("updates:progress", (_event, progress) => callback(progress)),
  onUpdateDownloaded: (callback) => ipcRenderer.on("updates:downloaded", () => callback()),
  onUpdateError: (callback) => ipcRenderer.on("updates:error", (_event, message) => callback(message)),
  getMeasurementsDirectory: () => ipcRenderer.invoke("measurements:directory"),
  saveMeasurement: (record) => ipcRenderer.invoke("measurements:save", record),
  listMeasurements: () => ipcRenderer.invoke("measurements:list"),
  loadMeasurement: (filename) => ipcRenderer.invoke("measurements:load", filename),
  deleteMeasurement: (filename) => ipcRenderer.invoke("measurements:delete", filename)
});
