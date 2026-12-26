const { test, expect, BASE_PREFS, openApp, openView } = require('./smoke.helpers');

const store = (lang) => ({ prefs: { ...BASE_PREFS, lang }, foods: [], weights: [] });

test('guide button sits left of the bell and opens the guide on every page', async ({ page }) => {
  await openApp(page, store('uk'));
  const guide = await page.locator('#guide-btn').boundingBox();
  const bell = await page.locator('#notif-bell').boundingBox();
  expect(guide.x + guide.width).toBeLessThanOrEqual(bell.x);
  for (const view of ['home', 'diary', 'products', 'stats', 'settings']) {
    await openView(page, view);
    await page.click('#guide-btn');
    await expect(page.locator('#guide-modal')).toHaveClass(/open/);
    await expect(page.locator('#guide-body .guide-card').first()).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#guide-modal')).not.toHaveClass(/open/);
  }
});

test('guide search finds app labels and opens the highlighted section', async ({ page }) => {
  await openApp(page, store('uk'));
  await page.click('#guide-btn');
  await page.fill('#guide-search', 'Зберегти власні цілі');
  const card = page.locator('#guide-body [data-guide-open="goals"]');
  await expect(card).toBeVisible();
  await card.click();
  await expect(page.locator('#guide-body .guide-article h3')).toHaveText('Добові цілі й темп схуднення');
  await expect(page.locator('#guide-body .guide-article mark').first()).toBeVisible();
  await page.click('#guide-back');
  await expect(page.locator('#guide-body [data-guide-open="goals"]')).toBeVisible();
  await page.fill('#guide-search', 'Save custom goals');
  await expect(page.locator('#guide-body [data-guide-open="goals"]')).toBeVisible();
  await page.fill('#guide-search', 'zzqqxx');
  await expect(page.locator('#guide-body .guide-empty')).toContainText('zzqqxx');
});

test('guide links, screenshots and English texts work', async ({ page }) => {
  await openApp(page, store('en'));
  await page.click('#guide-btn');
  await page.locator('#guide-body [data-guide-open="navigation"]').click();
  await expect(page.locator('#guide-body .guide-article h3')).toHaveText('Navigation: menu, top buttons, scroll-to-top arrow');
  const img = page.locator('#guide-body .guide-shot img').first();
  await expect(img).toHaveAttribute('src', './assets/guide/en/home.jpg');
  await expect.poll(() => img.evaluate((el) => el.complete && el.naturalWidth)).toBeGreaterThan(0);
  await page.locator('#guide-body [data-guide-link="notifications"]').first().click();
  await expect(page.locator('#guide-body .guide-article h3')).toHaveText('Notifications');
  await page.click('#guide-close');
  await expect(page.locator('#guide-modal')).not.toHaveClass(/open/);
});

test('guide fits a 360 px screen', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openApp(page, store('uk'));
  await expect(page.locator('#guide-btn')).toBeVisible();
  await page.click('#guide-btn');
  await page.locator('#guide-body [data-guide-open="product-addons"]').click();
  const overflow = await page.locator('#guide-modal .modal').evaluate((el) => el.scrollWidth - el.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  const box = await page.locator('#guide-modal .modal').boundingBox();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(360);
});
