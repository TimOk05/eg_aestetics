import { expect, test } from '@playwright/test';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const axe = require.resolve('axe-core/axe.min.js');
const fresha = new URL('https://www.fresha.com/a/eg-aesthetics-coventry-164holbrook-lane-cu0nqywo/booking?menu=true&entryPoint=all_offer_book_individual_appointment&allOffer=true');

for (const width of [320, 375, 390, 768, 1440]) {
  test(`complete, accessible page at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const issues = [];
    page.on('pageerror', error => issues.push(error.message));
    page.on('requestfailed', request => issues.push(request.url()));
    page.on('response', response => { if (response.status() >= 400) issues.push(response.url()); });
    await page.goto('./');
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([...document.images].map(image => {
        image.loading = 'eager';
        return image.decode();
      }));
    });
    await expect(page.locator('h1')).toContainText('a new light.');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await expect(page.getByRole('button', { name: 'Replay the light animation' })).toBeHidden();
    await page.addScriptTag({ path: axe });
    const results = await page.evaluate(() => window.axe.run({
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa'] }
    }));
    expect(results.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(node => node.target) }))).toEqual([]);
    expect(issues).toEqual([]);
  });
}

test('mobile menu supports Escape and returns focus', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('./');
  const menu = page.getByRole('button', { name: 'Menu' });
  const navigation = page.getByRole('navigation', { name: 'Main' });
  await expect(navigation).toBeHidden();
  await menu.click();
  await expect(menu).toHaveAttribute('aria-expanded', 'true');
  await navigation.getByRole('link', { name: 'Treatments' }).focus();
  await page.keyboard.press('Escape');
  await expect(menu).toBeFocused();
  await expect(navigation).toBeHidden();
  await menu.click();
  await navigation.getByRole('link', { name: 'Meet Eleonora' }).click();
  await expect(page).toHaveURL(/#eleonora$/);
  await expect(page.locator('#eleonora')).toBeFocused();
  await expect(navigation).toBeHidden();
});

test('select a treatment by keyboard, open Fresha and return to the selection', async ({ page, context }) => {
  await context.route(url => url.href === fresha.href, route => route.fulfill({ body: 'Fresha preview for browser testing' }));
  await page.goto('./');
  await page.getByRole('link', { name: 'Explore treatments' }).click();
  await expect(page).toHaveURL(/#treatments$/);
  const treatment = page.locator('summary').filter({ hasText: 'EXO-GLOW Facial' });
  await treatment.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('details[open]')).toHaveCount(1);
  await expect(treatment.locator('..')).toHaveAttribute('open', '');
  const popupPromise = page.waitForEvent('popup');
  await page.getByRole('link', { name: 'Find EXO-GLOW Facial on Fresha' }).click();
  const popup = await popupPromise;
  await expect(popup).toHaveURL(fresha.href);
  await popup.close();
  await expect(treatment.locator('..')).toHaveAttribute('open', '');
  await expect(page.getByRole('link', { name: 'Find Eleonora on Instagram' })).toHaveAttribute('href', 'https://www.instagram.com/eg_aestetics/');
  await expect(page.getByRole('link', { name: 'Get directions' })).toHaveAttribute('href', /CV6%204BY/);
});

test('services and booking remain available without JavaScript', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  try {
    const page = await context.newPage();
    await page.goto(baseURL);
    await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
    await page.getByRole('link', { name: 'Explore treatments' }).click();
    await page.locator('.consultation summary').click();
    await expect(page.getByRole('link', { name: 'Find Skin consultation on Fresha' })).toHaveAttribute('href', fresha.href);
  } finally {
    await context.close();
  }
});

test('the light animation replays and gives way to still artwork when motion is reduced', async ({ page }) => {
  await page.clock.install();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('./');
  const scene = page.locator('.hero');
  const replay = page.getByRole('button', { name: 'Replay the light animation' });
  await expect(scene).toHaveAttribute('data-light-motion', '');
  await expect(replay).toBeVisible();
  const canvas = scene.locator('canvas');
  await page.clock.fastForward(3000);
  const settled = await canvas.evaluate(element => element.toDataURL());
  await replay.click();
  await page.clock.fastForward(650);
  expect(await canvas.evaluate(element => element.toDataURL())).not.toBe(settled);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(scene).not.toHaveAttribute('data-light-motion');
  await expect(replay).toBeHidden();
  await expect(scene.locator('img')).toBeVisible();
  expect(await canvas.evaluate(element => element.toDataURL())).toBe(settled);
});
