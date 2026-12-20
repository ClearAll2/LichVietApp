(() => {
  "use strict";

  const I18N = {
    vi: {
      skipToContent: "Bỏ qua đến nội dung chính",
      brandTag: "Âm Dương • UTC+7",
      navDemo: "Hôm nay",
      navFeatures: "Tính năng",
      navScreenshots: "Hình ảnh",
      navChangelog: "Thay đổi",
      navSupport: "Ủng hộ",
      navDownload: "Tải ứng dụng",
      ctaPlayStore: "Tải trên Google Play",
      backHome: "← Quay lại trang chủ",
      changelogKicker: "Lịch sử thay đổi",
      loading: "Đang tải dữ liệu từ changelog.md…",
      errorFetch: "Không thể tải trực tiếp changelog.md (ví dụ khi mở tệp cục bộ qua file://). Hãy mở bằng GitHub Pages hoặc máy chủ HTTP, hoặc xem tệp gốc bên dưới.",
      empty: "Chưa có mục thay đổi nào trong changelog.md.",
      viewRaw: "Mở tệp gốc changelog.md →",
      footerLicense: "Giấy phép",
      footerPrivacy: "Chính sách bảo mật",
      latestBadge: "Mới nhất"
    },
    en: {
      skipToContent: "Skip to main content",
      brandTag: "Lunar & Solar • UTC+7",
      navDemo: "Today",
      navFeatures: "Features",
      navScreenshots: "Screenshots",
      navChangelog: "Changelog",
      navSupport: "Support",
      navDownload: "Get App",
      ctaPlayStore: "Get it on Google Play",
      backHome: "← Back to home",
      changelogKicker: "Changelog",
      loading: "Loading data from changelog.md…",
      errorFetch: "Could not fetch changelog.md directly (for example when opened locally via file://). Serve via GitHub Pages or an HTTP server, or open the raw file below.",
      empty: "No release entries found in changelog.md.",
      viewRaw: "Open raw changelog.md →",
      footerLicense: "License",
      footerPrivacy: "Privacy Policy",
      latestBadge: "Latest"
    }
  };

  let state = {
    lang: localStorage.getItem("lv_lang") || "vi",
    theme: localStorage.getItem("lv_theme") || "system",
    parsed: null,
    loadError: false
  };

  // Theme Toggle
  const themeIcons = {
    system: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>`,
    light: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>`,
    dark: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z"/></svg>`
  };

  function applyTheme(theme) {
    state.theme = theme;
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("lv_theme", theme);
    const iconEl = document.getElementById("theme-icon");
    if (iconEl) iconEl.innerHTML = themeIcons[theme];
  }

  document.getElementById("theme-toggle")?.addEventListener("click", () => {
    const order = ["system", "light", "dark"];
    applyTheme(order[(order.indexOf(state.theme) + 1) % order.length]);
  });

  // Safe Markdown helpers
  function escapeHtml(str) {
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatInlineMarkdown(text) {
    let html = escapeHtml(text);
    // Inline code
    html = html.replace(/`([^`]+)`/g, "<code>$1</code>");
    // Links [text](url)
    html = html.replace(
      /\[([^\]]+)\]\((https?:\/\/[^\s)]+|[^)\s]+)\)/g,
      '<a class="text-link" href="$2" target="_blank" rel="noopener noreferrer">$1</a>'
    );
    // Bold **text**
    html = html.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    // Italic *text*
    html = html.replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, "$1<em>$2</em>");
    return html;
  }

  function parseChangelogMarkdown(md) {
    const lines = md.replace(/\r\n/g, "\n").split("\n");
    let title = "";
    const intro = [];
    const releases = [];
    let current = null;

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;

      if (line.startsWith("# ")) {
        title = line.slice(2).trim();
        continue;
      }

      if (line.startsWith("## ")) {
        current = { version: line.slice(3).trim(), blocks: [] };
        releases.push(current);
        continue;
      }

      if (current) {
        if (/^[-*+]\s+/.test(line)) {
          const itemText = line.replace(/^[-*+]\s+/, "").trim();
          const lastBlock = current.blocks[current.blocks.length - 1];
          if (lastBlock && lastBlock.type === "list") {
            lastBlock.items.push(itemText);
          } else {
            current.blocks.push({ type: "list", items: [itemText] });
          }
        } else if (line.startsWith("### ")) {
          current.blocks.push({ type: "subheading", text: line.slice(4).trim() });
        } else {
          current.blocks.push({ type: "paragraph", text: line });
        }
      } else {
        intro.push(line);
      }
    }

    return { title, intro, releases };
  }

  function renderChangelog() {
    const t = I18N[state.lang];
    const titleEl = document.getElementById("cl-title");
    const introEl = document.getElementById("cl-intro");
    const statusEl = document.getElementById("cl-status");
    const listEl = document.getElementById("cl-releases");

    if (state.loadError) {
      statusEl.hidden = false;
      statusEl.textContent = t.errorFetch;
      listEl.hidden = true;
      return;
    }

    if (!state.parsed) {
      statusEl.hidden = false;
      statusEl.textContent = t.loading;
      listEl.hidden = true;
      return;
    }

    const { title, intro, releases } = state.parsed;
    if (title) titleEl.textContent = title;
    introEl.innerHTML = intro.map((p) => formatInlineMarkdown(p)).join(" ");

    if (!releases.length) {
      statusEl.hidden = false;
      statusEl.textContent = t.empty;
      listEl.hidden = true;
      return;
    }

    statusEl.hidden = true;
    listEl.hidden = false;
    listEl.innerHTML = releases
      .map((rel, idx) => {
        const badgeLabel = idx === 0 ? `<span class="badge-tonal is-special">${escapeHtml(t.latestBadge)}</span>` : "";
        const body = rel.blocks
          .map((block) => {
            if (block.type === "list") {
              return `<ul class="changelog-list">${block.items
                .map((item) => `<li>${formatInlineMarkdown(item)}</li>`)
                .join("")}</ul>`;
            }
            if (block.type === "subheading") {
              return `<h3 class="cl-subheading">${formatInlineMarkdown(block.text)}</h3>`;
            }
            return `<p class="cl-paragraph">${formatInlineMarkdown(block.text)}</p>`;
          })
          .join("");

        return `<article class="card changelog-card">
          <div class="version-row">
            <span class="version-badge">${escapeHtml(rel.version)}</span>
            ${badgeLabel}
          </div>
          ${body}
        </article>`;
      })
      .join("");
  }

  function applyLang(lang) {
    state.lang = lang;
    localStorage.setItem("lv_lang", lang);
    document.documentElement.lang = lang;
    const t = I18N[lang];
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      if (typeof t[key] === "string") el.textContent = t[key];
    });
    const label = document.getElementById("lang-label");
    if (label) label.textContent = lang.toUpperCase();
    renderChangelog();
  }

  document.getElementById("lang-toggle")?.addEventListener("click", () => {
    applyLang(state.lang === "vi" ? "en" : "vi");
  });

  // Mobile nav drawer
  const menuToggle = document.getElementById("menu-toggle");
  const mobileDrawer = document.getElementById("mobile-drawer");
  menuToggle?.addEventListener("click", () => {
    const isOpen = !mobileDrawer.hidden;
    mobileDrawer.hidden = isOpen;
    menuToggle.setAttribute("aria-expanded", String(!isOpen));
  });

  // Fetch exact changelog.md content
  async function loadChangelog() {
    try {
      const res = await fetch("changelog.md", { cache: "no-cache" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const md = await res.text();
      state.parsed = parseChangelogMarkdown(md);
      state.loadError = false;
    } catch {
      state.loadError = true;
    }
    renderChangelog();
  }

  applyTheme(state.theme);
  applyLang(state.lang);
  loadChangelog();
})();
