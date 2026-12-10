const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("electronAPI", {
  getDirectory: (kind) => ipcRenderer.invoke("directory:get", kind),
  selectDirectory: (kind, defaultPath) => ipcRenderer.invoke("directory:select", kind, defaultPath),
  clearDirectory: (kind) => ipcRenderer.invoke("directory:clear", kind),
  writeFile: (kind, filename, data, useFg4Subfolder) =>
    ipcRenderer.invoke("file:write", kind, filename, data, useFg4Subfolder),
  getBackupDirectory: () => ipcRenderer.invoke("backup:getDirectory"),
  selectBackupDirectory: (defaultPath) => ipcRenderer.invoke("backup:selectDirectory", defaultPath),
  saveBackup: (filename, content) => ipcRenderer.invoke("backup:save", filename, content),
  resetBackupDirectory: () => ipcRenderer.invoke("backup:resetDirectory"),
  setLanguage: (language) => ipcRenderer.invoke("app:setLanguage", language),
  readDocumentation: (kind) => ipcRenderer.invoke("documentation:read", kind),
  getDefaultSettings: () => ipcRenderer.invoke("settings:getDefault"),
  checkForUpdates: () => ipcRenderer.invoke("updates:check"),
  downloadUpdate: () => ipcRenderer.invoke("updates:download"),
  installUpdate: () => ipcRenderer.invoke("updates:install"),
  downloadPortableUpdate: (zipUrl, latestVersion) => ipcRenderer.invoke("updates:portable", zipUrl, latestVersion),
  onUpdateAvailable: (callback) => ipcRenderer.on("updates:available", (_event, version) => callback(version)),
  onUpdateNone: (callback) => ipcRenderer.on("updates:none", (_event, version) => callback(version)),
  onUpdateDownloaded: (callback) => ipcRenderer.on("updates:downloaded", () => callback()),
  onUpdateError: (callback) => ipcRenderer.on("updates:error", (_event, message) => callback(message))
});
