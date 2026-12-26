// Demo-data screenshots for js/guide-content.js, saved to assets/guide/<lang>/<name>.jpg.
const path = require('node:path');
const { test, BASE_PREFS, openApp, openView } = require('../tests/smoke.helpers');

const out = (lang, name) => path.join(__dirname, '..', 'assets', 'guide', lang, `${name}.jpg`);
const day = (offset) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const NAMES = {
  uk: { oats: 'Вівсянка з бананом', soup: 'Курячий суп', salad: 'Салат з овочів', yogurt: 'Йогурт грецький', apple: 'Яблуко', buckwheat: 'Гречка варена', borscht: 'Борщ' },
  en: { oats: 'Oatmeal with banana', soup: 'Chicken soup', salad: 'Vegetable salad', yogurt: 'Greek yogurt', apple: 'Apple', buckwheat: 'Cooked buckwheat', borscht: 'Borscht' },
};

function demoStore(lang) {
  const n = NAMES[lang], today = day(0);
  const food = (id, name, meal, grams, kcal, protein, fat, carbs) => ({ id, name, meal, grams, kcal, protein, fat, carbs, date: today, createdAt: 1 });
  const weights = [-28, -21, -14, -10, -7, -3, 0].map((o, i) => ({ id: `guide-w-${i}`, value: [84.6, 84.1, 83.5, 83.4, 82.9, 82.6, 82.2][i], date: day(o), createdAt: i + 1 }));
  return {
    prefs: { ...BASE_PREFS, lang, name: lang === 'uk' ? 'Олена' : 'Alex', botMode: 'button', birthDate: '1990-05-12', sex: 'female', height: 168, weight: 84.6, weightDate: day(-28), targetWeight: 72, activity: 'light' },
    foods: [
      food('guide-f-1', n.oats, 'breakfast', 280, 390, 12, 9, 64),
      food('guide-f-2', n.yogurt, 'breakfast', 150, 145, 15, 7, 5),
      food('guide-f-3', n.soup, 'lunch', 350, 260, 22, 9, 22),
      food('guide-f-4', n.salad, 'lunch', 200, 120, 3, 8, 9),
    ],
    weights,
    products: [
      { id: '6a1b0c1e-0000-4000-8000-000000000001', name: n.apple, grams: 100, kcal: 52, protein: 0.3, fat: 0.2, carbs: 14 },
      { id: '6a1b0c1e-0000-4000-8000-000000000002', name: n.buckwheat, grams: 100, kcal: 110, protein: 4.2, fat: 1.1, carbs: 21 },
      { id: '6a1b0c1e-0000-4000-8000-000000000003', name: n.yogurt, grams: 150, kcal: 145, protein: 15, fat: 7, carbs: 5 },
    ],
  };
}

for (const lang of ['uk', 'en']) {
  test(`guide screenshots ${lang}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openApp(page, demoStore(lang));
    await page.addStyleTag({ content: '#intro,#chat-fab,#bot-peeker,.bot-action-fab,.bot-comic,.toast,#toast{display:none!important}*{transition:none!important;animation:none!important}' });
    const shot = async (name, locator) => {
      await page.waitForTimeout(400);
      if (locator) await locator.screenshot({ path: out(lang, name), type: 'jpeg', quality: 72 });
      else await page.screenshot({ path: out(lang, name), type: 'jpeg', quality: 72 });
    };
    await shot('home');
    await shot('home-balance', page.locator('#view-home .card').filter({ has: page.locator('[data-i18n="todayBalance"]') }).first());
    await openView(page, 'diary');
    await shot('diary');
    await page.locator('#diary-meals [data-action="add-food"][data-meal="dinner"]').click();
    await shot('add-food', page.locator('.modal-back.open .modal').first());
    await page.keyboard.press('Escape');
    await page.locator('.modal-back.open .modal-close, .modal-back.open [data-close]').first().click().catch(() => {});
    await openView(page, 'products');
    await shot('products');
    await openView(page, 'stats');
    await shot('stats');
    await openView(page, 'settings');
    await shot('settings');
  });
}
