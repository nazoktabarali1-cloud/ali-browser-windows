window.AliModJwtCryptoLab = {
  b64UrlDecode(str) {
    const padded = str.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(str.length / 4) * 4, "=");
    return decodeURIComponent(escape(atob(padded)));
  },

  b64UrlEncode(buf) {
    const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  },

  async hmacSha256(message, secret) {
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey(
      "raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
    );
    const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
    return this.b64UrlEncode(sig);
  },

  async deriveAesKey(passphrase, salt) {
    const enc = new TextEncoder();
    const baseKey = await crypto.subtle.importKey(
      "raw", enc.encode(passphrase), "PBKDF2", false, ["deriveKey"]
    );
    return crypto.subtle.deriveKey(
      { name: "PBKDF2", salt, iterations: 100000, hash: "SHA-256" },
      baseKey,
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"]
    );
  },

  async aesEncrypt(plainText, passphrase) {
    const enc = new TextEncoder();
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await this.deriveAesKey(passphrase, salt);
    const cipher = new Uint8Array(
      await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(plainText))
    );
    const packed = new Uint8Array(salt.length + iv.length + cipher.length);
    packed.set(salt, 0);
    packed.set(iv, salt.length);
    packed.set(cipher, salt.length + iv.length);
    return this.b64UrlEncode(packed);
  },

  async aesDecrypt(b64Packed, passphrase) {
    const padded = b64Packed.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(b64Packed.length / 4) * 4, "=");
    const bin = atob(padded);
    const packed = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) packed[i] = bin.charCodeAt(i);
    const salt = packed.slice(0, 16);
    const iv = packed.slice(16, 28);
    const cipher = packed.slice(28);
    const key = await this.deriveAesKey(passphrase, salt);
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, cipher);
    return new TextDecoder().decode(plain);
  },

  render(container, ctx = {}) {
    const esc = ctx.escapeHtml || ((s) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])));
    container.innerHTML = `
      <div class="card">
        <div class="card-title">رمزگشا و اعتبارسنج JWT</div>
        <textarea id="jwt-in" class="field" rows="3" dir="ltr" placeholder="eyJhbGciOiJIUzI1NiIs..."></textarea>
        <input id="jwt-sec" class="field" dir="ltr" placeholder="HS256 Secret (اختیاری برای بررسی امضا)" />
        <button id="jwt-decode" class="btn">تحلیل توکن</button>
        <div id="jwt-out" class="card-sub" dir="ltr" style="white-space:pre-wrap;font-family:monospace;max-height:180px;overflow:auto"></div>
      </div>

      <div class="card">
        <div class="card-title">رمزنگاری AES-GCM 256-bit (آفلاین)</div>
        <textarea id="aes-txt" class="field" rows="2" dir="ltr" placeholder="متن ساده یا رشته رمزنگاری‌شده..."></textarea>
        <input id="aes-pass" class="field" dir="ltr" type="password" placeholder="کلید عبور (Passphrase)" />
        <div class="row">
          <button id="aes-enc" class="btn" style="flex:1">Encrypt</button>
          <button id="aes-dec" class="btn" style="flex:1">Decrypt</button>
        </div>
        <textarea id="aes-out" class="field" rows="3" dir="ltr" readonly placeholder="خروجی..."></textarea>
      </div>
    `;

    container.querySelector("#jwt-decode").onclick = async () => {
      const out = container.querySelector("#jwt-out");
      const raw = container.querySelector("#jwt-in").value.trim();
      const secret = container.querySelector("#jwt-sec").value;
      const parts = raw.split(".");
      if (parts.length !== 3) {
        out.textContent = "خطا: ساختار JWT باید شامل ۳ بخش با نقطه باشد.";
        return;
      }
      try {
        const header = JSON.parse(this.b64UrlDecode(parts[0]));
        const payload = JSON.parse(this.b64UrlDecode(parts[1]));
        let sigStatus = "بررسی نشد (Secret وارد نشده)";
        if (secret && header.alg === "HS256") {
          const expected = await this.hmacSha256(`${parts[0]}.${parts[1]}`, secret);
          sigStatus = expected === parts[2] ? "✓ امضا معتبر است (Valid HS256)" : "✕ امضا نامعتبر است";
        }
        let expInfo = "";
        if (payload.exp) {
          const d = new Date(payload.exp * 1000);
          const expired = Date.now() > d.getTime();
          expInfo = `\nEXP: ${d.toISOString()} (${expired ? "منقضی‌شده" : "معتبر"})`;
        }
        out.innerHTML = `<strong style="color:var(--accent)">${esc(sigStatus)}</strong>${esc(expInfo)}\n\nHEADER:\n${esc(JSON.stringify(header, null, 2))}\n\nPAYLOAD:\n${esc(JSON.stringify(payload, null, 2))}`;
      } catch (e) {
        out.textContent = "خطا در رمزگشایی: " + e.message;
      }
    };

    container.querySelector("#aes-enc").onclick = async () => {
      const txt = container.querySelector("#aes-txt").value;
      const pass = container.querySelector("#aes-pass").value;
      const out = container.querySelector("#aes-out");
      if (!txt || !pass) { out.value = "متن و کلید عبور الزامی است."; return; }
      try { out.value = await this.aesEncrypt(txt, pass); } catch (e) { out.value = "Error: " + e.message; }
    };

    container.querySelector("#aes-dec").onclick = async () => {
      const txt = container.querySelector("#aes-txt").value.trim();
      const pass = container.querySelector("#aes-pass").value;
      const out = container.querySelector("#aes-out");
      if (!txt || !pass) { out.value = "متن رمزنگاری‌شده و کلید عبور الزامی است."; return; }
      try { out.value = await this.aesDecrypt(txt, pass); } catch (_) { out.value = "رمزگشایی ناموفق بود (کلید اشتباه یا داده خراب)."; }
    };
  }
};
