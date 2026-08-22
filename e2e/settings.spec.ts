import { test, expect } from '@playwright/test';

test.describe('Settings page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/settings');
  });

  test('shows provider profiles', async ({ page }) => {
    await expect(page.getByText('Google Gemini Flash')).toBeVisible();
    await expect(page.getByText('OpenAI GPT-4o-mini')).toBeVisible();
    await expect(page.getByText('xAI Grok-2')).toBeVisible();
  });

  test('shows API key input after a profile is selected', async ({ page }) => {
    await page.getByRole('button', { name: /Google Gemini Flash/ }).click();
    await expect(page.locator('input[type="password"]')).toBeVisible();
  });

  test('back button navigates home', async ({ page }) => {
    await page.getByRole('link', { name: /Về trang chủ/ }).click();
    await expect(page).toHaveURL('/');
  });

  test('shows error when testing connection without API key', async ({ page }) => {
    await page.getByRole('button', { name: /Google Gemini Flash/ }).click();
    await page.getByRole('button', { name: /Kiểm tra kết nối/ }).click();
    await expect(page.getByText(/Vui lòng nhập API Key/)).toBeVisible();
  });
});
