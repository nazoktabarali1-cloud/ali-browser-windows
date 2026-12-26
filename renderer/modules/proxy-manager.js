window.AliModProxyManager = {
  render(container, ctx = {}) {
    const esc = ctx.escapeHtml || ((s) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])));
    let profiles = Array.isArray(ctx.profiles) ? [...ctx.profiles] : [];
    let activeId = ctx.activeId || "direct";

    const save = () => {
      if (typeof ctx.onSaveProfiles === "function") ctx.onSaveProfiles(profiles, activeId);
    };

    const applyProxy = (profile) => {
      if (typeof ctx.onApplyProxy === "function") {
        ctx.onApplyProxy(profile);
      }
    };

    const draw = () => {
      container.innerHTML = `
        <div class="card">
          <div class="card-title">تنظیمات پروکسی و شبکه</div>
          <div class="card-sub">مدیریت پروفایل‌های HTTP / SOCKS5 و سوییچ سریع</div>
          <input id="px-name" class="field" placeholder="نام پروفایل (مثلاً: Local SOCKS)" />
          <div class="row">
            <select id="px-type" class="field" style="width:98px" dir="ltr">
              <option value="socks5">SOCKS5</option>
              <option value="http">HTTP</option>
              <option value="https">HTTPS</option>
              <option value="socks4">SOCKS4</option>
            </select>
            <input id="px-host" class="field" dir="ltr" placeholder="127.0.0.1" style="flex:1" />
            <input id="px-port" class="field" dir="ltr" placeholder="10808" style="width:78px" />
          </div>
          <input id="px-bypass" class="field" dir="ltr" value="localhost,127.0.0.1,*.local" placeholder="Bypass rules" />
          <button id="px-add" class="btn">ذخیره پروفایل</button>
          <div id="px-status" class="card-sub">حالت فعلی: <strong style="color:var(--accent)">${activeId === "direct" ? "اتصال مستقیم (Direct)" : esc((profiles.find((p) => p.id === activeId)?.name) || "سفارشی")}</strong></div>
        </div>

        <div class="card" style="padding:8px;${activeId === "direct" ? "border-color:var(--accent)" : ""}">
          <div class="row" style="justify-content:space-between">
            <span class="card-title">اتصال مستقیم (بدون پروکسی)</span>
            <button id="px-direct" class="btn">${activeId === "direct" ? "فعال" : "انتخاب"}</button>
          </div>
        </div>

        <div id="px-list" style="display:flex;flex-direction:column;gap:6px"></div>
      `;

      const statusEl = container.querySelector("#px-status");

      container.querySelector("#px-add").onclick = () => {
        const name = container.querySelector("#px-name").value.trim() || "Proxy";
        const type = container.querySelector("#px-type").value;
        const host = container.querySelector("#px-host").value.trim();
        const port = container.querySelector("#px-port").value.trim();
        const bypass = container.querySelector("#px-bypass").value.trim();
        if (!host || !port) {
          statusEl.textContent = "آدرس Host و پورت الزامی است.";
          return;
        }
        profiles.unshift({ id: "px_" + Date.now(), name, type, host, port, bypass });
        save();
        draw();
      };

      container.querySelector("#px-direct").onclick = () => {
        activeId = "direct";
        save();
        applyProxy(null);
        draw();
      };

      const listEl = container.querySelector("#px-list");
      profiles.forEach((p) => {
        const card = document.createElement("div");
        card.className = "card";
        card.style.padding = "8px";
        if (activeId === p.id) card.style.borderColor = "var(--accent)";
        card.innerHTML = `
          <div class="row" style="justify-content:space-between">
            <div>
              <div class="card-title">${esc(p.name)}</div>
              <div class="card-sub" dir="ltr">${esc(p.type)}://${esc(p.host)}:${esc(p.port)}</div>
            </div>
            <div class="row">
              <button class="btn px-use">${activeId === p.id ? "فعال" : "اتصال"}</button>
              <button class="btn px-del" style="border-color:#ff5252;color:#ff5252">✕</button>
            </div>
          </div>
        `;
        card.querySelector(".px-use").onclick = () => {
          activeId = p.id;
          save();
          applyProxy(p);
          draw();
        };
        card.querySelector(".px-del").onclick = () => {
          profiles = profiles.filter((x) => x.id !== p.id);
          if (activeId === p.id) { activeId = "direct"; applyProxy(null); }
          save();
          draw();
        };
        listEl.appendChild(card);
      });
    };

    draw();
  }
};
