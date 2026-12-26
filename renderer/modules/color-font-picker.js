window.AliModColorFontPicker = {
  rgbToHex(rgb) {
    const m = String(rgb || "").match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
    if (!m) return null;
    const toHex = (n) => Math.max(0, Math.min(255, parseInt(n, 10))).toString(16).padStart(2, "0");
    return "#" + toHex(m[1]) + toHex(m[2]) + toHex(m[3]).toUpperCase();
  },

  render(container, ctx = {}) {
    const esc = ctx.escapeHtml || ((s) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])));
    let palette = [];
    let fonts = [];

    const draw = () => {
      container.innerHTML = `
        <div class="card">
          <div class="card-title">بررسی‌گر رنگ و فونت صفحه</div>
          <div class="card-sub">استخراج پالت رنگ و فونت‌های استفاده‌شده در تب فعلی</div>
          <button id="cf-scan" class="btn">اسکن رنگ‌ها و فونت‌های تب فعلی</button>
          <div id="cf-status" class="card-sub"></div>
        </div>

        <div class="card">
          <div class="card-title">پالت رنگ (${palette.length})</div>
          <div id="cf-colors" style="display:grid;grid-template-columns:1fr 1fr;gap:6px">
            ${palette.length ? palette.map((hex) => `
              <button class="row cf-hex" data-hex="${esc(hex)}" style="padding:6px;border-radius:8px;border:1px solid rgba(255,255,255,0.12);background:rgba(255,255,255,0.04);color:var(--text-main);cursor:pointer;justify-content:space-between">
                <span style="width:16px;height:16px;border-radius:4px;background:${esc(hex)};border:1px solid rgba(255,255,255,0.3);display:inline-block"></span>
                <span dir="ltr" style="font-family:monospace;font-size:11px">${esc(hex)}</span>
              </button>
            `).join("") : `<div class="card-sub" style="grid-column:1/-1">هنوز اسکن انجام نشده است.</div>`}
          </div>
        </div>

        <div class="card">
          <div class="card-title">فونت‌های صفحه (${fonts.length})</div>
          <div id="cf-fonts" style="display:flex;flex-direction:column;gap:4px">
            ${fonts.length ? fonts.map((f) => `
              <div class="row cf-font" data-font="${esc(f)}" style="justify-content:space-between;padding:5px 8px;border-radius:8px;background:rgba(255,255,255,0.04);cursor:pointer">
                <span dir="ltr" style="font-size:12px">${esc(f)}</span>
                <span class="card-sub">کپی</span>
              </div>
            `).join("") : `<div class="card-sub">هنوز اسکن انجام نشده است.</div>`}
          </div>
        </div>
      `;

      const statusEl = container.querySelector("#cf-status");

      container.querySelector("#cf-scan").onclick = async () => {
        if (typeof ctx.onExecInTab !== "function") {
          statusEl.textContent = "اسکن تب پس از اتصال ماژول فعال می‌شود.";
          return;
        }
        statusEl.textContent = "در حال تحلیل استایل‌های صفحه...";
        try {
          const js = `
            (function(){
              const colors = new Set();
              const fonts = new Set();
              const els = Array.from(document.querySelectorAll('*')).slice(0, 400);
              for (const el of els) {
                const st = getComputedStyle(el);
                if (st.color && !st.color.endsWith(', 0)')) colors.add(st.color);
                if (st.backgroundColor && !st.backgroundColor.endsWith(', 0)')) colors.add(st.backgroundColor);
                if (st.fontFamily) fonts.add(st.fontFamily.split(',')[0].replace(/['"]/g, '').trim());
              }
              return { colors: Array.from(colors).slice(0, 24), fonts: Array.from(fonts).filter(Boolean).slice(0, 12) };
            })();
          `;
          const res = await ctx.onExecInTab(js);
          if (res) {
            const hexSet = new Set();
            (res.colors || []).forEach((c) => {
              const h = this.rgbToHex(c);
              if (h) hexSet.add(h);
            });
            palette = Array.from(hexSet);
            fonts = res.fonts || [];
            draw();
          }
        } catch (err) {
          statusEl.textContent = "خطا: " + err.message;
        }
      };

      container.querySelectorAll(".cf-hex").forEach((b) => {
        b.onclick = () => {
          navigator.clipboard.writeText(b.dataset.hex).catch(() => {});
          statusEl.textContent = `کپی شد: ${b.dataset.hex}`;
        };
      });

      container.querySelectorAll(".cf-font").forEach((el) => {
        el.onclick = () => {
          navigator.clipboard.writeText(el.dataset.font).catch(() => {});
          statusEl.textContent = `فونت کپی شد: ${el.dataset.font}`;
        };
      });
    };

    draw();
  }
};
