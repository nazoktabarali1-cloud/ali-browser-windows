const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("aliAPI", {
  minimize: () => ipcRenderer.send("win-minimize"),
  maximize: () => ipcRenderer.send("win-maximize"),
  close: () => ipcRenderer.send("win-close"),
  getStore: () => ipcRenderer.invoke("store-get"),
  saveStore: (data) => ipcRenderer.invoke("store-save", data),
  clearBrowserData: () => ipcRenderer.invoke("clear-browser-data"),
  exportBackup: () => ipcRenderer.invoke("export-backup"),
  cloudPush: (cfg) => ipcRenderer.invoke("cloud-push", cfg),
  cloudPull: (cfg) => ipcRenderer.invoke("cloud-pull", cfg),
  onDownloadUpdate: (cb) => ipcRenderer.on("download-update", (_e, data) => cb(data))
});
