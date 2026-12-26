#!/usr/bin/env node
/**
 * Regression test for components/ui/Dialog.tsx, exercised through the payment
 * dialog on the pricing page. Also checks that a first visit is never covered
 * by a language popup, and that the header button switches language instead.
 *
 * Needs a database with at least one active subscription plan.
 *
 *   npx next build && npx next start -p 3000
 *   BASE_URL=http://localhost:3000 npm run test:e2e:dialog
 *
 * PLAYWRIGHT_CHANNEL=chrome uses an installed Chrome instead of bundled Chromium.
 */
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const BASE_URL = (process.env.BASE_URL || 'http://localhost:3000').replace(/\/$/, '');
const SIZES = [
  [320, 568],
  [375, 667],
  [390, 844],
  [430, 932],
];

let failures = 0;
async function check(name, fn) {
  try {
    await fn();
    console.log(`ok - ${name}`);
  } catch (error) {
    failures++;
    console.log(`not ok - ${name}\n  ${String(error.message || error).split('\n').join('\n  ')}`);
  }
}

const browser = await chromium.launch(
  process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {}
);

for (const [width, height] of SIZES) {
  // Fresh context = first visit, with no language cookies.
  const context = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  await page.goto(`${BASE_URL}/en/pricing`, { waitUntil: 'load' });
  const dialog = page.getByRole('dialog', { name: 'Complete Payment' });
  const subscribe = page.getByRole('button', { name: 'Subscribe' }).first();

  await check(`${width}px: first visit is not covered by a popup`, async () => {
    await page.getByRole('button', { name: 'Switch to French' }).waitFor();
    assert.equal(await page.getByRole('dialog').count(), 0);
    assert.equal(await page.evaluate(() => document.body.style.overflow), '');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width, 'page scrolls sideways');
  });

  await check(`${width}px: dialog is accessible, on top, and locks page scroll`, async () => {
    await subscribe.click();
    await dialog.waitFor({ state: 'visible' });
    assert.equal(await dialog.getAttribute('aria-modal'), 'true');
    assert.equal(await dialog.evaluate((el) => el.closest('.fixed').parentElement === document.body), true, 'portalled to body');
    await page.waitForFunction(() => document.querySelector('[role="dialog"][aria-labelledby]').contains(document.activeElement));
    assert.equal(await page.evaluate(() => document.body.style.overflow), 'hidden');
  });

  await check(`${width}px: Tab and Shift+Tab stay inside the dialog`, async () => {
    for (const key of ['Tab', 'Tab', 'Tab', 'Shift+Tab', 'Shift+Tab', 'Shift+Tab', 'Shift+Tab']) {
      await page.keyboard.press(key);
      const inside = await dialog.evaluate((el) => el.contains(document.activeElement));
      assert.ok(inside, `focus left the dialog after ${key}`);
    }
  });

  await check(`${width}px: Escape closes it and unlocks scroll`, async () => {
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'detached' });
    await page.waitForFunction(() => document.body.style.overflow === '');
  });

  await check(`${width}px: header button switches to French and is remembered`, async () => {
    await page.getByRole('button', { name: 'Switch to French' }).click();
    await page.waitForURL(/\/fr\/pricing/);
    await page.getByText('Premium mensuel', { exact: true }).waitFor();
    // The cookie can land just after the French page has rendered.
    let remembered = false;
    for (let attempt = 0; attempt < 30 && !remembered; attempt++) {
      const cookies = await context.cookies();
      remembered = cookies.some((c) => c.name === 'lang' && c.value === 'fr');
      if (!remembered) await page.waitForTimeout(100);
    }
    assert.ok(remembered, 'language not remembered');
    await page.goto(`${BASE_URL}/pricing`, { waitUntil: 'load' });
    assert.match(page.url(), /\/fr\/pricing/);
  });

  await context.close();
}

await browser.close();
if (failures > 0) {
  console.log(`\n${failures} check(s) failed.`);
  process.exit(1);
}
console.log('\nAll dialog checks passed.');
