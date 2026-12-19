import { expect, test } from '@playwright/test';

import { ROUTES } from './routes';

/** Internal links already confirmed to resolve, shared across tests in a worker. */
const checkedLinks = new Map<string, number>();

for (const route of ROUTES) {
  test(`${route} renders without errors`, async ({ page, request }) => {
    const problems: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error') problems.push(`console: ${message.text()}`);
    });
    page.on('pageerror', (error) => problems.push(`page error: ${error.message}`));
    page.on('response', (response) => {
      if (response.status() >= 400 && new URL(response.url()).hostname === 'localhost') {
        problems.push(`HTTP ${response.status()} ${response.url()}`);
      }
    });

    const response = await page.goto(route, { waitUntil: 'networkidle' });
    expect(response?.status(), 'status').toBe(200);

    // Exactly one h1, and the landmark structure is in place.
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('body > header')).toHaveCount(1);
    await expect(page.locator('main#main')).toHaveCount(1);
    await expect(page.locator('body > footer')).toHaveCount(1);
    expect(await page.locator('html').getAttribute('lang')).toBe('en');

    // Unique, non-empty metadata.
    // The home page is titled with the site name alone.
    await expect(page).toHaveTitle(route === '/' ? 'RADIKAL' : /\S.* \| RADIKAL$/);
    const description = await page.locator('meta[name="description"]').getAttribute('content');
    expect(description?.length ?? 0).toBeGreaterThan(10);
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);

    // No broken images: scroll everything into view so lazy images load, then check each.
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += window.innerHeight) {
        window.scrollTo(0, y);
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
    });
    await page.waitForLoadState('networkidle');
    // Pictures inside closed menus are never rendered, so the browser never fetches the lazy ones.
    const images = page.locator('main img, header img, footer img').locator('visible=true');
    const count = await images.count();
    for (let index = 0; index < count; index += 1) {
      const image = images.nth(index);
      const alt = await image.getAttribute('alt');
      expect(alt, 'every image has an alt attribute').not.toBeNull();
      // Pictures inside a sideways carousel load as they are swiped into view.
      await image.scrollIntoViewIfNeeded();
      await expect
        .poll(() => image.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0), {
          message: `image loads: ${(await image.getAttribute('src')) ?? ''}`,
        })
        .toBe(true);
    }

    // No broken internal links.
    const hrefs = await page
      .locator('a[href^="/"]')
      .evaluateAll((anchors) => anchors.map((anchor) => anchor.getAttribute('href') ?? ''));
    for (const href of new Set(hrefs.map((href) => href.split('#')[0] ?? href))) {
      if (!checkedLinks.has(href)) {
        checkedLinks.set(href, (await request.get(href)).status());
      }
      expect(checkedLinks.get(href), `link ${href}`).toBe(200);
    }

    // Same-page anchors point at an element that exists.
    const anchors = await page
      .locator(`a[href^="#"], a[href^="${route}#"]`)
      .evaluateAll((links) => links.map((link) => (link.getAttribute('href') ?? '').split('#')[1]));
    for (const id of anchors) {
      if (id) await expect(page.locator(`[id="${id}"]`)).toHaveCount(1);
    }

    expect(problems).toEqual([]);
  });
}

/** Below wide screens the full-screen menu replaces the inline navigation. */
const PHONE = { width: 390, height: 844 };

test('inner pages show a visible breadcrumb under the compact hero', async ({ page }) => {
  await page.goto('/about');
  const crumbs = page.getByRole('navigation', { name: 'Breadcrumb' });
  await expect(crumbs.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
  await expect(crumbs.getByText('About Us', { exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await page.goto('/');
  await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toHaveCount(0);
});

test('wide screens show inline links with dropdowns', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Main menu' }).first();
  await expect(nav.getByRole('link', { name: 'Shop', exact: true })).toBeVisible();
  await expect(nav.getByRole('link', { name: 'The Bag' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Open menu' })).toBeHidden();
  const toggle = page.getByRole('button', { name: 'Our Impact menu' });
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(nav.getByRole('link', { name: 'About Us' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(nav.getByRole('link', { name: 'About Us' })).toBeHidden();
});

test('menu opens as a dialog, traps focus and closes with Escape', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto('/');
  const button = page.getByRole('button', { name: 'Open menu' });
  await button.click();
  const dialog = page.getByRole('dialog', { name: 'Menu' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('link', { name: 'The Bag' })).toHaveCount(0);
  for (const group of ['Shop', 'Our Impact', 'Our Voice']) {
    await expect(dialog.getByRole('button', { name: group, exact: true })).toBeVisible();
  }
  const impact = dialog.getByRole('button', { name: 'Our Impact', exact: true });
  await impact.click();
  await expect(impact).toHaveAttribute('aria-expanded', 'true');
  await expect(dialog.getByRole('link', { name: 'About Us' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(button).toBeFocused();
});

test('menu links navigate and close the menu', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto('/shop');
  await page.getByRole('button', { name: 'Open menu' }).click();
  await page.getByRole('dialog').getByRole('link', { name: 'Home', exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('the retired bag page redirects to the shop', async ({ page }) => {
  await page.goto('/the-bag');
  await expect(page).toHaveURL(/\/shop$/);
});

test('Our Impact follows the new-look organization structure', async ({ page }) => {
  await page.goto('/our-impact');

  await expect(page.locator('main h1')).toHaveText('Our Impact');
  for (const heading of [
    'What Makes Us RADIKAL',
    'Our Impact',
    'Mission',
    'Our Goals',
    'Achieving the Sustainable Development Goals',
    'Our Business Model',
    'Our Initiatives',
    'Our Squad',
    'Get Involved',
  ]) {
    await expect(page.getByRole('heading', { name: heading, level: 2 }).first()).toBeVisible();
  }
});

test('skip link moves focus to the main content', async ({ page }) => {
  await page.goto('/our-story');
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to Main Content' });
  await expect(skip).toBeFocused();
  await skip.press('Enter');
  await expect(page).toHaveURL(/#main$/);
});

test('gallery opens photos full size', async ({ page }) => {
  await page.goto('/hurricane-melissa-relief');
  await page.locator('main ul button').first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Next' }).click();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('unknown pages return the custom 404', async ({ page }) => {
  const response = await page.goto('/this-page-does-not-exist');
  expect(response?.status()).toBe(404);
  await expect(page.locator('h1')).toHaveText('Page not found');
});

test('old Wix URLs redirect permanently', async ({ request }) => {
  for (const [from, to] of [
    ['/investinsaradi', '/invest-in-saradi'],
    ['/s-projects-side-by-side', '/our-solutions'],
    ['/projects-6', '/our-initiatives'],
    ['/radikal/our-story', '/our-story'],
    ['/blank-3', '/refund-policy'],
  ] as const) {
    const response = await request.get(from, { maxRedirects: 0 });
    expect(response.status(), from).toBe(308);
    expect(response.headers().location, from).toBe(to);
  }
});

test('security headers, robots.txt and sitemap.xml', async ({ request }) => {
  const home = await request.get('/');
  const headers = home.headers();
  expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
  expect(headers['strict-transport-security']).toContain('max-age=');
  expect(headers['x-content-type-options']).toBe('nosniff');
  expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
  expect(headers['permissions-policy']).toContain('camera=()');
  expect(headers['x-powered-by']).toBeUndefined();

  const robots = await (await request.get('/robots.txt')).text();
  expect(robots).toContain('Disallow: /admin');
  expect(robots).toContain('Disallow: /api/');
  expect(robots).toContain('Sitemap:');

  const sitemap = await (await request.get('/sitemap.xml')).text();
  expect(sitemap).toMatch(/<loc>https?:\/\/[^<]+\/<\/loc>/);
  expect(sitemap).toContain('/our-story</loc>');
  expect(sitemap).not.toContain('/privacy-policy</loc>');
});

test('structured data: Organization and WebSite everywhere, breadcrumbs on subpages', async ({
  page,
}) => {
  const types = async () =>
    page.locator('script[type="application/ld+json"]').evaluateAll((scripts) =>
      scripts.flatMap((script) => {
        const data = JSON.parse(script.textContent || 'null') as unknown;
        return (Array.isArray(data) ? data : [data]).map(
          (item) => (item as { '@type': string })['@type'],
        );
      }),
    );
  await page.goto('/');
  expect((await types()).sort()).toEqual(['Organization', 'WebSite']);
  await page.goto('/faq');
  expect((await types()).sort()).toEqual(['BreadcrumbList', 'Organization', 'WebSite']);
});

test('no horizontal scrolling at 320px on any page', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const route of ROUTES) {
    await page.goto(route);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, route).toBeLessThanOrEqual(0);
  }
});

for (const reducedMotion of ['reduce', 'no-preference'] as const) {
  test.describe(`scroll reveal (${reducedMotion})`, () => {
    test.use({ reducedMotion });

    test('content is tagged for reveal and everything shows once scrolled into view', async ({
      page,
    }) => {
      await page.goto('/about');
      const tagged = page.locator('main [data-reveal]');
      await expect.poll(() => tagged.count()).toBeGreaterThan(3);
      await page.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += window.innerHeight / 2) {
          window.scrollTo(0, y);
          await new Promise((resolve) => setTimeout(resolve, 80));
        }
        window.scrollTo(0, document.body.scrollHeight);
      });
      // With reduced motion nothing is held back; otherwise each block fades in on arrival.
      await expect
        .poll(() => page.locator('main [data-reveal]:not(.is-in)').count(), { timeout: 10_000 })
        .toBe(0);
    });
  });
}

test('home carries the old radikal.co home page: welcome, Madan Sara, invest, Instagram, podcast', async ({
  page,
}) => {
  await page.goto('/');
  const main = page.locator('main#main');
  for (const heading of [
    'Welcome to RADIKAL',
    'Rooting Livelihoods. Cultivating Sovereignty.',
    'The Power of the Madan Sara: The Origin',
    'Our Aspiration. Their Legacy.',
    'Invest in Women',
    'Follow us on Instagram',
    'Our Podcast',
  ]) {
    // The banner and the section below it share a title.
    await expect(main.getByRole('heading', { name: heading, exact: true }).first()).toBeAttached();
  }
  // The photos of the old page are here, and the invest buttons lead to the Invest page.
  await expect(main.locator('img[src*="home-street-food-vendor"]')).toBeAttached();
  await expect(main.locator('img[src*="madan-sara-bird"]')).toBeAttached();
  await expect(main.locator('img[src*="home-our-aspiration"]')).toBeAttached();
  await expect(main.getByRole('link', { name: /Start Now/ })).toHaveAttribute(
    'href',
    '/invest-in-saradi',
  );
  await expect(
    main.locator('#aspiration').getByRole('link', { name: 'Learn More' }),
  ).toHaveAttribute('href', '/invest-in-saradi');

  // The podcast feed shows five posts, then "Load More" shows the rest.
  const feed = main.locator('section', { has: page.getByRole('heading', { name: 'Our Podcast' }) });
  const tiles = feed.locator('ul button');
  await expect(tiles).toHaveCount(5);
  await feed.getByRole('button', { name: 'Load More' }).scrollIntoViewIfNeeded();
  await feed.getByRole('button', { name: 'Load More' }).click();
  await expect(tiles).toHaveCount(9);
});
