import { test, expect } from '@playwright/test';

test.describe('New Campaign page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/new-campaign');
  });

  test('shows the page heading', async ({ page }) => {
    await expect(page.getByText('Khởi tạo thế giới Chủ Thần')).toBeVisible();
  });

  test('shows validation errors when submitting empty form', async ({ page }) => {
    await page.getByRole('button', { name: /Khởi tạo thế giới/ }).click();
    await expect(page.getByText(/Tên nhân vật phải từ 2/)).toBeVisible();
  });

  test('back button navigates home', async ({ page }) => {
    await page.getByRole('link', { name: /Về trang chủ/ }).click();
    await expect(page).toHaveURL('/');
  });

  test('form fields accept user input', async ({ page }) => {
    await page.locator('#name').fill('Nguyễn Văn A');
    await page.locator('#occupation').fill('Lập trình viên');
    await page.locator('#background').fill('Sinh viên đại học tốt nghiệp loại giỏi');
    await expect(page.locator('#name')).toHaveValue('Nguyễn Văn A');
    await expect(page.locator('#occupation')).toHaveValue('Lập trình viên');
  });

  test('AI Generate button is present', async ({ page }) => {
    await expect(page.getByRole('button', { name: /Khởi tạo bằng AI/ })).toBeVisible();
  });
});
