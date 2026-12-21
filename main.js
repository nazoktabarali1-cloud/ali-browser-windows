const { app, BrowserWindow, ipcMain, session, dialog } = require("electron");
const path = require("path");
const fs = require("fs");

const DATA_FILE = () => path.join(app.getPath("userData"), "ali-browser-data.json");

const DEFAULT_DATA = {
  bookmarks: [
    { id: "bm1", title: "Google", url: "https://www.google.com" },
    { id: "bm2", title: "GitHub", url: "https://github.com" },
    { id: "bm3", title: "YouTube", url: "https://www.youtube.com" }
  ],
  history: [],
  readingList: [],
  notes: [],
  workspaces: [],
  passwords: [],
  downloads: [],
  settings: {
    adblockEnabled: true,
    accent: "#00E5FF",
    searchEngine: "https://www.google.com/search?q=",
    cloudUrl: "https://ali-office.onrender.com",
    cloudUser: "ali",
    cloudApp: "browser",
    cloudApiKey: ""
  }
};

function loadStore() {
  try {
    const file = DATA_FILE();
    if (fs.existsSync(file)) {
      const parsed = JSON.parse(fs.readFileSync(file, "utf-8"));
      return { ...DEFAULT_DATA, ...parsed, settings: { ...DEFAULT_DATA.settings, ...(parsed.settings || {}) } };
    }
  } catch (_) {}
  return { ...DEFAULT_DATA };
}

function saveStore(data) {
  try {
    fs.writeFileSync(DATA_FILE(), JSON.stringify(data, null, 2), "utf-8");
  } catch (_) {}
}

let mainWindow;
let storeData = {};
const blockedPatterns = [
  "*://*.doubleclick.net/*",
  "*://*.googlesyndication.com/*",
  "*://*.google-analytics.com/*",
  "*://*.googletagmanager.com/*",
  "*://*.adservice.google.com/*",
  "*://*.facebook.net/tr/*",
  "*://*.taboola.com/*",
  "*://*.outbrain.com/*"
];

function setupAdblock() {
  session.defaultSession.webRequest.onBeforeRequest({ urls: blockedPatterns }, (details, callback) => {
    const enabled = storeData.settings?.adblockEnabled !== false;
    callback({ cancel: enabled });
  });
}

function setupDownloads() {
  session.defaultSession.on("will-download", (_event, item) => {
    const id = "dl_" + Date.now() + "_" + Math.floor(Math.random() * 999);
    const entry = {
      id,
      fileName: item.getFilename(),
      url: item.getURL(),
      totalBytes: item.getTotalBytes(),
      receivedBytes: 0,
      state: "downloading",
      savePath: "",
      startedAt: Date.now()
    };
    storeData.downloads.unshift(entry);
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send("download-update", entry);
    }

    item.on("updated", (_e, state) => {
      entry.receivedBytes = item.getReceivedBytes();
      entry.totalBytes = item.getTotalBytes();
      entry.state = state;
      entry.savePath = item.getSavePath();
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send("download-update", { ...entry });
      }
    });

    item.once("done", (_e, state) => {
      entry.receivedBytes = item.getReceivedBytes();
      entry.totalBytes = item.getTotalBytes();
      entry.state = state;
      entry.savePath = item.getSavePath();
      saveStore(storeData);
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send("download-update", { ...entry });
      }
    });
  });
}

function createWindow() {
  storeData = loadStore();

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 920,
    minHeight: 600,
    frame: false,
    backgroundColor: "#000000",
    backgroundMaterial: "acrylic",
    titleBarStyle: "hidden",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: true
    }
  });

  mainWindow.loadFile(path.join(__dirname, "renderer", "index.html"));
  setupAdblock();
  setupDownloads();
}

app.whenReady().then(() => {
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  saveStore(storeData);
  if (process.platform !== "darwin") app.quit();
});

// Window Controls
ipcMain.on("win-minimize", () => mainWindow?.minimize());
ipcMain.on("win-maximize", () => {
  if (!mainWindow) return;
  mainWindow.isMaximized() ? mainWindow.unmaximize() : mainWindow.maximize();
});
ipcMain.on("win-close", () => mainWindow?.close());

// Store IPC
ipcMain.handle("store-get", () => storeData);
ipcMain.handle("store-save", (_event, nextData) => {
  storeData = nextData;
  saveStore(storeData);
  return true;
});

// Fire button / Clear browsing data
ipcMain.handle("clear-browser-data", async () => {
  await session.defaultSession.clearStorageData();
  await session.defaultSession.clearCache();
  storeData.history = [];
  saveStore(storeData);
  return true;
});

// Save backup JSON dialog
ipcMain.handle("export-backup", async () => {
  const { filePath, canceled } = await dialog.showSaveDialog(mainWindow, {
    title: "Export Ali Browser Backup",
    defaultPath: "ali-browser-backup.json",
    filters: [{ name: "JSON", extensions: ["json"] }]
  });
  if (canceled || !filePath) return { ok: false };
  fs.writeFileSync(filePath, JSON.stringify(storeData, null, 2), "utf-8");
  return { ok: true, filePath };
});

// Cloud Sync Push/Pull
ipcMain.handle("cloud-push", async (_event, cfg) => {
  const url = `${cfg.cloudUrl.replace(/\/+$/, "")}/sync/push`;
  const headers = { "Content-Type": "application/json" };
  if (cfg.cloudApiKey) headers["Authorization"] = `Bearer ${cfg.cloudApiKey}`;
  const payload = {
    user_id: cfg.cloudUser || "ali",
    app: cfg.cloudApp || "browser",
    data: [{
      type: "browser_state",
      updatedAt: Date.now(),
      bookmarks: storeData.bookmarks,
      history: storeData.history.slice(0, 200),
      settings: storeData.settings
    }]
  };
  const resp = await fetch(url, { method: "POST", headers, body: JSON.stringify(payload) });
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
  return { ok: true, ts: Date.now() };
});

ipcMain.handle("cloud-pull", async (_event, cfg) => {
  const url = `${cfg.cloudUrl.replace(/\/+$/, "")}/sync/pull?user_id=${encodeURIComponent(cfg.cloudUser || "ali")}&app=${encodeURIComponent(cfg.cloudApp || "browser")}`;
  const headers = {};
  if (cfg.cloudApiKey) headers["Authorization"] = `Bearer ${cfg.cloudApiKey}`;
  const resp = await fetch(url, { headers });
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
  return await resp.json();
});
