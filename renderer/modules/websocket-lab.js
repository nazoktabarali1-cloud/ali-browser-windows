window.AliModWebSocketLab = {
  render(container, ctx = {}) {
    const esc = ctx.escapeHtml || ((s) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])));
    let socket = null;
    const logs = [];

    container.innerHTML = `
      <div class="card">
        <div class="card-title">کلاینت زنده‌ی WebSocket</div>
        <input id="ws-url" class="field" dir="ltr" value="wss://echo.websocket.events" placeholder="wss://..." />
        <div class="row">
          <button id="ws-toggle" class="btn" style="flex:1">اتصال</button>
          <button id="ws-clear" class="btn">پاک کردن لاگ</button>
        </div>
        <textarea id="ws-payload" class="field" rows="2" dir="ltr" placeholder='{"ping": true}'>{"ping": true}</textarea>
        <button id="ws-send" class="btn" disabled>ارسال پیام</button>
      </div>
      <div id="ws-logs" style="display:flex;flex-direction:column;gap:6px;max-height:260px;overflow-y:auto"></div>
    `;

    const urlEl = container.querySelector("#ws-url");
    const toggleBtn = container.querySelector("#ws-toggle");
    const sendBtn = container.querySelector("#ws-send");
    const payloadEl = container.querySelector("#ws-payload");
    const logsEl = container.querySelector("#ws-logs");

    const addLog = (dir, msg) => {
      const time = new Date().toLocaleTimeString("en-GB", { hour12: false });
      logs.unshift({ dir, msg, time });
      if (logs.length > 150) logs.pop();
      const color = dir === "RECV" ? "#00E676" : dir === "ERR" ? "#FF5252" : dir === "SYS" ? "#FFB300" : "var(--accent)";
      logsEl.innerHTML = logs.map((l) => `
        <div class="card" style="padding:7px">
          <div class="row" style="justify-content:space-between;font-size:10px">
            <strong style="color:${color}">${l.dir}</strong>
            <span class="card-sub">${l.time}</span>
          </div>
          <div dir="ltr" style="font-family:monospace;font-size:11px;word-break:break-all">${esc(l.msg)}</div>
        </div>
      `).join("");
    };

    const disconnect = () => {
      if (socket) {
        try { socket.close(1000, "User closed"); } catch (_) {}
        socket = null;
      }
      toggleBtn.textContent = "اتصال";
      sendBtn.disabled = true;
    };

    toggleBtn.onclick = () => {
      if (socket) { disconnect(); return; }
      const url = urlEl.value.trim();
      if (!/^wss?:\/\//i.test(url)) {
        addLog("ERR", "آدرس باید با ws:// یا wss:// شروع شود.");
        return;
      }
      addLog("SYS", "در حال اتصال به " + url);
      toggleBtn.textContent = "در حال اتصال...";
      try {
        socket = new WebSocket(url);
        socket.onopen = () => {
          toggleBtn.textContent = "قطع اتصال";
          sendBtn.disabled = false;
          addLog("SYS", "اتصال برقرار شد.");
        };
        socket.onmessage = (e) => addLog("RECV", String(e.data));
        socket.onerror = () => addLog("ERR", "خطا در اتصال WebSocket.");
        socket.onclose = (e) => {
          addLog("SYS", `اتصال بسته شد (${e.code}).`);
          socket = null;
          toggleBtn.textContent = "اتصال";
          sendBtn.disabled = true;
        };
      } catch (err) {
        addLog("ERR", err.message);
        disconnect();
      }
    };

    sendBtn.onclick = () => {
      if (!socket || socket.readyState !== WebSocket.OPEN) return;
      const msg = payloadEl.value;
      socket.send(msg);
      addLog("SENT", msg);
    };

    container.querySelector("#ws-clear").onclick = () => {
      logs.length = 0;
      logsEl.innerHTML = "";
    };

    return { destroy: disconnect };
  }
};
