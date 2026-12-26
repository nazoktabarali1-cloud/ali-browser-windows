window.AliModScreenshotCapture = {
  render(container, ctx = {}) {
    const esc = ctx.escapeHtml || ((s) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])));
    let lastDataUrl = "";
    let format = "png";
    let mode = "visible";

    const draw = () => {
      container.innerHTML = `
        <div class="card">
          <div class="card-title">اسکرین‌شات و ذخیره تصویر صفحه</div>
          <div class="card-sub">ثبت تصویر از تب فعلی با امکان دانلود و کپی فوری</div>
          <div class="row">
            <select id="sc-mode" class="field" style="flex:1">
              <option value="visible" ${mode === "visible" ? "selected" : ""}>بخش قابل مشاهده</option>
              <option value="full" ${mode === "full" ? "selected" : ""}>کل صفحه (پشتیبانی با IPC)</option>
            </select>
            <select id="sc-format" class="field" style="width:92px" dir="ltr">
              <option value="png" ${format === "png" ? "selected" : ""}>PNG</option>
              <option value="jpeg" ${format === "jpeg" ? "selected" : ""}>JPEG</option>
            </select>
          </div>
          <div class="row">
            <button id="sc-capture" class="btn" style="flex:1">ثبت اسکرین‌شات</button>
            <button id="sc-clear" class="btn" ${lastDataUrl ? "" : "disabled"}>پاک کردن</button>
          </div>
          <div id="sc-status" class="card-sub"></div>
        </div>
        ${lastDataUrl ? `
          <div class="card" style="gap:8px">
            <img id="sc-preview" src="${esc(lastDataUrl)}" alt="Preview" style="width:100%;border-radius:10px;border:1px solid rgba(0,229,255,0.28);background:#000" />
            <div class="row">
              <button id="sc-download" class="btn" style="flex:1">دانلود تصویر</button>
              <button id="sc-copy" class="btn" style="flex:1">کپی تصویر</button>
            </div>
          </div>
        ` : ""}
      `;

      const statusEl = container.querySelector("#sc-status");
      container.querySelector("#sc-mode").onchange = (e) => { mode = e.target.value; };
      container.querySelector("#sc-format").onchange = (e) => { format = e.target.value; };

      container.querySelector("#sc-capture").onclick = async () => {
        if (typeof ctx.onCapturePage !== "function") {
          statusEl.textContent = "هندلر ثبت تصویر هنوز متصل نشده است (پس از «وصل کن» فعال می‌شود).";
          return;
        }
        statusEl.textContent = "در حال ثبت تصویر...";
        try {
          const dataUrl = await ctx.onCapturePage({ mode, format });
          if (dataUrl) {
            lastDataUrl = dataUrl;
            draw();
          } else {
            statusEl.textContent = "تصویری از تب فعلی دریافت نشد.";
          }
        } catch (err) {
          statusEl.textContent = "خطا: " + err.message;
        }
      };

      const clearBtn = container.querySelector("#sc-clear");
      if (clearBtn) {
        clearBtn.onclick = () => { lastDataUrl = ""; draw(); };
      }

      const dlBtn = container.querySelector("#sc-download");
      if (dlBtn) {
        dlBtn.onclick = () => {
          const a = document.createElement("a");
          a.href = lastDataUrl;
          a.download = `ali-browser-${Date.now()}.${format}`;
          a.click();
        };
      }

      const copyBtn = container.querySelector("#sc-copy");
      if (copyBtn) {
        copyBtn.onclick = async () => {
          try {
            const blob = await (await fetch(lastDataUrl)).blob();
            await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })]);
            statusEl.textContent = "تصویر در کلیپ‌بورد کپی شد.";
          } catch (_) {
            statusEl.textContent = "کپی تصویر در این سیستم پشتیبانی نشد؛ از دکمه دانلود استفاده کنید.";
          }
        };
      }
    };

    draw();
  }
};
