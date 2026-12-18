import { expect, test } from '@playwright/test';

const VIEWPORTS = [
  { name: 'Desktop', width: 1280, height: 800 },
  { name: 'Tablet', width: 768, height: 1024 },
  { name: 'Mobile', width: 390, height: 844 },
];

test.describe('Phase 19 E2E QA: Security Headers, Auth Guards, Responsive & Accessibility', () => {
  test('delivers security headers and live PostgreSQL health check', async ({ request }) => {
    const res = await request.get('/api/health');
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.data.db).toBe('connected');

    const headers = res.headers();
    expect(headers['x-frame-options']).toBe('DENY');
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(headers['x-powered-by']).toBeUndefined();
  });

  test('blocks unauthenticated access to protected APIs and redirects protected dashboards to /login', async ({
    request,
    page,
  }) => {
    const notifRes = await request.get('/api/notifications');
    expect(notifRes.status()).toBe(401);

    const exportRes = await request.get('/api/analytics/export?scope=platform');
    expect(exportRes.status()).toBe(401);

    await page.goto('/admin');
    await expect(page).toHaveURL(/\/login/);

    await page.goto('/analytics');
    await expect(page).toHaveURL(/\/login/);
  });

  for (const vp of VIEWPORTS) {
    test(`renders public landing, marketplace, and login cleanly on ${vp.name} (${vp.width}x${vp.height}) without horizontal overflow`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });

      for (const route of ['/', '/marketplace', '/login']) {
        const errors: string[] = [];
        page.on('pageerror', (err) => errors.push(err.message));

        const res = await page.goto(route, { waitUntil: 'networkidle' });
        expect(res?.status()).toBeLessThan(400);

        const h1Count = await page.locator('h1').count();
        expect(h1Count).toBeGreaterThanOrEqual(1);

        const hasOverflow = await page.evaluate(
          () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2,
        );
        expect(hasOverflow, `Horizontal overflow detected on ${route} at ${vp.name}`).toBe(false);
        expect(errors, `Uncaught page errors on ${route}`).toEqual([]);
      }
    });
  }

  test('supports keyboard focus navigation on login form', async ({ page }) => {
    await page.goto('/login', { waitUntil: 'networkidle' });
    await page.keyboard.press('Tab');
    const focusedTag = await page.evaluate(() => document.activeElement?.tagName ?? '');
    expect(['A', 'BUTTON', 'INPUT']).toContain(focusedTag);
  });
});
