const { app, BrowserWindow, ipcMain, session, dialog } = require("electron");
const path = require("path");
const fs = require("fs");
const https = require("https");
const tls = require("tls");
const dns = require("dns").promises;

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
  collections: [],
  passwords: [],
  rssFeeds: [
    { id: "rss1", name: "Hacker News", url: "https://hnrss.org/frontpage" },
    { id: "rss2", name: "TechCrunch", url: "https://techcrunch.com/feed/" }
  ],
  downloads: [],
  settings: {
    adblockEnabled: true,
    autoFillEnabled: true,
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
      return {
        ...DEFAULT_DATA,
        ...parsed,
        settings: { ...DEFAULT_DATA.settings, ...(parsed.settings || {}) }
      };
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
  session.defaultSession.webRequest.onBeforeRequest({ urls: blockedPatterns }, (_details, callback) => {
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
    width: 1320,
    height: 840,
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

ipcMain.handle("clear-browser-data", async () => {
  await session.defaultSession.clearStorageData();
  await session.defaultSession.clearCache();
  storeData.history = [];
  saveStore(storeData);
  return true;
});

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

ipcMain.handle("import-backup", async () => {
  const { filePaths, canceled } = await dialog.showOpenDialog(mainWindow, {
    title: "Import Ali Browser Backup",
    filters: [{ name: "JSON", extensions: ["json"] }],
    properties: ["openFile"]
  });
  if (canceled || !filePaths?.length) return { ok: false };
  try {
    const parsed = JSON.parse(fs.readFileSync(filePaths[0], "utf-8"));
    storeData = {
      ...DEFAULT_DATA,
      ...parsed,
      settings: { ...DEFAULT_DATA.settings, ...(parsed.settings || {}) }
    };
    saveStore(storeData);
    return { ok: true, data: storeData };
  } catch (err) {
    return { ok: false, error: err.message };
  }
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

// RSS Fetch (bypasses renderer CORS)
ipcMain.handle("rss-fetch", async (_event, feedUrl) => {
  const resp = await fetch(feedUrl, {
    headers: { "User-Agent": "AliBrowser-Windows/1.1" }
  });
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
  return await resp.text();
});

// HTTP Request Lab
ipcMain.handle("http-lab", async (_event, reqCfg) => {
  const start = Date.now();
  const headers = {};
  (reqCfg.headers || "").split(/\r?\n/).forEach((line) => {
    const idx = line.indexOf(":");
    if (idx > 0) {
      const k = line.slice(0, idx).trim();
      const v = line.slice(idx + 1).trim();
      if (k) headers[k] = v;
    }
  });
  const opts = { method: reqCfg.method || "GET", headers };
  if (["POST", "PUT", "PATCH", "DELETE"].includes(opts.method) && reqCfg.body) {
    opts.body = reqCfg.body;
  }
  const resp = await fetch(reqCfg.url, opts);
  const body = await resp.text();
  const respHeaders = {};
  resp.headers.forEach((v, k) => { respHeaders[k] = v; });
  return {
    status: resp.status,
    statusText: resp.statusText,
    latencyMs: Date.now() - start,
    headers: respHeaders,
    body: body.slice(0, 60000)
  };
});

// DNS Lookup
ipcMain.handle("dns-lookup", async (_event, domain, type) => {
  const clean = String(domain || "").replace(/^https?:\/\//i, "").split("/")[0].split(":")[0].trim();
  if (!clean) throw new Error("Invalid domain");
  const records = await dns.resolve(clean, type || "A");
  return { domain: clean, type: type || "A", records };
});

// TLS & Security Headers Audit
ipcMain.handle("tls-audit", async (_event, targetUrl) => {
  const normalized = /^https?:\/\//i.test(targetUrl) ? targetUrl : `https://${targetUrl}`;
  const u = new URL(normalized);
  if (u.protocol !== "https:") {
    throw new Error("Only HTTPS URLs support TLS auditing");
  }

  return await new Promise((resolve, reject) => {
    const req = https.request(
      {
        hostname: u.hostname,
        port: u.port || 443,
        path: u.pathname || "/",
        method: "HEAD",
        timeout: 10000
      },
      (res) => {
        const sock = res.socket;
        const protocol = sock.getProtocol ? sock.getProtocol() : "Unknown";
        const cipher = sock.getCipher ? sock.getCipher()?.name : "Unknown";
        const cert = sock.getPeerCertificate ? sock.getPeerCertificate() : {};
        const headerChecks = [
          ["strict-transport-security", "HSTS", 15],
          ["content-security-policy", "CSP", 15],
          ["x-frame-options", "X-Frame-Options", 10],
          ["x-content-type-options", "X-Content-Type-Options", 10],
          ["referrer-policy", "Referrer-Policy", 5],
          ["permissions-policy", "Permissions-Policy", 5]
        ];
        let score = 0;
        const checks = [];
        const modernTls = protocol === "TLSv1.3" || protocol === "TLSv1.2";
        if (modernTls) score += 25;
        checks.push({ title: "TLS Protocol", ok: modernTls, detail: protocol });

        const validTo = cert?.valid_to ? new Date(cert.valid_to) : null;
        const daysLeft = validTo ? Math.floor((validTo.getTime() - Date.now()) / 86400000) : 0;
        const certOk = daysLeft > 7;
        if (certOk) score += 15;
        checks.push({ title: "Certificate Validity", ok: certOk, detail: `${daysLeft} days left (${cert?.valid_to || "N/A"})` });

        for (const [key, label, pts] of headerChecks) {
          const val = res.headers[key];
          const ok = Boolean(val);
          if (ok) score += pts;
          checks.push({ title: label, ok, detail: val ? String(val) : "Missing" });
        }

        const grade = score >= 90 ? "A+" : score >= 80 ? "A" : score >= 65 ? "B" : score >= 50 ? "C" : score >= 35 ? "D" : "F";
        resolve({
          host: u.hostname,
          score,
          grade,
          protocol,
          cipher,
          issuer: cert?.issuer?.O || cert?.issuer?.CN || "Unknown",
          validTo: cert?.valid_to || "Unknown",
          checks
        });
      }
    );
    req.on("timeout", () => { req.destroy(); reject(new Error("Connection timed out")); });
    req.on("error", (err) => reject(err));
    req.end();
  });
});
