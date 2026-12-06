// Baseline of the current product calculations and stored data shapes.
// These expectations describe how the app counts and keeps products today.
// Any later change to product types must keep them green without editing the
// expected numbers; if one has to change, stop and agree on it first.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const calc = require('../../js/calc-nutrition.js');
const fixtures = require('../fixtures/products-baseline.json');
const html = fs.readFileSync(new URL('../../index.html', import.meta.url), 'utf8');

const products = Object.fromEntries(fixtures.products.map((p) => [p.id, p]));
const entries = Object.fromEntries(fixtures.entries.map((e) => [e.id, e]));
const clone = (v) => JSON.parse(JSON.stringify(v));

function extractFunction(name) {
  const start = html.indexOf(`function ${name}(`);
  assert.ok(start >= 0, `${name} is defined in index.html`);
  const open = html.indexOf('{', start);
  let depth = 0;
  for (let i = open; i < html.length; i++) {
    if (html[i] === '{') depth++;
    else if (html[i] === '}' && --depth === 0) return html.slice(start, i + 1);
  }
  throw new Error(`${name}: unbalanced braces`);
}

const sanitizerContext = vm.createContext({
  companionProduct: (id) => products[id] || null,
});
vm.runInContext(
  ['sanitizeCompanionList', 'sanitizeComponentList', 'sanitizeEntryComponents']
    .map(extractFunction)
    .join('\n'),
  sanitizerContext,
);
const { sanitizeCompanionList, sanitizeComponentList, sanitizeEntryComponents } = sanitizerContext;

// --- Simple product ---

test('baseline: simple product scales by grams', () => {
  const apple = products['p-apple'];
  assert.deepEqual(calc.scaleNutrients(apple, apple.grams, 150), {
    grams: 150, kcal: 78, protein: 0.5, fat: 0.3, carbs: 21,
  });
  assert.deepEqual(calc.scaleNutrients(apple, apple.grams, 100), {
    grams: 100, kcal: 52, protein: 0.3, fat: 0.2, carbs: 14,
  });
});

// --- Composite dish (recipe) ---

test('baseline: composite dish portion counts', () => {
  const salad = products['p-salad'];
  const portion = calc.compositeDishBaseGrams(salad);
  assert.equal(portion, 200);
  const expected = {
    0.5: { grams: 100, kcal: 48, protein: 0.9, fat: 3.6, carbs: 3.4 },
    1: { grams: 200, kcal: 96, protein: 1.7, fat: 7.3, carbs: 6.8 },
    1.5: { grams: 300, kcal: 145, protein: 2.6, fat: 10.9, carbs: 10.3 },
    2: { grams: 400, kcal: 193, protein: 3.4, fat: 14.6, carbs: 13.7 },
  };
  for (const [n, want] of Object.entries(expected)) {
    assert.deepEqual(calc.calcCompositeNutrients(salad.components, portion * +n), want, `${n} portions`);
  }
});

test('baseline: composite dish ingredients share the eaten grams by recipe ratio', () => {
  const scaled = calc.scaleCompositeComponents(products['p-salad'].components, 300);
  assert.deepEqual(
    scaled.map((c) => [c.id, c.grams, c.kcal]),
    [['i-cucumber', 157.9, 23.7], ['i-tomato', 131.6, 26.3], ['i-oil', 10.5, 94.5], ['i-cheese', 0, 0]],
  );
});

// --- Product with add-ons ---

const breadItems = () => [
  { id: '__base__', isBase: true, grams: 30, refGrams: 30, kcal: 75, protein: 2.5, fat: 1, carbs: 14 },
  { id: 'p-butter', grams: 10, refGrams: 100, kcal: 748, protein: 0.5, fat: 82.5, carbs: 0.8 },
  { id: 'p-honey', grams: 15, refGrams: 100, kcal: 304, protein: 0.3, fat: 0, carbs: 82.4, enabled: false },
];

test('baseline: product with add-ons totals use only enabled add-ons', () => {
  const bread = products['p-bread'];
  const companions = bread.companions.map((c) => ({ ...c, item: products[c.id] }));
  assert.deepEqual(calc.calcCompanionTotals(bread, companions), {
    grams: 40, kcal: 150, protein: 2.6, fat: 9.3, carbs: 14.1,
  });
});

test('baseline: only the main product grows with portions, add-ons stay as entered', () => {
  const expected = {
    0.5: { grams: 25, kcal: 112.3, protein: 1.3, fat: 8.75, carbs: 7.08 },
    1: { grams: 40, kcal: 149.8, protein: 2.55, fat: 9.25, carbs: 14.08 },
    1.5: { grams: 55, kcal: 187.3, protein: 3.8, fat: 9.75, carbs: 21.08 },
    2: { grams: 70, kcal: 224.8, protein: 5.05, fat: 10.25, carbs: 28.08 },
  };
  for (const [n, want] of Object.entries(expected)) {
    const got = calc.calcEntryComponentTotals(breadItems(), +n);
    for (const k of Object.keys(want)) {
      assert.ok(Math.abs(got[k] - want[k]) < 0.01, `${n} portions ${k}: ${got[k]} vs ${want[k]}`);
    }
  }
});

test('baseline: saved add-on entry matches the stored entry shape', () => {
  const saved = calc.buildEntryComponentsForSave(breadItems(), 2);
  const stored = entries['e-bread-current'].components;
  assert.deepEqual(saved.slice(0, 2).map(({ name, ...rest }) => rest), stored.map(({ name, ...rest }) => rest));
  assert.equal(saved[2].enabled, false);
});

test('baseline: portions follow an entered total weight without the add-ons', () => {
  assert.equal(calc.calcPortionsFromTotalGrams(300, 10, 250), 1.16);
  assert.equal(calc.calcPortionsFromTotalGrams(100, 10, 30), 3);
});

// --- Plate ---

test('baseline: plate counts every enabled ingredient exactly as entered', () => {
  assert.equal(calc.isPlateComponents(products['p-plate'].components), true);
  assert.equal(calc.isPlateComponents(products['p-salad'].components), false);
  assert.deepEqual(calc.calcPlateTotals(products['p-plate'].components), {
    grams: 270, kcal: 363, protein: 43.2, fat: 5.8, carbs: 31.5,
  });
});

// --- Older record with both lists: counted as a dish, add-ons stay in the data ---

test('baseline: recipe part and stored add-on keep their own numbers', () => {
  const legacy = products['p-legacy-both'];
  const recipe = calc.calcCompositeNutrients(legacy.components, legacy.grams * 1.5);
  assert.deepEqual(recipe, { grams: 375, kcal: 434, protein: 18.8, fat: 12.8, carbs: 59.1 });
  const honey = calc.calcCompanionTotals({ grams: 0, kcal: 0, protein: 0, fat: 0, carbs: 0 },
    legacy.companions.map((c) => ({ ...c, item: products[c.id] })));
  assert.deepEqual(honey, { grams: 10, kcal: 30, protein: 0, fat: 0, carbs: 8.2 });
});

// --- Saved meal entries are never recounted ---

test('baseline: stored entries keep their totals', () => {
  for (const entry of fixtures.entries) {
    const before = clone(entry);
    const totals = calc.compositeTotals(entry.components);
    assert.ok(Math.abs(totals.grams - entry.grams) < 0.1, `${entry.id} grams`);
    assert.ok(Math.abs(totals.kcal - entry.kcal) < 1, `${entry.id} kcal`);
    assert.deepEqual(entry, before, `${entry.id} is not mutated`);
  }
});

test('baseline: an add-on of a legacy entry keeps its stored amount', () => {
  const legacy = entries['e-bread-legacy'].components[1];
  const read = calc.addonComponentFromEntry(legacy);
  assert.equal(read.grams, 20);
  assert.equal(read.kcal, 149.6);
});

// --- Stored data survives sanitizing and cloud mapping ---

test('baseline: product lists keep every known field through sanitizing', () => {
  const bread = products['p-bread'];
  assert.deepEqual(JSON.parse(JSON.stringify(sanitizeCompanionList(bread.companions))), bread.companions);

  const plate = JSON.parse(JSON.stringify(sanitizeComponentList(products['p-plate'].components)));
  assert.equal(plate.length, 3);
  assert.ok(plate.every((c) => c.plate === true));
  assert.equal(plate[2].enabled, false);
  assert.deepEqual(plate.map((c) => [c.id, c.grams, c.kcal]),
    [['i-buckwheat', 150, 165], ['i-chicken', 120, 198], ['i-sauce', 30, 60]]);

  const salad = JSON.parse(JSON.stringify(sanitizeComponentList(products['p-salad'].components)));
  assert.equal(salad.length, 4);
  assert.ok(salad.every((c) => c.plate === undefined));
  assert.equal(salad[3].enabled, false);
});

test('baseline: entry components keep base, portion, reference grams and plate flags', () => {
  for (const entry of fixtures.entries) {
    const got = JSON.parse(JSON.stringify(sanitizeEntryComponents(entry.components)));
    assert.deepEqual(got, entry.components, entry.id);
  }
});

test('baseline: cloud product row keeps both add-ons and ingredients of an older record', async () => {
  const sync = (await import('../../js/sync.js')).default;
  const prev = {
    a: globalThis.sanitizeCompanionList,
    b: globalThis.sanitizeComponentList,
    c: globalThis.sanitizeEntryComponents,
  };
  globalThis.sanitizeCompanionList = sanitizeCompanionList;
  globalThis.sanitizeComponentList = sanitizeComponentList;
  globalThis.sanitizeEntryComponents = sanitizeEntryComponents;
  try {
    const legacy = products['p-legacy-both'];
    const row = JSON.parse(JSON.stringify(sync.cloudProductRow(legacy, 'u1')));
    assert.deepEqual(row.companions, legacy.companions);
    assert.deepEqual(row.components.map((c) => [c.id, c.grams, c.kcal, c.enabled]),
      legacy.components.map((c) => [c.id, c.grams, c.kcal, c.enabled]));

    const plateRow = JSON.parse(JSON.stringify(sync.cloudProductRow(products['p-plate'], 'u1')));
    assert.ok(plateRow.components.every((c) => c.plate === true));

    for (const entry of fixtures.entries) {
      const food = { ...entry, name: 'Entry', meal: 'lunch', date: '2026-12-05', protein: 0, fat: 0, carbs: 0 };
      const foodRow = JSON.parse(JSON.stringify(sync.cloudFoodRow(food, 'u1')));
      assert.deepEqual(foodRow.components, entry.components, entry.id);
      assert.equal(foodRow.grams, entry.grams);
      assert.equal(foodRow.kcal, entry.kcal);
    }
  } finally {
    globalThis.sanitizeCompanionList = prev.a;
    globalThis.sanitizeComponentList = prev.b;
    globalThis.sanitizeEntryComponents = prev.c;
  }
});

// --- One entry calculation reproduces the baseline numbers ---

const lookup = (id) => products[id] || null;
const near = (got, want, label) => {
  assert.ok(Math.abs(got.grams - want.grams) <= 0.1, `${label} grams: ${got.grams} vs ${want.grams}`);
  assert.ok(Math.abs(got.kcal - want.kcal) <= 1, `${label} kcal: ${got.kcal} vs ${want.kcal}`);
  for (const k of ['protein', 'fat', 'carbs']) {
    assert.ok(Math.abs(got[k] - want[k]) <= 0.1, `${label} ${k}: ${got[k]} vs ${want[k]}`);
  }
};

test('calcProductEntry: simple product matches the baseline', () => {
  near(calc.calcProductEntry(products['p-apple'], { totalGrams: 150 }),
    { grams: 150, kcal: 78, protein: 0.5, fat: 0.3, carbs: 21 }, 'apple 150 g');
  near(calc.calcProductEntry(products['p-apple'], { portions: 1 }),
    { grams: 100, kcal: 52, protein: 0.3, fat: 0.2, carbs: 14 }, 'apple 1 portion');
});

test('calcProductEntry: composite dish matches the baseline for every portion count', () => {
  const expected = {
    0.5: { grams: 100, kcal: 48, protein: 0.9, fat: 3.6, carbs: 3.4 },
    1: { grams: 200, kcal: 96, protein: 1.7, fat: 7.3, carbs: 6.8 },
    1.5: { grams: 300, kcal: 145, protein: 2.6, fat: 10.9, carbs: 10.3 },
    2: { grams: 400, kcal: 193, protein: 3.4, fat: 14.6, carbs: 13.7 },
  };
  for (const [n, want] of Object.entries(expected)) {
    near(calc.calcProductEntry(products['p-salad'], { portions: +n }), want, `salad ${n}`);
  }
  const scaled = calc.calcProductEntry(products['p-salad'], { totalGrams: 300 }).components;
  assert.deepEqual(
    scaled.map((c) => [c.id, c.grams, c.kcal]),
    [['i-cucumber', 157.9, 23.7], ['i-tomato', 131.6, 26.3], ['i-oil', 10.5, 94.5], ['i-cheese', 0, 0]],
  );
});

test('calcProductEntry: add-on product matches the baseline and its stored entry', () => {
  const expected = {
    0.5: { grams: 25, kcal: 112.3, protein: 1.3, fat: 8.75, carbs: 7.08 },
    1: { grams: 40, kcal: 149.8, protein: 2.55, fat: 9.25, carbs: 14.08 },
    1.5: { grams: 55, kcal: 187.3, protein: 3.8, fat: 9.75, carbs: 21.08 },
    2: { grams: 70, kcal: 224.8, protein: 5.05, fat: 10.25, carbs: 28.08 },
  };
  for (const [n, want] of Object.entries(expected)) {
    near(calc.calcProductEntry(products['p-bread'], { portions: +n, lookup }), want, `bread ${n}`);
  }
  const saved = calc.calcProductEntry(products['p-bread'], { portions: 2, lookup }).components;
  const stored = entries['e-bread-current'].components;
  assert.deepEqual(saved.slice(0, 2).map(({ name, ...rest }) => rest), stored.map(({ name, ...rest }) => rest));
  assert.equal(saved[2].enabled, false);
  assert.equal(calc.calcProductEntry(products['p-bread'], { totalGrams: 100, lookup }).portions, 3);
});

test('calcProductEntry: plate matches the baseline and ignores portions', () => {
  for (const n of [0.5, 1, 2]) {
    const got = calc.calcProductEntry(products['p-plate'], { portions: n });
    assert.equal(got.portions, 1);
    near(got, { grams: 270, kcal: 363, protein: 43.2, fat: 5.8, carbs: 31.5 }, `plate ${n}`);
  }
});

test('calcProductEntry: an older record with ingredients and add-ons counts only the dish', () => {
  const got = calc.calcProductEntry(products['p-legacy-both'], { portions: 1.5, lookup });
  assert.equal(got.kind, 'dish');
  near(got, { grams: 375, kcal: 434, protein: 18.8, fat: 12.8, carbs: 59.1 }, 'legacy 1.5');
  assert.ok(got.components.every((c) => c.id !== 'p-honey'));
});

test('calcProductEntry does not change the products it reads', () => {
  const before = clone(fixtures);
  for (const p of fixtures.products) {
    calc.calcProductEntry(p, { portions: 2, lookup });
    calc.calcProductEntry(p, { totalGrams: 123, lookup });
  }
  assert.deepEqual(fixtures, before);
});

test('baseline: add-ons of a legacy recipe become ordinary ingredients', () => {
  const legacy = products['p-legacy-both'];
  assert.ok(legacy, 'legacy fixture present');
  const folded = calc.foldAddonsIntoRecipe(legacy, (id) => products[id] || null);
  assert.equal(folded.companions, undefined);
  assert.deepEqual(folded.components.map((c) => [c.id, c.grams]),
    [['i-oats', 50], ['i-milk', 200], ['p-honey', 10]]);
  assert.deepEqual([folded.grams, folded.kcal, folded.protein, folded.fat, folded.carbs],
    [260, 319, 12.5, 8.5, 47.6]);
  assert.equal(calc.productKind(folded), 'dish');
  assert.equal(calc.foldAddonsIntoRecipe(legacy, () => null), null);
  const off = { ...legacy, companions: [{ id: 'p-honey', grams: 10, on: false }] };
  assert.deepEqual(calc.foldAddonsIntoRecipe(off, (id) => products[id] || null).components.map((c) => c.id), ['i-oats', 'i-milk']);
  const plain = products['p-salad'];
  assert.equal(calc.foldAddonsIntoRecipe(plain, () => null), plain);
});
