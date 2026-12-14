import { type APIRequestContext, expect, test } from '@playwright/test';

interface SavedDocument {
  path: string;
  raw: string;
  revision: number;
}

async function readDocument(request: APIRequestContext, path: string): Promise<SavedDocument> {
  const response = await request.get('/api/cms/content', { params: { path } });
  expect(response.ok()).toBe(true);
  return (await response.json()) as SavedDocument;
}

async function restoreDocument(
  request: APIRequestContext,
  original: SavedDocument,
  origin: string,
) {
  const current = await readDocument(request, original.path);
  const response = await request.put('/api/cms/content', {
    headers: { origin },
    data: { ...original, revision: current.revision },
  });
  expect(response.ok()).toBe(true);
}

test('image library selects a bundled hero image and publishes its exact path', async ({
  page,
  request,
  baseURL,
}) => {
  test.skip(test.info().project.name === 'mobile', 'CMS media picker is desktop-only.');

  const file = 'content/pages/home.json';
  const original = await readDocument(request, file);
  const imageData = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a83sAAAAASUVORK5CYII=',
    'base64',
  );
  try {
    await page.goto('/admin#/collections/pages/entries/home');
    await expect(page.getByLabel('Page name')).toHaveValue('Home', { timeout: 30_000 });

    // Use the preview's section action so the correct image field is opened even when the
    // section list and the Hero block both start collapsed.
    const live = page.frameLocator('#preview-pane').frameLocator('iframe.rk-frame');
    await live.getByRole('button', { name: '✎ Edit section · Hero' }).click();
    await page.getByRole('button', { name: 'Choose different image' }).click();

    const modal = page.getByRole('dialog', { name: 'Choose an image' });
    await expect(modal).toBeVisible({ timeout: 10_000 });
    const firstCard = modal.locator('.rk-media-card').first();
    const firstThumbnail = firstCard.locator('img');
    await expect(firstCard).toBeVisible();
    await expect
      .poll(() => firstCard.evaluate((card) => card.getBoundingClientRect().height))
      .toBeGreaterThan(180);
    await expect
      .poll(() => firstThumbnail.evaluate((image) => image.getBoundingClientRect().height))
      .toBeGreaterThan(100);
    await expect
      .poll(() =>
        firstThumbnail.evaluate((image) =>
          image instanceof HTMLImageElement ? image.naturalHeight : 0,
        ),
      )
      .toBeGreaterThan(0);
    const uploadResponse = page.waitForResponse(
      (response) =>
        response.url().endsWith('/api/cms/media') && response.request().method() === 'POST',
    );
    await modal.locator('input[type="file"]').setInputFiles({
      name: 'picker-upload.png',
      mimeType: 'image/png',
      buffer: imageData,
    });
    const uploaded = await uploadResponse;
    expect(uploaded.ok()).toBe(true);
    const uploadedImage = (await uploaded.json()) as { path: string };
    const uploadedName = uploadedImage.path.split('/').pop();
    await expect(modal).toBeHidden();
    await expect(page.locator('img[src*="/images/cms/"]').first()).toBeVisible();

    await page.getByRole('button', { name: 'Choose different image' }).click();
    await expect(modal).toBeVisible();
    await expect(modal.getByRole('button', { name: `Choose ${uploadedName}` })).toBeVisible();
    await modal.getByRole('button', { name: 'Choose woven-handbag.jpg' }).click();
    await expect(modal).toBeHidden();

    await expect(page.locator('img[src*="woven-handbag.jpg"]').first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Publish', exact: true })).toBeEnabled();
    await page.getByRole('button', { name: 'Publish', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Publish now' }).click();

    await expect
      .poll(async () => (await readDocument(request, file)).raw, { timeout: 30_000 })
      .toContain('/images/ingredients/woven-handbag.jpg');
    const saved = JSON.parse((await readDocument(request, file)).raw) as {
      sections: { image?: { src?: string } }[];
    };
    expect(saved.sections[0]?.image?.src).toBe('/images/ingredients/woven-handbag.jpg');
  } finally {
    await restoreDocument(request, original, new URL(baseURL ?? page.url()).origin);
  }
});
