import test from "node:test";
import assert from "node:assert/strict";

function calcFloatingGeometryMyProducts({ weightRect, leftEdge, gap = 6, newRect, searchRect }) {
  const H = Math.round(weightRect.height) || 42;
  const topY = weightRect.top;

  const shouldFloatNav = newRect.top <= topY;
  const shouldFloatSearch = shouldFloatNav && (searchRect.bottom <= weightRect.bottom);

  const btnH = Math.max(16, Math.floor((H - 4) / 2));
  const plusLeft = weightRect.left - gap - btnH;
  const catWidth = Math.max(0, plusLeft - gap - leftEdge);

  return {
    shouldFloatNav,
    shouldFloatSearch,
    catalog: shouldFloatNav ? {
      top: topY,
      left: leftEdge,
      width: catWidth,
      height: H,
    } : null,
    newBtn: shouldFloatNav ? {
      top: topY,
      left: plusLeft,
      width: btnH,
      height: btnH,
    } : null,
    searchBtn: shouldFloatSearch ? {
      top: topY + btnH + 4,
      left: plusLeft,
      width: btnH,
      height: btnH,
    } : null,
    searchBox: shouldFloatSearch ? {
      top: weightRect.bottom + 6,
      left: leftEdge,
      width: Math.max(0, weightRect.right - leftEdge),
    } : null,
  };
}

function calcFloatingGeometryCatalog({ weightRect, leftEdge, gap = 6, catRect, searchRect }) {
  const H = Math.round(weightRect.height) || 42;
  const topY = weightRect.top;

  const shouldFloatNav = catRect.top <= topY;
  const shouldFloatSearch = shouldFloatNav && (searchRect.bottom <= weightRect.bottom);

  const searchSide = H;
  const searchLeft = weightRect.left - gap - searchSide;
  const catWidthWithSearch = Math.max(0, searchLeft - gap - leftEdge);
  const catWidthFull = Math.max(0, weightRect.left - gap - leftEdge);
  const catWidth = shouldFloatSearch ? catWidthWithSearch : catWidthFull;

  return {
    shouldFloatNav,
    shouldFloatSearch,
    catalog: shouldFloatNav ? {
      top: topY,
      left: leftEdge,
      width: catWidth,
      height: H,
    } : null,
    searchBtn: shouldFloatSearch ? {
      top: topY,
      left: searchLeft,
      width: searchSide,
      height: searchSide,
    } : null,
    searchBox: shouldFloatSearch ? {
      top: weightRect.bottom + 6,
      left: leftEdge,
      width: Math.max(0, weightRect.right - leftEdge),
    } : null,
  };
}

test("My products mode: stage 1 nav float when new product top reaches weight top", () => {
  const weightRect = { top: 16, bottom: 60, left: 260, right: 360, width: 100, height: 44 };
  const leftEdge = 16;

  const before = calcFloatingGeometryMyProducts({
    weightRect,
    leftEdge,
    newRect: { top: 20, bottom: 64, left: 160, right: 250 },
    searchRect: { top: 70, bottom: 110, left: 220, right: 250 },
  });
  assert.equal(before.shouldFloatNav, false);
  assert.equal(before.shouldFloatSearch, false);
  assert.equal(before.catalog, null);
  assert.equal(before.newBtn, null);
  assert.equal(before.searchBtn, null);

  const atStage1 = calcFloatingGeometryMyProducts({
    weightRect,
    leftEdge,
    newRect: { top: 16, bottom: 60, left: 160, right: 250 },
    searchRect: { top: 70, bottom: 110, left: 220, right: 250 },
  });
  assert.equal(atStage1.shouldFloatNav, true);
  assert.equal(atStage1.shouldFloatSearch, false);
  assert.ok(atStage1.catalog);
  assert.ok(atStage1.newBtn);
  assert.equal(atStage1.searchBtn, null);

  assert.equal(atStage1.newBtn.height, 20);
  assert.equal(atStage1.newBtn.width, 20);
  assert.equal(atStage1.newBtn.top, 16);
  assert.equal(atStage1.newBtn.left, 260 - 6 - 20);

  assert.equal(atStage1.catalog.height, 44);
  assert.equal(atStage1.catalog.top, 16);
  assert.equal(atStage1.catalog.left, 16);
  assert.equal(atStage1.catalog.width, 234 - 6 - 16);
});

test("My products mode: stage 2 search float when search bottom reaches weight bottom", () => {
  const weightRect = { top: 16, bottom: 60, left: 260, right: 360, width: 100, height: 44 };
  const leftEdge = 16;

  const atStage2 = calcFloatingGeometryMyProducts({
    weightRect,
    leftEdge,
    newRect: { top: 0, bottom: 44, left: 160, right: 250 },
    searchRect: { top: 20, bottom: 60, left: 220, right: 250 },
  });
  assert.equal(atStage2.shouldFloatNav, true);
  assert.equal(atStage2.shouldFloatSearch, true);
  assert.ok(atStage2.searchBtn);

  const btnH = 20;
  assert.equal(atStage2.searchBtn.width, btnH);
  assert.equal(atStage2.searchBtn.height, btnH);
  assert.equal(atStage2.searchBtn.left, 260 - 6 - btnH);
  assert.equal(atStage2.searchBtn.top, 16 + btnH + 4);

  assert.ok(atStage2.searchBox);
  assert.equal(atStage2.searchBox.top, weightRect.bottom + 6);
  assert.equal(atStage2.searchBox.left, leftEdge);
  assert.equal(atStage2.searchBox.width, weightRect.right - leftEdge);
});

test("Catalog mode: stage 1 catalog button extends flush to weight badge before search floats", () => {
  const weightRect = { top: 16, bottom: 60, left: 260, right: 360, width: 100, height: 44 };
  const leftEdge = 16;

  const atStage1 = calcFloatingGeometryCatalog({
    weightRect,
    leftEdge,
    catRect: { top: 16, bottom: 60, left: 16, right: 200 },
    searchRect: { top: 70, bottom: 110, left: 210, right: 250 },
  });
  assert.equal(atStage1.shouldFloatNav, true);
  assert.equal(atStage1.shouldFloatSearch, false);
  assert.ok(atStage1.catalog);
  assert.equal(atStage1.searchBtn, null);

  assert.equal(atStage1.catalog.height, 44);
  // Extends flush to weight badge (gap 6)
  const expectedCatWidth = 260 - 6 - 16;
  assert.equal(atStage1.catalog.width, expectedCatWidth);
});

test("Catalog mode: stage 2 search button slots between catalog button and weight badge, shrinking catalog button", () => {
  const weightRect = { top: 16, bottom: 60, left: 260, right: 360, width: 100, height: 44 };
  const leftEdge = 16;

  const atStage2 = calcFloatingGeometryCatalog({
    weightRect,
    leftEdge,
    catRect: { top: -20, bottom: 24, left: 16, right: 200 },
    searchRect: { top: 16, bottom: 60, left: 210, right: 250 },
  });
  assert.equal(atStage2.shouldFloatNav, true);
  assert.equal(atStage2.shouldFloatSearch, true);
  assert.ok(atStage2.searchBtn);

  assert.equal(atStage2.searchBtn.width, 44);
  assert.equal(atStage2.searchBtn.height, 44);
  assert.equal(atStage2.searchBtn.top, 16);
  assert.equal(atStage2.searchBtn.left, 260 - 6 - 44);

  // Catalog button width smoothly shrinks to make room for the square search button
  const expectedSearchLeft = 260 - 6 - 44;
  const expectedCatWidth = expectedSearchLeft - 6 - 16;
  assert.equal(atStage2.catalog.width, expectedCatWidth);
});

test("Reverse scrolling reverses all stages cleanly", () => {
  const weightRect = { top: 16, bottom: 60, left: 260, right: 360, width: 100, height: 44 };
  const leftEdge = 16;

  let state = calcFloatingGeometryMyProducts({
    weightRect,
    leftEdge,
    newRect: { top: -40, bottom: 4, left: 160, right: 250 },
    searchRect: { top: 10, bottom: 50, left: 220, right: 250 },
  });
  assert.equal(state.shouldFloatNav, true);
  assert.equal(state.shouldFloatSearch, true);

  state = calcFloatingGeometryMyProducts({
    weightRect,
    leftEdge,
    newRect: { top: 0, bottom: 44, left: 160, right: 250 },
    searchRect: { top: 30, bottom: 70, left: 220, right: 250 },
  });
  assert.equal(state.shouldFloatNav, true);
  assert.equal(state.shouldFloatSearch, false);

  state = calcFloatingGeometryMyProducts({
    weightRect,
    leftEdge,
    newRect: { top: 30, bottom: 74, left: 160, right: 250 },
    searchRect: { top: 80, bottom: 120, left: 220, right: 250 },
  });
  assert.equal(state.shouldFloatNav, false);
  assert.equal(state.shouldFloatSearch, false);
});

function isEditableElementMock(el) {
  if (!el) return false;
  let tag = el.tagName ? el.tagName.toLowerCase() : "";
  if (tag === "textarea") return true;
  if (tag === "input") {
    let type = (el.type || "text").toLowerCase();
    let nonText = ["button", "submit", "reset", "checkbox", "radio", "range", "file", "color", "image"];
    return !nonText.includes(type);
  }
  return !!el.isContentEditable;
}

function shouldDismissKeyboard({ activeEl, touchTarget }) {
  if (!isEditableElementMock(activeEl)) return false;
  if (!touchTarget) return true;
  if (activeEl === touchTarget) return false;
  if (isEditableElementMock(touchTarget)) return false;
  if (touchTarget.closest && touchTarget.closest("button, [role='button'], .btn, .chat-send-btn, a, input[type='button'], input[type='submit']")) return false;
  if (touchTarget.closest && touchTarget.closest(".search-box, .floating-search-box, .chat-compose")) return false;
  return true;
}

test("Keyboard dismissal helper detects editable fields correctly", () => {
  assert.equal(isEditableElementMock({ tagName: "input", type: "text" }), true);
  assert.equal(isEditableElementMock({ tagName: "input", type: "search" }), true);
  assert.equal(isEditableElementMock({ tagName: "input", type: "number" }), true);
  assert.equal(isEditableElementMock({ tagName: "textarea" }), true);
  assert.equal(isEditableElementMock({ tagName: "input", type: "button" }), false);
  assert.equal(isEditableElementMock({ tagName: "input", type: "checkbox" }), false);
  assert.equal(isEditableElementMock({ tagName: "div" }), false);
});

test("Keyboard dismissal blurs when touching outside search input and preserves focus inside search box", () => {
  const searchInput = { tagName: "input", type: "search", closest: (s) => (s.includes("floating-search-box") ? {} : null) };
  const clearBtn = { tagName: "button", closest: (s) => (s.includes("floating-search-box") ? {} : null) };
  const productCard = { tagName: "div", closest: () => null };

  // Touching the search input itself: keep focus
  assert.equal(shouldDismissKeyboard({ activeEl: searchInput, touchTarget: searchInput }), false);

  // Touching the clear button inside search box: keep focus
  assert.equal(shouldDismissKeyboard({ activeEl: searchInput, touchTarget: clearBtn }), false);

  // Touching another input: do not blur directly (browser focuses new input)
  const anotherInput = { tagName: "input", type: "text", closest: () => null };
  assert.equal(shouldDismissKeyboard({ activeEl: searchInput, touchTarget: anotherInput }), false);

  // Touching outside (card, background, body): dismiss keyboard!
  assert.equal(shouldDismissKeyboard({ activeEl: searchInput, touchTarget: productCard }), true);

  // Touching chat send button while typing: do not dismiss keyboard prematurely so click can fire
  const chatInput = { tagName: "textarea", closest: (s) => (s.includes("chat-compose") ? {} : null) };
  const chatSendBtn = { tagName: "button", closest: (s) => (s.includes("chat-send-btn") || s.includes("button") ? {} : null) };
  assert.equal(shouldDismissKeyboard({ activeEl: chatInput, touchTarget: chatSendBtn }), false);

  // Touching inside chat compose: do not dismiss keyboard
  const chatComposeChild = { tagName: "div", closest: (s) => (s.includes("chat-compose") ? {} : null) };
  assert.equal(shouldDismissKeyboard({ activeEl: chatInput, touchTarget: chatComposeChild }), false);
});

test("Catalog mode: simultaneous animation geometry keeps search and catalog buttons non-overlapping throughout transition", () => {
  const weightRect = { top: 16, bottom: 60, left: 260, right: 360, width: 100, height: 44 };
  const leftEdge = 16;
  const gap = 6;
  const H = 44;
  const searchSide = H;
  const searchLeft = weightRect.left - gap - searchSide;
  const catWidthWithSearch = Math.max(0, searchLeft - gap - leftEdge);
  const catWidthFull = Math.max(0, weightRect.left - gap - leftEdge);

  // When stage 1 (before search floats), search button is docked at (weightRect.left - gap) with width 0
  const searchDocked = { left: weightRect.left - gap, width: 0 };
  const catStage1 = { left: leftEdge, width: catWidthFull };
  assert.equal(catStage1.left + catStage1.width, searchDocked.left);

  // Across transition progress p from 0 to 1:
  for (let p = 0; p <= 1.001; p += 0.1) {
    const curCatWidth = (1 - p) * catWidthFull + p * catWidthWithSearch;
    const curCatRight = leftEdge + curCatWidth;
    const curSearchLeft = (1 - p) * (weightRect.left - gap) + p * searchLeft;
    const curSearchWidth = p * searchSide;
    const curSearchRight = curSearchLeft + curSearchWidth;

    // Right edge of search button stays anchored at weightRect.left - gap
    assert.ok(Math.abs(curSearchRight - (weightRect.left - gap)) < 0.001);
    // Catalog button right edge never exceeds search button left edge (gap >= 0)
    assert.ok(curCatRight <= curSearchLeft + 0.001);
  }
});

test("Settings: Friends details elements exist in HTML and are collapsed by default with bulletproof marker suppression", async () => {
  const fs = await import("node:fs");
  const html = fs.readFileSync(new URL("../../index.html", import.meta.url), "utf-8");

  // Check sent-requests-group details element
  assert.ok(html.includes('id="sent-requests-group"'));
  assert.ok(html.includes('<details class="friends-group friends-collapsible" id="sent-requests-group"'));
  // Must NOT have open attribute by default
  assert.ok(!html.includes('<details class="friends-group friends-collapsible" id="sent-requests-group" open'));

  // Check sent-shares-group details element
  assert.ok(html.includes('id="sent-shares-group"'));
  assert.ok(html.includes('<details class="friends-group friends-collapsible" id="sent-shares-group"'));
  assert.ok(!html.includes('<details class="friends-group friends-collapsible" id="sent-shares-group" open'));

  // Both still contain their respective inner containers for list rendering
  assert.ok(html.includes('id="sent-requests"'));
  assert.ok(html.includes('id="sent-shares"'));

  // Critical inline styles and SVG width/height to prevent layout blow-up
  assert.ok(html.includes('width="16"') && html.includes('height="16"'));
  assert.ok(html.includes('id="friends-collapsible-critical"'));
  assert.ok(html.includes('::-webkit-details-marker'));
});

test("Floating catalog search: ignition animation and smooth simultaneous transition are configured", async () => {
  const fs = await import("node:fs");
  const mainCss = fs.readFileSync(new URL("../../css/main.css", import.meta.url), "utf-8");

  // Ignition keyframes
  assert.ok(mainCss.includes("@keyframes search-ignite"));
  assert.ok(mainCss.includes("animation: search-ignite"));
  // Icon scaling/rotation transition
  assert.ok(mainCss.includes(".floating-search-btn.is-catalog-mode svg"));
  assert.ok(mainCss.includes("transform: scale(0.3)"));
});

test("Page bottom spacing: .main has increased bottom padding by 15px in CSS files", async () => {
  const fs = await import("node:fs");
  const mainCss = fs.readFileSync(new URL("../../css/main.css", import.meta.url), "utf-8");
  const respCss = fs.readFileSync(new URL("../../css/responsive.css", import.meta.url), "utf-8");

  // Desktop: 108px + 15px = 123px
  assert.ok(mainCss.includes("padding: 34px 42px 123px;"));
  // Responsive max-width 1100px: 108px + 15px = 123px
  assert.ok(respCss.includes("padding: 28px 28px 123px;"));
  // Responsive mobile max-width 680px: 123px + 15px = 138px
  assert.ok(respCss.includes("calc(138px + env(safe-area-inset-bottom))"));
  // Responsive mid max-width 1100px: 96px + 15px = 111px
  assert.ok(respCss.includes("padding: 24px clamp(18px, 3vw, 32px) 111px;"));
});

test("Chat send and Ask send buttons wire pointerdown preventDefault and dismissKeyboard excludes buttons and chat compose in index.html", async () => {
  const fs = await import("fs");
  const html = fs.readFileSync(new URL("../../index.html", import.meta.url), "utf8");

  // In dismissKeyboardIfOutside: excludes buttons, links and chat-compose container
  assert.match(html, /target\.closest[\s\S]*?\.chat-send-btn/);
  assert.match(html, /\.floating-search-box, \.products-search-wrap, \.search-box, \.search-wrap, \.input-wrap, \.chat-compose, \.modal/);

  // #chat-send and #ask-send preventDefault on pointerdown so virtual keyboard is not dismissed before click
  assert.match(html, /\("#chat-send"\)\.addEventListener\("pointerdown",\s*\(e\)\s*=>\s*\{\s*e\.preventDefault\(\);?\s*\}\);/);
  assert.match(html, /\("#ask-send"\)\.addEventListener\("pointerdown",\s*\(e\)\s*=>\s*\{\s*e\.preventDefault\(\);?\s*\}\);/);

  // Both handlers clean up input and blur active input after dispatch
  assert.match(html, /\("#chat-send"\)\.onclick\s*=\s*\(\)\s*=>[\s\S]*?\("#chat-input"\)\.blur\(\);/);
  assert.match(html, /async function sendAsk\(\)[\s\S]*?input\.blur\(\);/);
});

test("Settings: Friends invite controls are grouped in collapsed details while app-users remains outside", async () => {
  const fs = await import("node:fs");
  const html = fs.readFileSync(new URL("../../index.html", import.meta.url), "utf-8");

  // #friend-invite-group details exists and is closed by default
  assert.ok(html.includes('<details class="friends-group friends-collapsible" id="friend-invite-group">'));
  assert.ok(!html.includes('<details class="friends-group friends-collapsible" id="friend-invite-group" open'));

  // Contains my friend code, invite, share-app, and friend-code-input inside #friend-invite-group
  const groupSlice = html.slice(html.indexOf('id="friend-invite-group"'), html.indexOf('id="sent-requests-group"'));
  assert.ok(groupSlice.includes('id="my-friend-code"'));
  assert.ok(groupSlice.includes('id="invite-friend"'));
  assert.ok(groupSlice.includes('id="share-app"'));
  assert.ok(groupSlice.includes('id="friend-code-input"'));
  assert.ok(groupSlice.includes('id="friend-add"'));

  // #app-users remains intact and NOT inside #friend-invite-group
  assert.ok(html.includes('id="app-users"'));
  assert.ok(!groupSlice.includes('id="app-users"'));
});

test("Meals: action buttons are always visible on meal cards and styled with contextual labels", async () => {
  const fs = await import("node:fs");
  const html = fs.readFileSync(new URL("../../index.html", import.meta.url), "utf-8");
  const mainCss = fs.readFileSync(new URL("../../css/main.css", import.meta.url), "utf-8");

  // CSS ensures .meal-list is hidden when collapsed, but .meal-body remains visible with the action button
  assert.ok(mainCss.includes(".meal-card.collapsed .meal-list {"));
  assert.ok(mainCss.includes(".meal-card.collapsed .meal-body {"));
  assert.ok(mainCss.includes(".meal-card .meal-body > [data-action=\"add-food\"] {"));

  // index.html mealCard logic has contextual labels for empty and filled states
  assert.ok(html.includes("mealActionFilled_"));
  assert.ok(html.includes("mealActionEmpty_"));
  assert.ok(html.includes("meal-add-food-btn"));
  assert.ok(html.includes("hasT = (k) =>"));
});

test("Scroll to top: companion button exists, is opposite mascot, and transitions smoothly", async () => {
  const fs = await import("node:fs");
  const html = fs.readFileSync(new URL("../../index.html", import.meta.url), "utf-8");
  const mainCss = fs.readFileSync(new URL("../../css/main.css", import.meta.url), "utf-8");
  const ecobotJs = fs.readFileSync(new URL("../../js/ecobot.js", import.meta.url), "utf-8");

  // HTML has the button
  assert.ok(html.includes('id="scroll-to-top-btn"'));
  assert.ok(html.includes('class="scroll-to-top-btn"'));
  assert.ok(html.includes('window.updateScrollTopSide'));

  // CSS specifies stacking and position above bottom bar, below modals (z-index: 30)
  assert.ok(mainCss.includes(".scroll-to-top-btn {"));
  assert.ok(mainCss.includes("z-index: 30;"));
  assert.ok(mainCss.includes(".scroll-to-top-btn.on-right {"));

  // ecobot.js synchronizes the button position on fling and finish
  assert.ok(ecobotJs.includes("window.updateScrollTopSide(side)"));
});
