window.AliModReaderMode = {
  themes: {
    amoled: { label: "AMOLED", bg: "#000000", fg: "#EAEFF7" },
    sepia: { label: "سپیا", bg: "#F4ECD8", fg: "#3B2F2F" },
    light: { label: "روشن", bg: "#FFFFFF", fg: "#18181B" }
  },

  extractArticle(html) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(String(html || ""), "text/html");
    doc.querySelectorAll("script, style, nav, footer, header, aside, noscript, iframe").forEach((el) => el.remove());

    const title = doc.querySelector("h1, title")?.textContent?.trim() || "بدون عنوان";
    const root = doc.querySelector("article, main") || doc.body;
    const paragraphs = Array.from(root ? root.querySelectorAll("p, h2, h3, li") : [])
      .map((el) => el.textContent.replace(/\s+/g, " ").trim())
      .filter((t) => t.length > 25);

    return {
      title,
      paragraphs: paragraphs.length ? paragraphs : [(root?.textContent || "").replace(/\s+/g, " ").trim().slice(0, 4000)]
    };
  },

  render(container, ctx = {}) {
    const esc = ctx.escapeHtml || ((s) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])));
    let fontSize = 14;
    let themeKey = "amoled";
    let article = { title: "", paragraphs: [] };

    const draw = () => {
      const th = this.themes[themeKey];
      container.innerHTML = `
        <div class="card">
          <div class="card-title">حالت مطالعه (Reader Mode)</div>
          <div class="row">
            <button id="rm-grab" class="btn" style="flex:1">استخراج از تب فعلی</button>
            <button id="rm-dec" class="btn">A-</button>
            <button id="rm-inc" class="btn">A+</button>
          </div>
          <div class="row">
            ${Object.entries(this.themes).map(([k, v]) => `
              <button class="btn rm-theme" data-k="${k}" style="flex:1;${k === themeKey ? "outline:2px solid var(--accent)" : ""}">${v.label}</button>
            `).join("")}
          </div>
        </div>
        <div id="rm-view" class="card" style="background:${th.bg};color:${th.fg};max-height:360px;overflow-y:auto;line-height:1.85;font-size:${fontSize}px">
          ${article.paragraphs.length ? `
            <strong style="font-size:${fontSize + 3}px;display:block;margin-bottom:10px">${esc(article.title)}</strong>
            ${article.paragraphs.map((p) => `<p style="margin-bottom:10px">${esc(p)}</p>`).join("")}
          ` : `<div style="opacity:.7;font-size:12px">روی «استخراج از تب فعلی» بزنید تا متن تمیز صفحه نمایش داده شود.</div>`}
        </div>
      `;

      container.querySelector("#rm-grab").onclick = async () => {
        if (typeof ctx.onGetPageHtml !== "function") return;
        const html = await ctx.onGetPageHtml();
        article = this.extractArticle(html);
        draw();
      };

      container.querySelector("#rm-dec").onclick = () => { fontSize = Math.max(11, fontSize - 1); draw(); };
      container.querySelector("#rm-inc").onclick = () => { fontSize = Math.min(24, fontSize + 1); draw(); };
      container.querySelectorAll(".rm-theme").forEach((b) => {
        b.onclick = () => { themeKey = b.dataset.k; draw(); };
      });
    };

    draw();
  }
};
