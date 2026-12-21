window.AliModCookieInspector = {
  parseCookieString(raw) {
    return String(raw || "")
      .split(/;\s*|\r?\n/)
      .map((s) => s.trim())
      .filter((s) => s.includes("="))
      .map((pair) => {
        const idx = pair.indexOf("=");
        return {
          name: pair.slice(0, idx).trim(),
          value: pair.slice(idx + 1).trim()
        };
      });
  },

  render(container, ctx = {}) {
    const esc = ctx.escapeHtml || ((s) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])));
    let cookies = [];

    container.innerHTML = `
      <div class="card">
        <div class="card-title">بازرس کوکی‌های صفحه</div>
        <div class="row">
          <button id="ck-scan" class="btn" style="flex:1">خواندن کوکی‌های تب فعلی</button>
          <button id="ck-export" class="btn">کپی JSON</button>
        </div>
        <textarea id="ck-raw" class="field" rows="2" dir="ltr" placeholder="یا رشته کوکی را اینجا بچسبانید..."></textarea>
        <button id="ck-parse" class="btn">تجزیه متن بالا</button>
      </div>
      <div id="ck-list" style="display:flex;flex-direction:column;gap:6px"></div>
    `;

    const listEl = container.querySelector("#ck-list");
    const draw = () => {
      if (!cookies.length) {
        listEl.innerHTML = `<div class="card"><div class="card-sub">کوکی‌ای یافت نشد.</div></div>`;
        return;
      }
      listEl.innerHTML = cookies.map((c) => `
        <div class="card" style="padding:8px">
          <div class="card-title" dir="ltr" style="color:var(--accent)">${esc(c.name)}</div>
          <div class="card-sub" dir="ltr" style="white-space:normal;word-break:break-all">${esc(c.value)}</div>
        </div>
      `).join("");
    };

    container.querySelector("#ck-scan").onclick = async () => {
      if (typeof ctx.onReadCookies !== "function") return;
      const raw = await ctx.onReadCookies();
      container.querySelector("#ck-raw").value = raw || "";
      cookies = this.parseCookieString(raw);
      draw();
    };

    container.querySelector("#ck-parse").onclick = () => {
      cookies = this.parseCookieString(container.querySelector("#ck-raw").value);
      draw();
    };

    container.querySelector("#ck-export").onclick = () => {
      navigator.clipboard.writeText(JSON.stringify(cookies, null, 2)).catch(() => {});
    };

    draw();
  }
};
