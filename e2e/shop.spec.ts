import { expect, type Page, test } from '@playwright/test';

/**
 * Accounts, checkout, the two forms and the team inbox, against the local Worker. It has no email
 * provider, so the sign-in screen shows the code, and the editor session is the local one.
 */

const address = (label: string, project: string) =>
  `${label}-${project}-${String(Date.now())}@example.com`;

/** Fills the code the local server shows and signs in. */
async function enterCode(page: Page) {
  const status = page.getByRole('status').filter({ hasText: 'Your test code is' });
  await expect(status).toBeVisible();
  const code = /(\d{6})/.exec((await status.textContent()) ?? '')?.[1] ?? '';
  await page.getByLabel('Sign-in code').fill(code);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/account$/);
}

test('a new customer signs up and records a demo order', async ({ page }, testInfo) => {
  const email = address('shopper', testInfo.project.name);
  await page.goto('/login');
  await page.getByRole('tab', { name: 'Create account' }).click();
  await page.getByLabel('First name').fill('Test');
  await page.getByLabel('Last name').fill('Shopper');
  await page.getByLabel('Email address').first().fill(email);
  await page.getByRole('checkbox', { name: /I agree to the/ }).check();
  await page.getByRole('button', { name: 'Create account', exact: true }).click();
  await enterCode(page);

  await page.goto('/product/rapadou-scrub');
  await page.getByRole('button', { name: 'Add to Cart', exact: true }).click();
  await page.goto('/checkout');
  await page.getByLabel('Street address').fill('1 Test Street');
  await page.getByLabel('City').fill('Testville');
  await page.getByLabel('State').selectOption('NY');
  await page.getByLabel('ZIP code').fill('10001');
  await page.getByRole('checkbox', { name: /demo order request/ }).check();
  await page.getByRole('button', { name: 'Create demo order request' }).click();
  await expect(page.getByRole('heading', { name: 'Demo Order Confirmation' })).toBeVisible();
});

test('a wrong sign-in code is refused', async ({ page }, testInfo) => {
  await page.goto('/login');
  await page.getByRole('tab', { name: 'Create account' }).click();
  await page.getByLabel('First name').fill('Wrong');
  await page.getByLabel('Last name').fill('Code');
  await page.getByLabel('Email address').first().fill(address('wrong', testInfo.project.name));
  await page.getByRole('checkbox', { name: /I agree to the/ }).check();
  await page.getByRole('button', { name: 'Create account', exact: true }).click();
  const status = page.getByRole('status').filter({ hasText: 'Your test code is' });
  await expect(status).toBeVisible();
  const code = /(\d{6})/.exec((await status.textContent()) ?? '')?.[1] ?? '';
  await page.getByLabel('Sign-in code').fill(code === '000000' ? '000001' : '000000');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('alert').filter({ hasText: /code/i })).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
});

test('contact and newsletter entries reach the team inbox', async ({ page }, testInfo) => {
  const sender = address('sender', testInfo.project.name);
  const subscriber = address('reader', testInfo.project.name);
  await page.goto('/contact');
  await page.getByLabel('Name', { exact: true }).fill('Test Sender');
  await page.locator('#c-email').fill(sender);
  await page.locator('#c-msg').fill('A message from the browser test.');
  await page.locator('input[name="consent"]').check();
  await page
    .locator('form', { has: page.locator('#c-msg') })
    .locator('[type="submit"]')
    .click();
  await expect(page.getByText('Your message has reached the RADIKAL team.')).toBeVisible();

  await page.locator('#loop-email').fill(subscriber);
  await page.locator('#loop-email').press('Enter');
  await expect(page.getByText('Your address is on the list.')).toBeVisible();

  await page.goto('/team-inbox');
  await expect(page.getByRole('heading', { name: 'Team inbox' })).toBeVisible();
  await expect(page.getByRole('link', { name: sender })).toBeVisible();
  await expect(page.getByText(subscriber)).toBeVisible();

  page.on('dialog', (dialog) => void dialog.accept());
  await page.getByRole('button', { name: `Remove ${subscriber}` }).click();
  await expect(page.getByText(subscriber)).toHaveCount(0);
});

test('with PayPal on, checkout shows the total and sends the buyer to pay', async ({
  page,
}, testInfo) => {
  // There are no PayPal keys here, so the two payment calls are answered by the test.
  let paidFor = '';
  await page.route('**/api/payments/paypal', async (route) => {
    if (route.request().method() === 'GET') {
      await route.fulfill({ json: { paypal: { test: true, shippingMinor: 500 } } });
      return;
    }
    paidFor = (route.request().postDataJSON() as { orderId: string }).orderId;
    await route.fulfill({ json: { approveUrl: '/shop?sent-to-paypal' } });
  });
  await page.goto('/login');
  await page.getByRole('tab', { name: 'Create account' }).click();
  await page.getByLabel('First name').fill('Pay');
  await page.getByLabel('Last name').fill('Pal');
  await page.getByLabel('Email address').first().fill(address('paypal', testInfo.project.name));
  await page.getByRole('checkbox', { name: /I agree to the/ }).check();
  await page.getByRole('button', { name: 'Create account', exact: true }).click();
  await enterCode(page);

  await page.goto('/product/rapadou-scrub');
  await page.getByRole('button', { name: 'Add to Cart', exact: true }).click();
  await page.goto('/checkout');
  await expect(page.getByText('Total to pay')).toBeVisible();
  await expect(page.getByText('$27.00')).toBeVisible();
  await page.getByLabel('Street address').fill('1 Test Street');
  await page.getByLabel('City').fill('Testville');
  await page.getByLabel('State').selectOption('NY');
  await page.getByLabel('ZIP code').fill('10001');
  await page.getByRole('checkbox', { name: /Terms of Use/ }).check();
  await page.getByRole('button', { name: 'Continue to PayPal' }).click();
  await expect(page).toHaveURL(/sent-to-paypal$/);
  expect(paidFor).not.toBe('');
});

test('with PayPal on, the invest button sends the chosen amount to PayPal', async ({ page }) => {
  let sent: unknown;
  await page.route('**/api/payments/paypal', async (route) => {
    await route.fulfill({ json: { paypal: { test: true, shippingMinor: 0 } } });
  });
  await page.route('**/api/donations', async (route) => {
    sent = route.request().postDataJSON() as unknown;
    await route.fulfill({ json: { approveUrl: '/shop?sent-to-paypal' } });
  });
  await page.goto('/invest-in-saradi');
  await expect(page.getByText('Paid on PayPal’s page.')).toBeVisible();
  await page.getByText('$875', { exact: true }).click();
  await page.getByRole('button', { name: 'Invest', exact: true }).click();
  await expect(page).toHaveURL(/sent-to-paypal$/);
  expect(sent).toEqual({ program: 'invest-in-saradi', amountMinor: 87_500, monthly: false });
});
