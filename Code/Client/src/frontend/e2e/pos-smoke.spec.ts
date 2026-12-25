import { test, expect } from '@playwright/test';

test.describe('HBDT POS smoke tests', () => {
  test('landing page loads without crashing', async ({ page }) => {
    const response = await page.goto('/');
    expect(response?.status()).toBeLessThan(400);
    await expect(page.locator('body')).toBeVisible();
  });

  test('login page renders credential inputs and submit button', async ({ page }) => {
    await page.goto('/login');
    await expect(page.locator('input[type="password"]')).toBeVisible();
    await expect(page.locator('button[type="submit"]')).toBeVisible();
  });

  test('admin login page renders', async ({ page }) => {
    const response = await page.goto('/admin/login');
    expect(response?.status()).toBeLessThan(400);
    await expect(page.locator('input[type="password"]')).toBeVisible();
  });

  test('authenticated owner/employee can open POS page when credentials are provided', async ({ page }) => {
    const username = process.env.E2E_USERNAME;
    const password = process.env.E2E_PASSWORD;
    test.skip(!username || !password, 'Set E2E_USERNAME and E2E_PASSWORD to run authenticated POS flow');

    await page.goto('/login');
    await page.locator('input[name="username"], input[type="text"], input[type="email"]').first().fill(username!);
    await page.locator('input[type="password"]').fill(password!);
    await page.locator('button[type="submit"]').click();

    await page.waitForURL(/\/(owner|employee|manager)/, { timeout: 15_000 });
    await page.goto('/owner/orders/new');
    await expect(page.locator('body')).toBeVisible();
  });
});
