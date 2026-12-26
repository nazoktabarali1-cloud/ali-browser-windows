const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("aliAPI", {
  minimize: () => ipcRenderer.send("win-minimize"),
  maximize: () => ipcRenderer.send("win-maximize"),
  close: () => ipcRenderer.send("win-close"),
  togglePinWindow: () => ipcRenderer.invoke("win-toggle-pin"),
  getStore: () => ipcRenderer.invoke("store-get"),
  saveStore: (data) => ipcRenderer.invoke("store-save", data),
  clearBrowserData: () => ipcRenderer.invoke("clear-browser-data"),
  exportBackup: () => ipcRenderer.invoke("export-backup"),
  importBackup: () => ipcRenderer.invoke("import-backup"),
  importPasswordsCsv: () => ipcRenderer.invoke("import-passwords-csv"),
  savePdf: (wcId, title) => ipcRenderer.invoke("save-pdf", wcId, title),
  capturePage: (wcId, opts) => ipcRenderer.invoke("capture-page", wcId, opts),
  setProxy: (profile) => ipcRenderer.invoke("set-proxy", profile),
  netProbe: (url) => ipcRenderer.invoke("net-probe", url),
  cloudPush: (cfg) => ipcRenderer.invoke("cloud-push", cfg),
  cloudPull: (cfg) => ipcRenderer.invoke("cloud-pull", cfg),
  rssFetch: (url) => ipcRenderer.invoke("rss-fetch", url),
  httpLab: (cfg) => ipcRenderer.invoke("http-lab", cfg),
  dnsLookup: (domain, type) => ipcRenderer.invoke("dns-lookup", domain, type),
  tlsAudit: (url) => ipcRenderer.invoke("tls-audit", url),
  onDownloadUpdate: (cb) => ipcRenderer.on("download-update", (_e, data) => cb(data))
});
