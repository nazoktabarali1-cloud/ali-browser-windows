window.AliModPowerPack = {
  activeTool: "screenshot",

  rgbToHex(rgb) {
    const m = String(rgb || "").match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
    if (!m) return null;
    const toHex = (n) => Math.max(0, Math.min(255, parseInt(n, 10))).toString(16).padStart(2, "0");
    return "#" + toHex(m[1]) + toHex(m[2]) + toHex(m[3]).toUpperCase();
  },

  render(container, ctx = {}) {
    const esc = ctx.escapeHtml || ((s) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])));

    const tools = [
      { key: "screenshot", label: "اسکرین‌شات" },
      { key: "clipboard", label: "کلیپ‌بورد" },
      { key: "translator", label: "مترجم" },
      { key: "media", label: "کنترل رسانه" },
      { key: "proxy", label: "پروکسی" },
      { key: "colorfont", label: "رنگ و فونت" },
      { key: "perf", label: "پروفایلر سرعت" },
      { key: "storage", label: "Storage" },
      { key: "network", label: "لاگر شبکه" },
      { key: "formatter", label: "JSON / CSV" }
    ];

    container.innerHTML = `
      <div class="card" style="gap:8px">
        <div class="card-title">پکیج ابزارهای سنگین (۱۰ در ۱)</div>
        <div class="mod-grid" id="pp-tabs">
          ${tools.map((t) => `<button class="btn pp-tab-btn" data-key="${t.key}">${t.label}</button>`).join("")}
        </div>
      </div>
      <div id="pp-mount" style="display:flex;flex-direction:column;gap:8px"></div>
    `;

    const mount = container.querySelector("#pp-mount");

    const openTool = (key) => {
      this.activeTool = key;
      container.querySelectorAll(".pp-tab-btn").forEach((b) => {
        b.style.outline = b.dataset.key === key ? "2px solid var(--accent)" : "none";
      });
      mount.innerHTML = "";

      if (key === "screenshot") this.renderScreenshot(mount, ctx, esc);
      else if (key === "clipboard") this.renderClipboard(mount, ctx, esc);
      else if (key === "translator") this.renderTranslator(mount, ctx, esc);
      else if (key === "media") this.renderMedia(mount, ctx);
      else if (key === "proxy") this.renderProxy(mount, ctx, esc);
      else if (key === "colorfont") this.renderColorFont(mount, ctx, esc);
      else if (key === "perf") this.renderPerf(mount, ctx, esc);
      else if (key === "storage") this.renderStorage(mount, ctx, esc);
      else if (key === "network") this.renderNetwork(mount, ctx, esc);
      else if (key === "formatter") this.renderFormatter(mount, ctx, esc);
    };

    container.querySelectorAll(".pp-tab-btn").forEach((btn) => {
      btn.onclick = () => openTool(btn.dataset.key);
    });

    openTool(this.activeTool);
  },

  // 1. Screenshot Capture
  renderScreenshot(container, ctx, esc) {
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
          if (dataUrl) { lastDataUrl = dataUrl; draw(); }
          else statusEl.textContent = "تصویری از تب فعلی دریافت نشد.";
        } catch (err) {
          statusEl.textContent = "خطا: " + err.message;
        }
      };

      const clearBtn = container.querySelector("#sc-clear");
      if (clearBtn) clearBtn.onclick = () => { lastDataUrl = ""; draw(); };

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
  },

  // 2. Clipboard History
  renderClipboard(container, ctx, esc) {
    let items = Array.isArray(ctx.clipboardItems) ? [...ctx.clipboardItems] : [];
    let query = "";

    const save = () => {
      if (typeof ctx.onSaveClipboard === "function") ctx.onSaveClipboard(items);
    };

    const addText = (text) => {
      const clean = String(text || "").trim();
      if (!clean) return;
      const existing = items.find((i) => i.text === clean);
      if (existing) existing.time = Date.now();
      else {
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

      container.querySelector("#cb-grab").onclick = async () => {
        try { addText(await navigator.clipboard.readText()); } catch (_) {}
      };
      container.querySelector("#cb-add").onclick = () => addText(container.querySelector("#cb-manual").value);
      container.querySelector("#cb-clear").onclick = () => { items = items.filter((i) => i.pinned); save(); draw(); };
      container.querySelector("#cb-search").oninput = (e) => { query = e.target.value; drawListOnly(); };

      drawListOnly();
    };

    draw();
  },

  // 3. Quick Translator
  renderTranslator(container, ctx) {
    const langs = [
      { code: "auto", label: "تشخیص خودکار" },
      { code: "fa", label: "فارسی" },
      { code: "en", label: "انگلیسی" },
      { code: "de", label: "آلمانی" },
      { code: "fr", label: "فرانسوی" },
      { code: "ar", label: "عربی" },
      { code: "tr", label: "ترکی" }
    ];

    container.innerHTML = `
      <div class="card">
        <div class="card-title">مترجم سریع متن و صفحه</div>
        <div class="row">
          <select id="qt-src" class="field" style="flex:1">
            ${langs.map((l) => `<option value="${l.code}" ${l.code === "auto" ? "selected" : ""}>${l.label}</option>`).join("")}
          </select>
          <button id="qt-swap" class="mini-btn" title="جابه‌جایی زبان‌ها">⇄</button>
          <select id="qt-tgt" class="field" style="flex:1">
            ${langs.filter((l) => l.code !== "auto").map((l) => `<option value="${l.code}" ${l.code === "fa" ? "selected" : ""}>${l.label}</option>`).join("")}
          </select>
        </div>
        <textarea id="qt-in" class="field" rows="3" placeholder="متن مورد نظر را بنویسید یا از صفحه بگیرید..."></textarea>
        <div class="row">
          <button id="qt-grab" class="btn" style="flex:1">متن انتخابی تب</button>
          <button id="qt-run" class="btn" style="flex:1">ترجمه سریع</button>
        </div>
        <button id="qt-page" class="btn">ترجمه کل صفحه فعلی</button>
        <textarea id="qt-out" class="field" rows="3" readonly placeholder="نتیجه ترجمه..."></textarea>
        <div class="row">
          <button id="qt-copy" class="btn" style="flex:1">کپی ترجمه</button>
          <button id="qt-open-gt" class="btn" style="flex:1">Google Translate</button>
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
        statusEl.textContent = "خواندن متن انتخابی پس از «وصل کن» فعال می‌شود.";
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
      } catch (_) {
        statusEl.textContent = "خطا در دریافت ترجمه مستقیم؛ از دکمه Google Translate استفاده کنید.";
      }
    };

    container.querySelector("#qt-page").onclick = () => {
      const u = ctx.currentUrl || "";
      if (!/^https?:\/\//i.test(u)) return;
      const gtUrl = `https://translate.google.com/translate?sl=${encodeURIComponent(srcEl.value)}&tl=${encodeURIComponent(tgtEl.value)}&u=${encodeURIComponent(u)}`;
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
  },

  // 4. Media Controller
  renderMedia(container, ctx) {
    const exec = (js) => (typeof ctx.onExecInTab === "function" ? ctx.onExecInTab(js) : Promise.resolve(null));
    let speed = 1;
    let volume = 100;
    let muted = false;

    container.innerHTML = `
      <div class="card">
        <div class="card-title">کنترل پیشرفته رسانه و ویدیو</div>
        <div class="card-sub">مدیریت سریع پخش، سرعت، صدا و حالت تصویر در تصویر (PiP)</div>
        <div class="row">
          <button id="mc-back" class="btn" style="flex:1">⏪ 10s-</button>
          <button id="mc-play" class="btn" style="flex:1">⏯ پخش/توقف</button>
          <button id="mc-fwd" class="btn" style="flex:1">10s+ ⏩</button>
        </div>
        <div class="row">
          <button id="mc-pip" class="btn" style="flex:1">🖼 Picture-in-Picture</button>
          <button id="mc-loop" class="btn">🔁 تکرار</button>
        </div>
      </div>

      <div class="card">
        <div class="card-title">سرعت پخش (<span id="mc-speed-val" style="color:var(--accent)">${speed}x</span>)</div>
        <div class="row" style="flex-wrap:wrap">
          ${[0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3].map((r) => `<button class="btn mc-spd" data-r="${r}">${r}x</button>`).join("")}
        </div>
      </div>

      <div class="card">
        <div class="row" style="justify-content:space-between">
          <div class="card-title">صدا (<span id="mc-vol-val" style="color:var(--accent)">${volume}%</span>)</div>
          <button id="mc-mute" class="mini-btn" title="بی‌صدا">🔊</button>
        </div>
        <input id="mc-vol" type="range" min="0" max="100" value="${volume}" style="width:100%" />
      </div>
    `;

    container.querySelector("#mc-back").onclick = () => exec("document.querySelectorAll('video,audio').forEach(m=>{try{m.currentTime=Math.max(0,m.currentTime-10);}catch(e){}});");
    container.querySelector("#mc-fwd").onclick = () => exec("document.querySelectorAll('video,audio').forEach(m=>{try{m.currentTime+=10;}catch(e){}});");
    container.querySelector("#mc-play").onclick = () => exec("document.querySelectorAll('video,audio').forEach(m=>{if(m.paused)m.play().catch(()=>{});else m.pause();});");
    container.querySelector("#mc-pip").onclick = () => exec("(async()=>{const v=document.querySelector('video');if(!v)return;if(document.pictureInPictureElement)await document.exitPictureInPicture();else await v.requestPictureInPicture();})().catch(()=>{});");
    container.querySelector("#mc-loop").onclick = () => exec("document.querySelectorAll('video,audio').forEach(m=>{m.loop=!m.loop;});");

    container.querySelectorAll(".mc-spd").forEach((b) => {
      b.onclick = () => {
        speed = parseFloat(b.dataset.r) || 1;
        container.querySelector("#mc-speed-val").textContent = `${speed}x`;
        exec(`document.querySelectorAll('video,audio').forEach(m=>{m.playbackRate=${speed};});`);
      };
    });

    container.querySelector("#mc-vol").oninput = (e) => {
      volume = parseInt(e.target.value, 10) || 0;
      container.querySelector("#mc-vol-val").textContent = `${volume}%`;
      exec(`document.querySelectorAll('video,audio').forEach(m=>{m.volume=${(volume / 100).toFixed(2)};});`);
    };

    container.querySelector("#mc-mute").onclick = (e) => {
      muted = !muted;
      e.target.textContent = muted ? "🔇" : "🔊";
      exec(`document.querySelectorAll('video,audio').forEach(m=>{m.muted=${muted};});`);
    };
  },

  // 5. Proxy Manager
  renderProxy(container, ctx, esc) {
    let profiles = Array.isArray(ctx.proxyProfiles) ? [...ctx.proxyProfiles] : [];
    let activeId = ctx.activeProxyId || "direct";

    const save = () => { if (typeof ctx.onSaveProxyProfiles === "function") ctx.onSaveProxyProfiles(profiles, activeId); };
    const applyProxy = (profile) => { if (typeof ctx.onApplyProxy === "function") ctx.onApplyProxy(profile); };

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
        if (!host || !port) { statusEl.textContent = "آدرس Host و پورت الزامی است."; return; }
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
        card.querySelector(".px-use").onclick = () => { activeId = p.id; save(); applyProxy(p); draw(); };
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
  },

  // 6. Color & Font Picker
  renderColorFont(container, ctx, esc) {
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
        if (typeof ctx.onExecInTab !== "function") { statusEl.textContent = "اسکن تب پس از «وصل کن» فعال می‌شود."; return; }
        statusEl.textContent = "در حال تحلیل استایل‌های صفحه...";
        try {
          const js = `
            (function(){
              const colors = new Set(), fonts = new Set();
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
            (res.colors || []).forEach((c) => { const h = this.rgbToHex(c); if (h) hexSet.add(h); });
            palette = Array.from(hexSet);
            fonts = res.fonts || [];
            draw();
          }
        } catch (err) {
          statusEl.textContent = "خطا: " + err.message;
        }
      };

      container.querySelectorAll(".cf-hex").forEach((b) => {
        b.onclick = () => { navigator.clipboard.writeText(b.dataset.hex).catch(() => {}); statusEl.textContent = `کپی شد: ${b.dataset.hex}`; };
      });
      container.querySelectorAll(".cf-font").forEach((el) => {
        el.onclick = () => { navigator.clipboard.writeText(el.dataset.font).catch(() => {}); statusEl.textContent = `فونت کپی شد: ${el.dataset.font}`; };
      });
    };

    draw();
  },

  // 7. Performance & Web Vitals Profiler
  renderPerf(container, ctx, esc) {
    let report = null;

    const formatBytes = (b) => {
      if (!b || b < 0) return "0 B";
      if (b < 1024) return b + " B";
      if (b < 1048576) return (b / 1024).toFixed(1) + " KB";
      return (b / 1048576).toFixed(2) + " MB";
    };

    const draw = () => {
      container.innerHTML = `
        <div class="card">
          <div class="card-title">پروفایلر سرعت و تحلیل منابع صفحه</div>
          <div class="card-sub">اندازه‌گیری TTFB، DOM Ready، حجم منابع و کندترین درخواست‌ها</div>
          <button id="pf-run" class="btn">اجرای تحلیل روی تب فعلی</button>
          <div id="pf-status" class="card-sub"></div>
        </div>
        ${report ? `
          <div class="card">
            <div class="card-title" style="color:var(--accent)">زمان‌بندی بارگذاری</div>
            <div class="card-sub" dir="ltr" style="white-space:normal;line-height:1.9">
              TTFB: <strong>${report.ttfb} ms</strong> • FCP: <strong>${report.fcp} ms</strong><br>
              DOM Ready: <strong>${report.domReady} ms</strong> • Load: <strong>${report.load} ms</strong><br>
              DOM Nodes: <strong>${report.domNodes}</strong> • Resources: <strong>${report.totalResources}</strong> (${formatBytes(report.totalBytes)})
            </div>
          </div>
          <div class="card">
            <div class="card-title">تفکیک منابع بر اساس نوع</div>
            ${Object.entries(report.byType).map(([type, info]) => `
              <div class="row" style="justify-content:space-between;font-size:11px;padding:2px 0">
                <span dir="ltr" style="color:var(--accent)">${esc(type)}</span>
                <span dir="ltr">${info.count} files • ${formatBytes(info.bytes)}</span>
              </div>
            `).join("")}
          </div>
          <div class="card">
            <div class="card-title">کندترین درخواست‌ها (Top 6)</div>
            ${report.slowest.map((r) => `
              <div style="margin-top:4px;padding:5px;border-radius:6px;background:rgba(255,255,255,0.04)">
                <div class="row" style="justify-content:space-between;font-size:11px">
                  <strong style="color:${r.ms > 500 ? "#ff5252" : "#00e676"}">${r.ms} ms</strong>
                  <span class="card-sub" dir="ltr">${esc(r.type)} • ${formatBytes(r.bytes)}</span>
                </div>
                <div class="card-sub" dir="ltr" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(r.name)}</div>
              </div>
            `).join("")}
          </div>
        ` : ""}
      `;

      const statusEl = container.querySelector("#pf-status");
      container.querySelector("#pf-run").onclick = async () => {
        if (typeof ctx.onExecInTab !== "function") { statusEl.textContent = "تحلیل تب پس از «وصل کن» فعال می‌شود."; return; }
        statusEl.textContent = "در حال جمع‌آوری متریک‌ها...";
        try {
          const js = `
            (function(){
              const nav = performance.getEntriesByType('navigation')[0] || {};
              const paints = performance.getEntriesByType('paint') || [];
              const fcpEntry = paints.find(p => p.name === 'first-contentful-paint');
              const res = performance.getEntriesByType('resource') || [];
              const byType = {};
              let totalBytes = 0;
              const list = res.map(r => {
                const t = r.initiatorType || 'other';
                const bytes = r.transferSize || r.encodedBodySize || 0;
                totalBytes += bytes;
                if (!byType[t]) byType[t] = { count: 0, bytes: 0 };
                byType[t].count++;
                byType[t].bytes += bytes;
                return { name: r.name, type: t, ms: Math.round(r.duration || 0), bytes };
              });
              list.sort((a, b) => b.ms - a.ms);
              return {
                ttfb: Math.round(nav.responseStart || 0),
                fcp: Math.round(fcpEntry ? fcpEntry.startTime : 0),
                domReady: Math.round(nav.domContentLoadedEventEnd || 0),
                load: Math.round(nav.loadEventEnd || 0),
                domNodes: document.querySelectorAll('*').length,
                totalResources: res.length,
                totalBytes,
                byType,
                slowest: list.slice(0, 6)
              };
            })();
          `;
          report = await ctx.onExecInTab(js);
          draw();
        } catch (err) {
          statusEl.textContent = "خطا: " + err.message;
        }
      };
    };

    draw();
  },

  // 8. Storage Inspector (localStorage & sessionStorage)
  renderStorage(container, ctx, esc) {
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
        if (typeof ctx.onExecInTab !== "function") { statusEl.textContent = "پس از «وصل کن» فعال می‌شود."; return; }
        try {
          const js = `(function(){const s=window[${JSON.stringify(storeType)}];const out=[];for(let i=0;i<s.length;i++){const k=s.key(i);out.push({key:k,val:String(s.getItem(k)||'')});}return out;})();`;
          entries = (await exec(js)) || [];
          draw();
        } catch (err) { statusEl.textContent = "خطا: " + err.message; }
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
  },

  // 9. Network Logger (fetch / XHR hook inside tab)
  renderNetwork(container, ctx, esc) {
    let logs = [];
    let filterText = "";

    const draw = () => {
      const list = logs.filter((l) => !filterText || l.url.toLowerCase().includes(filterText.toLowerCase()) || l.method.toLowerCase().includes(filterText.toLowerCase()));

      container.innerHTML = `
        <div class="card">
          <div class="card-title">لاگر شبکه (Fetch / XHR Sniffer)</div>
          <div class="card-sub">تزریق شنودگر سبک در تب فعلی و دریافت لیست درخواست‌ها</div>
          <div class="row">
            <button id="nw-hook" class="btn" style="flex:1">شروع شنود</button>
            <button id="nw-pull" class="btn" style="flex:1">بروزرسانی لاگ</button>
            <button id="nw-copy" class="btn">JSON</button>
          </div>
          <div class="row">
            <input id="nw-filter" class="field" dir="ltr" value="${esc(filterText)}" placeholder="Filter URL / Method..." />
            <button id="nw-clear" class="btn" style="border-color:#ff5252;color:#ff5252">پاک</button>
          </div>
          <div id="nw-status" class="card-sub"></div>
        </div>
        <div id="nw-list" style="display:flex;flex-direction:column;gap:5px;max-height:270px;overflow-y:auto">
          ${list.length ? list.map((l) => `
            <div class="card" style="padding:6px">
              <div class="row" style="justify-content:space-between;font-size:11px">
                <span dir="ltr"><strong style="color:var(--accent)">${esc(l.method)}</strong> • ${esc(l.kind)}</span>
                <span dir="ltr" style="color:${l.status >= 400 || l.status === 0 ? "#ff5252" : "#00e676"}">${l.status || "ERR"} • ${l.ms}ms</span>
              </div>
              <div class="card-sub" dir="ltr" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(l.url)}</div>
            </div>
          `).join("") : `<div class="card"><div class="card-sub">ابتدا «شروع شنود» را بزنید و سپس روی تب کار کنید.</div></div>`}
        </div>
      `;

      const statusEl = container.querySelector("#nw-status");
      container.querySelector("#nw-filter").oninput = (e) => { filterText = e.target.value; draw(); };

      container.querySelector("#nw-hook").onclick = async () => {
        if (typeof ctx.onExecInTab !== "function") { statusEl.textContent = "پس از «وصل کن» فعال می‌شود."; return; }
        const hookJs = `
          (function(){
            if (window.__aliNetHooked) return 'already';
            window.__aliNetHooked = true;
            window.__aliNetLogs = [];
            const push = (item) => { window.__aliNetLogs.unshift(item); if (window.__aliNetLogs.length > 120) window.__aliNetLogs.pop(); };
            const origFetch = window.fetch;
            window.fetch = async function(...args){
              const t0 = performance.now();
              const req = args[0];
              const opt = args[1] || {};
              const url = typeof req === 'string' ? req : (req && req.url) || '';
              const method = (opt.method || (req && req.method) || 'GET').toUpperCase();
              try {
                const res = await origFetch.apply(this, args);
                push({ kind: 'fetch', method, url, status: res.status, ms: Math.round(performance.now() - t0) });
                return res;
              } catch (e) {
                push({ kind: 'fetch', method, url, status: 0, ms: Math.round(performance.now() - t0) });
                throw e;
              }
            };
            const origOpen = XMLHttpRequest.prototype.open;
            const origSend = XMLHttpRequest.prototype.send;
            XMLHttpRequest.prototype.open = function(method, url){
              this.__aliMeta = { method: String(method || 'GET').toUpperCase(), url: String(url || '') };
              return origOpen.apply(this, arguments);
            };
            XMLHttpRequest.prototype.send = function(){
              const t0 = performance.now();
              this.addEventListener('loadend', () => {
                if (this.__aliMeta) push({ kind: 'xhr', method: this.__aliMeta.method, url: this.__aliMeta.url, status: this.status, ms: Math.round(performance.now() - t0) });
              });
              return origSend.apply(this, arguments);
            };
            return 'ok';
          })();
        `;
        try {
          const r = await ctx.onExecInTab(hookJs);
          statusEl.textContent = r === "already" ? "شنودگر از قبل فعال است." : "شنودگر شبکه فعال شد.";
        } catch (err) { statusEl.textContent = "خطا: " + err.message; }
      };

      container.querySelector("#nw-pull").onclick = async () => {
        if (typeof ctx.onExecInTab !== "function") return;
        logs = (await ctx.onExecInTab("window.__aliNetLogs || []")) || [];
        draw();
      };

      container.querySelector("#nw-clear").onclick = async () => {
        logs = [];
        if (typeof ctx.onExecInTab === "function") await ctx.onExecInTab("if(window.__aliNetLogs)window.__aliNetLogs=[];");
        draw();
      };

      container.querySelector("#nw-copy").onclick = () => {
        navigator.clipboard.writeText(JSON.stringify(logs, null, 2)).catch(() => {});
        statusEl.textContent = "گزارش شبکه کپی شد.";
      };
    };

    draw();
  },

  // 10. JSON / CSV Formatter & Schema Inspector
  renderFormatter(container, _ctx, esc) {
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

    const buildSchema = (val) => {
      if (val === null) return "null";
      if (Array.isArray(val)) return val.length ? [buildSchema(val[0])] : [];
      if (typeof val === "object") {
        const o = {};
        Object.keys(val).forEach((k) => { o[k] = buildSchema(val[k]); });
        return o;
      }
      return typeof val;
    };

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
      try { outEl.value = JSON.stringify(buildSchema(JSON.parse(inEl.value)), null, 2); statusEl.textContent = "ساختار Schema استخراج شد."; }
      catch (e) { statusEl.textContent = "خطا: " + e.message; }
    };

    container.querySelector("#fm-copy").onclick = () => {
      if (outEl.value) { navigator.clipboard.writeText(outEl.value).catch(() => {}); statusEl.textContent = "کپی شد."; }
    };
  }
};
