import { expect, test } from '@playwright/test';

test.describe('Phase 07 Foundation Routes', () => {
  test('renders public landing, auth, and dashboard shells', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /Multi-Instructor Learning Management System/i })).toBeVisible();

    await page.goto('/login');
    await expect(page.getByText(/Sign in to Qudraty LMS/i)).toBeVisible();

    await page.goto('/student');
    await expect(page.getByRole('heading', { name: 'Student Portal' })).toBeVisible();

    await page.goto('/workspace');
    await expect(page.getByRole('heading', { name: /Instructor & Academy Workspace/i })).toBeVisible();

    await page.goto('/admin');
    await expect(page.getByRole('heading', { name: /Platform Administration/i })).toBeVisible();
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
