window.AliModHttpBenchmark = {
  percentile(sortedArr, p) {
    if (!sortedArr.length) return 0;
    const idx = Math.ceil((p / 100) * sortedArr.length) - 1;
    return sortedArr[Math.max(0, Math.min(sortedArr.length - 1, idx))];
  },

  render(container, ctx = {}) {
    const esc = ctx.escapeHtml || ((s) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])));
    container.innerHTML = `
      <div class="card">
        <div class="card-title">پروفایلر و بنچمارک HTTP</div>
        <input id="bm-url" class="field" dir="ltr" value="${esc(ctx.currentUrl || "https://httpbin.org/get")}" />
        <div class="row">
          <label style="font-size:11px;color:var(--text-dim)">تعداد اجرا:</label>
          <select id="bm-runs" class="field" style="width:78px">
            <option value="3">3</option>
            <option value="5" selected>5</option>
            <option value="10">10</option>
          </select>
          <button id="bm-start" class="btn" style="flex:1">شروع بنچمارک</button>
        </div>
      </div>
      <div id="bm-summary" class="card" style="display:none"></div>
      <div id="bm-results" style="display:flex;flex-direction:column;gap:6px"></div>
    `;

    const summaryEl = container.querySelector("#bm-summary");
    const resultsEl = container.querySelector("#bm-results");
    const startBtn = container.querySelector("#bm-start");

    startBtn.onclick = async () => {
      const url = container.querySelector("#bm-url").value.trim();
      const runs = parseInt(container.querySelector("#bm-runs").value, 10) || 5;
      if (!/^https?:\/\//i.test(url)) return;

      startBtn.disabled = true;
      startBtn.textContent = "در حال اجرا...";
      summaryEl.style.display = "none";
      resultsEl.innerHTML = "";
      const records = [];

      for (let i = 1; i <= runs; i++) {
        const t0 = performance.now();
        let status = 0;
        let bytes = 0;
        let ok = false;
        try {
          if (typeof ctx.onRequest === "function") {
            const res = await ctx.onRequest(url);
            status = res.status || 200;
            bytes = (res.body || "").length;
            ok = status >= 200 && status < 400;
          } else {
            const resp = await fetch(url, { cache: "no-store" });
            status = resp.status;
            const buf = await resp.arrayBuffer();
            bytes = buf.byteLength;
            ok = resp.ok;
          }
        } catch (_) {}
        const ms = Math.max(1, Math.round(performance.now() - t0));
        records.push({ run: i, status, bytes, ms, ok });

        const maxMs = Math.max(...records.map((r) => r.ms), 1);
        resultsEl.innerHTML = records.map((r) => {
          const pct = Math.max(8, Math.round((r.ms / maxMs) * 100));
          const col = r.ok ? "var(--accent)" : "#ff5252";
          return `
            <div class="card" style="padding:7px">
              <div class="row" style="justify-content:space-between;font-size:11px">
                <span>Run #${r.run} • HTTP ${r.status || "ERR"}</span>
                <strong style="color:${col}">${r.ms} ms</strong>
              </div>
              <div style="height:5px;border-radius:4px;background:rgba(255,255,255,0.08);margin-top:4px;overflow:hidden">
                <div style="width:${pct}%;height:100%;background:${col}"></div>
              </div>
            </div>
          `;
        }).join("");
      }

      const times = records.map((r) => r.ms).sort((a, b) => a - b);
      const avg = Math.round(times.reduce((a, b) => a + b, 0) / times.length);
      const p95 = this.percentile(times, 95);
      const min = times[0] || 0;
      const max = times[times.length - 1] || 0;
      const okCount = records.filter((r) => r.ok).length;

      summaryEl.style.display = "flex";
      summaryEl.innerHTML = `
        <div class="card-title" style="color:var(--accent)">گزارش عملکرد (${okCount}/${runs} موفق)</div>
        <div class="card-sub" dir="ltr" style="white-space:normal;line-height:1.8">
          Min: <strong>${min}ms</strong> • Avg: <strong>${avg}ms</strong> • P95: <strong>${p95}ms</strong> • Max: <strong>${max}ms</strong>
        </div>
      `;
      startBtn.disabled = false;
      startBtn.textContent = "شروع بنچمارک";
    };
  }
};
