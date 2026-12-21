window.AliModSessionManager = {
  render(container, ctx = {}) {
    const esc = ctx.escapeHtml || ((s) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])));
    let sessions = Array.isArray(ctx.sessions) ? ctx.sessions : [];
    const tabs = Array.isArray(ctx.tabs) ? ctx.tabs : [];

    const save = () => {
      if (typeof ctx.onSaveSessions === "function") ctx.onSaveSessions(sessions);
    };

    const draw = () => {
      container.innerHTML = `
        <div class="card">
          <div class="card-title">مدیریت نشست‌ها (Tab Sessions)</div>
          <div class="card-sub">ذخیره‌ی تمام تب‌های باز فعلی و بازیابی در هر زمان</div>
          <input id="sm-name" class="field" placeholder="نام نشست (مثلاً: تحقیق پایان‌نامه)" />
          <button id="sm-save-cur" class="btn">ذخیره ${tabs.filter((t) => t.url).length} تب باز فعلی</button>
        </div>
        <div id="sm-list" style="display:flex;flex-direction:column;gap:8px"></div>
      `;

      container.querySelector("#sm-save-cur").onclick = () => {
        const open = tabs.filter((t) => t.url).map((t) => ({ title: t.title || t.url, url: t.url }));
        if (!open.length) return;
        const name = container.querySelector("#sm-name").value.trim() || `Session ${new Date().toLocaleDateString("fa-IR")}`;
        sessions.unshift({
          id: "ses_" + Date.now(),
          name,
          createdAt: Date.now(),
          tabs: open
        });
        save();
        draw();
      };

      const listEl = container.querySelector("#sm-list");
      if (!sessions.length) {
        listEl.innerHTML = `<div class="card"><div class="card-sub">هنوز نشستی ذخیره نشده است.</div></div>`;
        return;
      }

      sessions.forEach((s) => {
        const card = document.createElement("div");
        card.className = "card";
        card.innerHTML = `
          <div class="row" style="justify-content:space-between">
            <div>
              <div class="card-title">${esc(s.name)}</div>
              <div class="card-sub">${s.tabs.length} تب • ${new Date(s.createdAt).toLocaleString("fa-IR")}</div>
            </div>
            <div class="row">
              <button class="btn sm-restore">بازیابی</button>
              <button class="btn sm-del" style="border-color:#ff5252;color:#ff5252">✕</button>
            </div>
          </div>
        `;
        card.querySelector(".sm-restore").onclick = () => {
          if (typeof ctx.onRestoreSession === "function") ctx.onRestoreSession(s.tabs);
        };
        card.querySelector(".sm-del").onclick = () => {
          sessions = sessions.filter((x) => x.id !== s.id);
          save();
          draw();
        };
        listEl.appendChild(card);
      });
    };

    draw();
  }
};
