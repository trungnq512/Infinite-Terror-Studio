import { test, expect } from '@playwright/test';

test.describe('General Info page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/general-info');
  });

  test('shows the page heading', async ({ page }) => {
    await expect(page.getByText('Thông tin chung & Luật vận hành')).toBeVisible();
  });

  test('shows the 6 attributes section', async ({ page }) => {
    await expect(page.getByText('Sáu tố chất nền tảng')).toBeVisible();
    await expect(page.getByText('Trí lực')).toBeVisible();
    await expect(page.getByText('Tinh thần lực')).toBeVisible();
  });

  test('back button navigates home', async ({ page }) => {
    await page.getByRole('link', { name: /Về trang chủ/ }).click();
    await expect(page).toHaveURL('/');
  });
});
