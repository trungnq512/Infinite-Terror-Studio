import { test, expect } from '@playwright/test';

test.describe('Home page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('shows the main heading', async ({ page }) => {
    await expect(page.getByText('Thế giới Chủ Thần')).toBeVisible();
  });

  test('has 4 navigation buttons', async ({ page }) => {
    await expect(page.getByRole('link', { name: /Khởi tạo thế giới/ })).toBeVisible();
    await expect(page.getByRole('link', { name: /Saved Game/ })).toBeVisible();
    await expect(page.getByRole('link', { name: /Cài đặt chung/ })).toBeVisible();
    await expect(page.getByRole('link', { name: /Thông tin chung/ })).toBeVisible();
  });

  test('navigates to new campaign', async ({ page }) => {
    await page.getByRole('link', { name: /Khởi tạo thế giới/ }).click();
    await expect(page).toHaveURL('/new-campaign');
  });

  test('navigates to saved games', async ({ page }) => {
    await page.getByRole('link', { name: /Saved Game/ }).click();
    await expect(page).toHaveURL('/saved-games');
  });

  test('navigates to settings', async ({ page }) => {
    await page.getByRole('link', { name: /Cài đặt chung/ }).click();
    await expect(page).toHaveURL('/settings');
  });

  test('navigates to general info', async ({ page }) => {
    await page.getByRole('link', { name: /Thông tin chung/ }).click();
    await expect(page).toHaveURL('/general-info');
  });

  test('shows the Gunter header', async ({ page }) => {
    await expect(page.getByText('Gunter')).toBeVisible();
  });

  test('theme toggle changes theme', async ({ page }) => {
    const toggleBtn = page.locator('header button[aria-label*="giao diện"]');
    await expect(toggleBtn).toBeVisible();
    await toggleBtn.click();
    const html = page.locator('html');
    await expect(html).toHaveAttribute('data-theme', 'light');
  });
});
