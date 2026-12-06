import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const calc = require('../../js/calc-nutrition.js');

// --- 1. Basic formatting & parsing ---

test('normalizeNutritionNumber handles formats, whitespace, and boundary conditions', () => {
  assert.equal(calc.normalizeNutritionNumber('12,5'), '12.5');
  assert.equal(calc.normalizeNutritionNumber(' 12.50 '), '12.5');
  assert.equal(calc.normalizeNutritionNumber('1 250,5'), '1250.5');
  assert.equal(calc.normalizeNutritionNumber('1.250,5'), '1250.5');
  assert.equal(calc.normalizeNutritionNumber('12.346'), '12.35');
  assert.equal(calc.normalizeNutritionNumber('0'), '0');
  assert.equal(calc.normalizeNutritionNumber(''), '0');
  assert.equal(calc.normalizeNutritionNumber('abc'), '');
  assert.equal(calc.normalizeNutritionNumber('-10'), '');
  assert.equal(calc.normalizeNutritionNumber('10000'), '10000');
  assert.equal(calc.normalizeNutritionNumber('15000'), '');
});

test('parseImportedNutrition extracts values from Ukrainian and English text', () => {
  const uaText = `
    Харчова цінність на 100 г:
    Калорійність: 250 ккал
    Білки: 12,5 г
    Жири: 5,0 г
    Вуглеводи: 35,2 г
    Добова норма: 15% daily
  `;
  const uaRes = calc.parseImportedNutrition(uaText);
  assert.equal(uaRes.kcal, '250');
  assert.equal(uaRes.protein, '12.5');
  assert.equal(uaRes.fat, '5');
  assert.equal(uaRes.carbs, '35.2');

  const enText = `
    Nutrition Facts per 100g:
    Energy 180 kcal
    Protein 15.2 g
    Total Fat 4.5 g
    Total Carbohydrate 20.0 g
    % Daily Value: 10%
  `;
  const enRes = calc.parseImportedNutrition(enText);
  assert.equal(enRes.kcal, '180');
  assert.equal(enRes.protein, '15.2');
  assert.equal(enRes.fat, '4.5');
  assert.equal(enRes.carbs, '20');
});

test('calcFmt formats kcal as whole number and macros with 1 decimal', () => {
  assert.equal(calc.calcFmt('kcal', 254.7), '255');
  assert.equal(calc.calcFmt('kcal', 100.1), '100');
  assert.equal(calc.calcFmt('kcal', 0), '0');
  assert.equal(calc.calcFmt('protein', 12.34), '12.3');
  assert.equal(calc.calcFmt('protein', 0), '0');
  assert.equal(calc.calcFmt('fat', 5.0), '5');
  assert.equal(calc.calcFmt('carbs', 30.68), '30.7');
  assert.equal(calc.calcFmt('grams', 150.25), '150.3');
});

test('nutrientState evaluates intake brackets against goal at exact boundaries', () => {
  assert.equal(calc.nutrientState(89.9, 100), 'under');
  assert.equal(calc.nutrientState(90, 100), 'ok');
  assert.equal(calc.nutrientState(100, 100), 'ok');
  assert.equal(calc.nutrientState(110, 100), 'ok');
  assert.equal(calc.nutrientState(110.1, 100), 'high');
  assert.equal(calc.nutrientState(125, 100), 'high');
  assert.equal(calc.nutrientState(125.1, 100), 'over');
  assert.equal(calc.nutrientState(130, 100), 'over');
  assert.equal(calc.nutrientState(50, 0), 'over');
  assert.equal(calc.nutrientState(0, 0), 'ok');
});

// --- 2. Composite dishes (Складні страви) ---

test('compositeTotals sums enabled components and excludes disabled ones', () => {
  const components = [
    { id: '1', name: 'Буряк', grams: 150, kcal: 65, protein: 2.5, fat: 0.2, carbs: 14.0, enabled: true },
    { id: '2', name: 'Свинина', grams: 100, kcal: 160, protein: 18.0, fat: 9.5, carbs: 0.0, enabled: true },
    { id: '3', name: 'Сметана', grams: 30, kcal: 48, protein: 0.8, fat: 4.5, carbs: 1.1, enabled: false }
  ];

  const totals = calc.compositeTotals(components);
  assert.equal(totals.grams, 250);
  assert.equal(totals.kcal, 225);
  assert.equal(totals.protein, 20.5);
  assert.equal(totals.fat, 9.7);
  assert.equal(totals.carbs, 14.0);
});

test('compositeTotals handles all components disabled, empty array or null input without NaN', () => {
  const allDisabled = [
    { id: '1', name: 'Рис', grams: 100, kcal: 130, protein: 2.7, fat: 0.3, carbs: 28.0, enabled: false },
    { id: '2', name: 'Курка', grams: 100, kcal: 165, protein: 31.0, fat: 3.6, carbs: 0.0, enabled: false }
  ];
  assert.deepEqual(calc.compositeTotals(allDisabled), { grams: 0, kcal: 0, protein: 0, fat: 0, carbs: 0 });
  assert.deepEqual(calc.compositeTotals([]), { grams: 0, kcal: 0, protein: 0, fat: 0, carbs: 0 });
  assert.deepEqual(calc.compositeTotals(null), { grams: 0, kcal: 0, protein: 0, fat: 0, carbs: 0 });
  assert.deepEqual(calc.compositeTotals(undefined), { grams: 0, kcal: 0, protein: 0, fat: 0, carbs: 0 });
});

test('compositeTotals preserves floating-point precision on fractional grams and micro-nutrients', () => {
  const components = [
    { id: '1', name: 'Сіль/Спеції', grams: 0.5, kcal: 0, protein: 0.1, fat: 0.0, carbs: 0.1, enabled: true },
    { id: '2', name: 'Олія оливкова', grams: 12.3, kcal: 108.7, protein: 0.0, fat: 12.3, carbs: 0.0, enabled: true },
    { id: '3', name: 'Лимонний сік', grams: 7.7, kcal: 2.2, protein: 0.1, fat: 0.0, carbs: 0.5, enabled: true }
  ];

  const totals = calc.compositeTotals(components);
  assert.equal(totals.grams, 20.5); // 0.5 + 12.3 + 7.7
  assert.equal(totals.kcal, 111); // Math.round(110.9)
  assert.equal(totals.protein, 0.2); // 0.1 + 0.0 + 0.1
  assert.equal(totals.fat, 12.3);
  assert.equal(totals.carbs, 0.6);
});

test('compositeTotals handles zero calories, water, and missing or string nutrient fields safely', () => {
  const components = [
    { id: '1', name: 'Вода', grams: '250', kcal: '0', protein: '0', fat: '0', carbs: '0', enabled: true },
    { id: '2', name: 'Чайний лист', grams: 3, kcal: 1, enabled: true } // missing protein/fat/carbs
  ];
  const totals = calc.compositeTotals(components);
  assert.equal(totals.grams, 253);
  assert.equal(totals.kcal, 1);
  assert.equal(totals.protein, 0);
  assert.equal(totals.fat, 0);
  assert.equal(totals.carbs, 0);
});

test('scaleNutrients scales nutrition with boundary cases', () => {
  const nutrients = { kcal: 200, protein: 10, fat: 5, carbs: 28 };
  // Normal scale
  const scaled = calc.scaleNutrients(nutrients, 100, 250);
  assert.equal(scaled.grams, 250);
  assert.equal(scaled.kcal, 500);
  assert.equal(scaled.protein, 25);
  assert.equal(scaled.fat, 12.5);
  assert.equal(scaled.carbs, 70);

  // Target 0 grams: all nutrients become 0
  const zeroTarget = calc.scaleNutrients(nutrients, 100, 0);
  assert.deepEqual(zeroTarget, { grams: 0, kcal: 0, protein: 0, fat: 0, carbs: 0 });

  // Base 0 or negative: defaults to 100g base
  const zeroBase = calc.scaleNutrients(nutrients, 0, 50);
  assert.equal(zeroBase.grams, 50);
  assert.equal(zeroBase.kcal, 100);

  // Null/undefined nutrients
  const emptyNutrients = calc.scaleNutrients(null, 100, 150);
  assert.deepEqual(emptyNutrients, { grams: 150, kcal: 0, protein: 0, fat: 0, carbs: 0 });
});

test('scaleComponentGrams scales ingredient proportional to total dish weight with guards', () => {
  assert.equal(calc.scaleComponentGrams(150, 450, 900), 300);
  assert.equal(calc.scaleComponentGrams(100, 450, 225), 50);
  assert.equal(calc.scaleComponentGrams(33.3, 100, 200), 66.6);

  // Guard against non-positive totals (returns currentGrams unchanged)
  assert.equal(calc.scaleComponentGrams(50, 0, 100), 50);
  assert.equal(calc.scaleComponentGrams(50, 100, 0), 50);
  assert.equal(calc.scaleComponentGrams(50, -100, 200), 50);
});

// --- 3. Addons / Companions (Додатки до страв) ---

test('calcCompanionTotals computes base product with active and inactive companions', () => {
  const baseProduct = { name: 'Кава', grams: 150, kcal: 3, protein: 0.2, fat: 0, carbs: 0.4 };
  const companions = [
    {
      item: { name: 'Молоко 2.5%', grams: 100, kcal: 52, protein: 2.8, fat: 2.5, carbs: 4.7 },
      grams: 50,
      on: true
    },
    {
      item: { name: 'Цукор', grams: 100, kcal: 398, protein: 0, fat: 0, carbs: 99.8 },
      grams: 10,
      on: false // turned off
    }
  ];

  const totals = calc.calcCompanionTotals(baseProduct, companions);
  assert.equal(totals.grams, 200); // 150 + 50
  assert.equal(totals.kcal, 29); // 3 + 26
  assert.equal(totals.protein, 1.6); // 0.2 + 1.4
  assert.equal(totals.fat, 1.3); // 0 + 1.25 -> 1.3
  assert.equal(totals.carbs, 2.8); // 0.4 + 2.35 -> 2.8
});

test('calcCompanionTotals handles companion with default base grams and empty companions list', () => {
  const baseProduct = { name: 'Сирники', grams: 200, kcal: 360, protein: 28, fat: 16, carbs: 26 };
  // Empty companions
  assert.deepEqual(calc.calcCompanionTotals(baseProduct, []), {
    grams: 200,
    kcal: 360,
    protein: 28,
    fat: 16,
    carbs: 26
  });

  // Companion with grams: 0 uses item base grams
  const companionsWithZeroG = [
    {
      item: { name: 'Мед', grams: 20, kcal: 64, protein: 0.1, fat: 0, carbs: 16.5 },
      grams: 0, // falls back to base 20g
      on: true
    }
  ];
  const withHoney = calc.calcCompanionTotals(baseProduct, companionsWithZeroG);
  assert.equal(withHoney.grams, 220); // 200 + 20
  assert.equal(withHoney.kcal, 424); // 360 + 64
});

test('normalizeFoodComponentsForEntry preserves isBase flag for dishes with companions', () => {
  const components = [
    { id: '__base__', name: 'Кава', grams: 150, kcal: 3, protein: 0.2, fat: 0, carbs: 0.4, enabled: true, isBase: true },
    { id: 'milk', name: 'Молоко', grams: 50, kcal: 26, protein: 1.4, fat: 1.3, carbs: 2.4, enabled: true }
  ];

  // 1 portion, total 200g
  const result = calc.normalizeFoodComponentsForEntry(components, 1, 200, false);
  const base = result.find(c => c.id === '__base__');
  assert.ok(base);
  assert.equal(base.isBase, true);
  assert.equal(base.grams, 150);
  assert.equal(base.portion, 1);

  const addon = result.find(c => c.id === 'milk');
  assert.ok(addon);
  assert.equal(addon.grams, 50);
  assert.equal(addon.isBase, undefined);
});

test('normalizeFoodComponentsForEntry scales base when addon is disabled', () => {
  const components = [
    { id: '__base__', name: 'Кава', grams: 150, kcal: 3, protein: 0.2, fat: 0, carbs: 0.4, enabled: true, isBase: true },
    { id: 'milk', name: 'Молоко', grams: 50, kcal: 26, protein: 1.4, fat: 1.3, carbs: 2.4, enabled: false }
  ];

  // User orders black coffee (addon disabled): target is 150g
  const result = calc.normalizeFoodComponentsForEntry(components, 1, 150, false);
  const base = result.find(c => c.id === '__base__');
  assert.equal(base.grams, 150);
  assert.equal(base.enabled, true);

  const addon = result.find(c => c.id === 'milk');
  assert.equal(addon.grams, 50);
  assert.equal(addon.enabled, false);

  // compositeTotals on this output only counts the active coffee
  const totals = calc.compositeTotals(result);
  assert.equal(totals.grams, 150);
  assert.equal(totals.kcal, 3);
});

// --- 4. Portions & Fractional Portions (Дробові та нестандартні порції) ---

test('normalizeFoodComponentsForEntry scales components proportionally for fractional portions (0.5)', () => {
  const components = [
    { id: '1', name: 'Рис', grams: 100, kcal: 130, protein: 2.7, fat: 0.3, carbs: 28.0, enabled: true },
    { id: '2', name: 'Курка', grams: 100, kcal: 165, protein: 31.0, fat: 3.6, carbs: 0.0, enabled: true }
  ];

  // Half portion (0.5), target total for 1 portion is 200g
  const scaled = calc.normalizeFoodComponentsForEntry(components, 0.5, 200, false);
  const rice = scaled.find(c => c.id === '1');
  const chicken = scaled.find(c => c.id === '2');

  assert.equal(rice.portion, 0.5);
  assert.equal(rice.baseGrams, 100);
  assert.equal(rice.grams, 50); // 100 * 0.5
  assert.equal(rice.kcal, 65); // 130 * 0.5

  assert.equal(chicken.portion, 0.5);
  assert.equal(chicken.baseGrams, 100);
  assert.equal(chicken.grams, 50); // 100 * 0.5
  assert.equal(chicken.protein, 15.5); // 31.0 * 0.5
  assert.equal(chicken.fat, 1.8); // 3.6 * 0.5

  const totals = calc.compositeTotals(scaled);
  assert.equal(totals.grams, 100);
  assert.equal(totals.kcal, 148); // Math.round(65 + 82.5)
});

test('normalizeFoodComponentsForEntry handles quarter (0.25) and one-third (0.33) portions', () => {
  const components = [
    { id: '1', name: 'Вівсянка', grams: 120, kcal: 140, protein: 4.8, fat: 2.8, carbs: 24.0, enabled: true }
  ];

  // Quarter portion (0.25)
  const quarter = calc.normalizeFoodComponentsForEntry(components, 0.25, 120, false);
  assert.equal(quarter[0].grams, 30);
  assert.equal(quarter[0].kcal, 35);
  assert.equal(quarter[0].protein, 1.2);
  assert.equal(quarter[0].fat, 0.7);
  assert.equal(quarter[0].carbs, 6.0);

  // One-third portion (0.33)
  const third = calc.normalizeFoodComponentsForEntry(components, 0.33, 120, false);
  assert.equal(third[0].grams, 39.6);
  assert.equal(third[0].kcal, 46.2);
  assert.equal(third[0].protein, 1.6);
});

test('normalizeFoodComponentsForEntry falls back to 1 portion when portion is 0 or negative', () => {
  const components = [
    { id: '1', name: 'Яблуко', grams: 150, kcal: 78, protein: 0.6, fat: 0.3, carbs: 20.7, enabled: true }
  ];

  const zeroPortion = calc.normalizeFoodComponentsForEntry(components, 0, 150, false);
  assert.equal(zeroPortion[0].portion, 1);
  assert.equal(zeroPortion[0].grams, 150);

  const negPortion = calc.normalizeFoodComponentsForEntry(components, -2, 150, false);
  assert.equal(negPortion[0].portion, 1);
  assert.equal(negPortion[0].grams, 150);
});

test('normalizeFoodComponentsForEntry handles absolute mode correctly', () => {
  // When absolute: true, the input grams already represent the total across portions
  const components = [
    { id: '1', name: 'Суп', grams: 500, kcal: 300, protein: 15, fat: 10, carbs: 35, enabled: true }
  ];

  // 2 portions, already 500g total: base per portion is 250g
  const result = calc.normalizeFoodComponentsForEntry(components, 2, 250, true);
  assert.equal(result[0].portion, 2);
  assert.equal(result[0].baseGrams, 250);
  assert.equal(result[0].grams, 500);
  assert.equal(result[0].kcal, 300);
});

test('normalizeFoodComponentsForEntry handles all components disabled without division by zero', () => {
  const components = [
    { id: '1', name: 'A', grams: 100, kcal: 100, protein: 10, fat: 5, carbs: 10, enabled: false }
  ];
  const result = calc.normalizeFoodComponentsForEntry(components, 1, 100, false);
  assert.equal(result[0].grams, 100);
  assert.equal(result[0].enabled, false);
  assert.ok(Number.isFinite(result[0].grams));
  assert.ok(Number.isFinite(result[0].kcal));
});

// --- 5. Goal calculations (Цільові плани та макроси) ---

test('planFloor returns proper minimum for sex', () => {
  assert.equal(calc.planFloor({ sex: 'female' }), 1200);
  assert.equal(calc.planFloor({ sex: 'male' }), 1500);
  assert.equal(calc.planFloor({}), 1500);
  assert.equal(calc.planFloor(null), 1500);
});

test('calcProteinTarget handles deficit, maintenance, surplus and zero weight', () => {
  // Deficit: target 65kg < weight 70kg -> ref is min(70, 65 * 1.15) = 70
  const deficit = calc.calcProteinTarget(70, 65);
  assert.equal(deficit, 126); // 1.8 * 70

  // Big deficit: target 50kg < weight 90kg -> ref = min(90, 50 * 1.15) = 57.5 -> 1.8 * 57.5 = 103.5
  const bigDeficit = calc.calcProteinTarget(90, 50);
  assert.ok(Math.abs(bigDeficit - 103.5) < 0.001);

  // Surplus / Maintenance: target 80kg >= weight 75kg -> ref = 75 -> 1.8 * 75 = 135
  const surplus = calc.calcProteinTarget(75, 80);
  assert.equal(surplus, 135);

  // Zero or negative weight
  assert.equal(calc.calcProteinTarget(0, 70), 0);
  assert.equal(calc.calcProteinTarget(-10, 70), 0);
});

test('calcMacrosFor distributes calories correctly across low, normal and high intakes', () => {
  // Normal 2000 kcal
  const macros = calc.calcMacrosFor(2000, 120, 120);
  assert.equal(macros.protein, 120);
  assert.equal(macros.fat, 60); // 2000 * 0.27 / 9
  assert.equal(macros.carbs, 245); // (2000 - 480 - 540) / 4 = 980 / 4 = 245

  // Custom protein clamped to max 40% of calories
  // At 1000 kcal, max protein is 1000 * 0.4 / 4 = 100g. If custom is 150g -> clamped to 100g.
  const clamped = calc.calcMacrosFor(1000, 150, 80);
  assert.equal(clamped.protein, 100);
  assert.equal(clamped.fat, 30); // 1000 * 0.27 / 9
  assert.equal(clamped.carbs, 83); // (1000 - 400 - 270) / 4 = 330 / 4 = 82.5 -> 83

  // Low deficit 800 kcal: non-negative carbs guaranteed
  const low = calc.calcMacrosFor(800, 70, 70);
  assert.ok(low.protein > 0);
  assert.ok(low.fat > 0);
  assert.ok(low.carbs >= 0);
});


test("compositeDishBaseGrams returns product grams or sum of components", () => {
  assert.equal(calc.compositeDishBaseGrams({ grams: 250 }), 250);
  assert.equal(calc.compositeDishBaseGrams({ components: [{ grams: 60 }, { grams: 40 }] }), 100);
  assert.equal(calc.compositeDishBaseGrams({}), 100);
});

test("calcCompositeNutrients distributes portion grams and nutrients based on active ingredient ratio", () => {
  const comps = [
    { id: "beet", name: "Beet", grams: 60, kcal: 26, protein: 1, fat: 0.1, carbs: 5.8, enabled: true },
    { id: "mayo", name: "Mayonnaise", grams: 20, kcal: 136, protein: 0.2, fat: 15, carbs: 0.5, enabled: true },
    { id: "sauce", name: "Sauce", grams: 20, kcal: 20, protein: 0.5, fat: 1, carbs: 2, enabled: true },
  ];

  // 100g portion with all 3: 60%, 20%, 20%
  const res100 = calc.calcCompositeNutrients(comps, 100);
  assert.equal(res100.grams, 100);
  assert.equal(res100.kcal, 182);

  // 200g portion with all 3: exactly double
  const res200 = calc.calcCompositeNutrients(comps, 200);
  assert.equal(res200.grams, 200);
  assert.equal(res200.kcal, 364);

  // When only Beet is enabled: occupies 100% of portion
  comps[1].enabled = false;
  comps[2].enabled = false;
  const resOnlyBeet100 = calc.calcCompositeNutrients(comps, 100);
  assert.equal(resOnlyBeet100.grams, 100);
  // 60g beet = 26 kcal -> 100g = 26 * 100 / 60 = 43.33 -> 43 kcal
  assert.equal(resOnlyBeet100.kcal, 43);

  const resOnlyBeet200 = calc.calcCompositeNutrients(comps, 200);
  assert.equal(resOnlyBeet200.grams, 200);
  // 200g = 26 * 200 / 60 = 86.67 -> 87 kcal
  assert.equal(resOnlyBeet200.kcal, 87);
});

test("scaleCompositeComponents returns scaled component entries for saving", () => {
  const comps = [
    { id: "beet", name: "Beet", grams: 60, kcal: 26, protein: 1, fat: 0.1, carbs: 5.8, enabled: true },
    { id: "mayo", name: "Mayonnaise", grams: 20, kcal: 136, protein: 0.2, fat: 15, carbs: 0.5, enabled: false },
  ];
  const scaled = calc.scaleCompositeComponents(comps, 200);
  assert.equal(scaled[0].grams, 200);
  assert.equal(scaled[0].bowlGrams, 60);
  assert.equal(Math.round(scaled[0].kcal), 87);
  assert.equal(scaled[1].grams, 0);
  assert.equal(scaled[1].bowlGrams, 20);
});

// --- Product with add-ons: add-ons never scale with the portions of the main product ---

const addonItems = () => [
  { id: '__base__', isBase: true, name: 'Borscht', enabled: true, grams: 100, refGrams: 100, kcal: 40, protein: 2, fat: 1, carbs: 5 },
  { id: 'bread', name: 'Bread', enabled: true, grams: 30, refGrams: 30, kcal: 75, protein: 2.4, fat: 0.9, carbs: 14 },
  { id: 'cream', name: 'Sour cream', enabled: false, grams: 20, refGrams: 20, kcal: 40, protein: 0.6, fat: 4, carbs: 0.8 },
];

test('entry totals scale only the main product with the portions', () => {
  for (const [n, kcal, grams] of [[1, 115, 130], [2, 155, 230], [0.5, 95, 80], [3, 195, 330]]) {
    const t = calc.calcEntryComponentTotals(addonItems(), n);
    assert.equal(Math.round(t.kcal), kcal, `kcal for ${n} portions`);
    assert.equal(Math.round(t.grams * 10) / 10, grams, `grams for ${n} portions`);
  }
});

test('add-on amounts entered by the user are counted exactly, in any number of portions', () => {
  const items = addonItems();
  items[1].grams = 60;
  const one = calc.calcEntryComponentTotals(items, 1);
  const four = calc.calcEntryComponentTotals(items, 4);
  assert.equal(Math.round(one.kcal), 190);
  assert.equal(Math.round(four.kcal), 310);
  assert.equal(Math.round((four.kcal - one.kcal)), 120);
});

test('a disabled add-on is not counted and an enabled one is', () => {
  const items = addonItems();
  items[2].enabled = true;
  assert.equal(Math.round(calc.calcEntryComponentTotals(items, 2).kcal), 195);
});

test('saved components keep add-ons absolute and multiply only the main product', () => {
  const saved = calc.buildEntryComponentsForSave(addonItems(), 2);
  const base = saved.find(c => c.isBase), bread = saved.find(c => c.id === 'bread');
  assert.equal(base.grams, 200);
  assert.equal(base.kcal, 80);
  assert.equal(base.portion, 2);
  assert.equal(bread.grams, 30);
  assert.equal(bread.kcal, 75);
  assert.equal('portion' in bread, false);
  assert.equal(bread.baseGrams, 30);
});

test('saved components are not changed by saving again with another number of portions', () => {
  const items = addonItems();
  const saved = calc.buildEntryComponentsForSave(items, 3);
  const loaded = saved.map(c => c.isBase
    ? { ...items[0], grams: 100, refGrams: 100 }
    : { ...calc.addonComponentFromEntry(c), refGrams: c.grams });
  const again = calc.buildEntryComponentsForSave(loaded, 3);
  assert.deepEqual(again.map(c => [c.id, c.grams, c.kcal]), saved.map(c => [c.id, c.grams, c.kcal]));
});

test('an add-on of an entry saved by an older version keeps its stored amount', () => {
  const legacy = { id: 'bread', name: 'Bread', grams: 60, kcal: 150, protein: 4.8, fat: 1.8, carbs: 28, enabled: true, portion: 2, baseGrams: 30 };
  const loaded = calc.addonComponentFromEntry(legacy);
  assert.equal(loaded.grams, 60);
  assert.equal(loaded.kcal, 150);
});

test('portions are derived from the entered total weight without the add-ons', () => {
  assert.equal(calc.calcPortionsFromTotalGrams(230, 30, 100), 2);
  assert.equal(calc.calcPortionsFromTotalGrams(130, 30, 100), 1);
  assert.equal(calc.calcPortionsFromTotalGrams(0, 30, 100), 0);
  assert.equal(calc.calcPortionsFromTotalGrams(50, 80, 100), 0);
});

test('composite dish ingredients all scale with the portions', () => {
  const dish = [
    { id: 'a', name: 'Beet', enabled: true, grams: 60, refGrams: 60, kcal: 26, protein: 1, fat: 0.1, carbs: 5.8 },
    { id: 'b', name: 'Mayo', enabled: true, grams: 20, refGrams: 20, kcal: 136, protein: 0.2, fat: 15, carbs: 0.5 },
  ];
  assert.equal(calc.entryHasBaseComponent(dish), false);
  const one = calc.calcEntryComponentTotals(dish, 1), two = calc.calcEntryComponentTotals(dish, 2);
  assert.equal(Math.round(two.kcal), Math.round(one.kcal * 2));
  const saved = calc.buildEntryComponentsForSave(dish, 2);
  assert.deepEqual(saved.map(c => c.grams), [120, 40]);
  assert.deepEqual(saved.map(c => c.portion), [2, 2]);
});

test('composite normalization keeps scaling every ingredient with the portions', () => {
  const comps = [
    { id: 'a', name: 'Beet', grams: 60, kcal: 26, protein: 1, fat: 0.1, carbs: 5.8, enabled: true },
    { id: 'b', name: 'Mayo', grams: 20, kcal: 136, protein: 0.2, fat: 15, carbs: 0.5, enabled: true },
  ];
  const out = calc.normalizeFoodComponentsForEntry(comps, 2, 80, false);
  assert.deepEqual(out.map(c => c.grams), [120, 40]);
  assert.deepEqual(out.map(c => c.portion), [2, 2]);
});

test('a plate counts every enabled ingredient exactly as entered', () => {
  const plate = [
    { id: 'a', name: 'Buckwheat', grams: 150, baseGrams: 100, baseKcal: 110, baseProtein: 4.2, baseFat: 1.1, baseCarbs: 21.3, enabled: true, plate: true },
    { id: 'b', name: 'Chicken', grams: 120, kcal: 192, protein: 28.8, fat: 4.8, carbs: 0, enabled: true, plate: true },
    { id: 'c', name: 'Sauce', grams: 30, kcal: 90, protein: 0, fat: 9, carbs: 2, enabled: false, plate: true },
  ];
  assert.equal(calc.isPlateComponents(plate), true);
  const built = calc.buildPlateComponents(plate);
  assert.deepEqual(built.map(c => c.grams), [150, 120, 30]);
  assert.deepEqual(built.map(c => c.kcal), [165, 192, 90]);
  assert.ok(built.every(c => c.plate === true && c.baseGrams === c.grams));
  assert.deepEqual(calc.calcPlateTotals(plate), { grams: 270, kcal: 357, protein: 35.1, fat: 6.5, carbs: 32 });
});

test('changing one plate ingredient changes only that ingredient', () => {
  const plate = [
    { id: 'a', name: 'Rice', grams: 100, kcal: 130, protein: 2.7, fat: 0.3, carbs: 28, enabled: true },
    { id: 'b', name: 'Cucumber', grams: 100, kcal: 15, protein: 0.7, fat: 0.1, carbs: 3.6, enabled: true },
  ];
  const before = calc.buildPlateComponents(plate);
  const after = calc.buildPlateComponents([{ ...plate[0], grams: 200, baseGrams: 100 }, plate[1]]);
  assert.equal(after[0].kcal, 260);
  assert.deepEqual(after[1], before[1]);
  assert.equal(calc.calcPlateTotals([{ ...plate[0], grams: 200, baseGrams: 100 }, plate[1]]).grams, 300);
});

test('a plate ingredient set to zero grams keeps its nutrition reference', () => {
  const plate = [{ id: 'a', name: 'Rice', grams: 0, baseGrams: 100, baseKcal: 130, baseProtein: 2.7, baseFat: 0.3, baseCarbs: 28, enabled: true }];
  const built = calc.buildPlateComponents(plate);
  assert.equal(built[0].grams, 0);
  assert.equal(built[0].kcal, 0);
  assert.equal(built[0].baseGrams, 100);
  assert.equal(built[0].baseKcal, 130);
  const restored = calc.buildPlateComponents([{ ...built[0], grams: 50 }]);
  assert.equal(restored[0].kcal, 65);
  assert.equal(restored[0].carbs, 14);
});

test('the plate flag can be set and removed without touching ingredient values', () => {
  const comps = [{ id: 'a', name: 'Oats', grams: 60, kcal: 230, enabled: true }];
  const marked = calc.withPlateFlag(comps, true);
  assert.equal(calc.isPlateComponents(marked), true);
  const cleared = calc.withPlateFlag(marked, false);
  assert.equal(calc.isPlateComponents(cleared), false);
  assert.deepEqual(cleared, comps);
  assert.equal(calc.isPlateComponents(comps), false);
});

test('productKind names every baseline product kind', () => {
  const fixtures = require('../fixtures/products-baseline.json');
  for (const p of fixtures.products) {
    assert.equal(calc.productKind(p), p.kind, p.id);
  }
});

test('productKind handles empty, missing and malformed lists', () => {
  assert.equal(calc.productKind(null), 'simple');
  assert.equal(calc.productKind({}), 'simple');
  assert.equal(calc.productKind({ components: [], companions: [] }), 'simple');
  assert.equal(calc.productKind({ components: 'x', companions: null }), 'simple');
  assert.equal(calc.productKind({ components: [null, 5] }), 'simple');
  assert.equal(calc.productKind({ companions: [{ id: 'a', grams: 10 }] }), 'addons');
  assert.equal(calc.productKind({ components: [{ id: 'a', grams: 10 }] }), 'dish');
  assert.equal(calc.productKind({ components: [{ id: 'a', grams: 10, plate: true }] }), 'plate');
  assert.equal(calc.productKind({ components: [{ id: 'a', grams: 10, plate: true }], companions: [{ id: 'b', grams: 5 }] }), 'plate');
  assert.equal(calc.productKind({ components: [{ id: 'a', grams: 10 }], companions: [{ id: 'b', grams: 5 }] }), 'dish');
});

test('product kind groups keep the dish and add-on rules', () => {
  const kinds = ['simple', 'addons', 'dish', 'plate'];
  assert.deepEqual(kinds.filter(calc.productKindHasComponents), ['dish', 'plate']);
  assert.deepEqual(kinds.filter(calc.productKindHasCompanions), ['addons']);
  assert.deepEqual(kinds.filter(calc.productKindIsCompositeDish), ['dish', 'plate']);
});

test('calcProductEntry applies overrides only to the entry', () => {
  const salad = {
    grams: 200,
    components: [
      { id: 'a', name: 'A', grams: 100, kcal: 100, protein: 10, fat: 0, carbs: 0 },
      { id: 'b', name: 'B', grams: 100, kcal: 300, protein: 0, fat: 30, carbs: 0 },
    ],
  };
  const off = calc.calcProductEntry(salad, { totalGrams: 200, overrides: { b: { enabled: false } } });
  assert.deepEqual([off.grams, off.kcal, off.protein, off.fat], [200, 200, 20, 0]);
  assert.equal(salad.components[1].enabled, undefined);

  const plate = calc.calcProductEntry(salad, { plate: true, overrides: { a: { grams: 50 } } });
  assert.equal(plate.kind, 'dish');
  assert.equal(plate.portions, 1);
  assert.deepEqual([plate.grams, plate.kcal], [150, 350]);
  assert.ok(plate.components.every((c) => c.plate === true));

  const plateAsDish = calc.calcProductEntry(
    { components: calc.withPlateFlag(salad.components, true) },
    { plate: false, totalGrams: 100 },
  );
  assert.deepEqual([plateAsDish.grams, plateAsDish.kcal], [100, 200]);
});

test('calcProductEntry counts an entered weight of zero as zero', () => {
  const salad = { grams: 200, components: [{ id: 'a', grams: 100, kcal: 100 }] };
  const got = calc.calcProductEntry(salad, { totalGrams: 0 });
  assert.deepEqual([got.grams, got.kcal], [0, 0]);
  const apple = calc.calcProductEntry({ grams: 100, kcal: 52 }, { totalGrams: '' });
  assert.deepEqual([apple.grams, apple.kcal, apple.portions], [100, 52, 1]);
});

test('calcProductEntry add-ons: overrides, missing products and entered total weight', () => {
  const items = { butter: { name: 'Butter', grams: 100, kcal: 700, protein: 0, fat: 80, carbs: 0 } };
  const bread = {
    name: 'Bread', grams: 30, kcal: 75, protein: 2.5, fat: 1, carbs: 14,
    companions: [{ id: 'butter', grams: 10, on: true }, { id: 'gone', grams: 5, on: true }],
  };
  const lookup = (id) => items[id] || null;
  const one = calc.calcProductEntry(bread, { portions: 1, lookup });
  assert.deepEqual([one.grams, one.kcal], [40, 145]);
  assert.equal(one.components.length, 2);
  const more = calc.calcProductEntry(bread, { portions: 2, lookup, overrides: { butter: { grams: 20 } } });
  assert.deepEqual([more.grams, more.kcal], [80, 290]);
  assert.equal(bread.companions[0].grams, 10);
  const byWeight = calc.calcProductEntry(bread, { totalGrams: 70, lookup });
  assert.equal(byWeight.portions, 2);
  const noAddon = calc.calcProductEntry(bread, { portions: 1, lookup, overrides: { butter: { enabled: false } } });
  assert.deepEqual([noAddon.grams, noAddon.kcal], [30, 75]);
});

test('calcProductEntry add-ons: the total kcal is rounded once, not summed from rounded parts', () => {
  const items = {
    milk: { name: 'Milk', grams: 100, kcal: 61, protein: 3.2, fat: 3.3, carbs: 4.7 },
    sugar: { name: 'Sugar', grams: 100, kcal: 387, protein: 0, fat: 0, carbs: 99.8 },
  };
  const coffee = {
    name: 'Coffee', grams: 100, kcal: 2.3, protein: 0.3, fat: 0, carbs: 0,
    companions: [{ id: 'milk', grams: 30 }, { id: 'sugar', grams: 5 }],
  };
  const got = calc.calcProductEntry(coffee, { portions: 1.5, lookup: (id) => items[id] || null });
  // 3.45 + 18.3 + 19.35 = 41.1; adding the rounded parts (3 + 18 + 19) would give 40.
  assert.equal(got.kcal, 41);
  assert.equal(got.grams, 185);
  assert.deepEqual(got.components.map((c) => [c.id, c.grams, c.kcal, c.portion]),
    [['__base__', 150, 3.5, 1.5], ['milk', 30, 18.3, undefined], ['sugar', 5, 19.4, undefined]]);
});

test('calcProductEntry dish with entry overrides matches the recipe calculation', () => {
  const comps = [
    { id: 'a', name: 'A', grams: 120, baseGrams: 120, baseKcal: 150, baseProtein: 4, baseFat: 1, baseCarbs: 30, kcal: 150 },
    { id: 'b', name: 'B', grams: 80, baseGrams: 80, baseKcal: 40, baseProtein: 1, baseFat: 0, baseCarbs: 8, kcal: 40 },
  ];
  const overrides = { a: { grams: 90 }, b: { enabled: false } };
  const manual = comps.map((c) => ({ ...c, grams: overrides[c.id].grams ?? c.grams, enabled: overrides[c.id].enabled ?? true }));
  const got = calc.calcProductEntry({ components: comps }, { totalGrams: 250, plate: false, overrides });
  const want = calc.calcCompositeNutrients(manual, 250);
  assert.deepEqual([got.grams, got.kcal, got.protein, got.fat, got.carbs],
    [want.grams, want.kcal, want.protein, want.fat, want.carbs]);
  assert.deepEqual(got.components, calc.scaleCompositeComponents(manual, 250));
  const plate = calc.calcProductEntry({ components: comps }, { plate: true, overrides });
  assert.deepEqual(plate.components, calc.buildPlateComponents(manual));
  const pt = calc.calcPlateTotals(plate.components);
  assert.deepEqual([plate.grams, plate.kcal, plate.protein], [pt.grams, pt.kcal, pt.protein]);
});

test('addonsToIngredients: main product and every add-on become ingredients', () => {
  const items = { milk: { name: 'Milk', grams: 100, kcal: 60, protein: 3, fat: 3, carbs: 5 } };
  let n = 0;
  const got = calc.addonsToIngredients(
    { name: 'Coffee', grams: 150, kcal: 2, protein: 0.2, fat: 0, carbs: 0.3 },
    [{ id: 'milk', grams: 50, on: false }, { id: 'gone', grams: 5 }],
    (id) => items[id] || null, () => 'main' + n++, true);
  assert.deepEqual(got.map((c) => [c.id, c.name, c.grams, c.kcal, c.enabled, c.plate]),
    [['main0', 'Coffee', 150, 2, true, true], ['milk', 'Milk', 50, 30, false, true]]);
});

test('ingredientsToAddons: first checked ingredient is the main product, the rest are add-ons', () => {
  const saved = { beet: { id: 'beet', name: 'Beet', grams: 100, kcal: 40 } };
  let n = 0;
  const got = calc.ingredientsToAddons([
    { id: 'x1', name: 'Mayo', grams: 20, kcal: 130, enabled: false },
    { id: 'x2', name: 'Potato', grams: 60, kcal: 50, protein: 1, fat: 0, carbs: 11, enabled: true },
    { id: 'x3', name: 'beet', grams: 30, kcal: 12, enabled: true },
  ], (id) => saved[id] || null, (name) => Object.values(saved).find((p) => p.name.toLowerCase() === name.toLowerCase()) || null, () => 'new' + n++);
  assert.deepEqual(got.main, { name: 'Potato', grams: 60, kcal: 50, protein: 1, fat: 0, carbs: 11 });
  assert.deepEqual(got.companions, [{ id: 'new0', grams: 20, on: false }, { id: 'beet', grams: 30, on: true }]);
  assert.equal(got.created.length, 1);
  assert.deepEqual([got.created[0].name, got.created[0].grams, got.created[0].kcal], ['Mayo', 20, 130]);
});

test('ingredientsToAddons: the chosen ingredient becomes the main product', () => {
  const got = calc.ingredientsToAddons([
    { id: 'a', name: 'Rice', grams: 200, kcal: 260, enabled: true },
    { id: 'b', name: 'Beef', grams: 100, kcal: 250, enabled: true },
  ], () => null, () => null, () => 'n', 'b');
  assert.equal(got.main.name, 'Beef');
  assert.deepEqual(got.companions, [{ id: 'n', grams: 200, on: true }]);
});

test('dishProductTotals stores a recipe dish per 100 g and a plate as its sum', () => {
  const comps = [
    { id: 'a', grams: 300, kcal: 390, protein: 8, fat: 2, carbs: 84 },
    { id: 'b', grams: 100, kcal: 250, protein: 26, fat: 15, carbs: 0 },
    { id: 'c', grams: 50, kcal: 500, protein: 0, fat: 50, carbs: 0, enabled: false }
  ];
  assert.deepEqual(calc.dishProductTotals(comps), { grams: 100, kcal: 160, protein: 8.5, fat: 4.3, carbs: 21 });
  assert.deepEqual(calc.dishProductTotals(comps.map((c) => ({ ...c, plate: true }))), { grams: 400, kcal: 640, protein: 34, fat: 17, carbs: 84 });
  // Per 100 g the recipe counts the same for any eaten weight.
  const per100 = calc.dishProductTotals(comps);
  assert.equal(calc.calcProductEntry({ ...per100, components: comps }, { totalGrams: 200 }).kcal, 320);
});

test('productMainName uses the main product name, else the product name', () => {
  assert.equal(calc.productMainName({ name: 'Beetroot with mayo', mainName: ' Beetroot ' }), 'Beetroot');
  assert.equal(calc.productMainName({ name: 'Coffee', mainName: '  ' }), 'Coffee');
  assert.equal(calc.productMainName(null), '');
  const e = calc.calcProductEntry({ name: 'Beetroot with mayo', mainName: 'Beetroot', grams: 100, kcal: 40, protein: 1, fat: 0, carbs: 9, companions: [{ id: 'm', grams: 20 }] }, { portions: 1, lookup: () => ({ id: 'm', name: 'Mayo', grams: 100, kcal: 680, protein: 1, fat: 75, carbs: 1 }) });
  assert.equal(e.components[0].name, 'Beetroot');
});
