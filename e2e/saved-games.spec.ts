import { test, expect } from '@playwright/test';

test.describe('Saved Games page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.goto('/saved-games');
  });

  test('shows empty state when no saved games', async ({ page }) => {
    await expect(page.getByText('Chưa có chiến dịch nào được lưu')).toBeVisible();
  });

  test('shows link to create new campaign from empty state', async ({ page }) => {
    await expect(page.getByRole('link', { name: /Khởi tạo thế giới mới/ })).toBeVisible();
  });

  test('back button navigates home', async ({ page }) => {
    await page.getByRole('link', { name: /Về trang chủ/ }).click();
    await expect(page).toHaveURL('/');
  });

  test('shows campaign when saved in localStorage', async ({ page }) => {
    await page.evaluate(() => {
      const campaign = {
        id: 'cmp-test123',
        name: 'Chiến dịch thử nghiệm',
        status: 'active',
        eventSeq: 3,
        sidebar: {
          eventSeq: 3,
          sceneContext: { timeLabel: 'Ngày 1', locationLabel: 'The Hive', updatedEventSeq: 3 },
          character: { name: 'Chiến dịch thử nghiệm' },
          attributes: {},
          assets: { rewardPoints: 0, sidePlotDetails: {}, lastUpdatedEventSeq: 3 },
          skillsSummary: { knownCount: 0 },
          statusSummary: { activeIssueCount: 0 },
          inventorySummary: { carriedCount: 0 },
          codexSummary: { entryCount: 0 },
        },
        narratives: [],
        codexEntries: [],
      };
      localStorage.setItem('it.story-rag.v1.campaign.cmp-test123', JSON.stringify(campaign));
      localStorage.setItem('it.story-rag.v1.campaigns.index', JSON.stringify(['cmp-test123']));
    });
    await page.reload();
    await expect(page.getByText('Chiến dịch thử nghiệm')).toBeVisible();
  });
});
