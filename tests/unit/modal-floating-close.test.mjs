import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'css/main.css'), 'utf8');

const targetModals = [
  'onboarding-modal',
  'analysis-modal',
  'notif-modal',
  'product-history-modal',
  'weight-goal-modal',
  'app-users-modal',
  'info-modal',
  'modal',
  'product-type-modal',
  'composite-modal',
  'products-legend-modal',
  'product-note-modal',
  'author-support-modal',
  'faq-modal',
  'calc-search-modal',
  'product-import-modal',
  'pick-modal',
  'ask-product-action-modal',
  'share-modal',
  'inbox-modal',
  'meal-plan-modal',
  'meal-drafts-modal',
  'achievements-modal',
  'weight-history-modal',
  'bot-service-modal',
  'release-history-modal'
];

test('every scrollable dialog with a close button has a floating top container with modal-close', () => {
  for (const mid of targetModals) {
    const modalMatch = html.match(new RegExp(`<div[^>]*id="${mid}"[\\s\\S]*?<div class="modal([^"]*)"[^>]*>([\\s\\S]*?)<div class="modal-head"`, 'i'));
    if (mid === 'faq-modal') {
      const faqTopMatch = html.match(/id="faq-modal"[\s\S]*?<div class="faq-top">[\s\S]*?<button[^>]*class="[^"]*modal-close[^"]*"[\s\S]*?id="faq-close"/);
      assert.ok(faqTopMatch, 'faq-modal must contain .faq-top with #faq-close');
      continue;
    }

    assert.ok(modalMatch, `Modal #${mid} must have a modal-top container preceding modal-head`);
    const betweenModalAndHead = modalMatch[2];
    assert.match(betweenModalAndHead, /<div class="modal-top">[\s\S]*?<button[^>]*class="[^"]*modal-close/i,
      `Modal #${mid} must contain .modal-top with .modal-close button before modal-head`);
  }
});

test('css rules configure sticky floating close button with pointer events and spacing', () => {
  assert.match(css, /\.modal-top,\s*\.faq-top\s*\{[^}]*position:\s*sticky;/i, 'modal-top and faq-top must be sticky');
  assert.match(css, /\.modal-top,\s*\.faq-top\s*\{[^}]*top:\s*0;/i, 'modal-top and faq-top must be top: 0');
  assert.match(css, /\.modal-top,\s*\.faq-top\s*\{[^}]*z-index:\s*3;/i, 'modal-top and faq-top must have z-index: 3');
  assert.match(css, /\.modal-top,\s*\.faq-top\s*\{[^}]*height:\s*0;/i, 'modal-top and faq-top must have height: 0');
  assert.match(css, /\.modal-top,\s*\.faq-top\s*\{[^}]*pointer-events:\s*none;/i, 'modal-top must have pointer-events: none to avoid blocking clicks');
  assert.match(css, /\.modal-top \.modal-close,\s*\.faq-top \.modal-close\s*\{[^}]*pointer-events:\s*auto;/i, 'modal-close must have pointer-events: auto');
  assert.match(css, /\.modal-top \.modal-close,\s*\.faq-top \.modal-close\s*\{[^}]*background:\s*#fff;/i, 'modal-close must have white background');
  assert.match(css, /\.modal-top \+ \.modal-head\s*\{[^}]*padding-right:\s*72px;/i, 'modal-top + modal-head must have padding-right to clear close button');
});

test('dialogs do not have duplicate close buttons at the bottom and allow whole modal scrolling', () => {
  // Ensure no duplicate close button in release history modal markup
  const releaseModal = html.match(/id="release-history-modal"[\s\S]*?(?=<script)/i)?.[0] || '';
  assert.equal(releaseModal.includes('data-close-release-history'), false, 'release-history-modal must not have duplicate bottom close button');

  // Ensure no duplicate close button at the bottom of weight history
  assert.equal(html.includes('id="weight-history-done"'), false, 'weight-history-modal must not have #weight-history-done duplicate bottom close button');

  // Ensure no duplicate close button at the bottom of meal drafts
  const mealDraftsModal = html.match(/id="meal-drafts-modal"[\s\S]*?(?=<div[^>]*class="modal-back)/i)?.[0] || '';
  const mealDraftsCloseCount = (mealDraftsModal.match(/data-close-meal-drafts/g) || []).length;
  assert.equal(mealDraftsCloseCount, 1, 'meal-drafts-modal must have only 1 close button in modal-top');

  // Ensure no duplicate close button at the bottom of inbox modal
  const inboxModal = html.match(/id="inbox-modal"[\s\S]*?(?=<div[^>]*class="modal-back)/i)?.[0] || '';
  const inboxCloseCount = (inboxModal.match(/data-close-inbox/g) || []).length;
  assert.equal(inboxCloseCount, 1, 'inbox-modal must have only 1 close button in modal-top');

  // Ensure no duplicate close button in meal plan result
  const mealPlanResult = html.match(/id="meal-plan-result"[\s\S]*?(?=<div[^>]*class="modal-back)/i)?.[0] || '';
  assert.equal(mealPlanResult.includes('data-close-meal-plan'), false, 'meal-plan-result must not have duplicate bottom close button');

  // Ensure lists do not restrict scrolling with inner overflow
  assert.doesNotMatch(html, /id="weight-history-modal-list"[^>]*overflow-y:\s*auto/i, 'weight-history-modal-list must not have inner overflow-y: auto');
  assert.doesNotMatch(html, /id="achievements-list"[^>]*overflow-y:\s*auto/i, 'achievements-list must not have inner overflow-y: auto');
  assert.doesNotMatch(html, /id="composite-ingredients-list"[^>]*overflow-y:\s*auto/i, 'composite-ingredients-list must not have inner overflow-y: auto');
});

test('shared products inbox stays open after accepting products and shows completion message', () => {
  // Ensure resolveShareOnce does not close inbox on acceptance
  const resolveShareMatch = html.match(/async\s+function\s+resolveShareOnce[\s\S]*?(?=const\s+FRIEND_INVITE_PARAM)/)?.[0] || '';
  assert.ok(resolveShareMatch.length > 0, 'resolveShareOnce block found');
  assert.equal(resolveShareMatch.includes('closeInbox()'), false,
    'resolveShareOnce must not automatically call closeInbox() on product acceptance');

  // Ensure inboxSessionAccepted is tracked and incremented
  assert.match(html, /inboxSessionAccepted\+\+/,
    'resolveShareOnce must increment inboxSessionAccepted');

  // Ensure renderInbox checks inboxSessionAccepted and displays completion message
  assert.match(html, /inboxSessionAccepted\s*>\s*0[\s\S]*?inboxAllSavedTitle/,
    'renderInbox must show inboxAllSavedTitle when inboxSessionAccepted > 0 and inbox is empty');

  // Ensure openInbox and closeInbox reset the counter
  assert.match(html, /function\s+openInbox\(\)[\s\S]*?inboxSessionAccepted\s*=\s*0/,
    'openInbox must reset inboxSessionAccepted');
  assert.match(html, /function\s+closeInbox\(\)[\s\S]*?inboxSessionAccepted\s*=\s*0/,
    'closeInbox must reset inboxSessionAccepted');

  // Ensure CSS defines .inbox-all-saved styling
  assert.match(css, /\.inbox-all-saved\s*\{[^}]*text-align:\s*center;/i,
    'css must define .inbox-all-saved layout');
});

test("nutrition info buttons exist on Home and Diary and wire to openNutritionInfo", () => {
  // Check Home page cards for kcal, protein, fat, carbs
  for (const k of ["kcal", "protein", "fat", "carbs"]) {
    assert.match(
      html,
      new RegExp(`data-nutrition-key="${k}"[\\s\\S]*?data-nutrition-info="${k}"`),
      `Home card for ${k} must have info button`
    );
  }

  // Check diarySummary creates data-nutrition-info button
  assert.match(
    html,
    /diarySummary[\s\S]*?data-nutrition-info="\${k}"/,
    "diarySummary must include data-nutrition-info button for diary cards"
  );

  // Check openNutritionInfo function exists and maps keys
  assert.match(
    html,
    /function\s+openNutritionInfo\(k\)[\s\S]*?nutritionKcalTitle[\s\S]*?nutritionProteinTitle[\s\S]*?nutritionFatTitle[\s\S]*?nutritionCarbsTitle/,
    "openNutritionInfo must map nutrient keys to titles and descriptions"
  );

  // Check click delegation on diary and home
  assert.match(
    html,
    /openNutritionInfo\(nb\.dataset\.nutritionInfo\)/,
    "click handlers must invoke openNutritionInfo"
  );

  // Check CSS spacing for small label
  assert.match(
    css,
    /\.metric\s*>\s*small\s*\{[^}]*padding-right:\s*28px;/,
    "css must give .metric > small right padding so label never overlaps info button"
  );
});
