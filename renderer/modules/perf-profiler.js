window.AliModPerfProfiler = {
  formatBytes(b) {
    if (!b || b < 0) return "0 B";
    if (b < 1024) return b + " B";
    if (b < 1048576) return (b / 1024).toFixed(1) + " KB";
    return (b / 1048576).toFixed(2) + " MB";
  },

  render(container, ctx = {}) {
    const esc = ctx.escapeHtml || ((s) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])));
    let report = null;

    const draw = () => {
      container.innerHTML = `
        <div class="card">
          <div class="card-title">پروفایلر سرعت و تحلیل منابع صفحه</div>
          <div class="card-sub">اندازه‌گیری TTFB، DOM Ready، حجم منابع و کندترین درخواست‌ها</div>
          <button id="pf-run" class="btn">اجرای تحلیل روی تب فعلی</button>
          <div id="pf-status" class="card-sub"></div>
        </div>
        ${report ? `
          <div class="card">
            <div class="card-title" style="color:var(--accent)">زمان‌بندی بارگذاری</div>
            <div class="card-sub" dir="ltr" style="white-space:normal;line-height:1.9">
              TTFB: <strong>${report.ttfb} ms</strong> • FCP: <strong>${report.fcp} ms</strong><br>
              DOM Ready: <strong>${report.domReady} ms</strong> • Load: <strong>${report.load} ms</strong><br>
              DOM Nodes: <strong>${report.domNodes}</strong> • Resources: <strong>${report.totalResources}</strong> (${this.formatBytes(report.totalBytes)})
            </div>
          </div>
          <div class="card">
            <div class="card-title">تفکیک منابع بر اساس نوع</div>
            ${Object.entries(report.byType).map(([type, info]) => `
              <div class="row" style="justify-content:space-between;font-size:11px;padding:2px 0">
                <span dir="ltr" style="color:var(--accent)">${esc(type)}</span>
                <span dir="ltr">${info.count} files • ${this.formatBytes(info.bytes)}</span>
              </div>
            `).join("")}
          </div>
          <div class="card">
            <div class="card-title">کندترین درخواست‌ها (Top 6)</div>
            ${report.slowest.map((r) => `
              <div style="margin-top:4px;padding:5px;border-radius:6px;background:rgba(255,255,255,0.04)">
                <div class="row" style="justify-content:space-between;font-size:11px">
                  <strong style="color:${r.ms > 500 ? "#ff5252" : "#00e676"}">${r.ms} ms</strong>
                  <span class="card-sub" dir="ltr">${esc(r.type)} • ${this.formatBytes(r.bytes)}</span>
                </div>
                <div class="card-sub" dir="ltr" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(r.name)}</div>
              </div>
            `).join("")}
          </div>
        ` : ""}
      `;

      const statusEl = container.querySelector("#pf-status");
      container.querySelector("#pf-run").onclick = async () => {
        if (typeof ctx.onExecInTab !== "function") {
          statusEl.textContent = "تحلیل تب پس از «وصل کن» فعال می‌شود.";
          return;
        }
        statusEl.textContent = "در حال جمع‌آوری متریک‌ها...";
        try {
          const js = `
            (function(){
              const nav = performance.getEntriesByType('navigation')[0] || {};
              const paints = performance.getEntriesByType('paint') || [];
              const fcpEntry = paints.find(p => p.name === 'first-contentful-paint');
              const res = performance.getEntriesByType('resource') || [];
              const byType = {};
              let totalBytes = 0;
              const list = res.map(r => {
                const t = r.initiatorType || 'other';
                const bytes = r.transferSize || r.encodedBodySize || 0;
                totalBytes += bytes;
                if (!byType[t]) byType[t] = { count: 0, bytes: 0 };
                byType[t].count++;
                byType[t].bytes += bytes;
                return { name: r.name, type: t, ms: Math.round(r.duration || 0), bytes };
              });
              list.sort((a, b) => b.ms - a.ms);
              return {
                ttfb: Math.round(nav.responseStart || 0),
                fcp: Math.round(fcpEntry ? fcpEntry.startTime : 0),
                domReady: Math.round(nav.domContentLoadedEventEnd || 0),
                load: Math.round(nav.loadEventEnd || 0),
                domNodes: document.querySelectorAll('*').length,
                totalResources: res.length,
                totalBytes,
                byType,
                slowest: list.slice(0, 6)
              };
            })();
          `;
          report = await ctx.onExecInTab(js);
          draw();
        } catch (err) {
          statusEl.textContent = "خطا: " + err.message;
        }
      };
    };

    draw();
  }
};
