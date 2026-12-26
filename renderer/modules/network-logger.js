window.AliModNetworkLogger = {
  render(container, ctx = {}) {
    const esc = ctx.escapeHtml || ((s) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])));
    let logs = [];
    let filterText = "";

    const draw = () => {
      const list = logs.filter((l) =>
        !filterText ||
        l.url.toLowerCase().includes(filterText.toLowerCase()) ||
        l.method.toLowerCase().includes(filterText.toLowerCase())
      );

      container.innerHTML = `
        <div class="card">
          <div class="card-title">لاگر شبکه (Fetch / XHR Sniffer)</div>
          <div class="card-sub">تزریق شنودگر سبک در تب فعلی و دریافت لیست درخواست‌ها</div>
          <div class="row">
            <button id="nw-hook" class="btn" style="flex:1">شروع شنود</button>
            <button id="nw-pull" class="btn" style="flex:1">بروزرسانی لاگ</button>
            <button id="nw-copy" class="btn">JSON</button>
          </div>
          <div class="row">
            <input id="nw-filter" class="field" dir="ltr" value="${esc(filterText)}" placeholder="Filter URL / Method..." />
            <button id="nw-clear" class="btn" style="border-color:#ff5252;color:#ff5252">پاک</button>
          </div>
          <div id="nw-status" class="card-sub"></div>
        </div>
        <div id="nw-list" style="display:flex;flex-direction:column;gap:5px;max-height:270px;overflow-y:auto">
          ${list.length ? list.map((l) => `
            <div class="card" style="padding:6px">
              <div class="row" style="justify-content:space-between;font-size:11px">
                <span dir="ltr"><strong style="color:var(--accent)">${esc(l.method)}</strong> • ${esc(l.kind)}</span>
                <span dir="ltr" style="color:${l.status >= 400 || l.status === 0 ? "#ff5252" : "#00e676"}">${l.status || "ERR"} • ${l.ms}ms</span>
              </div>
              <div class="card-sub" dir="ltr" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(l.url)}</div>
            </div>
          `).join("") : `<div class="card"><div class="card-sub">ابتدا «شروع شنود» را بزنید و سپس روی تب کار کنید.</div></div>`}
        </div>
      `;

      const statusEl = container.querySelector("#nw-status");
      container.querySelector("#nw-filter").oninput = (e) => { filterText = e.target.value; draw(); };

      container.querySelector("#nw-hook").onclick = async () => {
        if (typeof ctx.onExecInTab !== "function") {
          statusEl.textContent = "پس از «وصل کن» فعال می‌شود.";
          return;
        }
        const hookJs = `
          (function(){
            if (window.__aliNetHooked) return 'already';
            window.__aliNetHooked = true;
            window.__aliNetLogs = [];
            const push = (item) => { window.__aliNetLogs.unshift(item); if (window.__aliNetLogs.length > 120) window.__aliNetLogs.pop(); };
            const origFetch = window.fetch;
            window.fetch = async function(...args){
              const t0 = performance.now();
              const req = args[0];
              const opt = args[1] || {};
              const url = typeof req === 'string' ? req : (req && req.url) || '';
              const method = (opt.method || (req && req.method) || 'GET').toUpperCase();
              try {
                const res = await origFetch.apply(this, args);
                push({ kind: 'fetch', method, url, status: res.status, ms: Math.round(performance.now() - t0) });
                return res;
              } catch (e) {
                push({ kind: 'fetch', method, url, status: 0, ms: Math.round(performance.now() - t0) });
                throw e;
              }
            };
            const origOpen = XMLHttpRequest.prototype.open;
            const origSend = XMLHttpRequest.prototype.send;
            XMLHttpRequest.prototype.open = function(method, url){
              this.__aliMeta = { method: String(method || 'GET').toUpperCase(), url: String(url || '') };
              return origOpen.apply(this, arguments);
            };
            XMLHttpRequest.prototype.send = function(){
              const t0 = performance.now();
              this.addEventListener('loadend', () => {
                if (this.__aliMeta) push({ kind: 'xhr', method: this.__aliMeta.method, url: this.__aliMeta.url, status: this.status, ms: Math.round(performance.now() - t0) });
              });
              return origSend.apply(this, arguments);
            };
            return 'ok';
          })();
        `;
        try {
          const r = await ctx.onExecInTab(hookJs);
          statusEl.textContent = r === "already" ? "شنودگر از قبل فعال است." : "شنودگر شبکه فعال شد.";
        } catch (err) {
          statusEl.textContent = "خطا: " + err.message;
        }
      };

      container.querySelector("#nw-pull").onclick = async () => {
        if (typeof ctx.onExecInTab !== "function") return;
        logs = (await ctx.onExecInTab("window.__aliNetLogs || []")) || [];
        draw();
      };

      container.querySelector("#nw-clear").onclick = async () => {
        logs = [];
        if (typeof ctx.onExecInTab === "function") {
          await ctx.onExecInTab("if(window.__aliNetLogs)window.__aliNetLogs=[];");
        }
        draw();
      };

      container.querySelector("#nw-copy").onclick = () => {
        navigator.clipboard.writeText(JSON.stringify(logs, null, 2)).catch(() => {});
        statusEl.textContent = "گزارش شبکه کپی شد.";
      };
    };

    draw();
  }
};
