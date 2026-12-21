window.AliModOmniboxSuggestions = {
  bangs: [
    { prefix: "!yt", label: "جستجو در YouTube", url: "https://www.youtube.com/results?search_query=" },
    { prefix: "!gh", label: "جستجو در GitHub", url: "https://github.com/search?q=" },
    { prefix: "!fa", label: "ویکی‌پدیای فارسی", url: "https://fa.wikipedia.org/wiki/Special:Search?search=" },
    { prefix: "!tr", label: "گوگل ترنسلیت", url: "https://translate.google.com/?sl=auto&tl=fa&text=" },
    { prefix: "!g", label: "جستجو در Google", url: "https://www.google.com/search?q=" }
  ],

  getSuggestions(query, data = {}) {
    const q = String(query || "").trim().toLowerCase();
    if (!q) return [];
    const results = [];

    if (q.startsWith("!")) {
      const [prefix, ...rest] = q.split(/\s+/);
      const term = rest.join(" ").trim();
      this.bangs
        .filter((b) => b.prefix.startsWith(prefix))
        .forEach((b) => {
          results.push({
            type: "bang",
            badge: b.prefix,
            title: term ? `${b.label}: ${term}` : b.label,
            sub: b.url + encodeURIComponent(term),
            actionUrl: term ? b.url + encodeURIComponent(term) : null,
            fillText: b.prefix + " "
          });
        });
      return results.slice(0, 6);
    }

    // Open tabs
    (data.tabs || []).forEach((t) => {
      if ((t.title || "").toLowerCase().includes(q) || (t.url || "").toLowerCase().includes(q)) {
        results.push({
          type: "tab",
          badge: "تب باز",
          title: t.title || t.url,
          sub: t.url,
          tabId: t.id
        });
      }
    });

    // Bookmarks
    (data.bookmarks || []).forEach((b) => {
      if ((b.title || "").toLowerCase().includes(q) || (b.url || "").toLowerCase().includes(q)) {
        results.push({
          type: "bookmark",
          badge: "بوکمارک",
          title: b.title || b.url,
          sub: b.url,
          actionUrl: b.url
        });
      }
    });

    // History
    (data.history || []).forEach((h) => {
      if ((h.title || "").toLowerCase().includes(q) || (h.url || "").toLowerCase().includes(q)) {
        if (!results.some((r) => r.sub === h.url)) {
          results.push({
            type: "history",
            badge: "تاریخچه",
            title: h.title || h.url,
            sub: h.url,
            actionUrl: h.url
          });
        }
      }
    });

    // Default search fallback
    const engine = data.searchEngine || "https://www.google.com/search?q=";
    results.push({
      type: "search",
      badge: "جستجو",
      title: `جستجو برای «${query.trim()}»`,
      sub: engine + encodeURIComponent(query.trim()),
      actionUrl: engine + encodeURIComponent(query.trim())
    });

    return results.slice(0, 8);
  },

  render(container, ctx = {}) {
    const esc = ctx.escapeHtml || ((s) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])));
    container.innerHTML = `
      <div class="card">
        <div class="card-title">پیشنهاددهنده‌ی زنده‌ی Omnibox</div>
        <div class="card-sub">جستجوی هم‌زمان در تب‌های باز، بوکمارک‌ها، تاریخچه و !bang</div>
        <input id="omni-mod-input" class="field" dir="ltr" placeholder="مثلاً: github یا !yt music" />
      </div>
      <div id="omni-mod-list" style="display:flex;flex-direction:column;gap:6px"></div>
    `;

    const inputEl = container.querySelector("#omni-mod-input");
    const listEl = container.querySelector("#omni-mod-list");

    const draw = () => {
      const items = this.getSuggestions(inputEl.value, {
        tabs: ctx.tabs || [],
        bookmarks: ctx.store?.bookmarks || [],
        history: ctx.store?.history || [],
        searchEngine: ctx.store?.settings?.searchEngine
      });
      if (!items.length) {
        listEl.innerHTML = `<div class="card"><div class="card-sub">عبارتی برای جستجو وارد کنید.</div></div>`;
        return;
      }
      listEl.innerHTML = items.map((it, idx) => `
        <div class="card omni-item" data-idx="${idx}" style="padding:8px;cursor:pointer">
          <div class="row" style="justify-content:space-between">
            <span class="card-title">${esc(it.title)}</span>
            <span style="font-size:10px;color:var(--accent)">${esc(it.badge)}</span>
          </div>
          <div class="card-sub" dir="ltr">${esc(it.sub)}</div>
        </div>
      `).join("");

      listEl.querySelectorAll(".omni-item").forEach((el) => {
        el.onclick = () => {
          const item = items[parseInt(el.dataset.idx, 10)];
          if (!item) return;
          if (item.tabId && typeof ctx.onSelectTab === "function") ctx.onSelectTab(item.tabId);
          else if (item.actionUrl && typeof ctx.onOpenUrl === "function") ctx.onOpenUrl(item.actionUrl);
          else if (item.fillText) { inputEl.value = item.fillText; inputEl.focus(); draw(); }
        };
      });
    };

    inputEl.addEventListener("input", draw);
    draw();
  }
};
