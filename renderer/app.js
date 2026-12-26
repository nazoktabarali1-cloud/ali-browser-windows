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
  tasks: [],
  workspaces: [],
  collections: [],
  tabGroups: [],
  sessions: [],
  sitePermissions: {},
  userscripts: [],
  clipboardHistory: [],
  proxyProfiles: [],
  activeProxyId: "direct",
  passwords: [],
  rssFeeds: [],
  downloads: [],
  settings: { adblockEnabled: true, autoFillEnabled: true, accent: "#00E5FF", searchEngine: "https://www.google.com/search?q=" }
};

let tabs = [];
let recentlyClosed = [];
let activeTabId = null;
let activePanel = "bookmarks";
let activeModuleKey = null;
let activeModuleHandle = null;

const $ = (id) => document.getElementById(id);

function persist() {
  window.aliAPI.saveStore(store);
}

function applyAccent(color) {
  if (!color) return;
  document.documentElement.style.setProperty("--accent", color);
  store.settings.accent = color;
  persist();
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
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

function findMatchingPassword(url) {
  const host = window.AliTools.extractHost(url);
  if (!host) return null;
  return (store.passwords || []).find((p) => {
    const saved = window.AliTools.extractHost(p.site);
    return saved && (saved === host || host.endsWith("." + saved) || saved.endsWith("." + host));
  }) || null;
}

function runAutoFill(tab) {
  if (!tab || !tab.url) return;
  const match = findMatchingPassword(tab.url);
  if (!match) return;
  const userJson = JSON.stringify(match.user || "");
  const passJson = JSON.stringify(match.pass || "");
  const script = `
    (function() {
      const pw = document.querySelector('input[type="password"]');
      if (!pw) return false;
      const setVal = (el, val) => {
        el.focus();
        el.value = val;
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      };
      setVal(pw, ${passJson});
      const form = pw.closest('form') || document;
      const u = form.querySelector('input[type="email"], input[name*="user" i], input[name*="email" i], input[name*="login" i], input[type="text"]');
      if (u && !u.value) setVal(u, ${userJson});
      return true;
    })();
  `;
  tab.webview.executeJavaScript(script).catch(() => {});
}

function applyDarkMode(tab) {
  if (!tab || !tab.url) return;
  const css = `html{filter:invert(0.92) hue-rotate(180deg)!important;background:#000!important;}img,video,picture{filter:invert(1) hue-rotate(180deg)!important;}`;
  if (tab.forceDark) {
    tab.webview.insertCSS(css).then((key) => { tab.darkCssKey = key; }).catch(() => {});
  } else if (tab.darkCssKey) {
    tab.webview.removeInsertedCSS(tab.darkCssKey).catch(() => {});
    tab.darkCssKey = null;
  }
}

function cleanupActiveModule() {
  if (activeModuleHandle && typeof activeModuleHandle.destroy === "function") {
    try { activeModuleHandle.destroy(); } catch (_) {}
  }
  activeModuleHandle = null;
}

function applySplitView(cfg) {
  const sec = $("secondary-pane");
  const div = $("split-divider");
  const pri = $("primary-pane");
  const wv = $("split-webview");
  if (!cfg || !cfg.enabled) {
    sec.classList.add("hidden");
    div.classList.add("hidden");
    pri.style.flex = "1";
    return;
  }
  sec.classList.remove("hidden");
  div.classList.remove("hidden");
  pri.style.flex = `0 0 ${cfg.ratio}%`;
  sec.style.flex = `0 0 ${100 - cfg.ratio}%`;
  const target = resolveInput(cfg.url || "https://www.google.com");
  if (target && wv.src !== target) wv.src = target;
}

function createTab(url = "") {
  const id = "tab_" + Date.now() + "_" + Math.floor(Math.random() * 999);
  const wv = document.createElement("webview");
  wv.setAttribute("allowpopups", "");
  wv.dataset.tabId = id;

  const tab = {
    id,
    title: "New Tab",
    url: "",
    webview: wv,
    muted: false,
    pinned: false,
    forceDark: false,
    darkCssKey: null,
    zoom: 0
  };
  tabs.push(tab);

  wv.addEventListener("page-title-updated", (e) => {
    tab.title = e.title || tab.url || "New Tab";
    renderTabs();
  });

  wv.addEventListener("found-in-page", (e) => {
    const r = e.result;
    if (r) $("find-count").textContent = `${r.activeMatchOrdinal}/${r.matches}`;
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

  wv.addEventListener("dom-ready", () => {
    if (store.settings.autoFillEnabled !== false) {
      setTimeout(() => runAutoFill(tab), 500);
    }
    if (tab.forceDark) applyDarkMode(tab);
  });

  wv.addEventListener("did-navigate-in-page", (e) => {
    if (e.isMainFrame) {
      tab.url = e.url;
      if (activeTabId === tab.id) $("omnibox").value = e.url;
    }
  });

  $("primary-pane").appendChild(wv);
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
  $("btn-mute-tab").textContent = active?.muted ? "🔇" : "🔊";
  $("btn-dark-mode").classList.toggle("active", !!active?.forceDark);
  updateBookmarkStar();
  renderTabs();
}

function closeTab(id) {
  const idx = tabs.findIndex((t) => t.id === id);
  if (idx < 0) return;
  const [removed] = tabs.splice(idx, 1);
  if (removed.url) {
    recentlyClosed.unshift({ title: removed.title, url: removed.url });
    recentlyClosed = recentlyClosed.slice(0, 8);
    renderRecentClosed();
  }
  removed.webview.remove();
  if (tabs.length === 0) createTab("");
  else if (activeTabId === id) selectTab(tabs[Math.max(0, idx - 1)].id);
  else renderTabs();
}

function reopenLastClosedTab() {
  const last = recentlyClosed.shift();
  if (last) {
    createTab(last.url);
    renderRecentClosed();
  }
}

function renderRecentClosed() {
  const box = $("recent-closed-bar");
  box.innerHTML = "";
  recentlyClosed.slice(0, 5).forEach((item, idx) => {
    const btn = document.createElement("button");
    btn.className = "side-tab";
    btn.textContent = "↺ " + (item.title || item.url).slice(0, 22);
    btn.onclick = () => {
      recentlyClosed.splice(idx, 1);
      createTab(item.url);
      renderRecentClosed();
    };
    box.appendChild(btn);
  });
}

function renderTabs() {
  const box = $("tabs-container");
  box.innerHTML = "";
  const groups = store.tabGroups || [];
  tabs.forEach((t) => {
    const grp = groups.find((g) => (g.tabIds || []).includes(t.id));
    const el = document.createElement("div");
    el.className = "tab-item" + (t.id === activeTabId ? " active" : "") + (t.pinned ? " pinned" : "");
    if (grp) el.style.borderBottom = `2px solid ${grp.color}`;
    el.innerHTML = `${t.pinned ? "<span>📌</span>" : ""}<span class="tab-title">${escapeHtml(t.title)}</span><button class="tab-close">✕</button>`;
    el.addEventListener("click", (e) => {
      if (e.target.classList.contains("tab-close")) {
        e.stopPropagation();
        closeTab(t.id);
      } else {
        selectTab(t.id);
      }
    });
    el.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      t.pinned = !t.pinned;
      renderTabs();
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

function getActivePageHtml() {
  const t = tabs.find((x) => x.id === activeTabId);
  if (!t?.url) return Promise.resolve("");
  return t.webview.executeJavaScript("document.documentElement.outerHTML").catch(() => "");
}

function execInActiveTab(js) {
  const t = tabs.find((x) => x.id === activeTabId);
  if (!t?.url) return Promise.resolve(null);
  return t.webview.executeJavaScript(js);
}

function renderModulesHub(body) {
  const activeTab = tabs.find((t) => t.id === activeTabId);
  const mods = [
    { key: "omnibox", label: "Omnibox زنده" },
    { key: "split", label: "Split View" },
    { key: "reader", label: "Reader Mode" },
    { key: "perms", label: "مجوزهای سایت" },
    { key: "userscripts", label: "اسکریپت‌ها" },
    { key: "stats", label: "آمار وب‌گردی" },
    { key: "cookies", label: "بازرس کوکی" },
    { key: "ws", label: "WebSocket Lab" },
    { key: "jwt", label: "JWT & AES" },
    { key: "bench", label: "بنچمارک HTTP" },
    { key: "dom", label: "درخت DOM" },
    { key: "diff", label: "Diff Checker" },
    { key: "screenshot", label: "اسکرین‌شات" },
    { key: "clipboard", label: "کلیپ‌بورد" },
    { key: "translator", label: "مترجم سریع" },
    { key: "media", label: "کنترل رسانه" },
    { key: "proxy", label: "پروکسی" },
    { key: "colorfont", label: "رنگ و فونت" },
    { key: "perf", label: "پروفایلر سرعت" },
    { key: "storage", label: "Storage" },
    { key: "network", label: "لاگر شبکه" },
    { key: "formatter", label: "JSON / CSV" }
  ];

  body.innerHTML = `
    <div class="card">
      <div class="card-title">مرکز ماژول‌های متصل‌شده (۲۴ ماژول)</div>
      <div class="mod-grid" id="mod-grid">
        ${mods.map((m) => `<button class="btn mod-btn ${activeModuleKey === m.key ? "active" : ""}" data-key="${m.key}">${m.label}</button>`).join("")}
      </div>
    </div>
    <div id="mod-mount" style="display:flex;flex-direction:column;gap:8px"></div>
  `;

  const mount = body.querySelector("#mod-mount");

  const openMod = (key) => {
    cleanupActiveModule();
    activeModuleKey = key;
    body.querySelectorAll(".mod-btn").forEach((b) => {
      b.style.outline = b.dataset.key === key ? "2px solid var(--accent)" : "none";
    });
    mount.innerHTML = "";

    const common = {
      escapeHtml,
      store,
      tabs,
      activeTabId,
      currentUrl: activeTab?.url || "",
      onOpenUrl: (u) => navigateTab(activeTabId, u),
      onSelectTab: (id) => selectTab(id),
      onGetPageHtml: () => getActivePageHtml(),
      onExecInTab: (js) => execInActiveTab(js)
    };

    if (key === "omnibox" && window.AliModOmniboxSuggestions) {
      window.AliModOmniboxSuggestions.render(mount, common);
    } else if (key === "split" && window.AliModSplitView) {
      window.AliModSplitView.render(mount, {
        ...common,
        onApplySplit: (cfg) => applySplitView(cfg),
        onSwapSplit: () => {
          const wv = $("split-webview");
          const curUrl = activeTab?.url || "";
          const splitUrl = wv.src && wv.src !== "about:blank" ? wv.src : "";
          if (splitUrl && activeTab) navigateTab(activeTab.id, splitUrl);
          if (curUrl) { wv.src = curUrl; window.AliModSplitView.state.url = curUrl; }
        }
      });
    } else if (key === "reader" && window.AliModReaderMode) {
      window.AliModReaderMode.render(mount, common);
    } else if (key === "perms" && window.AliModSitePermissions) {
      window.AliModSitePermissions.render(mount, {
        ...common,
        rules: store.sitePermissions || {},
        onSaveRules: (next) => { store.sitePermissions = next; persist(); }
      });
    } else if (key === "userscripts" && window.AliModUserscripts) {
      window.AliModUserscripts.render(mount, {
        ...common,
        scripts: store.userscripts,
        onSaveScripts: (next) => { store.userscripts = next; persist(); },
        onRunScript: (code) => {
          if (activeTab?.url) activeTab.webview.executeJavaScript(code).catch(() => {});
        }
      });
    } else if (key === "stats" && window.AliModBrowsingStats) {
      window.AliModBrowsingStats.render(mount, common);
    } else if (key === "cookies" && window.AliModCookieInspector) {
      window.AliModCookieInspector.render(mount, {
        ...common,
        onReadCookies: () => activeTab?.url
          ? activeTab.webview.executeJavaScript("document.cookie").catch(() => "")
          : Promise.resolve("")
      });
    } else if (key === "ws" && window.AliModWebSocketLab) {
      activeModuleHandle = window.AliModWebSocketLab.render(mount, common);
    } else if (key === "jwt" && window.AliModJwtCryptoLab) {
      window.AliModJwtCryptoLab.render(mount, common);
    } else if (key === "bench" && window.AliModHttpBenchmark) {
      window.AliModHttpBenchmark.render(mount, {
        ...common,
        onRequest: (url) => window.aliAPI.httpLab({ method: "GET", url })
      });
    } else if (key === "dom" && window.AliModDomInspector) {
      window.AliModDomInspector.render(mount, common);
    } else if (key === "diff" && window.AliModDiffChecker) {
      window.AliModDiffChecker.render(mount, common);
    } else if (key === "screenshot" && window.AliModScreenshotCapture) {
      window.AliModScreenshotCapture.render(mount, {
        ...common,
        onCapturePage: async (opts) => {
          if (!activeTab?.url) throw new Error("تب فعالی باز نیست.");
          const wcId = activeTab.webview.getWebContentsId();
          return await window.aliAPI.capturePage(wcId, opts);
        }
      });
    } else if (key === "clipboard" && window.AliModClipboardHistory) {
      window.AliModClipboardHistory.render(mount, {
        ...common,
        items: store.clipboardHistory || [],
        onSaveItems: (next) => { store.clipboardHistory = next; persist(); }
      });
    } else if (key === "translator" && window.AliModQuickTranslator) {
      window.AliModQuickTranslator.render(mount, {
        ...common,
        onGetSelectedText: () => execInActiveTab("String(window.getSelection() || '').trim()")
      });
    } else if (key === "media" && window.AliModMediaController) {
      window.AliModMediaController.render(mount, common);
    } else if (key === "proxy" && window.AliModProxyManager) {
      window.AliModProxyManager.render(mount, {
        ...common,
        profiles: store.proxyProfiles || [],
        activeId: store.activeProxyId || "direct",
        onSaveProfiles: (profiles, activeId) => {
          store.proxyProfiles = profiles;
          store.activeProxyId = activeId;
          persist();
        },
        onApplyProxy: (profile) => window.aliAPI.setProxy(profile).catch(() => {})
      });
    } else if (key === "colorfont" && window.AliModColorFontPicker) {
      window.AliModColorFontPicker.render(mount, common);
    } else if (key === "perf" && window.AliModPerfProfiler) {
      window.AliModPerfProfiler.render(mount, common);
    } else if (key === "storage" && window.AliModStorageInspector) {
      window.AliModStorageInspector.render(mount, common);
    } else if (key === "network" && window.AliModNetworkLogger) {
      window.AliModNetworkLogger.render(mount, common);
    } else if (key === "formatter" && window.AliModJsonCsvFormatter) {
      window.AliModJsonCsvFormatter.render(mount, common);
    }
  };

  body.querySelectorAll(".mod-btn").forEach((btn) => {
    btn.onclick = () => openMod(btn.dataset.key);
  });

  if (activeModuleKey) openMod(activeModuleKey);
}

function renderSidebar() {
  cleanupActiveModule();
  const body = $("sidebar-content");
  const activeTab = tabs.find((t) => t.id === activeTabId);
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
    store.history.slice(0, 80).forEach((h) => {
      const card = document.createElement("div");
      card.className = "card";
      card.innerHTML = `<div class="card-title">${escapeHtml(h.title || h.url)}</div><div class="card-sub" dir="ltr">${escapeHtml(h.url)}</div>`;
      card.onclick = () => navigateTab(activeTabId, h.url);
      body.appendChild(card);
    });
  } else if (activePanel === "reading") {
    body.innerHTML = `<button id="rl-add-cur" class="btn">افزودن تب فعلی به لیست مطالعه</button>`;
    $("rl-add-cur").onclick = () => {
      if (!activeTab?.url) return;
      store.readingList = store.readingList || [];
      store.readingList.unshift({ id: Date.now(), title: activeTab.title || activeTab.url, url: activeTab.url, read: false });
      persist();
      renderSidebar();
    };
    (store.readingList || []).forEach((item) => {
      const card = document.createElement("div");
      card.className = "card";
      card.innerHTML = `
        <div class="row" style="justify-content:space-between">
          <div class="card-title" style="${item.read ? "text-decoration:line-through;opacity:.6" : ""}">${escapeHtml(item.title)}</div>
          <button class="mini-btn">${item.read ? "✓" : "○"}</button>
        </div>
        <div class="card-sub" dir="ltr">${escapeHtml(item.url)}</div>
      `;
      card.querySelector(".card-title").onclick = () => navigateTab(activeTabId, item.url);
      card.querySelector(".mini-btn").onclick = () => { item.read = !item.read; persist(); renderSidebar(); };
      body.appendChild(card);
    });
  } else if (activePanel === "collections") {
    store.collections = store.collections || [];
    body.innerHTML = `
      <div class="row">
        <input id="col-name" class="field" placeholder="نام مجموعه (مثلاً: آموزش)" />
        <button id="col-add" class="btn">ساخت</button>
      </div>
    `;
    $("col-add").onclick = () => {
      const name = $("col-name").value.trim();
      if (!name) return;
      store.collections.unshift({ id: Date.now(), name, items: [] });
      persist();
      renderSidebar();
    };
    store.collections.forEach((col) => {
      const card = document.createElement("div");
      card.className = "card";
      card.innerHTML = `
        <div class="row" style="justify-content:space-between">
          <div class="card-title">${escapeHtml(col.name)} (${col.items.length})</div>
          <div class="row">
            <button class="btn add-cur">＋ تب</button>
            <button class="btn open-all">باز کردن</button>
          </div>
        </div>
      `;
      card.querySelector(".add-cur").onclick = () => {
        if (!activeTab?.url) return;
        col.items.unshift({ title: activeTab.title || activeTab.url, url: activeTab.url });
        persist();
        renderSidebar();
      };
      card.querySelector(".open-all").onclick = () => col.items.forEach((x) => createTab(x.url));
      body.appendChild(card);
    });
  } else if (activePanel === "workspaces") {
    body.innerHTML = `
      <div class="row">
        <input id="ws-name" class="field" placeholder="نام فضای کاری (مثلاً: پروژه)" />
        <button id="ws-save" class="btn">ذخیره</button>
      </div>
    `;
    $("ws-save").onclick = () => {
      const name = $("ws-name").value.trim() || "Workspace";
      const openTabs = tabs.filter((t) => t.url).map((t) => ({ title: t.title, url: t.url }));
      if (!openTabs.length) return;
      store.workspaces = store.workspaces || [];
      store.workspaces.unshift({ id: Date.now(), name, tabs: openTabs });
      persist();
      renderSidebar();
    };
    (store.workspaces || []).forEach((ws) => {
      const card = document.createElement("div");
      card.className = "card";
      card.innerHTML = `
        <div class="row" style="justify-content:space-between">
          <div class="card-title">${escapeHtml(ws.name)} (${ws.tabs.length})</div>
          <button class="btn">باز کردن</button>
        </div>
      `;
      card.querySelector(".btn").onclick = () => ws.tabs.forEach((t) => createTab(t.url));
      body.appendChild(card);
    });
  } else if (activePanel === "groups" && window.AliModTabGroups) {
    window.AliModTabGroups.render(body, {
      escapeHtml,
      groups: store.tabGroups || [],
      tabs,
      activeTabId,
      onSaveGroups: (next) => { store.tabGroups = next; persist(); renderTabs(); },
      onSelectTab: (id) => selectTab(id)
    });
  } else if (activePanel === "sessions" && window.AliModSessionManager) {
    window.AliModSessionManager.render(body, {
      escapeHtml,
      sessions: store.sessions || [],
      tabs,
      onSaveSessions: (next) => { store.sessions = next; persist(); },
      onRestoreSession: (tabList) => tabList.forEach((t) => createTab(t.url))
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
    store.tasks = store.tasks || [];
    body.innerHTML = `
      <textarea id="note-input" class="field" rows="3" placeholder="یادداشت یا تسک جدید..."></textarea>
      <div class="row">
        <button id="note-save" class="btn" style="flex:1">ذخیره یادداشت</button>
        <button id="task-save" class="btn" style="flex:1">افزودن TODO</button>
      </div>
    `;
    $("note-save").onclick = () => {
      const txt = $("note-input").value.trim();
      if (!txt) return;
      store.notes.unshift({ id: Date.now(), text: txt });
      persist();
      renderSidebar();
    };
    $("task-save").onclick = () => {
      const txt = $("note-input").value.trim();
      if (!txt) return;
      store.tasks.unshift({ id: Date.now(), text: txt, done: false });
      persist();
      renderSidebar();
    };
    store.tasks.forEach((tk) => {
      const card = document.createElement("div");
      card.className = "card";
      card.innerHTML = `<div class="row"><input type="checkbox" ${tk.done ? "checked" : ""} /><span class="card-title" style="${tk.done ? "text-decoration:line-through;opacity:.6" : ""}">${escapeHtml(tk.text)}</span></div>`;
      card.querySelector("input").onchange = (e) => { tk.done = e.target.checked; persist(); renderSidebar(); };
      body.appendChild(card);
    });
    store.notes.forEach((n) => {
      const card = document.createElement("div");
      card.className = "card";
      card.innerHTML = `<div class="card-title">${escapeHtml(n.text)}</div>`;
      body.appendChild(card);
    });
  } else if (activePanel === "passwords") {
    body.innerHTML = `
      <input id="pw-site" class="field" dir="ltr" value="${escapeHtml(window.AliTools.extractHost(activeTab?.url || ""))}" placeholder="Site (e.g. github.com)" />
      <input id="pw-user" class="field" dir="ltr" placeholder="Username" />
      <input id="pw-pass" class="field" dir="ltr" type="password" placeholder="Password" />
      <div class="row">
        <button id="pw-add" class="btn" style="flex:1">ذخیره</button>
        <button id="pw-fill-now" class="btn" style="flex:1">پر کردن تب</button>
      </div>
      <button id="pw-import-csv" class="btn">وارد کردن CSV از کروم / اج / فایرفاکس</button>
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
    $("pw-fill-now").onclick = () => runAutoFill(activeTab);
    $("pw-import-csv").onclick = async () => {
      const res = await window.aliAPI.importPasswordsCsv();
      if (res.ok && res.csv) {
        const parsed = window.AliTools.parsePasswordsCsv(res.csv);
        store.passwords = [...parsed, ...(store.passwords || [])];
        persist();
        renderSidebar();
      }
    };
    store.passwords.slice(0, 60).forEach((p) => {
      const card = document.createElement("div");
      card.className = "card";
      card.innerHTML = `<div class="card-title" dir="ltr">${escapeHtml(p.site)}</div><div class="card-sub" dir="ltr">${escapeHtml(p.user)}</div>`;
      card.onclick = () => runAutoFill(activeTab);
      body.appendChild(card);
    });
  } else if (activePanel === "rss") {
    store.rssFeeds = store.rssFeeds || [];
    body.innerHTML = `
      <div class="row">
        <input id="rss-url" class="field" dir="ltr" placeholder="https://example.com/feed.xml" />
        <button id="rss-add" class="btn">افزودن</button>
      </div>
      <div id="rss-feeds-bar" class="row" style="flex-wrap:wrap"></div>
      <div id="rss-items" style="display:flex;flex-direction:column;gap:8px"></div>
    `;
    $("rss-add").onclick = () => {
      const u = $("rss-url").value.trim();
      if (!/^https?:\/\//i.test(u)) return;
      store.rssFeeds.unshift({ id: "rss_" + Date.now(), name: window.AliTools.extractHost(u) || "Feed", url: u });
      persist();
      renderSidebar();
    };
    const bar = body.querySelector("#rss-feeds-bar");
    const itemsBox = body.querySelector("#rss-items");
    const loadFeed = async (feed) => {
      itemsBox.innerHTML = `<div class="card-sub">در حال دریافت...</div>`;
      try {
        const xml = await window.aliAPI.rssFetch(feed.url);
        const list = window.AliTools.parseRssXml(xml);
        itemsBox.innerHTML = "";
        list.forEach((it) => {
          const card = document.createElement("div");
          card.className = "card";
          card.innerHTML = `<div class="card-title">${escapeHtml(it.title)}</div><div class="card-sub" style="white-space:normal">${escapeHtml(it.summary)}</div>`;
          card.onclick = () => navigateTab(activeTabId, it.link);
          itemsBox.appendChild(card);
        });
      } catch (err) {
        itemsBox.innerHTML = `<div class="card-sub">خطا: ${escapeHtml(err.message)}</div>`;
      }
    };
    store.rssFeeds.forEach((f) => {
      const b = document.createElement("button");
      b.className = "side-tab";
      b.textContent = f.name;
      b.onclick = () => loadFeed(f);
      bar.appendChild(b);
    });
    if (store.rssFeeds[0]) loadFeed(store.rssFeeds[0]);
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
  } else if (activePanel === "modules") {
    renderModulesHub(body);
  } else if (activePanel === "tools") {
    window.AliTools.renderAdvancedTools(body, {
      currentUrl: activeTab?.url || "",
      escapeHtml,
      onAccentChange: (c) => applyAccent(c),
      onOpenUrl: (u) => navigateTab(activeTabId, u),
      onSetVideoSpeed: (rate) => {
        if (!activeTab?.url) return;
        activeTab.webview.executeJavaScript(`document.querySelectorAll('video').forEach(v=>v.playbackRate=${rate});`).catch(() => {});
      },
      onScanMedia: async () => {
        if (!activeTab?.url) return [];
        const js = `
          Array.from(document.querySelectorAll('video, audio, source'))
            .map(el => el.currentSrc || el.src)
            .filter(u => u && /^https?:\\/\\//i.test(u));
        `;
        try { return await activeTab.webview.executeJavaScript(js); } catch (_) { return []; }
      },
      onStoreReplaced: (next) => {
        store = next;
        applyAccent(store.settings.accent);
        renderShortcuts();
        renderSidebar();
      }
    });
  }
}

function updateClock() {
  const now = new Date();
  $("live-clock").textContent =
    String(now.getHours()).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0");
}

function setupKeyboardShortcuts() {
  window.addEventListener("keydown", (e) => {
    const active = tabs.find((t) => t.id === activeTabId);
    if (e.key === "F12" && active?.url) {
      active.webview.openDevTools();
    } else if (e.ctrlKey && e.shiftKey && (e.key === "T" || e.key === "t")) {
      e.preventDefault();
      reopenLastClosedTab();
    } else if (e.ctrlKey && !e.shiftKey) {
      switch (e.key.toLowerCase()) {
        case "t": e.preventDefault(); createTab(""); break;
        case "w": e.preventDefault(); if (activeTabId) closeTab(activeTabId); break;
        case "l": e.preventDefault(); $("omnibox").focus(); $("omnibox").select(); break;
        case "r": e.preventDefault(); if (active?.url) active.webview.reload(); break;
        case "f": e.preventDefault(); $("find-bar").classList.remove("hidden"); $("find-input").focus(); break;
        case "=":
        case "+":
          if (active?.url) { active.zoom += 0.5; active.webview.setZoomLevel(active.zoom); }
          break;
        case "-":
          if (active?.url) { active.zoom -= 0.5; active.webview.setZoomLevel(active.zoom); }
          break;
        case "0":
          if (active?.url) { active.zoom = 0; active.webview.setZoomLevel(0); }
          break;
      }
    }
    if (e.ctrlKey && e.key === "Tab" && tabs.length > 1) {
      e.preventDefault();
      const idx = tabs.findIndex((t) => t.id === activeTabId);
      selectTab(tabs[(idx + 1) % tabs.length].id);
    }
  });
}

async function init() {
  store = await window.aliAPI.getStore();
  if (store.settings?.accent) applyAccent(store.settings.accent);
  updateClock();
  setInterval(updateClock, 15000);
  setupKeyboardShortcuts();

  $("win-pin").onclick = async () => {
    const pinned = await window.aliAPI.togglePinWindow();
    $("win-pin").classList.toggle("active", pinned);
  };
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

  $("btn-find").onclick = () => {
    $("find-bar").classList.toggle("hidden");
    if (!$("find-bar").classList.contains("hidden")) $("find-input").focus();
  };
  $("find-input").addEventListener("input", (e) => {
    const t = tabs.find((x) => x.id === activeTabId);
    if (!t?.url) return;
    if (e.target.value) t.webview.findInPage(e.target.value);
    else { t.webview.stopFindInPage("clearSelection"); $("find-count").textContent = "0/0"; }
  });
  $("find-next").onclick = () => {
    const t = tabs.find((x) => x.id === activeTabId);
    const q = $("find-input").value;
    if (t?.url && q) t.webview.findInPage(q, { forward: true, findNext: true });
  };
  $("find-prev").onclick = () => {
    const t = tabs.find((x) => x.id === activeTabId);
    const q = $("find-input").value;
    if (t?.url && q) t.webview.findInPage(q, { forward: false, findNext: true });
  };
  $("find-close").onclick = () => {
    $("find-bar").classList.add("hidden");
    tabs.find((x) => x.id === activeTabId)?.webview.stopFindInPage("clearSelection");
  };

  $("btn-dark-mode").onclick = () => {
    const t = tabs.find((x) => x.id === activeTabId);
    if (!t?.url) return;
    t.forceDark = !t.forceDark;
    $("btn-dark-mode").classList.toggle("active", t.forceDark);
    applyDarkMode(t);
  };

  $("btn-mute-tab").onclick = () => {
    const t = tabs.find((x) => x.id === activeTabId);
    if (!t) return;
    t.muted = !t.muted;
    t.webview.setAudioMuted(t.muted);
    $("btn-mute-tab").textContent = t.muted ? "🔇" : "🔊";
  };

  $("btn-pdf").onclick = async () => {
    const t = tabs.find((x) => x.id === activeTabId);
    if (!t?.url) return;
    try {
      const wcId = t.webview.getWebContentsId();
      await window.aliAPI.savePdf(wcId, t.title || "page");
    } catch (_) {}
  };

  $("btn-clean-copy").onclick = () => {
    const t = tabs.find((x) => x.id === activeTabId);
    if (!t?.url) return;
    navigator.clipboard.writeText(window.AliTools.cleanUrl(t.url)).catch(() => {});
  };

  $("btn-autofill").onclick = () => runAutoFill(tabs.find((x) => x.id === activeTabId));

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
    recentlyClosed = [];
    renderRecentClosed();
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
