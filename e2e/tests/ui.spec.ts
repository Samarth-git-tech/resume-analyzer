import { test, expect } from '@playwright/test';
import { PASSWORD } from './helpers';

const login = async (page: import('@playwright/test').Page, email: string) => {
  await page.goto('/login');
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(PASSWORD);
  await page.locator('button[type="submit"]').click();
};

test.describe('login and role guards (browser)', () => {
  test('each role lands on its own dashboard', async ({ page }) => {
    for (const [email, role] of [
      ['acme@demo.local', 'company'],
      ['aarav@demo.local', 'candidate'],
      ['admin@demo.local', 'admin'],
    ] as const) {
      await page.context().clearCookies();
      await login(page, email);
      await expect(page).toHaveURL(new RegExp(`/${role}/dashboard`));
    }
  });

  test('wrong password shows an error and stays on the login page', async ({ page }) => {
    await page.goto('/login');
    await page.locator('#email').fill('acme@demo.local');
    await page.locator('#password').fill('not-the-password');
    await page.locator('button[type="submit"]').click();
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByText(/invalid email or password/i)).toBeVisible();
  });

  test('a candidate cannot open company or admin pages', async ({ page }) => {
    await login(page, 'aarav@demo.local');
    await expect(page).toHaveURL(/\/candidate\/dashboard/);
    await page.goto('/company/dashboard');
    await expect(page).toHaveURL(/\/unauthorized/);
    await page.goto('/admin/dashboard');
    await expect(page).toHaveURL(/\/unauthorized/);
  });

  test('a visitor who is not signed in is sent to login', async ({ page }) => {
    await page.goto('/company/dashboard');
    await expect(page).toHaveURL(/\/login/);
  });
});
