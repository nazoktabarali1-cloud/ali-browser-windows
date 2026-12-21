window.AliModSitePermissions = {
  permKeys: [
    { key: "camera", label: "دوربین (Camera)" },
    { key: "microphone", label: "میکروفون (Microphone)" },
    { key: "notifications", label: "اعلان‌ها (Notifications)" },
    { key: "geolocation", label: "موقعیت مکانی (Location)" },
    { key: "popups", label: "پاپ‌آپ‌ها (Pop-ups)" }
  ],

  extractHost(raw) {
    try {
      const u = /^https?:\/\//i.test(raw) ? raw : "https://" + raw;
      return new URL(u).hostname.toLowerCase().replace(/^www\./, "");
    } catch (_) {
      return "";
    }
  },

  render(container, ctx = {}) {
    const esc = ctx.escapeHtml || ((s) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])));
    let rules = ctx.rules && typeof ctx.rules === "object" ? { ...ctx.rules } : {};
    let currentHost = this.extractHost(ctx.currentUrl || "") || "example.com";

    const save = () => {
      if (typeof ctx.onSaveRules === "function") ctx.onSaveRules(rules);
    };

    const draw = () => {
      const hostRules = rules[currentHost] || {};
      container.innerHTML = `
        <div class="card">
          <div class="card-title">مجوزهای سایت (Site Settings)</div>
          <input id="sp-host" class="field" dir="ltr" value="${esc(currentHost)}" placeholder="example.com" />
          <div id="sp-perms" style="display:flex;flex-direction:column;gap:8px;margin-top:6px">
            ${this.permKeys.map((p) => {
              const val = hostRules[p.key] || "ask";
              return `
                <div class="row" style="justify-content:space-between">
                  <span style="font-size:12px">${p.label}</span>
                  <select class="field sp-select" data-key="${p.key}" style="width:110px">
                    <option value="ask" ${val === "ask" ? "selected" : ""}>پرسیدن</option>
                    <option value="allow" ${val === "allow" ? "selected" : ""}>مجاز</option>
                    <option value="block" ${val === "block" ? "selected" : ""}>مسدود</option>
                  </select>
                </div>
              `;
            }).join("")}
          </div>
          <button id="sp-reset" class="btn" style="margin-top:6px;border-color:#ff5252;color:#ff5252">بازنشانی مجوزهای این دامنه</button>
        </div>
        <div class="card">
          <div class="card-title">دامنه‌های دارای قانون سفارشی (${Object.keys(rules).length})</div>
          <div id="sp-hosts-list" class="card-sub" style="white-space:normal">
            ${Object.keys(rules).length ? Object.keys(rules).map((h) => `<span dir="ltr" style="display:inline-block;margin:2px 4px;color:var(--accent)">${esc(h)}</span>`).join("") : "هیچ قانونی ثبت نشده است."}
          </div>
        </div>
      `;

      container.querySelector("#sp-host").onchange = (e) => {
        const next = this.extractHost(e.target.value);
        if (next) { currentHost = next; draw(); }
      };

      container.querySelectorAll(".sp-select").forEach((sel) => {
        sel.onchange = () => {
          if (!rules[currentHost]) rules[currentHost] = {};
          const k = sel.dataset.key;
          if (sel.value === "ask") delete rules[currentHost][k];
          else rules[currentHost][k] = sel.value;
          if (!Object.keys(rules[currentHost]).length) delete rules[currentHost];
          save();
        };
      });

      container.querySelector("#sp-reset").onclick = () => {
        delete rules[currentHost];
        save();
        draw();
      };
    };

    draw();
  }
};
