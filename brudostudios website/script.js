(function(){
  const THEME_KEY = "brudo_theme";
  const toggle = document.getElementById("theme-toggle");

  function applyTheme(theme){
    if(theme === "light") document.body.classList.add("light");
    else document.body.classList.remove("light");
  }

  applyTheme(localStorage.getItem(THEME_KEY));

  function animateThemeSwap(){
    document.body.classList.add("theme-anim");
    window.setTimeout(()=>document.body.classList.remove("theme-anim"), 380);
  }

  if(toggle){
    toggle.addEventListener("click", () => {
      const isLight = document.body.classList.toggle("light");
      localStorage.setItem(THEME_KEY, isLight ? "light" : "dark");
      animateThemeSwap();
    });
  }

  function openGate(opts){
    const existing = document.getElementById(opts.id);
    if(existing) existing.remove();

    const modal = document.createElement("div");
    modal.id = opts.id;
    modal.className = "modal";
    modal.setAttribute("aria-hidden", "false");

    modal.innerHTML = `
      <div class="modal-content">
        <h3>${opts.title}</h3>
        <p>${opts.text}</p>
        <div class="modal-actions">
          <button class="modal-btn danger" type="button" id="${opts.id}-go">${opts.okText}</button>
          <button class="modal-btn" type="button" id="${opts.id}-cancel">Cancel</button>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    const go = document.getElementById(`${opts.id}-go`);
    const cancel = document.getElementById(`${opts.id}-cancel`);

    go.addEventListener("click", () => {
      modal.remove();
      window.location.href = opts.href;
    });

    cancel.addEventListener("click", () => modal.remove());
    modal.addEventListener("click", (e) => { if(e.target === modal) modal.remove(); });
  }

  function attachGates(){
    const path = window.location.pathname.toLowerCase();
    const onDevlog = path.includes("devlog.html");
    const onRoadmap = path.includes("roadmap.html");

    document.querySelectorAll("a[data-devlog-gate]").forEach(a => {
      if(onDevlog) return;
      a.addEventListener("click", (e) => {
        e.preventDefault();
        openGate({
          id: "gate-devlog",
          title: "Spoiler Warning",
          text: "The devlog may contain hints or spoilers. Continue?",
          okText: "Enter Devlog",
          href: a.getAttribute("href") || "devlog.html"
        });
      });
    });

    document.querySelectorAll("a[data-roadmap-gate]").forEach(a => {
      if(onRoadmap) return;
      a.addEventListener("click", (e) => {
        e.preventDefault();
        openGate({
          id: "gate-roadmap",
          title: "Spoiler Warning",
          text: "The roadmap may contain spoilers or planned content. Continue?",
          okText: "Enter Roadmap",
          href: a.getAttribute("href") || "roadmap.html"
        });
      });
    });
  }

  function vhsRandomJump(){
    if(Math.random() < 0.25){
      document.body.classList.add("vhs-jump");
      window.setTimeout(() => document.body.classList.remove("vhs-jump"), 160);
    }
  }

  window.setInterval(vhsRandomJump, 3200);

  function escapeHtml(str){
    return (str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function inlineMd(text){
    let t = escapeHtml(text);
    t = t.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
    t = t.replace(/\*(.+?)\*/g, "<em>$1</em>");
    t = t.replace(/\[(.+?)\]\((https?:\/\/.+?)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    return t;
  }

  function mdStrip(text){
    return (text || "")
      .replace(/\*\*(.+?)\*\*/g, "$1")
      .replace(/\*(.+?)\*/g, "$1")
      .replace(/\[(.+?)\]\((https?:\/\/.+?)\)/g, "$1")
      .replace(/#+\s/g, "")
      .replace(/^\-\s+/gm, "")
      .replace(/:::[\s\S]*?:::/g, "")
      .trim();
  }

  function markdownToHtml(md){
    const src = (md || "").replace(/\r/g, "");
    const lines = src.split("\n");
    let html = "";
    let inList = false;

    function flushList(){
      if(inList){ html += "</ul>"; inList = false; }
    }

    function parseSpoiler(i){
      const opener = lines[i].trim();
      const m = opener.match(/^:::\s*spoiler\s*(.*)$/i);
      if(!m) return null;
      const title = (m[1] || "Spoiler").trim() || "Spoiler";
      const body = [];
      let j = i + 1;
      for(; j < lines.length; j++){
        if(lines[j].trim() === ":::") break;
        body.push(lines[j]);
      }
      const bodyHtml = markdownToHtml(body.join("\n"));
      return { html: `<details class="spoiler"><summary>${escapeHtml(title)}</summary><div class="spoiler-body">${bodyHtml}</div></details>`, nextIndex: j };
    }

    for(let idx = 0; idx < lines.length; idx++){
      const raw = lines[idx];
      const line = raw.trim();

      if(line.toLowerCase().startsWith("::: spoiler")){
        flushList();
        const block = parseSpoiler(idx);
        if(block){
          html += block.html;
          idx = block.nextIndex;
          continue;
        }
      }

      if(!line){
        flushList();
        continue;
      }

      if(line.startsWith("## ")){
        flushList();
        html += `<h2>${inlineMd(line.slice(3))}</h2>`;
        continue;
      }
      if(line.startsWith("# ")){
        flushList();
        html += `<h2>${inlineMd(line.slice(2))}</h2>`;
        continue;
      }

      if(line.startsWith("- ")){
        if(!inList){ html += "<ul>"; inList = true; }
        html += `<li>${inlineMd(line.slice(2))}</li>`;
        continue;
      }

      flushList();
      html += `<p>${inlineMd(line)}</p>`;
    }

    flushList();
    return html;
  }

  function sortDevlogs(posts){
    const p = posts.slice();
    p.sort((a,b) => {
      const ap = !!a.pinned;
      const bp = !!b.pinned;
      if(ap !== bp) return ap ? -1 : 1;
      return (a.date < b.date) ? 1 : -1;
    });
    return p;
  }

  function renderDevlogsPage(){
    const listEl = document.getElementById("devlog-list");
    if(!listEl) return;

    const postsRaw = window.BRUDO_DEVLOGS;
    if(!Array.isArray(postsRaw)){
      listEl.textContent = "Devlog data not found. (devlogs.js failed to load.)";
      return;
    }

    const posts = sortDevlogs(postsRaw);
    if(posts.length === 0){
      listEl.textContent = "No devlogs yet.";
      return;
    }

    const htmlParts = posts.map(post => {
      const tagsHtml = (post.tags || []).map(t => `<span class="tag">${escapeHtml(t)}</span>`).join("");
      const bodyHtml = markdownToHtml(post.content || "");
      const pinnedHtml = post.pinned ? `<span class="pin">PINNED</span>` : "";

      return `
        <article class="devlog-post">
          <div class="devlog-meta">
            <span class="devlog-date">${escapeHtml(post.date || "")}</span>
            ${pinnedHtml}
            <h3 class="devlog-title">${escapeHtml(post.title || "")}</h3>
            <div class="devlog-tags">${tagsHtml}</div>
          </div>
          <div class="devlog-body">${bodyHtml}</div>
        </article>
      `;
    });

    listEl.innerHTML = htmlParts.join("");
  }

  function renderLatestDevlogOnHome(){
    const titleEl = document.getElementById("latest-devlog-title");
    const dateEl = document.getElementById("latest-devlog-date");
    const excerptEl = document.getElementById("latest-devlog-excerpt");
    if(!titleEl || !dateEl || !excerptEl) return;

    const postsRaw = window.BRUDO_DEVLOGS;
    if(!Array.isArray(postsRaw) || postsRaw.length === 0){
      titleEl.textContent = "No devlogs yet";
      dateEl.textContent = "";
      excerptEl.textContent = "";
      return;
    }

    const newest = postsRaw.slice().sort((a,b) => (a.date < b.date ? 1 : -1))[0];
    titleEl.textContent = newest.title || "Devlog";
    dateEl.textContent = newest.date || "";

    const plain = mdStrip(newest.content || "");
    const excerpt = plain.length > 180 ? plain.slice(0, 180).trim() + "…" : plain;
    excerptEl.textContent = excerpt;

    const card = titleEl.closest(".latest-card");
    if(card){
      card.addEventListener("click", () => {
        openGate({
          id: "gate-devlog",
          title: "Spoiler Warning",
          text: "The devlog may contain hints or spoilers. Continue?",
          okText: "Enter Devlog",
          href: "devlog.html"
        });
      });
      card.setAttribute("role", "button");
      card.setAttribute("tabindex", "0");
      card.addEventListener("keydown", (e) => {
        if(e.key === "Enter" || e.key === " ") card.click();
      });
    }
  }

  function renderRoadmapPage(){
    const root = document.getElementById("roadmap-root");
    if(!root) return;

    const data = window.BRUDO_ROADMAP;
    if(!data || !Array.isArray(data.phases)){
      root.textContent = "Roadmap data not found. (roadmap.js failed to load.)";
      return;
    }

    function statusIcon(s){
      if(s === "done") return "✓";
      if(s === "wip") return "•";
      return "×";
    }

    const phaseHtml = data.phases.map(phase => {
      const label = (phase.label || "").trim();
      const labelHtml = label ? `<span class="phase-pill">${escapeHtml(label)}</span>` : "";

      const items = (phase.items || []).map(item => {
        const raw = String((item && item.status) || (item && item.done ? "done" : "todo")).toLowerCase();
        const status = (raw === "done" || raw === "wip" || raw === "todo") ? raw : "todo";

        return `
          <li class="rm-item ${status}">
            <span class="rm-icon">${statusIcon(status)}</span>
            <span class="rm-text">${escapeHtml((item && item.text) || "")}</span>
            ${status === "wip" ? `<span class="rm-state">WIP</span>` : ""}
          </li>
        `;
      }).join("");

      return `
        <section class="phase-card">
          <div class="phase-head">
            <div class="phase-name">${escapeHtml(phase.name || "")}</div>
            <div class="phase-sub">${labelHtml}</div>
          </div>
          <ul class="rm-list">${items}</ul>
        </section>
      `;
    }).join("");

    root.innerHTML = `<div class="phase-grid">${phaseHtml}</div>`;
  }

  function init(){
    attachGates();
    renderDevlogsPage();
    renderLatestDevlogOnHome();
    renderRoadmapPage();
  }

  if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
