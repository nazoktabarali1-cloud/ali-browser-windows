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
  collections: [],
  passwords: [],
  rssFeeds: [],
  downloads: [],
  settings: { adblockEnabled: true, autoFillEnabled: true, searchEngine: "https://www.google.com/search?q=" }
};

let tabs = [];
let activeTabId = null;
let activePanel = "bookmarks";

const $ = (id) => document.getElementById(id);

function persist() {
  window.aliAPI.saveStore(store);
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

  wv.addEventListener("dom-ready", () => {
    if (store.settings.autoFillEnabled !== false) {
      setTimeout(() => runAutoFill(tab), 600);
    }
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
  if (tabs.length === 0) createTab("");
  else if (activeTabId === id) selectTab(tabs[Math.max(0, idx - 1)].id);
  else renderTabs();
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
      card.querySelector(".mini-btn").onclick = () => {
        item.read = !item.read;
        persist();
        renderSidebar();
      };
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
      <input id="pw-site" class="field" dir="ltr" value="${escapeHtml(window.AliTools.extractHost(activeTab?.url || ""))}" placeholder="Site (e.g. github.com)" />
      <input id="pw-user" class="field" dir="ltr" placeholder="Username" />
      <input id="pw-pass" class="field" dir="ltr" type="password" placeholder="Password" />
      <div class="row">
        <button id="pw-add" class="btn" style="flex:1">ذخیره</button>
        <button id="pw-fill-now" class="btn" style="flex:1">پر کردن تب</button>
      </div>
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
    store.passwords.forEach((p) => {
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
  } else if (activePanel === "tools") {
    window.AliTools.renderAdvancedTools(body, {
      currentUrl: activeTab?.url || "",
      escapeHtml,
      onStoreReplaced: (next) => {
        store = next;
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

  $("btn-clean-copy").onclick = () => {
    const t = tabs.find((x) => x.id === activeTabId);
    if (!t?.url) return;
    const cleaned = window.AliTools.cleanUrl(t.url);
    navigator.clipboard.writeText(cleaned).catch(() => {});
  };

  $("btn-autofill").onclick = () => {
    runAutoFill(tabs.find((x) => x.id === activeTabId));
  };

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
