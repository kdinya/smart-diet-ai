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
  const catWidth = Math.max(0, searchLeft - gap - leftEdge);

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

test("Catalog mode: stage 1 catalog button reserves space for square search button", () => {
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
  const expectedSearchLeft = 260 - 6 - 44;
  const expectedCatWidth = expectedSearchLeft - 6 - 16;
  assert.equal(atStage1.catalog.width, expectedCatWidth);
});

test("Catalog mode: stage 2 search button slots between catalog button and weight badge", () => {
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
