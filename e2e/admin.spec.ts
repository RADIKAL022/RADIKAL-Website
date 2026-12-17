import { readdirSync } from 'node:fs';
import path from 'node:path';

import { type APIRequestContext, expect, test } from '@playwright/test';

import { pageSchema } from '../src/lib/content/schemas';

// These tests publish to the disposable local D1 database.
test.describe.configure({ mode: 'serial' });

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
  expect(await config.text()).toContain('"name": "proxy"');
});

test('Decap opens a page from the localhost alias', async ({ page, baseURL }) => {
  if (!baseURL) throw new Error('Missing local Worker URL');
  const alternate = new URL(baseURL);
  alternate.hostname = 'localhost';
  const proxy = page.waitForResponse(
    (response) => response.url() === new URL('/api/cms/proxy', alternate).href,
  );
  await page.goto(new URL('/admin#/collections/pages/entries/home', alternate).href);
  expect((await proxy).ok()).toBe(true);
  await expect(page.getByLabel('Page name')).toBeVisible({ timeout: 30_000 });
});

test('admin uses the new-look palette and typography', async ({ page }) => {
  await page.goto('/admin#/collections/pages/entries/home');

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

test('admin provides a focused, keyboard-accessible Pages dashboard', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/admin');

  await expect(page).toHaveURL(/#\/collections\/pages\/?$/, { timeout: 75_000 });
  await expect(
    page.getByRole('main').getByRole('heading', { name: 'Page text & photos' }),
  ).toBeVisible();

  const collections = page.getByRole('complementary');
  const pages = collections.getByRole('button', { name: 'Pages', exact: true });
  const shop = collections.getByRole('button', { name: 'Shop', exact: true });
  await expect(pages).toHaveAttribute('aria-expanded', 'true');
  await expect(shop).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('.rk-sidebar-group-heading .rk-sidebar-group-toggle')).toHaveText([
    'Pages',
    'Shop',
    'Stories & help',
    'Site setup',
  ]);
  await expect(collections.getByRole('link', { name: 'Home page', exact: true })).toBeVisible();
  const pageSearch = page.getByRole('searchbox', { name: 'Search pages' });
  await expect(pageSearch).toBeVisible();
  await expect(page.getByRole('button', { name: 'Filter by', exact: true })).toBeHidden();
  await pageSearch.fill('about');
  await expect(page.locator('a[href="#/collections/pages/entries/about"]')).toBeVisible();
  await expect(page.locator('a[href="#/collections/pages/entries/careers"]')).toBeHidden();
  await pageSearch.fill('no matching page');
  await expect(page.getByRole('status').getByText('No pages match your search.')).toBeVisible();
  await pageSearch.fill('');
  await expect(page.locator('a[href="#/collections/pages/entries/careers"]')).toBeVisible();

  await expect
    .poll(async () =>
      page.locator('main [class*="-CardsGrid"]').evaluate((cards) => {
        const firstCard = cards.firstElementChild;
        if (!firstCard) return false;
        // Pages are listed as compact single-line rows, not tall cards.
        return firstCard.getBoundingClientRect().height <= 96;
      }),
    )
    .toBe(true);

  await page.evaluate(() => {
    window.scrollTo(0, document.documentElement.scrollHeight);
  });
  const listScrollPosition = await page.evaluate(() => window.scrollY);
  const bagPage = page.locator('a[href="#/collections/pages/entries/the-bag"]');
  await bagPage.click();
  await expect(page.getByLabel('Page name')).toBeVisible({ timeout: 30_000 });
  await page.goBack();
  await expect(page).toHaveURL(/#\/collections\/pages\/?$/);
  await expect(collections.getByRole('button', { name: 'Pages', exact: true })).toHaveAttribute(
    'aria-expanded',
    'true',
  );
  await expect(collections.getByRole('button', { name: 'Shop', exact: true })).toHaveAttribute(
    'aria-expanded',
    'false',
  );
  await expect(page.locator('.rk-sidebar-group-heading .rk-sidebar-group-toggle')).toHaveText([
    'Pages',
    'Shop',
    'Stories & help',
    'Site setup',
  ]);
  await expect(collections.getByRole('link', { name: 'Prices', exact: true })).toBeHidden();
  await expect
    .poll(() => page.evaluate(() => window.scrollY), { timeout: 10_000 })
    .toBe(listScrollPosition);

  await shop.focus();
  await shop.press('Enter');
  await expect(shop).toHaveAttribute('aria-expanded', 'true');
  await expect(pages).toHaveAttribute('aria-expanded', 'false');
  await expect(collections.getByRole('link', { name: 'Home page', exact: true })).toBeHidden();
  const prices = collections.getByRole('link', { name: 'Prices', exact: true });
  await expect(prices).toBeVisible();
  await prices.click();
  await expect(page).toHaveURL(/#\/collections\/prices\/entries\/prices$/);
});

test('admin edit panes follow the owner admin design', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/admin#/collections/pages/entries/home');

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
    '14px',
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

test('Our Voice category issues show their message and jump to the invalid field', async ({
  page,
  request,
}) => {
  test.skip((page.viewportSize()?.width ?? 0) < 600, 'Admin editor regression runs on desktop');

  const saved = await readDocument(request, 'content/voice.json');
  const draft = JSON.parse(saved.raw) as { articles: { cat: string }[]; [key: string]: unknown };
  const article = draft.articles[1];
  if (!article) throw new Error('The Our Voice fixture has no articles');
  article.cat = 'bloggssss';

  await page.goto('/admin#/collections/voice/entries/voice');
  const category = page.getByRole('combobox', { name: /^Category \(short name\)/ }).first();
  await page.getByRole('button', { name: 'Expand' }).first().click();
  const firstArticle = page.locator("[class*='-SortableListItem']").first();
  await firstArticle.locator("[class*='-StyledListItemTopBar'] button").first().click();
  await expect(category).toBeVisible({ timeout: 30_000 });
  await expect(category.locator('option[value="blog"]')).toHaveText('Blog (blog)');

  const preview = page.frameLocator('#preview-pane').frameLocator('iframe.rk-frame');
  const issue = preview.getByRole('button', { name: /unknown category "bloggssss"/ });
  // The draft is posted once per try: a preview that is still starting, or the editor's own
  // later update, can otherwise swallow it.
  await expect(async () => {
    const injected = await page.evaluate((pageDraft) => {
      const previewPane = document.querySelector<HTMLIFrameElement>('#preview-pane');
      const liveFrame =
        previewPane?.contentDocument?.querySelector<HTMLIFrameElement>('iframe.rk-frame');
      liveFrame?.contentWindow?.postMessage(
        { type: 'radikal:preview-data', kind: 'voice', page: pageDraft, assets: {} },
        location.origin,
      );
      return Boolean(liveFrame?.contentWindow);
    }, draft);
    expect(injected).toBe(true);
    await expect(issue).toBeVisible({ timeout: 3_000 });
  }).toPass({ timeout: 30_000 });
  await expect
    .poll(() =>
      category.evaluate((element) => {
        const control = element.closest('[class*="-ControlContainer"]');
        return control?.getAttribute('data-rk-error');
      }),
    )
    .toContain('unknown category "bloggssss"');

  await issue.click();
  await expect(category).toBeFocused();
});

test('Our Voice article category dropdown loads newly published categories', async ({
  page,
  request,
  baseURL,
}) => {
  const file = 'content/voice.json';
  const original = await readDocument(request, file);
  const voice = JSON.parse(original.raw) as {
    categories: { id: string; label: string; icon: string }[];
    [key: string]: unknown;
  };
  voice.categories = [
    ...voice.categories.filter((category) => category.id !== 'testing'),
    { id: 'testing', label: 'Testing', icon: 'pen' },
  ];
  try {
    const response = await request.put('/api/cms/content', {
      headers: { origin: new URL(baseURL ?? page.url()).origin },
      data: { ...original, raw: JSON.stringify(voice) },
    });
    expect(response.ok()).toBe(true);

    await page.goto('/admin#/collections/voice/entries/voice');
    await page.getByRole('button', { name: 'Expand' }).first().click();
    const firstArticle = page.locator("[class*='-SortableListItem']").first();
    await firstArticle.locator("[class*='-StyledListItemTopBar'] button").first().click();

    const category = page.getByRole('combobox', { name: /^Category \(short name\)/ }).first();
    await expect(category).toBeVisible({ timeout: 30_000 });
    await expect(category.locator('option[value="testing"]')).toHaveText('Testing (testing)');
    await category.selectOption('testing');
    await expect(category).toHaveValue('testing');
  } finally {
    await restoreDocument(request, original, new URL(baseURL ?? page.url()).origin);
  }
});

test('Our Voice page links directly to its shared article editors', async ({ page }) => {
  const pageLinks = [
    {
      slug: 'home',
      links: [['Edit testimonials', '#/collections/testimonials/entries/home']],
    },
    {
      slug: 'shop',
      links: [
        ['Edit products', '#/collections/products/entries/products'],
        ['Edit shop categories', '#/collections/shopCategories/entries/shopCategories'],
        ['Edit partner brands', '#/collections/brands/entries/brands'],
      ],
    },
    {
      slug: 'the-bag',
      links: [
        ['Edit subscription bags', '#/collections/bags/entries/bags'],
        ['Edit products', '#/collections/products/entries/products'],
      ],
    },
    {
      slug: 'lookbook',
      links: [['Edit lookbooks', '#/collections/lookbooks/entries/lookbooks']],
    },
    {
      slug: 'our-voice',
      links: [
        ['Edit Our Voice articles', '#/collections/voice/entries/voice'],
        ['Edit article categories', '#/collections/voiceCategories/entries/voiceCategories'],
      ],
    },
  ] as const;

  for (const { slug, links } of pageLinks) {
    await page.goto(`/admin#/collections/pages/entries/${slug}`);
    for (const [label, href] of links) {
      await expect(page.getByRole('link', { name: label })).toHaveAttribute('href', href, {
        timeout: 30_000,
      });
    }
  }

  await page.goto('/admin#/collections/pages/entries/our-voice');
  await page.getByRole('link', { name: 'Edit Our Voice articles' }).click();
  await expect(page).toHaveURL(/#\/collections\/voice\/entries\/voice$/);
  await expect(page.getByText('9 articles')).toBeVisible({ timeout: 30_000 });
});

test('editor can open every collection and a page with its sections', async ({ page }) => {
  // Opens every screen in turn, which takes longer than the usual limit on a busy machine.
  test.setTimeout(150_000);
  const problems: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error' && /Content Security Policy|Refused to/i.test(message.text())) {
      problems.push(message.text());
    }
  });
  page.on('pageerror', (error) => problems.push(error.message));

  await page.goto('/admin');

  const collections = page.getByRole('complementary');
  await expect(collections.getByRole('link', { name: 'Page text & photos' })).toBeVisible({
    timeout: 30_000,
  });
  // Every section of the dashboard is in the sidebar, under its group. One group is open at a time.
  for (const [group, names] of [
    ['Pages', ['Page text & photos', 'Home page', 'Our Impact page']],
    [
      'Shop',
      [
        'Prices',
        'Subscription bags',
        'Products',
        'Product page defaults',
        'Shop categories',
        'Partner brands',
      ],
    ],
    [
      'Stories & help',
      [
        'Lookbook',
        'Testimonials',
        'Our Voice articles',
        'Article categories',
        'FAQs',
        'Shipping & returns',
        'Terms & privacy',
        'Careers',
        'Contact form topics',
      ],
    ],
    ['Site setup', ['Site settings & contact', 'Main menu', 'Footer']],
  ] as const) {
    const toggle = collections.getByRole('button', { name: group, exact: true });
    if ((await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click();
    for (const name of names) {
      await expect(collections.getByRole('link', { name, exact: true })).toBeVisible();
    }
  }

  const pagesGroup = collections.getByRole('button', { name: 'Pages', exact: true });
  await pagesGroup.click();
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

for (const [slug, title] of [
  ['faq', 'FAQs'],
  ['about', 'About Us'],
] as const) {
  test(`publishing ${slug} from the CMS saves the page in D1`, async ({
    page,
    request,
    baseURL,
  }) => {
    const file = `content/pages/${slug}.json`;
    const original = await readDocument(request, file);
    try {
      await page.goto(`/admin#/collections/pages/entries/${slug}`);
      const name = page.getByLabel('Page name');
      await expect(name).toHaveValue(title, { timeout: 30_000 });
      const editedTitle = `${title} (edited in test)`;
      await name.fill(editedTitle);

      await page.getByRole('button', { name: 'Publish' }).click();
      await page.getByRole('menuitem', { name: 'Publish now' }).click();
      await expect
        .poll(async () => (await readDocument(request, file)).raw, { timeout: 30_000 })
        .toContain(editedTitle);

      // Decap re-serialises the whole entry. Its normalized sections must be preserved.
      const saved = JSON.parse((await readDocument(request, file)).raw) as unknown;
      const result = pageSchema.safeParse(saved);
      expect(result.error?.issues ?? []).toEqual([]);
      expect(result.data?.sections).toEqual(pageSchema.parse(JSON.parse(original.raw)).sections);
    } finally {
      await restoreDocument(request, original, new URL(baseURL ?? page.url()).origin);
    }
  });
}

test('a published Careers edit can be reverted and published again without a reload', async ({
  page,
  request,
  baseURL,
}) => {
  const file = 'content/pages/careers.json';
  const original = await readDocument(request, file);
  const changeDescription = async (text: string) => {
    const result = await page.evaluate((value) => {
      const { CMS } = window as Window & {
        CMS?: {
          editor: {
            applyFieldPatch: (patches: { path: string; value: string }[]) => {
              applied: string[];
            };
          };
        };
      };
      if (!CMS) throw new Error('Decap editor is unavailable');
      return CMS.editor.applyFieldPatch([{ path: 'sections.1.items.2.body', value }]);
    }, text);
    expect(result.applied).toEqual(['sections.1.items.2.body']);
  };
  const description = 'Description of the summer internship: pending, RADIKAL to supply.';
  const revised = 'The summer internship description was edited in this test.';
  try {
    await page.goto('/admin#/collections/pages/entries/careers');
    await expect(page.getByLabel('Page name')).toHaveValue('Careers');
    await changeDescription(revised);

    const publish = page.getByRole('button', { name: 'Publish', exact: true });
    const publishNow = page.getByRole('menuitem', { name: 'Publish now' });
    const refresh = page.waitForResponse((response) => {
      const request = response.request();
      if (!response.ok() || !request.url().endsWith('/api/cms/proxy')) return false;
      const payload = request.postDataJSON() as { action?: string } | null;
      return payload?.action === 'entriesByFolder';
    });
    await publish.click();
    await publishNow.click();
    await refresh;
    await expect.poll(async () => (await readDocument(request, file)).raw).toContain(revised);

    await changeDescription(description);
    await expect(publish).toBeEnabled();
    await publish.click();
    await publishNow.click();
    await expect.poll(async () => (await readDocument(request, file)).raw).toContain(description);
  } finally {
    await restoreDocument(request, original, new URL(baseURL ?? page.url()).origin);
  }
});

test('editor can create a new page, and the site accepts the file', async ({ page, request }) => {
  const file = 'content/pages/e2e-test-page.json';
  await page.goto('/admin#/collections/pages/new');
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
  await expect
    .poll(
      async () => (await request.get('/api/cms/content', { params: { path: file } })).status(),
      { timeout: 30_000 },
    )
    .toBe(200);
  const saved = JSON.parse((await readDocument(request, file)).raw) as unknown;
  const result = pageSchema.safeParse(saved);
  expect(result.error?.issues ?? []).toEqual([]);
  expect(result.data?.sections[0]).toMatchObject({
    type: 'hero',
    heading: 'A page made in the CMS',
  });
  await page.goto('/e2e-test-page');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('A page made in the CMS');
});

test('live preview shows the real page, follows edits and opens a clicked section', async ({
  page,
}) => {
  await page.goto('/admin#/collections/pages/entries/faq');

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
  const editorOverflow = await page.evaluate(() => {
    const root = document.documentElement;
    return root.scrollWidth - root.clientWidth;
  });
  expect(editorOverflow).toBeLessThanOrEqual(0);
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

test('Reading mode renders photos across different page layouts', async ({ page }) => {
  const cases = [
    { slug: 'home', name: 'Home', alt: 'Hillside at sunrise' },
    { slug: 'our-impact', name: 'Our Impact', alt: 'A sale, hand to hand' },
    {
      slug: 'hurricane-melissa-relief',
      name: 'Hurricane Melissa Relief',
      alt: 'A flooded road below an eroded, collapsed hillside after the hurricane',
    },
    {
      slug: 'our-voice',
      name: 'Our Voice',
      alt: 'Episode promo: “School was the path out!” with guest Nadege Fleurimond.',
    },
  ];
  for (const { slug, name, alt } of cases) {
    await page.goto(`/admin#/collections/pages/entries/${slug}`);
    const panel = page.frameLocator('#preview-pane');
    const preview = panel.frameLocator('iframe.rk-frame');
    await expect(preview.locator('[data-preview-section]').first()).toBeAttached({
      timeout: 30_000,
    });
    await panel.getByRole('button', { name: 'Mobile' }).click();
    await panel.getByRole('button', { name: 'Reading mode' }).click();
    const reader = preview.getByRole('article', { name, exact: true });
    const photo = reader.getByRole('img', { name: alt, exact: true }).first();
    await photo.scrollIntoViewIfNeeded();
    await expect(photo, slug).toBeVisible();
    await expect(photo, slug).not.toHaveJSProperty('naturalWidth', 0);
  }
});

test('draft photo previews replace and restore the saved image', async ({ page, request }) => {
  const home = await readDocument(request, 'content/pages/home.json');
  await page.goto('/admin#/collections/pages/entries/home');
  const panel = page.frameLocator('#preview-pane');
  const preview = panel.frameLocator('iframe.rk-frame');
  const hero = preview
    .locator('[data-preview-section="0"] .home-hero img[src*="hillside"]')
    .first();
  await expect(hero).toBeAttached({ timeout: 30_000 });
  const previewImage = preview.locator('[data-preview-section="0"] .home-hero img').first();

  // Send the same saved path and temporary image mapping as Decap's image widget sends.
  const sendDraft = async (useLocalImage: boolean) =>
    page.locator('#preview-pane').evaluate(
      async (frame, { raw, useLocalImage }) => {
        if (!(frame instanceof HTMLIFrameElement)) throw new Error('Missing editor preview frame');
        const inner = frame.contentDocument?.querySelector<HTMLIFrameElement>('iframe.rk-frame');
        if (!inner?.contentWindow) {
          throw new Error('Missing live preview frame');
        }
        const path = '/images/hillside-sunlight.jpg';
        const saved = await fetch(path);
        const blob = useLocalImage ? URL.createObjectURL(await saved.blob()) : '';
        inner.contentWindow.postMessage(
          {
            type: 'radikal:preview-data',
            kind: 'page',
            page: JSON.parse(raw) as unknown,
            assets: useLocalImage ? { [path]: blob } : {},
          },
          location.origin,
        );
        return blob;
      },
      { raw: home.raw, useLocalImage },
    );

  const blob = await sendDraft(true);
  await expect(previewImage).toHaveAttribute('src', blob);
  await expect(previewImage).not.toHaveJSProperty('naturalWidth', 0);
  await sendDraft(false);
  await expect(previewImage).toHaveAttribute('src', '/images/hillside-sunlight.jpg');

  await panel.getByRole('button', { name: 'Reading mode' }).click();
  const readerPhoto = preview.getByRole('img', { name: 'Hillside at sunrise', exact: true });
  await expect(readerPhoto.first()).toHaveAttribute('src', '/images/hillside-sunlight.jpg');
  await expect(readerPhoto.last()).toHaveAttribute('src', '/images/hillside-sunlight.jpg');
  const readerBlob = await sendDraft(true);
  await expect(readerPhoto.first()).toHaveAttribute('src', readerBlob);
  await expect(readerPhoto.last()).toHaveAttribute('src', readerBlob);
  await expect(readerPhoto.first()).not.toHaveJSProperty('naturalWidth', 0);
});

test('"Search all" searches every collection when Enter is pressed', async ({ page }) => {
  await page.goto('/admin#/collections/pages');
  const search = page.getByPlaceholder('Search all');
  await search.fill('story');
  await search.press('Enter');
  await expect(page).toHaveURL(/#\/search\/story$/);
  await expect(page.getByRole('main').getByText('Our Story')).toBeVisible({ timeout: 30_000 });
});

test('Prices shows every bag and product price in one table, and saves only prices', async ({
  page,
  request,
  baseURL,
}) => {
  const file = 'content/shop.json';
  const original = await readDocument(request, file);
  try {
    // A sidebar link to a single-file collection opens its editor; here we go there directly.
    await page.goto('/admin#/collections/prices/entries/prices');
    const essential = page.getByLabel('Essential, 3 Month Plan, price per month in US dollars');
    await expect(essential).toHaveValue('15', { timeout: 30_000 });
    await expect(page.getByText('No price yet: shows “register interest”')).toBeVisible();

    await essential.fill('16');
    await page.getByRole('button', { name: 'Publish' }).click();
    await page.getByRole('menuitem', { name: 'Publish now' }).click();
    // Wait for the D1 revision to reflect the new price.
    const savedPrice = async () => {
      try {
        return (JSON.parse((await readDocument(request, file)).raw) as ShopFile).plans.tiers[0]
          ?.prices[0]?.price;
      } catch {
        return undefined;
      }
    };
    await expect.poll(savedPrice, { timeout: 30_000 }).toBe(16);

    // Everything else in the file is untouched (only the order of keys inside a product may change).
    const before = JSON.parse(original.raw) as ShopFile;
    const after = JSON.parse((await readDocument(request, file)).raw) as ShopFile;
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
    await restoreDocument(request, original, new URL(baseURL ?? page.url()).origin);
  }
});

interface ShopFile {
  plans: { tiers: { prices: { price: number }[] }[] };
}

test('every dashboard section has a working live preview', async ({ page }) => {
  await page.goto('/admin');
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
    await expect(live.locator('html'), item.entry).toHaveClass(/reveal-fallback/);
  }
});

test('shared-data previews switch to the product page, an article, the cookie notice and the 404', async ({
  page,
}) => {
  await page.goto('/admin#/collections/products/entries/products');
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
  await expect(page.getByText('Page sections (top to bottom)').first()).toBeVisible({
    timeout: 30_000,
  });
  await page.evaluate(() => {
    window.location.hash = '#/collections/faqs/entries/faq';
  });
  await expect(page.getByLabel('Page name')).toHaveValue('FAQs', {
    timeout: 30_000,
  });
});

test('an editor image is persisted in R2 and served with its media type', async ({
  request,
  baseURL,
}) => {
  const data = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a83sAAAAASUVORK5CYII=',
    'base64',
  );
  const response = await request.post('/api/cms/media', {
    headers: { origin: new URL(baseURL ?? 'http://localhost:3000').origin },
    multipart: { file: { name: 'pixel.png', mimeType: 'image/png', buffer: data } },
  });
  expect(response.ok()).toBe(true);
  const saved = (await response.json()) as { url: string };
  const asset = await request.get(saved.url);
  expect(asset.ok()).toBe(true);
  expect(asset.headers()['content-type']).toBe('image/png');
  expect(await asset.body()).toEqual(data);
});
