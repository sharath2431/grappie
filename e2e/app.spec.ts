// Browser tests: a real user's path through Grappie, plus an automatic accessibility check (axe).
// Login (Supabase) and the model list (OpenRouter) are answered by fakes inside the browser;
// /api goes to the real server code with a fake AI (e2e/fake-server.ts).
import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const USER = { id: 'u1', aud: 'authenticated', role: 'authenticated', email: 'test@example.com', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' };
const RESUME =
  'Sharath Example. B.Tech Computer Science (AI). Built Cocode, an AI code analysis web app with React, Express and OpenRouter, ' +
  'and Grappie, an AI interview coach in React and TypeScript. Skills: Python, TypeScript, SQL, Docker.';
const JOB_AD =
  'Praktikum Softwareentwicklung KI (m/w/d) ab Februar 2027 in Stuttgart. Anforderungen: Studium Informatik, React, TypeScript, Docker, Deutsch B2, Scrum.';

async function fakeOutsideWorld(page: Page, language: 'en' | 'de' = 'en') {
  await page.route('https://test.supabase.co/**', (route) =>
    route.request().url().includes('/auth/v1/token')
      ? route.fulfill({ json: { access_token: 'test-token', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'r', user: USER } })
      : route.fulfill({ json: {} }),
  );
  await page.route('https://openrouter.ai/**', (route) =>
    route.fulfill({
      json: {
        data: [
          { id: 'test/model:free', name: 'Test Model', pricing: { prompt: '0', completion: '0' }, architecture: { input_modalities: ['text'], output_modalities: ['text'] } },
          { id: 'test/second:free', name: 'Second Model', pricing: { prompt: '0', completion: '0' }, architecture: { input_modalities: ['text'], output_modalities: ['text'] } },
        ],
      },
    }),
  );
  // No outside downloads during tests (fonts, eye-tracking model): the app must work without them.
  await page.route(/fonts\.(googleapis|gstatic)\.com|cdn\.jsdelivr\.net|storage\.googleapis\.com/, (route) => route.abort());
  await page.addInitScript((l) => localStorage.setItem('grappie-ui-language', l), language);
}

async function login(page: Page) {
  await page.goto('/login');
  await page.getByLabel(/email|e-mail/i).fill('test@example.com');
  await page.getByLabel(/password|passwort/i).fill('secret123');
  await page.locator('button[type=submit]').click();
  await expect(page).toHaveURL(/\/setup/);
}

async function expectAccessible(page: Page) {
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  const serious = result.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(serious.map((v) => `${v.id}: ${v.help} -> ${v.nodes.map((n) => n.target.join(' ') + ' | ' + (n.failureSummary ?? '').split('\n').pop()).join(' || ')}`)).toEqual([]);
}

test.describe('public pages', () => {
  for (const language of ['en', 'de'] as const) {
    test(`home, login and privacy are accessible (${language})`, async ({ page }) => {
      await fakeOutsideWorld(page, language);
      for (const path of ['/', '/login', '/privacy']) {
        await page.goto(path);
        await expect(page.locator('h1').first()).toBeVisible();
        await expectAccessible(page);
      }
      await expect(page.locator('html')).toHaveAttribute('lang', language);
    });
  }

  test('skip link jumps to the main content', async ({ page }) => {
    await fakeOutsideWorld(page);
    await page.goto('/privacy');
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Skip to main content' });
    await expect(skip).toBeFocused();
    await skip.press('Enter');
    await expect(page.locator('#main')).toBeFocused();
  });

  test('protected pages send guests to the login', async ({ page }) => {
    await fakeOutsideWorld(page);
    await page.goto('/coach');
    await expect(page).toHaveURL(/\/login/);
  });

  test('the app is installable (manifest + service worker file)', async ({ page, request }) => {
    await page.goto('/');
    await expect(page.locator('link[rel=manifest]')).toHaveAttribute('href', '/manifest.webmanifest');
    expect((await (await request.get('/manifest.webmanifest')).json()).name).toContain('Grappie');
    expect((await request.get('/sw.js')).ok()).toBe(true);
  });
});

test.describe('logged-in user', () => {
  test.beforeEach(async ({ page }) => {
    await fakeOutsideWorld(page);
    await login(page);
  });

  test('full interview: questions, follow-up, report with example answer, practise again', async ({ page }) => {
    await page.locator('input[type=file]').setInputFiles({ name: 'resume.txt', mimeType: 'text/plain', buffer: Buffer.from(RESUME) });
    await page.locator('#jd').fill('AI software intern, React and Python.');
    await expectAccessible(page);
    await page.getByRole('button', { name: 'Start interview' }).click();
    await expect(page).toHaveURL(/\/interview/);

    const answer = async (text: string) => {
      const textarea = page.locator('textarea');
      await expect(textarea).toBeEnabled({ timeout: 25_000 });
      await textarea.fill(text);
      await page.getByRole('button', { name: 'Submit answer' }).click();
    };
    await expect(page.getByText('Tell me about your project Cocode.')).toBeVisible({ timeout: 20_000 });
    await answer('I built Cocode, an AI code analysis app with React and Express. It explains and reviews code in many languages.');
    await expect(page.getByText('What was the measurable result?')).toBeVisible({ timeout: 20_000 });
    await answer('It passed 71 automated tests on every push.');
    await expect(page.getByText('Describe a difficult bug you fixed.')).toBeVisible({ timeout: 20_000 });
    await answer('Empty AI answers: I logged the finish reason, found the provider returned nothing, and added a clear error and a backup model.');
    await expect(page.getByText('Why do you want this internship?')).toBeVisible({ timeout: 20_000 });
    await page.getByRole('button', { name: 'Skip', exact: true }).click();

    await expect(page).toHaveURL(/\/report\//, { timeout: 30_000 });
    await expect(page.getByText('A solid base.')).toBeVisible();
    await page.getByText('Example of a strong answer').first().click();
    await expect(page.getByText('[result in numbers]').first()).toBeVisible();
    await expectAccessible(page);

    await page.getByRole('button', { name: 'Practise this question again' }).first().click();
    await expect(page).toHaveURL(/\/interview/);
    await expect(page.getByText('Tell me about your project Cocode.')).toBeVisible({ timeout: 20_000 });
  });

  test('application coach shows requirements, missing ones first', async ({ page }) => {
    await page.goto('/coach');
    await page.locator('input[type=file]').setInputFiles({ name: 'cv.txt', mimeType: 'text/plain', buffer: Buffer.from(RESUME) });
    await page.getByLabel(/Job ad/).fill(JOB_AD);
    await expectAccessible(page);
    await page.getByRole('button', { name: 'Check my application' }).click();
    await expect(page.getByText('German level is the main gap.')).toBeVisible({ timeout: 20_000 });
    const statuses = await page.locator('li >> text=/· (met|partly met|missing)/').allInnerTexts();
    expect(statuses[0]).toContain('missing');
    await expect(page.getByText('Docker', { exact: true })).toBeVisible();
    await expectAccessible(page);
  });

  test('evaluation lab compares models and offers a download', async ({ page }) => {
    await page.goto('/lab');
    await page.getByLabel('Test Model').check();
    await page.getByLabel('Second Model').check();
    await expect(page.getByText('Uses 2 of your daily AI calls.')).toBeVisible();
    await page.getByRole('button', { name: 'Start test' }).click();
    await expect(page.getByRole('button', { name: /Download results/ })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole('cell', { name: '100%' }).first()).toBeVisible(); // valid output
    await expectAccessible(page);
  });

  test('feedback can be sent with stars and a message', async ({ page }) => {
    await page.getByRole('button', { name: 'Feedback' }).click();
    await page.getByRole('radio', { name: '4 of 5 stars' }).click();
    await page.getByLabel(/What should be better/).fill('More German questions please.');
    await page.getByRole('button', { name: 'Send feedback' }).click();
    await expect(page.getByText('Thank you! Your feedback helps a lot.')).toBeVisible();
  });
});
