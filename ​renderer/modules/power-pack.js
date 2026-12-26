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
      { key: "colorfont", label: "رنگ و فونت" }
    ];

    container.innerHTML = `
      <div class="card" style="gap:8px">
        <div class="card-title">پکیج ابزارهای کاربردی (۶ در ۱)</div>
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
      container.querySelector("#cb-add").onclick = () => {
        addText(container.querySelector("#cb-manual").value);
      };
      container.querySelector("#cb-clear").onclick = () => {
        items = items.filter((i) => i.pinned);
        save();
        draw();
      };
      container.querySelector("#cb-search").oninput = (e) => {
        query = e.target.value;
        drawListOnly();
      };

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
    const exec = (js) => {
      if (typeof ctx.onExecInTab === "function") return ctx.onExecInTab(js);
      return Promise.resolve(null);
    };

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

    container.querySelector("#mc-back").onclick = () => {
      exec("document.querySelectorAll('video,audio').forEach(m=>{try{m.currentTime=Math.max(0,m.currentTime-10);}catch(e){}});");
    };
    container.querySelector("#mc-fwd").onclick = () => {
      exec("document.querySelectorAll('video,audio').forEach(m=>{try{m.currentTime+=10;}catch(e){}});");
    };
    container.querySelector("#mc-play").onclick = () => {
      exec("document.querySelectorAll('video,audio').forEach(m=>{if(m.paused)m.play().catch(()=>{});else m.pause();});");
    };
    container.querySelector("#mc-pip").onclick = () => {
      exec("(async()=>{const v=document.querySelector('video');if(!v)return;if(document.pictureInPictureElement)await document.exitPictureInPicture();else await v.requestPictureInPicture();})().catch(()=>{});");
    };
    container.querySelector("#mc-loop").onclick = () => {
      exec("document.querySelectorAll('video,audio').forEach(m=>{m.loop=!m.loop;});");
    };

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

    const save = () => {
      if (typeof ctx.onSaveProxyProfiles === "function") ctx.onSaveProxyProfiles(profiles, activeId);
    };

    const applyProxy = (profile) => {
      if (typeof ctx.onApplyProxy === "function") ctx.onApplyProxy(profile);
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
        if (typeof ctx.onExecInTab !== "function") {
          statusEl.textContent = "اسکن تب پس از «وصل کن» فعال می‌شود.";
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
