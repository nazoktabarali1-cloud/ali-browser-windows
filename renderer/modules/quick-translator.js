window.AliModQuickTranslator = {
  langs: [
    { code: "auto", label: "تشخیص خودکار" },
    { code: "fa", label: "فارسی" },
    { code: "en", label: "انگلیسی" },
    { code: "de", label: "آلمانی" },
    { code: "fr", label: "فرانسوی" },
    { code: "ar", label: "عربی" },
    { code: "tr", label: "ترکی" }
  ],

  render(container, ctx = {}) {
    const esc = ctx.escapeHtml || ((s) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])));
    let sourceLang = "auto";
    let targetLang = "fa";

    container.innerHTML = `
      <div class="card">
        <div class="card-title">مترجم سریع متن و صفحه</div>
        <div class="row">
          <select id="qt-src" class="field" style="flex:1">
            ${this.langs.map((l) => `<option value="${l.code}" ${l.code === sourceLang ? "selected" : ""}>${l.label}</option>`).join("")}
          </select>
          <button id="qt-swap" class="mini-btn" title="جابه‌جایی زبان‌ها">⇄</button>
          <select id="qt-tgt" class="field" style="flex:1">
            ${this.langs.filter((l) => l.code !== "auto").map((l) => `<option value="${l.code}" ${l.code === targetLang ? "selected" : ""}>${l.label}</option>`).join("")}
          </select>
        </div>
        <textarea id="qt-in" class="field" rows="3" placeholder="متن مورد نظر را بنویسید یا از صفحه بگیرید..."></textarea>
        <div class="row">
          <button id="qt-grab" class="btn" style="flex:1">متن انتخابی تب</button>
          <button id="qt-run" class="btn" style="flex:1">ترجمه در تب / پنل</button>
        </div>
        <button id="qt-page" class="btn">ترجمه کل صفحه فعلی</button>
        <textarea id="qt-out" class="field" rows="3" readonly placeholder="نتیجه ترجمه..."></textarea>
        <div class="row">
          <button id="qt-copy" class="btn" style="flex:1">کپی ترجمه</button>
          <button id="qt-open-gt" class="btn" style="flex:1">باز کردن در Google Translate</button>
        </div>
        <div id="qt-status" class="card-sub"></div>
      </div>
    `;

    const srcEl = container.querySelector("#qt-src");
    const tgtEl = container.querySelector("#qt-tgt");
    const inEl = container.querySelector("#qt-in");
    const outEl = container.querySelector("#qt-out");
    const statusEl = container.querySelector("#qt-status");

    container.querySelector("#qt-swap").onclick = () => {
      if (srcEl.value === "auto") return;
      const tmp = srcEl.value;
      srcEl.value = tgtEl.value;
      tgtEl.value = tmp;
    };

    container.querySelector("#qt-grab").onclick = async () => {
      if (typeof ctx.onGetSelectedText !== "function") {
        statusEl.textContent = "خواندن متن انتخابی پس از اتصال ماژول فعال می‌شود.";
        return;
      }
      try {
        const txt = await ctx.onGetSelectedText();
        if (txt) inEl.value = txt;
        else statusEl.textContent = "متنی در تب فعلی انتخاب نشده است.";
      } catch (err) {
        statusEl.textContent = "خطا: " + err.message;
      }
    };

    container.querySelector("#qt-run").onclick = async () => {
      const text = inEl.value.trim();
      if (!text) return;
      const sl = srcEl.value;
      const tl = tgtEl.value;
      statusEl.textContent = "در حال ترجمه...";

      try {
        if (typeof ctx.onTranslateText === "function") {
          const translated = await ctx.onTranslateText({ text, from: sl, to: tl });
          outEl.value = translated || "";
          statusEl.textContent = "ترجمه انجام شد.";
          return;
        }
        const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(sl)}&tl=${encodeURIComponent(tl)}&dt=t&q=${encodeURIComponent(text)}`;
        const resp = await fetch(url);
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        const data = await resp.json();
        outEl.value = (data[0] || []).map((chunk) => chunk[0]).join("");
        statusEl.textContent = "ترجمه انجام شد.";
      } catch (err) {
        statusEl.textContent = "خطا در دریافت ترجمه مستقیم؛ از دکمه Google Translate استفاده کنید.";
      }
    };

    container.querySelector("#qt-page").onclick = () => {
      const u = ctx.currentUrl || "";
      if (!/^https?:\/\//i.test(u)) return;
      const tl = tgtEl.value;
      const gtUrl = `https://translate.google.com/translate?sl=${encodeURIComponent(srcEl.value)}&tl=${encodeURIComponent(tl)}&u=${encodeURIComponent(u)}`;
      if (typeof ctx.onOpenUrl === "function") ctx.onOpenUrl(gtUrl);
    };

    container.querySelector("#qt-open-gt").onclick = () => {
      const text = inEl.value.trim();
      const url = `https://translate.google.com/?sl=${encodeURIComponent(srcEl.value)}&tl=${encodeURIComponent(tgtEl.value)}&text=${encodeURIComponent(text)}`;
      if (typeof ctx.onOpenUrl === "function") ctx.onOpenUrl(url);
    };

    container.querySelector("#qt-copy").onclick = () => {
      if (outEl.value) navigator.clipboard.writeText(outEl.value).catch(() => {});
    };
  }
};
