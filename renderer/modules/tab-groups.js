window.AliModTabGroups = {
  colors: [
    { id: "cyan", name: "فیروزه‌ای", hex: "#00E5FF" },
    { id: "blue", name: "آبی", hex: "#2979FF" },
    { id: "green", name: "سبز", hex: "#00E676" },
    { id: "amber", name: "نارنجی", hex: "#FFB300" },
    { id: "red", name: "قرمز", hex: "#FF5252" },
    { id: "purple", name: "بنفش", hex: "#B388FF" }
  ],

  render(container, ctx = {}) {
    const esc = ctx.escapeHtml || ((s) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])));
    let groups = Array.isArray(ctx.groups) ? ctx.groups : [];
    const tabs = Array.isArray(ctx.tabs) ? ctx.tabs : [];

    const save = () => {
      if (typeof ctx.onSaveGroups === "function") ctx.onSaveGroups(groups);
    };

    const draw = () => {
      container.innerHTML = `
        <div class="card">
          <div class="card-title">ساخت گروه تب جدید (مثل کروم)</div>
          <input id="tg-name" class="field" placeholder="نام گروه (مثلاً: کار / تحقیق / خرید)" />
          <div class="row" id="tg-colors">
            ${this.colors.map((c, i) => `<button class="accent-dot tg-color" data-hex="${c.hex}" title="${c.name}" style="background:${c.hex};${i === 0 ? "outline:2px solid #fff;outline-offset:2px" : ""}"></button>`).join("")}
          </div>
          <button id="tg-create" class="btn">ایجاد گروه</button>
        </div>
        <div id="tg-list" style="display:flex;flex-direction:column;gap:8px"></div>
      `;

      let selectedColor = this.colors[0].hex;
      container.querySelectorAll(".tg-color").forEach((btn) => {
        btn.onclick = () => {
          selectedColor = btn.dataset.hex;
          container.querySelectorAll(".tg-color").forEach((b) => { b.style.outline = "none"; });
          btn.style.outline = "2px solid #fff";
          btn.style.outlineOffset = "2px";
        };
      });

      container.querySelector("#tg-create").onclick = () => {
        const name = container.querySelector("#tg-name").value.trim();
        if (!name) return;
        groups.unshift({
          id: "tg_" + Date.now(),
          name,
          color: selectedColor,
          collapsed: false,
          tabIds: []
        });
        save();
        draw();
      };

      const listEl = container.querySelector("#tg-list");
      if (!groups.length) {
        listEl.innerHTML = `<div class="card"><div class="card-sub">هنوز گروه تبی ساخته نشده است.</div></div>`;
        return;
      }

      groups.forEach((g) => {
        const groupTabs = tabs.filter((t) => (g.tabIds || []).includes(t.id));
        const card = document.createElement("div");
        card.className = "card";
        card.style.borderColor = g.color;
        card.innerHTML = `
          <div class="row" style="justify-content:space-between">
            <div class="row" style="cursor:pointer" class="tg-toggle">
              <span style="width:10px;height:10px;border-radius:50%;background:${g.color};display:inline-block"></span>
              <strong style="font-size:13px">${esc(g.name)} (${groupTabs.length})</strong>
            </div>
            <div class="row">
              <button class="btn tg-add-cur" title="افزودن تب فعلی">＋ تب</button>
              <button class="btn tg-collapse">${g.collapsed ? "باز" : "جمع"}</button>
              <button class="btn tg-del" style="border-color:#ff5252;color:#ff5252">✕</button>
            </div>
          </div>
          ${g.collapsed ? "" : `
            <div style="display:flex;flex-direction:column;gap:4px;margin-top:4px">
              ${groupTabs.length ? groupTabs.map((t) => `
                <div class="row" style="justify-content:space-between;background:rgba(255,255,255,0.04);padding:5px 8px;border-radius:8px">
                  <span class="card-sub tg-open-tab" data-id="${t.id}" style="cursor:pointer;color:var(--text-main)">${esc(t.title || t.url || "New Tab")}</span>
                  <button class="mini-btn tg-rem-tab" data-id="${t.id}">✕</button>
                </div>
              `).join("") : `<div class="card-sub">تب فعالی در این گروه نیست.</div>`}
            </div>
          `}
        `;

        card.querySelector(".tg-add-cur").onclick = () => {
          const activeId = ctx.activeTabId;
          if (!activeId) return;
          groups.forEach((x) => { x.tabIds = (x.tabIds || []).filter((id) => id !== activeId); });
          g.tabIds.push(activeId);
          save();
          draw();
        };

        card.querySelector(".tg-collapse").onclick = () => {
          g.collapsed = !g.collapsed;
          save();
          draw();
        };

        card.querySelector(".tg-del").onclick = () => {
          groups = groups.filter((x) => x.id !== g.id);
          save();
          draw();
        };

        card.querySelectorAll(".tg-open-tab").forEach((el) => {
          el.onclick = () => {
            if (typeof ctx.onSelectTab === "function") ctx.onSelectTab(el.dataset.id);
          };
        });

        card.querySelectorAll(".tg-rem-tab").forEach((el) => {
          el.onclick = () => {
            g.tabIds = (g.tabIds || []).filter((id) => id !== el.dataset.id);
            save();
            draw();
          };
        });

        listEl.appendChild(card);
      });
    };

    draw();
  }
};
