// Smart Diet AI - in-app user guide: contents, articles, search and screenshots.
// Texts live in js/guide-content.js, which is loaded on first open.

const GUIDE_CONTENT_SRC = "./js/guide-content.js";
let guideContentPromise = null,
  guideSection = null,
  guideQuery = "",
  guideSearchTimer = null,
  guideIndexCache = null;

function loadGuideContent() {
  if (window.GUIDE_SECTIONS) return Promise.resolve();
  if (!guideContentPromise)
    guideContentPromise = new Promise((resolve, reject) => {
      let script = document.createElement("script");
      script.src = GUIDE_CONTENT_SRC;
      script.onload = () =>
        window.GUIDE_SECTIONS ? resolve() : reject(new Error("Guide missing"));
      script.onerror = () => reject(new Error("Guide failed to load"));
      document.head.appendChild(script);
    }).catch((error) => {
      guideContentPromise = null;
      throw error;
    });
  return guideContentPromise;
}

function guideLang() {
  return lang() === "uk" ? "uk" : "en";
}

function guideNorm(value) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/[’ʼ`´]/g, "'")
    .replace(/ё/g, "е")
    .replace(/\s+/g, " ")
    .trim();
}

function guideLabel(key, language = guideLang()) {
  let dict = I[language] || I.en;
  return String(dict[key] ?? I.en[key] ?? key)
    .replace(/<[^>]*>/g, "")
    .replace(/\{[a-z]+\}/gi, "…")
    .trim();
}

function guideFindSection(id) {
  return (window.GUIDE_SECTIONS || []).find((s) => s.id === id) || null;
}

function guideSectionTitle(id) {
  let s = guideFindSection(id);
  return s ? s[guideLang()].title : id;
}

// Inline markup: **bold**, {{i18nKey}} for a live app label, [[sectionId]] or
// [[sectionId|text]] for a link to another section.
function guideInline(text) {
  return esc(text)
    .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
    .replace(
      /\{\{([A-Za-z0-9_]+)\}\}/g,
      (_, key) => `<span class="guide-ui">${esc(guideLabel(key))}</span>`,
    )
    .replace(/\[\[([a-z0-9-]+)(?:\|([^\]]+))?\]\]/g, (_, id, label) => {
      return `<button type="button" class="guide-link" data-guide-link="${id}">${label || esc(guideSectionTitle(id))}</button>`;
    });
}

function guidePlain(text) {
  return String(text ?? "")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/\{\{([A-Za-z0-9_]+)\}\}/g, (_, key) => guideLabel(key))
    .replace(/\[\[([a-z0-9-]+)(?:\|([^\]]+))?\]\]/g, (_, id, label) =>
      label || guideSectionTitle(id),
    );
}

function guideUiName(name) {
  return hasT(name) ? guideLabel(name) : guidePlain(name);
}

function guideBlockText(block) {
  if (block.h) return block.h;
  if (block.p) return block.p;
  if (block.tip) return block.tip;
  if (block.warn) return block.warn;
  if (block.steps) return block.steps.join(" ");
  if (block.list) return block.list.join(" ");
  if (block.ui)
    return block.ui.map(([name, text]) => guideUiName(name) + " " + text).join(" ");
  if (block.shot) return block.cap || "";
  return "";
}

function guideSectionKeys(section) {
  let keys = new Set(section.keys || []);
  section[guideLang()].blocks.forEach((block) => {
    (block.ui || []).forEach(([name]) => hasT(name) && keys.add(name));
    guideBlockText(block).replace(/\{\{([A-Za-z0-9_]+)\}\}/g, (_, key) =>
      keys.add(key),
    );
  });
  return [...keys];
}

function guideIndex() {
  let language = guideLang();
  if (guideIndexCache?.language === language) return guideIndexCache.items;
  let items = (window.GUIDE_SECTIONS || []).map((section) => {
    let text = section[language],
      body = text.blocks.map((b) => guidePlain(guideBlockText(b))).join(" \n "),
      labels = guideSectionKeys(section).map((key) => ({
        key,
        label: guideLabel(key, language),
        other: guideLabel(key, language === "uk" ? "en" : "uk"),
      }));
    return {
      section,
      title: guideNorm(text.title),
      summary: guideNorm(text.summary),
      body: guideNorm(body),
      bodyRaw: body,
      labels,
    };
  });
  guideIndexCache = { language, items };
  return items;
}

function guideSearch(query) {
  let words = guideNorm(query).split(" ").filter(Boolean);
  if (!words.length) return [];
  return guideIndex()
    .map((item) => {
      let labelHay = guideNorm(
          item.labels.map((l) => l.label + " " + l.other).join(" "),
        ),
        hay = [item.title, item.summary, item.body, labelHay].join(" ");
      if (!words.every((w) => hay.includes(w))) return null;
      let score = 0;
      words.forEach((w) => {
        if (item.title.includes(w)) score += 10;
        if (labelHay.includes(w)) score += 5;
        if (item.summary.includes(w)) score += 3;
        score += Math.min(5, item.body.split(w).length - 1);
      });
      let found = item.labels
        .filter((l) => l.label.length <= 48)
        .filter((l) =>
          words.some(
            (w) => guideNorm(l.label).includes(w) || guideNorm(l.other).includes(w),
          ),
        )
        .slice(0, 6);
      return { item, score, found };
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score);
}

function guideSnippet(raw, query) {
  let words = guideNorm(query).split(" ").filter(Boolean),
    text = String(raw).replace(/\s+/g, " "),
    low = guideNorm(text),
    at = -1;
  for (let w of words) {
    at = low.indexOf(w);
    if (at >= 0) break;
  }
  if (at < 0) return "";
  let start = Math.max(0, at - 50),
    end = Math.min(text.length, at + 110);
  return (start ? "…" : "") + text.slice(start, end).trim() + (end < text.length ? "…" : "");
}

function guideHighlight(root, query) {
  let words = guideNorm(query)
    .split(" ")
    .filter((w) => w.length > 1);
  if (!words.length) return null;
  let re = new RegExp(
      "(" + words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")",
      "gi",
    ),
    walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT),
    nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach((node) => {
    let value = node.nodeValue.replace(/[’ʼ`´]/g, "'");
    if (!re.test(value)) return;
    re.lastIndex = 0;
    let frag = document.createDocumentFragment(),
      last = 0;
    value.replace(re, (match, _g, offset) => {
      frag.append(node.nodeValue.slice(last, offset));
      let mark = document.createElement("mark");
      mark.textContent = node.nodeValue.slice(offset, offset + match.length);
      frag.append(mark);
      last = offset + match.length;
      return match;
    });
    frag.append(node.nodeValue.slice(last));
    node.parentNode.replaceChild(frag, node);
  });
  return root.querySelector("mark");
}

function guideRenderBlock(block) {
  if (block.h) return `<h4>${guideInline(block.h)}</h4>`;
  if (block.p) return `<p>${guideInline(block.p)}</p>`;
  if (block.steps)
    return `<ol>${block.steps.map((s) => `<li>${guideInline(s)}</li>`).join("")}</ol>`;
  if (block.list)
    return `<ul>${block.list.map((s) => `<li>${guideInline(s)}</li>`).join("")}</ul>`;
  if (block.ui)
    return `<dl class="guide-ui-list">${block.ui
      .map(
        ([name, text]) =>
          `<div class="guide-ui-row"><dt><span class="guide-ui">${esc(guideUiName(name))}</span></dt><dd>${guideInline(text)}</dd></div>`,
      )
      .join("")}</dl>`;
  if (block.tip)
    return `<div class="guide-note"><b aria-hidden="true">💡</b>${guideInline(block.tip)}</div>`;
  if (block.warn)
    return `<div class="guide-note is-warn"><b aria-hidden="true">⚠️</b>${guideInline(block.warn)}</div>`;
  if (block.shot)
    return `<figure class="guide-shot"><img src="./assets/guide/${guideLang()}/${esc(block.shot)}.jpg" alt="${esc(guidePlain(block.cap || t("guideScreenshot")))}" loading="lazy" decoding="async" onerror="this.closest('figure').hidden=true"><figcaption>${guideInline(block.cap || "")}</figcaption></figure>`;
  return "";
}

function guideCard(section, extra = "") {
  let text = section[guideLang()];
  return `<button type="button" class="guide-card" data-guide-open="${section.id}"><span class="guide-card-icon" aria-hidden="true">${section.icon || "📘"}</span><span><span class="guide-card-title">${esc(text.title)}</span><span class="guide-card-text">${extra || esc(text.summary)}</span></span></button>`;
}

function guideRenderContents() {
  let body = $("#guide-body"),
    language = guideLang(),
    groups = window.GUIDE_GROUPS || [];
  $("#guide-back").classList.add("hidden");
  body.innerHTML = groups
    .map((group) => {
      let cards = window.GUIDE_SECTIONS.filter((s) => s.group === group.id)
        .map((s) => guideCard(s))
        .join("");
      return cards
        ? `<section class="guide-group"><h3 class="guide-group-title">${esc(group[language])}</h3>${cards}</section>`
        : "";
    })
    .join("");
}

function guideRenderResults() {
  let body = $("#guide-body"),
    results = guideSearch(guideQuery);
  $("#guide-back").classList.add("hidden");
  if (!results.length) {
    body.innerHTML = `<p class="guide-empty">${esc(t("guideNoResults").replace("{q}", guideQuery.trim()))}</p>`;
    return;
  }
  body.innerHTML =
    `<p class="muted guide-count">${esc(t("guideResultsCount").replace("{n}", String(results.length)))}</p>` +
    results
      .map(({ item, found }) => {
        let snippet = esc(guideSnippet(item.bodyRaw, guideQuery) || item.section[guideLang()].summary),
          chips = found.length
            ? `<span class="guide-card-found"><span class="muted">${esc(t("guideFoundIn"))}</span>${found.map((f) => `<span class="guide-ui">${esc(f.label)}</span>`).join("")}</span>`
            : "";
        return guideCard(item.section, snippet + chips);
      })
      .join("");
  guideHighlight(body, guideQuery);
}

function guideRenderArticle(id) {
  let section = guideFindSection(id);
  if (!section) return guideRenderContents();
  guideSection = id;
  let text = section[guideLang()],
    body = $("#guide-body"),
    see = (section.see || []).filter(guideFindSection);
  $("#guide-back").classList.remove("hidden");
  body.innerHTML =
    `<article class="guide-article" data-guide-section="${section.id}"><h3>${esc(text.title)}</h3><p class="muted">${guideInline(text.summary)}</p>` +
    text.blocks.map(guideRenderBlock).join("") +
    (see.length
      ? `<h4>${esc(t("guideSeeAlso"))}</h4><div class="guide-see">${see.map((s) => `<button type="button" class="btn small secondary" data-guide-open="${s}">${esc(guideSectionTitle(s))}</button>`).join("")}</div>`
      : "") +
    `</article>`;
  let first = guideQuery ? guideHighlight(body, guideQuery) : null,
    modal = $("#guide-modal .modal");
  if (first) first.scrollIntoView({ block: "center" });
  else if (modal) modal.scrollTop = 0;
}

function guideRender() {
  if (!window.GUIDE_SECTIONS) return;
  if (guideSection) guideRenderArticle(guideSection);
  else if (guideQuery.trim()) guideRenderResults();
  else guideRenderContents();
}

async function openGuide(sectionId) {
  let modal = $("#guide-modal");
  guideSection = sectionId || null;
  modal.classList.add("open");
  updateScrollLock();
  if (!window.GUIDE_SECTIONS)
    $("#guide-body").innerHTML = `<p class="guide-empty">${esc(t("guideLoading"))}</p>`;
  try {
    await loadGuideContent();
  } catch {
    $("#guide-body").innerHTML = `<p class="guide-empty">${esc(t("guideLoadError"))}</p>`;
    return;
  }
  guideIndexCache = null;
  guideRender();
}

function closeGuide() {
  $("#guide-modal").classList.remove("open");
  updateScrollLock();
}

$("#guide-btn").onclick = () => openGuide();
$("#guide-close").onclick = closeGuide;
$("#guide-back").onclick = () => {
  guideSection = null;
  guideRender();
  let modal = $("#guide-modal .modal");
  if (modal) modal.scrollTop = 0;
};
$("#guide-modal").addEventListener("click", (e) => {
  if (e.target === $("#guide-modal")) return closeGuide();
  let open = e.target.closest("[data-guide-open],[data-guide-link]");
  if (!open) return;
  guideSection = open.dataset.guideOpen || open.dataset.guideLink;
  if (open.dataset.guideLink) guideQuery = $("#guide-search").value = "";
  guideRender();
});
$("#guide-search").addEventListener("input", (e) => {
  clearTimeout(guideSearchTimer);
  guideSearchTimer = setTimeout(() => {
    guideQuery = e.target.value;
    guideSection = null;
    guideRender();
  }, 120);
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && $("#guide-modal").classList.contains("open"))
    closeGuide();
});
window.openGuide = openGuide;
