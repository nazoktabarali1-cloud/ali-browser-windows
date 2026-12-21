window.AliModBrowsingStats = {
  render(container, ctx = {}) {
    const esc = ctx.escapeHtml || ((s) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])));
    const store = ctx.store || {};
    const tabs = Array.isArray(ctx.tabs) ? ctx.tabs : [];

    const history = store.history || [];
    const domainCounts = {};
    history.forEach((h) => {
      try {
        const host = new URL(h.url).hostname.replace(/^www\./, "");
        if (host) domainCounts[host] = (domainCounts[host] || 0) + 1;
      } catch (_) {}
    });

    const topDomains = Object.entries(domainCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8);
    const maxCount = topDomains[0]?.[1] || 1;

    container.innerHTML = `
      <div class="card">
        <div class="card-title">خلاصه‌ی مرورگر</div>
        <div class="card-sub" style="white-space:normal;line-height:1.9">
          تب‌های باز: <strong>${tabs.length}</strong> • پین‌شده: <strong>${tabs.filter((t) => t.pinned).length}</strong> • بی‌صدا: <strong>${tabs.filter((t) => t.muted).length}</strong><br>
          بوکمارک‌ها: <strong>${(store.bookmarks || []).length}</strong> • تاریخچه: <strong>${history.length}</strong><br>
          دانلودها: <strong>${(store.downloads || []).length}</strong> • رمزها: <strong>${(store.passwords || []).length}</strong>
        </div>
      </div>
      <div class="card">
        <div class="card-title">پربازدیدترین دامنه‌ها</div>
        ${topDomains.length ? topDomains.map(([dom, cnt]) => {
          const pct = Math.max(8, Math.round((cnt / maxCount) * 100));
          return `
            <div style="margin-top:6px">
              <div class="row" style="justify-content:space-between;font-size:11px">
                <span dir="ltr">${esc(dom)}</span>
                <strong style="color:var(--accent)">${cnt}</strong>
              </div>
              <div style="height:5px;border-radius:4px;background:rgba(255,255,255,0.08);margin-top:3px;overflow:hidden">
                <div style="width:${pct}%;height:100%;background:var(--accent)"></div>
              </div>
            </div>
          `;
        }).join("") : `<div class="card-sub">هنوز تاریخچه‌ای ثبت نشده است.</div>`}
      </div>
    `;
  }
};
