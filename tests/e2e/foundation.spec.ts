import { expect, test } from '@playwright/test';

test.describe('Phase 07–19 Foundation & Auth Guard Routes', () => {
  test('renders public landing, marketplace, and auth pages and protects dashboard routes', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.locator('h1').first()).toBeVisible();

    await page.goto('/marketplace');
    await expect(page.locator('h1').first()).toBeVisible();

    await page.goto('/login');
    await expect(page.getByText(/Sign in/i).first()).toBeVisible();

    // Protected dashboard routes must redirect unauthenticated users to /login
    for (const protectedRoute of ['/student', '/workspace', '/admin']) {
      await page.goto(protectedRoute);
      await expect(page).toHaveURL(/\/login/);
    }
  });

  test('health endpoint confirms live PostgreSQL connection', async ({ request }) => {
    const res = await request.get('/api/health');
    expect(res.status()).toBe(200);
    const json = (await res.json()) as { ok: boolean; data: { status: string; db: string } };
    expect(json.ok).toBe(true);
    expect(json.data.status).toBe('ok');
    expect(json.data.db).toBe('connected');
  });
});
