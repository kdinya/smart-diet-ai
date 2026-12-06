const { chooseProductType, test, expect, SUPABASE_URL, PASSWORD, USERS, BASE_PREFS, CORS, base64url, userObject, sessionFor, userIdFromRequest, createBackend, mockSupabase, matchesFilters, SOCIAL_TABLES, FRIEND_CODE, areFriends, handleRequestFriend, SHARE_VALUE_KEYS, handleSocial, handleRest, openApp, readStore, openDietitianChat, openView, connectSupabase, signIn, signOut, setupConfirmWatch, autoConfirm, addFood, foodRow, OLD_FOOD, IMPORT_BACKUP, backupFile, EMPTY_STORE, setDisplayName, startUser, startAlice, openAsUser, befriend, addProduct, shareFirstProductWith, shareFirstProductWithMany, AI_STORE, selectDiaryDate } = require('./smoke.helpers');

  test('author support modal is localized and links to the Monobank jar', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'uk' }, products: [], foods: [], weights: [] });
    await openView(page, 'settings');
    await page.click('#author-support-open');
    await expect(page.locator('#author-support-modal')).toHaveClass(/open/);
    await expect(page.locator('#author-support-modal')).toContainText('Тепла підтримка');
    await expect(page.locator('#author-support-modal')).toContainText('Кава для автора?');
    await expect(page.locator('#author-support-modal a[data-i18n="authorSupportDonate"]')).toHaveAttribute('href', 'https://send.monobank.ua/jar/e9Z2mHngN');
    await page.click('#author-support-later');
    await expect(page.locator('#author-support-modal')).not.toHaveClass(/open/);

    await page.selectOption('#pref-lang', 'en');
    await page.locator('#save-lang').click();
    await page.click('#author-support-open');
    await expect(page.locator('#author-support-modal')).toContainText('Coffee for the author?');
    await expect(page.locator('#author-support-later')).toHaveText('Maybe later');
    const modal = await page.locator('#author-support-modal .modal').boundingBox();
    expect(modal.width).toBeLessThanOrEqual(360);
  });

  test('verified checkbox stays available for simple-product creation and editing', async ({ page }) => {
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [], foods: [], weights: [] });
    await openView(page, 'products');

    await page.click('#product-new');
    await expect(page.locator('#product-verified-label')).toBeVisible();
    await page.locator('#product-verified').check();
    await page.fill('#food-name', 'Verified oats');
    await page.fill('#food-grams', '100');
    await page.fill('#food-kcal', '150');
    await page.click('#food-save');
    await expect.poll(() => page.evaluate(() => state.products.find((product) => product.name === 'Verified oats')?.verified)).toBe(true);

    const product = page.locator('.product-item', { hasText: 'Verified oats' });
    await product.locator('.product-toggle-main').click();
    await product.locator('[data-edit-product]').click();
    await expect(page.locator('#product-verified-label')).toBeVisible();
    await expect(page.locator('#product-verified')).toBeChecked();
    await page.locator('#product-verified').uncheck();
    await page.click('#food-save');
    await expect.poll(() => page.evaluate(() => state.products.find((item) => item.name === 'Verified oats')?.verified)).toBe(false);
  });

  test('proportional recalculation is offered only when editing a saved product', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    const oats = { id: 'p-oats-auto', name: 'Oats auto', grams: 100, kcal: 380, protein: 13, fat: 7, carbs: 60 };
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [oats], foods: [], weights: [] });
    await openView(page, 'products');

    await page.click('#product-new');
    await expect(page.locator('#food-auto-label')).toBeHidden();
    await page.fill('#food-grams', '100');
    await page.fill('#food-kcal', '200');
    await page.fill('#food-protein', '10');
    await page.fill('#food-grams', '50');
    await expect(page.locator('#food-kcal')).toHaveValue('200');
    await expect(page.locator('#food-protein')).toHaveValue('10');
    await page.locator('#modal-close').click();

    const product = page.locator('#products-list .product-item[data-product-id="p-oats-auto"]');
    await product.locator('.product-toggle-main').first().click();
    await product.locator('[data-more-product]').click();
    await product.locator('[data-edit-product]').click();
    await expect(page.locator('#food-auto-label')).toBeVisible();
    await expect(page.locator('#food-auto')).toBeChecked();
    const box = await page.locator('#food-auto-label').boundingBox();
    expect(box.x + box.width).toBeLessThanOrEqual(360);
  });

  test('creating a product opens the single product editor as a simple product with the type near the top', async ({ page }) => {
    const pita = { id: 'p-pita', name: 'Pita', grams: 100, kcal: 250, protein: 8, fat: 1, carbs: 50 };
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [pita], foods: [], weights: [] });
    await openView(page, 'products');

    await page.click('#product-new');
    await expect(page.locator('#product-type-modal')).toHaveCount(0);
    await expect(page.locator('#modal')).toHaveClass(/open/);
    await expect(page.locator('#product-calc-field')).toBeVisible();
    await expect(page.locator('#product-calc-buttons')).toBeVisible();
    await expect(page.locator('#composite-modal')).toHaveCount(0);
    await expect(page.locator('#product-type-field')).toBeVisible();
    await expect(page.locator('#product-type')).toHaveValue('simple');
    await expect(page.locator('#product-type-field .dd-btn')).toHaveText('Simple product');
    await expect(page.locator('#product-type option:not([hidden])')).toHaveCount(4);
    await expect(page.locator('#product-composition-dish')).toBeHidden();
    await expect(page.locator('#product-companions-list .companion-row')).toHaveCount(0);
    const order = await page.evaluate(() => {
      const top = (sel) => document.querySelector(sel).getBoundingClientRect().top;
      return top('#food-name') < top('#product-type-field') && top('#product-type-field') < top('#food-kcal');
    });
    expect(order).toBe(true);
    await chooseProductType(page, 'dish');
    await expect(page.locator('#product-composition-dish')).toBeVisible();
    await expect(page.locator('#food-kcal')).toBeHidden();
    await expect(page.locator('#product-calc-buttons')).toBeHidden();
    await chooseProductType(page, 'addons');
    await expect(page.locator('#product-composition-dish')).toBeHidden();
    // Add-ons wait for the main product: picked from My products or entered by hand.
    await expect(page.locator('#product-main-choice')).toBeVisible();
    await expect(page.locator('#product-companions-field')).toBeHidden();
    await page.click('#product-main-manual');
    await expect(page.locator('#product-companions-field')).toBeVisible();
    await expect(page.locator('#food-kcal')).toBeVisible();
    await expect(page.locator('#product-calc-buttons')).toBeVisible();
    await page.click('#modal-close');
  });

test('floating nutrition summary mirrors home and selected diary cards as they leave the viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 600 });
  const dates = await page.evaluate(() => {
    const today = new Date();
    const previous = new Date(today);
    previous.setDate(previous.getDate() - 1);
    const iso = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    return { today: iso(today), previous: iso(previous) };
  });
  const food = (id, date, kcal, protein, fat, carbs) => ({
    id, name: 'Nutrition summary test', meal: 'breakfast', grams: 100,
    kcal, protein, fat, carbs, date, createdAt: 1,
  });
  await openApp(page, {
    prefs: { ...BASE_PREFS, lang: 'uk', kcal: 2000, protein: 172, fat: 70, carbs: 242 },
    foods: [
      food('aaaa1111-1111-4111-8111-111111111111', dates.today, 500, 56, 20, 80),
      food('bbbb2222-2222-4222-8222-222222222222', dates.previous, 900, 90, 35, 120),
    ],
    weights: [],
  });

  const badge = page.locator('#nutrition-badge');
  const typeSizes = await page.evaluate(() => ({
    calories: getComputedStyle(document.querySelector('.nutrition-badge-calories')).fontSize,
    weight: getComputedStyle(document.querySelector('.weight-badge-value')).fontSize,
    macros: getComputedStyle(document.querySelector('.nutrition-badge-macros')).fontSize,
    weightLabel: getComputedStyle(document.querySelector('.weight-badge-label')).fontSize,
  }));
  expect(typeSizes.calories).toBe(typeSizes.weight);
  expect(typeSizes.macros).toBe(typeSizes.weightLabel);
  await expect(badge).not.toHaveClass(/is-floating/);
  await page.evaluate(() => {
    const tile = document.querySelector('#view-home [data-nutrition-key="kcal"]');
    window.scrollTo(0, window.scrollY + tile.getBoundingClientRect().bottom - 35);
  });
  await expect(page.locator('#weight-badge')).toHaveClass(/is-floating/);
  await expect(badge).toHaveClass(/is-floating/);
  const floatingLayers = await page.evaluate(() => {
    const weight = document.querySelector('#weight-badge');
    const nutrition = document.querySelector('#nutrition-badge');
    const actions = document.querySelector('#home-meals .meal-analyze')?.closest('.meal-actions');
    const hitsBadgeOnOverlap = badge => {
      const badgeRect = badge.getBoundingClientRect();
      const actionsRect = actions.getBoundingClientRect();
      const left = Math.max(badgeRect.left, actionsRect.left);
      const right = Math.min(badgeRect.right, actionsRect.right);
      const top = Math.max(badgeRect.top, actionsRect.top);
      const bottom = Math.min(badgeRect.bottom, actionsRect.bottom);
      if (right <= left || bottom <= top) return true;
      return document.elementFromPoint((left + right) / 2, (top + bottom) / 2)?.closest(`#${badge.id}`) === badge;
    };
    return {
      z: [getComputedStyle(weight).zIndex, getComputedStyle(nutrition).zIndex, getComputedStyle(actions).zIndex],
      weightCoversActions: hitsBadgeOnOverlap(weight),
      nutritionCoversActions: hitsBadgeOnOverlap(nutrition),
    };
  });
  expect(floatingLayers.z.map(Number)).toEqual([55, 54, 4]);
  expect(floatingLayers.weightCoversActions).toBe(true);
  expect(floatingLayers.nutritionCoversActions).toBe(true);
  const badgeSpacing = await badge.evaluate(el => {
    const style = getComputedStyle(el);
    return { top: style.paddingTop, bottom: style.paddingBottom, between: style.rowGap };
  });
  expect(badgeSpacing).toEqual({ top: '10px', bottom: '10px', between: '5px' });
  await expect(badge.locator('.nutrition-badge-calories')).toContainText('500/2000');
  await expect(badge.locator('.nutrition-badge-calories')).toContainText('ккал');
  const assertMacroMatchesTile = async key => {
    const expected = await page.evaluate(key => {
      const root = document.querySelector('#view-home.active, #view-diary.active');
      const rect = root?.querySelector(`[data-nutrition-key="${key}"]`)?.getBoundingClientRect();
      return !!rect && (key === 'fat' ? rect.top <= -(rect.height / 2) : rect.bottom <= 0);
    }, key);
    if (expected) await expect(badge.locator(`[data-macro="${key}"]`)).toHaveClass(/is-visible/);
    else await expect(badge.locator(`[data-macro="${key}"]`)).not.toHaveClass(/is-visible/);
  };
  await assertMacroMatchesTile('protein');

  const revealMacro = async key => {
    await page.evaluate(key => {
      const tile = document.querySelector(`#view-home.active [data-nutrition-key="${key}"], #view-diary.active [data-nutrition-key="${key}"]`);
      const rect = tile.getBoundingClientRect();
      const delta = key === 'fat' ? rect.top + rect.height / 2 + 12 : rect.bottom + 12;
      window.scrollTo(0, Math.max(0, window.scrollY + delta));
    }, key);
    await page.waitForTimeout(100);
    await expect(badge.locator(`[data-macro="${key}"]`)).toHaveClass(/is-visible/);
  };
  await revealMacro('protein');
  await expect(badge.locator('[data-macro="protein"]')).toContainText('Б56/172');
  await revealMacro('fat');
  await expect(badge.locator('[data-macro="fat"]')).toContainText('Ж20/70');
  await revealMacro('carbs');
  await expect(badge.locator('[data-macro="carbs"]')).toContainText('В80/242');
  await expect(badge.locator('[data-macro="protein"] strong')).toHaveClass(/under/);

  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(badge.locator('.nutrition-macro.is-visible')).toHaveCount(0);
  await expect(badge).not.toHaveClass(/is-floating/);

  await openView(page, 'diary');
  await page.evaluate(date => {
    const input = document.querySelector('#diary-date');
    input.value = date;
    input.dispatchEvent(new Event('change'));
  }, dates.previous);
  await expect(page.locator('#diary-summary [data-nutrition-key="kcal"] > strong').first()).toHaveText('900');
  await page.evaluate(() => {
    const tile = document.querySelector('#view-diary [data-nutrition-key="kcal"]');
    window.scrollTo(0, window.scrollY + tile.getBoundingClientRect().bottom + 12);
  });
  await expect(badge).toHaveClass(/is-floating/);
  await expect(badge.locator('.nutrition-badge-calories')).toContainText('900/2000');
  await assertMacroMatchesTile('protein');
  await revealMacro('protein');
  await expect(badge.locator('[data-macro="protein"]')).toContainText('Б90/172');
});

test('adaptive calorie target stays below the saved profile goal', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-11-12T12:00:00') });
  const foods = [];
  const weights = [];
  const start = new Date('2026-10-28T12:00:00');
  for (let i = 0; i < 15; i += 1) {
    const date = new Date(start.getTime() + i * 86400000).toISOString().slice(0, 10);
    const value = 97 - i * 0.13230519480519742;
    if (i > 0) weights.push({ id: `w-${i}`, value: +value.toFixed(3), date });
    for (const [meal, kcal] of [['breakfast', 500], ['lunch', 794], ['dinner', 1000]]) {
      foods.push({ id: `f-${i}-${meal}`, name: meal, meal, grams: 100, kcal, protein: 30, fat: 20, carbs: 70, date, createdAt: i * 10 + foods.length });
    }
  }
  await openApp(page, {
    prefs: { ...BASE_PREFS, lang: 'uk', age: 45, sex: 'male', height: 185, currentWeight: 97, currentWeightDate: '2026-10-28', targetWeight: 85, activity: 'low', pace: 25, kcal: 1721, protein: 172, carbs: 141, fat: 52 },
    foods,
    weights,
  });
  const result = await page.evaluate(() => {
    const series = trendSeries().filter(x => dayNum(x.d) > dayNum(iso()) - 28);
    const days = {};
    const meals = {};
    state.foods.forEach(food => {
      if (!foodIsCounted(food) || dayNum(food.date) >= dayNum(iso())) return;
      days[food.date] = (days[food.date] || 0) + (+food.kcal || 0);
      (meals[food.date] = meals[food.date] || new Set()).add(food.meal);
    });
    const calories = Object.keys(days).filter(date => ['breakfast', 'lunch', 'dinner'].every(meal => meals[date]?.has(meal)) && days[date] >= 800).map(date => days[date]);
    const estimatedMaintenance = Math.round(calories.reduce((sum, value) => sum + value, 0) / calories.length - slopePerDay(series.map(point => ({ n: dayNum(point.d), v: point.tr }))) * KCAL_KG);
    return { profileGoal: state.prefs.kcal, estimatedMaintenance, adaptive: adaptiveTarget() };
  });
  expect(result.estimatedMaintenance).toBe(3109);
  expect(result.adaptive).toBeNull();
  expect(result.profileGoal).toBe(1721);
  await expect(page.locator('#progress-notes')).not.toContainText('2332');
  const lowerGoalResult = await page.evaluate(() => { state.prefs.kcal = 2500; return adaptiveTarget(); });
  expect(lowerGoalResult.kcal).toBe(2332);
  expect(lowerGoalResult.kcal).toBeLessThan(2500);
  expect(await page.evaluate(() => { state.prefs.kcal = 1500; return adaptiveTarget(); })).toBeNull();
});

  test('a product shared without ingredients by an older version is accepted as a plain product', async ({ page }) => {
    await openApp(page, { prefs: BASE_PREFS, foods: [], weights: [] });
    const result = await page.evaluate(async () => {
      const chain = { delete() { return this; }, eq() { return this; }, select() { return this; }, then(resolve) { resolve({ data: [{ id: 'share-legacy' }], error: null }); } };
      sb = { from: () => chain };
      runSync = async () => {};
      user = { id: 'u-recipient' };
      inboxRows = [{ id: 'share-legacy', name: 'Old oats', grams: 100, kcal: 150, protein: 5, fat: 3, carbs: 25, from_user: 'u-sender' }];
      renderInbox();
      const inbox = document.querySelector('[data-share-id="share-legacy"]');
      const inboxText = inbox ? inbox.textContent : '';
      await resolveShare('share-legacy', true);
      renderProducts();
      const product = state.products.find((item) => item.name === 'Old oats');
      const card = document.querySelector(`#products-list [data-product-id="${product?.id}"]`);
      return { inboxText, saved: !!product, components: product ? (product.components || []) : null, hasIcon: !!card?.querySelector('.product-is-composite') };
    });
    expect(result.inboxText).toContain('Old oats');
    expect(result.saved).toBe(true);
    expect(result.components).toEqual([]);
    expect(result.hasIcon).toBe(false);
  });

  test('preserves scroll position in products view after opening and closing modals', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    const products = Array.from({ length: 25 }, (_, i) => ({
      id: `p-scroll-${i}`,
      name: `Продукт ${String(i).padStart(2, '0')}`,
      grams: 100,
      kcal: 100 + i,
      protein: 10,
      fat: 2,
      carbs: 10,
      note: i === 12 ? 'Важлива примітка' : undefined,
    }));
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'uk' }, products, foods: [], weights: [] });
    await openView(page, 'products');

    await page.evaluate(() => window.scrollTo(0, 450));
    await page.waitForTimeout(100);
    const scrolledBefore = await page.evaluate(() => window.scrollY);
    expect(scrolledBefore).toBeGreaterThan(300);

    // Open note modal from a product in view at the scrolled position
    await page.locator('[data-note-product="p-scroll-12"]').dispatchEvent('click');
    await expect(page.locator('#product-note-modal')).toHaveClass(/open/);

    await page.locator('#product-note-modal-close').click();
    await expect(page.locator('#product-note-modal')).not.toHaveClass(/open/);
    await page.waitForTimeout(150);

    const scrolledAfter = await page.evaluate(() => window.scrollY);
    expect(Math.abs(scrolledAfter - scrolledBefore)).toBeLessThan(10);
  });

  test('warns and proposes copy suffix when creating a simple product or composite dish with duplicate name', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    const existing = [
      { id: 'p-orig-1', name: 'Сир кисломолочний', grams: 100, kcal: 110, protein: 18, fat: 2, carbs: 3 },
    ];
    const confirmations = [];
    await autoConfirm(page, true, confirmations);
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'uk' }, products: existing, foods: [], weights: [] });
    await openView(page, 'products');

    await page.locator('#product-new').click();
    await page.fill('#food-name', 'сир кисломолочний');
    await page.fill('#food-grams', '150');
    await page.fill('#food-kcal', '165');
    await page.click('#food-save');

    await expect(page.locator('#products-list')).toContainText('сир кисломолочний (копія)');
    expect(confirmations.some((msg) => msg.includes('вже є у ваших продуктах') && msg.includes('(копія)'))).toBe(true);

    confirmations.length = 0;
    await page.locator('#product-new').click();
    await chooseProductType(page, 'dish');
    await page.fill('#food-name', 'Сир кисломолочний');
    await page.locator('#composite-add-ingredient').click();
    await page.fill('#food-name', 'Сметана');
    await page.fill('#food-grams', '50');
    await page.fill('#food-kcal', '80');
    await page.click('#food-save');
    await expect(page.locator('#food-name')).toHaveValue('Сир кисломолочний');
    await page.click('#food-save');

    await expect(page.locator('#products-list')).toContainText('Сир кисломолочний (копія)');
  });
  test('aligns product row icons with info icon to the left of sync/owned icon and expand button to the right', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    const myProducts = [
      { id: 'p-sync-test', name: 'Авокадо', grams: 100, kcal: 160, protein: 2, fat: 15, carbs: 9, note: 'Корисні жири' },
    ];
    const backend = createBackend();
    backend.tables.catalog_products.push({
      id: 'cat-sync-test', name: 'Авокадо', grams: 100, kcal: 160, protein: 2, fat: 15, carbs: 9, verified: true, note: 'Стиглий сорт Хаас', companions: [], components: [],
    });

    await mockSupabase(page, backend);
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'uk' }, products: myProducts, foods: [], weights: [] });
    await openView(page, 'products');

    const myItem = page.locator('#products-list .product-item').first();
    const myInfoBtn = myItem.locator('.product-note-badge');
    const mySyncBadge = myItem.locator('.catalog-sync-badge');
    const myExpandBtn = myItem.locator('.product-toggle-expand');

    await expect(myInfoBtn).toBeVisible();
    await expect(mySyncBadge).toBeVisible();
    await expect(myExpandBtn).toBeVisible();

    const infoBoxMy = await myInfoBtn.boundingBox();
    const syncBoxMy = await mySyncBadge.boundingBox();
    const expandBoxMy = await myExpandBtn.boundingBox();

    expect(infoBoxMy.x).toBeLessThan(syncBoxMy.x);
    expect(syncBoxMy.x).toBeLessThan(expandBoxMy.x);

    await page.locator('#catalog-toggle-btn').click();
    const catItem = page.locator('#products-list .catalog-product-item').first();
    const catInfoBtn = catItem.locator('.product-note-badge');
    const catOwnedBadge = catItem.locator('.catalog-owned-badge');
    const catExpandBtn = catItem.locator('.product-toggle-expand');

    await expect(catInfoBtn).toBeVisible();
    await expect(catOwnedBadge).toBeVisible();
    await expect(catExpandBtn).toBeVisible();

    const infoBoxCat = await catInfoBtn.boundingBox();
    const ownedBoxCat = await catOwnedBadge.boundingBox();
    const expandBoxCat = await catExpandBtn.boundingBox();

    expect(infoBoxCat.x).toBeLessThan(ownedBoxCat.x);
    expect(ownedBoxCat.x).toBeLessThan(expandBoxCat.x);
  });

  test('products controls: equal sort and legend buttons, square search icon, animated search with clear button', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const products = [
      { id: 'p-apple', name: 'Apple', grams: 100, kcal: 52, protein: 0.3, fat: 0.2, carbs: 14 },
      { id: 'p-bread', name: 'Bread', grams: 100, kcal: 250, protein: 8, fat: 3, carbs: 48 },
    ];
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'uk' }, products, foods: [], weights: [] });
    await openView(page, 'products');

    await expect(page.locator('#products-list-title')).toHaveText('Мої продукти');
    const box = page.locator('#product-search-box');
    const toggle = page.locator('#product-search-toggle');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(await box.evaluate((el) => el.getBoundingClientRect().height)).toBe(0);

    await page.locator('#products-list').evaluate((el) => { el.style.minHeight = '1400px'; });
    await page.evaluate(async () => {
      const controls = document.querySelector('#products-controls');
      const box = document.querySelector('#product-search-box');
      const input = document.querySelector('#product-search');
      const target = Math.max(0, controls.getBoundingClientRect().top + window.scrollY - 12);
      document.documentElement.style.scrollBehavior = 'auto';
      window.scrollTo(0, Math.max(0, target - 90));
      await new Promise(requestAnimationFrame);
      window.__productSearchOrder = [];
      box.addEventListener('transitionend', (event) => { if (event.propertyName === 'height') window.__productSearchOrder.push('field'); });
      window.addEventListener('scroll', () => window.__productSearchOrder.push('scroll'), { passive: true });
      input.addEventListener('focus', () => window.__productSearchOrder.push('focus'));
    });
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#product-search')).toBeFocused();
    await expect.poll(() => box.evaluate((el) => Math.round(el.getBoundingClientRect().height))).toBe(40);
    const searchOrder = await page.evaluate(() => window.__productSearchOrder);
    expect(searchOrder.indexOf('field')).toBeGreaterThanOrEqual(0);
    expect(searchOrder.indexOf('field')).toBeLessThan(searchOrder.indexOf('scroll'));
    expect(searchOrder.indexOf('scroll')).toBeLessThan(searchOrder.indexOf('focus'));
    await expect.poll(() => page.evaluate(() => Math.round(document.querySelector('#products-controls').getBoundingClientRect().top))).toBe(48);
    const geometry = await page.evaluate(() => {
      const c = document.querySelector('#products-controls').getBoundingClientRect();
      const b = document.querySelector('#product-search-box').getBoundingClientRect();
      const s = document.querySelector('#products-controls .dd-btn').getBoundingClientRect();
      return { sameWidth: Math.abs(b.width - c.width) < 2, below: b.top >= s.bottom };
    });
    expect(geometry).toEqual({ sameWidth: true, below: true });

    const target = await page.evaluate(() => Math.max(0, document.querySelector('#products-controls').getBoundingClientRect().top + window.scrollY - 12));
    await page.evaluate((top) => window.scrollTo(0, Math.max(0, top - 90)), target);
    await page.locator('#product-search').click();
    await expect.poll(() => page.evaluate(() => Math.round(document.querySelector('#products-controls').getBoundingClientRect().top))).toBe(48);

    await expect(page.locator('#product-search-clear')).toHaveCSS('opacity', '0');
    await page.keyboard.type('app');
    await expect(page.locator('#products-list .product-name')).toHaveText(['Apple']);
    await expect(page.locator('#product-search-clear')).toHaveCSS('opacity', '1');
    await page.locator('#product-search-clear').click();
    await expect(page.locator('#product-search')).toHaveValue('');
    await expect(page.locator('#products-list .product-name')).toHaveText(['Apple', 'Bread']);
    await expect(page.locator('#product-search')).toBeFocused();

    await page.keyboard.type('bre');
    await openView(page, 'stats');
    await openView(page, 'products');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('#product-search')).toHaveValue('');
    await expect(page.locator('#products-list .product-name')).toHaveText(['Apple', 'Bread']);
  });

  test('product search uses the same anchor in My Products and catalog with reduced motion', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [], foods: [], weights: [] });
    await openView(page, 'products');
    await page.locator('#products-list').evaluate((el) => { el.style.minHeight = '1400px'; });

    const checkOpenAndClickPosition = async () => {
      const target = await page.evaluate(() => Math.max(0, document.querySelector('#products-controls').getBoundingClientRect().top + window.scrollY - 12));
      await page.evaluate((top) => { document.documentElement.style.scrollBehavior = 'auto'; window.scrollTo(0, Math.max(0, top - 90)); }, target);
      await page.locator('#product-search-toggle').click();
      await expect(page.locator('#product-search')).toBeFocused();
      await expect.poll(() => page.evaluate(() => Math.round(document.querySelector('#products-controls').getBoundingClientRect().top))).toBe(48);
      const openTop = await page.evaluate(() => Math.round(document.querySelector('#products-controls').getBoundingClientRect().top));
      await page.evaluate((top) => window.scrollTo(0, Math.max(0, top - 90)), target);
      await page.locator('#product-search').click();
      await expect.poll(() => page.evaluate(() => Math.round(document.querySelector('#products-controls').getBoundingClientRect().top))).toBe(48);
      const clickTop = await page.evaluate(() => Math.round(document.querySelector('#products-controls').getBoundingClientRect().top));
      await page.locator('#product-search-toggle').click();
      await expect(page.locator('#product-search-toggle')).toHaveAttribute('aria-expanded', 'false');
      return { openTop, clickTop };
    };

    const myProducts = await checkOpenAndClickPosition();
    await page.evaluate(() => { catalogProducts = Array.from({ length: 8 }, (_, index) => ({ id: `catalog-${index}`, name: `Catalog product ${index + 1}`, grams: 100, kcal: 120, protein: 4, fat: 3, carbs: 18, verified: false, companions: [], components: [], note: '' })); });
    await page.locator('#catalog-toggle-btn').click();
    await expect(page.locator('#view-products')).toHaveClass(/in-catalog-view/);
    const catalog = await checkOpenAndClickPosition();
    expect(myProducts).toEqual({ openTop: 48, clickTop: 48 });
    expect(catalog).toEqual({ openTop: 48, clickTop: 48 });
  });

  test('legend modal explains the product icons and closes', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'uk' }, products: [], foods: [], weights: [] });
    await openView(page, 'products');
    await page.locator('#products-legend-btn').click();
    const modal = page.locator('#products-legend-modal');
    await expect(modal).toHaveClass(/open/);
    await expect(modal.locator('.legend-item')).toHaveCount(16);
    await expect(modal).toContainText('Тарілка (Мій набір)');
    await expect(modal).not.toContainText('Страва + додатки');
    await expect(modal.locator('.product-type-plate')).toHaveCount(1);
    await expect(modal.locator('.product-type-mixed')).toHaveCount(0);
    await expect(modal).toContainText('Перевірений продукт');
    await expect(modal).toContainText('Галочка біля додатка');
    await expect(modal).not.toContainText('лише адміністратор');
    await modal.locator('#products-legend-close').click();
    await expect(modal).not.toHaveClass(/open/);
  });

test.describe('Smoke: single product editor', () => {
  const butter = { id: 'u-butter', name: 'Butter', grams: 100, kcal: 748, protein: 0.5, fat: 82.5, carbs: 0.8 };
  const honey = { id: 'u-honey', name: 'Honey', grams: 100, kcal: 304, protein: 0.3, fat: 0, carbs: 82.4 };
  const milk = { id: 'u-milk', name: 'Milk', grams: 100, kcal: 64, protein: 3.3, fat: 3.6, carbs: 4.8 };
  const apple = { id: 'u-apple', name: 'Apple', grams: 100, kcal: 52, protein: 0.3, fat: 0.2, carbs: 14, verified: true, note: 'Green' };
  const bread = { id: 'u-bread', name: 'Bread with add-ons', grams: 30, kcal: 75, protein: 2.5, fat: 1, carbs: 14, companions: [{ id: 'u-butter', grams: 10, on: true }, { id: 'u-honey', grams: 15, on: false }] };
  const salad = { id: 'u-salad', name: 'Salad', grams: 570, kcal: 275, protein: 4.9, fat: 20.8, carbs: 19.5, components: [
    { id: 'i-cucumber', name: 'Cucumber', grams: 300, kcal: 45, protein: 2.4, fat: 0.3, carbs: 9, enabled: true },
    { id: 'i-tomato', name: 'Tomato', grams: 250, kcal: 50, protein: 2.5, fat: 0.5, carbs: 10.5, enabled: true },
    { id: 'i-oil', name: 'Oil', grams: 20, kcal: 180, protein: 0, fat: 20, carbs: 0, enabled: true },
    { id: 'i-cheese', name: 'Cheese', grams: 50, kcal: 175, protein: 12, fat: 13, carbs: 1, enabled: false },
  ] };
  const plate = { id: 'u-plate', name: 'Lunch plate', grams: 300, kcal: 510, protein: 31, fat: 16, carbs: 56, components: [
    { id: 'i-rice', name: 'Rice', grams: 200, kcal: 260, protein: 5, fat: 1, carbs: 56, enabled: true, plate: true },
    { id: 'i-beef', name: 'Beef', grams: 100, kcal: 250, protein: 26, fat: 15, carbs: 0, enabled: true, plate: true },
  ] };
  // An older record that stores both ingredients and add-ons: it is a dish, its add-ons stay in the data.
  const legacyBowl = { id: 'u-legacy-bowl', name: 'Bowl with sauce', grams: 200, kcal: 410, protein: 32, fat: 5, carbs: 50, components: [
    { id: 'i-pita', name: 'Pita', grams: 100, kcal: 250, protein: 8, fat: 1, carbs: 50, enabled: true },
    { id: 'i-chicken', name: 'Chicken', grams: 100, kcal: 160, protein: 24, fat: 4, carbs: 0, enabled: true },
  ], companions: [{ id: 'u-milk', grams: 50, on: true }] };
  const all = [apple, bread, salad, plate, legacyBowl, butter, honey, milk];
  const snapshot = (page, id) => page.evaluate((pid) => {
    const p = state.products.find((x) => x.id === pid);
    const keep = ['name', 'grams', 'kcal', 'protein', 'fat', 'carbs', 'verified', 'note', 'components', 'companions'];
    // A missing "verified" flag reads as false everywhere, as it did before.
    return ({ ...Object.fromEntries(keep.filter((k) => p[k] !== undefined).map((k) => [k, p[k]])), verified: p.verified === true });
  }, id);

  test('every existing product opens and saves unchanged in the single editor', async ({ page }) => {
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: all, foods: [], weights: [] });
    for (const product of [apple, bread, salad, plate, legacyBowl]) {
      const before = await snapshot(page, product.id);
      const recipe = before.components?.length && !before.components.some((c) => c.plate === true);
      // A recipe dish is saved per 100 g; its ingredients stay the same and it counts the same.
      const expected = recipe ? { ...before, ...(await page.evaluate((c) => dishProductTotals(c), before.components)) } : before;
      const eatenBefore = recipe ? await page.evaluate((p) => calcProductEntry(p, { totalGrams: 250 }).kcal, before) : null;
      await page.evaluate((id) => openProductModal(state.products.find((p) => p.id === id)), product.id);
      await expect(page.locator('#modal')).toHaveClass(/open/);
      await expect(page.locator('#composite-modal')).toHaveCount(0);
      await page.click('#food-save');
      await expect(page.locator('#modal')).not.toHaveClass(/open/);
      const after = await snapshot(page, product.id);
      expect(after, product.name).toEqual(expected);
      if (recipe) {
        expect(after.grams, product.name).toBe(100);
        expect(await page.evaluate((p) => calcProductEntry(p, { totalGrams: 250 }).kcal, after), product.name).toBe(eatenBefore);
      }
    }
  });

  test('each product opens with its own method and visible ingredient roles', async ({ page }) => {
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: all, foods: [], weights: [] });
    const open = (id) => page.evaluate((pid) => openProductModal(state.products.find((p) => p.id === pid)), id);
    const type = page.locator('#product-type');

    await open(apple.id);
    await expect(type).toHaveValue('simple');
    await expect(page.locator('#product-composition-dish')).toBeHidden();
    await expect(page.locator('#product-companions-list .companion-row')).toHaveCount(0);
    await expect(page.locator('#food-kcal')).toBeVisible();
    await page.click('#modal-close');

    await open(bread.id);
    await expect(type).toHaveValue('addons');
    await expect(page.locator('#product-composition-dish')).toBeHidden();
    await expect(page.locator('#product-companions-list .composition-role')).toHaveText(['Fixed', 'Fixed']);
    await expect(page.locator('#food-kcal')).toBeVisible();
    await page.click('#modal-close');

    await open(salad.id);
    await expect(type).toHaveValue('dish');
    await expect(page.locator('#food-kcal')).toBeHidden();
    await expect(page.locator('#product-companions-field')).toBeHidden();
    const roles = page.locator('#composite-ingredients-list .composition-role');
    await expect(roles).toHaveCount(4);
    await expect(page.locator('#product-type-hint')).toContainText('entered for the whole pot or bowl');
    await expect(page.locator('#composite-ingredients-note')).toBeHidden();
    await page.locator('#composite-ingredients-list [data-ingredient-id="i-oil"] [data-companion-toggle]').click();
    await page.fill('#composite-ingredients-list [data-ingredient-grams="i-oil"]', '30');
    await page.locator('#composite-ingredients-list [data-ingredient-id="i-cheese"] [data-composite-ingredient-enabled]').check();
    await expect(roles).toHaveText(['Grows with portion', 'Grows with portion', 'Grows with portion', 'Grows with portion']);
    await expect(page.locator('#product-type-hint')).toBeVisible();
    await page.click('#modal-close');

    await open(plate.id);
    await expect(type).toHaveValue('plate');
    await expect(roles).toHaveText(['Fixed', 'Fixed']);
    await expect(page.locator('#product-type-hint')).toContainText('Each product counts exactly in its grams');
    await page.click('#modal-close');

    await open(legacyBowl.id);
    await expect(type).toHaveValue('dish');
    await expect(page.locator('#composite-ingredients-list .component-card')).not.toHaveCount(0);
    await expect(page.locator('#product-companions-field')).toBeHidden();
    await expect(page.locator('#food-kcal')).toBeHidden();
    await page.click('#modal-close');
  });

  test('switching between add-ons and recipe or plate converts the parts, other switches ask first', async ({ page }) => {
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: all, foods: [], weights: [] });
    const type = page.locator('#product-type');
    expect(await page.locator('#product-type option').evaluateAll((o) => o.map((x) => x.value))).toEqual(['simple', 'addons', 'plate', 'dish']);

    // Recipe -> add-ons: the user picks the main product, the rest are add-ons.
    await page.evaluate((id) => openProductModal(state.products.find((p) => p.id === id)), salad.id);
    await chooseProductType(page, 'addons');
    await expect(page.locator('#confirm-modal')).toHaveClass(/open/);
    const choices = page.locator('#confirm-choices .confirm-choice');
    await expect(choices).toHaveCount(4);
    await expect(page.locator('#confirm-choices input:checked')).toHaveValue('i-cucumber');
    // The choices stand one under another.
    const boxes = await choices.evaluateAll((els) => els.map((el) => el.getBoundingClientRect()).map((r) => [Math.round(r.left), Math.round(r.top)]));
    boxes.slice(1).forEach((b, i) => { expect(b[0]).toBe(boxes[0][0]); expect(b[1]).toBeGreaterThan(boxes[i][1]); });
    await page.click('#confirm-cancel');
    await expect(type).toHaveValue('dish');
    await expect(page.locator('#composite-ingredients-list .component-card')).toHaveCount(4);
    await chooseProductType(page, 'addons');
    await choices.filter({ hasText: 'Tomato' }).click();
    await page.click('#confirm-ok');
    await expect(type).toHaveValue('addons');
    await expect(page.locator('#food-kcal')).toBeVisible();
    await expect(page.locator('#food-grams')).toHaveValue('250');
    await expect(page.locator('#food-kcal')).toHaveValue('50');
    await expect(page.locator('#product-companions-list .companion-row')).toHaveCount(3);
    await expect(page.locator('#product-companions-list')).toContainText('Cucumber');
    await expect(page.locator('#product-companions-list')).toContainText('Cheese');
    await page.click('#food-save');
    await expect(page.locator('#modal')).not.toHaveClass(/open/);
    expect(await page.evaluate((id) => {
      const p = state.products.find((x) => x.id === id);
      const name = (cid) => state.products.find((x) => x.id === cid)?.name;
      return { grams: p.grams, kcal: p.kcal, components: p.components || [], companions: (p.companions || []).map((c) => [name(c.id), c.grams, c.on]) };
    }, salad.id)).toEqual({
      grams: 250, kcal: 50, components: [],
      companions: [['Cucumber', 300, true], ['Oil', 20, true], ['Cheese', 50, false]],
    });
    expect(await page.evaluate(() => {
      const p = state.products.find((x) => x.name === 'Oil');
      return [p.grams, p.kcal, p.fat];
    })).toEqual([20, 180, 20]);

    // Add-ons -> recipe -> add-ons before saving returns the same product.
    await page.evaluate((id) => openProductModal(state.products.find((p) => p.id === id)), bread.id);
    await chooseProductType(page, 'dish');
    await expect(page.locator('#confirm-modal')).not.toHaveClass(/open/);
    await expect(type).toHaveValue('dish');
    await expect(page.locator('#product-companions-field')).toBeHidden();
    const cards = page.locator('#composite-ingredients-list .component-card');
    await expect(cards).toHaveCount(3);
    await expect(cards.nth(0)).toContainText('Bread with add-ons');
    await expect(cards.nth(1)).toContainText('Butter');
    await expect(cards.nth(2)).toHaveClass(/is-disabled/);
    await chooseProductType(page, 'plate');
    await page.click('#confirm-ok');
    await expect(type).toHaveValue('plate');
    await chooseProductType(page, 'addons');
    await expect(page.locator('#confirm-choices input:checked')).toHaveValue(/.+/);
    await expect(page.locator('#confirm-choices .confirm-choice').first()).toContainText('Bread with add-ons');
    await page.click('#confirm-ok');
    await expect(type).toHaveValue('addons');
    await expect(page.locator('#food-grams')).toHaveValue('30');
    await expect(page.locator('#product-companions-list .companion-row')).toHaveCount(2);
    await page.click('#food-save');
    await expect(page.locator('#modal')).not.toHaveClass(/open/);
    expect(await page.evaluate((id) => state.products.find((x) => x.id === id).companions, bread.id)).toEqual(bread.companions);

    // Add-ons -> plate saved: the main product and add-ons are plate ingredients.
    await page.evaluate((id) => openProductModal(state.products.find((p) => p.id === id)), bread.id);
    await chooseProductType(page, 'plate');
    await page.click('#food-save');
    await expect(page.locator('#modal')).not.toHaveClass(/open/);
    expect(await page.evaluate((id) => {
      const p = state.products.find((x) => x.id === id);
      return { components: p.components.map((c) => [c.name, c.grams, c.kcal, c.enabled !== false, c.plate === true]), companions: p.companions || [], kcal: p.kcal };
    }, bread.id)).toEqual({
      components: [['Bread with add-ons', 30, 75, true, true], ['Butter', 10, 75, true, true], ['Honey', 15, 46, false, true]],
      companions: [],
      kcal: 150,
    });
  });

  test('a recipe switched to add-ons keeps the chosen main product', async ({ page }) => {
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: all, foods: [], weights: [] });
    const type = page.locator('#product-type');
    const before = await snapshot(page, salad.id);
    await page.evaluate((id) => openProductModal(state.products.find((p) => p.id === id)), salad.id);
    await chooseProductType(page, 'addons');
    await expect(page.locator('#confirm-modal')).toHaveClass(/open/);
    await expect(page.locator('#confirm-modal')).toContainText('become add-ons');
    await page.click('#confirm-cancel');
    await expect(type).toHaveValue('dish');
    await expect(page.locator('#composite-ingredients-list .component-card')).toHaveCount(4);
    await chooseProductType(page, 'addons');
    await page.locator('#confirm-choices .confirm-choice', { hasText: 'Oil' }).click();
    await page.click('#confirm-ok');
    await expect(type).toHaveValue('addons');
    await expect(page.locator('#food-grams')).toHaveValue('20');
    await expect(page.locator('#food-kcal')).toHaveValue('180');
    await expect(page.locator('#product-companions-list .companion-row')).toHaveCount(3);
    // Back to a recipe before saving: the main product and the add-ons are ingredients again.
    await chooseProductType(page, 'dish');
    await expect(type).toHaveValue('dish');
    await expect(page.locator('#composite-ingredients-list .component-card')).toHaveCount(4);
    await page.click('#modal-close');
    expect(await snapshot(page, salad.id)).toEqual(before);

    // A saved simple product opens as a simple product; to a plate it becomes the first ingredient.
    await page.evaluate((id) => openProductModal(state.products.find((p) => p.id === id)), apple.id);
    await expect(type).toHaveValue('simple');
    await chooseProductType(page, 'plate');
    await expect(page.locator('#confirm-modal')).not.toHaveClass(/open/);
    await expect(page.locator('#composite-ingredients-list .component-card')).toHaveCount(1);
    await expect(page.locator('#composite-ingredients-list')).toContainText('Apple');
    await page.click('#modal-close');

    // A new product with nothing entered has no main product to turn into an ingredient.
    await page.evaluate(() => openProductModal(null));
    await expect(type).toHaveValue('simple');
    await chooseProductType(page, 'dish');
    await expect(page.locator('#composite-ingredients-list .component-card')).toHaveCount(0);
    await page.click('#modal-close');
  });

  test('a simple product hides the ingredients or add-ons until saving and shows them again before that', async ({ page }) => {
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: all, foods: [], weights: [] });
    const type = page.locator('#product-type');
    const before = await snapshot(page, salad.id);
    await page.evaluate((id) => openProductModal(state.products.find((p) => p.id === id)), salad.id);
    await chooseProductType(page, 'simple');
    await expect(page.locator('#confirm-modal')).toHaveClass(/open/);
    await page.click('#confirm-cancel');
    await expect(type).toHaveValue('dish');
    await chooseProductType(page, 'simple');
    await page.click('#confirm-ok');
    await expect(type).toHaveValue('simple');
    await expect(page.locator('#product-composition-dish')).toBeHidden();
    await expect(page.locator('#food-kcal')).toBeVisible();
    // Back to a recipe before saving: the same ingredients return.
    await chooseProductType(page, 'dish');
    await expect(page.locator('#composite-ingredients-list .component-card')).toHaveCount(4);
    await page.click('#modal-close');
    expect(await snapshot(page, salad.id)).toEqual(before);

    // Simple, then add-ons: the recipe ingredients are offered as the main product and add-ons.
    await page.evaluate((id) => openProductModal(state.products.find((p) => p.id === id)), salad.id);
    await chooseProductType(page, 'simple');
    await page.click('#confirm-ok');
    await chooseProductType(page, 'addons');
    await expect(page.locator('#confirm-choices .confirm-choice')).toHaveCount(4);
    await page.click('#confirm-cancel');
    await expect(type).toHaveValue('simple');
    await page.click('#modal-close');

    // Saved as simple: the parts are gone.
    await page.evaluate((id) => openProductModal(state.products.find((p) => p.id === id)), bread.id);
    await chooseProductType(page, 'simple');
    await page.click('#confirm-ok');
    await expect(page.locator('#product-companions-field')).toBeHidden();
    await chooseProductType(page, 'addons');
    await expect(page.locator('#product-companions-list .companion-row')).toHaveCount(2);
    await chooseProductType(page, 'simple');
    await page.click('#confirm-ok');
    await page.click('#food-save');
    await expect(page.locator('#modal')).not.toHaveClass(/open/);
    expect(await page.evaluate((id) => {
      const p = state.products.find((x) => x.id === id);
      return [(p.companions || []).length, (p.components || []).length, p.grams];
    }, bread.id)).toEqual([0, 0, 30]);
  });

  test('the single editor with an open composition fits a 360px screen in Ukrainian', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'uk' }, products: all, foods: [], weights: [] });
    for (const id of [legacyBowl.id, bread.id]) {
      await page.evaluate((pid) => openProductModal(state.products.find((p) => p.id === pid)), id);
      await expect(page.locator('#product-composition-body')).toBeVisible();
      await expect(page.locator('#product-type-field .dd-btn')).toHaveText(id === legacyBowl.id ? 'Страва за рецептом' : 'Основний продукт + додатки');
      const fit = await page.evaluate(() => {
        const modalEl = document.querySelector('#modal .modal');
        const modal = modalEl.getBoundingClientRect();
        const outside = [...modalEl.querySelectorAll('#product-type-field, #product-type-hint, .composition-role, .companion-toggle, .component-card, .companion-row')]
          .filter((el) => el.offsetParent)
          .filter((el) => { const r = el.getBoundingClientRect(); return r.left < modal.left - 0.5 || r.right > modal.right + 0.5; }).length;
        return { outside, pageOverflow: document.documentElement.scrollWidth > window.innerWidth, modalContentOverflow: modalEl.scrollWidth > modalEl.clientWidth };
      });
      expect(fit).toEqual({ outside: 0, pageOverflow: false, modalContentOverflow: false });
      await page.click('#modal-close');
    }
  });
});
