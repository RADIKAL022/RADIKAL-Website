import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { expect, test } from '@playwright/test';

import { pageSchema } from '../src/lib/content/schemas';

// These CMS tests share the local backend and content/pages filesystem.
test.describe.configure({ mode: 'serial' });

/**
 * The /admin flow against Decap's local backend (`npm run cms:server`), which reads and writes
 * the working copy instead of GitHub. Read-only: nothing is published from the test.
 */
test('admin is served with noindex and the admin CSP', async ({ request }) => {
  for (const path of ['/admin', '/admin/']) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
    const headers = response.headers();
    expect(headers['x-robots-tag']).toBe('noindex, nofollow');
    expect(headers['content-security-policy']).toContain('https://unpkg.com');
    expect(await response.text()).toContain('decap-cms@3.18.0');
  }
  const config = await request.get('/admin/config.yml');
  expect(config.status()).toBe(200);
  expect(await config.text()).toContain('"auth_endpoint": "api/auth"');
});

test('admin uses the new-look palette and typography', async ({ page }) => {
  await page.goto('/admin#/collections/pages/entries/home');
  await page.getByRole('button', { name: /login/i }).click();

  await expect(page.getByLabel('Page name')).toBeVisible({ timeout: 30_000 });
  const theme = await page.evaluate(() => {
    const styles = getComputedStyle(document.documentElement);
    return {
      forest: styles.getPropertyValue('--rk-forest').trim().toLowerCase(),
      cream: styles.getPropertyValue('--rk-cream').trim().toLowerCase(),
      background: getComputedStyle(document.body).backgroundColor,
      fontFamily: getComputedStyle(document.body).fontFamily,
    };
  });

  expect(theme).toMatchObject({
    forest: '#445d4a',
    cream: '#fcf8ec',
    background: 'rgb(252, 248, 236)',
  });
  expect(theme.fontFamily).toContain('Poppins');
  await expect(page.locator("[class*='-publishedButton']")).toHaveCSS('border-radius', '999px');
  const addSection = page.getByRole('button', { name: 'Add section' });
  await expect(addSection).toHaveCSS('background-color', 'rgb(68, 93, 74)');
  await expect(addSection).toHaveCSS('border-radius', '999px');
});

test('admin edit panes follow the owner admin design', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/admin#/collections/pages/entries/home');
  await page.getByRole('button', { name: /login/i }).click();

  await expect(page.getByLabel('Page name')).toBeVisible({ timeout: 30_000 });
  const workspace = page.locator(
    "[class*='-PreviewPaneContainer'][class*='-ControlPaneContainer']",
  );
  const controlPane = page.locator(
    "[class*='-ControlPaneContainer']:not([class*='-PreviewPaneContainer'])",
  );
  const previewPane = page.locator(
    "[class*='-PreviewPaneContainer']:not([class*='-ControlPaneContainer'])",
  );
  await expect(workspace).toHaveCount(1);
  await expect(controlPane).toHaveCount(1);
  await expect(previewPane).toHaveCount(1);
  await expect(workspace).toHaveCSS('background-color', 'rgb(252, 248, 236)');
  await expect(controlPane).toHaveCSS('background-color', 'rgb(252, 248, 236)');
  await expect(previewPane).toHaveCSS('background-color', 'rgb(252, 248, 236)');
  await expect(page.getByLabel('Page name')).toHaveCSS('border-radius', '4px');
  await expect(controlPane.locator("[class*='-SortableListItem']").first()).toHaveCSS(
    'border-radius',
    '0px',
  );
  await expect(controlPane.locator("[class*='-TopBarContainer']").first()).toHaveCSS(
    'background-color',
    'rgb(255, 255, 255)',
  );

  const preview = page.frameLocator('#preview-pane');
  await expect(preview.locator('.rk-device').first()).toHaveText('Desktop');
  await expect(preview.locator('.rk-device').nth(1)).toHaveText('Mobile');
  await expect(preview.locator('.rk-bar')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await expect(preview.locator('.rk-devices')).toHaveCSS('border-radius', '999px');
  await expect(preview.locator('.rk-mode')).toHaveCSS('border-radius', '999px');
  await expect(preview.locator('.rk-device').first()).toHaveCSS(
    'background-color',
    'rgb(68, 93, 74)',
  );
  await expect(preview.locator('.rk-stage')).toHaveCSS('background-color', 'rgb(252, 248, 236)');
  await expect(preview.locator('.rk-frame')).toHaveCSS('border-radius', '0px');
  await expect(preview.locator('.rk-frame')).toHaveCSS('box-shadow', 'none');
});

test('editor can open every collection and a page with its sections', async ({ page }) => {
  const problems: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error' && /Content Security Policy|Refused to/i.test(message.text())) {
      problems.push(message.text());
    }
  });
  page.on('pageerror', (error) => problems.push(error.message));

  await page.goto('/admin');
  // With the local backend, Decap shows a plain "Login" button (no GitHub round-trip).
  await page.getByRole('button', { name: /login/i }).click();

  const collections = page.getByRole('complementary');
  await expect(collections.getByRole('link', { name: 'Page text & photos' })).toBeVisible({
    timeout: 30_000,
  });
  // Every section of the design's dashboard is in the sidebar, under its group heading.
  for (const name of [
    'Prices',
    'Site settings & contact',
    'Home page',
    'Subscription bags',
    'Products',
    'Product page defaults',
    'Shop categories',
    'Partner brands',
    'Lookbook',
    'Testimonials',
    'Our Impact page',
    'Our Voice articles',
    'Article categories',
    'FAQs',
    'Shipping & returns',
    'Terms & privacy',
    'Careers',
    'Contact form topics',
    'Main menu',
    'Footer',
  ]) {
    await expect(collections.getByRole('link', { name, exact: true })).toBeVisible();
  }

  await collections.getByRole('link', { name: 'Page text & photos' }).click();
  // Every content page is listed as an entry.
  const pageCount = readdirSync(path.join(process.cwd(), 'content', 'pages')).filter((name) =>
    name.endsWith('.json'),
  ).length;
  await expect(page.getByRole('main').getByRole('heading', { level: 2 })).toHaveCount(pageCount);
  await page
    .getByRole('main')
    .getByRole('link', { name: /^Home$/ })
    .click();
  await expect(page.getByText('Page sections (top to bottom)').first()).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.getByText('Luxury products, RADIKAL-Y Produced').first()).toBeVisible();

  await page.goto('/admin#/collections/nav/entries/nav');
  await expect(page.getByText('Main menu').first()).toBeVisible({ timeout: 30_000 });

  expect(problems).toEqual([]);
});

test('publishing from the CMS writes JSON the site accepts', async ({ page }) => {
  const file = path.join(process.cwd(), 'content', 'pages', 'faq.json');
  const original = readFileSync(file, 'utf8');
  try {
    await page.goto('/admin#/collections/pages/entries/faq');
    await page.getByRole('button', { name: /login/i }).click();
    const name = page.getByLabel('Page name');
    await expect(name).toHaveValue('FAQs', { timeout: 30_000 });
    await name.fill('FAQs (edited in test)');

    await page.getByRole('button', { name: 'Publish' }).click();
    await page.getByRole('menuitem', { name: 'Publish now' }).click();
    await expect
      .poll(() => readFileSync(file, 'utf8'), { timeout: 30_000 })
      .toContain('FAQs (edited in test)');

    // Decap re-serialises the whole entry: it must still pass the build-time validation.
    const saved = JSON.parse(readFileSync(file, 'utf8')) as unknown;
    const result = pageSchema.safeParse(saved);
    expect(result.error?.issues ?? []).toEqual([]);
    expect(result.data?.sections).toEqual(pageSchema.parse(JSON.parse(original)).sections);
  } finally {
    writeFileSync(file, original);
  }
});

test('editor can create a new page, and the site accepts the file', async ({ page }) => {
  const file = path.join(process.cwd(), 'content', 'pages', 'e2e-test-page.json');
  try {
    await page.goto('/admin#/collections/pages/new');
    await page.getByRole('button', { name: /login/i }).click();
    await page.getByLabel('Page name').fill('E2E Test Page', { timeout: 30_000 });

    // Open the collapsed groups (search settings, the starter Hero section).
    const expand = page.getByRole('button', { name: 'Expand' });
    for (let i = 0; i < 5 && (await expand.count()) > 0; i += 1) {
      await expand.first().click();
    }
    await page.getByLabel('Title in search results').fill('E2E test page');
    await page.getByLabel('Description in search results').fill('Created by the e2e test.');
    await page.getByLabel('Heading', { exact: true }).fill('A page made in the CMS');

    await page.getByRole('button', { name: 'Publish' }).click();
    await page.getByRole('menuitem', { name: 'Publish now' }).click();

    // The file name (and so the URL) comes from the page name.
    await expect.poll(() => existsSync(file), { timeout: 30_000 }).toBe(true);
    const saved = JSON.parse(readFileSync(file, 'utf8')) as unknown;
    const result = pageSchema.safeParse(saved);
    expect(result.error?.issues ?? []).toEqual([]);
    expect(result.data?.sections[0]).toMatchObject({
      type: 'hero',
      heading: 'A page made in the CMS',
    });
  } finally {
    rmSync(file, { force: true });
  }
});

test('live preview shows the real page, follows edits and opens a clicked section', async ({
  page,
}) => {
  await page.goto('/admin#/collections/pages/entries/faq');
  await page.getByRole('button', { name: /login/i }).click();

  const live = page
    .locator('iframe')
    .first()
    .contentFrame()
    .locator('iframe.rk-frame')
    .contentFrame();
  // The page is rendered by the site's own components, header and footer included.
  await expect(live.locator('h1')).toHaveText('FAQs', { timeout: 30_000 });
  await expect(live.locator('body > header')).toHaveCount(1);

  // "Edit section" opens and highlights that section's fields in the editor.
  await live
    .getByRole('button', { name: /Edit section/ })
    .first()
    .click();
  await expect(page.locator('.rk-flash')).toHaveCount(1);

  // Clicking a piece of text opens that exact field and puts the cursor in it.
  await live.locator('h1').click();
  const field = page.getByLabel('Heading', { exact: true }).first();
  await expect(field).toBeFocused();

  // Typing updates the preview straight away (nothing is published).
  await field.fill('FAQs (live)');
  await expect(live.locator('h1')).toHaveText('FAQs (live)');
});

test('Our Impact uses its new-look content in the embedded preview', async ({ page }) => {
  await page.goto('/admin#/collections/pages/entries/our-impact');
  await page.getByRole('button', { name: /login/i }).click();

  const live = page
    .locator('iframe')
    .first()
    .contentFrame()
    .locator('iframe.rk-frame')
    .contentFrame();
  await expect(live.locator('h1')).toHaveText('Our Impact', { timeout: 30_000 });
  await expect(live.getByRole('heading', { name: 'What Makes Us RADIKAL' })).toBeVisible();
  await expect(live.getByRole('heading', { name: 'Our Goals' })).toBeVisible();
});

test('About uses the same new-look content in the embedded preview', async ({ page }) => {
  await page.goto('/admin#/collections/pages/entries/about');
  await page.getByRole('button', { name: /login/i }).click();

  const live = page
    .locator('iframe')
    .first()
    .contentFrame()
    .locator('iframe.rk-frame')
    .contentFrame();
  await expect(live.locator('h1')).toHaveText('About Us', { timeout: 30_000 });
  await expect(live.getByRole('heading', { name: 'Our History' })).toBeVisible();
  await expect(live.getByRole('heading', { name: 'Mission, Vision & Values' })).toBeVisible();
  await expect(live.getByRole('heading', { name: 'Our Values' })).toBeVisible();
  await expect(live.getByRole('heading', { name: 'MAPOU' })).toBeVisible();
  await expect(live.getByText(/women street vendors, or Madan Sara/)).toBeVisible();
});

test('Our Voice preview carries the moved podcast feed', async ({ page }) => {
  await page.goto('/admin#/collections/pages/entries/our-voice');
  await page.getByRole('button', { name: /login/i }).click();

  const live = page
    .locator('iframe')
    .first()
    .contentFrame()
    .locator('iframe.rk-frame')
    .contentFrame();
  await expect(live.locator('h1')).toHaveText('Our Voice', { timeout: 30_000 });
  await expect(live.getByRole('heading', { name: 'Our Podcast' })).toBeVisible();
  await expect(live.getByRole('heading', { name: 'All Stories' })).toBeVisible();
});

test('Reading mode shows a simplified article inside the preview pane', async ({ page }) => {
  await page.setViewportSize({ width: 720, height: 820 });
  await page.goto('/admin#/collections/pages/entries/our-voice');
  await page.getByRole('button', { name: /login/i }).click();

  const preview = page.frameLocator('#preview-pane');
  const modeButton = preview.getByRole('button', { name: 'Reading mode' });
  const splitPane = page.locator('.SplitPane:has(#preview-pane)');
  const formPane = splitPane.locator(':scope > .Pane1');
  const resizer = splitPane.locator(':scope > .Resizer');
  const previewContainer = page.locator('#preview-pane').locator('xpath=..');
  const livePage = preview.frameLocator('iframe.rk-frame');

  await expect(modeButton).toBeVisible({ timeout: 30_000 });
  const initialBox = await previewContainer.boundingBox();
  if (!initialBox) throw new Error('The live preview container has no layout box.');

  await modeButton.click();
  await expect(modeButton).toHaveAttribute('aria-pressed', 'true');
  await expect(formPane).toBeVisible();
  await expect(resizer).toBeVisible();
  const readerArticle = livePage.getByRole('article', { name: 'Our Voice' });
  await expect(readerArticle).toBeVisible();
  await expect(readerArticle.getByRole('heading', { level: 1 })).toHaveText('Our Voice');
  await expect(readerArticle.getByRole('heading', { name: 'Our Podcast' })).toBeVisible();
  const podcastLink = readerArticle.locator('a[href^="https://podcasts.apple.com"]');
  await expect(podcastLink).toBeVisible();
  await expect(podcastLink).toHaveCSS('word-break', 'break-all');
  const toolbar = livePage.getByRole('toolbar');
  await expect(toolbar).toBeVisible();
  await toolbar.getByRole('button', { name: 'Night' }).click();
  await expect(livePage.locator('.reader')).toHaveAttribute('data-reader-theme', 'night');
  await toolbar.getByRole('button', { name: 'Paper' }).click();
  await expect(livePage.locator('.reader')).toHaveAttribute('data-reader-theme', 'paper');
  await readerArticle.getByRole('heading', { level: 1 }).click();
  await expect(page.getByRole('textbox').first()).toBeVisible();
  await expect(livePage.locator('body > header')).toBeHidden();
  await expect(livePage.locator('body > footer')).toBeHidden();
  const horizontalOverflow = await livePage.locator('body').evaluate((body) => {
    const root = body.ownerDocument.documentElement;
    return root.scrollWidth - root.clientWidth;
  });
  expect(horizontalOverflow).toBeLessThanOrEqual(0);
  await expect
    .poll(() => previewContainer.evaluate((element) => element.getBoundingClientRect().width))
    .toBeCloseTo(initialBox.width, 0);

  await modeButton.click();
  await expect(modeButton).toHaveAttribute('aria-pressed', 'false');
  await expect(readerArticle).toHaveCount(0);
  await expect(livePage.locator('body > header')).toBeVisible();
  await expect(livePage.locator('body > footer')).toBeVisible();
  await expect(formPane).toBeVisible();
  await expect(resizer).toBeVisible();
});

test('"Search all" searches every collection when Enter is pressed', async ({ page }) => {
  await page.goto('/admin#/collections/pages');
  await page.getByRole('button', { name: /login/i }).click();
  const search = page.getByPlaceholder('Search all');
  await search.fill('story');
  await search.press('Enter');
  await expect(page).toHaveURL(/#\/search\/story$/);
  await expect(page.getByRole('main').getByText('Our Story')).toBeVisible({ timeout: 30_000 });
});

test('Prices shows every bag and product price in one table, and saves only prices', async ({
  page,
}) => {
  const file = path.join(process.cwd(), 'content', 'shop.json');
  const original = readFileSync(file, 'utf8');
  try {
    // A sidebar link to a single-file collection opens its editor; here we go there directly.
    await page.goto('/admin#/collections/prices/entries/prices');
    await page.getByRole('button', { name: /login/i }).click();
    const essential = page.getByLabel('Essential, 3 Month Plan, price per month in US dollars');
    await expect(essential).toHaveValue('15', { timeout: 30_000 });
    await expect(page.getByText('No price yet: shows “register interest”')).toBeVisible();

    await essential.fill('16');
    await page.getByRole('button', { name: 'Publish' }).click();
    await page.getByRole('menuitem', { name: 'Publish now' }).click();
    // The file is rewritten in one go, so a half-written read just means "not yet".
    const savedPrice = () => {
      try {
        return (JSON.parse(readFileSync(file, 'utf8')) as ShopFile).plans.tiers[0]?.prices[0]
          ?.price;
      } catch {
        return undefined;
      }
    };
    await expect.poll(savedPrice, { timeout: 30_000 }).toBe(16);

    // Everything else in the file is untouched (only the order of keys inside a product may change).
    const before = JSON.parse(original) as ShopFile;
    const after = JSON.parse(readFileSync(file, 'utf8')) as ShopFile;
    const sorted = (value: unknown): unknown =>
      Array.isArray(value)
        ? value.map(sorted)
        : value && typeof value === 'object'
          ? Object.fromEntries(
              Object.entries(value)
                .sort(([a], [b]) => a.localeCompare(b))
                .map(([key, inner]) => [key, sorted(inner)]),
            )
          : value;
    const tier = after.plans.tiers[0];
    if (tier?.prices[0]) tier.prices[0].price = 15;
    expect(sorted(after)).toEqual(sorted(before));
  } finally {
    writeFileSync(file, original);
  }
});

interface ShopFile {
  plans: { tiers: { prices: { price: number }[] }[] };
}

test('every dashboard section has a working live preview', async ({ page }) => {
  await page.goto('/admin');
  await page.getByRole('button', { name: /login/i }).click();
  await expect(page.getByRole('complementary')).toBeVisible({ timeout: 30_000 });

  const cases: { entry: string; heading?: string | RegExp; own?: boolean }[] = [
    { entry: 'prices/entries/prices', heading: 'SHOP RADIKAL' },
    { entry: 'bags/entries/bags', heading: 'The Bag' },
    { entry: 'products/entries/products', heading: 'Cocoa Butter Body Bar' },
    { entry: 'productDefaults/entries/productDefaults', heading: /\S/ },
    { entry: 'lookbooks/entries/lookbooks', heading: 'Lookbooks' },
    { entry: 'voice/entries/voice', heading: 'Our Voice' },
    { entry: 'voiceCategories/entries/voiceCategories', heading: 'Our Voice' },
    { entry: 'settings/entries/settings', own: true },
    { entry: 'nav/entries/nav', own: true },
    { entry: 'footer/entries/footer', own: true },
    { entry: 'home/entries/home', heading: 'Luxury products, RADIKAL-Y Produced' },
    { entry: 'impact/entries/our-impact', heading: 'Our Impact' },
    { entry: 'faqs/entries/faq', heading: 'FAQs' },
    { entry: 'shipping/entries/shipping', heading: 'Shipping' },
    { entry: 'legal/entries/terms', heading: 'Terms of Use' },
    { entry: 'careers/entries/careers', heading: 'Careers' },
    { entry: 'contactTopics/entries/contact', heading: 'Contact Us' },
  ];
  for (const item of cases) {
    await page.goto('/admin#/collections/' + item.entry);
    // Jumping between entries reloads the editor by itself (public/admin/enhance.js).
    const live = page
      .locator('iframe')
      .first()
      .contentFrame()
      .locator('iframe.rk-frame')
      .contentFrame();
    if (item.heading) {
      await expect(live.locator('h1').first(), item.entry).toHaveText(item.heading, {
        timeout: 30_000,
      });
    } else {
      // Site-wide settings: the real header and footer are drawn from the draft.
      await expect(live.locator('[data-preview-mode] > footer'), item.entry).toBeVisible({
        timeout: 30_000,
      });
    }
    await expect(live.locator('body'), item.entry).not.toContainText('Not shown yet');
  }
});

test('shared-data previews switch to the product page, an article, the cookie notice and the 404', async ({
  page,
}) => {
  await page.goto('/admin#/collections/products/entries/products');
  await page.getByRole('button', { name: /login/i }).click();
  const pane = page.locator('iframe').first().contentFrame();
  const live = pane.locator('iframe.rk-frame').contentFrame();

  // Products open on the first product's own page, with the draft "Product page defaults".
  await expect(live.locator('h1').first()).toHaveText('Cocoa Butter Body Bar', { timeout: 30_000 });
  // There is no reader view or click-to-edit for shared data, and the preview says so.
  await expect(pane.getByRole('button', { name: 'Reading mode' })).toHaveCount(0);
  await expect(pane.locator('.rk-hint')).toContainText('Showing');

  // An article page is drawn from the draft articles.
  await page.goto('/admin#/collections/voice/entries/voice');
  await live.locator('select').selectOption({ index: 1 });
  await expect(live.locator('article h1')).toBeVisible({ timeout: 30_000 });

  // The cookie notice and the 404 page show the draft wording; the live notice is hidden.
  await page.goto('/admin#/collections/settings/entries/settings');
  await live.locator('select').selectOption({ label: 'Cookie notice' });
  await expect(live.locator('.cookie--in-flow')).toContainText('Cookies', { timeout: 30_000 });
  await expect(live.locator('.cookie:not(.cookie--in-flow)')).toBeHidden();
  await live.locator('select').selectOption({ label: 'Page not found' });
  await expect(live.locator('#not-found-heading')).toBeVisible();
  await live.locator('select').selectOption({ index: 3 });
  await expect(live.getByText('Labels read out by screen readers')).toBeVisible();
});

test('jumping from one entry to another shows the new entry, not the old one', async ({ page }) => {
  await page.goto('/admin#/collections/pages/entries/home');
  await page.getByRole('button', { name: /login/i }).click();
  await expect(page.getByText('Page sections (top to bottom)').first()).toBeVisible({
    timeout: 30_000,
  });
  await page.evaluate(() => {
    window.location.hash = '#/collections/faqs/entries/faq';
  });
  await expect(page.locator('input[type="text"]').first()).toHaveValue('FAQs', {
    timeout: 30_000,
  });
});
