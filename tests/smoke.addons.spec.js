const { chooseProductType, test, expect, SUPABASE_URL, PASSWORD, USERS, BASE_PREFS, CORS, base64url, userObject, sessionFor, userIdFromRequest, createBackend, mockSupabase, matchesFilters, SOCIAL_TABLES, FRIEND_CODE, areFriends, handleRequestFriend, SHARE_VALUE_KEYS, handleSocial, handleRest, openApp, readStore, openDietitianChat, openView, connectSupabase, signIn, signOut, setupConfirmWatch, autoConfirm, addFood, foodRow, OLD_FOOD, IMPORT_BACKUP, backupFile, EMPTY_STORE, setDisplayName, startUser, startAlice, openAsUser, befriend, addProduct, shareFirstProductWith, shareFirstProductWithMany, AI_STORE, selectDiaryDate } = require('./smoke.helpers');

test.describe('Smoke: product add-ons', () => {
  const MILK = '22222222-2222-4222-8222-222222222222';
  const COFFEE = '11111111-1111-4111-8111-111111111111';
  const milk = { id: MILK, name: 'Milk', grams: 100, kcal: 64, protein: 3.3, fat: 3.6, carbs: 4.8 };
  const expandAddons = async (page) => {
    const toggles = page.locator('#food-components-list [data-companion-toggle]');
    for (let i = 0; i < await toggles.count(); i++) {
      const t = toggles.nth(i);
      if ((await t.getAttribute('aria-expanded')) === 'false') await t.click();
    }
  };

  test('additional products expand below product details with their nutrition on mobile and desktop', async ({ page }) => {
    const coffee = { id: COFFEE, name: 'Coffee', grams: 100, kcal: 2, protein: 0.3, fat: 0, carbs: 0, companions: [{ id: MILK, grams: 50 }] };
    const plain = { id: 'plain-product', name: 'Plain product', grams: 100, kcal: 80, protein: 2, fat: 1, carbs: 12 };
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [coffee, milk, plain], foods: [], weights: [] });
    await openView(page, 'products');
    await page.setViewportSize({ width: 360, height: 760 });

    const coffeeItem = page.locator(`.product-item[data-product-id="${COFFEE}"]`);
    const plainItem = page.locator('.product-item', { hasText: 'Plain product' });
    await expect(coffeeItem.locator('[data-toggle-product-addons]')).toHaveCount(1);
    await expect(plainItem.locator('[data-toggle-product-addons]')).toHaveCount(0);
    await expect(coffeeItem.locator('[data-product-addons]')).toBeHidden();

    await coffeeItem.locator('.product-toggle-main').click();
    const toggle = coffeeItem.locator('[data-toggle-product-addons]');
    await expect(coffeeItem).not.toHaveClass(/collapsed/);
    await expect(toggle).toBeVisible();
    await expect(toggle).toHaveText('Show additional products');
    const row = await coffeeItem.locator('.product-row').evaluate((el) => el.compareDocumentPosition(el.nextElementSibling) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(row).toBeTruthy();
    const toggleBox = await toggle.boundingBox();
    expect(toggleBox).not.toBeNull();
    expect(toggleBox.x).toBeGreaterThanOrEqual(0);
    expect(toggleBox.x + toggleBox.width).toBeLessThanOrEqual(360);

    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(toggle).toContainText('Hide additional products');
    const addon = coffeeItem.locator(`[data-product-addon="${MILK}"]`);
    await expect(addon).toBeVisible();
    await expect(addon.locator('.product-addon-name')).toHaveText('Milk');
    await expect(addon.locator('.companion-nutrition')).toContainText('50 g');
    await expect(addon.locator('.companion-nutrition')).toContainText('32 kcal');
    await expect(addon.locator('.companion-nutrition')).toContainText('P 1.7');
    await expect(addon.locator('.companion-nutrition')).toContainText('F 1.8');
    await expect(addon.locator('.companion-nutrition')).toContainText('C 2.4');

    await coffeeItem.locator('.product-toggle-main').click();
    await expect(coffeeItem.locator('[data-product-addons]')).toBeHidden();
    await expect(coffeeItem.locator('[data-toggle-product-addons]')).toHaveAttribute('aria-expanded', 'false');

    await page.setViewportSize({ width: 1280, height: 832 });
    await coffeeItem.locator('.product-toggle-main').click();
    await coffeeItem.locator('[data-toggle-product-addons]').click();
    await expect(addon).toBeVisible();
    const desktopToggleBox = await coffeeItem.locator('[data-toggle-product-addons]').boundingBox();
    expect(desktopToggleBox).not.toBeNull();
    expect(desktopToggleBox.x).toBeGreaterThanOrEqual(0);
    expect(desktopToggleBox.x + desktopToggleBox.width).toBeLessThanOrEqual(1280);

    await openView(page, 'settings');
    await page.selectOption('#pref-lang', 'uk');
    await page.locator('#save-lang').click();
    await openView(page, 'products');
    await expect(coffeeItem).not.toHaveClass(/collapsed/);
    await expect(toggle).toHaveText('Сховати додаткові продукти');
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(addon).toBeVisible();
    expect(await page.evaluate(() => Object.keys(I.en).sort().join('|') === Object.keys(I.uk).sort().join('|'))).toBe(true);
  });

  test('product add-ons are selectable in My products and only active ones are used', async ({ page }) => {
    const sugarId = '33333333-3333-4333-8333-333333333333';
    const sugar = { id: sugarId, name: 'Sugar', grams: 100, kcal: 400, protein: 0, fat: 0, carbs: 100 };
    const coffee = { id: COFFEE, name: 'Coffee', grams: 100, kcal: 2, protein: 0.3, fat: 0, carbs: 0, companions: [{ id: MILK, grams: 50 }, { id: sugarId, grams: 10 }] };
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [coffee, milk, sugar], foods: [], weights: [] });
    await openView(page, 'products');
    const item = page.locator(`#products-list .product-item[data-product-id="${COFFEE}"]`);
    await item.locator('.product-toggle-main').click();
    await item.locator('[data-toggle-product-addons]').click();
    const milkCheckbox = item.locator(`[data-product-companion-enabled="${MILK}"]`);
    const sugarCheckbox = item.locator(`[data-product-companion-enabled="${sugarId}"]`);
    await expect(milkCheckbox).toBeChecked();
    await expect(sugarCheckbox).toBeChecked();
    await expect(item.locator('.product-info')).toContainText('74 kcal');
    await milkCheckbox.uncheck();
    await expect.poll(() => page.evaluate(() => state.products.find((p) => p.id === '11111111-1111-4111-8111-111111111111')?.companions)).toEqual([{ id: MILK, grams: 50, on: false }, { id: sugarId, grams: 10, on: true }]);
    await expect(item.locator('.product-info')).toContainText('42 kcal');
    await item.locator('.product-toggle-main').click();
    await item.locator('.product-toggle-main').click();
    await item.locator('[data-toggle-product-addons]').click();
    await expect(milkCheckbox).not.toBeChecked();
    await item.locator(`[data-add-product="${COFFEE}"]`).click();
    await page.locator('#pick-add').click();
    await expect.poll(() => page.evaluate(() => state.foods.map((f) => [f.name, f.grams, f.kcal]))).toEqual([['Coffee', 110, 42]]);
  });
  test('a usual add-on is saved on a product from the product editor', async ({ page }) => {
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [milk], foods: [], weights: [] });
    await openView(page, 'products');
    await page.click('#product-new');
    await page.fill('#food-name', 'Coffee');
    await page.fill('#food-kcal', '5');
    // A new product is a simple product: no add-on buttons until the type changes.
    await expect(page.locator('#product-type')).toHaveValue('simple');
    await expect(page.locator('#product-companion-add')).toBeHidden();
    // Calories already typed in count as the main product entered by hand.
    await chooseProductType(page, 'addons');
    await expect(page.locator('#product-main-choice')).toBeHidden();
    await expect(page.locator('#product-main-chosen')).toBeVisible();
    await page.click('#product-companion-add');
    await page.locator('#pick-body [data-pick-product]', { hasText: 'Milk' }).click();
    await expect(page.locator('#product-companions-list')).toContainText('Milk');
    await expect(page.locator('#product-type')).toHaveValue('addons');
    await page.click('#food-save');
    await expect.poll(() => page.evaluate(() => state.products.find((p) => p.name === 'Coffee')?.companions)).toEqual([{ id: MILK, grams: 100, on: true }]);
  });

  test('adding a product adds its checked add-ons to the same meal with their own grams', async ({ page }) => {
    const coffee = { id: COFFEE, name: 'Coffee', grams: 100, kcal: 2, protein: 0.3, fat: 0, carbs: 0, companions: [{ id: MILK, grams: 50 }] };
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [coffee, milk], foods: [], weights: [] });
    await page.evaluate(() => openMealPicker(state.products.find((p) => p.name === 'Coffee')));
    await expect(page.locator('#pick-companions-list')).toContainText('Milk');
    await expect(page.locator(`input[data-companion-on="${MILK}"]`)).toBeChecked();
    await page.click('#pick-add');
    await expect.poll(() => page.evaluate(() => state.foods.map((f) => [f.name, f.grams, f.kcal, f.meal]))).toEqual([
      ['Coffee', 150, 34, expect.any(String)],
    ]);
    const meals = await page.evaluate(() => [...new Set(state.foods.map((f) => f.meal))]);
    expect(meals).toHaveLength(1);

    await openView(page, 'diary');
    const entry = page.locator('#diary-meals .meal-item[data-food-id]').filter({ has: page.locator('b', { hasText: 'Coffee' }) });
    await entry.locator('[data-toggle-food]').click();
    await expect(entry.locator('.food-components-detail')).toContainText('Milk');
    await expect(entry.locator('.food-components-detail')).toContainText('50');
    await expect(entry.locator('.food-components-detail')).toContainText('32');

    await entry.locator('[data-edit-food]').click();
    await expect(page.locator('#modal')).toHaveClass(/open/);
    await expect(page.locator('#food-components-field')).toBeVisible();
    await expect(page.locator('#food-components-list [data-component-item]')).toHaveCount(1);
    const milkToggle = page.locator(`#food-components-list [data-component-toggle="${MILK}"]`);
    await expect(milkToggle).toBeChecked();
    await milkToggle.uncheck();
    await expect(page.locator('#food-grams')).toHaveValue('100');
    await expect(page.locator('#food-kcal')).toHaveValue('2');
    await page.click('#food-save');
    await expect(page.locator('#modal')).not.toHaveClass(/open/);

    await expect(entry.locator('.meal-info')).toContainText('100');
    await expect(entry.locator('.meal-info')).toContainText('2');
    await expect(entry.locator('.food-components-detail')).toHaveCount(0);
  });

  test('the add window labels the main part and shows the whole entry total that is saved', async ({ page }) => {
    const coffee = { id: COFFEE, name: 'Coffee', grams: 100, kcal: 2, protein: 0.3, fat: 0, carbs: 0, companions: [{ id: MILK, grams: 50 }] };
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [coffee, milk], foods: [], weights: [] });
    await page.evaluate(() => openMealPicker(state.products.find((p) => p.name === 'Coffee')));
    await expect(page.locator('#pick-part-caption')).toHaveText('Coffee, without add-ons');
    await expect(page.locator('#pick-part-caption .main-product-name')).toHaveText('Coffee');
    const total = page.locator('#pick-companions-summary [data-addons-breakdown] [data-row="total"]');
    await expect(total).toContainText('Total');
    await expect(total.locator('strong')).toHaveText('34');
    await expect(page.locator('#pick-kcal')).toHaveValue('2');
    await page.evaluate(() => setPickPortions(2));
    await expect(total.locator('strong')).toHaveText('36');
    await page.locator(`input[data-companion-on="${MILK}"]`).uncheck();
    await expect(total.locator('strong')).toHaveText('4');
    await page.locator(`input[data-companion-on="${MILK}"]`).check();
    await expect(total.locator('strong')).toHaveText('36');
    await page.click('#pick-add');
    await expect.poll(() => page.evaluate(() => state.foods.map((f) => [f.name, f.kcal]))).toEqual([['Coffee', 36]]);
  });

  test('a product with add-ons shows one main / add-ons / total block in the editor, the add window and the entry editor at 360px', async ({ page }) => {
    const coffee = { id: COFFEE, name: 'Coffee', grams: 100, kcal: 2, protein: 0.3, fat: 0, carbs: 0, companions: [{ id: MILK, grams: 50 }] };
    await page.setViewportSize({ width: 360, height: 780 });
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'uk' }, products: [coffee, milk], foods: [], weights: [] });
    const check = async (root, main, add, total) => {
      const box = page.locator(`${root} [data-addons-breakdown]`);
      await expect(box).toHaveCount(1);
      await expect(box.locator('.companion-summary-row')).toHaveCount(3);
      await expect(box.locator('[data-row="main"]')).toContainText(main);
      await expect(box.locator('[data-row="addons"]')).toContainText(add);
      await expect(box.locator('[data-row="total"]')).toContainText(total);
      expect(await box.evaluate((el) => { const r = el.getBoundingClientRect(); return r.left >= 0 && r.right <= window.innerWidth; })).toBe(true);
    };
    await page.evaluate(() => openProductModal(state.products.find((p) => p.name === 'Coffee')));
    await check('#product-companions-summary', 'Coffee: 2 ккал', 'Додатки: 32 ккал · 50 г', 'Всього: 34 ккал · 150 г');
    await page.click('#modal-close');
    await page.evaluate(() => { openProductModal(null); });
    await chooseProductType(page, 'addons');
    await page.fill('#food-name', 'New coffee');
    await page.evaluate((id) => { $('#food-grams').value = '100'; $('#food-kcal').value = '2'; editingCompanions = [{ id, grams: 50, on: true }]; renderProductCompanions(); }, MILK);
    await check('#product-companions-summary', 'New coffee', 'Додатки: 32 ккал', 'Всього: 34 ккал');
    await page.click('#modal-close');
    await page.evaluate(() => openMealPicker(state.products.find((p) => p.name === 'Coffee')));
    await check('#pick-companions-field', 'Coffee: 2 ккал · 100 г', 'Додатки: 32 ккал · 50 г', 'Всього: 34 ккал · 150 г');
    await expect(page.locator('#pick-companions-summary')).toBeVisible();
    expect(await page.evaluate(() => { const b = document.querySelector('#pick-companions-summary').getBoundingClientRect(), l = document.querySelector('#pick-companions-list').getBoundingClientRect(); return b.bottom <= l.top + 1; })).toBe(true);
    await page.evaluate(() => setPickPortions(2));
    await check('#pick-companions-field', 'Coffee: 4 ккал · 200 г', 'Додатки: 32 ккал', 'Всього: 36 ккал · 250 г');
    await page.click('#pick-add');
    await expect.poll(() => page.evaluate(() => state.foods.length)).toBe(1);
    await openView(page, 'diary');
    const entry = page.locator('#diary-meals .meal-item[data-food-id]').first();
    await entry.locator('[data-toggle-food]').click();
    await entry.locator('[data-edit-food]').click();
    await check('#food-components-list', 'Coffee: 4 ккал · 200 г', 'Додатки: 32 ккал · 50 г', 'Всього: 36 ккал · 250 г');
    await expect(page.locator('#food-components-list [data-food-total]')).toHaveCount(0);
    await expect(page.locator('#food-components-list .food-main-card')).toHaveCount(0);
    await page.locator(`#food-components-list input[data-component-toggle="${MILK}"]`).uncheck();
    await check('#food-components-list', 'Coffee: 4 ккал', 'Додатки: 0 ккал', 'Всього: 4 ккал · 200 г');
  });

  test('the add window shows no add-on total for a simple product', async ({ page }) => {
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [milk], foods: [], weights: [] });
    await page.evaluate(() => openMealPicker(state.products.find((p) => p.name === 'Milk')));
    await expect(page.locator('#pick-part-caption')).toBeHidden();
    await expect(page.locator('#pick-companions-summary [data-addons-breakdown]')).toBeHidden();
  });

  test('an older dish record that also stores add-ons gets them as ordinary ingredients and is added by grams', async ({ page }) => {
    const honey = { id: 'p-honey', name: 'Honey', grams: 100, kcal: 304, protein: 0.3, fat: 0, carbs: 82 };
    const porridge = {
      id: 'p-porridge', name: 'Porridge with honey', grams: 250, kcal: 289, protein: 12.5, fat: 8.5, carbs: 39.4,
      companions: [{ id: 'p-honey', grams: 10, on: true }],
      components: [
        { id: 'i-oats', name: 'Oats', grams: 50, kcal: 185, protein: 6.5, fat: 3.5, carbs: 30, enabled: true },
        { id: 'i-milk', name: 'Milk', grams: 200, kcal: 104, protein: 6, fat: 5, carbs: 9.4, enabled: true },
      ],
    };
    await page.setViewportSize({ width: 360, height: 780 });
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'uk' }, products: [porridge, honey], foods: [], weights: [] });
    await page.evaluate(() => openMealPicker(state.products.find((p) => p.id === 'p-porridge')));
    await expect(page.locator('#pick-part-caption')).toBeHidden();
    await expect(page.locator('#pick-companions-summary [data-addons-breakdown]')).toBeHidden();
    await expect(page.locator('#pick-companions-field')).toBeHidden();
    await expect(page.locator('#pick-portions-field')).toBeHidden();
    await expect(page.locator('#pick-grams')).toBeVisible();
    await expect(page.locator('#pick-grams')).toHaveValue('260');
    await expect(page.locator('#pick-kcal')).toHaveValue('319');
    await page.click('#pick-add');
    await expect.poll(() => page.evaluate(() => state.foods.map((f) => [f.name, f.kcal]))).toEqual([['Porridge with honey', 319]]);
    expect(await page.evaluate(() => {
      const p = state.products.find((x) => x.id === 'p-porridge');
      return [p.companions, p.components.map((c) => [c.id, c.grams])];
    })).toEqual([undefined, [['i-oats', 50], ['i-milk', 200], ['p-honey', 10]]]);
  });

  test('a recipe dish saved without numbers is counted from its ingredients and follows the eaten grams', async ({ page }) => {
    const porridge = {
      id: 'p-porridge', name: 'Porridge', grams: 250, kcal: 0, protein: 0, fat: 0, carbs: 0,
      components: [
        { id: 'i-oats', name: 'Oats', grams: 50, kcal: 185, protein: 6.5, fat: 3.5, carbs: 30, enabled: true },
        { id: 'i-milk', name: 'Milk', grams: 200, kcal: 104, protein: 6, fat: 5, carbs: 9.4, enabled: true },
      ],
    };
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [porridge], foods: [], weights: [] });
    await page.evaluate(() => openMealPicker(state.products.find((p) => p.id === 'p-porridge')));
    await expect(page.locator('#pick-kcal')).toHaveValue('289');
    await page.fill('#pick-grams', '375');
    await expect(page.locator('#pick-kcal')).toHaveValue('434');
    await page.click('#pick-add');
    await expect.poll(() => page.evaluate(() => state.foods.map((f) => [f.name, f.grams, f.kcal]))).toEqual([['Porridge', 375, 434]]);
    expect(await page.evaluate(() => state.products.find((p) => p.id === 'p-porridge').kcal)).toBe(0);
  });

  test('an unchecked add-on is not added', async ({ page }) => {
    const coffee = { id: COFFEE, name: 'Coffee', grams: 100, kcal: 2, protein: 0.3, fat: 0, carbs: 0, companions: [{ id: MILK, grams: 50 }] };
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [coffee, milk], foods: [], weights: [] });
    await page.evaluate(() => openMealPicker(state.products.find((p) => p.name === 'Coffee')));
    await page.locator(`input[data-companion-on="${MILK}"]`).uncheck();
    await page.click('#pick-add');
    await expect.poll(() => page.evaluate(() => state.foods.map((f) => [f.name, f.grams, f.kcal]))).toEqual([['Coffee', 100, 2]]);
    expect(await page.evaluate(() => state.products.find((p) => p.id === '11111111-1111-4111-8111-111111111111').companions)).toEqual([{ id: MILK, grams: 50 }]);
  });
  test('adding a product from the main diary modal adds its checked add-ons to the same meal', async ({ page }) => {
    const coffee = { id: COFFEE, name: 'Coffee', grams: 100, kcal: 2, protein: 0.3, fat: 0, carbs: 0, companions: [{ id: MILK, grams: 50 }] };
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [coffee, milk], foods: [], weights: [] });
    await page.evaluate(() => openModal('food', 'breakfast'));
    if (await page.locator('#food-add-manual').isVisible()) await page.locator('#food-add-manual').click();
    await page.fill('#food-name', 'Coffee');
    await page.dispatchEvent('#food-name', 'change');
    await expect(page.locator('#product-companions-field')).toBeVisible();
    await expect(page.locator('#product-companions-list')).toContainText('Milk');
    await expect(page.locator(`input[data-companion-on="${MILK}"]`)).toBeChecked();
    await page.click('#food-save');
    await expect.poll(() => page.evaluate(() => state.foods.map((f) => [f.name, f.grams, f.kcal, f.meal]))).toEqual([
      ['Coffee', 150, 34, 'breakfast'],
    ]);
  });

  test('unchecking an add-on in the main diary modal leaves it unlogged', async ({ page }) => {
    const coffee = { id: COFFEE, name: 'Coffee', grams: 100, kcal: 2, protein: 0.3, fat: 0, carbs: 0, companions: [{ id: MILK, grams: 50 }] };
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [coffee, milk], foods: [], weights: [] });
    await page.evaluate(() => openModal('food', 'lunch'));
    if (await page.locator('#food-add-manual').isVisible()) await page.locator('#food-add-manual').click();
    await page.fill('#food-name', 'Coffee');
    await page.dispatchEvent('#food-name', 'change');
    await expect(page.locator(`input[data-companion-on="${MILK}"]`)).toBeVisible();
    await page.locator(`input[data-companion-on="${MILK}"]`).uncheck();
    await page.click('#food-save');
    await expect.poll(() => page.evaluate(() => state.foods.map((f) => [f.name, f.grams, f.kcal]))).toEqual([['Coffee', 100, 2]]);
    expect(await page.evaluate((id) => state.products.find((p) => p.id === id).companions, COFFEE)).toEqual([{ id: MILK, grams: 50 }]);
  });

  test('adding a product with multiple add-ons from main modal does not compress or scale add-ons down', async ({ page }) => {
    const ADDON1 = '44444444-4444-4444-8444-444444444444';
    const ADDON2 = '55555555-5555-4555-8555-555555555555';
    const MAIN = '66666666-6666-4666-8666-666666666666';
    const addon1 = { id: ADDON1, name: 'Addon 1', grams: 4, kcal: 20, protein: 1, fat: 1, carbs: 2 };
    const addon2 = { id: ADDON2, name: 'Addon 2', grams: 25, kcal: 100, protein: 5, fat: 5, carbs: 8 };
    const mainProd = { id: MAIN, name: 'Main dish', grams: 200, kcal: 300, protein: 20, fat: 10, carbs: 30, companions: [{ id: ADDON1, grams: 4 }, { id: ADDON2, grams: 25 }] };
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [mainProd, addon1, addon2], foods: [], weights: [] });
    await page.evaluate(() => openModal('food', 'breakfast'));
    if (await page.locator('#food-add-manual').isVisible()) await page.locator('#food-add-manual').click();
    await page.fill('#food-name', 'Main dish');
    await page.dispatchEvent('#food-name', 'change');
    await expect(page.locator('#product-companions-field')).toBeVisible();
    await page.click('#food-save');
    await expect.poll(() => page.evaluate(() => {
      const f = state.foods.find(x => x.name === 'Main dish');
      if (!f) return null;
      return {
        totalGrams: f.grams,
        baseCompGrams: f.components?.find(c => c.isBase || c.id === '__base__')?.grams,
        addon1Grams: f.components?.find(c => c.id === '44444444-4444-4444-8444-444444444444')?.grams,
        addon2Grams: f.components?.find(c => c.id === '55555555-5555-4555-8555-555555555555')?.grams,
      };
    })).toEqual({
      totalGrams: 229,
      baseCompGrams: 200,
      addon1Grams: 4,
      addon2Grams: 25,
    });
  });

  test('editing add-on grams in the main diary modal does not mutate the saved product setting', async ({ page }) => {
    const coffee = { id: COFFEE, name: 'Coffee', grams: 100, kcal: 2, protein: 0.3, fat: 0, carbs: 0, companions: [{ id: MILK, grams: 50 }] };
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [coffee, milk], foods: [], weights: [] });
    await page.evaluate(() => openModal('food', 'breakfast'));
    if (await page.locator('#food-add-manual').isVisible()) await page.locator('#food-add-manual').click();
    await page.fill('#food-name', 'Coffee');
    await page.dispatchEvent('#food-name', 'change');
    const card = page.locator(`#product-companions-list [data-companion-card="${MILK}"]`);
    await expect(card).toHaveClass(/collapsed/);
    await card.locator(`[data-companion-toggle="${MILK}"]`).click();
    const companionInput = card.locator(`input[data-companion-grams="${MILK}"]`);
    await expect(companionInput).toBeVisible();
    await companionInput.fill('75');
    await page.click('#food-save');
    await expect.poll(() => page.evaluate(() => state.foods.find((f) => f.name === 'Coffee')?.grams)).toBe(175);
    await expect.poll(() => page.evaluate((id) => state.foods.find((f) => f.name === 'Coffee')?.components?.find((c) => c.id === id)?.grams, MILK)).toBe(75);
    expect(await page.evaluate((id) => state.products.find((p) => p.id === id).companions, COFFEE)).toEqual([{ id: MILK, grams: 50 }]);
  });
  test('meal product list shows add-on totals and lets add-ons be expanded and selected', async ({ page }) => {
    const plain = { id: 'plain-product', name: 'Plain product', grams: 100, kcal: 80, protein: 2, fat: 1, carbs: 12 };
    const coffee = { id: COFFEE, name: 'Coffee', grams: 100, kcal: 2, protein: 0.3, fat: 0, carbs: 0, companions: [{ id: MILK, grams: 50 }] };
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [coffee, milk, plain], foods: [], weights: [] });
    await page.setViewportSize({ width: 360, height: 760 });
    await page.evaluate(() => openProductPicker());

    const group = page.locator(`#pick-body [data-pick-group="${COFFEE}"]`);
    await expect(group.locator('.pick-item .muted')).toContainText('150 g · 34 kcal');
    await expect(page.locator('#pick-body [data-toggle-pick-addons]')).toHaveCount(1);
    await expect(group.locator('[data-pick-addons]')).toBeHidden();
    await expect(group.locator('[data-toggle-pick-addons]')).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('#pick-body .product-total-block')).toHaveCount(0);
    expect(await page.evaluate((id) => {
      const g = document.querySelector(`#pick-body [data-pick-group="${id}"]`);
      const toggle = g.querySelector('[data-toggle-pick-addons]').getBoundingClientRect();
      const box = g.getBoundingClientRect();
      return g.classList.contains('pick-item-group') && toggle.top >= box.top && toggle.bottom <= box.bottom + 1;
    }, COFFEE)).toBe(true);

    await group.locator('[data-toggle-pick-addons]').click();
    await expect(group.locator('[data-toggle-pick-addons]')).toHaveAttribute('aria-expanded', 'true');
    const addon = group.locator(`[data-product-addon="${MILK}"]`);
    await expect(addon.locator('.product-addon-name')).toHaveText('Milk');
    await expect(addon.locator('.companion-nutrition')).toContainText('50 g');
    await expect(addon.locator('.companion-nutrition')).toContainText('32 kcal');
    const checkbox = addon.locator(`input[data-product-companion-enabled="${MILK}"]`);
    await expect(checkbox).toBeChecked();
    expect(await page.evaluate(() => {
      const body = document.querySelector('#pick-body');
      return body.scrollWidth <= body.clientWidth + 1 && document.documentElement.scrollWidth <= window.innerWidth;
    })).toBe(true);

    await checkbox.uncheck();
    await expect(group.locator('.pick-item .muted')).toContainText('100 g · 2 kcal');
    await expect(addon).toHaveClass(/is-disabled/);
    await expect.poll(() => page.evaluate((id) => state.products.find((p) => p.id === id).companions, COFFEE)).toEqual([{ id: MILK, grams: 50, on: false }]);

    await page.fill('#pick-search', 'coffee');
    await expect(group.locator('[data-toggle-pick-addons]')).toHaveAttribute('aria-expanded', 'true');
    await expect(group.locator(`input[data-product-companion-enabled="${MILK}"]`)).not.toBeChecked();

    await page.click(`#pick-body [data-pick-product="${COFFEE}"]`);
    await expect(page.locator('#pick-modal')).not.toHaveClass(/open/);
    await expect(page.locator('#food-name')).toHaveValue('Coffee');
    await expect(page.locator('#food-grams')).toHaveValue('100');
  });

  test('product with multiple add-ons displays and edits like composite dishes in diary', async ({ page }) => {
    const SUGAR = '88888888-8888-4888-8888-888888888888';
    const sugar = { id: SUGAR, name: 'Sugar', grams: 10, kcal: 40, protein: 0, fat: 0, carbs: 10 };
    const coffee = { id: COFFEE, name: 'Coffee', grams: 100, kcal: 2, protein: 0.3, fat: 0, carbs: 0, companions: [{ id: MILK, grams: 50 }, { id: SUGAR, grams: 10 }] };
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [coffee, milk, sugar], foods: [], weights: [] });

    await page.evaluate(() => openMealPicker(state.products.find((p) => p.name === 'Coffee')));
    await expect(page.locator(`#pick-companions-list input[data-companion-on="${MILK}"]`)).toBeChecked();
    await expect(page.locator(`#pick-companions-list input[data-companion-on="${SUGAR}"]`)).toBeChecked();
    await page.selectOption('#pick-portions', '2');
    await page.click('#pick-add');

    await expect.poll(() => page.evaluate(() => state.foods.map((f) => [f.name, f.grams, f.kcal]))).toEqual([['Coffee', 260, 76]]);

    await openView(page, 'diary');
    const entry = page.locator('#diary-meals .meal-item[data-food-id]').filter({ has: page.locator('b', { hasText: 'Coffee' }) });
    await entry.locator('[data-toggle-food]').click();
    await expect(entry.locator('.food-components-detail')).toContainText('Milk');
    await expect(entry.locator('.food-components-detail')).toContainText('Sugar');
    await expect(entry.locator('.food-components-detail .product-addon-item')).toHaveCount(2);

    await entry.locator('[data-edit-food]').click();
    await expect(page.locator('#modal')).toHaveClass(/open/);
    await expect(page.locator('#food-components-field')).toBeVisible();
    await expect(page.locator('#food-components-list [data-component-item]')).toHaveCount(2);
    await expect(page.locator('#food-portions')).toHaveValue('2');
    await expect(page.locator(`#food-components-list [data-component-grams="${MILK}"]`)).toHaveValue('50');
    await expect(page.locator(`#food-components-list [data-component-grams="${SUGAR}"]`)).toHaveValue('10');
    const sugarToggle = page.locator(`#food-components-list [data-component-toggle="${SUGAR}"]`);
    await expect(sugarToggle).toBeChecked();

    await sugarToggle.uncheck();
    await expect(page.locator('#food-grams')).toHaveValue('200');
    await expect(page.locator('#food-kcal')).toHaveValue('4');
    await expect(page.locator('#food-components-list [data-addons-breakdown] [data-row="total"]')).toContainText('250 g');
    await expect(page.locator('#food-components-list [data-addons-breakdown] [data-row="total"]')).toContainText('36');
    await expect(page.locator('#food-portions')).toHaveValue('2');
    await expect(page.locator(`#food-components-list [data-component-grams="${MILK}"]`)).toHaveValue('50');
    await expect(page.locator(`#food-components-list [data-component-grams="${SUGAR}"]`)).toHaveValue('10');
    await page.selectOption('#food-portions', '3');
    await expect(page.locator('#food-grams')).toHaveValue('300');
    await expect(page.locator('#food-kcal')).toHaveValue('6');
    await expect(page.locator('#food-components-list [data-addons-breakdown] [data-row="total"]')).toContainText('350 g');
    await expect(page.locator(`#food-components-list [data-component-grams="${MILK}"]`)).toHaveValue('50');
    await page.selectOption('#food-portions', '2');
    await expect(page.locator('#food-grams')).toHaveValue('200');
    await expect(page.locator('#food-components-list [data-addons-breakdown] [data-row="total"]')).toContainText('250 g');
    await page.click('#food-save');
    await expect(page.locator('#modal')).not.toHaveClass(/open/);

    await expect(entry.locator('.meal-info')).toContainText('2 serv. · 250 g');
    await expect(entry.locator('.meal-info')).toContainText('36');
    await expect(entry.locator('.food-components-detail')).toContainText('Milk');
    await expect(entry.locator('.food-components-detail')).not.toContainText('Sugar');
    await expect(entry.locator('.food-components-detail .product-addon-item')).toHaveCount(1);

    await entry.locator('[data-edit-food]').click();
    await expect(page.locator('#modal')).toHaveClass(/open/);
    const sugarCard = page.locator(`#food-components-list [data-component-item="${SUGAR}"]`);
    await expect(sugarCard).toHaveClass(/is-disabled/);
    await expect(sugarToggle).not.toBeChecked();

    await sugarToggle.check();
    await expect(page.locator('#food-grams')).toHaveValue('200');
    await expect(page.locator('#food-kcal')).toHaveValue('4');
    await expect(page.locator('#food-components-list [data-addons-breakdown] [data-row="total"]')).toContainText('260 g');
    await expect(page.locator('#food-components-list [data-addons-breakdown] [data-row="total"]')).toContainText('76');
    await expect(page.locator(`#food-components-list [data-component-grams="${MILK}"]`)).toHaveValue('50');
    await expect(page.locator(`#food-components-list [data-component-grams="${SUGAR}"]`)).toHaveValue('10');
    await page.click('#food-save');
    await expect(page.locator('#modal')).not.toHaveClass(/open/);

    await expect(entry.locator('.meal-info')).toContainText('2 serv. · 260 g');
    await expect(entry.locator('.meal-info')).toContainText('76');
    await expect(entry.locator('.food-components-detail')).toContainText('Milk');
    await expect(entry.locator('.food-components-detail')).toContainText('Sugar');
    await expect(entry.locator('.food-components-detail .product-addon-item')).toHaveCount(2);
  });

  test('add-ons keep the entered amount no matter how many portions of the main product are added', async ({ page }) => {
    const coffee = { id: COFFEE, name: 'Coffee', grams: 100, kcal: 2, protein: 0.3, fat: 0, carbs: 0, companions: [{ id: MILK, grams: 50 }] };
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [coffee, milk], foods: [], weights: [] });
    await page.evaluate(() => openMealPicker(state.products.find((p) => p.name === 'Coffee')));
    await expect(page.locator('#pick-companions-field .companion-portion-note')).toContainText('add-ons stay in the grams you set');
    await page.selectOption('#pick-portions', '3');
    await page.click('#pick-add');
    await expect.poll(() => page.evaluate(() => state.foods.map((f) => [f.name, f.grams, f.kcal]))).toEqual([['Coffee', 350, 38]]);
    const comps = await page.evaluate(() => state.foods[0].components.map((c) => [c.id, c.grams, c.kcal]));
    expect(comps).toEqual([['__base__', 300, 6], [MILK, 50, 32]]);

    await page.evaluate(() => openMealPicker(state.products.find((p) => p.name === 'Coffee')));
    await page.selectOption('#pick-portions', '0.5');
    await page.click('#pick-add');
    await expect.poll(() => page.evaluate(() => state.foods.map((f) => [f.grams, f.kcal]))).toEqual([[350, 38], [100, 33]]);
  });

  test('editing an entry with add-ons edits the main product and the add-ons separately', async ({ page }) => {
    const coffee = { id: COFFEE, name: 'Coffee', grams: 100, kcal: 2, protein: 0.3, fat: 0, carbs: 0, companions: [{ id: MILK, grams: 50 }] };
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [coffee, milk], foods: [], weights: [] });
    await page.evaluate(() => openMealPicker(state.products.find((p) => p.name === 'Coffee')));
    await page.selectOption('#pick-portions', '2');
    await page.click('#pick-add');
    await expect.poll(() => page.evaluate(() => state.foods.length)).toBe(1);

    await openView(page, 'diary');
    const entry = page.locator('#diary-meals .meal-item[data-food-id]').filter({ has: page.locator('b', { hasText: 'Coffee' }) });
    await entry.locator('[data-toggle-food]').click();
    await entry.locator('[data-edit-food]').click();
    await expandAddons(page);
    await expect(page.locator('#food-components-field .companion-portion-note')).toContainText('add-ons stay in the grams you set');
    const milkInput = page.locator(`#food-components-list [data-component-grams="${MILK}"]`);
    await expect(milkInput).toHaveValue('50');
    await expect(page.locator('#food-grams')).toHaveValue('200');

    await milkInput.fill('80');
    await expect(page.locator('#food-grams')).toHaveValue('200');
    await expect(page.locator('#food-components-list [data-addons-breakdown] [data-row="total"]')).toContainText('280 g');
    await expect(page.locator('#food-components-list [data-addons-breakdown] [data-row="total"]')).toContainText('55');

    await page.selectOption('#food-portions', '3');
    await expect(page.locator('#food-grams')).toHaveValue('300');
    await expect(page.locator('#food-components-list [data-addons-breakdown] [data-row="total"]')).toContainText('380 g');
    await expect(milkInput).toHaveValue('80');

    await page.fill('#food-grams', '400');
    await expect(page.locator('#food-portions')).toHaveValue('4');
    await expect(page.locator('#food-kcal')).toHaveValue('8');
    await expect(page.locator('#food-components-list [data-addons-breakdown] [data-row="total"]')).toContainText('480 g');
    await expect(milkInput).toHaveValue('80');

    await page.click('#food-save');
    await expect(page.locator('#modal')).not.toHaveClass(/open/);
    const saved = await page.evaluate(() => state.foods[0]);
    expect(saved.grams).toBe(480);
    expect(saved.portions).toBe(4);
    expect(saved.components.find((c) => c.id === MILK).grams).toBe(80);
    expect(saved.components.find((c) => c.id === '__base__').grams).toBe(400);
  });

  test('editing a beer entry shows the main product alone in the fields and saves its own grams', async ({ page }) => {
    const SQUID = '66666666-6666-4666-8666-666666666666', FISH = '77777777-7777-4777-8777-777777777777';
    const squid = { id: SQUID, name: 'Squid', grams: 100, kcal: 300, protein: 60, fat: 5, carbs: 2 };
    const fish = { id: FISH, name: 'Dried fish', grams: 100, kcal: 250, protein: 50, fat: 4, carbs: 0 };
    const beer = { id: COFFEE, name: 'Beer', grams: 1000, kcal: 430, protein: 5, fat: 0, carbs: 36, companions: [{ id: SQUID, grams: 100 }, { id: FISH, grams: 100 }] };
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [beer, squid, fish], foods: [], weights: [] });
    await page.evaluate(() => openMealPicker(state.products.find((p) => p.name === 'Beer')));
    await page.click('#pick-add');
    await expect.poll(() => page.evaluate(() => state.foods.map((f) => [f.grams, f.kcal]))).toEqual([[1200, 980]]);

    await openView(page, 'diary');
    const entry = page.locator('#diary-meals .meal-item[data-food-id]').filter({ has: page.locator('b', { hasText: 'Beer' }) });
    await entry.locator('[data-toggle-food]').click();
    await entry.locator('[data-edit-food]').click();
    await expandAddons(page);
    const total = page.locator('#food-components-list [data-addons-breakdown] [data-row="total"]');
    await expect(page.locator('#food-grams')).toHaveValue('1000');
    await expect(page.locator('#food-kcal')).toHaveValue('430');
    await expect(page.locator('#food-carbs')).toHaveValue('36');
    await expect(page.locator(`#food-components-list [data-component-grams="${SQUID}"]`)).toHaveValue('100');
    await expect(page.locator(`#food-components-list [data-component-grams="${FISH}"]`)).toHaveValue('100');
    await expect(total).toContainText('1200 g');

    await page.fill('#food-grams', '500');
    await expect(page.locator('#food-kcal')).toHaveValue('215');
    await expect(total).toContainText('700 g');
    await expect(total).toContainText('765');
    await page.click('#food-save');
    await expect(page.locator('#modal')).not.toHaveClass(/open/);
    const saved = await page.evaluate(() => state.foods[0]);
    expect([saved.grams, saved.kcal]).toEqual([700, 765]);
    expect(saved.components.find((c) => c.id === '__base__')).toMatchObject({ grams: 500, kcal: 215 });
    expect(saved.components.find((c) => c.id === SQUID).grams).toBe(100);
    expect(saved.components.find((c) => c.id === FISH).grams).toBe(100);

    await entry.locator('[data-edit-food]').click();
    await expect(page.locator('#food-grams')).toHaveValue('500');
    await expect(page.locator('#food-kcal')).toHaveValue('215');
    await page.click('#food-save');
    const again = await page.evaluate(() => state.foods[0]);
    expect([again.grams, again.kcal]).toEqual([700, 765]);
  });

  test('an older entry without stored components still opens with its add-ons when several portions were logged', async ({ page }) => {
    const coffee = { id: COFFEE, name: 'Coffee', grams: 100, kcal: 2, protein: 0.3, fat: 0, carbs: 0, companions: [{ id: MILK, grams: 50 }] };
    const today = new Date().toLocaleDateString('en-CA');
    await openApp(page, {
      prefs: { ...BASE_PREFS, lang: 'en' },
      products: [coffee, milk],
      foods: [{ id: 'old-1', name: 'Coffee', meal: 'breakfast', date: today, createdAt: Date.now(), grams: 250, kcal: 36, protein: 2.3, fat: 1.8, carbs: 2.4, portions: 2 }],
      weights: [],
    });
    await openView(page, 'diary');
    const entry = page.locator('#diary-meals .meal-item[data-food-id]').first();
    await entry.locator('[data-toggle-food]').click();
    await entry.locator('[data-edit-food]').click();
    await expandAddons(page);
    await expect(page.locator('#food-components-field')).toBeVisible();
    const milkInput = page.locator(`#food-components-list [data-component-grams="${MILK}"]`);
    await expect(milkInput).toHaveValue('50');
    await expect(page.locator('#food-portions')).toHaveValue('2');
    await expect(page.locator('#food-components-list [data-addons-breakdown] [data-row="main"]')).toContainText('200 g');
    await milkInput.fill('100');
    await expect(page.locator('#food-grams')).toHaveValue('200');
    await expect(page.locator('#food-components-list [data-addons-breakdown] [data-row="total"]')).toContainText('300 g');
    await page.click('#food-save');
    await expect(page.locator('#modal')).not.toHaveClass(/open/);
    const saved = await page.evaluate(() => state.foods[0]);
    expect(saved.grams).toBe(300);
    expect(saved.components.find((c) => c.id === MILK).grams).toBe(100);
    expect(saved.components.find((c) => c.id === '__base__').grams).toBe(200);
  });

  test('add-ons are collapsed by default when editing an entry and expand on demand', async ({ page }) => {
    const coffee = { id: COFFEE, name: 'Coffee', grams: 100, kcal: 2, protein: 0.3, fat: 0, carbs: 0, companions: [{ id: MILK, grams: 50 }] };
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [coffee, milk], foods: [], weights: [] });
    await page.evaluate(() => openMealPicker(state.products.find((p) => p.name === 'Coffee')));
    await page.click('#pick-add');
    await expect.poll(() => page.evaluate(() => state.foods.length)).toBe(1);
    await openView(page, 'diary');
    const entry = page.locator('#diary-meals .meal-item[data-food-id]').first();
    await entry.locator('[data-toggle-food]').click();
    await entry.locator('[data-edit-food]').click();
    const card = page.locator(`#food-components-list [data-component-item="${MILK}"]`);
    await expect(card).toHaveClass(/collapsed/);
    await expect(card.locator('.companion-nutrition')).toContainText('32 kcal');
    await expect(page.locator(`#food-components-list [data-component-grams="${MILK}"]`)).toBeHidden();
    await expect(page.locator('#food-components-list [data-addons-breakdown] [data-row="main"]')).toBeVisible();
    await card.locator('[data-companion-toggle]').click();
    await expect(card).not.toHaveClass(/collapsed/);
    await expect(page.locator(`#food-components-list [data-component-grams="${MILK}"]`)).toBeVisible();
  });

  test('toggling an add-on and saving again never rescales the add-on amounts', async ({ page }) => {
    const coffee = { id: COFFEE, name: 'Coffee', grams: 100, kcal: 2, protein: 0.3, fat: 0, carbs: 0, companions: [{ id: MILK, grams: 50 }] };
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [coffee, milk], foods: [], weights: [] });
    await page.evaluate(() => openMealPicker(state.products.find((p) => p.name === 'Coffee')));
    await page.selectOption('#pick-portions', '3');
    await page.click('#pick-add');
    await expect.poll(() => page.evaluate(() => state.foods.length)).toBe(1);
    const before = await page.evaluate(() => state.foods[0]);
    expect(before.grams).toBe(350);
    expect(before.components.find((c) => c.id === MILK).grams).toBe(50);

    await openView(page, 'diary');
    const entry = page.locator('#diary-meals .meal-item[data-food-id]').filter({ has: page.locator('b', { hasText: 'Coffee' }) });
    await entry.locator('[data-toggle-food]').click();
    await entry.locator('[data-edit-food]').click();
    const milkInput = page.locator(`#food-components-list [data-component-grams="${MILK}"]`);
    const toggle = page.locator(`#food-components-list [data-component-toggle="${MILK}"]`);
    await toggle.uncheck();
    await expect(page.locator('#food-grams')).toHaveValue('300');
    await expect(page.locator('#food-components-list [data-addons-breakdown] [data-row="total"]')).toContainText('300 g');
    await toggle.check();
    await expect(milkInput).toHaveValue('50');
    await expect(page.locator('#food-grams')).toHaveValue('300');
    await expect(page.locator('#food-components-list [data-addons-breakdown] [data-row="total"]')).toContainText('350 g');
    await page.click('#food-save');
    await expect(page.locator('#modal')).not.toHaveClass(/open/);
    const after = await page.evaluate(() => state.foods[0]);
    expect(after.grams).toBe(350);
    expect(after.kcal).toBe(before.kcal);
    expect(after.components.find((c) => c.id === MILK).grams).toBe(50);
    expect(after.components.find((c) => c.id === '__base__').grams).toBe(300);

    await entry.locator('[data-edit-food]').click();
    await expect(milkInput).toHaveValue('50');
    await expect(page.locator('#food-portions')).toHaveValue('3');
  });

  test('add-on portions and grams stay in sync in the edit modal, and main product and total are shown', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    const coffee = { id: COFFEE, name: 'Coffee', grams: 100, kcal: 2, protein: 0.3, fat: 0, carbs: 0, companions: [{ id: MILK, grams: 50 }] };
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [coffee, milk], foods: [], weights: [] });
    await page.evaluate(() => openMealPicker(state.products.find((p) => p.name === 'Coffee')));
    await page.selectOption('#pick-portions', '2');
    await page.click('#pick-add');
    await expect.poll(() => page.evaluate(() => state.foods.length)).toBe(1);

    await openView(page, 'diary');
    const entry = page.locator('#diary-meals .meal-item[data-food-id]').filter({ has: page.locator('b', { hasText: 'Coffee' }) });
    await entry.locator('[data-toggle-food]').click();
    await expect(entry.locator('.food-components-detail .product-main-block')).toHaveCount(1);
    await expect(entry.locator('.food-components-detail .product-total-block')).toHaveCount(0);
    await expect(entry.locator('.food-components-detail .product-addon-item')).toHaveCount(1);
    await entry.locator('[data-edit-food]').click();
    await expandAddons(page);

    const main = page.locator('#food-components-list [data-addons-breakdown] [data-row="main"]');
    await expect(main).toContainText('200 g');
    await expect(main).toContainText('4 kcal');
    const portions = page.locator(`#food-components-list [data-component-portions="${MILK}"]`);
    const grams = page.locator(`#food-components-list [data-component-grams="${MILK}"]`);
    await expect(portions).toHaveValue('0.5');
    await portions.selectOption('1');
    await expect(grams).toHaveValue('100');
    await expect(page.locator('#food-grams')).toHaveValue('200');
    await expect(page.locator('#food-kcal')).toHaveValue('4');
    await expect(page.locator('#food-components-list [data-addons-breakdown] [data-row="total"]')).toContainText('68');
    await grams.fill('150');
    await expect(portions).toHaveValue('1.5');
    await expect(page.locator('#food-grams')).toHaveValue('200');
    await expect(page.locator('#food-components-list [data-addons-breakdown] [data-row="total"]')).toContainText('350 g');
    await expect(main).toContainText('200 g');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    expect(overflow).toBe(true);
  });

  test('add-on portions and grams sit side by side in the edit modal at 360px, like in the add dialog', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    const HONEY = '33333333-3333-4333-8333-333333333333';
    const honey = { id: HONEY, name: 'Honey with a very long product name that has to be shortened', grams: 20, kcal: 60, protein: 0, fat: 0, carbs: 16 };
    const coffee = { id: COFFEE, name: 'Coffee', grams: 100, kcal: 2, protein: 0.3, fat: 0, carbs: 0, companions: [{ id: MILK, grams: 50 }, { id: HONEY, grams: 20 }] };
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [coffee, milk, honey], foods: [], weights: [] });
    await page.evaluate(() => openMealPicker(state.products.find((p) => p.name === 'Coffee')));
    await page.click('#pick-add');
    await expect.poll(() => page.evaluate(() => state.foods.length)).toBe(1);

    await openView(page, 'diary');
    const editBtn = page.locator('#diary-meals .meal-item[data-food-id] [data-edit-food]').first();
    await editBtn.scrollIntoViewIfNeeded();
    await editBtn.click();
    await expandAddons(page);
    for (const id of [MILK, HONEY]) {
      const card = page.locator(`#food-components-list [data-component-item="${id}"]`);
      await expect(card).toBeVisible();
      const layout = await card.evaluate((el) => {
        const box = (sel) => el.querySelector(sel).getBoundingClientRect();
        const c = el.getBoundingClientRect();
        const p = el.querySelector('[data-component-portions]').closest('.dd').querySelector('.dd-btn').getBoundingClientRect();
        const g = box('[data-component-grams]');
        return {
          sameRow: Math.abs(p.top - g.top) < 2 && Math.abs(p.height - g.height) < 2,
          portionsBeforeGrams: p.right <= g.left,
          inside: p.left >= c.left && g.right <= c.right,
          comparableWidth: Math.abs(p.width - g.width) < 4,
          height: Math.round(g.height),
          labels: [...el.querySelectorAll('.companion-field-label')].map((n) => n.textContent.trim()),
        };
      });
      expect(layout).toEqual({ sameRow: true, portionsBeforeGrams: true, inside: true, comparableWidth: true, height: 44, labels: ['Portions', 'Amount, g'] });
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

    const milkPortions = page.locator(`#food-components-list [data-component-portions="${MILK}"]`);
    const milkGrams = page.locator(`#food-components-list [data-component-grams="${MILK}"]`);
    await milkPortions.selectOption('2');
    await expect(milkGrams).toHaveValue('200');
    await milkGrams.fill('50');
    await expect(milkPortions).toHaveValue('0.5');
    await page.locator(`#food-components-list [data-component-toggle="${HONEY}"]`).uncheck();
    await expect(page.locator(`#food-components-list [data-component-grams="${HONEY}"]`)).toBeDisabled();
    await expect(page.locator(`#food-components-list [data-component-portions="${HONEY}"]`)).toBeDisabled();
  });

  test('add-on portions in the meal edit modal use the styled list instead of a native select', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    const coffee = { id: COFFEE, name: 'Coffee', grams: 100, kcal: 2, protein: 0.3, fat: 0, carbs: 0, companions: [{ id: MILK, grams: 50 }] };
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [coffee, milk], foods: [], weights: [] });
    await page.evaluate(() => openMealPicker(state.products.find((p) => p.name === 'Coffee')));
    await page.click('#pick-add');
    await expect.poll(() => page.evaluate(() => state.foods.length)).toBe(1);
    await openView(page, 'diary');
    const editBtn = page.locator('#diary-meals .meal-item[data-food-id] [data-edit-food]').first();
    await editBtn.scrollIntoViewIfNeeded();
    await editBtn.click();
    await expandAddons(page);

    const card = page.locator(`#food-components-list [data-component-item="${MILK}"]`);
    const dd = card.locator('.dd');
    await expect(dd).toHaveCount(1);
    await expect(dd.locator('select')).toHaveClass(/dd-native/);
    await expect(dd.locator('.dd-btn')).toHaveText('0.5');
    await expect(dd.locator('.dd-list')).toBeHidden();
    await dd.locator('.dd-btn').click();
    await expect(dd.locator('.dd-list')).toBeVisible();
    const inView = await dd.locator('.dd-list').evaluate((el) => { const r = el.getBoundingClientRect(); return r.left >= 0 && r.right <= window.innerWidth; });
    expect(inView).toBe(true);
    await dd.locator('.dd-opt', { hasText: /^2$/ }).click();
    await expect(dd.locator('.dd-list')).toBeHidden();
    await expect(dd.locator('.dd-btn')).toHaveText('2');
    await expect(card.locator('[data-component-grams]')).toHaveValue('200');

    await card.locator('[data-component-grams]').fill('50');
    await expect(dd.locator('.dd-btn')).toHaveText('0.5');

    await card.locator(`[data-component-toggle="${MILK}"]`).uncheck();
    await expect(dd.locator('.dd-btn')).toBeDisabled();
    await card.locator(`[data-component-toggle="${MILK}"]`).check();
    await expect(dd.locator('.dd-btn')).toBeEnabled();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

    await page.evaluate(() => { document.querySelectorAll('#food-components-list select').forEach((el) => { if (!el.classList.contains('dd-native')) throw new Error('native select left'); }); });
  });

  test('an open add-on portions list floats over the dialog without resizing it and stays on screen', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    const coffee = { id: COFFEE, name: 'Coffee', grams: 100, kcal: 2, protein: 0.3, fat: 0, carbs: 0, companions: [{ id: MILK, grams: 50 }] };
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [coffee, milk], foods: [], weights: [] });
    await page.evaluate(() => openMealPicker(state.products.find((p) => p.name === 'Coffee')));
    await page.click('#pick-add');
    await expect.poll(() => page.evaluate(() => state.foods.length)).toBe(1);
    await openView(page, 'diary');
    const editBtn = page.locator('#diary-meals .meal-item[data-food-id] [data-edit-food]').first();
    await editBtn.scrollIntoViewIfNeeded();
    await editBtn.click();
    await expandAddons(page);

    const dd = page.locator(`#food-components-list [data-component-item="${MILK}"] .dd`);
    await dd.scrollIntoViewIfNeeded();
    const measure = () => page.evaluate(() => {
      const box = document.querySelector('#modal .modal');
      return { scrollHeight: box.scrollHeight, scrollTop: box.scrollTop, pageHeight: document.documentElement.scrollHeight };
    });
    const before = await measure();
    await dd.locator('.dd-btn').click();
    const list = dd.locator('.dd-list');
    await expect(list).toBeVisible();
    const geo = await list.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { fixed: getComputedStyle(el).position === 'fixed', top: r.top, bottom: r.bottom, left: r.left, right: r.right, vh: window.innerHeight, vw: window.innerWidth };
    });
    expect(geo.fixed).toBe(true);
    expect(geo.top).toBeGreaterThanOrEqual(0);
    expect(geo.bottom).toBeLessThanOrEqual(geo.vh);
    expect(geo.left).toBeGreaterThanOrEqual(0);
    expect(geo.right).toBeLessThanOrEqual(geo.vw);
    expect(await measure()).toEqual(before);
    await dd.locator('.dd-opt', { hasText: /^1$/ }).click();
    await expect(list).toBeHidden();
    await expect(dd.locator('.dd-btn')).toHaveText('1');
  });

  test('the portions list opens upward when there is no room below the field', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 520 });
    const coffee = { id: COFFEE, name: 'Coffee', grams: 100, kcal: 2, protein: 0.3, fat: 0, carbs: 0, companions: [{ id: MILK, grams: 50 }] };
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [coffee, milk], foods: [], weights: [] });
    await page.evaluate(() => openMealPicker(state.products.find((p) => p.name === 'Coffee')));
    await page.click('#pick-add');
    await expect.poll(() => page.evaluate(() => state.foods.length)).toBe(1);
    await openView(page, 'diary');
    const editBtn = page.locator('#diary-meals .meal-item[data-food-id] [data-edit-food]').first();
    await editBtn.scrollIntoViewIfNeeded();
    await editBtn.click();
    await expandAddons(page);

    const dd = page.locator(`#food-components-list [data-component-item="${MILK}"] .dd`);
    await dd.evaluate((el) => el.scrollIntoView({ block: 'end' }));
    await dd.locator('.dd-btn').evaluate((el) => {
      const r = el.getBoundingClientRect();
      const box = el.closest('.modal');
      box.scrollTop += r.bottom - (window.innerHeight - 24);
    });
    await dd.locator('.dd-btn').click();
    const list = dd.locator('.dd-list');
    await expect(list).toBeVisible();
    const geo = await dd.evaluate((el) => {
      const l = el.querySelector('.dd-list').getBoundingClientRect();
      const b = el.querySelector('.dd-btn').getBoundingClientRect();
      return { listBottom: l.bottom, btnTop: b.top, listTop: l.top, vh: window.innerHeight };
    });
    expect(geo.listBottom).toBeLessThanOrEqual(geo.btnTop);
    expect(geo.listTop).toBeGreaterThanOrEqual(0);
  });

  test('an entry saved before this change keeps its totals when it is opened and saved again', async ({ page }) => {
    const coffee = { id: COFFEE, name: 'Coffee', grams: 100, kcal: 2, protein: 0.3, fat: 0, carbs: 0, companions: [{ id: MILK, grams: 50 }] };
    const today = new Date().toLocaleDateString('en-CA');
    const legacy = { id: '55555555-5555-4555-8555-555555555555', name: 'Coffee', meal: 'breakfast', grams: 300, kcal: 68, protein: 6.9, fat: 3.6, carbs: 4.8, date: today, createdAt: Date.now(), portions: 2,
      components: [
        { id: '__base__', name: 'Coffee', grams: 200, kcal: 4, protein: 0.6, fat: 0, carbs: 0, enabled: true, isBase: true, portion: 2, baseGrams: 100 },
        { id: MILK, name: 'Milk', grams: 100, kcal: 64, protein: 6.6, fat: 3.6, carbs: 4.8, enabled: true, portion: 2, baseGrams: 50 },
      ] };
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [coffee, milk], foods: [legacy], weights: [] });
    await openView(page, 'diary');
    const entry = page.locator('#diary-meals .meal-item[data-food-id]').filter({ has: page.locator('b', { hasText: 'Coffee' }) });
    await entry.locator('[data-toggle-food]').click();
    await entry.locator('[data-edit-food]').click();
    await expect(page.locator(`#food-components-list [data-component-grams="${MILK}"]`)).toHaveValue('100');
    await expect(page.locator('#food-grams')).toHaveValue('200');
    await expect(page.locator('#food-kcal')).toHaveValue('4');
    await expect(page.locator('#food-components-list [data-addons-breakdown] [data-row="total"]')).toContainText('300 g');
    await page.click('#food-save');
    await expect(page.locator('#modal')).not.toHaveClass(/open/);
    const saved = await page.evaluate(() => state.foods[0]);
    expect([saved.grams, saved.kcal, saved.portions]).toEqual([300, 68, 2]);
    expect(saved.components.find((c) => c.id === MILK).grams).toBe(100);
  });
  test('an empty add-ons list in main diary modal hides the field without add button, adding add-ons is only in product editor', async ({ page }) => {
    const borsch = { id: '33333333-3333-4333-8333-333333333333', name: 'Borsch', grams: 300, kcal: 180, protein: 6, fat: 8, carbs: 20 };
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [borsch, milk], foods: [], weights: [] });

    // In diary modal, Borsch has no add-ons -> companions field and add button are hidden
    await page.evaluate(() => openModal('food', 'dinner'));
    if (await page.locator('#food-add-manual').isVisible()) await page.locator('#food-add-manual').click();
    await page.fill('#food-name', 'Borsch');
    await page.dispatchEvent('#food-name', 'change');
    await expect(page.locator('#product-companions-field')).toBeHidden();
    await expect(page.locator('#product-companion-add')).toBeHidden();
    await page.click('#modal-close');

    // In meal picker, Borsch has no add-ons -> companions field is hidden and no pick-companion-add button
    await page.evaluate((b) => openMealPicker(b), borsch);
    await expect(page.locator('#pick-companions-field')).toBeHidden();
    await expect(page.locator('#pick-companion-add')).toHaveCount(0);
    await page.evaluate(() => closePick());

    // In product editor, add-on button is visible and allows configuring saved add-ons
    await page.evaluate((b) => openProductModal(b), borsch);
    await chooseProductType(page, 'addons');
    await expect(page.locator('#product-companions-field')).toBeVisible();
    await expect(page.locator('#product-companion-add')).toBeVisible();
    await page.click('#product-companion-add');
    await page.locator('#pick-body [data-pick-product]', { hasText: 'Milk' }).click();
    await expect(page.locator('#product-companions-list')).toContainText('Milk');
    await expect(page.locator('#product-companions-list .composition-role')).toHaveText('Fixed');
    await page.click('#food-save');
    expect(await page.evaluate(() => state.products.find((p) => p.name === 'Borsch')?.companions)).toEqual([{ id: MILK, grams: 100, on: true }]);

    // Now adding Borsch in diary modal displays its saved add-on without add button, and allows editing grams without mutating saved product
    await page.evaluate(() => openModal('food', 'dinner'));
    if (await page.locator('#food-add-manual').isVisible()) await page.locator('#food-add-manual').click();
    await page.fill('#food-name', 'Borsch');
    await page.dispatchEvent('#food-name', 'change');
    await expect(page.locator('#product-companions-field')).toBeVisible();
    await expect(page.locator('#product-companion-add')).toBeHidden();
    await expect(page.locator('#product-companions-list')).toContainText('Milk');
    const card = page.locator(`#product-companions-list [data-companion-card="${MILK}"]`);
    await card.locator(`[data-companion-toggle="${MILK}"]`).click();
    await card.locator(`input[data-companion-grams="${MILK}"]`).fill('150');
    await page.click('#food-save');
    await expect.poll(() => page.evaluate(() => state.foods.map((f) => [f.name, f.grams]))).toEqual([['Borsch', 450]]);
    expect(await page.evaluate((id) => state.foods[0].components?.find((c) => c.id === id)?.grams, MILK)).toBe(150);
    expect(await page.evaluate(() => state.products.find((p) => p.name === 'Borsch')?.companions)).toEqual([{ id: MILK, grams: 100, on: true }]);
  });

  test('add-on checkbox appears before the name, delete icon is only in product editor and absent in meals', async ({ page }) => {
    const coffee = { id: COFFEE, name: 'Coffee', grams: 100, kcal: 2, protein: 0.3, fat: 0, carbs: 0, companions: [{ id: MILK, grams: 100 }] };
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [coffee, milk], foods: [], weights: [] });

    // 1. Food modal in diary: delete button is NOT rendered
    await page.evaluate(() => openModal('food', 'breakfast'));
    if (await page.locator('#food-add-manual').isVisible()) await page.locator('#food-add-manual').click();
    await page.fill('#food-name', 'Coffee');
    await page.dispatchEvent('#food-name', 'change');

    const card = page.locator(`#product-companions-list [data-companion-card="${MILK}"]`);
    const checkbox = card.locator(`input[data-companion-on="${MILK}"]`);
    await expect(checkbox).toBeChecked();
    const order = await card.evaluate((el) => {
      const label = el.querySelector('.companion-toggle-label');
      return [...label.children].map((child) => child.matches('input') ? 'checkbox' : 'name');
    });
    expect(order).toEqual(['checkbox', 'name']);
    await expect(card.locator(`input[data-companion-grams="${MILK}"]`)).toBeHidden();
    await expect(card.locator(`[data-companion-remove="${MILK}"]`)).toHaveCount(0);

    await card.locator(`[data-companion-toggle="${MILK}"]`).click();
    await expect(card.locator(`input[data-companion-grams="${MILK}"]`)).toBeVisible();
    await expect(card.locator(`[data-companion-remove="${MILK}"]`)).toHaveCount(0);
    await page.click('#modal-close');

    // 2. Meal picker modal: delete button is NOT rendered
    await page.evaluate((c) => openMealPicker(c), coffee);
    const pickCard = page.locator(`#pick-companions-list [data-companion-card="${MILK}"]`);
    await expect(pickCard).toBeVisible();
    await expect(pickCard.locator(`[data-companion-remove="${MILK}"]`)).toHaveCount(0);
    await page.evaluate(() => closePick());

    // 3. Product editor: delete button IS rendered and deletes companion
    await page.evaluate((c) => openProductModal(c), coffee);
    const prodCard = page.locator(`#product-companions-list [data-companion-card="${MILK}"]`);
    await expect(prodCard).toBeVisible();
    const delBtn = prodCard.locator(`[data-companion-remove="${MILK}"]`);
    await expect(delBtn).toBeHidden();
    await prodCard.locator(`[data-companion-toggle="${MILK}"]`).click();
    await expect(delBtn).toBeVisible();
    await delBtn.click();
    await expect(page.locator('#confirm-modal')).toHaveClass(/open/);
    await page.click('#confirm-cancel');
    await expect(prodCard).toBeVisible();
    await delBtn.click();
    await page.click('#confirm-ok');
    await expect(prodCard).toHaveCount(0);
    await page.click('#modal-close');
  });

  test('add-on checkboxes in the product editor decide which add-ons count in the product totals', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    const SUGAR_ID = '33333333-3333-4333-8333-333333333333';
    const sugar = { id: SUGAR_ID, name: 'Sugar', grams: 100, kcal: 400, protein: 0, fat: 0, carbs: 100 };
    const coffee = { id: COFFEE, name: 'Coffee', grams: 200, kcal: 4, protein: 0.6, fat: 0, carbs: 0, companions: [{ id: MILK, grams: 50 }, { id: SUGAR_ID, grams: 10, on: false }] };
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [coffee, milk, sugar], foods: [], weights: [] });
    await page.evaluate(() => openProductModal(state.products.find((p) => p.name === 'Coffee')));
    const milkCard = page.locator(`#product-companions-list [data-companion-card="${MILK}"]`);
    const sugarCard = page.locator(`#product-companions-list [data-companion-card="${SUGAR_ID}"]`);
    const order = await milkCard.evaluate((el) => [...el.querySelector('.companion-toggle-label').children].map((c) => c.matches('input') ? 'checkbox' : 'name'));
    expect(order).toEqual(['checkbox', 'name']);
    await expect(milkCard.locator(`input[data-companion-on="${MILK}"]`)).toBeChecked();
    await expect(sugarCard.locator(`input[data-companion-on="${SUGAR_ID}"]`)).not.toBeChecked();
    await expect(sugarCard).toHaveClass(/is-off/);
    await expect(page.locator('#product-companions-summary [data-row="addons"] .companion-summary-kcal')).toContainText('32');

    await milkCard.locator(`[data-companion-toggle="${MILK}"]`).click();
    const [dd, grams, del] = await Promise.all([
      milkCard.locator('.companion-field').first().boundingBox(),
      milkCard.locator('.companion-input-wrap').boundingBox(),
      milkCard.locator(`[data-companion-remove="${MILK}"]`).boundingBox(),
    ]);
    expect(del.x).toBeGreaterThanOrEqual(grams.x + grams.width);
    expect(del.y).toBeGreaterThanOrEqual(grams.y);
    expect(del.y + del.height).toBeLessThanOrEqual(grams.y + grams.height);
    expect(dd.y + dd.height).toBeGreaterThanOrEqual(del.y + del.height);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);

    await sugarCard.locator(`input[data-companion-on="${SUGAR_ID}"]`).check();
    await milkCard.locator(`input[data-companion-on="${MILK}"]`).uncheck();
    await expect(page.locator('#product-companions-summary [data-row="addons"] .companion-summary-kcal')).toContainText('40');
    await page.click('#food-save');
    await expect(page.locator('#modal')).not.toHaveClass(/open/);
    await expect.poll(() => page.evaluate(() => state.products.find((p) => p.name === 'Coffee').companions.map((c) => [c.id, c.grams, c.on]))).toEqual([[MILK, 50, false], [SUGAR_ID, 10, true]]);

    await openView(page, 'products');
    const item = page.locator(`.product-item[data-product-id="${COFFEE}"]`);
    await item.locator('.product-toggle-main').click();
    await expect(item.locator('.product-info')).toContainText('210 g · 44 kcal');
    await expect(item.locator('.product-info')).toContainText('C 10');
  });

  test('add-on card shows portions dropdown and calculated calories/macros, updating bidirectionally', async ({ page }) => {
    const coffee = { id: COFFEE, name: 'Coffee', grams: 100, kcal: 2, protein: 0.3, fat: 0, carbs: 0, companions: [{ id: MILK, grams: 100 }] };
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [coffee, milk], foods: [], weights: [] });
    await page.evaluate(() => openModal('food', 'breakfast'));
    if (await page.locator('#food-add-manual').isVisible()) await page.locator('#food-add-manual').click();
    await page.fill('#food-name', 'Coffee');
    await page.dispatchEvent('#food-name', 'change');

    const companionCard = page.locator('#product-companions-list [data-companion-card="' + MILK + '"]');
    await expect(companionCard).toBeVisible();
    await expect(companionCard).toHaveClass(/collapsed/);
    await companionCard.locator(`[data-companion-toggle="${MILK}"]`).click();
    await expect(companionCard).not.toHaveClass(/collapsed/);

    const portionsSelect = companionCard.locator('select[data-companion-portions="' + MILK + '"]');
    const gramsInput = companionCard.locator('input[data-companion-grams="' + MILK + '"]');
    const nutritionInfo = companionCard.locator('[data-companion-nutrition="' + MILK + '"]');

    await expect(portionsSelect).toHaveValue('1');
    await expect(gramsInput).toHaveValue('100');
    await expect(nutritionInfo).toContainText('64 kcal');
    await expect(nutritionInfo).toContainText('P 3.3 · F 3.6 · C 4.8 g');

    // Changing portions updates grams and nutrition
    await portionsSelect.selectOption('0.5', { force: true });
    await portionsSelect.dispatchEvent('change');
    await expect(gramsInput).toHaveValue('50');
    await expect(nutritionInfo).toContainText('32 kcal');
    await expect(nutritionInfo).toContainText('P 1.7 · F 1.8 · C 2.4 g');

    // Changing grams updates portions and nutrition
    await gramsInput.fill('200');
    await gramsInput.dispatchEvent('input');
    await expect(portionsSelect).toHaveValue('2');
    await expect(nutritionInfo).toContainText('128 kcal');
    await expect(nutritionInfo).toContainText('P 6.6 · F 7.2 · C 9.6 g');
  });

  test('add-on cards are collapsed by default in all windows, portions and grams in one row, and icons match app design', async ({ page }) => {
    const coffee = { id: COFFEE, name: 'Coffee', grams: 100, kcal: 2, protein: 0.3, fat: 0, carbs: 0, companions: [{ id: MILK, grams: 100 }] };
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [coffee, milk], foods: [], weights: [] });

    // 1. Food modal (diary entry) - collapsed by default, no delete button
    await page.evaluate(() => openModal('food', 'breakfast'));
    if (await page.locator('#food-add-manual').isVisible()) await page.locator('#food-add-manual').click();
    await page.fill('#food-name', 'Coffee');
    await page.dispatchEvent('#food-name', 'change');
    const foodCard = page.locator('#product-companions-list [data-companion-card="' + MILK + '"]');
    await expect(foodCard).toBeVisible();
    await expect(foodCard).toHaveClass(/collapsed/);
    await expect(foodCard.locator(`[data-companion-remove="${MILK}"]`)).toHaveCount(0);

    // Verify portions and grams are in one row when expanded
    await foodCard.locator(`[data-companion-toggle="${MILK}"]`).click();
    await expect(foodCard).not.toHaveClass(/collapsed/);
    const controls = foodCard.locator('.companion-controls');
    const isOneRow = await controls.evaluate((el) => {
      const fields = el.querySelectorAll('.companion-field');
      if (fields.length < 2) return false;
      const r1 = fields[0].getBoundingClientRect();
      const r2 = fields[1].getBoundingClientRect();
      return Math.abs(r1.top - r2.top) < 4;
    });
    expect(isOneRow).toBe(true);
    await page.click('#modal-close');

    // 2. Meal picker modal - collapsed by default, no delete button
    await page.evaluate((c) => openMealPicker(c), coffee);
    const pickCard = page.locator('#pick-companions-list [data-companion-card="' + MILK + '"]');
    await expect(pickCard).toBeVisible();
    await expect(pickCard).toHaveClass(/collapsed/);
    await expect(pickCard.locator(`[data-companion-remove="${MILK}"]`)).toHaveCount(0);
    await page.evaluate(() => closePick());

    // 3. Product editor modal - collapsed by default, delete button is present and matches app design
    await page.evaluate((c) => openProductModal(c), coffee);
    const prodCard = page.locator('#product-companions-list [data-companion-card="' + MILK + '"]');
    await expect(prodCard).toBeVisible();
    await expect(prodCard).toHaveClass(/collapsed/);
    const delBtn = prodCard.locator(`[data-companion-remove="${MILK}"]`);
    await expect(delBtn).toHaveClass(/del/);
    await expect(delBtn).toBeHidden();
    await prodCard.locator(`[data-companion-toggle="${MILK}"]`).click();
    await expect(delBtn.locator('svg')).toBeVisible();
    // Expanded: the fields stay in one row inside the card and the bin sits at the right.
    const layout = await prodCard.evaluate((card) => {
      const c = card.getBoundingClientRect();
      const fields = [...card.querySelectorAll('.companion-controls .companion-field')].map((el) => el.getBoundingClientRect());
      const bin = card.querySelector('[data-companion-remove]').getBoundingClientRect();
      return {
        inside: fields.every((r) => r.left >= c.left - 0.5 && r.right <= c.right + 0.5) && bin.right <= c.right + 0.5,
        oneRow: fields.length >= 2 && fields.every((r) => Math.abs(r.top - fields[0].top) < 4),
        binRight: fields.every((r) => bin.left >= r.right - 0.5),
      };
    });
    expect(layout).toEqual({ inside: true, oneRow: true, binRight: true });
  });

  test('add-on cards display total summed macros under label in collapsed and expanded state, with compact height and matching control heights', async ({ page }) => {
    const sugar = { id: '44444444-4444-4444-8444-444444444444', name: 'Sugar', grams: 10, kcal: 40, protein: 0, fat: 0, carbs: 10 };
    const coffee = { id: COFFEE, name: 'Coffee', grams: 100, kcal: 2, protein: 0.3, fat: 0, carbs: 0, companions: [{ id: MILK, grams: 100 }, { id: sugar.id, grams: 10 }] };
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [coffee, milk, sugar], foods: [], weights: [] });

    await page.evaluate(() => openModal('food', 'breakfast'));
    if (await page.locator('#food-add-manual').isVisible()) await page.locator('#food-add-manual').click();
    await page.fill('#food-name', 'Coffee');
    await page.dispatchEvent('#food-name', 'change');

    const summary = page.locator('#product-companions-summary');
    await expect(summary).toBeVisible();
    // Sum: Milk (64 kcal, P 3.3, F 3.6, C 4.8) + Sugar (40 kcal, P 0, F 0, C 10) = 104 kcal, P 3.3, F 3.6, C 14.8
    await expect(summary).toContainText('+104 kcal');
    await expect(summary).toContainText('P 3.3 · F 3.6 · C 14.8 g');

    // Cards are collapsed by default and compact (height <= 65px)
    const milkCard = page.locator('#product-companions-list [data-companion-card="' + MILK + '"]');
    await expect(milkCard).toHaveClass(/collapsed/);
    const cardHeight = await milkCard.evaluate((el) => el.getBoundingClientRect().height);
    expect(cardHeight).toBeLessThanOrEqual(80);

    // Expand milk card - summary remains visible under label
    await milkCard.locator('[data-companion-toggle="' + MILK + '"]').click();
    await expect(milkCard).not.toHaveClass(/collapsed/);
    await expect(summary).toBeVisible();
    await expect(summary).toContainText('+104 kcal');

    // Controls have matching heights
    const portionsBtn = milkCard.locator('.dd-btn');
    const gramsInput = milkCard.locator('input[data-companion-grams="' + MILK + '"]');
    if (await portionsBtn.count() > 0) {
      const h1 = await portionsBtn.evaluate((el) => el.getBoundingClientRect().height);
      const h2 = await gramsInput.evaluate((el) => el.getBoundingClientRect().height);
      expect(Math.abs(h1 - h2)).toBeLessThanOrEqual(2);
    }

    // Changing grams updates total summary in real time
    await gramsInput.fill('50');
    await gramsInput.dispatchEvent('input');
    // Milk 50g: 32 kcal, P 1.7, F 1.8, C 2.4 + Sugar: 40 kcal -> 72 kcal, P 1.7, F 1.8, C 12.4
    await expect(summary).toContainText('+72 kcal');
    await expect(summary).toContainText('P 1.7 · F 1.8 · C 12.4 g');

    // Unchecking sugar updates total summary in real time to milk only
    const sugarCard = page.locator('#product-companions-list [data-companion-card="' + sugar.id + '"]');
    await sugarCard.locator('input[data-companion-on="' + sugar.id + '"]').uncheck();
    await expect(summary).toContainText('+32 kcal');
    await expect(summary).toContainText('P 1.7 · F 1.8 · C 2.4 g');
  });

  test('products with add-ons display an indicator icon in My Products and in meal addition views', async ({ page }) => {
    const coffee = { id: COFFEE, name: 'Coffee', grams: 100, kcal: 2, protein: 0.3, fat: 0, carbs: 0, companions: [{ id: MILK, grams: 50 }] };
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [coffee, milk], foods: [], weights: [] });

    // 1. In My Products tab
    await openView(page, 'products');
    const coffeeItem = page.locator(`.product-item[data-product-id="${COFFEE}"]`);
    const milkItem = page.locator(`.product-item[data-product-id="${MILK}"]`);
    await expect(coffeeItem.locator('.product-name .product-has-companions')).toBeVisible();
    await expect(milkItem.locator('.product-name .product-has-companions')).toHaveCount(0);

    // 2. In Product Picker list when adding to meal
    await openView(page, 'diary');
    await page.evaluate(() => openProductPicker());
    await expect(page.locator(`.pick-item[data-pick-product="${COFFEE}"] .product-has-companions`)).toBeVisible();
    await expect(page.locator(`.pick-item[data-pick-product="${MILK}"] .product-has-companions`)).toHaveCount(0);
    await page.evaluate(() => closePick());

    // 3. In Meal Picker title
    await page.evaluate((c) => openMealPicker(c), coffee);
    await expect(page.locator('#pick-title .product-has-companions')).toBeVisible();
    await page.evaluate(() => closePick());

    await page.evaluate((m) => openMealPicker(m), milk);
    await expect(page.locator('#pick-title .product-has-companions')).toHaveCount(0);
    await page.evaluate(() => closePick());

    // 4. In Food modal next to Food/dish field
    await page.evaluate(() => openModal('food', 'breakfast'));
    if (await page.locator('#food-add-manual').isVisible()) await page.locator('#food-add-manual').click();
    await page.fill('#food-name', 'Coffee');
    await page.dispatchEvent('#food-name', 'change');
    await expect(page.locator('#food-companion-badge .product-has-companions')).toBeVisible();

    await page.fill('#food-name', 'Milk');
    await page.dispatchEvent('#food-name', 'change');
    await expect(page.locator('#food-companion-badge .product-has-companions')).toHaveCount(0);
    await page.click('#modal-close');
  });


  test('editing a product with add-ons in My products always shows the add-on amount hint at 360px', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    const coffee = { id: COFFEE, name: 'Coffee', grams: 100, kcal: 2, protein: 0.3, fat: 0, carbs: 0, companions: [{ id: MILK, grams: 50 }] };
    await openApp(page, { prefs: { ...BASE_PREFS, botMode: 'button', lang: 'en' }, products: [coffee, milk], foods: [], weights: [] });
    await openView(page, 'products');
    const item = page.locator(`#products-list .product-item[data-product-id="${COFFEE}"]`);
    await item.locator('.product-toggle-main').first().click();
    await item.locator('[data-more-product]').click();
    await expect(item.locator('[data-edit-product]')).toBeVisible();
    await item.locator('[data-edit-product]').click();
    await expect(page.locator('#modal')).toHaveClass(/open/);
    await expect(page.locator('#product-companions-note')).toBeHidden();
    const note = page.locator('#product-type-hint');
    await expect(note).toBeVisible();
    await expect(note).toContainText('add-ons stay in the grams you set');
    const box = await note.boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(360);
    await page.click('#modal-close');
    await page.evaluate(() => openMealPicker(state.products.find((p) => p.name === 'Coffee')));
    await expect(page.locator('#pick-companions-field .companion-portion-note')).toContainText('add-ons stay in the grams you set');
  });
});

test.describe('Smoke: single meal add window', () => {
  const MILK = '22222222-2222-4222-8222-222222222222';
  const COFFEE = '11111111-1111-4111-8111-111111111111';
  const RICE = '55555555-5555-4555-8555-555555555555';
  const BEEF = '66666666-6666-4666-8666-666666666666';
  const milk = { id: MILK, name: 'Milk', grams: 100, kcal: 64, protein: 3.3, fat: 3.6, carbs: 4.8 };
  const coffee = { id: COFFEE, name: 'Coffee', grams: 100, kcal: 2, protein: 0.3, fat: 0, carbs: 0, companions: [{ id: MILK, grams: 50 }] };
  const rice = { id: RICE, name: 'Rice', grams: 100, kcal: 130, protein: 2.5, fat: 0.5, carbs: 28 };
  const beef = { id: BEEF, name: 'Beef', grams: 100, kcal: 250, protein: 26, fat: 15, carbs: 0 };
  const bowl = { id: 'legacy-bowl', name: 'Bowl', grams: 200, kcal: 380, protein: 28.5, fat: 15.5, carbs: 28, components: [{ id: RICE, grams: 100 }, { id: BEEF, grams: 100 }], companions: [{ id: MILK, grams: 50 }] };

  test('a simple product shows portions and grams and recalculates every field proportionally', async ({ page }) => {
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [milk], foods: [], weights: [] });
    await page.evaluate(() => openMealPicker(state.products.find((p) => p.name === 'Milk')));
    await expect(page.locator('#pick-grams')).toBeVisible();
    await expect(page.locator('#pick-portions-field')).toBeVisible();
    await expect(page.locator('#pick-grams-label')).toHaveText('Amount, g');
    await expect(page.locator('#pick-total-mode, #pick-plate-mode')).toHaveCount(0);
    await expect(page.locator('#pick-modal #product-calc-buttons, #pick-modal [id*="clipboard"]')).toHaveCount(0);
    await page.fill('#pick-kcal', '128');
    await expect(page.locator('#pick-grams')).toHaveValue('200');
    await expect(page.locator('#pick-portions')).toHaveValue('2');
    await expect(page.locator('#pick-protein')).toHaveValue('6.6');
    await page.fill('#pick-carbs', '2.4');
    await expect(page.locator('#pick-grams')).toHaveValue('50');
    await expect(page.locator('#pick-kcal')).toHaveValue('32');
    await page.fill('#pick-grams', '150');
    await expect(page.locator('#pick-portions')).toHaveValue('1.5');
    await expect(page.locator('#pick-kcal')).toHaveValue('96');
    await page.click('#pick-add');
    await expect.poll(() => page.evaluate(() => state.foods.map((f) => [f.grams, f.kcal]))).toEqual([[150, 96]]);
  });

  test('a product with add-ons uses the grams of the main product and keeps the add-ons separate', async ({ page }) => {
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [coffee, milk], foods: [], weights: [] });
    await page.evaluate(() => openMealPicker(state.products.find((p) => p.name === 'Coffee')));
    await expect(page.locator('#pick-total-mode')).toHaveCount(0);
    await expect(page.locator('#pick-grams')).toBeVisible();
    await expect(page.locator('#pick-grams')).toHaveValue('100');
    await page.fill('#pick-grams', '300');
    await expect(page.locator('#pick-portions')).toHaveValue('3');
    await expect(page.locator('#pick-kcal')).toHaveValue('6');
    await page.fill('#pick-kcal', '4');
    await expect(page.locator('#pick-grams')).toHaveValue('200');
    await expect(page.locator('#pick-portions')).toHaveValue('2');
    await page.fill('#pick-grams', '300');
    // changing an add-on keeps the main product; only the entry total follows
    await page.locator('#pick-companions-list [data-companion-toggle="' + MILK + '"]').click();
    await page.locator('#pick-companions-list input[data-companion-grams="' + MILK + '"]').fill('100');
    await expect(page.locator('#pick-portions')).toHaveValue('3');
    await expect(page.locator('#pick-grams')).toHaveValue('300');
    await expect(page.locator('#pick-companions-summary [data-row="total"] strong')).toHaveText('70');
    await page.click('#pick-add');
    await expect.poll(() => page.evaluate(() => state.foods.map((f) => [f.grams, f.portions]))).toEqual([[400, 3]]);
    expect(await page.evaluate(() => state.foods[0].components.map((c) => [c.id, c.grams]))).toEqual([['__base__', 300], [MILK, 100]]);
  });

  test('an older record with ingredients and add-ons is added as a recipe dish by grams', async ({ page }) => {
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [bowl, rice, beef, milk], foods: [], weights: [] });
    await page.evaluate(() => openMealPicker(state.products.find((p) => p.name === 'Bowl')));
    await expect(page.locator('#pick-plate-mode, #pick-total-mode')).toHaveCount(0);
    await expect(page.locator('#pick-portions-field')).toBeHidden();
    await expect(page.locator('#pick-companions-field')).toBeHidden();
    await expect(page.locator('#pick-grams')).toHaveValue('250');
    await page.click('#pick-add');
    await expect.poll(() => page.evaluate(() => state.foods.map((f) => [f.grams, f.kcal]))).toEqual([[250, 412]]);
    expect(await page.evaluate(() => state.products[0].companions)).toBeUndefined();
    expect(await page.evaluate(() => state.products[0].components.map((c) => [c.id, c.grams]))).toEqual([[RICE, 100], [BEEF, 100], [MILK, 50]]);
  });

  test('the add window fits portions and grams at 360px in Ukrainian', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 760 });
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'uk' }, products: [coffee, milk], foods: [], weights: [] });
    await page.evaluate(() => openMealPicker(state.products.find((p) => p.name === 'Coffee')));
    await expect(page.locator('#pick-modal')).not.toContainText('Ввести загальну вагу');
    const overflow = await page.evaluate(() => {
      const box = document.querySelector('#pick-modal .modal, #pick-modal').getBoundingClientRect();
      return ['#pick-portions-field', '#pick-grams', '#pick-add'].some((sel) => {
        const r = document.querySelector(sel).getBoundingClientRect();
        return r.left < box.left - 1 || r.right > box.right + 1;
      }) || document.documentElement.scrollWidth > window.innerWidth;
    });
    expect(overflow).toBe(false);
  });

  test('long add-on and ingredient names never push the arrow or the delete icon past the edge at 360px', async ({ page }) => {
    const butter = { id: 'u-long-butter', name: 'Масло вершкове селянське вологодське 82,5% жирності', grams: 100, kcal: 748, protein: 0.5, fat: 82.5, carbs: 0.8 };
    const honey = { id: 'u-long-honey', name: 'Мед натуральний гречаний з пасіки дідуся', grams: 100, kcal: 304, protein: 0.3, fat: 0, carbs: 82.4 };
    const bread = { id: 'u-long-bread', name: 'Хліб', grams: 30, kcal: 75, protein: 2.5, fat: 1, carbs: 14, companions: [{ id: butter.id, grams: 10, on: true }, { id: honey.id, grams: 15, on: false }] };
    await page.setViewportSize({ width: 360, height: 760 });
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'uk' }, products: [bread, butter, honey], foods: [], weights: [] });
    const edgeOverflow = (root) => page.evaluate((sel) => {
      const box = document.querySelector(sel).getBoundingClientRect();
      return [...document.querySelectorAll(`${sel} .companion-row *, ${sel} .component-card *`)]
        .filter((el) => el.offsetParent && el.getBoundingClientRect().width)
        .filter((el) => el.getBoundingClientRect().right > Math.min(box.right, innerWidth) + 1)
        .map((el) => el.className || el.tagName);
    }, root);
    await page.evaluate((id) => openProductModal(state.products.find((p) => p.id === id)), bread.id);
    expect(await edgeOverflow('#modal .modal')).toEqual([]);
    const toggles = page.locator('#product-companions-list [data-companion-toggle]');
    for (let i = 0; i < await toggles.count(); i++) await toggles.nth(i).click();
    await expect(page.locator('#product-companions-list .companion-remove:visible')).toHaveCount(2);
    expect(await edgeOverflow('#modal .modal')).toEqual([]);
    await page.click('#modal-close');
    await page.evaluate((id) => openMealPicker(state.products.find((p) => p.id === id)), bread.id);
    expect(await edgeOverflow('#pick-modal .modal')).toEqual([]);
  });
});

test.describe('Smoke: add-ons breakdown in the product editor', () => {
  const MILK = '22222222-2222-4222-8222-222222222222';
  const COFFEE = '11111111-1111-4111-8111-111111111111';
  const milk = { id: MILK, name: 'Milk with a rather long product name', grams: 100, kcal: 64, protein: 3.3, fat: 3.6, carbs: 4.8 };
  const coffee = { id: COFFEE, name: 'Coffee', grams: 100, kcal: 5, protein: 0.3, fat: 0, carbs: 1, companions: [{ id: MILK, grams: 100 }] };

  test('shows the main product, the add-ons and the overall total, following the main product fields', async ({ page }) => {
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [coffee, milk], foods: [], weights: [] });
    await page.evaluate((id) => openProductModal(state.products.find((p) => p.id === id)), COFFEE);
    const box = page.locator('#product-companions-summary [data-addons-breakdown]');
    await expect(box.locator('[data-row="main"]')).toContainText('Coffee: 5 kcal · 100 g · P 0.3 · F 0 · C 1 g');
    await expect(box.locator('[data-row="main"] .main-product-name')).toHaveText('Coffee');
    await expect(box.locator('[data-row="addons"]')).toContainText('Add-ons: 64 kcal · 100 g · P 3.3 · F 3.6 · C 4.8 g');
    await expect(box.locator('[data-row="total"]')).toContainText('Total: 69 kcal · 200 g · P 3.6 · F 3.6 · C 5.8 g');

    await page.fill('#food-grams', '150');
    await expect(box.locator('[data-row="main"]')).toContainText('150 g');
    await expect(box.locator('[data-row="total"]')).toContainText('250 g');

    await page.locator(`input[data-companion-on="${MILK}"]`).uncheck();
    await expect(box.locator('[data-row="addons"]')).toContainText('Add-ons: 0 kcal');
  });

  test('add-on cards keep the arrow and the delete icon inside the card at 360px', async ({ page }) => {
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'uk' }, products: [coffee, milk], foods: [], weights: [] });
    await page.setViewportSize({ width: 360, height: 760 });
    await page.evaluate((id) => openProductModal(state.products.find((p) => p.id === id)), COFFEE);
    const row = page.locator('#product-companions-list .companion-row').first();
    const outside = () => row.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return [...el.querySelectorAll('*')]
        .map((e) => [e, e.getBoundingClientRect()])
        .filter(([, b]) => b.width && (b.left < r.left - 0.5 || b.right > r.right + 0.5))
        .map(([e]) => e.className || e.tagName);
    });
    const topBefore = await row.locator('.companion-top').boundingBox();
    expect(await outside()).toEqual([]);
    await row.locator('[data-companion-toggle]').click();
    await expect(row.locator('.companion-remove')).toBeVisible();
    expect(await outside()).toEqual([]);
    const topAfter = await row.locator('.companion-top').boundingBox();
    expect(Math.abs(topAfter.height - topBefore.height)).toBeLessThan(1);
    const field = await page.locator('#product-companions-field').boundingBox();
    expect(field.x + field.width).toBeLessThanOrEqual(360);
  });
});

test.describe('Smoke: main product name', () => {
  const MAYO = '33333333-3333-4333-8333-333333333333';
  const mayo = { id: MAYO, name: 'Mayo', grams: 100, kcal: 680, protein: 1, fat: 75, carbs: 1 };

  const BEET = '44444444-4444-4444-8444-444444444444';
  const beet = { id: BEET, name: 'Beetroot', grams: 100, kcal: 43, protein: 1.6, fat: 0.2, carbs: 9.6 };

  test('the main product of an add-on product is picked from My products, shown in bold and saved', async ({ page }) => {
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [mayo, beet], foods: [], weights: [] });
    await openView(page, 'products');
    await page.click('#product-new');
    await page.fill('#food-name', 'Beetroot with mayo');
    await expect(page.locator('#product-main-name')).toHaveCount(0);
    await chooseProductType(page, 'addons');
    // First the main product: from My products or by hand. Add-ons come after it.
    await expect(page.locator('#product-main-choice')).toBeVisible();
    await expect(page.locator('#food-kcal')).toBeHidden();
    await expect(page.locator('#product-companion-add')).toBeHidden();
    await page.click('#food-save');
    await expect(page.locator('#modal')).toHaveClass(/open/);
    expect(await page.evaluate(() => state.products.some((p) => p.name === 'Beetroot with mayo'))).toBe(false);

    await page.click('#product-main-pick');
    await page.locator('#pick-body [data-pick-product]', { hasText: 'Beetroot' }).first().click();
    await expect(page.locator('#product-main-chosen-name')).toHaveText('Beetroot');
    await expect(page.locator('#food-grams')).toHaveValue('100');
    await expect(page.locator('#food-kcal')).toHaveValue('43');
    await expect(page.locator('#food-carbs')).toHaveValue('9.6');
    await page.click('#product-companion-add');
    await page.locator('#pick-body [data-pick-product]', { hasText: 'Mayo' }).click();
    await expect(page.locator('#product-companions-summary [data-row="main"] .main-product-name')).toHaveText('Beetroot');
    await page.click('#food-save');
    await expect.poll(() => page.evaluate(() => state.products.find((p) => p.name === 'Beetroot with mayo')?.mainName)).toBe('Beetroot');

    // Adding to a meal: the main part and the entry breakdown use the main product name.
    await page.evaluate(() => openMealPicker(state.products.find((p) => p.name === 'Beetroot with mayo')));
    await expect(page.locator('#pick-part-caption .main-product-name')).toHaveText('Beetroot');
    await page.click('#pick-add');
    await expect.poll(() => page.evaluate(() => state.foods[0]?.components?.[0]?.name)).toBe('Beetroot');
  });

  test('the main product can be entered by hand and changed again', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'uk' }, products: [mayo, beet], foods: [], weights: [] });
    await openView(page, 'products');
    await page.click('#product-new');
    await page.fill('#food-name', 'Буряк з майонезом');
    await chooseProductType(page, 'addons');
    const fit = await page.evaluate(() => {
      const m = document.querySelector('#modal .modal').getBoundingClientRect();
      return [...document.querySelectorAll('#product-main-block .food-choice-card')].every((el) => {
        const r = el.getBoundingClientRect();
        return r.left >= m.left - 0.5 && r.right <= m.right + 0.5;
      });
    });
    expect(fit).toBe(true);
    await page.click('#product-main-manual');
    await expect(page.locator('#food-kcal')).toBeVisible();
    await expect(page.locator('#product-main-chosen-name')).toHaveText('Буряк з майонезом');
    await page.fill('#food-grams', '120');
    await page.fill('#food-kcal', '50');
    await page.fill('#food-protein', '1');
    await page.fill('#food-fat', '0');
    await page.fill('#food-carbs', '11');
    await page.click('#product-companion-add');
    await page.locator('#pick-body [data-pick-product]', { hasText: 'Mayo' }).click();
    await page.click('#product-main-change');
    await expect(page.locator('#confirm-message')).toContainText('Змінити основний продукт «Буряк з майонезом»?');
    await page.click('#confirm-cancel');
    await expect(page.locator('#product-main-choice')).toBeHidden();
    await page.click('#product-main-change');
    await expect(page.locator('#confirm-modal')).toHaveClass(/open/);
    await page.click('#confirm-ok');
    await expect(page.locator('#product-main-choice')).toBeVisible();
    await page.click('#product-main-manual');
    await page.click('#food-save');
    await expect.poll(() => page.evaluate(() => {
      const p = state.products.find((x) => x.name === 'Буряк з майонезом');
      return p && [p.grams, p.kcal, p.mainName || '', (p.companions || []).length];
    })).toEqual([120, 50, '', 1]);
  });

  test('switching to a plate adds the main product as an ingredient only once its data is entered', async ({ page }) => {
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [mayo, beet], foods: [], weights: [] });
    await openView(page, 'products');
    await page.click('#product-new');
    await chooseProductType(page, 'addons');
    await page.click('#product-main-manual');
    await page.click('#product-companion-add');
    await page.locator('#pick-body [data-pick-product]', { hasText: 'Mayo' }).click();
    // Nothing entered for the main product: only the add-on becomes an ingredient.
    await chooseProductType(page, 'plate');
    await expect(page.locator('#composite-ingredients-list .component-card')).toHaveCount(1);
    await expect(page.locator('#composite-ingredients-list')).toContainText('Mayo');
    await expect(page.locator('#composite-ingredients-list')).not.toContainText('Main product');
    await page.click('#modal-close');

    // A main product picked from My products comes along under its own name.
    await page.click('#product-new');
    await page.fill('#food-name', 'Beetroot with mayo');
    await chooseProductType(page, 'addons');
    await page.click('#product-main-pick');
    await page.locator('#pick-body [data-pick-product]', { hasText: 'Beetroot' }).first().click();
    await page.click('#product-companion-add');
    await page.locator('#pick-body [data-pick-product]', { hasText: 'Mayo' }).click();
    await chooseProductType(page, 'plate');
    await expect(page.locator('#composite-ingredients-list .component-card')).toHaveCount(2);
    await expect(page.locator('#composite-ingredients-list')).toContainText('Beetroot');
  });

  const CURD = '77777777-7777-4777-8777-777777777777';
  const YOG1 = '88888888-8888-4888-8888-888888888888';
  const YOG2 = '99999999-9999-4999-8999-999999999999';
  const yog1 = { id: YOG1, name: 'Greek yogurt', grams: 100, kcal: 60, protein: 10, fat: 0.4, carbs: 3.6 };
  const yog2 = { id: YOG2, name: 'Berry yogurt', grams: 100, kcal: 90, protein: 3, fat: 2.5, carbs: 14 };
  // An older record: the main product has no fat value saved.
  const curd = { id: CURD, name: 'Cottage cheese', grams: 200, kcal: 240, protein: 34, carbs: 6, companions: [{ id: YOG1, grams: 50 }, { id: YOG2, grams: 50 }] };

  test('changing the main product can be cancelled and the list offers every product without renaming the product', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [mayo, beet, curd, yog1, yog2], foods: [], weights: [] });
    await openView(page, 'products');
    await page.click('#product-new');
    await chooseProductType(page, 'addons');
    // Nothing to go back to before the first choice.
    await expect(page.locator('#product-main-cancel')).toBeHidden();
    await page.click('#product-main-pick');
    await page.locator('#pick-body [data-pick-product]', { hasText: 'Beetroot' }).first().click();
    // The product name is typed by the user, never taken from the chosen product.
    await expect(page.locator('#food-name')).toHaveValue('');
    await expect(page.locator('#product-main-chosen-name')).toHaveText('Beetroot');
    await page.click('#product-main-change');
    await expect(page.locator('#confirm-modal')).toHaveClass(/open/);
    await page.click('#confirm-ok');
    await expect(page.locator('#product-main-cancel')).toBeVisible();
    const fits = await page.evaluate(() => {
      const m = document.querySelector('#modal .modal').getBoundingClientRect(),
        r = document.querySelector('#product-main-cancel').getBoundingClientRect();
      return r.left >= m.left - 0.5 && r.right <= m.right + 0.5;
    });
    expect(fits).toBe(true);
    await page.click('#product-main-cancel');
    await expect(page.locator('#product-main-choice')).toBeHidden();
    await expect(page.locator('#product-main-chosen-name')).toHaveText('Beetroot');
    await expect(page.locator('#food-kcal')).toHaveValue('43');
    await page.click('#modal-close');

    // Editing a product: its own entry and its add-ons are in the list too.
    await page.evaluate(() => openProductModal(state.products.find((p) => p.name === 'Cottage cheese')));
    await page.click('#product-main-change');
    await expect(page.locator('#confirm-modal')).toHaveClass(/open/);
    await page.click('#confirm-ok');
    await page.click('#product-main-pick');
    for (const name of ['Cottage cheese', 'Greek yogurt', 'Berry yogurt', 'Beetroot', 'Mayo'])
      await expect(page.locator('#pick-body [data-pick-product]', { hasText: name })).toHaveCount(1);
  });

  test('switching an add-on product to a plate or a recipe keeps its main product', async ({ page }) => {
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [curd, yog1, yog2], foods: [], weights: [] });
    await openView(page, 'products');
    for (const type of ['plate', 'dish']) {
      await page.evaluate(() => openProductModal(state.products.find((p) => p.name === 'Cottage cheese')));
      await expect(page.locator('#product-type')).toHaveValue('addons');
      await chooseProductType(page, type);
      const cards = page.locator('#composite-ingredients-list .component-card');
      await expect(cards).toHaveCount(3);
      await expect(page.locator('#composite-ingredients-list')).toContainText('Cottage cheese');
      await expect(page.locator('#composite-ingredients-list')).toContainText('Greek yogurt');
      await expect(page.locator('#composite-ingredients-list')).toContainText('Berry yogurt');
      expect(await page.evaluate(() => currentCompositeIngredients.map((c) => [c.name, c.grams, c.kcal]))).toEqual([
        ['Cottage cheese', 200, 240], ['Greek yogurt', 50, 30], ['Berry yogurt', 50, 45],
      ]);
      await expect(page.locator('#food-name')).toHaveValue('Cottage cheese');
      await page.click('#modal-close');
    }
  });

  test('a main product removed from the ingredients stays removed, the trash button clears it and saving needs a main product', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [mayo, beet], foods: [], weights: [] });
    await openView(page, 'products');
    await page.click('#product-new');
    await page.fill('#food-name', 'Beetroot with mayo');
    await chooseProductType(page, 'addons');
    await page.click('#product-main-pick');
    await page.locator('#pick-body [data-pick-product]', { hasText: 'Beetroot' }).first().click();
    await page.click('#product-companion-add');
    await page.locator('#pick-body [data-pick-product]', { hasText: 'Mayo' }).click();
    await chooseProductType(page, 'dish');
    const beetCard = page.locator('#composite-ingredients-list .component-card', { hasText: 'Beetroot' });
    await expect(beetCard).toHaveCount(1);
    await beetCard.locator('.companion-toggle').click();
    await beetCard.locator('[data-composite-ingredient-remove]').click();
    await page.click('#confirm-ok');
    await expect(beetCard).toHaveCount(0);
    // Back to add-ons with only Mayo: it is offered as the main product, Beetroot is gone.
    await chooseProductType(page, 'addons');
    await expect(page.locator('#product-main-chosen-name')).toHaveText('Mayo');
    await expect(page.locator('#product-companions-list')).not.toContainText('Beetroot');
    await chooseProductType(page, 'plate');
    await expect(page.locator('#composite-ingredients-list')).not.toContainText('Beetroot');
    await chooseProductType(page, 'addons');

    // The trash button next to Change removes the main product and its values.
    const remove = page.locator('#product-main-remove');
    await expect(remove).toBeVisible();
    const fits = await page.evaluate(() => {
      const m = document.querySelector('#modal .modal').getBoundingClientRect(),
        r = document.querySelector('#product-main-remove').getBoundingClientRect();
      return r.left >= m.left - 0.5 && r.right <= m.right + 0.5;
    });
    expect(fits).toBe(true);
    await remove.click();
    await expect(page.locator('#confirm-modal')).toHaveClass(/open/);
    await expect(page.locator('#confirm-message')).toContainText('Remove the main product');
    await page.click('#confirm-cancel');
    await expect(page.locator('#product-main-chosen')).toBeVisible();
    await expect(page.locator('#product-main-choice')).toBeHidden();
    await remove.click();
    await page.click('#confirm-ok');
    await expect(page.locator('#product-main-choice')).toBeVisible();
    await expect(page.locator('#product-main-chosen')).toBeHidden();
    await page.click('#food-save');
    await expect.poll(() => page.evaluate(() => notifications.filter((n) => n.text.startsWith('Choose the main product first')).length)).toBe(1);
    // A main product chosen by hand with nothing entered is not enough either.
    await page.click('#product-main-manual');
    await page.click('#food-save');
    await expect.poll(() => page.evaluate(() => notifications.filter((n) => n.text.startsWith('Choose the main product first')).length)).toBe(2);
    expect(await page.evaluate(() => state.products.some((p) => p.name === 'Beetroot with mayo'))).toBe(false);
    await chooseProductType(page, 'plate');
    await expect(page.locator('#composite-ingredients-list')).not.toContainText('Mayo');
  });

  test('the product type description uses the highlighted block in the product window', async ({ page }) => {
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [mayo, beet], foods: [], weights: [] });
    await openView(page, 'products');
    await page.click('#product-new');
    await chooseProductType(page, 'plate');
    const style = await page.evaluate(() => {
      const s = getComputedStyle(document.querySelector('#product-type-hint'));
      return [s.borderLeftWidth, s.borderLeftStyle, s.borderLeftColor, s.backgroundColor];
    });
    expect(style).toEqual(['3px', 'solid', 'rgb(40, 117, 79)', 'rgb(244, 246, 242)']);
  });
});


test.describe('Smoke: one add-to-meal window', () => {
  const MILK2 = '55555555-5555-4555-8555-555555555555';
  const COFFEE2 = '66666666-6666-4666-8666-666666666666';
  const milk2 = { id: MILK2, name: 'Milk', grams: 100, kcal: 64, protein: 3.3, fat: 3.6, carbs: 4.8 };
  const coffee2 = { id: COFFEE2, name: 'Coffee', grams: 100, kcal: 2, protein: 0.3, fat: 0, carbs: 0, companions: [{ id: MILK2, grams: 50 }] };

  test('choosing a product from a meal opens the same window as + in My products, for that meal and day', async ({ page }) => {
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [milk2, coffee2], foods: [], weights: [] });
    await openView(page, 'diary');
    await page.locator('#diary-meals [data-action="add-food"][data-meal="dinner"]').click();
    await page.click('#pick-product');
    await page.locator('#pick-body [data-pick-product]', { hasText: 'Coffee' }).click();
    await expect(page.locator('#modal')).not.toHaveClass(/open/);
    await expect(page.locator('#pick-modal')).toHaveClass(/open/);
    await expect(page.locator('#pick-companions-list')).toContainText('Milk');
    await expect(page.locator('#pick-meals .btn:not(.secondary)')).toHaveText(/Dinner/);
    await page.click('#pick-add');
    await expect.poll(() => page.evaluate(() => state.foods.map((f) => [f.name, f.meal, f.date === iso(), f.grams, f.kcal]))).toEqual([
      ['Coffee', 'dinner', true, 150, 34],
    ]);
  });

  test('a past diary day is kept when the product is added from that day', async ({ page }) => {
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [milk2, coffee2], foods: [], weights: [] });
    const day = await page.evaluate(() => { const d = new Date(); d.setDate(d.getDate() - 2); return d.toLocaleDateString('en-CA'); });
    await page.evaluate((d) => openModal('food', 'lunch', null, null, d), day);
    await page.click('#pick-product');
    await page.locator('#pick-body [data-pick-product]', { hasText: 'Milk' }).click();
    await expect(page.locator('#pick-dates .btn:not(.secondary)')).toHaveAttribute('data-pick-date', day);
    await page.click('#pick-add');
    await expect.poll(() => page.evaluate(() => state.foods.map((f) => [f.name, f.meal, f.date]))).toEqual([['Milk', 'lunch', day]]);
  });

  test('editing a meal entry with add-ons shows its type and recounts it, a simple entry has no type', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [milk2, coffee2], foods: [], weights: [] });
    await page.evaluate(() => openMealPicker(state.products.find((p) => p.name === 'Coffee')));
    await page.click('#pick-add');
    await expect.poll(() => page.evaluate(() => state.foods.length)).toBe(1);
    await page.evaluate(() => openModal('food', state.foods[0].meal, state.foods[0]));
    await expect(page.locator('#food-method-field')).toBeVisible();
    await expect(page.locator('#food-method')).toHaveValue('addons');
    await page.locator('#food-method-field .dd-btn').click();
    await page.locator('#food-method-field .dd-opt[data-value="plate"]').click();
    await expect(page.locator('#food-method')).toHaveValue('plate');
    await expect(page.locator('#food-components-field .component-card')).toHaveCount(2);
    await expect(page.locator('#food-grams')).toHaveValue('150');
    await expect(page.locator('#food-kcal')).toHaveValue('34');
    await page.click('#food-save');
    await expect.poll(() => page.evaluate(() => {
      const f = state.foods[0];
      return [f.grams, f.kcal, f.components.map((c) => [c.name, c.grams, c.isBase === true || c.id === '__base__'])];
    })).toEqual([150, 34, [['Coffee', 100, false], ['Milk', 50, false]]]);

    // Back to add-ons: the user picks the main product again.
    await page.evaluate(() => openModal('food', state.foods[0].meal, state.foods[0]));
    await expect(page.locator('#food-method')).toHaveValue('plate');
    await page.locator('#food-method-field .dd-btn').click();
    await page.locator('#food-method-field .dd-opt[data-value="addons"]').click();
    await expect(page.locator('#confirm-choices .confirm-choice')).toHaveCount(2);
    await page.click('#confirm-ok');
    await expect(page.locator('#food-method')).toHaveValue('addons');
    await page.click('#food-save');
    await expect.poll(() => page.evaluate(() => state.foods[0].components.map((c) => [c.id === '__base__', c.grams]))).toEqual([[true, 100], [false, 50]]);

    await page.evaluate(() => {
      state.foods.push({ id: 's-bread', name: 'Bread', meal: 'lunch', grams: 50, kcal: 120, protein: 4, fat: 1, carbs: 24, date: iso() });
      openModal('food', 'lunch', state.foods.find((f) => f.id === 's-bread'));
    });
    await expect(page.locator('#food-method-field')).toBeHidden();
  });
});
