window.AliModJsonCsvFormatter = {
  buildSchema(val) {
    if (val === null) return "null";
    if (Array.isArray(val)) return val.length ? [this.buildSchema(val[0])] : [];
    if (typeof val === "object") {
      const o = {};
      Object.keys(val).forEach((k) => { o[k] = this.buildSchema(val[k]); });
      return o;
    }
    return typeof val;
  },

  render(container) {
    container.innerHTML = `
      <div class="card">
        <div class="card-title">مرتب‌ساز و مبدل JSON ↔ CSV</div>
        <textarea id="fm-in" class="field" rows="5" dir="ltr" placeholder='[{"name":"Ali","role":"dev"}]'></textarea>
        <div class="row" style="flex-wrap:wrap">
          <button id="fm-pretty" class="btn">Pretty</button>
          <button id="fm-minify" class="btn">Minify</button>
          <button id="fm-j2c" class="btn">JSON → CSV</button>
          <button id="fm-c2j" class="btn">CSV → JSON</button>
          <button id="fm-schema" class="btn">Schema</button>
        </div>
        <textarea id="fm-out" class="field" rows="5" dir="ltr" readonly placeholder="خروجی..."></textarea>
        <div class="row" style="justify-content:space-between">
          <span id="fm-status" class="card-sub"></span>
          <button id="fm-copy" class="btn">کپی خروجی</button>
        </div>
      </div>
    `;

    const inEl = container.querySelector("#fm-in");
    const outEl = container.querySelector("#fm-out");
    const statusEl = container.querySelector("#fm-status");

    container.querySelector("#fm-pretty").onclick = () => {
      try { outEl.value = JSON.stringify(JSON.parse(inEl.value), null, 2); statusEl.textContent = "JSON معتبر است."; }
      catch (e) { statusEl.textContent = "خطا: " + e.message; }
    };

    container.querySelector("#fm-minify").onclick = () => {
      try { outEl.value = JSON.stringify(JSON.parse(inEl.value)); statusEl.textContent = "فشرده‌سازی انجام شد."; }
      catch (e) { statusEl.textContent = "خطا: " + e.message; }
    };

    container.querySelector("#fm-j2c").onclick = () => {
      try {
        const parsed = JSON.parse(inEl.value);
        const arr = Array.isArray(parsed) ? parsed : [parsed];
        const keys = Array.from(new Set(arr.flatMap((o) => (o && typeof o === "object" ? Object.keys(o) : []))));
        const escCsv = (v) => {
          const s = v === null || v === undefined ? "" : (typeof v === "object" ? JSON.stringify(v) : String(v));
          return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        };
        outEl.value = [keys.join(","), ...arr.map((o) => keys.map((k) => escCsv(o[k])).join(","))].join("\n");
        statusEl.textContent = `${arr.length} ردیف به CSV تبدیل شد.`;
      } catch (e) { statusEl.textContent = "خطا: " + e.message; }
    };

    container.querySelector("#fm-c2j").onclick = () => {
      try {
        const lines = inEl.value.split(/\r?\n/).filter((l) => l.trim());
        if (lines.length < 2) throw new Error("حداقل دو خط (هدر + داده) نیاز است.");
        const headers = lines[0].split(",").map((h) => h.trim().replace(/^"|"$/g, ""));
        const rows = lines.slice(1).map((line) => {
          const cols = line.split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
          const obj = {};
          headers.forEach((h, i) => { obj[h] = cols[i] ?? ""; });
          return obj;
        });
        outEl.value = JSON.stringify(rows, null, 2);
        statusEl.textContent = `${rows.length} ردیف به JSON تبدیل شد.`;
      } catch (e) { statusEl.textContent = "خطا: " + e.message; }
    };

    container.querySelector("#fm-schema").onclick = () => {
      try { outEl.value = JSON.stringify(this.buildSchema(JSON.parse(inEl.value)), null, 2); statusEl.textContent = "ساختار Schema استخراج شد."; }
      catch (e) { statusEl.textContent = "خطا: " + e.message; }
    };

    container.querySelector("#fm-copy").onclick = () => {
      if (outEl.value) { navigator.clipboard.writeText(outEl.value).catch(() => {}); statusEl.textContent = "کپی شد."; }
    };
  }
};
