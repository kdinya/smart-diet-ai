const { chooseProductType, test, expect, SUPABASE_URL, PASSWORD, USERS, BASE_PREFS, CORS, base64url, userObject, sessionFor, userIdFromRequest, createBackend, mockSupabase, matchesFilters, SOCIAL_TABLES, FRIEND_CODE, areFriends, handleRequestFriend, SHARE_VALUE_KEYS, handleSocial, handleRest, openApp, readStore, openDietitianChat, openView, connectSupabase, signIn, signOut, setupConfirmWatch, autoConfirm, addFood, foodRow, OLD_FOOD, IMPORT_BACKUP, backupFile, EMPTY_STORE, setDisplayName, startUser, startAlice, openAsUser, befriend, addProduct, shareFirstProductWith, shareFirstProductWithMany, AI_STORE, selectDiaryDate } = require('./smoke.helpers');

const MILK = '22222222-2222-4222-8222-222222222222';
const COFFEE = '11111111-1111-4111-8111-111111111111';
const milk = { id: MILK, name: 'Milk', grams: 100, kcal: 64, protein: 3.3, fat: 3.6, carbs: 4.8 };

  test('a recipe dish is added by the eaten grams and keeps proportional scaling', async ({ page }) => {
    const soup = { id: '44444444-4444-4444-8444-444444444444', name: 'Soup', grams: 200, kcal: 100, protein: 5, fat: 3, carbs: 10, components: [{ id: MILK, grams: 100 }, { id: COFFEE, grams: 100 }] };
    const coffee = { id: COFFEE, name: 'Coffee', grams: 100, kcal: 2, protein: 0.3, fat: 0, carbs: 0 };
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [soup, milk, coffee], foods: [], weights: [] });
    await page.evaluate(() => openMealPicker(state.products.find((p) => p.name === 'Soup')));
    await expect(page.locator('#pick-components-field .companion-portion-note')).toContainText('entered for the whole pot or bowl');
    await expect(page.locator('#pick-portions-field')).toBeHidden();
    await expect(page.locator('#pick-grams')).toBeVisible();
    await expect(page.locator('#pick-grams')).toHaveValue('200');
    await expect(page.locator('#pick-total-mode, #pick-plate-mode')).toHaveCount(0);
    await expect(page.locator('#pick-kcal')).toHaveValue('66');
    await page.fill('#pick-kcal', '33');
    await expect(page.locator('#pick-grams')).toHaveValue('100');
    await page.fill('#pick-grams', '400');
    await expect(page.locator('#pick-kcal')).toHaveValue('132');
    await page.click('#pick-add');
    await expect.poll(() => page.evaluate(() => state.foods[0]?.grams)).toBe(400);
    expect(await page.evaluate(() => state.foods[0].components.map((c) => c.grams))).toEqual([200, 200]);
  });

  const PITA = '33333333-3333-4333-8333-333333333333';
  const CHICKEN = '44444444-4444-4444-8444-444444444444';
  const pita = { id: PITA, name: 'Pita', grams: 100, kcal: 250, protein: 8, fat: 1, carbs: 50 };
  const chicken = { id: CHICKEN, name: 'Chicken', grams: 100, kcal: 160, protein: 24, fat: 4, carbs: 0 };

  test('a composite product calculates calories and macros from ingredients and saves components', async ({ page }) => {
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [pita, chicken], foods: [], weights: [] });
    await openView(page, 'products');

    // 1. Create product opens the single product editor with a collapsed composition
    await page.click('#product-new');
    await expect(page.locator('#modal')).toHaveClass(/open/);
    await expect(page.locator('#product-type-modal')).toHaveCount(0);
    await expect(page.locator('#product-composition-dish')).toBeHidden();
    await expect(page.locator('#product-type')).toHaveValue('simple');
    await page.fill('#food-name', 'Shawarma');

    // 2. Choose the recipe dish type; the ingredient list appears
    await chooseProductType(page, 'dish');
    await expect(page.locator('#product-composition-body')).toBeVisible();
    await expect(page.locator('#product-type')).toHaveValue('dish');

    // 3. Add first ingredient via full product modal
    await page.click('#composite-add-ingredient');
    await expect(page.locator('#modal')).toHaveClass(/open/);
    await page.click('#pick-product');
    await page.locator('#pick-body [data-pick-product]', { hasText: 'Pita' }).click();
    await page.click('#food-save');
    await expect(page.locator('#composite-ingredients-list')).toContainText('Pita');

    // 4. Add second ingredient via continuous plus button
    await page.click('#composite-add-ingredient');
    await expect(page.locator('#modal')).toHaveClass(/open/);
    await page.click('#pick-product');
    await page.locator('#pick-body [data-pick-product]', { hasText: 'Chicken' }).click();
    await page.click('#food-save');
    await expect(page.locator('#composite-ingredients-list')).toContainText('Chicken');
    await expect(page.locator('#modal-title')).toContainText('New product');
    await expect(page.locator('#food-name')).toHaveValue('Shawarma');
    await expect(page.locator('#composite-ingredients-list .composition-role')).toHaveText(['Grows with portion', 'Grows with portion']);
    await expect(page.locator('#food-kcal')).toBeHidden();
    await expect(page.locator('#product-calc-buttons')).toBeHidden();

    // 5. Verify live totals summary
    // A recipe dish shows its ingredient totals per 100 g: 410 kcal in 200 g -> 205 kcal.
    await expect(page.locator('#composite-summary')).toContainText('per 100 g');
    await expect(page.locator('#composite-summary')).toContainText('205 kcal');

    // 6. Save dish
    await page.click('#food-save');
    await expect(page.locator('#modal')).not.toHaveClass(/open/);

    await expect.poll(() => page.evaluate(() => {
      const p = state.products.find((x) => x.name === 'Shawarma');
      return p ? { grams: p.grams, kcal: p.kcal, protein: p.protein, fat: p.fat, carbs: p.carbs, count: p.components.length } : null;
    })).toEqual({
      // A recipe dish is saved per 100 g: 410 kcal in 200 g of dish.
      grams: 100,
      kcal: 205,
      protein: 16,
      fat: 2.5,
      carbs: 25,
      count: 2,
    });
  });


  test('selected composite ingredients persist, determine totals, and show all diary ingredients', async ({ page }) => {
    const SAUCE = '66666666-6666-4666-8666-666666666666';
    const dish = { id: '77777777-7777-4777-8777-777777777777', name: 'Beet salad', grams: 100, kcal: 130, protein: 4, fat: 6, carbs: 14, components: [
      { id: CHICKEN, name: 'Mayonnaise', grams: 40, kcal: 100, protein: 1, fat: 10, carbs: 2, enabled: true },
      { id: SAUCE, name: 'Sour cream', grams: 60, kcal: 30, protein: 3, fat: 2, carbs: 4, enabled: false },
    ] };
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [dish], foods: [], weights: [] });
    await openView(page, 'products');

    const card = page.locator(`.product-item[data-product-id="${dish.id}"]`);
    await card.locator('[data-toggle-product-components]').click();
    const mayo = card.locator(`[data-product-component-enabled="${CHICKEN}"]`);
    const cream = card.locator(`[data-product-component-enabled="${SAUCE}"]`);
    await expect(mayo).toBeChecked();
    await expect(cream).not.toBeChecked();
    await mayo.uncheck();
    await cream.check();
    await expect.poll(() => page.evaluate((id) => {
      const product = state.products.find((item) => item.id === id);
      return { grams: product.grams, kcal: product.kcal, protein: product.protein, fat: product.fat, carbs: product.carbs, selected: product.components.filter((item) => item.enabled !== false).map((item) => item.name) };
    }, dish.id)).toEqual({ grams: 100, kcal: 50, protein: 5, fat: 3.3, carbs: 6.7, selected: ['Sour cream'] });

    await page.reload();
    await openView(page, 'products');
    const reloadedCard = page.locator(`.product-item[data-product-id="${dish.id}"]`);
    await reloadedCard.locator('[data-toggle-product-components]').click();
    await expect(reloadedCard.locator(`[data-product-component-enabled="${CHICKEN}"]`)).not.toBeChecked();
    await expect(reloadedCard.locator(`[data-product-component-enabled="${SAUCE}"]`)).toBeChecked();

    await page.evaluate((id) => openMealPicker(state.products.find((item) => item.id === id)), dish.id);
    await expect(page.locator('#pick-components-list [data-component-toggle]')).toHaveCount(2);
    await expect(page.locator(`#pick-components-list [data-component-toggle="${CHICKEN}"]`)).not.toBeChecked();
    await expect(page.locator(`#pick-components-list [data-component-toggle="${SAUCE}"]`)).toBeChecked();
    // Eaten amount of the selected part: the 60 g of sour cream.
    await page.fill('#pick-grams', '60');
    await page.click('#pick-add');
    await expect.poll(() => page.evaluate((name) => {
      const food = state.foods.find((item) => item.name === name);
      return food ? { grams: food.grams, kcal: food.kcal, count: food.components?.length, ingredients: food.components?.map((item) => item.name) } : null;
    }, dish.name)).toEqual({ grams: 60, kcal: 30, count: 2, ingredients: ['Mayonnaise', 'Sour cream'] });

    await openView(page, 'diary');
    const entry = page.locator('#diary-meals .meal-item[data-food-id]').filter({ has: page.locator('b', { hasText: dish.name }) });
    await entry.locator('[data-toggle-food]').click();
    await expect(entry.locator('.food-components-detail')).toContainText('Sour cream');
    await expect(entry.locator('.food-components-detail')).toContainText('30');
    await expect(entry.locator('.food-components-detail')).not.toContainText('Mayonnaise');
    await expect(entry.locator('.food-components-detail .product-addon-item')).toHaveCount(1);

    await entry.locator('[data-edit-food]').click();
    await expect(page.locator('#modal')).toHaveClass(/open/);
    await expect(page.locator('#food-components-list [data-component-item]')).toHaveCount(2);
    await expect(page.locator(`#food-components-list [data-component-toggle="${CHICKEN}"]`)).not.toBeChecked();
    await expect(page.locator(`#food-components-list [data-component-toggle="${SAUCE}"]`)).toBeChecked();
    await page.locator(`#food-components-list [data-component-toggle="${SAUCE}"]`).uncheck();
    await page.locator(`#food-components-list [data-component-toggle="${CHICKEN}"]`).check();
    await expect(page.locator('#food-grams')).toHaveValue('40');
    await expect(page.locator('#food-kcal')).toHaveValue('100');
    await page.click('#food-save');
    await expect(page.locator('#modal')).not.toHaveClass(/open/);

    await expect(entry.locator('.meal-info')).toContainText('40');
    await expect(entry.locator('.meal-info')).toContainText('100');
    await expect(entry.locator('.food-components-detail')).toContainText('Mayonnaise');
    await expect(entry.locator('.food-components-detail')).toContainText('100');
    await expect(entry.locator('.food-components-detail')).not.toContainText('Sour cream');
    await expect(entry.locator('.food-components-detail .product-addon-item')).toHaveCount(1);
  });

  test('adding an ingredient from a scrolled product editor opens the form at the top', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 700 });
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [pita, chicken], foods: [], weights: [] });
    await openView(page, 'products');
    await page.click('#product-new');
    await page.fill('#food-name', 'Bowl');
    await chooseProductType(page, 'dish');
    const box = page.locator('#modal .modal');
    await page.locator('#composite-add-ingredient').scrollIntoViewIfNeeded();
    await expect.poll(() => box.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    await page.click('#composite-add-ingredient');
    await expect(page.locator('#modal-title')).toHaveText('Add ingredient');
    await expect.poll(() => box.evaluate((el) => el.scrollTop)).toBe(0);
    await expect(page.locator('#pick-product')).toBeInViewport();
    await page.click('#pick-product');
    await page.locator('#pick-body [data-pick-product]', { hasText: 'Pita' }).click();
    await page.click('#food-save');
    await expect(page.locator('#composite-ingredients-list')).toContainText('Pita');
    await expect(page.locator('#food-name')).toHaveValue('Bowl');
  });

  test('a new composite ingredient can be saved separately, but existing products have no save option', async ({ page }) => {
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [pita], foods: [], weights: [] });
    await openView(page, 'products');

    await page.click('#product-new');
    await chooseProductType(page, 'dish');
    await page.fill('#food-name', 'Test bowl');
    await page.click('#composite-add-ingredient');
    await expect(page.locator('#ingredient-save-product-label')).toBeHidden();
    await page.fill('#food-name', 'New ingredient');
    await expect(page.locator('#ingredient-save-product-label')).toBeVisible();
    await page.locator('#ingredient-save-product').check();
    await page.fill('#food-grams', '100');
    await page.fill('#food-kcal', '120');
    await page.fill('#food-protein', '4');
    await page.fill('#food-fat', '2');
    await page.fill('#food-carbs', '20');
    await page.click('#food-save');
    await expect(page.locator('#composite-ingredients-list')).toContainText('New ingredient');
    const newIngredientCard = page.locator('#composite-ingredients-list [data-ingredient-id]');
    await expect(newIngredientCard).toHaveClass(/component-card/);
    await expect(newIngredientCard.locator('.companion-name')).toHaveText('New ingredient');
    await expect(newIngredientCard.locator('[data-companion-toggle]')).toBeVisible();
    await expect(newIngredientCard.locator('[data-edit-ingredient], [data-delete-ingredient]')).toHaveCount(0);
    await expect(newIngredientCard.locator('[data-composite-ingredient-enabled]')).toBeChecked();
    await expect(newIngredientCard.locator('.companion-nutrition')).toContainText('120');
    await expect(page.locator('#composite-summary')).toContainText('120');
    await newIngredientCard.locator('[data-composite-ingredient-enabled]').uncheck();
    await expect(page.locator('#composite-summary')).toContainText('0');
    await newIngredientCard.locator('[data-composite-ingredient-enabled]').check();
    await expect.poll(() => page.evaluate(() => state.products.some((product) => product.name === 'New ingredient'))).toBe(true);

    await page.click('#composite-add-ingredient');
    await page.click('#pick-product');
    await page.locator('#pick-body [data-pick-product]', { hasText: 'Pita' }).click();
    await expect(page.locator('#ingredient-save-product-label')).toBeHidden();
    await page.click('#food-save');
    await page.click('#food-save');

    await expect.poll(() => page.evaluate(() => {
      const dish = state.products.find((product) => product.name === 'Test bowl');
      return { productCount: state.products.filter((product) => product.name === 'New ingredient').length, componentCount: dish?.components.length };
    })).toEqual({ productCount: 1, componentCount: 2 });
  });

  test('composite dish verification can be set at creation and changed when editing', async ({ page }) => {
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [pita, chicken], foods: [], weights: [] });
    await openView(page, 'products');

    await page.click('#product-new');
    await chooseProductType(page, 'dish');
    await page.fill('#food-name', 'Verified shawarma');
    await page.locator('#product-verified').check();
    await page.click('#composite-add-ingredient');
    await page.click('#pick-product');
    await page.locator('#pick-body [data-pick-product]', { hasText: 'Pita' }).click();
    await page.click('#food-save');
    await page.click('#food-save');

    await expect.poll(() => page.evaluate(() => state.products.find((product) => product.name === 'Verified shawarma')?.verified)).toBe(true);
    const dish = page.locator('.product-item', { hasText: 'Verified shawarma' });
    await dish.locator('.product-toggle-main').click();
    await dish.locator('[data-edit-product]').click();
    await expect(page.locator('#product-verified')).toBeChecked();
    await page.locator('#product-verified').uncheck();
    await page.click('#food-save');
    await expect.poll(() => page.evaluate(() => state.products.find((product) => product.name === 'Verified shawarma')?.verified)).toBe(false);
  });

  test('composite products display an indicator icon in My Products and show ingredients list when expanded', async ({ page }) => {
    const SHAWARMA = '55555555-5555-4555-8555-555555555555';
    const shawarma = { id: SHAWARMA, name: 'Shawarma', grams: 200, kcal: 410, protein: 32, fat: 5, carbs: 50, components: [{ id: PITA, name: 'Pita', grams: 100, kcal: 250, protein: 8, fat: 1, carbs: 50 }, { id: CHICKEN, name: 'Chicken', grams: 100, kcal: 160, protein: 24, fat: 4, carbs: 0 }] };
    await openApp(page, { prefs: { ...BASE_PREFS, botMode: 'button', lang: 'en' }, products: [shawarma, pita, chicken], foods: [], weights: [] });
    await page.evaluate(() => setBotServiceState({ period: 'day', pajamas: false }));

    await openView(page, 'products');
    const shawarmaItem = page.locator(`#products-list .product-item[data-product-id="${SHAWARMA}"]`);
    const pitaItem = page.locator(`#products-list .product-item[data-product-id="${PITA}"]`);
    await expect(shawarmaItem.locator('.product-name .product-is-composite')).toBeVisible();
    await expect(pitaItem.locator('.product-name .product-is-composite')).toHaveCount(0);

    await shawarmaItem.locator('.product-toggle-main').first().click();
    await expect(shawarmaItem.locator('.product-components-preview')).toHaveCount(0);
    await shawarmaItem.locator('[data-more-product]').click();
    await expect(shawarmaItem.locator('[data-edit-product]')).toBeVisible();

    // Clicking edit on Shawarma opens the product editor with its composition expanded
    await shawarmaItem.locator('[data-edit-product]').click();
    await expect(page.locator('#modal')).toHaveClass(/open/);
    await expect(page.locator('#composite-modal')).toHaveCount(0);
    await expect(page.locator('#product-composition-body')).toBeVisible();
    await expect(page.locator('#composite-ingredients-list .component-card')).toHaveCount(2);
    await page.click('#modal-close');

    // Clicking edit on Pita opens traditional modal
    await pitaItem.locator('.product-toggle-main').first().click();
    await pitaItem.locator('[data-edit-product]').click();
    await expect(page.locator('#modal')).toHaveClass(/open/);
    await page.click('#modal-close');
  });

  test('expanding a composite ingredient lets you change grams and updates dish totals', async ({ page }) => {
    const SHAWARMA = '55555555-5555-4555-8555-555555555555';
    const shawarma = { id: SHAWARMA, name: 'Shawarma', grams: 200, kcal: 410, protein: 32, fat: 5, carbs: 50, components: [{ id: PITA, name: 'Pita', grams: 100, kcal: 250, protein: 8, fat: 1, carbs: 50 }, { id: CHICKEN, name: 'Chicken', grams: 100, kcal: 160, protein: 24, fat: 4, carbs: 0 }] };
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [shawarma, pita, chicken], foods: [], weights: [] });

    await page.evaluate((s) => openProductModal(state.products.find((p) => p.id === s.id)), shawarma);
    const pitaCard = page.locator(`#composite-ingredients-list [data-ingredient-id="${PITA}"]`);
    await expect(pitaCard).toHaveClass(/component-card/);
    await expect(pitaCard.locator('[data-edit-ingredient], [data-delete-ingredient]')).toHaveCount(0);
    await expect(pitaCard.locator('.companion-actions button')).toHaveCount(1);
    await expect(pitaCard.locator(`[data-composite-ingredient-remove="${PITA}"]`)).toBeHidden();
    await pitaCard.locator('[data-companion-toggle]').click();
    await expect(pitaCard.locator(`[data-composite-ingredient-remove="${PITA}"]`)).toBeVisible();
    await page.fill(`#composite-ingredients-list [data-ingredient-grams="${PITA}"]`, '200');
    expect(await page.evaluate(() => modalMode)).toBe('product');

    // 660 kcal in 300 g of dish -> 220 kcal per 100 g.
    await expect(page.locator('#composite-summary')).toContainText('220 kcal');
    await expect(page.locator('#composite-summary')).toContainText('100 g');

    await page.click('#food-save');
    await expect.poll(() => page.evaluate(() => {
      const p = state.products.find((x) => x.id === '55555555-5555-4555-8555-555555555555');
      return p ? { grams: p.grams, kcal: p.kcal } : null;
    })).toEqual({
      grams: 100,
      kcal: 220,
    });
  });

  test('excluding an ingredient updates the composite totals', async ({ page }) => {
    const SHAWARMA = '55555555-5555-4555-8555-555555555555';
    const shawarma = { id: SHAWARMA, name: 'Shawarma', grams: 200, kcal: 410, protein: 32, fat: 5, carbs: 50, components: [{ id: PITA, name: 'Pita', grams: 100, kcal: 250, protein: 8, fat: 1, carbs: 50 }, { id: CHICKEN, name: 'Chicken', grams: 100, kcal: 160, protein: 24, fat: 4, carbs: 0 }] };
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [shawarma, pita, chicken], foods: [], weights: [] });

    await page.evaluate((s) => openProductModal(state.products.find((p) => p.id === s.id)), shawarma);
    const chickenCard = page.locator(`#composite-ingredients-list [data-ingredient-id="${CHICKEN}"]`);
    await expect(chickenCard).toHaveClass(/component-card/);
    await expect(chickenCard.locator('[data-edit-ingredient], [data-delete-ingredient]')).toHaveCount(0);
    await chickenCard.locator('[data-composite-ingredient-enabled]').uncheck();
    await expect(chickenCard).toHaveClass(/is-disabled/);
    await expect(page.locator('#composite-summary')).toContainText('100');
    await expect(page.locator('#composite-summary')).toContainText('250');

    await page.click('#food-save');
    await expect.poll(() => page.evaluate(() => {
      const p = state.products.find((x) => x.id === '55555555-5555-4555-8555-555555555555');
      return p ? { grams: p.grams, kcal: p.kcal, count: p.components.length, chickenEnabled: p.components.find((item) => item.id === '44444444-4444-4444-8444-444444444444')?.enabled } : null;
    })).toEqual({
      grams: 100,
      kcal: 250,
      count: 2,
      chickenEnabled: false,
    });
  });

test.describe('Smoke: composite dish display and ingredient editing', () => {
  const dish = {
    id: '33333333-3333-4333-8333-333333333333', name: 'Oatmeal bowl', grams: 160, kcal: 280, protein: 12, fat: 7, carbs: 65,
    components: [
      { id: 'c-oats', name: 'Oats', grams: 60, kcal: 230, protein: 8, fat: 4, carbs: 40 },
      { id: 'c-milk', name: 'Milk', grams: 100, kcal: 50, protein: 3, fat: 2, carbs: 5 },
    ],
  };

  test('composite ingredients expand under product details and collapse with their parent', async ({ page }) => {
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [dish], foods: [], weights: [] });
    await openView(page, 'products');
    await page.setViewportSize({ width: 360, height: 760 });
    const product = page.locator(`.product-item[data-product-id="${dish.id}"]`);
    const toggle = product.locator('[data-toggle-product-components]');
    const ingredients = product.locator('[data-product-components]');
    await expect(toggle).toHaveText('Show ingredients');
    await expect(ingredients).toBeHidden();

    await product.locator('.product-toggle-main').click();
    const toggleBox = await toggle.boundingBox();
    expect(toggleBox.x).toBeGreaterThanOrEqual(0);
    expect(toggleBox.x + toggleBox.width).toBeLessThanOrEqual(360);
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(toggle).toContainText('Hide ingredients');
    const oats = ingredients.locator('[data-product-component="c-oats"]');
    await expect(oats).toBeVisible();
    await expect(oats.locator('.product-addon-name')).toHaveText('Oats');
    await expect(oats.locator('.companion-nutrition')).toContainText('60 g');
    await expect(oats.locator('.companion-nutrition')).toContainText('230 kcal');
    await expect(oats.locator('.companion-nutrition')).toContainText('P 8');
    await expect(oats.locator('.companion-nutrition')).toContainText('F 4');
    await expect(oats.locator('.companion-nutrition')).toContainText('C 40');
    await expect(ingredients.locator('[data-product-component]')).toHaveCount(2);

    await product.locator('.product-toggle-main').click();
    await expect(ingredients).toBeHidden();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(toggle).toHaveText('Show ingredients');
    await product.locator('.product-toggle-main').click();
    await expect(ingredients).toBeHidden();

    await page.setViewportSize({ width: 1280, height: 832 });
    await toggle.click();
    await expect(ingredients).toBeVisible();
    const desktopToggleBox = await toggle.boundingBox();
    expect(desktopToggleBox.x).toBeGreaterThanOrEqual(0);
    expect(desktopToggleBox.x + desktopToggleBox.width).toBeLessThanOrEqual(1280);

    await openView(page, 'settings');
    await page.selectOption('#pref-lang', 'uk');
    await page.locator('#save-lang').click();
    await openView(page, 'products');
    await product.locator('.product-toggle-main').click();
    await expect(product.locator('[data-toggle-product-components]')).toHaveText('Показати складники');
    expect(await page.evaluate(() => Object.keys(I.en).sort().join('|') === Object.keys(I.uk).sort().join('|'))).toBe(true);
  });

  test('a composite meal keeps its ingredient recipe after reloading the diary', async ({ page }) => {
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [dish], foods: [], weights: [] });
    await page.evaluate(() => openMealPicker(state.products.find((product) => product.name === 'Oatmeal bowl')));
    await page.click('#pick-add');
    await expect.poll(() => page.evaluate(() => state.foods.some((food) => food.name === 'Oatmeal bowl'))).toBe(true);
    expect((await readStore(page)).foods[0].components.map((component) => component.name)).toEqual(['Oats', 'Milk']);

    await page.reload();
    await expect(page.locator('#nav:visible, #mobile-nav:visible').first()).toBeVisible();
    await openView(page, 'diary');
    await expect(page.locator('#diary-meals')).toContainText('Oatmeal bowl');
    expect((await readStore(page)).foods[0].components.map((component) => component.name)).toEqual(['Oats', 'Milk']);
  });

  test('the product list shows only the dish totals and keeps actions behind the more button', async ({ page }) => {
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [dish], foods: [], weights: [] });
    await openView(page, 'products');
    const item = page.locator(`#products-list .product-item[data-product-id="${dish.id}"]`);
    await expect(item.locator('.product-components-preview')).toHaveCount(0);
    await expect(item.locator('[data-more-product]')).toHaveCount(1);
    await expect(item.locator('.product-actions')).not.toHaveClass(/is-open/);
    await item.locator('.product-toggle-main').click();
    await item.locator('[data-more-product]').click();
    await expect(item.locator('.product-actions')).toHaveClass(/is-open/);
    await expect(item.locator('[data-share-product]')).toBeVisible();
    await expect(item.locator('[data-edit-product]')).toBeVisible();
    await page.evaluate(() => renderProducts());
    await expect(item).not.toHaveClass(/collapsed/);
    await expect(item.locator('.product-actions')).toHaveClass(/is-open/);
    await expect(item.locator('[data-more-product]')).toHaveAttribute('aria-expanded', 'true');
    const circles = item.locator('[data-more-product] svg circle');
    await expect(circles.nth(0)).toHaveAttribute('cx', '12');
    await expect(circles.nth(0)).toHaveAttribute('cy', '5');
    await expect(circles.nth(1)).toHaveAttribute('cx', '12');
    await expect(circles.nth(1)).toHaveAttribute('cy', '12');
    await expect(circles.nth(2)).toHaveAttribute('cx', '12');
    await expect(circles.nth(2)).toHaveAttribute('cy', '19');
  });

  test('product action menu renders as an overlay and ingredient picking allows exclusion and adding extra ingredients', async ({ page }) => {
    const banana = { id: 'p-banana', name: 'Banana', grams: 100, kcal: 89, protein: 1.1, fat: 0.3, carbs: 22.8 };
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [dish, banana], foods: [], weights: [] });
    await openView(page, 'products');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('.product-toggle-main').first().click();
    const moreBtn = page.locator('[data-more-product]').first();
    await moreBtn.click();
    await expect(page.locator('.product-actions').first()).toHaveClass(/is-open/);
    const panelPosition = await page.locator('.product-actions-panel').first().evaluate((el) => window.getComputedStyle(el).position);
    expect(panelPosition).toBe('absolute');

    await page.evaluate(() => openMealPicker(state.products.find((p) => p.name === 'Oatmeal bowl')));
    await expect(page.locator('[data-component-item]')).toHaveCount(2);

    await expect(page.locator('#pick-grams')).toHaveValue('160');
    await expect(page.locator('#pick-kcal')).toHaveValue('280');
    await page.locator('[data-component-toggle="c-oats"]').uncheck();
    await expect(page.locator('#pick-grams')).toHaveValue('160');
    await expect(page.locator('#pick-kcal')).toHaveValue('80');

    await page.locator('[data-component-toggle="c-oats"]').check();
    await expect(page.locator('#pick-grams')).toHaveValue('160');
    await expect(page.locator('#pick-kcal')).toHaveValue('280');

    await page.click('#pick-component-add');
    await expect(page.locator('#pick-search-field')).toBeVisible();
    await page.locator('[data-pick-product="p-banana"]').click();
    await expect(page.locator('[data-component-item]')).toHaveCount(3);
    const grams = Number(await page.locator('#pick-grams').inputValue());
    const kcal = Number(await page.locator('#pick-kcal').inputValue());
    expect(grams).toBeGreaterThan(0);
    expect(kcal).toBeGreaterThan(0);

    await page.click('#pick-add');
    await expect.poll(() => page.evaluate(() => state.foods.map((f) => [f.name, Math.round(f.grams), Math.round(f.kcal), f.components?.length]))).toEqual([['Oatmeal bowl', Math.round(grams), kcal, 3]]);
    expect(await page.evaluate(() => state.products.find((p) => p.name === 'Oatmeal bowl').components.length)).toBe(2);
  });

  test('adding a dish lists its ingredients and edits apply only to that entry', async ({ page }) => {
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [dish], foods: [], weights: [] });
    await page.setViewportSize({ width: 320, height: 600 });
    await page.evaluate(() => openMealPicker(state.products.find((p) => p.name === 'Oatmeal bowl')));
    await expect(page.locator('[data-component-grams]')).toHaveCount(2);
    const firstCard = page.locator('[data-component-item]').first();
    await expect(firstCard.locator('.companion-toggle-label .companion-name')).toHaveText('Oats');
    await expect(firstCard.locator('.companion-nutrition')).toBeVisible();
    await expect(firstCard.locator('.companion-input-wrap input')).toHaveValue('60');
    await expect(page.locator('#pick-kcal')).toHaveValue('280');
    await page.locator('[data-companion-toggle="c-oats"]').click();
    await page.locator('[data-component-grams="c-oats"]').fill('30');
    await expect(page.locator('#pick-kcal')).not.toHaveValue('280');
    const grams = Number(await page.locator('#pick-grams').inputValue());
    const kcal = Number(await page.locator('#pick-kcal').inputValue());
    expect(kcal).toBeLessThan(280);
    expect(await page.evaluate(() => state.products.find((p) => p.name === 'Oatmeal bowl').kcal)).toBe(280);
    await page.click('#pick-add');
    await expect.poll(() => page.evaluate(() => state.foods.map((f) => [f.name, Math.round(f.grams), Math.round(f.kcal)]))).toEqual([['Oatmeal bowl', Math.round(grams), kcal]]);
    expect(await page.evaluate(() => state.products.find((p) => p.name === 'Oatmeal bowl').components.map((c) => c.grams))).toEqual([60, 100]);
  });

  test('editing a composite dish entry in food diary allows adjusting grams per ingredient and updates totals without altering product', async ({ page }) => {
    const today = new Date().toLocaleDateString('en-CA');
    const banana = { id: 'p-banana', name: 'Banana', grams: 100, kcal: 89, protein: 1.1, fat: 0.3, carbs: 22.8 };
    await openApp(page, {
      prefs: { ...BASE_PREFS, lang: 'en' },
      products: [dish, banana],
      foods: [{
        id: 'food-composite-1',
        name: 'Oatmeal bowl',
        meal: 'breakfast',
        grams: 320,
        kcal: 560,
        protein: 24,
        fat: 7,
        carbs: 65,
        date: today,
        createdAt: Date.now(),
        components: [
          { id: 'c-oats', name: 'Oats', grams: 120, kcal: 460, protein: 16, fat: 8, carbs: 80 },
          { id: 'c-milk', name: 'Milk', grams: 200, kcal: 100, protein: 6, fat: 4, carbs: 10 },
        ]
      }],
      weights: []
    });
    await openView(page, 'diary');
    await expect(page.locator('#diary-meals [data-edit-food]')).toHaveCount(1);
    await page.locator('#diary-meals [data-edit-food]').click();

    await expect(page.locator('#modal')).toHaveClass(/open/);
    await expect(page.locator('#food-components-field')).toBeVisible();
    await expect(page.locator('#food-components-list [data-component-item]')).toHaveCount(2);

    await expect(page.locator('#portion-field')).toBeHidden();
    await expect(page.locator('#food-plate-mode')).toHaveCount(0);
    await page.locator('[data-companion-toggle="c-oats"]').click();
    await page.locator('[data-companion-toggle="c-milk"]').click();
    await expect(page.locator('#food-components-list [data-component-grams="c-oats"]')).toHaveValue('120');
    await expect(page.locator('#food-components-list [data-component-grams="c-milk"]')).toHaveValue('200');
    await page.locator('#food-components-list [data-component-grams="c-oats"]').fill('60');
    await expect(page.locator('#food-grams')).toHaveValue('260');
    await expect(page.locator('#food-kcal')).toHaveValue('330');

    await page.click('#food-component-add');
    await expect(page.locator('#pick-modal')).toHaveClass(/open/);
    await page.locator('[data-pick-product="p-banana"]').click();
    await expect(page.locator('#food-components-list [data-component-item]')).toHaveCount(3);
    await expect(page.locator('#food-grams')).toHaveValue('360');
    await expect(page.locator('#food-kcal')).toHaveValue('419');

    await page.click('#food-save');
    await expect(page.locator('#modal')).not.toHaveClass(/open/);

    await expect.poll(() => page.evaluate(() => state.foods.map(f => [f.name, f.grams, f.kcal]))).toEqual([['Oatmeal bowl', 360, 419]]);
    expect(await page.evaluate(() => state.products.find(p => p.name === 'Oatmeal bowl').components.length)).toBe(2);
    expect(await page.evaluate(() => state.products.find(p => p.name === 'Oatmeal bowl').grams)).toBe(160);
  });

  test('editing an eaten part of a recipe bowl keeps the eaten grams when ingredients or the counting method change', async ({ page }) => {
    const item = (id, name, kcal, protein, fat, carbs) => ({ id, name, grams: 100, kcal, protein, fat, carbs });
    const potato = item('a1111111-1111-4111-8111-111111111111', 'Potato', 77, 2, 0.1, 17);
    const egg = item('a2222222-2222-4222-8222-222222222222', 'Egg', 155, 13, 11, 1);
    const mayo = item('a3333333-3333-4333-8333-333333333333', 'Mayo', 680, 1, 75, 1);
    const olivier = { id: 'a4444444-4444-4444-8444-444444444444', name: 'Olivier', grams: 3000, kcal: 4665, protein: 134, fat: 304, carbs: 350, components: [
      { id: potato.id, name: 'Potato', grams: 2000, kcal: 1540, protein: 40, fat: 2, carbs: 340 },
      { id: egg.id, name: 'Egg', grams: 700, kcal: 1085, protein: 91, fat: 77, carbs: 7 },
      { id: mayo.id, name: 'Mayo', grams: 300, kcal: 2040, protein: 3, fat: 225, carbs: 3 },
    ] };
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [potato, egg, mayo, olivier], foods: [], weights: [] });
    await page.evaluate(() => openMealPicker(state.products.find((p) => p.name === 'Olivier')));
    await page.fill('#pick-grams', '300');
    await page.click('#pick-add');
    await expect.poll(() => page.evaluate(() => state.foods[0]?.grams)).toBe(300);
    expect(await page.evaluate(() => state.foods[0].kcal)).toBe(467);

    await openView(page, 'diary');
    await page.locator('#diary-meals [data-edit-food]').click();
    await expect(page.locator('#food-grams')).toHaveValue('300');
    await expect(page.locator('#food-kcal')).toHaveValue('467');
    for (const id of [potato.id, egg.id, mayo.id]) await page.locator(`#food-components-list [data-companion-toggle="${id}"]`).click();
    // The bowl is entered whole; changing it keeps 300 g eaten and recounts them.
    await page.locator(`#food-components-list [data-component-grams="${egg.id}"]`).fill('600');
    await expect(page.locator('#food-grams')).toHaveValue('300');
    await expect(page.locator('#food-kcal')).toHaveValue('467');
    await page.locator(`#food-components-list [data-component-toggle="${mayo.id}"]`).uncheck();
    await expect(page.locator('#food-grams')).toHaveValue('300');
    await expect(page.locator('#food-kcal')).toHaveValue('285');
    await page.locator(`#food-components-list [data-component-toggle="${mayo.id}"]`).check();
    await expect(page.locator('#food-kcal')).toHaveValue('467');
    await page.click('#food-save');
    await expect(page.locator('#modal')).not.toHaveClass(/open/);
    await expect.poll(() => page.evaluate(() => [state.foods[0].grams, state.foods[0].kcal])).toEqual([300, 467]);

    // Counting the eaten part as a plate keeps the eaten amounts of each ingredient.
    await page.locator('#diary-meals [data-edit-food]').click();
    await page.evaluate(() => changeFoodEntryMethod('plate'));
    await expect(page.locator('#food-grams')).toHaveValue('300');
    await expect(page.locator('#food-kcal')).toHaveValue('467');
    expect(await page.locator('#food-components-list [data-component-grams]').evaluateAll((els) => els.map((el) => el.value))).toEqual(['206.9', '62.1', '31']);
  });

  test('a diary dish keeps its saved ingredient amounts when the product gains a new ingredient later', async ({ page }) => {
    const today = new Date().toLocaleDateString('en-CA');
    const bowl = {
      id: 'p-bowl-live', name: 'Oatmeal bowl', grams: 260, kcal: 370, protein: 16, fat: 11, carbs: 85,
      components: [
        { id: 'c-oats', name: 'Oats', grams: 60, kcal: 230, protein: 8, fat: 4, carbs: 40 },
        { id: 'c-milk', name: 'Milk', grams: 100, kcal: 50, protein: 3, fat: 2, carbs: 5 },
        { id: 'c-banana', name: 'Banana', grams: 100, kcal: 89, protein: 1.1, fat: 0.3, carbs: 22.8 },
      ]
    };
    await openApp(page, {
      prefs: { ...BASE_PREFS, lang: 'en' },
      products: [bowl],
      foods: [{
        id: 'food-saved-dish', name: 'Oatmeal bowl', meal: 'breakfast', grams: 160, kcal: 280, protein: 12, fat: 7, carbs: 65,
        date: today, createdAt: Date.now(),
        components: [
          { id: 'c-oats', name: 'Oats', grams: 60, kcal: 230, protein: 8, fat: 4, carbs: 40 },
          { id: 'c-milk', name: 'Milk', grams: 100, kcal: 50, protein: 3, fat: 2, carbs: 5 },
        ]
      }],
      weights: []
    });
    await openView(page, 'diary');
    await expect(page.locator('#diary-meals .meal-detail').first()).not.toContainText('Banana');
    await page.locator('#diary-meals [data-edit-food]').click();
    await expect(page.locator('#modal')).toHaveClass(/open/);
    await expect(page.locator('#food-components-list [data-component-item]')).toHaveCount(2);
    await expect(page.locator('#food-components-list [data-component-grams="c-oats"]')).toHaveValue('60');
    await expect(page.locator('#food-components-list [data-component-grams="c-milk"]')).toHaveValue('100');
    await expect(page.locator('#food-components-list')).not.toContainText('Banana');
    await expect(page.locator('#food-grams')).toHaveValue('160');
  });

  test('saved dish ingredients keep their enabled state and gram amounts through cloud row mapping', async ({ page }) => {
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [], foods: [], weights: [] });
    const cleaned = await page.evaluate(() => sanitizeEntryComponents([
      { id: 'c-oats', name: 'Oats', grams: 37.25, kcal: 120, protein: 4, fat: 2, carbs: 20, enabled: true },
      { id: 'c-milk', name: 'Milk', grams: 100, kcal: 50, protein: 3, fat: 2, carbs: 5, enabled: false },
      { id: '', name: 'Broken', grams: 10 },
    ]));
    expect(cleaned).toEqual([
      { id: 'c-oats', name: 'Oats', grams: 37.25, kcal: 120, protein: 4, fat: 2, carbs: 20, enabled: true },
      { id: 'c-milk', name: 'Milk', grams: 100, kcal: 50, protein: 3, fat: 2, carbs: 5, enabled: false },
    ]);
  });

  test('an older dish entry without saved ingredients does not borrow ingredients added to the product later', async ({ page }) => {
    const today = new Date().toLocaleDateString('en-CA');
    const bowl = {
      id: 'p-bowl-live', name: 'Oatmeal bowl', grams: 260, kcal: 370, protein: 16, fat: 11, carbs: 85,
      components: [
        { id: 'c-oats', name: 'Oats', grams: 60, kcal: 230, protein: 8, fat: 4, carbs: 40 },
        { id: 'c-milk', name: 'Milk', grams: 100, kcal: 50, protein: 3, fat: 2, carbs: 5 },
        { id: 'c-banana', name: 'Banana', grams: 100, kcal: 89, protein: 1.1, fat: 0.3, carbs: 22.8 },
      ]
    };
    await openApp(page, {
      prefs: { ...BASE_PREFS, lang: 'en' },
      products: [bowl],
      foods: [{
        id: 'food-legacy-dish', name: 'Oatmeal bowl', meal: 'breakfast', grams: 160, kcal: 280, protein: 12, fat: 7, carbs: 65,
        date: today, createdAt: Date.now()
      }],
      weights: []
    });
    await openView(page, 'diary');
    await expect(page.locator('#diary-meals .meal-detail').first()).not.toContainText('Banana');
    await page.locator('#diary-meals [data-edit-food]').click();
    await expect(page.locator('#modal')).toHaveClass(/open/);
    await expect(page.locator('#food-components-field')).toBeHidden();
    await expect(page.locator('#food-grams')).toHaveValue('160');
  });
});

test.describe('Smoke: dish ingredient gram fields', () => {
  const bowl = {
    id: '44444444-4444-4444-8444-444444444444', name: 'Oatmeal bowl', grams: 160, kcal: 280, protein: 12, fat: 7, carbs: 65,
    components: [
      { id: 'c-oats', name: 'Oats', grams: 60, kcal: 230, protein: 8, fat: 4, carbs: 40 },
      { id: 'c-milk', name: 'Milk', grams: 100, kcal: 50, protein: 3, fat: 2, carbs: 5 },
    ],
  };

  test('ingredient gram fields show unit suffix in add and edit dialogs', async ({ page }) => {
    const today = new Date().toLocaleDateString('en-CA');
    await openApp(page, {
      prefs: { ...BASE_PREFS, lang: 'en' },
      products: [bowl],
      foods: [{ id: 'food-bowl-fields', name: 'Oatmeal bowl', meal: 'breakfast', grams: 160, kcal: 280, protein: 12, fat: 7, carbs: 65, date: today, createdAt: Date.now(), components: bowl.components }],
      weights: []
    });

    await openView(page, 'diary');
    await page.locator('#diary-meals [data-edit-food]').click();
    await page.locator('#food-components-list [data-component-item="c-oats"] [data-companion-toggle]').click();
    const editInput = page.locator('#food-components-list [data-component-grams="c-oats"]');
    await expect(editInput).toBeVisible();
    await expect(page.locator('#food-components-list [data-component-item="c-oats"] .companion-unit')).toHaveText('g');
    await page.locator('#modal-close').click();

    await page.evaluate(() => openMealPicker(state.products.find((p) => p.name === 'Oatmeal bowl')));
    const collapsedNutrition = await page.locator('#pick-components-list [data-component-item="c-oats"] .companion-nutrition').innerText();
    expect(collapsedNutrition.indexOf('60 g')).toBeLessThan(collapsedNutrition.indexOf('230 kcal'));
    await page.locator('#pick-components-list [data-component-item="c-oats"] [data-companion-toggle]').click();
    const pickInput = page.locator('#pick-components-list [data-component-grams="c-oats"]');
    await expect(pickInput).toBeVisible();
    await expect(page.locator('#pick-components-list [data-component-item="c-oats"] .companion-unit')).toHaveText('g');
  });

  test('ingredient gram fields stay inside their cards in the edit dialog at 360px', async ({ page }) => {
    const today = new Date().toLocaleDateString('en-CA');
    await openApp(page, {
      prefs: { ...BASE_PREFS, lang: 'en' },
      products: [bowl],
      foods: [{ id: 'food-bowl-360-edit', name: 'Oatmeal bowl', meal: 'breakfast', grams: 160, kcal: 280, protein: 12, fat: 7, carbs: 65, date: today, createdAt: Date.now(), components: bowl.components }],
      weights: []
    });
    await page.setViewportSize({ width: 360, height: 740 });
    await openView(page, 'diary');
    await page.locator('#diary-meals [data-edit-food]').click();
    for (const id of ['c-oats', 'c-milk']) {
      await page.locator(`#food-components-list [data-component-item="${id}"] [data-companion-toggle]`).click();
    }
    await expect(page.locator('#food-components-list [data-component-grams]')).toHaveCount(2);
    const fit = await page.evaluate(() => {
      const inputs = [...document.querySelectorAll('#food-components-list [data-component-grams]')];
      const outside = inputs.filter((input) => {
        const card = input.closest('[data-component-item]').getBoundingClientRect();
        const box = input.getBoundingClientRect();
        return box.left < card.left || box.right > card.right;
      }).length;
      return { outside, pageOverflow: document.documentElement.scrollWidth > window.innerWidth };
    });
    expect(fit).toEqual({ outside: 0, pageOverflow: false });
  });

  test('ingredient chevrons and controls stay strictly inside modal and cards in add meal dialog at 360px', async ({ page }) => {
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [bowl], foods: [], weights: [] });
    await page.setViewportSize({ width: 360, height: 740 });
    await page.evaluate(() => openMealPicker(state.products.find((p) => p.name === 'Oatmeal bowl')));
    
    // Check initial collapsed chevrons are fully inside the modal and cards
    const initialFit = await page.evaluate(() => {
      const modalEl = document.querySelector('#pick-modal .modal');
      const modalBox = modalEl.getBoundingClientRect();
      const chevrons = [...document.querySelectorAll('#pick-components-list .companion-toggle')];
      const outside = chevrons.filter((toggle) => {
        const cardBox = toggle.closest('[data-component-item]').getBoundingClientRect();
        const box = toggle.getBoundingClientRect();
        return box.left < cardBox.left || box.right > cardBox.right || box.right > modalBox.right;
      }).length;
      return {
        outside,
        modalInsideViewport: modalBox.left >= 0 && modalBox.right <= window.innerWidth,
        modalContentOverflow: modalEl.scrollWidth > modalEl.clientWidth,
        pageOverflow: document.documentElement.scrollWidth > window.innerWidth,
      };
    });
    expect(initialFit).toEqual({ outside: 0, modalInsideViewport: true, modalContentOverflow: false, pageOverflow: false });

    for (const id of ['c-oats', 'c-milk']) {
      await page.locator(`#pick-components-list [data-component-item="${id}"] [data-companion-toggle]`).click();
    }
    await expect(page.locator('#pick-components-list [data-component-grams]')).toHaveCount(2);
    const expandedFit = await page.evaluate(() => {
      const modalEl = document.querySelector('#pick-modal .modal');
      const modalBox = modalEl.getBoundingClientRect();
      const inputs = [...document.querySelectorAll('#pick-components-list [data-component-grams]')];
      const chevrons = [...document.querySelectorAll('#pick-components-list .companion-toggle')];
      const outsideInputs = inputs.filter((input) => {
        const card = input.closest('[data-component-item]').getBoundingClientRect();
        const box = input.getBoundingClientRect();
        return box.left < card.left || box.right > card.right;
      }).length;
      const outsideChevrons = chevrons.filter((toggle) => {
        const cardBox = toggle.closest('[data-component-item]').getBoundingClientRect();
        const box = toggle.getBoundingClientRect();
        return box.left < cardBox.left || box.right > cardBox.right || box.right > modalBox.right;
      }).length;
      return {
        outsideInputs,
        outsideChevrons,
        modalInsideViewport: modalBox.left >= 0 && modalBox.right <= window.innerWidth,
        modalContentOverflow: modalEl.scrollWidth > modalEl.clientWidth,
        pageOverflow: document.documentElement.scrollWidth > window.innerWidth,
      };
    });
    expect(expandedFit).toEqual({
      outsideInputs: 0,
      outsideChevrons: 0,
      modalInsideViewport: true,
      modalContentOverflow: false,
      pageOverflow: false,
    });
  });
});

test.describe('Smoke: composite portion normalization', () => {
  test('keeps active ingredients at 100% of the selected dish portion when adding and editing', async ({ page }) => {
    const products = [{
      id: 'beet-salad', name: 'Beet salad', grams: 100, kcal: 80, protein: 2, fat: 3, carbs: 12,
      components: [
        { id: 'beet', name: 'Beet', grams: 70, kcal: 30, protein: 1, fat: 0, carbs: 7, enabled: true },
        { id: 'mayo', name: 'Mayonnaise', grams: 30, kcal: 50, protein: 1, fat: 3, carbs: 5, enabled: false },
      ],
    }];
    await openApp(page, { prefs: BASE_PREFS, products, foods: [], weights: [] });
    await page.evaluate(() => openMealPicker(state.products[0]));
    await page.fill('#pick-grams', '210');
    await page.click('#pick-add');
    let stored = await readStore(page);
    expect(stored.foods[0].grams).toBe(210);
    expect(stored.foods[0].components.find((item) => item.id === 'beet')).toMatchObject({ grams: 210, enabled: true });
    expect(stored.foods[0].components.find((item) => item.id === 'mayo').enabled).toBe(false);

    await openView(page, 'diary');
    const diaryEntry = page.locator('#diary-meals .meal-item[data-food-id]').first();
    await diaryEntry.locator('[data-toggle-food]').click();
    await diaryEntry.locator('[data-edit-food]').click();
    await page.fill('#food-grams', '100');
    await page.click('#food-save');
    stored = await readStore(page);
    expect(stored.foods[0].grams).toBe(100);
    expect(stored.foods[0].components.find((item) => item.id === 'beet')).toMatchObject({ grams: 100, enabled: true });
  });
});

test.describe('Smoke: composite dish editor ingredients', () => {
  const beet = { id: 'e-beet', name: 'Boiled beet', grams: 100, kcal: 40, protein: 1, fat: 0, carbs: 9 };
  const mayo = { id: 'e-mayo', name: 'Homemade mayonnaise with a very long product name', grams: 100, kcal: 600, protein: 1, fat: 60, carbs: 1 };
  const dish = { id: 'e-dish', name: 'Beet salad', grams: 200, kcal: 360, protein: 2, fat: 30, carbs: 14, components: [{ id: 'e-beet', grams: 150 }, { id: 'e-mayo', grams: 50, enabled: false }] };

  test('ingredient controls stay inside the composite dialog at 360px', async ({ page }) => {
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [dish, beet, mayo], foods: [], weights: [] });
    await page.setViewportSize({ width: 360, height: 740 });
    await page.evaluate(() => openProductModal(state.products.find((p) => p.id === 'e-dish')));
    await expect(page.locator('#composite-ingredients-list .component-card')).toHaveCount(2);
    const fit = await page.evaluate(() => {
      const modalEl = document.querySelector('#modal .modal');
      const modal = modalEl.getBoundingClientRect();
      const outside = [...document.querySelectorAll('#composite-ingredients-list .component-card')].filter((card) => {
        const box = card.getBoundingClientRect();
        return [...card.querySelectorAll('.companion-toggle, .companion-remove, input[type="checkbox"]')].some((el) => {
          const r = el.getBoundingClientRect();
          return r.right > box.right || box.right > modal.right;
        });
      }).length;
      return {
        outside,
        pageOverflow: document.documentElement.scrollWidth > window.innerWidth,
        modalInsideViewport: modal.left >= 0 && modal.right <= window.innerWidth,
        modalContentOverflow: modalEl.scrollWidth > modalEl.clientWidth,
      };
    });
    expect(fit).toEqual({ outside: 0, pageOverflow: false, modalInsideViewport: true, modalContentOverflow: false });
  });

  test('ingredient removal control appears below the chevron when expanded and requires confirmation', async ({ page }) => {
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [dish, beet, mayo], foods: [], weights: [] });
    await page.evaluate(() => openProductModal(state.products.find((p) => p.id === 'e-dish')));
    const card = page.locator('#composite-ingredients-list [data-ingredient-id="e-mayo"]');
    const remove = card.locator('[data-composite-ingredient-remove="e-mayo"]');
    const chevron = card.locator('[data-companion-toggle]');
    await expect(card.locator('.companion-actions button')).toHaveCount(1);
    await expect(remove).toBeHidden();
    await chevron.click();
    await expect(remove).toBeVisible();
    const [chevronBox, removeBox] = await Promise.all([chevron.boundingBox(), remove.boundingBox()]);
    expect(removeBox.y).toBeGreaterThanOrEqual(chevronBox.y + chevronBox.height);
    // Directly under the chevron horizontally (right edges aligned within 4px)
    expect(Math.abs((removeBox.x + removeBox.width) - (chevronBox.x + chevronBox.width))).toBeLessThanOrEqual(4);
    await expect(page.locator('#composite-summary .companion-summary')).toHaveCount(1);
    await remove.click();
    await expect(page.locator('#confirm-modal')).toHaveClass(/open/);
    await page.click('#confirm-cancel');
    await expect(card).toBeVisible();
    await remove.click();
    await page.click('#confirm-ok');
    await expect(page.locator('#composite-ingredients-list .component-card')).toHaveCount(1);
    await expect(page.locator('#composite-ingredients-list')).not.toContainText('Homemade mayonnaise');
    await page.click('#food-save');
    await expect(page.locator('#modal')).not.toHaveClass(/open/);
    await expect.poll(() => page.evaluate(() => state.products.find((p) => p.id === 'e-dish').components.map((c) => c.id))).toEqual(['e-beet']);
  });

  test('editing a composite dish in My products shows the whole-dish amount hint at 360px', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    const SALAD = '66666666-6666-4666-8666-666666666666';
    const salad = { id: SALAD, name: 'Salad', grams: 200, kcal: 410, protein: 32, fat: 5, carbs: 50, components: [{ id: PITA, name: 'Pita', grams: 100, kcal: 250, protein: 8, fat: 1, carbs: 50 }, { id: CHICKEN, name: 'Chicken', grams: 100, kcal: 160, protein: 24, fat: 4, carbs: 0 }] };
    await openApp(page, { prefs: { ...BASE_PREFS, botMode: 'button', lang: 'en' }, products: [salad, pita, chicken], foods: [], weights: [] });
    await openView(page, 'products');
    const item = page.locator(`#products-list .product-item[data-product-id="${SALAD}"]`);
    await item.locator('.product-toggle-main').first().click();
    await item.locator('[data-more-product]').click();
    await expect(item.locator('[data-edit-product]')).toBeVisible();
    await item.locator('[data-edit-product]').click();
    await expect(page.locator('#modal')).toHaveClass(/open/);
    await expect(page.locator('#composite-ingredients-note')).toBeHidden();
    const note = page.locator('#product-type-hint');
    await expect(note).toBeVisible();
    await expect(note).toContainText('entered for the whole pot or bowl');
    const box = await note.boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(360);
  });

  test('an older product with both ingredients and add-ons is shown as a dish whose add-ons became ingredients', async ({ page }) => {
    const LEGACY = '67676767-6767-4676-8676-676767676767';
    const legacy = { id: LEGACY, name: 'Bowl with sauce', grams: 200, kcal: 410, protein: 32, fat: 5, carbs: 50, components: [{ id: PITA, name: 'Pita', grams: 100, kcal: 250, protein: 8, fat: 1, carbs: 50 }, { id: CHICKEN, name: 'Chicken', grams: 100, kcal: 160, protein: 24, fat: 4, carbs: 0 }], companions: [{ id: MILK, grams: 50, on: true }] };
    await openApp(page, { prefs: { ...BASE_PREFS, botMode: 'button', lang: 'en' }, products: [legacy, pita, chicken, milk], foods: [], weights: [] });
    expect(await page.evaluate((id) => productKindOf(state.products.find((p) => p.id === id)), LEGACY)).toBe('dish');
    await openView(page, 'products');
    const item = page.locator(`#products-list .product-item[data-product-id="${LEGACY}"]`);
    await expect(item.locator('.product-is-composite')).toHaveCount(1);
    await expect(item.locator('.product-has-companions')).toHaveCount(0);
    await expect(item.locator('[data-toggle-addons]')).toHaveCount(0);
    await item.locator('.product-toggle-main').first().click();
    await item.locator('[data-more-product]').click();
    await item.locator('[data-edit-product]').click();
    await expect(page.locator('#modal')).toHaveClass(/open/);
    await expect(page.locator('#product-type')).toHaveValue('dish');
    await expect(page.locator('#product-companions-field')).toBeHidden();
    await page.click('#food-save');
    await expect(page.locator('#modal')).not.toHaveClass(/open/);
    await expect.poll(() => page.evaluate((id) => {
      const p = state.products.find((x) => x.id === id);
      return p ? { companions: p.companions, components: p.components.map((c) => c.id) } : null;
    }, LEGACY)).toEqual({ companions: undefined, components: [PITA, CHICKEN, MILK] });
  });

  test.describe('plate mode', () => {
    const RICE = '55555555-5555-4555-8555-555555555555';
    const BEEF = '66666666-6666-4666-8666-666666666666';
    const plateDish = (plate) => ({
      id: '77777777-7777-4777-8777-777777777777', name: 'Lunch plate', grams: 300, kcal: 600, protein: 40, fat: 20, carbs: 60,
      components: [
        { id: RICE, name: 'Rice', grams: 200, kcal: 260, protein: 5, fat: 1, carbs: 56, ...(plate ? { plate: true } : {}) },
        { id: BEEF, name: 'Beef', grams: 100, kcal: 250, protein: 26, fat: 15, carbs: 0, ...(plate ? { plate: true } : {}) },
      ],
    });

    test('the composite editor saves the plate flag and explains how a plate is counted', async ({ page }) => {
      await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [plateDish(false)], foods: [], weights: [] });
      await openView(page, 'products');
      await page.evaluate(() => openProductModal(state.products.find((p) => p.name === 'Lunch plate')));
      await expect(page.locator('#modal')).toHaveClass(/open/);
      await expect(page.locator('#product-type')).toHaveValue('dish');
      await expect(page.locator('#product-type-hint')).toContainText('entered for the whole pot or bowl');
      await chooseProductType(page, 'plate');
      await expect(page.locator('#confirm-modal')).toHaveClass(/open/);
      await page.click('#confirm-ok');
      await expect(page.locator('#product-type')).toHaveValue('plate');
      await expect(page.locator('#composite-ingredients-list .composition-role')).toHaveText(['Fixed', 'Fixed']);
      await expect(page.locator('#composite-ingredients-list .component-card')).toHaveCount(2);
      await expect(page.locator('#product-type-hint')).toContainText('Each product counts exactly in its grams');
      await page.click('#food-save');
      await expect(page.locator('#modal')).not.toHaveClass(/open/);
      await expect.poll(() => page.evaluate(() => state.products.find((p) => p.name === 'Lunch plate').components.map((c) => c.plate === true))).toEqual([true, true]);
      await page.evaluate(() => openProductModal(state.products.find((p) => p.name === 'Lunch plate')));
      await expect(page.locator('#product-type')).toHaveValue('plate');
      await chooseProductType(page, 'dish');
      await page.click('#confirm-ok');
      await expect(page.locator('#product-type')).toHaveValue('dish');
      await page.click('#food-save');
      await expect.poll(() => page.evaluate(() => state.products.find((p) => p.name === 'Lunch plate').components.some((c) => 'plate' in c))).toBe(false);
    });

    test('a plate is added with exact ingredient grams, no portions and no proportional scaling', async ({ page }) => {
      await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [plateDish(true)], foods: [], weights: [] });
      await page.evaluate(() => openMealPicker(state.products.find((p) => p.name === 'Lunch plate')));
      await expect(page.locator('#pick-plate-mode, #pick-total-mode')).toHaveCount(0);
      await expect(page.locator('#pick-grams')).toBeHidden();
      await expect(page.locator('#pick-portions-field')).toBeHidden();
      await expect(page.locator('#pick-kcal')).toBeHidden();
      await expect(page.locator('#pick-components-note')).toContainText('Each product counts exactly in its grams');
      await expect(page.locator('[data-pick-plate-total]')).toContainText('510');
      await page.locator('#pick-components-list [data-companion-toggle="' + RICE + '"]').click();
      await page.locator('#pick-components-list [data-component-grams="' + RICE + '"]').fill('100');
      await expect(page.locator('[data-pick-plate-total]')).toContainText('380');
      await expect(page.locator('[data-pick-plate-total]')).toContainText('200 g');
      await page.click('#pick-add');
      await expect.poll(() => page.evaluate(() => state.foods.length)).toBe(1);
      const entry = await page.evaluate(() => state.foods[0]);
      expect([entry.grams, entry.kcal, entry.protein, entry.fat, entry.carbs, entry.portions || 1]).toEqual([200, 380, 28.5, 15.5, 28, 1]);
      expect(entry.components.map((c) => [c.name, c.grams, c.kcal, c.plate])).toEqual([['Rice', 100, 130, true], ['Beef', 100, 250, true]]);
      // the product itself is untouched
      expect(await page.evaluate(() => state.products[0].components.map((c) => c.grams))).toEqual([200, 100]);
    });

    test('a recipe dish can be added by calories and its ingredients follow the eaten grams', async ({ page }) => {
      await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [plateDish(false)], foods: [], weights: [] });
      await page.evaluate(() => openMealPicker(state.products.find((p) => p.name === 'Lunch plate')));
      await expect(page.locator('#pick-plate-mode')).toHaveCount(0);
      await expect(page.locator('#pick-portions-field')).toBeHidden();
      await page.fill('#pick-kcal', '255');
      await expect(page.locator('#pick-grams')).toHaveValue('150');
      await page.click('#pick-add');
      await expect.poll(() => page.evaluate(() => state.foods[0]?.grams)).toBe(150);
      expect(await page.evaluate(() => state.foods[0].components.map((c) => [c.grams, 'plate' in c]))).toEqual([[100, false], [50, false]]);
    });

    test('editing a plate entry changes only the edited ingredient', async ({ page }) => {
      const today = new Date().toLocaleDateString('en-CA');
      await openApp(page, {
        prefs: { ...BASE_PREFS, lang: 'en' },
        products: [plateDish(true)],
        foods: [{
          id: 'food-plate-1', name: 'Lunch plate', meal: 'lunch', grams: 300, kcal: 510, protein: 31, fat: 16, carbs: 56,
          date: today, createdAt: Date.now(),
          components: plateDish(true).components,
        }],
        weights: [],
      });
      await openView(page, 'diary');
      await expect(page.locator('#diary-meals .meal-item')).toHaveCount(1);
      await page.locator('#diary-meals [data-edit-food]').click();
      await expect(page.locator('#modal')).toHaveClass(/open/);
      await expect(page.locator('#food-plate-mode')).toHaveCount(0);
      await expect(page.locator('#food-grams')).toBeHidden();
      await expect(page.locator('#portion-field')).toBeHidden();
      await page.locator('[data-companion-toggle="' + BEEF + '"]').click();
      await page.locator('#food-components-list [data-component-grams="' + BEEF + '"]').fill('50');
      await expect(page.locator('#food-components-list [data-food-total]')).toContainText('385');
      await page.click('#food-save');
      await expect(page.locator('#modal')).not.toHaveClass(/open/);
      await expect.poll(() => page.evaluate(() => [state.foods[0].grams, state.foods[0].kcal])).toEqual([250, 385]);
      expect(await page.evaluate(() => state.foods[0].components.map((c) => [c.grams, c.kcal, c.plate]))).toEqual([[200, 260, true], [50, 125, true]]);
    });

    const topOf = async (page, sel) => (await page.locator(sel).first().boundingBox()).y;

    test('the meal picker shows date, meal, amounts, note, ingredients and the add button in order', async ({ page }) => {
      await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [plateDish(false)], foods: [], weights: [] });
      await page.evaluate(() => openMealPicker(state.products.find((p) => p.name === 'Lunch plate')));
      // The old plate switch is gone; the counting method is one choice under the meal.
      await expect(page.locator('#pick-plate-mode, #pick-plate-label')).toHaveCount(0);
      const order = ['#pick-dates', '#pick-meals', '#pick-method-field', '#pick-grams', '#pick-protein', '#pick-components-note', '#pick-components-title', '#pick-components-list [data-component-item]', '#pick-component-add', '#pick-add'];
      let prev = -1;
      for (const sel of order) {
        await expect(page.locator(sel).first()).toBeVisible();
        const y = await topOf(page, sel);
        expect(y, sel).toBeGreaterThan(prev);
        prev = y;
      }
    });

    test('a plate in the meal picker shows no amount fields, only its ingredients and total', async ({ page }) => {
      await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [plateDish(true)], foods: [], weights: [] });
      await page.evaluate(() => openMealPicker(state.products.find((p) => p.name === 'Lunch plate')));
      await expect(page.locator('#pick-grams')).toBeHidden();
      await expect(page.locator('#pick-kcal')).toBeHidden();
      await expect(page.locator('[data-pick-plate-total]')).toBeVisible();
      expect(await topOf(page, '#pick-meals')).toBeLessThan(await topOf(page, '#pick-components-note'));
    });

    test('there is no plate switch in the meal picker for a simple product', async ({ page }) => {
      await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [milk], foods: [], weights: [] });
      await page.evaluate(() => openMealPicker(state.products.find((p) => p.name === 'Milk')));
      await expect(page.locator('#pick-grams')).toBeVisible();
      await expect(page.locator('#pick-plate-mode, #pick-plate-label')).toHaveCount(0);
    });

    test('the meal entry editor shows meal, amounts, note, ingredients and save in order', async ({ page }) => {
      const today = new Date().toLocaleDateString('en-CA');
      await openApp(page, {
        prefs: { ...BASE_PREFS, lang: 'en' },
        products: [plateDish(false)],
        foods: [{
          id: 'food-recipe-1', name: 'Lunch plate', meal: 'lunch', grams: 300, kcal: 510, protein: 31, fat: 16, carbs: 56,
          date: today, createdAt: Date.now(),
          components: plateDish(false).components,
        }],
        weights: [],
      });
      await openView(page, 'diary');
      await page.locator('#diary-meals [data-edit-food]').click();
      await expect(page.locator('#modal')).toHaveClass(/open/);
      await expect(page.locator('#food-plate-mode')).toHaveCount(0);
      await expect(page.locator('#food-date').locator('xpath=..')).toBeHidden();
      const order = ['#food-meal-buttons', '#food-grams', '#food-protein', '#food-components-field .companion-portion-note', '#food-components-title', '#food-components-list [data-component-item]', '#food-component-add', '#food-save'];
      let prev = -1;
      for (const sel of order) {
        await expect(page.locator(sel).first()).toBeVisible();
        const y = await topOf(page, sel);
        expect(y, sel).toBeGreaterThan(prev);
        prev = y;
      }
    });

    test('clearing an ingredient amount while editing a meal entry keeps its calories and macros', async ({ page }) => {
      const today = new Date().toLocaleDateString('en-CA');
      await openApp(page, {
        prefs: { ...BASE_PREFS, lang: 'en' },
        products: [plateDish(true)],
        foods: [{
          id: 'food-plate-2', name: 'Lunch plate', meal: 'lunch', grams: 300, kcal: 510, protein: 31, fat: 16, carbs: 56,
          date: today, createdAt: Date.now(),
          components: plateDish(true).components,
        }],
        weights: [],
      });
      await openView(page, 'diary');
      await page.locator('#diary-meals [data-edit-food]').click();
      await expect(page.locator('#modal')).toHaveClass(/open/);
      await page.locator('[data-companion-toggle="' + RICE + '"]').click();
      const rice = page.locator('#food-components-list [data-component-grams="' + RICE + '"]');
      await rice.fill('');
      await rice.pressSequentially('150');
      await expect(page.locator('#food-components-list [data-food-total]')).toContainText('445');
      await page.click('#food-save');
      await expect(page.locator('#modal')).not.toHaveClass(/open/);
      expect(await page.evaluate(() => state.foods[0].components.map((c) => [c.grams, c.kcal, c.protein, c.fat, c.carbs]))).toEqual([[150, 195, 3.8, 0.8, 42], [100, 250, 26, 15, 0]]);
    });

    test('typing a plate ingredient amount digit by digit in the meal picker keeps small macros', async ({ page }) => {
      await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [plateDish(true)], foods: [], weights: [] });
      await page.evaluate(() => openMealPicker(state.products.find((p) => p.name === 'Lunch plate')));
      await page.locator('#pick-components-list [data-companion-toggle="' + RICE + '"]').click();
      const rice = page.locator('#pick-components-list [data-component-grams="' + RICE + '"]');
      await rice.fill('');
      await rice.pressSequentially('150');
      await page.click('#pick-add');
      await expect.poll(() => page.evaluate(() => state.foods.length)).toBe(1);
      expect(await page.evaluate(() => state.foods[0].components.map((c) => [c.grams, c.kcal, c.fat, c.carbs]))).toEqual([[150, 195, 0.8, 42], [100, 250, 15, 0]]);
    });

    test('typing an ingredient amount digit by digit in the composite editor keeps its nutrition', async ({ page }) => {
      await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [plateDish(false)], foods: [], weights: [] });
      await page.evaluate(() => openProductModal(state.products.find((p) => p.name === 'Lunch plate')));
      await page.locator('#composite-ingredients-list [data-ingredient-id="' + RICE + '"] [data-companion-toggle]').click();
      const rice = page.locator('#composite-ingredients-list [data-ingredient-grams="' + RICE + '"]');
      await rice.fill('');
      await rice.pressSequentially('150');
      await page.click('#food-save');
      await expect.poll(() => page.evaluate(() => state.products[0].components[0].grams)).toBe(150);
      expect(await page.evaluate(() => state.products[0].components.map((c) => [c.grams, c.kcal, c.protein, c.fat, c.carbs]))).toEqual([[150, 195, 3.8, 0.8, 42], [100, 250, 26, 15, 0]]);
    });

    test('the meal entry editor of a dish fits a 360px screen', async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 740 });
      const today = new Date().toLocaleDateString('en-CA');
      await openApp(page, {
        prefs: { ...BASE_PREFS, lang: 'uk' },
        products: [plateDish(false)],
        foods: [{ id: 'food-recipe-3', name: 'Lunch plate', meal: 'lunch', grams: 300, kcal: 510, protein: 31, fat: 16, carbs: 56, date: today, createdAt: Date.now(), components: plateDish(false).components }],
        weights: [],
      });
      await openView(page, 'diary');
      await page.locator('#diary-meals [data-edit-food]').click();
      await expect(page.locator('#modal')).toHaveClass(/open/);
      for (const sel of ['#food-meal-buttons', '#food-grams', '#food-components-field .companion-portion-note', '#food-component-add']) {
        const box = await page.locator(sel).first().boundingBox();
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(360);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    });

    test('the plate picker fits a 360px screen', async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 740 });
      await openApp(page, { prefs: { ...BASE_PREFS, lang: 'uk' }, products: [plateDish(true)], foods: [], weights: [] });
      await page.evaluate(() => openMealPicker(state.products.find((p) => p.name === 'Lunch plate')));
      await expect(page.locator('[data-pick-plate-total]')).toBeVisible();
      for (const sel of ['#pick-components-list [data-component-item]', '[data-pick-plate-total]', '#pick-components-note']) {
        const box = await page.locator(sel).first().boundingBox();
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(360);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    });
  });
});

test.describe('Smoke: saving an unchanged diary entry keeps its numbers', () => {
  const fixture = require('./fixtures/products-baseline.json');
  const products = fixture.products.map(({ kind, ...p }) => p);
  const fixtureEntry = (id) => fixture.entries.find((e) => e.id === id);
  const totals = (comps) => {
    const on = comps.filter((c) => c.enabled !== false);
    const sum = (k) => Math.round(on.reduce((s, c) => s + (+c[k] || 0), 0) * 10) / 10;
    return { grams: sum('grams'), kcal: Math.round(sum('kcal')), protein: sum('protein'), fat: sum('fat'), carbs: sum('carbs') };
  };
  const asFood = (id, name, comps, extra = {}) => ({
    id, name, meal: 'lunch', date: new Date().toLocaleDateString('en-CA'), createdAt: Date.now(),
    ...totals(comps), components: comps, ...extra,
  });
  const NUM_KEYS = ['grams', 'kcal', 'protein', 'fat', 'carbs'];
  const baseKey = (k) => 'base' + k[0].toUpperCase() + k.slice(1);
  // Enabled ingredients keep their eaten amounts; a disabled one keeps its full
  // reference amounts so it can be switched back on later.
  const componentSnapshot = (c) => c.enabled !== false
    ? [c.id, true, ...NUM_KEYS.map((k) => +c[k] || 0)]
    : [c.id, false, ...NUM_KEYS.map((k) => +(c[baseKey(k)] ?? c[k]) || 0)];
  const snapshot = (f, portions) => ({
    ...Object.fromEntries(NUM_KEYS.map((k) => [k, +f[k] || 0])),
    ...(portions ? { portions: +f.portions } : {}),
    components: (f.components || []).map(componentSnapshot),
  });

  const salad = products.find((p) => p.id === 'p-salad');
  const cases = [
    ['an add-on entry saved by the current version', () => asFood('aaaaaaa0-0000-4000-8000-000000000000', 'Bread with add-ons', fixtureEntry('e-bread-current').components, { portions: 2 })],
    ['an add-on entry saved before add-ons became absolute', () => asFood('aaaaaaa1-0000-4000-8000-000000000001', 'Bread with add-ons', fixtureEntry('e-bread-legacy').components, { portions: 2 })],
    ['a plate entry', () => asFood('aaaaaaa2-0000-4000-8000-000000000002', 'Lunch plate', fixtureEntry('e-plate').components)],
    ['a dish entry with ingredient snapshots', () => asFood('aaaaaaa3-0000-4000-8000-000000000003', 'Salad', [
      { id: 'i-cucumber', name: 'Cucumber', grams: 105.3, kcal: 15.8, protein: 0.8, fat: 0.1, carbs: 3.2, enabled: true, baseGrams: 300, baseKcal: 45, baseProtein: 2.4, baseFat: 0.3, baseCarbs: 9 },
      { id: 'i-tomato', name: 'Tomato', grams: 87.7, kcal: 17.5, protein: 0.9, fat: 0.2, carbs: 3.7, enabled: true, baseGrams: 250, baseKcal: 50, baseProtein: 2.5, baseFat: 0.5, baseCarbs: 10.5 },
      { id: 'i-oil', name: 'Oil', grams: 7, kcal: 63, protein: 0, fat: 7, carbs: 0, enabled: true, baseGrams: 20, baseKcal: 180, baseProtein: 0, baseFat: 20, baseCarbs: 0 },
      { id: 'i-cheese', name: 'Cheese', grams: 0, kcal: 0, protein: 0, fat: 0, carbs: 0, enabled: false, baseGrams: 50, baseKcal: 175, baseProtein: 12, baseFat: 13, baseCarbs: 1 },
    ], { grams: 200, kcal: 96, protein: 1.7, fat: 7.3, carbs: 6.8 })],
    ['an older dish entry without ingredient snapshots', () => asFood('aaaaaaa4-0000-4000-8000-000000000004', 'Salad', salad.components.map((c) => ({ ...c })))],
    ['a simple entry', () => ({ id: 'aaaaaaa5-0000-4000-8000-000000000005', name: 'Apple', meal: 'lunch', date: new Date().toLocaleDateString('en-CA'), createdAt: Date.now(), grams: 150, kcal: 78, protein: 0.5, fat: 0.3, carbs: 21 })],
  ];

  for (const [title, make] of cases) {
    test(`${title} is not recounted when saved without changes`, async ({ page }) => {
      const food = make();
      await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products, foods: [food], weights: [] });
      await openView(page, 'diary');
      await page.locator(`#diary-meals [data-edit-food="${food.id}"]`).click();
      await expect(page.locator('#modal')).toHaveClass(/open/);
      await page.click('#food-save');
      await expect(page.locator('#modal')).not.toHaveClass(/open/);
      const saved = await page.evaluate((id) => state.foods.find((f) => f.id === id), food.id);
      expect(snapshot(saved, food.portions)).toEqual(snapshot(food, food.portions));
    });
  }
});

test.describe('Smoke: product type icons and hints', () => {
  test('each product type has its own icon in My products and its hint explains it with an example', async ({ page }) => {
    const ing = (id, name, extra = {}) => ({ id, name, grams: 100, kcal: 100, protein: 5, fat: 2, carbs: 10, ...extra });
    const simple = { id: 'p-simple', name: 'Banana', grams: 100, kcal: 89, protein: 1.1, fat: 0.3, carbs: 22.8 };
    const dish = { id: 'p-dish', name: 'Borscht', grams: 200, kcal: 200, protein: 10, fat: 4, carbs: 20, components: [ing('c-1', 'Beet'), ing('c-2', 'Cabbage')] };
    const plate = { id: 'p-plate', name: 'Breakfast set', grams: 200, kcal: 200, protein: 10, fat: 4, carbs: 20, components: [ing('c-3', 'Egg', { plate: true }), ing('c-4', 'Bread', { plate: true })] };
    const addons = { id: COFFEE, name: 'Coffee', grams: 100, kcal: 2, protein: 0.3, fat: 0, carbs: 0, companions: [{ id: MILK, grams: 50 }] };
    const legacy = { id: 'p-legacy', name: 'Oatmeal with honey', grams: 200, kcal: 200, protein: 10, fat: 4, carbs: 20, components: [ing('c-5', 'Oats'), ing('c-6', 'Milk')], companions: [{ id: MILK, grams: 10 }] };
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [simple, dish, plate, addons, legacy, milk], foods: [], weights: [] });
    await page.setViewportSize({ width: 360, height: 800 });
    await openView(page, 'products');
    const item = (id) => page.locator(`#products-list .product-item[data-product-id="${id}"] .product-name`);
    await expect(item(simple.id).locator('.product-is-composite, .product-has-companions')).toHaveCount(0);
    await expect(item(dish.id).locator('.product-type-dish')).toHaveCount(1);
    await expect(item(plate.id).locator('.product-type-plate')).toHaveCount(1);
    await expect(item(plate.id).locator('.product-type-plate')).toHaveAttribute('title', 'Plate (My set)');
    await expect(item(addons.id).locator('.product-has-companions')).toHaveCount(1);
    await expect(item(addons.id).locator('.product-is-composite')).toHaveCount(0);
    // an older record with ingredients and add-ons is shown as a recipe dish
    await expect(item(legacy.id).locator('.product-type-dish')).toHaveCount(1);
    await expect(item(legacy.id).locator('.product-has-companions, .product-type-mixed')).toHaveCount(0);

    await page.click('#product-new');
    await expect(page.locator('#product-type-field .dd-opt[data-value="mixed"], #product-type option[value="mixed"]')).toHaveCount(0);
    const hints = { dish: 'borscht', addons: 'banana', plate: 'breakfast' };
    for (const [type, word] of Object.entries(hints)) {
      await chooseProductType(page, type);
      const hint = page.locator('#product-type-hint');
      await expect(hint).toContainText('Example');
      await expect(hint).toContainText(word, { ignoreCase: true });
      const box = await hint.boundingBox();
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(360);
    }
    await expect(page.locator('#product-type-field .dd-opt[data-value="plate"]')).toContainText('Plate (My set)');
  });

  test('with every ingredient or add-on unchecked a product is added as one simple product', async ({ page }) => {
    const beet = { id: 'u-beet', name: 'Beet', grams: 100, kcal: 40, protein: 1.5, fat: 0.1, carbs: 9 };
    const salad = { id: 'u-beet-salad', name: 'Beet salad', grams: 100, kcal: 200, protein: 2, fat: 18, carbs: 8, components: [
      { id: 'i-beet', name: 'Beet', grams: 60, kcal: 24, protein: 0.9, fat: 0.1, carbs: 5.4, enabled: true },
      { id: 'i-mayo', name: 'Mayonnaise', grams: 20, kcal: 126, protein: 0.2, fat: 13.6, carbs: 0.6, enabled: true },
      { id: 'i-sauce', name: 'Garlic sauce', grams: 20, kcal: 50, protein: 0.9, fat: 4.3, carbs: 2, enabled: true },
    ] };
    const lunch = { id: 'u-lunch', name: 'Lunch plate', grams: 300, kcal: 510, protein: 31, fat: 16, carbs: 56, components: [
      { id: 'i-rice', name: 'Rice', grams: 200, kcal: 260, protein: 5, fat: 1, carbs: 56, enabled: true, plate: true },
      { id: 'i-beef', name: 'Beef', grams: 100, kcal: 250, protein: 26, fat: 15, carbs: 0, enabled: true, plate: true },
    ] };
    const bread = { id: 'u-bread2', name: 'Bread', grams: 30, kcal: 75, protein: 2.5, fat: 1, carbs: 14, companions: [{ id: 'u-beet', grams: 50, on: true }] };
    await page.setViewportSize({ width: 360, height: 760 });
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [beet, salad, lunch, bread], foods: [], weights: [] });
    const products = () => page.evaluate(() => JSON.stringify(state.products));
    const before = await products();
    const last = () => page.evaluate(() => { const f = state.foods[state.foods.length - 1]; return { g: f.grams, k: f.kcal, c: (f.components || []).length }; });
    const toggle = (id) => page.locator(`#pick-components-list [data-component-toggle="${id}"]`);

    // Recipe dish: unchecking every ingredient counts the saved dish as one product.
    await page.evaluate(() => openMealPicker(state.products.find((p) => p.name === 'Beet salad')));
    await expect(page.locator('#pick-portions-field')).toBeHidden();
    for (const id of ['i-beet', 'i-mayo', 'i-sauce']) await toggle(id).uncheck();
    await expect(page.locator('#pick-components-note')).toContainText('one simple product');
    await expect(page.locator('#pick-portions-field')).toBeVisible();
    await expect(page.locator('#pick-grams')).toHaveValue('100');
    await expect(page.locator('#pick-kcal')).toHaveValue('200');
    // Checking one again brings the recipe counting back.
    await toggle('i-beet').check();
    await expect(page.locator('#pick-portions-field')).toBeHidden();
    await expect(page.locator('#pick-components-note')).not.toContainText('one simple product');
    await toggle('i-beet').uncheck();
    await page.fill('#pick-grams', '50');
    await expect(page.locator('#pick-kcal')).toHaveValue('100');
    await page.click('#pick-add');
    await expect.poll(() => page.evaluate(() => state.foods.length)).toBe(1);
    expect(await last()).toEqual({ g: 50, k: 100, c: 0 });

    // Plate: the same, with the grams and portions fields back.
    await page.evaluate(() => openMealPicker(state.products.find((p) => p.name === 'Lunch plate')));
    await expect(page.locator('#pick-meal-pane')).toHaveClass(/is-plate-entry/);
    await toggle('i-rice').uncheck();
    await toggle('i-beef').uncheck();
    await expect(page.locator('#pick-meal-pane')).not.toHaveClass(/is-plate-entry/);
    await expect(page.locator('#pick-grams')).toBeVisible();
    await expect(page.locator('#pick-grams')).toHaveValue('300');
    await expect(page.locator('#pick-kcal')).toHaveValue('510');
    await page.click('#pick-add');
    await expect.poll(() => page.evaluate(() => state.foods.length)).toBe(2);
    expect(await last()).toEqual({ g: 300, k: 510, c: 0 });

    // Add-ons: with every add-on unchecked only the main product is added.
    await page.evaluate(() => openMealPicker(state.products.find((p) => p.name === 'Bread')));
    await page.locator('#pick-companions-list input[data-companion-on="u-beet"]').uncheck();
    await page.click('#pick-add');
    await expect.poll(() => page.evaluate(() => state.foods.length)).toBe(3);
    expect(await last()).toEqual({ g: 30, k: 75, c: 0 });

    expect(await products()).toBe(before);
  });

  test('a dish is added to a meal as its saved type by default, or counted another way', async ({ page }) => {
    const beet = { id: 'u-beet', name: 'Beet', grams: 100, kcal: 40, protein: 1.5, fat: 0.1, carbs: 9 };
    const salad = { id: 'u-beet-salad', name: 'Beet salad', grams: 100, kcal: 200, protein: 2, fat: 18, carbs: 8, components: [
      { id: 'i-beet', name: 'Beet', grams: 60, kcal: 24, protein: 0.9, fat: 0.1, carbs: 5.4, enabled: true },
      { id: 'i-mayo', name: 'Mayonnaise', grams: 20, kcal: 126, protein: 0.2, fat: 13.6, carbs: 0.6, enabled: true },
      { id: 'i-sauce', name: 'Garlic sauce', grams: 20, kcal: 50, protein: 0.9, fat: 4.3, carbs: 2, enabled: true },
    ] };
    const bread = { id: 'u-bread2', name: 'Bread', grams: 30, kcal: 75, protein: 2.5, fat: 1, carbs: 14, companions: [{ id: 'u-beet', grams: 50, on: true }] };
    await page.setViewportSize({ width: 360, height: 760 });
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [beet, salad, bread], foods: [], weights: [] });
    const method = page.locator('#pick-method');
    const products = () => page.evaluate(() => JSON.stringify(state.products));
    const before = await products();

    await page.evaluate(() => openMealPicker(state.products.find((p) => p.name === 'Beet'))); 
    await expect(page.locator('#pick-method-field')).toBeHidden();
    await page.click('#pick-close');

    await page.evaluate(() => openMealPicker(state.products.find((p) => p.name === 'Beet salad')));
    await expect(page.locator('#pick-method-field')).toBeVisible();
    await expect(method).toHaveValue('dish');
    const opts = page.locator('#pick-method-field .dd-opt');
    await expect(opts).toHaveCount(3);
    await page.locator('#pick-method-field .dd-btn').click();
    await page.locator('#pick-method-field .dd-opt[data-value="plate"]').click();
    await expect(method).toHaveValue('plate');
    await expect(page.locator('#pick-grams')).toHaveValue('100');
    await expect(page.locator('#pick-kcal')).toHaveValue('200');
    await page.locator('#pick-components-list [data-component-toggle="i-mayo"]').uncheck();
    await expect(page.locator('#pick-kcal')).toHaveValue('74');
    await page.click('#pick-add');
    await expect.poll(() => page.evaluate(() => state.foods.length)).toBe(1);
    expect(await page.evaluate(() => ({ g: state.foods[0].grams, k: state.foods[0].kcal }))).toEqual({ g: 80, k: 74 });

    // As add-ons: the first ingredient is the main product, the others are add-ons.
    await page.evaluate(() => openMealPicker(state.products.find((p) => p.name === 'Beet salad')));
    await expect(method).toHaveValue('dish');
    await page.locator('#pick-method-field .dd-btn').click();
    await page.locator('#pick-method-field .dd-opt[data-value="addons"]').click();
    await expect(page.locator('#pick-companions-list .companion-row')).toHaveCount(2);
    await expect(page.locator('#pick-grams')).toHaveValue('60');
    await page.click('#pick-add');
    await expect.poll(() => page.evaluate(() => state.foods.length)).toBe(2);
    expect(await page.evaluate(() => ({ g: state.foods[1].grams, k: state.foods[1].kcal }))).toEqual({ g: 100, k: 200 });

    // An add-on product opens as add-ons and can be counted as a recipe.
    await page.evaluate(() => openMealPicker(state.products.find((p) => p.name === 'Bread')));
    await expect(method).toHaveValue('addons');
    await page.locator('#pick-method-field .dd-btn').click();
    await page.locator('#pick-method-field .dd-opt[data-value="dish"]').click();
    await expect(page.locator('#pick-components-list [data-component-toggle]')).toHaveCount(2);
    await expect(page.locator('#pick-portions-field')).toBeHidden();
    await expect(page.locator('#pick-grams')).toHaveValue('80');
    await expect(page.locator('#pick-kcal')).toHaveValue('95');
    const box = await page.locator('#pick-modal .modal').boundingBox();
    expect(box.x + box.width).toBeLessThanOrEqual(360);
    await page.click('#pick-add');
    await expect.poll(() => page.evaluate(() => state.foods.length)).toBe(3);
    expect(await page.evaluate(() => state.foods[2].components.map((c) => c.name))).toEqual(['Bread', 'Beet']);

    // The saved products never change.
    expect(await products()).toBe(before);
  });
});

test.describe('Smoke: ingredient totals in the product editor', () => {
  const salad = { id: 'salad-editor', name: 'Salad', grams: 200, kcal: 0, protein: 0, fat: 0, carbs: 0, components: [
    { id: 'i-cucumber', name: 'Cucumber', grams: 300, kcal: 45, protein: 2.4, fat: 0.3, carbs: 9, enabled: true },
    { id: 'i-tomato', name: 'Tomato', grams: 250, kcal: 50, protein: 2.5, fat: 0.5, carbs: 10.5, enabled: true },
    { id: 'i-oil', name: 'Oil', grams: 20, kcal: 180, protein: 0, fat: 20, carbs: 0, enabled: true },
    { id: 'i-cheese', name: 'Cheese', grams: 50, kcal: 175, protein: 12, fat: 13, carbs: 1, enabled: false },
  ] };

  test('a recipe dish shows its totals per 100 g and a plate the totals of the entered grams', async ({ page }) => {
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [salad], foods: [], weights: [] });
    await page.setViewportSize({ width: 360, height: 760 });
    await page.evaluate(() => openProductModal(state.products[0]));
    const summary = page.locator('#composite-summary .companion-summary');
    await expect(summary).toHaveAttribute('data-composite-summary', 'per100');
    await expect(summary).toContainText('Total from ingredients per 100 g:');
    await expect(summary).toContainText('48 kcal');
    await expect(summary).toContainText('100 g · P 0.9 · F 3.6 · C 3.4 g');

    await chooseProductType(page, 'plate');
    await page.locator('#confirm-modal.open #confirm-ok').click();
    await expect(summary).toHaveAttribute('data-composite-summary', 'plate');
    await expect(summary).toContainText('Total from ingredients:');
    await expect(summary).toContainText('275 kcal');
    await expect(summary).toContainText('570 g · P 4.9 · F 20.8 · C 19.5 g');
    const box = await summary.boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(360);
  });

  test('ingredient totals follow the interface language', async ({ page }) => {
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'uk' }, products: [salad], foods: [], weights: [] });
    await page.evaluate(() => openProductModal(state.products[0]));
    await expect(page.locator('#composite-summary')).toContainText('Разом зі складових на 100 г:');
  });
  test('only the product\'s own ingredient has an edit button that opens the ingredient editor', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    const YOG = '77777777-7777-4777-8777-777777777777';
    const yogurt = { id: YOG, name: 'Yogurt', grams: 100, kcal: 60, protein: 4, fat: 2, carbs: 6 };
    const curd = { id: 'own-curd', name: 'Curd', grams: 250, kcal: 210, protein: 22, fat: 7, carbs: 12, components: [
      { id: 'own-part', name: 'Curd test', grams: 150, kcal: 150, protein: 18, fat: 5, carbs: 6, plate: true },
      { id: YOG, name: 'Yogurt', grams: 100, kcal: 60, protein: 4, fat: 2, carbs: 6, plate: true },
    ] };
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [curd, yogurt], foods: [], weights: [] });
    await page.evaluate(() => openProductModal(state.products.find((p) => p.id === 'own-curd')));
    const own = page.locator('#composite-ingredients-list [data-ingredient-id="own-part"]');
    const yog = page.locator(`#composite-ingredients-list [data-ingredient-id="${YOG}"]`);
    await own.locator('[data-companion-toggle]').click();
    await yog.locator('[data-companion-toggle]').click();
    await expect(yog.locator('[data-composite-ingredient-edit]')).toHaveCount(0);
    const edit = own.locator('[data-composite-ingredient-edit="own-part"]');
    await expect(edit).toBeVisible();
    const [editBox, removeBox, cardBox] = await Promise.all([
      edit.boundingBox(),
      own.locator('[data-composite-ingredient-remove]').boundingBox(),
      own.boundingBox(),
    ]);
    expect(editBox.x + editBox.width).toBeLessThanOrEqual(removeBox.x + 0.5);
    expect(Math.abs(editBox.y - removeBox.y)).toBeLessThanOrEqual(1);
    expect(editBox.x).toBeGreaterThanOrEqual(cardBox.x);
    expect(removeBox.x + removeBox.width).toBeLessThanOrEqual(cardBox.x + cardBox.width + 0.5);
    await edit.click();
    await expect(page.locator('#modal-title')).toHaveText('Edit ingredient');
    await expect(page.locator('#food-name')).toHaveValue('Curd test');
    await page.fill('#food-name', 'Curd');
    await page.fill('#food-kcal', '180');
    await page.click('#food-save');
    await expect(page.locator('#modal-title')).not.toHaveText('Edit ingredient');
    await expect(own).toContainText('Curd');
    await expect(own.locator('[data-ingredient-macros]')).toContainText('180');
    await page.click('#food-save');
    await expect(page.locator('#modal')).not.toHaveClass(/open/);
    await expect.poll(() => page.evaluate(() => {
      const p = state.products.find((x) => x.id === 'own-curd');
      return [p.components[0].name, p.components[0].kcal, p.components[0].plate, p.kcal, p.components.length];
    })).toEqual(['Curd', 180, true, 240, 2]);
  });

  test('the product\'s own ingredient follows the product name when it is renamed', async ({ page }) => {
    const YOG = '77777777-7777-4777-8777-777777777777';
    const yogurt = { id: YOG, name: 'Yogurt', grams: 100, kcal: 60, protein: 4, fat: 2, carbs: 6 };
    const curd = { id: 'own-curd', name: 'Curd test', grams: 250, kcal: 210, protein: 22, fat: 7, carbs: 12, components: [
      { id: 'own-part', name: 'Curd test', grams: 150, kcal: 150, protein: 18, fat: 5, carbs: 6, plate: true },
      { id: YOG, name: 'Yogurt', grams: 100, kcal: 60, protein: 4, fat: 2, carbs: 6, plate: true },
    ] };
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [curd, yogurt], foods: [], weights: [] });
    await page.evaluate(() => openProductModal(state.products.find((p) => p.id === 'own-curd')));
    await page.fill('#food-name', 'Curd');
    await page.click('#food-save');
    await expect(page.locator('#modal')).not.toHaveClass(/open/);
    await expect.poll(() => page.evaluate(() => state.products.find((x) => x.id === 'own-curd').components.map((c) => c.name)))
      .toEqual(['Curd', 'Yogurt']);
  });

  test('editing a saved product updates the recipes and plates that use it, but not meal entries', async ({ page }) => {
    const YOG = '77777777-7777-4777-8777-777777777777';
    const yogurt = { id: YOG, name: 'Yogurt', grams: 100, kcal: 60, protein: 4, fat: 2, carbs: 6 };
    const soup = { id: 'p-soup', name: 'Soup', grams: 100, kcal: 60, protein: 4, fat: 2, carbs: 6, components: [
      { id: 'c-yog', name: 'yogurt', grams: 200, kcal: 120, protein: 8, fat: 4, carbs: 12 },
    ] };
    const plate = { id: 'p-plate', name: 'Plate', grams: 150, kcal: 90, protein: 6, fat: 3, carbs: 9, components: [
      { id: YOG, name: 'Yogurt', grams: 50, kcal: 30, protein: 2, fat: 1, carbs: 3, plate: true },
      { id: 'p-soup', name: 'Soup', grams: 100, kcal: 60, protein: 4, fat: 2, carbs: 6, plate: true },
    ] };
    const other = { id: 'p-other', name: 'Other', grams: 100, kcal: 50, protein: 1, fat: 1, carbs: 1, components: [
      { id: 'c-x', name: 'Apple', grams: 100, kcal: 50, protein: 1, fat: 1, carbs: 1 },
    ] };
    const food = { id: 'f-1', date: new Date().toISOString().slice(0, 10), meal: 'breakfast', name: 'Plate', grams: 150, kcal: 90, protein: 6, fat: 3, carbs: 9,
      components: [{ id: YOG, name: 'Yogurt', grams: 50, kcal: 30, protein: 2, fat: 1, carbs: 3, plate: true }] };
    await openApp(page, { prefs: { ...BASE_PREFS, lang: 'en' }, products: [yogurt, soup, plate, other], foods: [food], weights: [] });
    await page.evaluate(() => openProductModal(state.products.find((p) => p.name === 'Yogurt')));
    await page.fill('#food-name', 'Greek yogurt');
    await page.uncheck('#food-auto');
    await page.fill('#food-kcal', '80');
    await page.click('#food-save');
    await expect(page.locator('#modal')).not.toHaveClass(/open/);
    await expect.poll(() => page.evaluate(() => {
      const by = (id) => state.products.find((x) => x.id === id);
      const s = by('p-soup'), pl = by('p-plate');
      return [s.components[0].name, s.components[0].kcal, s.kcal, pl.components[0].name, pl.components[0].kcal, pl.components[1].kcal, pl.kcal];
    })).toEqual(['Greek yogurt', 160, 80, 'Greek yogurt', 40, 80, 120]);
    expect(await page.evaluate(() => [state.products.find((x) => x.id === 'p-other').components[0].kcal, state.foods[0].kcal, state.foods[0].components[0].kcal, state.foods[0].components[0].name]))
      .toEqual([50, 90, 30, 'Yogurt']);
    const stored = await readStore(page);
    expect(stored.products.find((x) => x.id === 'p-plate').kcal).toBe(120);
  });
});
