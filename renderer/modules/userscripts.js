window.AliModUserscripts = {
  defaults: [
    {
      id: "builtin_dark",
      name: "Force Dark Mode (CSS)",
      desc: "تیره کردن اجباری صفحات روشن",
      code: "(function(){var s=document.createElement('style');s.innerHTML='html{filter:invert(0.92) hue-rotate(180deg)!important;background:#000!important;}img,video,picture{filter:invert(1) hue-rotate(180deg)!important;}';document.head.appendChild(s);})();",
      enabled: true
    },
    {
      id: "builtin_unlock_copy",
      name: "Unlock Copy & Selection",
      desc: "باز کردن قفل انتخاب متن و راست‌کلیک",
      code: "(function(){var s=document.createElement('style');s.innerHTML='*{user-select:text!important;-webkit-user-select:text!important;}';document.head.appendChild(s);document.oncopy=null;document.oncontextmenu=null;})();",
      enabled: true
    },
    {
      id: "builtin_speed_2x",
      name: "Video Speed 2.0x",
      desc: "تنظیم سرعت همه‌ی ویدیوهای صفحه روی 2x",
      code: "(function(){document.querySelectorAll('video').forEach(function(v){v.playbackRate=2.0;});})();",
      enabled: true
    },
    {
      id: "builtin_kill_fixed",
      name: "Remove Fixed Overlays",
      desc: "حذف بنرها و پاپ‌آپ‌های ثابت مزاحم",
      code: "(function(){document.querySelectorAll('*').forEach(function(el){var st=getComputedStyle(el);if((st.position==='fixed'||st.position==='sticky')&&el.offsetHeight>150){el.remove();}});})();",
      enabled: true
    }
  ],

  render(container, ctx = {}) {
    const esc = ctx.escapeHtml || ((s) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])));
    let list = Array.isArray(ctx.scripts) && ctx.scripts.length ? ctx.scripts : [...this.defaults];

    const save = () => {
      if (typeof ctx.onSaveScripts === "function") ctx.onSaveScripts(list);
    };

    const draw = () => {
      container.innerHTML = `
        <div class="card">
          <div class="card-title">افزودن اسکریپت کاربری جدید</div>
          <input id="us-name" class="field" placeholder="نام اسکریپت" />
          <textarea id="us-code" class="field" rows="3" dir="ltr" placeholder="(function(){ ... })();"></textarea>
          <button id="us-add" class="btn">ذخیره اسکریپت</button>
        </div>
        <div id="us-list" style="display:flex;flex-direction:column;gap:8px"></div>
      `;

      container.querySelector("#us-add").onclick = () => {
        const name = container.querySelector("#us-name").value.trim();
        const code = container.querySelector("#us-code").value.trim();
        if (!name || !code) return;
        list.unshift({ id: "us_" + Date.now(), name, desc: "اسکریپت سفارشی", code, enabled: true });
        save();
        draw();
      };

      const box = container.querySelector("#us-list");
      list.forEach((s) => {
        const card = document.createElement("div");
        card.className = "card";
        card.innerHTML = `
          <div class="row" style="justify-content:space-between">
            <div class="card-title">${esc(s.name)}</div>
            <input type="checkbox" ${s.enabled ? "checked" : ""} />
          </div>
          <div class="card-sub">${esc(s.desc || "")}</div>
          <div class="row">
            <button class="btn run-btn" style="flex:1" ${s.enabled ? "" : "disabled"}>اجرا روی تب فعلی</button>
            ${s.id.startsWith("builtin_") ? "" : `<button class="btn del-btn" style="border-color:#ff5252;color:#ff5252">حذف</button>`}
          </div>
        `;
        card.querySelector("input").onchange = (e) => {
          s.enabled = e.target.checked;
          save();
          draw();
        };
        card.querySelector(".run-btn").onclick = () => {
          if (typeof ctx.onRunScript === "function") ctx.onRunScript(s.code);
        };
        const delBtn = card.querySelector(".del-btn");
        if (delBtn) {
          delBtn.onclick = () => {
            list = list.filter((x) => x.id !== s.id);
            save();
            draw();
          };
        }
        box.appendChild(card);
      });
    };

    draw();
  }
};
