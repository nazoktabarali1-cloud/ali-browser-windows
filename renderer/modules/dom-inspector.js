window.AliModDomInspector = {
  parseNodes(htmlString, maxNodes = 350) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(String(htmlString || ""), "text/html");
    const stats = {
      links: doc.querySelectorAll("a[href]").length,
      images: doc.querySelectorAll("img").length,
      scripts: doc.querySelectorAll("script").length,
      forms: doc.querySelectorAll("form").length,
      inputs: doc.querySelectorAll("input, textarea, select").length,
      iframes: doc.querySelectorAll("iframe").length
    };

    const nodes = [];
    const walk = (el, depth) => {
      if (!el || nodes.length >= maxNodes) return;
      if (el.nodeType === 1) {
        const tag = el.tagName.toLowerCase();
        const id = el.id ? `#${el.id}` : "";
        const cls = typeof el.className === "string" && el.className.trim()
          ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".")
          : "";
        const attrs = Array.from(el.attributes || [])
          .filter((a) => a.name !== "id" && a.name !== "class")
          .slice(0, 3)
          .map((a) => `${a.name}="${a.value.slice(0, 35)}"`)
          .join(" ");
        nodes.push({ tag, id, cls, attrs, depth: Math.min(depth, 8), outer: el.outerHTML.slice(0, 240) });
        for (const child of el.children) walk(child, depth + 1);
      }
    };
    walk(doc.documentElement, 0);
    return { stats, nodes };
  },

  render(container, ctx = {}) {
    const esc = ctx.escapeHtml || ((s) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])));
    let parsed = { stats: null, nodes: [] };

    container.innerHTML = `
      <div class="card">
        <div class="card-title">مرورگر درختی DOM</div>
        <button id="dom-grab" class="btn">دریافت DOM از تب فعلی</button>
        <textarea id="dom-raw" class="field" rows="2" dir="ltr" placeholder="یا کد HTML را اینجا بچسبانید..."></textarea>
        <div class="row">
          <input id="dom-filter" class="field" dir="ltr" placeholder="فیلتر تگ (مثلاً a, img, input)" />
          <button id="dom-parse" class="btn">تحلیل</button>
        </div>
      </div>
      <div id="dom-stats" class="card" style="display:none"></div>
      <div id="dom-tree" style="display:flex;flex-direction:column;gap:4px;max-height:300px;overflow-y:auto"></div>
    `;

    const statsEl = container.querySelector("#dom-stats");
    const treeEl = container.querySelector("#dom-tree");
    const filterEl = container.querySelector("#dom-filter");

    const drawTree = () => {
      if (parsed.stats) {
        const s = parsed.stats;
        statsEl.style.display = "flex";
        statsEl.innerHTML = `<div class="card-sub" dir="ltr" style="white-space:normal">Links: <strong>${s.links}</strong> • Images: <strong>${s.images}</strong> • Scripts: <strong>${s.scripts}</strong> • Forms: <strong>${s.forms}</strong> • Inputs: <strong>${s.inputs}</strong> • Iframes: <strong>${s.iframes}</strong></div>`;
      }
      const q = filterEl.value.trim().toLowerCase();
      const filtered = q
        ? parsed.nodes.filter((n) => n.tag.includes(q) || n.id.toLowerCase().includes(q) || n.cls.toLowerCase().includes(q) || n.attrs.toLowerCase().includes(q))
        : parsed.nodes;

      treeEl.innerHTML = filtered.slice(0, 180).map((n) => `
        <div class="card" style="padding:5px 8px;padding-left:${8 + n.depth * 10}px;cursor:pointer" title="کلیک برای کپی">
          <div dir="ltr" style="font-family:monospace;font-size:11px;word-break:break-all">
            <span style="color:var(--accent)">&lt;${esc(n.tag)}</span><span style="color:#00e676">${esc(n.id)}</span><span style="color:#ffb300">${esc(n.cls)}</span>${n.attrs ? ` <span style="color:var(--text-dim)">${esc(n.attrs)}</span>` : ""}<span style="color:var(--accent)">&gt;</span>
          </div>
        </div>
      `).join("");

      treeEl.querySelectorAll(".card").forEach((el, idx) => {
        el.onclick = () => {
          navigator.clipboard.writeText(filtered[idx]?.outer || "").catch(() => {});
        };
      });
    };

    container.querySelector("#dom-grab").onclick = async () => {
      if (typeof ctx.onGetPageHtml !== "function") return;
      const html = await ctx.onGetPageHtml();
      container.querySelector("#dom-raw").value = html || "";
      parsed = this.parseNodes(html || "");
      drawTree();
    };

    container.querySelector("#dom-parse").onclick = () => {
      parsed = this.parseNodes(container.querySelector("#dom-raw").value);
      drawTree();
    };

    filterEl.addEventListener("input", drawTree);
  }
};
