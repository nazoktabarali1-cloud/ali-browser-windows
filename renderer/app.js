const BANGS = {
  "!g": "https://www.google.com/search?q=",
  "!yt": "https://www.youtube.com/results?search_query=",
  "!gh": "https://github.com/search?q=",
  "!fa": "https://fa.wikipedia.org/wiki/Special:Search?search=",
  "!en": "https://en.wikipedia.org/wiki/Special:Search?search=",
  "!tr": "https://translate.google.com/?sl=auto&tl=fa&text=",
  "!ddg": "https://duckduckgo.com/?q="
};

let store = {
  bookmarks: [],
  history: [],
  readingList: [],
  notes: [],
  workspaces: [],
  passwords: [],
  downloads: [],
  settings: { adblockEnabled: true, searchEngine: "https://www.google.com/search?q=" }
};

let tabs = [];
let activeTabId = null;
let activePanel = "bookmarks";

const $ = (id) => document.getElementById(id);

function persist() {
  window.aliAPI.saveStore(store);
}

function resolveInput(raw) {
  const txt = (raw || "").trim();
  if (!txt) return "";
  if (txt.startsWith("!")) {
    const [prefix, ...rest] = txt.split(/\s+/);
    const q = rest.join(" ").trim();
    if (BANGS[prefix.toLowerCase()] && q) {
      return BANGS[prefix.toLowerCase()] + encodeURIComponent(q);
    }
  }
  if (/^https?:\/\//i.test(txt)) return txt;
  if (!txt.includes(" ") && txt.includes(".")) return "https://" + txt;
  return (store.settings.searchEngine || "https://www.google.com/search?q=") + encodeURIComponent(txt);
}

function createTab(url = "") {
  const id = "tab_" + Date.now() + "_" + Math.floor(Math.random() * 999);
  const wv = document.createElement("webview");
  wv.setAttribute("allowpopups", "");
  wv.dataset.tabId = id;

  const tab = { id, title: "New Tab", url: "", webview: wv };
  tabs.push(tab);

  wv.addEventListener("page-title-updated", (e) => {
    tab.title = e.title || tab.url || "New Tab";
    renderTabs();
  });

  wv.addEventListener("did-navigate", (e) => {
    tab.url = e.url;
    if (activeTabId === tab.id) {
      $("omnibox").value = e.url;
      updateBookmarkStar();
    }
    store.history.unshift({ title: tab.title, url: e.url, time: Date.now() });
    store.history = store.history.slice(0, 300);
    persist();
    if (activePanel === "history") renderSidebar();
  });

  wv.addEventListener("did-navigate-in-page", (e) => {
    if (e.isMainFrame) {
      tab.url = e.url;
      if (activeTabId === tab.id) $("omnibox").value = e.url;
    }
  });

  $("viewport").appendChild(wv);
  selectTab(id);
  if (url) navigateTab(id, url);
}

function navigateTab(tabId, raw) {
  const target = resolveInput(raw);
  const tab = tabs.find((t) => t.id === tabId);
  if (!tab || !target) return;
  tab.url = target;
  tab.webview.src = target;
  $("start-page").classList.add("hidden");
  tab.webview.classList.add("active");
  $("omnibox").value = target;
  renderTabs();
}

function selectTab(id) {
  activeTabId = id;
  tabs.forEach((t) => {
    t.webview.classList.toggle("active", t.id === id && !!t.url);
  });
  const active = tabs.find((t) => t.id === id);
  const showStart = !active || !active.url;
  $("start-page").classList.toggle("hidden", !showStart);
  $("omnibox").value = active?.url || "";
  updateBookmarkStar();
  renderTabs();
}

function closeTab(id) {
  const idx = tabs.findIndex((t) => t.id === id);
  if (idx < 0) return;
  const [removed] = tabs.splice(idx, 1);
  removed.webview.remove();
  if (tabs.length === 0) {
    createTab("");
  } else if (activeTabId === id) {
    selectTab(tabs[Math.max(0, idx - 1)].id);
  } else {
    renderTabs();
  }
}

function renderTabs() {
  const box = $("tabs-container");
  box.innerHTML = "";
  tabs.forEach((t) => {
    const el = document.createElement("div");
    el.className = "tab-item" + (t.id === activeTabId ? " active" : "");
    el.innerHTML = `<span class="tab-title">${escapeHtml(t.title)}</span><button class="tab-close">✕</button>`;
    el.addEventListener("click", (e) => {
      if (e.target.classList.contains("tab-close")) {
        e.stopPropagation();
        closeTab(t.id);
      } else {
        selectTab(t.id);
      }
    });
    box.appendChild(el);
  });
}

function updateBookmarkStar() {
  const tab = tabs.find((t) => t.id === activeTabId);
  const saved = tab && tab.url && store.bookmarks.some((b) => b.url === tab.url);
  $("btn-bookmark-toggle").textContent = saved ? "★" : "☆";
}

function renderShortcuts() {
  const grid = $("shortcuts-grid");
  grid.innerHTML = "";
  store.bookmarks.slice(0, 6).forEach((bm) => {
    const tile = document.createElement("div");
    tile.className = "shortcut-tile";
    tile.innerHTML = `<div class="shortcut-badge">${escapeHtml(bm.title[0] || "A").toUpperCase()}</div><div class="card-sub">${escapeHtml(bm.title)}</div>`;
    tile.onclick = () => navigateTab(activeTabId, bm.url);
    grid.appendChild(tile);
  });
}

function renderSidebar() {
  const body = $("sidebar-content");
  body.innerHTML = "";

  if (activePanel === "bookmarks") {
    store.bookmarks.forEach((b) => {
      const card = document.createElement("div");
      card.className = "card";
      card.innerHTML = `<div class="card-title">${escapeHtml(b.title)}</div><div class="card-sub" dir="ltr">${escapeHtml(b.url)}</div>`;
      card.onclick = () => navigateTab(activeTabId, b.url);
      body.appendChild(card);
    });
  } else if (activePanel === "history") {
    store.history.slice(0, 60).forEach((h) => {
      const card = document.createElement("div");
      card.className = "card";
      card.innerHTML = `<div class="card-title">${escapeHtml(h.title || h.url)}</div><div class="card-sub" dir="ltr">${escapeHtml(h.url)}</div>`;
      card.onclick = () => navigateTab(activeTabId, h.url);
      body.appendChild(card);
    });
  } else if (activePanel === "downloads") {
    if (!store.downloads.length) {
      body.innerHTML = `<div class="card"><div class="card-sub">هنوز دانلودی ثبت نشده است.</div></div>`;
      return;
    }
    store.downloads.forEach((d) => {
      const pct = d.totalBytes > 0 ? Math.round((d.receivedBytes * 100) / d.totalBytes) : 0;
      const card = document.createElement("div");
      card.className = "card";
      card.innerHTML = `<div class="card-title" dir="ltr">${escapeHtml(d.fileName)}</div><div class="card-sub">${d.state} • ${pct}%</div>`;
      body.appendChild(card);
    });
  } else if (activePanel === "notes") {
    body.innerHTML = `
      <textarea id="note-input" class="field" rows="3" placeholder="یادداشت جدید..."></textarea>
      <button id="note-save" class="btn">ذخیره یادداشت</button>
    `;
    $("note-save").onclick = () => {
      const txt = $("note-input").value.trim();
      if (!txt) return;
      store.notes.unshift({ id: Date.now(), text: txt });
      persist();
      renderSidebar();
    };
    store.notes.forEach((n) => {
      const card = document.createElement("div");
      card.className = "card";
      card.innerHTML = `<div class="card-title">${escapeHtml(n.text)}</div>`;
      body.appendChild(card);
    });
  } else if (activePanel === "passwords") {
    body.innerHTML = `
      <input id="pw-site" class="field" dir="ltr" placeholder="Site (e.g. github.com)" />
      <input id="pw-user" class="field" dir="ltr" placeholder="Username" />
      <input id="pw-pass" class="field" dir="ltr" type="password" placeholder="Password" />
      <button id="pw-add" class="btn">ذخیره رمز</button>
    `;
    $("pw-add").onclick = () => {
      const site = $("pw-site").value.trim();
      const user = $("pw-user").value.trim();
      const pass = $("pw-pass").value;
      if (!site || !pass) return;
      store.passwords.unshift({ id: Date.now(), site, user, pass });
      persist();
      renderSidebar();
    };
    store.passwords.forEach((p) => {
      const card = document.createElement("div");
      card.className = "card";
      card.innerHTML = `<div class="card-title" dir="ltr">${escapeHtml(p.site)}</div><div class="card-sub" dir="ltr">${escapeHtml(p.user)}</div>`;
      body.appendChild(card);
    });
  } else if (activePanel === "sync") {
    const s = store.settings;
    body.innerHTML = `
      <input id="sync-url" class="field" dir="ltr" value="${escapeHtml(s.cloudUrl || "")}" placeholder="Server URL" />
      <input id="sync-user" class="field" dir="ltr" value="${escapeHtml(s.cloudUser || "ali")}" placeholder="User ID" />
      <input id="sync-key" class="field" dir="ltr" type="password" value="${escapeHtml(s.cloudApiKey || "")}" placeholder="API Key (optional)" />
      <div class="row">
        <button id="sync-push" class="btn" style="flex:1">Push</button>
        <button id="sync-pull" class="btn" style="flex:1">Pull</button>
      </div>
      <div id="sync-status" class="card-sub"></div>
    `;
    $("sync-push").onclick = async () => {
      store.settings.cloudUrl = $("sync-url").value.trim();
      store.settings.cloudUser = $("sync-user").value.trim();
      store.settings.cloudApiKey = $("sync-key").value.trim();
      persist();
      try {
        await window.aliAPI.cloudPush(store.settings);
        $("sync-status").textContent = "آپلود با موفقیت انجام شد.";
      } catch (err) {
        $("sync-status").textContent = "خطا: " + err.message;
      }
    };
    $("sync-pull").onclick = async () => {
      store.settings.cloudUrl = $("sync-url").value.trim();
      store.settings.cloudUser = $("sync-user").value.trim();
      store.settings.cloudApiKey = $("sync-key").value.trim();
      persist();
      try {
        const res = await window.aliAPI.cloudPull(store.settings);
        $("sync-status").textContent = res ? "داده از سرور دریافت شد." : "داده‌ای یافت نشد.";
      } catch (err) {
        $("sync-status").textContent = "خطا: " + err.message;
      }
    };
  } else if (activePanel === "tools") {
    body.innerHTML = `
      <div class="card">
        <div class="card-title">تولید رمز عبور قوی</div>
        <div class="row">
          <input id="gen-out" class="field" dir="ltr" readonly />
          <button id="gen-btn" class="btn">ساخت</button>
        </div>
      </div>
      <div class="card">
        <div class="card-title">بکاپ کامل داده‌ها (JSON)</div>
        <button id="btn-export-json" class="btn">ذخیره فایل بکاپ</button>
      </div>
    `;
    $("gen-btn").onclick = () => {
      const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*()-_=+";
      let out = "";
      for (let i = 0; i < 18; i++) out += chars[Math.floor(Math.random() * chars.length)];
      $("gen-out").value = out;
    };
    $("btn-export-json").onclick = () => window.aliAPI.exportBackup();
  }
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function updateClock() {
  const now = new Date();
  $("live-clock").textContent =
    String(now.getHours()).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0");
}

async function init() {
  store = await window.aliAPI.getStore();
  updateClock();
  setInterval(updateClock, 15000);

  $("win-min").onclick = () => window.aliAPI.minimize();
  $("win-max").onclick = () => window.aliAPI.maximize();
  $("win-close").onclick = () => window.aliAPI.close();

  $("btn-new-tab").onclick = () => createTab("");
  $("btn-back").onclick = () => tabs.find((t) => t.id === activeTabId)?.webview.goBack();
  $("btn-forward").onclick = () => tabs.find((t) => t.id === activeTabId)?.webview.goForward();
  $("btn-reload").onclick = () => tabs.find((t) => t.id === activeTabId)?.webview.reload();
  $("btn-home").onclick = () => {
    const t = tabs.find((x) => x.id === activeTabId);
    if (!t) return;
    t.url = "";
    t.title = "New Tab";
    t.webview.classList.remove("active");
    $("start-page").classList.remove("hidden");
    $("omnibox").value = "";
    renderTabs();
  };

  $("omnibox").addEventListener("keydown", (e) => {
    if (e.key === "Enter") navigateTab(activeTabId, e.target.value);
  });
  $("start-search-input").addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      navigateTab(activeTabId, e.target.value);
      e.target.value = "";
    }
  });

  $("btn-bookmark-toggle").onclick = () => {
    const t = tabs.find((x) => x.id === activeTabId);
    if (!t || !t.url) return;
    const idx = store.bookmarks.findIndex((b) => b.url === t.url);
    if (idx >= 0) store.bookmarks.splice(idx, 1);
    else store.bookmarks.unshift({ id: "bm_" + Date.now(), title: t.title || t.url, url: t.url });
    persist();
    updateBookmarkStar();
    renderShortcuts();
    if (activePanel === "bookmarks") renderSidebar();
  };

  $("btn-adblock").classList.toggle("active", store.settings.adblockEnabled !== false);
  $("btn-adblock").onclick = () => {
    store.settings.adblockEnabled = !store.settings.adblockEnabled;
    $("btn-adblock").classList.toggle("active", store.settings.adblockEnabled);
    persist();
  };

  $("btn-fire").onclick = async () => {
    await window.aliAPI.clearBrowserData();
    tabs.forEach((t) => t.webview.remove());
    tabs = [];
    createTab("");
    renderSidebar();
  };

  $("btn-devtools").onclick = () => {
    const t = tabs.find((x) => x.id === activeTabId);
    if (t && t.url) t.webview.openDevTools();
  };

  $("btn-sidebar-toggle").onclick = () => {
    $("sidebar").classList.toggle("hidden");
  };

  document.querySelectorAll(".side-tab").forEach((btn) => {
    btn.onclick = () => {
      document.querySelectorAll(".side-tab").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      activePanel = btn.dataset.panel;
      renderSidebar();
    };
  });

  window.aliAPI.onDownloadUpdate((entry) => {
    const idx = store.downloads.findIndex((d) => d.id === entry.id);
    if (idx >= 0) store.downloads[idx] = entry;
    else store.downloads.unshift(entry);
    if (activePanel === "downloads") renderSidebar();
  });

  renderShortcuts();
  renderSidebar();
  createTab("");
}

init();
