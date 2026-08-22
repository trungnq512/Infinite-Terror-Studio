import { test, expect } from '@playwright/test';

test.describe('404 and routing', () => {
  test('unknown route redirects to home', async ({ page }) => {
    await page.goto('/this-route-does-not-exist');
    await expect(page).toHaveURL('/');
    await expect(page.getByText('Thế giới Chủ Thần')).toBeVisible();
  });
});
