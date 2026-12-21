window.AliModSplitView = {
  state: {
    enabled: false,
    ratio: 50,
    url: ""
  },

  render(container, ctx = {}) {
    const esc = ctx.escapeHtml || ((s) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])));

    container.innerHTML = `
      <div class="card">
        <div class="card-title">نمای تقسیم صفحه (Split View مثل Edge)</div>
        <div class="card-sub">باز کردن هم‌زمان دو سایت کنار هم در یک پنجره</div>
        <input id="sv-url" class="field" dir="ltr" value="${esc(this.state.url || "https://www.google.com")}" placeholder="https://..." />
        <div class="row">
          <button id="sv-toggle" class="btn" style="flex:1">${this.state.enabled ? "بستن Split View" : "فعال‌سازی Split View"}</button>
          <button id="sv-swap" class="btn" ${this.state.enabled ? "" : "disabled"}>جابه‌جایی</button>
        </div>
        <div class="row" style="justify-content:space-between;margin-top:6px">
          <span class="card-sub">نسبت عرض: <strong id="sv-ratio-val" style="color:var(--accent)">${this.state.ratio}%</strong></span>
        </div>
        <input id="sv-ratio" type="range" min="25" max="75" value="${this.state.ratio}" style="width:100%" />
      </div>
    `;

    const urlEl = container.querySelector("#sv-url");
    const toggleBtn = container.querySelector("#sv-toggle");
    const swapBtn = container.querySelector("#sv-swap");
    const ratioEl = container.querySelector("#sv-ratio");
    const ratioVal = container.querySelector("#sv-ratio-val");

    const emit = () => {
      if (typeof ctx.onApplySplit === "function") ctx.onApplySplit({ ...this.state });
    };

    toggleBtn.onclick = () => {
      this.state.enabled = !this.state.enabled;
      this.state.url = urlEl.value.trim() || "https://www.google.com";
      toggleBtn.textContent = this.state.enabled ? "بستن Split View" : "فعال‌سازی Split View";
      swapBtn.disabled = !this.state.enabled;
      emit();
    };

    swapBtn.onclick = () => {
      if (typeof ctx.onSwapSplit === "function") ctx.onSwapSplit();
    };

    ratioEl.oninput = (e) => {
      this.state.ratio = parseInt(e.target.value, 10) || 50;
      ratioVal.textContent = `${this.state.ratio}%`;
      emit();
    };
  }
};
