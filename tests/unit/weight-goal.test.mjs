import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const htmlPath = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../index.html');
const html = fs.readFileSync(htmlPath, 'utf8');

// Extract the functions from index.html to test them directly in their actual implementation
function extractFunction(name) {
  const match = html.match(new RegExp(`function\\s+${name}\\s*\\([\\s\\S]*?\\n      \\}`));
  if (!match) throw new Error(`Could not find function ${name} in index.html`);
  return match[0];
}

const getProfileBasePaceCode = extractFunction('getProfileBasePace');
const lowerWeightPlanRecommendationCode = extractFunction('lowerWeightPlanRecommendation');
const weightPlanReviewDueCode = extractFunction('weightPlanReviewDue');
const weightGoalMacroValuesCode = extractFunction('weightGoalMacroValues');

const sandbox = {
  ageOf: (p) => p.age || 35,
  isPediatricProfile: (p) => (p.age != null && p.age < 18),
  isMaintenance: (p) => false,
  proteinTarget: (p) => 150,
  latestActiveWeight: () => null,
  formulaRecommendation: (p) => {
    const weight = Number(p.calculationWeight) || Number(p.currentWeight) || 0;
    const af = { low: 1.2, light: 1.375, moderate: 1.55, high: 1.725 }[p.activity] || 1.2;
    const bmr = 10 * weight + 6.25 * (p.height || 175) - 5 * 35 + (p.sex === 'male' ? 5 : -161);
    const tdee = Math.round(bmr * af);
    const pct = [10, 20, 25].includes(+p.pace) ? +p.pace : 20;
    const kcal = Math.round(tdee * (1 - pct / 100));
    return {
      kcal,
      protein: Math.round(weight * 1.8),
      fat: Math.round((kcal * 0.27) / 9),
      carbs: Math.round((kcal - weight * 1.8 * 4 - Math.round((kcal * 0.27) / 9) * 9) / 4),
      maintenance: false,
    };
  },
  state: { prefs: {} },
  Number,
  Math,
  Array,
};

vm.createContext(sandbox);
vm.runInContext(`${getProfileBasePaceCode}; ${lowerWeightPlanRecommendationCode}; ${weightPlanReviewDueCode}; ${weightGoalMacroValuesCode};`, sandbox);

test('getProfileBasePace correctly identifies base pace', () => {
  assert.equal(sandbox.getProfileBasePace({ pace: 10 }), 10);
  assert.equal(sandbox.getProfileBasePace({ pace: 25 }), 25);
  assert.equal(sandbox.getProfileBasePace({ pace: 'custom_78.5', basePace: 25 }), 25);
  assert.equal(sandbox.getProfileBasePace({
    pace: 'custom_78.5',
    customPaces: [{ id: 'custom_78.5', basePace: 10 }]
  }), 10);
  assert.equal(sandbox.getProfileBasePace({ pace: 'custom_unknown' }), 20);
});

test('weightPlanReviewDue triggers whenever recommended < current, even under 10 kcal difference', () => {
  assert.equal(sandbox.weightPlanReviewDue(2000, 1995), true); // 5 kcal difference
  assert.equal(sandbox.weightPlanReviewDue(2000, 1999), true); // 1 kcal difference
  assert.equal(sandbox.weightPlanReviewDue(2000, 1990), true); // 10 kcal difference
  assert.equal(sandbox.weightPlanReviewDue(2000, 2000), false);
  assert.equal(sandbox.weightPlanReviewDue(2000, 2010), false);
  assert.equal(sandbox.weightPlanReviewDue(0, 1900), false);
  assert.equal(sandbox.weightPlanReviewDue(2000, 0), false);
});

test('lowerWeightPlanRecommendation suggests lower calories when weigh-in decreases', () => {
  sandbox.state.prefs = {
    sex: 'male',
    age: 35,
    height: 175,
    activity: 'moderate',
    currentWeight: 80,
    targetWeight: 70,
    pace: 20,
    kcal: 2138,
  };
  const rec = sandbox.lowerWeightPlanRecommendation(79.5);
  assert.ok(rec, 'Recommendation should be returned for lower weight');
  assert.equal(rec.weight, 79.5);
  assert.ok(rec.kcal < 2138, 'Recommended kcal should be below current 2138');
  assert.equal(sandbox.weightPlanReviewDue(sandbox.state.prefs.kcal, rec.kcal), true);
});

test('lowerWeightPlanRecommendation returns null when weigh-in increases or equals', () => {
  sandbox.state.prefs = {
    sex: 'male',
    age: 35,
    height: 175,
    activity: 'moderate',
    currentWeight: 80,
    targetWeight: 70,
    pace: 20,
    kcal: 2138,
  };
  assert.equal(sandbox.lowerWeightPlanRecommendation(80), null);
  assert.equal(sandbox.lowerWeightPlanRecommendation(81), null);
});

test('lowerWeightPlanRecommendation continues offering updates after accepting custom pace', () => {
  // User previously accepted 79.5kg proposal
  sandbox.state.prefs = {
    sex: 'male',
    age: 35,
    height: 175,
    activity: 'moderate',
    currentWeight: 80,
    targetWeight: 70,
    pace: 'custom_79.5',
    basePace: 20,
    customPaces: [{ id: 'custom_79.5', weight: 79.5, kcal: 2131, basePace: 20 }],
    kcal: 2131,
  };

  // Next lower weigh-in at 79.0 kg
  const rec = sandbox.lowerWeightPlanRecommendation(79.0);
  assert.ok(rec, 'Should calculate new proposal from base pace');
  assert.ok(rec.kcal < 2131, 'New proposal should be lower than accepted custom pace kcal');
  assert.equal(sandbox.weightPlanReviewDue(sandbox.state.prefs.kcal, rec.kcal), true);
});

test('weightGoalMacroValues auto-recalculates protein, fat, carbs proportionally when kcal changes', () => {
  const baseRec = { weight: 75 };
  const adjusted = sandbox.weightGoalMacroValues(1800, baseRec);
  assert.equal(adjusted.fat, Math.round((1800 * 0.27) / 9));
  assert.equal(adjusted.protein, Math.min(150, Math.round((1800 * 0.4) / 4)));
  assert.ok(adjusted.carbs > 0);
  assert.ok(Math.abs(1800 - (adjusted.protein * 4 + adjusted.fat * 9 + adjusted.carbs * 4)) <= 4);
});
