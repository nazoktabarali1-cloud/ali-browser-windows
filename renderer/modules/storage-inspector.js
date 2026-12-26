window.AliModStorageInspector = {
  render(container, ctx = {}) {
    const esc = ctx.escapeHtml || ((s) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])));
    let storeType = "localStorage";
    let entries = [];
    let filter = "";

    const draw = () => {
      const filtered = entries.filter((e) =>
        !filter ||
        e.key.toLowerCase().includes(filter.toLowerCase()) ||
        e.val.toLowerCase().includes(filter.toLowerCase())
      );

      container.innerHTML = `
        <div class="card">
          <div class="card-title">مدیریت Storage تب فعلی</div>
          <div class="row">
            <select id="st-type" class="field" style="flex:1" dir="ltr">
              <option value="localStorage" ${storeType === "localStorage" ? "selected" : ""}>localStorage</option>
              <option value="sessionStorage" ${storeType === "sessionStorage" ? "selected" : ""}>sessionStorage</option>
            </select>
            <button id="st-read" class="btn">خواندن</button>
            <button id="st-export" class="btn">کپی JSON</button>
          </div>
          <input id="st-filter" class="field" value="${esc(filter)}" placeholder="فیلتر بر اساس کلید یا مقدار..." />
          <div class="row">
            <input id="st-key" class="field" dir="ltr" placeholder="Key" style="flex:1" />
            <input id="st-val" class="field" dir="ltr" placeholder="Value" style="flex:1" />
            <button id="st-set" class="btn">ثبت</button>
          </div>
          <div id="st-status" class="card-sub"></div>
        </div>
        <div id="st-list" style="display:flex;flex-direction:column;gap:6px;max-height:260px;overflow-y:auto">
          ${filtered.length ? filtered.map((it) => `
            <div class="card" style="padding:7px">
              <div class="row" style="justify-content:space-between">
                <strong dir="ltr" style="font-size:11px;color:var(--accent);word-break:break-all">${esc(it.key)}</strong>
                <div class="row">
                  <button class="mini-btn st-copy" data-key="${esc(it.key)}" title="کپی مقدار">📋</button>
                  <button class="mini-btn st-del" data-key="${esc(it.key)}" title="حذف">✕</button>
                </div>
              </div>
              <div class="card-sub" dir="ltr" style="white-space:pre-wrap;word-break:break-all;max-height:60px;overflow:hidden">${esc(it.val)}</div>
            </div>
          `).join("") : `<div class="card"><div class="card-sub">دکمه‌ی «خواندن» را بزنید تا مقادیر نمایش داده شوند.</div></div>`}
        </div>
      `;

      const statusEl = container.querySelector("#st-status");
      const exec = (js) => (typeof ctx.onExecInTab === "function" ? ctx.onExecInTab(js) : null);

      container.querySelector("#st-type").onchange = (e) => { storeType = e.target.value; };
      container.querySelector("#st-filter").oninput = (e) => { filter = e.target.value; draw(); };

      container.querySelector("#st-read").onclick = async () => {
        if (typeof ctx.onExecInTab !== "function") {
          statusEl.textContent = "پس از «وصل کن» فعال می‌شود.";
          return;
        }
        try {
          const js = `(function(){const s=window[${JSON.stringify(storeType)}];const out=[];for(let i=0;i<s.length;i++){const k=s.key(i);out.push({key:k,val:String(s.getItem(k)||'')});}return out;})();`;
          entries = (await exec(js)) || [];
          draw();
        } catch (err) {
          statusEl.textContent = "خطا: " + err.message;
        }
      };

      container.querySelector("#st-set").onclick = async () => {
        const k = container.querySelector("#st-key").value;
        const v = container.querySelector("#st-val").value;
        if (!k || typeof ctx.onExecInTab !== "function") return;
        await exec(`window[${JSON.stringify(storeType)}].setItem(${JSON.stringify(k)}, ${JSON.stringify(v)});`);
        statusEl.textContent = "ذخیره شد؛ دوباره «خواندن» را بزنید.";
      };

      container.querySelector("#st-export").onclick = () => {
        const obj = {};
        entries.forEach((e) => { obj[e.key] = e.val; });
        navigator.clipboard.writeText(JSON.stringify(obj, null, 2)).catch(() => {});
        statusEl.textContent = "خروجی JSON کپی شد.";
      };

      container.querySelectorAll(".st-copy").forEach((b) => {
        b.onclick = () => {
          const found = entries.find((e) => e.key === b.dataset.key);
          if (found) navigator.clipboard.writeText(found.val).catch(() => {});
        };
      });

      container.querySelectorAll(".st-del").forEach((b) => {
        b.onclick = async () => {
          if (typeof ctx.onExecInTab !== "function") return;
          await exec(`window[${JSON.stringify(storeType)}].removeItem(${JSON.stringify(b.dataset.key)});`);
          entries = entries.filter((e) => e.key !== b.dataset.key);
          draw();
        };
      });
    };

    draw();
  }
};
