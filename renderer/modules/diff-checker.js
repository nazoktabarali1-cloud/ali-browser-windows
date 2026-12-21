window.AliModDiffChecker = {
  computeDiff(textA, textB) {
    const a = String(textA || "").split(/\r?\n/);
    const b = String(textB || "").split(/\r?\n/);
    const m = a.length;
    const n = b.length;

    const dp = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));
    for (let i = m - 1; i >= 0; i--) {
      for (let j = n - 1; j >= 0; j--) {
        if (a[i] === b[j]) dp[i][j] = dp[i + 1][j + 1] + 1;
        else dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }

    const result = [];
    let i = 0, j = 0;
    while (i < m && j < n) {
      if (a[i] === b[j]) {
        result.push({ type: "same", text: a[i], lineA: i + 1, lineB: j + 1 });
        i++; j++;
      } else if (dp[i + 1][j] >= dp[i][j + 1]) {
        result.push({ type: "del", text: a[i], lineA: i + 1, lineB: null });
        i++;
      } else {
        result.push({ type: "add", text: b[j], lineA: null, lineB: j + 1 });
        j++;
      }
    }
    while (i < m) { result.push({ type: "del", text: a[i], lineA: i + 1, lineB: null }); i++; }
    while (j < n) { result.push({ type: "add", text: b[j], lineA: null, lineB: j + 1 }); j++; }
    return result;
  },

  render(container, ctx = {}) {
    const esc = ctx.escapeHtml || ((s) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])));
    container.innerHTML = `
      <div class="card">
        <div class="card-title">مقایسه‌گر کد و متن (Diff Engine)</div>
        <textarea id="diff-a" class="field" rows="3" dir="ltr" placeholder="متن اصلی (A)..."></textarea>
        <textarea id="diff-b" class="field" rows="3" dir="ltr" placeholder="متن جدید (B)..."></textarea>
        <div class="row">
          <button id="diff-run" class="btn" style="flex:1">مقایسه</button>
          <button id="diff-swap" class="btn">جابه‌جایی</button>
        </div>
        <div id="diff-stats" class="card-sub"></div>
      </div>
      <div id="diff-out" class="card" dir="ltr" style="font-family:monospace;font-size:11px;max-height:280px;overflow:auto;display:none;gap:2px"></div>
    `;

    const aEl = container.querySelector("#diff-a");
    const bEl = container.querySelector("#diff-b");
    const statsEl = container.querySelector("#diff-stats");
    const outEl = container.querySelector("#diff-out");

    container.querySelector("#diff-swap").onclick = () => {
      const tmp = aEl.value;
      aEl.value = bEl.value;
      bEl.value = tmp;
    };

    container.querySelector("#diff-run").onclick = () => {
      const diff = this.computeDiff(aEl.value, bEl.value);
      const added = diff.filter((d) => d.type === "add").length;
      const removed = diff.filter((d) => d.type === "del").length;
      statsEl.innerHTML = `<span style="color:#00e676">+${added} اضافه‌شده</span> • <span style="color:#ff5252">-${removed} حذف‌شده</span>`;
      outEl.style.display = "flex";
      outEl.innerHTML = diff.map((d) => {
        const bg = d.type === "add" ? "rgba(0,230,118,0.14)" : d.type === "del" ? "rgba(255,82,82,0.16)" : "transparent";
        const sign = d.type === "add" ? "+" : d.type === "del" ? "-" : " ";
        const color = d.type === "add" ? "#00e676" : d.type === "del" ? "#ff5252" : "var(--text-dim)";
        return `<div style="background:${bg};color:${color};padding:2px 6px;border-radius:4px;white-space:pre-wrap;word-break:break-all">${sign} ${esc(d.text)}</div>`;
      }).join("");
    };
  }
};
