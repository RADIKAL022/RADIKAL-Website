import { expect, test } from '@playwright/test';

test('Terms page details stay accessible while collapsed and in Reading mode', async ({ page }) => {
  // The admin editor is designed for desktop split panes and is excluded from the mobile suite.
  test.skip((page.viewportSize()?.width ?? 0) < 600, 'Admin editor regression runs on desktop');

  let previewLoads = 0;
  page.on('framenavigated', (frame) => {
    try {
      if (new URL(frame.url()).pathname === '/cms-preview') {
        previewLoads += 1;
      }
    } catch {
      // Ignore initial about:blank navigations.
    }
  });

  await page.goto('/admin#/collections/legal/entries/terms');
  await expect(page.getByLabel('Page name', { exact: true })).toHaveValue('Terms of Use', {
    timeout: 30_000,
  });
  await expect.poll(() => previewLoads).toBeGreaterThan(0);
  // On a busy machine the preview can still be settling; count from when it has stopped loading.
  let initialPreviewLoads = 0;
  do {
    initialPreviewLoads = previewLoads;
    await page.waitForTimeout(3_000);
  } while (previewLoads !== initialPreviewLoads);

  const preview = page.frameLocator('#preview-pane');
  const live = preview.frameLocator('iframe.rk-frame');
  const details = live.locator('[aria-label="Page details"] details');
  const summary = details.locator('summary');
  const searchTitle = page.getByLabel('Browser tab and search title', { exact: true });

  await expect(details).not.toHaveAttribute('open');
  await expect(searchTitle).toBeHidden();

  // Native summary/details supports keyboard expansion.
  await summary.focus();
  await summary.press('Enter');
  await expect(details).toHaveAttribute('open', '');
  await expect(searchTitle).toBeHidden();

  await live.getByRole('button', { name: 'Browser tab and search title' }).click();
  await expect(searchTitle).toBeVisible();
  await expect(searchTitle).toBeFocused();
  await searchTitle.fill('Terms of Use preview regression');

  await preview.getByRole('button', { name: 'Reading mode' }).click();
  await expect(preview.getByRole('button', { name: 'Reading mode' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(live.getByRole('article', { name: 'Terms of Use' })).toBeVisible();
  await expect(details).toBeAttached();
  await expect(summary).toBeVisible();
  expect(previewLoads).toBe(initialPreviewLoads);
});
