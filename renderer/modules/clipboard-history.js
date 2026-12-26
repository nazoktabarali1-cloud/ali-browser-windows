window.AliModClipboardHistory = {
  render(container, ctx = {}) {
    const esc = ctx.escapeHtml || ((s) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])));
    let items = Array.isArray(ctx.items) ? [...ctx.items] : [];
    let query = "";

    const save = () => {
      if (typeof ctx.onSaveItems === "function") ctx.onSaveItems(items);
    };

    const addText = (text) => {
      const clean = String(text || "").trim();
      if (!clean) return;
      const existing = items.find((i) => i.text === clean);
      if (existing) {
        existing.time = Date.now();
      } else {
        items.unshift({
          id: "cb_" + Date.now() + "_" + Math.floor(Math.random() * 999),
          text: clean.slice(0, 4000),
          pinned: false,
          time: Date.now()
        });
      }
      items = items.slice(0, 60);
      save();
      draw();
    };

    const draw = () => {
      const filtered = items
        .filter((i) => !query || i.text.toLowerCase().includes(query.toLowerCase()))
        .sort((a, b) => (b.pinned - a.pinned) || (b.time - a.time));

      container.innerHTML = `
        <div class="card">
          <div class="card-title">مدیریت تاریخچه کلیپ‌بورد</div>
          <div class="row">
            <button id="cb-grab" class="btn" style="flex:1">خواندن از کلیپ‌بورد</button>
            <button id="cb-clear" class="btn" style="border-color:#ff5252;color:#ff5252">پاکسازی</button>
          </div>
          <div class="row">
            <input id="cb-manual" class="field" placeholder="یا متن/لینک را دستی ذخیره کنید..." />
            <button id="cb-add" class="btn">ذخیره</button>
          </div>
          <input id="cb-search" class="field" value="${esc(query)}" placeholder="جستجو در موارد ذخیره‌شده..." />
        </div>
        <div id="cb-list" style="display:flex;flex-direction:column;gap:6px;max-height:310px;overflow-y:auto"></div>
      `;

      container.querySelector("#cb-grab").onclick = async () => {
        try {
          const txt = await navigator.clipboard.readText();
          addText(txt);
        } catch (_) {}
      };

      container.querySelector("#cb-add").onclick = () => {
        const val = container.querySelector("#cb-manual").value;
        addText(val);
      };

      container.querySelector("#cb-clear").onclick = () => {
        items = items.filter((i) => i.pinned);
        save();
        draw();
      };

      const searchEl = container.querySelector("#cb-search");
      searchEl.oninput = (e) => {
        query = e.target.value;
        drawListOnly();
      };

      const listEl = container.querySelector("#cb-list");
      const drawListOnly = () => {
        const list = items
          .filter((i) => !query || i.text.toLowerCase().includes(query.toLowerCase()))
          .sort((a, b) => (b.pinned - a.pinned) || (b.time - a.time));

        if (!list.length) {
          listEl.innerHTML = `<div class="card"><div class="card-sub">موردی ثبت نشده است.</div></div>`;
          return;
        }

        listEl.innerHTML = list.map((it) => {
          const isUrl = /^https?:\/\/\S+$/i.test(it.text);
          return `
            <div class="card" style="padding:8px;${it.pinned ? "border-color:var(--accent)" : ""}">
              <div class="card-sub" dir="${isUrl ? "ltr" : "auto"}" style="white-space:pre-wrap;word-break:break-word;color:var(--text-main);max-height:70px;overflow:hidden">${esc(it.text)}</div>
              <div class="row" style="justify-content:space-between;margin-top:4px">
                <span class="card-sub">${new Date(it.time).toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" })}</span>
                <div class="row">
                  <button class="mini-btn cb-copy" data-id="${it.id}" title="کپی">📋</button>
                  ${isUrl ? `<button class="mini-btn cb-open" data-id="${it.id}" title="باز کردن لینک">↗</button>` : ""}
                  <button class="mini-btn cb-pin" data-id="${it.id}" title="پین">${it.pinned ? "📌" : "📍"}</button>
                  <button class="mini-btn cb-del" data-id="${it.id}" title="حذف">✕</button>
                </div>
              </div>
            </div>
          `;
        }).join("");

        listEl.querySelectorAll(".cb-copy").forEach((b) => {
          b.onclick = () => {
            const it = items.find((x) => x.id === b.dataset.id);
            if (it) navigator.clipboard.writeText(it.text).catch(() => {});
          };
        });
        listEl.querySelectorAll(".cb-open").forEach((b) => {
          b.onclick = () => {
            const it = items.find((x) => x.id === b.dataset.id);
            if (it && typeof ctx.onOpenUrl === "function") ctx.onOpenUrl(it.text);
          };
        });
        listEl.querySelectorAll(".cb-pin").forEach((b) => {
          b.onclick = () => {
            const it = items.find((x) => x.id === b.dataset.id);
            if (it) { it.pinned = !it.pinned; save(); drawListOnly(); }
          };
        });
        listEl.querySelectorAll(".cb-del").forEach((b) => {
          b.onclick = () => {
            items = items.filter((x) => x.id !== b.dataset.id);
            save();
            drawListOnly();
          };
        });
      };

      drawListOnly();
    };

    draw();
  }
};
