window.AliTools = {
  cleanUrl(raw) {
    try {
      const u = new URL(raw);
      const prefixes = ["utm_", "mc_", "ga_", "_hs", "oly_"];
      const exact = new Set(["fbclid", "gclid", "gclsrc", "dclid", "msclkid", "yclid", "twclid", "igshid", "igsh", "si", "ref", "ref_src"]);
      for (const key of [...u.searchParams.keys()]) {
        const lower = key.toLowerCase();
        if (exact.has(lower) || prefixes.some((p) => lower.startsWith(p))) {
          u.searchParams.delete(key);
        }
      }
      return u.toString();
    } catch (_) {
      return raw;
    }
  },

  extractHost(raw) {
    try {
      const withScheme = /^https?:\/\//i.test(raw) ? raw : "https://" + raw;
      return new URL(withScheme).hostname.toLowerCase().replace(/^www\./, "");
    } catch (_) {
      return "";
    }
  },

  parsePasswordsCsv(csvText) {
    const lines = String(csvText || "").split(/\r?\n/).filter((l) => l.trim());
    if (!lines.length) return [];
    const splitCsv = (line) => {
      const out = [];
      let cur = "";
      let q = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          if (q && line[i + 1] === '"') { cur += '"'; i++; }
          else q = !q;
        } else if (ch === "," && !q) {
          out.push(cur);
          cur = "";
        } else cur += ch;
      }
      out.push(cur);
      return out;
    };
    const header = splitCsv(lines[0]).map((h) => h.trim().replace(/^\uFEFF/, "").toLowerCase());
    const urlIdx = header.findIndex((h) => ["url", "origin", "website", "site", "login_uri"].includes(h));
    const userIdx = header.findIndex((h) => ["username", "user", "login", "email", "login_username"].includes(h));
    const passIdx = header.findIndex((h) => ["password", "pass", "login_password"].includes(h));
    const start = passIdx >= 0 ? 1 : 0;
    const entries = [];
    for (let i = start; i < lines.length; i++) {
      const cols = splitCsv(lines[i]);
      const site = (urlIdx >= 0 ? cols[urlIdx] : cols[1] || cols[0] || "").trim();
      const user = (userIdx >= 0 ? cols[userIdx] : cols[2] || "").trim();
      const pass = passIdx >= 0 ? cols[passIdx] : cols[3] || "";
      if (site && pass) entries.push({ id: Date.now() + i, site, user, pass });
    }
    return entries;
  },

  async sha256(text) {
    const buf = new TextEncoder().encode(text);
    const hash = await crypto.subtle.digest("SHA-256", buf);
    return Array.from(new Uint8Array(hash)).map((b) => b.toString(16).padStart(2, "0")).join("");
  },

  parseRssXml(xmlText) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(xmlText, "text/xml");
    const items = Array.from(doc.querySelectorAll("item, entry")).slice(0, 25);
    return items.map((el) => {
      const title = el.querySelector("title")?.textContent?.trim() || "Untitled";
      const linkEl = el.querySelector("link");
      const link = linkEl?.getAttribute("href") || linkEl?.textContent?.trim() || "";
      const summary = (el.querySelector("description, summary")?.textContent || "")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 140);
      return { title, link, summary };
    }).filter((x) => x.link);
  },

  renderAdvancedTools(body, ctx) {
    const accents = ["#00E5FF", "#2979FF", "#00E676", "#FFB300", "#FF5252"];
    body.innerHTML = `
      <div class="card">
        <div class="card-title">رنگ تاکیدی تم (Accent)</div>
        <div class="row">
          ${accents.map((c) => `<button class="accent-dot" data-color="${c}" style="background:${c}"></button>`).join("")}
        </div>
      </div>

      <div class="card">
        <div class="card-title">کنترل سرعت ویدیوی تب فعلی</div>
        <div class="row">
          ${[1, 1.25, 1.5, 2].map((s) => `<button class="btn speed-btn" data-speed="${s}">${s}x</button>`).join("")}
        </div>
      </div>

      <div class="card">
        <div class="card-title">استخراج لینک‌های رسانه صفحه</div>
        <button id="media-scan-btn" class="btn">اسکن ویدیو و صوت تب فعلی</button>
        <div id="media-scan-out" class="card-sub" dir="ltr" style="white-space:normal;max-height:110px;overflow:auto"></div>
      </div>

      <div class="card">
        <div class="card-title">تولید رمز عبور قوی</div>
        <div class="row">
          <input id="gen-out" class="field" dir="ltr" readonly />
          <button id="gen-btn" class="btn">ساخت</button>
        </div>
      </div>

      <div class="card">
        <div class="card-title">تست IP عمومی و پینگ</div>
        <div class="row">
          <input id="net-url" class="field" dir="ltr" value="https://www.google.com" />
          <button id="net-btn" class="btn">تست</button>
        </div>
        <div id="net-out" class="card-sub" dir="ltr" style="white-space:normal"></div>
      </div>

      <div class="card">
        <div class="card-title">ممیزی امنیتی TLS و هدرها</div>
        <div class="row">
          <input id="tls-url" class="field" dir="ltr" value="${ctx.escapeHtml(ctx.currentUrl || "https://github.com")}" />
          <button id="tls-btn" class="btn">اسکن</button>
        </div>
        <div id="tls-out" class="card-sub" dir="ltr" style="white-space:normal"></div>
      </div>

      <div class="card">
        <div class="card-title">استعلام رکورد DNS</div>
        <div class="row">
          <input id="dns-domain" class="field" dir="ltr" value="${ctx.escapeHtml(this.extractHost(ctx.currentUrl) || "github.com")}" />
          <select id="dns-type" class="field" style="width:82px">
            <option>A</option><option>AAAA</option><option>MX</option><option>TXT</option><option>CNAME</option><option>NS</option>
          </select>
          <button id="dns-btn" class="btn">اجرا</button>
        </div>
        <div id="dns-out" class="card-sub" dir="ltr" style="white-space:pre-wrap"></div>
      </div>

      <div class="card">
        <div class="card-title">آزمایشگاه HTTP / API</div>
        <div class="row">
          <select id="http-method" class="field" style="width:84px">
            <option>GET</option><option>POST</option><option>PUT</option><option>DELETE</option>
          </select>
          <input id="http-url" class="field" dir="ltr" value="${ctx.escapeHtml(ctx.currentUrl || "https://httpbin.org/get")}" />
        </div>
        <textarea id="http-body" class="field" rows="2" dir="ltr" placeholder="JSON body (optional)"></textarea>
        <button id="http-send" class="btn">ارسال درخواست</button>
        <div id="http-out" class="card-sub" dir="ltr" style="white-space:pre-wrap;max-height:130px;overflow:auto"></div>
      </div>

      <div class="card">
        <div class="card-title">آزمایشگاه Regex زنده</div>
        <input id="rx-pat" class="field" dir="ltr" value="https?://[^\\s]+" placeholder="Pattern" />
        <textarea id="rx-txt" class="field" rows="2" dir="ltr" placeholder="Sample text">Visit https://github.com</textarea>
        <button id="rx-btn" class="btn">بررسی</button>
        <div id="rx-out" class="card-sub" dir="ltr" style="white-space:pre-wrap"></div>
      </div>

      <div class="card">
        <div class="card-title">جعبه ابزار برنامه‌نویس</div>
        <textarea id="dev-in" class="field" rows="2" dir="ltr" placeholder="Input text / JSON / URL"></textarea>
        <div class="row" style="flex-wrap:wrap">
          <button id="dev-b64e" class="btn">B64+</button>
          <button id="dev-b64d" class="btn">B64-</button>
          <button id="dev-url" class="btn">URL+</button>
          <button id="dev-sha" class="btn">SHA256</button>
          <button id="dev-json" class="btn">JSON</button>
        </div>
        <textarea id="dev-out" class="field" rows="2" dir="ltr" readonly></textarea>
      </div>

      <div class="card">
        <div class="card-title">مبدل سریع داده (MB ↔ GB)</div>
        <div class="row">
          <input id="uc-val" class="field" dir="ltr" type="number" value="1024" />
          <button id="uc-mb" class="btn">MB→GB</button>
          <button id="uc-gb" class="btn">GB→MB</button>
        </div>
        <div id="uc-out" class="card-sub" dir="ltr"></div>
      </div>

      <div class="card">
        <div class="card-title">تایمر تمرکز (Pomodoro 25:00)</div>
        <div class="row" style="justify-content:space-between">
          <strong id="pomo-time" style="color:var(--accent);font-size:18px">25:00</strong>
          <div class="row">
            <button id="pomo-start" class="btn">شروع/توقف</button>
            <button id="pomo-reset" class="btn">ریست</button>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-title">بکاپ و بازیابی کامل (JSON)</div>
        <div class="row">
          <button id="btn-export-json" class="btn" style="flex:1">Export</button>
          <button id="btn-import-json" class="btn" style="flex:1">Import</button>
        </div>
      </div>
    `;

    body.querySelectorAll(".accent-dot").forEach((b) => {
      b.onclick = () => ctx.onAccentChange(b.dataset.color);
    });

    body.querySelectorAll(".speed-btn").forEach((b) => {
      b.onclick = () => ctx.onSetVideoSpeed(parseFloat(b.dataset.speed));
    });

    body.querySelector("#media-scan-btn").onclick = async () => {
      const out = body.querySelector("#media-scan-out");
      out.textContent = "Scanning...";
      const list = await ctx.onScanMedia();
      if (!list?.length) {
        out.textContent = "No direct media URLs found.";
      } else {
        out.innerHTML = list.map((u) => `<a href="#" style="color:var(--accent);display:block" data-u="${ctx.escapeHtml(u)}">${ctx.escapeHtml(u.slice(0, 60))}</a>`).join("");
        out.querySelectorAll("a").forEach((a) => {
          a.onclick = (e) => { e.preventDefault(); ctx.onOpenUrl(a.dataset.u); };
        });
      }
    };

    body.querySelector("#gen-btn").onclick = () => {
      const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*()-_=+";
      let out = "";
      const arr = new Uint32Array(20);
      crypto.getRandomValues(arr);
      for (let i = 0; i < arr.length; i++) out += chars[arr[i] % chars.length];
      body.querySelector("#gen-out").value = out;
    };

    body.querySelector("#net-btn").onclick = async () => {
      const out = body.querySelector("#net-out");
      out.textContent = "Probing...";
      try {
        const res = await window.aliAPI.netProbe(body.querySelector("#net-url").value.trim());
        out.textContent = `IP: ${res.ip} • HTTP ${res.status} (${res.latencyMs}ms)`;
      } catch (e) {
        out.textContent = "Error: " + e.message;
      }
    };

    body.querySelector("#tls-btn").onclick = async () => {
      const out = body.querySelector("#tls-out");
      out.textContent = "Scanning...";
      try {
        const res = await window.aliAPI.tlsAudit(body.querySelector("#tls-url").value.trim());
        out.innerHTML = `<strong style="color:#00e676">Grade ${res.grade} (${res.score}/100)</strong> • ${res.protocol}<br>Issuer: ${ctx.escapeHtml(res.issuer)}<br>` +
          res.checks.map((c) => `${c.ok ? "✓" : "✕"} ${ctx.escapeHtml(c.title)}`).join(" • ");
      } catch (err) {
        out.textContent = "Error: " + err.message;
      }
    };

    body.querySelector("#dns-btn").onclick = async () => {
      const out = body.querySelector("#dns-out");
      out.textContent = "Resolving...";
      try {
        const res = await window.aliAPI.dnsLookup(
          body.querySelector("#dns-domain").value.trim(),
          body.querySelector("#dns-type").value
        );
        out.textContent = res.records.map((r) => typeof r === "object" ? JSON.stringify(r) : String(r)).join("\n");
      } catch (err) {
        out.textContent = "Error: " + err.message;
      }
    };

    body.querySelector("#http-send").onclick = async () => {
      const out = body.querySelector("#http-out");
      out.textContent = "Sending...";
      try {
        const res = await window.aliAPI.httpLab({
          method: body.querySelector("#http-method").value,
          url: body.querySelector("#http-url").value.trim(),
          body: body.querySelector("#http-body").value
        });
        out.textContent = `HTTP ${res.status} (${res.latencyMs}ms)\n${res.body.slice(0, 1200)}`;
      } catch (err) {
        out.textContent = "Error: " + err.message;
      }
    };

    body.querySelector("#rx-btn").onclick = () => {
      const out = body.querySelector("#rx-out");
      try {
        const re = new RegExp(body.querySelector("#rx-pat").value, "gi");
        const m = body.querySelector("#rx-txt").value.match(re) || [];
        out.textContent = `Matches (${m.length}):\n` + m.join("\n");
      } catch (e) {
        out.textContent = "Error: " + e.message;
      }
    };

    const devIn = () => body.querySelector("#dev-in").value;
    const setDevOut = (v) => { body.querySelector("#dev-out").value = v; };
    body.querySelector("#dev-b64e").onclick = () => { try { setDevOut(btoa(unescape(encodeURIComponent(devIn())))); } catch (e) { setDevOut(e.message); } };
    body.querySelector("#dev-b64d").onclick = () => { try { setDevOut(decodeURIComponent(escape(atob(devIn().trim())))); } catch (e) { setDevOut(e.message); } };
    body.querySelector("#dev-url").onclick = () => setDevOut(encodeURIComponent(devIn()));
    body.querySelector("#dev-sha").onclick = async () => setDevOut(await this.sha256(devIn()));
    body.querySelector("#dev-json").onclick = () => { try { setDevOut(JSON.stringify(JSON.parse(devIn()), null, 2)); } catch (e) { setDevOut(e.message); } };

    body.querySelector("#uc-mb").onclick = () => {
      const v = parseFloat(body.querySelector("#uc-val").value) || 0;
      body.querySelector("#uc-out").textContent = `${v} MB = ${(v / 1024).toFixed(3)} GB`;
    };
    body.querySelector("#uc-gb").onclick = () => {
      const v = parseFloat(body.querySelector("#uc-val").value) || 0;
      body.querySelector("#uc-out").textContent = `${v} GB = ${(v * 1024).toFixed(1)} MB`;
    };

    let secs = 25 * 60;
    let timerId = null;
    const renderPomo = () => {
      const el = body.querySelector("#pomo-time");
      if (el) el.textContent = `${String(Math.floor(secs / 60)).padStart(2, "0")}:${String(secs % 60).padStart(2, "0")}`;
    };
    body.querySelector("#pomo-start").onclick = () => {
      if (timerId) { clearInterval(timerId); timerId = null; return; }
      timerId = setInterval(() => {
        if (secs > 0) { secs--; renderPomo(); }
        else { clearInterval(timerId); timerId = null; }
      }, 1000);
    };
    body.querySelector("#pomo-reset").onclick = () => {
      if (timerId) { clearInterval(timerId); timerId = null; }
      secs = 25 * 60;
      renderPomo();
    };

    body.querySelector("#btn-export-json").onclick = () => window.aliAPI.exportBackup();
    body.querySelector("#btn-import-json").onclick = async () => {
      const res = await window.aliAPI.importBackup();
      if (res.ok && res.data) ctx.onStoreReplaced(res.data);
    };
  }
};
