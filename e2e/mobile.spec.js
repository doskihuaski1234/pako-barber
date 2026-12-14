const { test, expect } = require('@playwright/test');
const { dayPlus, phone, ADMIN } = require('./helpers');

const noHScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

test('móvil: sitio público sin desbordes y menú hamburguesa', async ({ page }) => {
  await page.goto('/');
  expect(await noHScroll(page)).toBe(true);
  await page.getByRole('button', { name: 'Menú' }).click();
  await expect(page.locator('nav.open')).toBeVisible();
  await page.locator('nav.open').getByRole('button', { name: 'Servicios', exact: true }).click();
  await expect(page.getByTestId('service-card').first()).toBeInViewport();
  expect(await noHScroll(page)).toBe(true);
});
test('móvil: se puede reservar completo desde el teléfono', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Menú' }).click();
  await page.locator('nav.open').getByRole('button', { name: 'Reservar', exact: true }).click();
  await page.getByTestId('pick-service-1').tap();
  await page.getByTestId('booking-date').fill(dayPlus(33));
  await page.getByTestId('slots').getByRole('button', { name: '09:00', exact: true }).tap();
  await page.getByTestId('booking-name').fill('Móvil Cliente'); await page.getByTestId('booking-phone').fill(phone());
  await page.getByTestId('booking-submit').tap();
  await expect(page.getByTestId('booking-code')).toHaveText(/^PB-/);
  expect(await noHScroll(page)).toBe(true);
});
test('móvil: panel administrativo usable', async ({ page }) => {
  await page.goto('/#/admin');
  await page.getByTestId('login-user').fill(ADMIN.username); await page.getByTestId('login-pass').fill(ADMIN.password);
  await page.getByTestId('login-submit').tap();
  await expect(page.getByRole('heading', { name: 'Resumen' })).toBeVisible();
  expect(await noHScroll(page)).toBe(true);
  await page.getByTestId('tab-citas').tap();
  await expect(page.getByTestId('appointments-table')).toBeVisible();
  expect(await noHScroll(page)).toBe(true);
});
