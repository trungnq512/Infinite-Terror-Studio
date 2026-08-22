import { test, expect } from '@playwright/test';

test.describe('Play page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => {
      const campaign = {
        id: 'cmp-play001',
        name: 'Thử Nghiệm Play',
        status: 'active',
        eventSeq: 1,
        sidebar: {
          eventSeq: 1,
          sceneContext: { timeLabel: 'Ngày 1 - 00:05', locationLabel: 'Toa tàu điện ngầm', locationDetail: 'RE1', updatedEventSeq: 1 },
          character: { name: 'Thử Nghiệm Play', publicIdentity: 'Kỹ sư' },
          attributes: {
            intelligence: { mode: 'numeric', base: 100, current: 100, modifiers: [] },
            mentalForce: { mode: 'numeric', base: 100, current: 100, modifiers: [] },
            neuralReflex: { mode: 'numeric', base: 100, current: 100, modifiers: [] },
            muscleStrength: { mode: 'numeric', base: 100, current: 100, modifiers: [] },
            cellVitality: { mode: 'numeric', base: 100, current: 100, modifiers: [] },
            immunity: { mode: 'numeric', base: 100, current: 100, modifiers: [] },
          },
          assets: { rewardPoints: 0, sidePlotDetails: { F: 0, D: 0, C: 0, B: 0, A: 0, S: 0, SS: 0, SSS: 0 }, lastUpdatedEventSeq: 1 },
          skillsSummary: { knownCount: 1 },
          statusSummary: { activeIssueCount: 0 },
          inventorySummary: { carriedCount: 2 },
          codexSummary: { entryCount: 2 },
        },
        narratives: [
          { eventSeq: 1, playerAction: 'Khởi tạo chiến dịch', narrative: 'Cảnh mở đầu...', createdAt: new Date().toISOString(), openSceneRef: 'scene-1' },
        ],
        codexEntries: [
          { id: 'world-re1', name: 'The Hive', description: 'Phòng thí nghiệm Umbrella.', kind: 'location', tags: [] },
        ],
      };
      localStorage.setItem('it.story-rag.v1.campaign.cmp-play001', JSON.stringify(campaign));
      localStorage.setItem('it.story-rag.v1.campaigns.index', JSON.stringify(['cmp-play001']));
    });
    await page.goto('/play/cmp-play001');
  });

  test('shows campaign name in header', async ({ page }) => {
    await expect(page.getByText('Thử Nghiệm Play')).toBeVisible();
  });

  test('shows narrative content', async ({ page }) => {
    await expect(page.getByText('Cảnh mở đầu...')).toBeVisible();
  });

  test('shows sidebar location', async ({ page }) => {
    await expect(page.getByText('Toa tàu điện ngầm')).toBeVisible();
  });

  test('shows action textarea', async ({ page }) => {
    await expect(page.getByPlaceholder(/Viết nhân vật/)).toBeVisible();
  });

  test('send action button is disabled when textarea is empty', async ({ page }) => {
    await expect(page.getByRole('button', { name: /Gửi hành động/ })).toBeDisabled();
  });

  test('send action button is enabled when text is entered', async ({ page }) => {
    await page.getByPlaceholder(/Viết nhân vật/).fill('Tôi quan sát kỹ xung quanh');
    await expect(page.getByRole('button', { name: /Gửi hành động/ })).toBeEnabled();
  });

  test('opens skills dialog', async ({ page }) => {
    await page.getByRole('button', { name: /Kỹ năng/ }).click();
    await expect(page.getByText('Kỹ năng đã xác nhận')).toBeVisible();
  });

  test('opens status dialog', async ({ page }) => {
    await page.getByRole('button', { name: /Trạng thái/ }).click();
    await expect(page.getByText('Tình trạng & Thể trạng')).toBeVisible();
  });

  test('opens inventory dialog', async ({ page }) => {
    await page.getByRole('button', { name: /Túi đồ/ }).click();
    await expect(page.getByText('Túi đồ mang theo')).toBeVisible();
  });

  test('opens codex dialog', async ({ page }) => {
    await page.getByRole('button', { name: /Từ điển Codex/ }).click();
    await expect(page.getByText('Từ điển Codex')).toBeVisible();
    await expect(page.getByText('The Hive')).toBeVisible();
  });

  test('closes dialog on X button', async ({ page }) => {
    await page.getByRole('button', { name: /Kỹ năng/ }).click();
    await page.locator('button:has-text("✕")').click();
    await expect(page.getByText('Kỹ năng đã xác nhận')).not.toBeVisible();
  });

  test('opens save & exit dialog', async ({ page }) => {
    await page.getByRole('button', { name: /Lưu & Thoát/ }).click();
    await expect(page.getByText('Lưu & Thoát Chiến Dịch')).toBeVisible();
  });

  test('just exit returns to home', async ({ page }) => {
    await page.getByRole('button', { name: /Lưu & Thoát/ }).click();
    await page.getByRole('button', { name: /Chỉ về trang chủ/ }).click();
    await expect(page).toHaveURL('/');
  });

  test('home button navigates home', async ({ page }) => {
    await page.getByRole('button', { name: /← Trang chủ/ }).click();
    await expect(page).toHaveURL('/');
  });
});
