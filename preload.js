const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("aliAPI", {
  minimize: () => ipcRenderer.send("win-minimize"),
  maximize: () => ipcRenderer.send("win-maximize"),
  close: () => ipcRenderer.send("win-close"),
  getStore: () => ipcRenderer.invoke("store-get"),
  saveStore: (data) => ipcRenderer.invoke("store-save", data),
  clearBrowserData: () => ipcRenderer.invoke("clear-browser-data"),
  exportBackup: () => ipcRenderer.invoke("export-backup"),
  importBackup: () => ipcRenderer.invoke("import-backup"),
  cloudPush: (cfg) => ipcRenderer.invoke("cloud-push", cfg),
  cloudPull: (cfg) => ipcRenderer.invoke("cloud-pull", cfg),
  rssFetch: (url) => ipcRenderer.invoke("rss-fetch", url),
  httpLab: (cfg) => ipcRenderer.invoke("http-lab", cfg),
  dnsLookup: (domain, type) => ipcRenderer.invoke("dns-lookup", domain, type),
  tlsAudit: (url) => ipcRenderer.invoke("tls-audit", url),
  onDownloadUpdate: (cb) => ipcRenderer.on("download-update", (_e, data) => cb(data))
});
