import { expect, test } from '@playwright/test';

test('Terms page details stay accessible while collapsed and in Reading mode', async ({ page }) => {
  // The admin editor is designed for desktop split panes and is excluded from the mobile suite.
  test.skip((page.viewportSize()?.width ?? 0) < 600, 'Admin editor regression runs on desktop');

  await page.goto('/admin#/collections/legal/entries/terms');
  await expect(page.getByLabel('Page name', { exact: true })).toHaveValue('Terms of Use', {
    timeout: 30_000,
  });

  const preview = page.frameLocator('#preview-pane');
  const live = preview.frameLocator('iframe.rk-frame');
  const details = live.locator('[aria-label="Page details"] details');
  const summary = details.locator('summary');
  const searchTitle = page.getByLabel('Title in search results', { exact: true });

  await expect(details).not.toHaveAttribute('open');
  await expect(searchTitle).toBeHidden();

  // Native summary/details supports keyboard expansion.
  await summary.focus();
  await summary.press('Enter');
  await expect(details).toHaveAttribute('open', '');
  await expect(searchTitle).toBeHidden();

  await live.getByRole('button', { name: 'Title in search results' }).click();
  await expect(searchTitle).toBeVisible();
  await expect(searchTitle).toBeFocused();

  await preview.getByRole('button', { name: 'Reading mode' }).click();
  await expect(preview.getByRole('button', { name: 'Reading mode' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(live.getByRole('article', { name: 'Terms of Use' })).toBeVisible();
  await expect(details).toBeAttached();
  await expect(summary).toBeVisible();
});
